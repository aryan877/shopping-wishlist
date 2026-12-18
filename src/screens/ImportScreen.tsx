import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Modal, Text, View } from 'react-native';
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { Image } from 'expo-image';
import { extractScript, IMPORT_URL, isAllowedUrl, isBookPage, parseImportMessage, type ImportedBook } from '../import/bookImport';
import { webKey, wishlist } from '../store/wishlist';
import { Btn, c, s } from '../ui';
import { IMPORT_REPLY_TIMEOUT_MS } from '../rules';


// react-native-webview 14's class typings resolve to `never` under React 19 types; use its real props.
type WebViewHandle = { injectJavaScript: (js: string) => void; reload: () => void; goBack: () => void };
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebViewHandle> }>;

export function ImportScreen() {
  const web = useRef<WebViewHandle>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportedBook | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [nav, setNav] = useState({ url: IMPORT_URL, canGoBack: false });

  const stopWaiting = useCallback(() => {
    pending.current = null;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setReading(false);
  }, []);
  useEffect(() => stopWaiting, [stopWaiting]);

  const importItem = () => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    pending.current = id;
    setError(null);
    setReading(true);
    web.current?.injectJavaScript(extractScript(id));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      stopWaiting();
      setError("Couldn't read this page. Wait for it to load and try again.");
    }, IMPORT_REPLY_TIMEOUT_MS);
  };

  const onMessage = (e: WebViewMessageEvent) => {
    const result = parseImportMessage(e.nativeEvent.data, pending.current);
    if (!result.ok && !pending.current) return; // stray message with no tap waiting: ignore
    stopWaiting();
    if (result.ok) setPreview(result.book);
    else setError(result.error);
  };

  // Stay on the site after saving so several books can be imported in a row.
  const confirm = () => {
    if (!preview) return;
    const saved = wishlist.saveExternal(preview);
    setPreview(null);
    if (saved) setSavedNote(`Saved “${preview.title}”. Open another book or go back to your wishlist.`);
    else setError('Already in your wishlist.');
  };

  // Hardware back walks back through the site first, then leaves the screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!nav.canGoBack) return false;
      web.current?.goBack();
      return true;
    });
    return () => sub.remove();
  }, [nav.canGoBack]);

  const onBook = isBookPage(nav.url);

  const duplicate = preview ? wishlist.has(webKey(preview.sourceUrl)) : false;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <WebView
          ref={web}
          source={{ uri: IMPORT_URL }}
          // Only books.toscrape.com may load; every other link is blocked.
          onShouldStartLoadWithRequest={(req) => isAllowedUrl(req.url)}
          setSupportMultipleWindows={false}
          onMessage={onMessage}
          onNavigationStateChange={(n) => { setNav({ url: n.url, canGoBack: n.canGoBack }); setError(null); setSavedNote(null); }}
          onLoadStart={() => { setLoading(true); setPageError(null); }}
          onLoadEnd={() => setLoading(false)}
          onError={(e) => setPageError(e.nativeEvent.description || 'The page failed to load.')}
          onHttpError={(e) => setPageError(`The page returned HTTP ${e.nativeEvent.statusCode}.`)}
        />
        {loading && !pageError && (
          <View style={{ position: 'absolute', top: 16, alignSelf: 'center' }}>
            <ActivityIndicator color={c.brand} />
          </View>
        )}
        {pageError && (
          <View style={[s.state, { position: 'absolute', inset: 0, backgroundColor: c.bg, justifyContent: 'center' }]}>
            <Text style={s.err}>{pageError}</Text>
            <Btn label="Retry" onPress={() => { setPageError(null); web.current?.reload(); }} />
          </View>
        )}
      </View>

      {/* Native button, outside the WebView. */}
      <View style={{ padding: 12, gap: 8, backgroundColor: c.card, borderTopWidth: 1, borderColor: c.line }}>
        {error && <Text style={s.err}>{error}</Text>}
        {savedNote && <Text style={{ color: c.green }}>{savedNote}</Text>}
        {!onBook && !error && !savedNote && <Text style={s.sub}>Browse the store and open any book to import it.</Text>}
        <Btn
          label={reading ? 'Reading page…' : onBook ? 'Import this item' : 'Open a book to import'}
          onPress={importItem}
          disabled={!onBook || loading || reading || !!pageError}
        />
      </View>

      <Modal visible={!!preview} transparent animationType="slide" onRequestClose={() => setPreview(null)}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }}>
          {preview && (
            <View style={{ backgroundColor: c.card, padding: 20, gap: 12, borderTopLeftRadius: 16, borderTopRightRadius: 16 }}>
              <Text style={s.h1}>Import this book?</Text>
              <View style={{ flexDirection: 'row', gap: 14 }}>
                <Image source={preview.image ?? undefined} style={{ width: 90, height: 120, borderRadius: 8, backgroundColor: c.line }} contentFit="cover" />
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={s.title}>{preview.title}</Text>
                  <Text style={s.price}>{preview.price ?? 'Price not available'}</Text>
                  <Text style={s.sub}>{preview.availability ?? 'Availability not available'}</Text>
                  <Text style={[s.sub, { fontSize: 11 }]} numberOfLines={2}>{preview.sourceUrl}</Text>
                </View>
              </View>
              {duplicate && <Text style={s.err}>Already in your wishlist.</Text>}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}><Btn label="Cancel" kind="ghost" onPress={() => setPreview(null)} /></View>
                <View style={{ flex: 1 }}><Btn label="Save to wishlist" onPress={confirm} disabled={duplicate} /></View>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}
