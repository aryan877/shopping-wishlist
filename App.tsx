import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Linking, Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ListScreen } from './src/screens/ListScreen';
import { DetailScreen } from './src/screens/DetailScreen';
import { WishlistScreen } from './src/screens/WishlistScreen';
import { ImportScreen } from './src/screens/ImportScreen';
import { RefreshPanel } from './src/refresh/RefreshPanel';
import { c, s } from './src/ui';

type Tab = 'products' | 'wishlist';
type Route = { name: 'detail'; id: number } | { name: 'import' };

// Deep link used by the notification later: wishlist://product/12
export function parseLink(url?: string | null): number | null {
  const m = url?.match(/^wishlist:\/\/product\/(\d+)/);
  return m ? Number(m[1]) : null;
}

function Shell() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('products');
  const [stack, setStack] = useState<Route[]>([]);
  const top = stack[stack.length - 1];

  const push = useCallback((r: Route) => setStack((st) => [...st, r]), []);
  const pop = useCallback(() => setStack((st) => st.slice(0, -1)), []);
  const openProduct = useCallback((id: number) => push({ name: 'detail', id }), [push]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length) { pop(); return true; }
      if (tab !== 'products') { setTab('products'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop]);

  useEffect(() => {
    Linking.getInitialURL().then((u) => { const id = parseLink(u); if (id) openProduct(id); });
    const sub = Linking.addEventListener('url', ({ url }) => { const id = parseLink(url); if (id) openProduct(id); });
    return () => sub.remove();
  }, [openProduct]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      {/* Tabs stay mounted so the list keeps its query and scroll position. */}
      <View style={{ flex: 1, display: top ? 'none' : 'flex' }}>
        <Header title={tab === 'products' ? 'Products' : 'Wishlist'} />
        <View style={{ flex: 1, display: tab === 'products' ? 'flex' : 'none' }}>
          <ListScreen onOpen={openProduct} />
        </View>
        <View style={{ flex: 1, display: tab === 'wishlist' ? 'flex' : 'none' }}>
          <WishlistScreen onOpen={openProduct} onImport={() => push({ name: 'import' })} />
        </View>
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.line, backgroundColor: c.card, paddingBottom: insets.bottom }}>
          {(['products', 'wishlist'] as Tab[]).map((t) => (
            <Pressable key={t} onPress={() => setTab(t)} style={{ flex: 1, padding: 14, alignItems: 'center' }}>
              <Text style={{ fontWeight: '600', color: tab === t ? c.brand : c.sub }}>{t === 'products' ? 'Products' : 'Wishlist'}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {top && (
        <View style={{ flex: 1, paddingBottom: insets.bottom }}>
          <Header title={top.name === 'detail' ? 'Details' : 'Import from website'} onBack={pop} />
          {top.name === 'detail' ? (
            <DetailScreen key={`${stack.length}-${top.id}`} id={top.id} footer={(p) => <RefreshPanel id={p.id} />} />
          ) : (
            <ImportScreen />
          )}
        </View>
      )}
      <StatusBar style="dark" />
    </View>
  );
}

function Header({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: c.card, borderBottomWidth: 1, borderColor: c.line }}>
      {onBack && (
        <Pressable onPress={onBack} hitSlop={12} style={{ marginRight: 12 }}>
          <Text style={{ fontSize: 20, color: c.brand }}>←</Text>
        </Pressable>
      )}
      <Text style={s.h1}>{title}</Text>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}
