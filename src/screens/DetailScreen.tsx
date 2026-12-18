import type { ReactNode } from 'react';
import { FlatList, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import type { Product } from '../data/api';
import { useProduct } from '../hooks/useProduct';
import { wishlist } from '../store/wishlist';
import { Btn, c, s, State } from '../ui';

// Receives only an id and resolves the current data itself.
export function DetailScreen({ id, footer }: { id: number; footer?: (p: Product) => ReactNode }) {
  const { width } = useWindowDimensions();
  const { product, state, saved, retry } = useProduct(id);

  if (!product) return <State loading={state === 'loading'} error={state === 'error' ? "Couldn't load this product" : null} onRetry={retry} />;

  const images = product.images?.length ? product.images : [product.thumbnail];
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <FlatList
        data={images}
        horizontal
        pagingEnabled
        keyExtractor={(u, i) => `${i}:${u}`}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => (
          <Image source={item} style={{ width, height: width * 0.8, backgroundColor: c.card }} contentFit="contain" cachePolicy="disk" />
        )}
      />
      <Text style={[s.sub, { textAlign: 'center', marginTop: 6 }]}>
        {images.length} image{images.length > 1 ? 's' : ''}{images.length > 1 ? ' · swipe' : ''}
      </Text>
      <View style={{ padding: 16, gap: 10 }}>
        {state === 'loading' && <Text style={s.sub}>Updating…</Text>}
        {state === 'error' && (
          <Text style={{ color: c.red }}>
            Couldn't update — showing saved copy. <Text onPress={retry} style={{ color: c.brand }}>Retry</Text>
          </Text>
        )}
        <Text style={s.h1}>{product.title}</Text>
        <Text style={[s.price, { fontSize: 20 }]}>${product.price}</Text>
        <Text style={{ color: c.text }}>Rating {product.rating ?? '—'} ★   ·   Stock {product.stock ?? '—'}</Text>
        {!!product.description && <Text style={{ color: c.text, lineHeight: 21 }}>{product.description}</Text>}
        <Btn
          label={saved ? '♥ Saved — tap to unsave' : '♡ Save to wishlist'}
          kind={saved ? 'ghost' : 'primary'}
          onPress={() => wishlist.toggleProduct(product)}
        />
        {saved && footer?.(product)}
      </View>
    </ScrollView>
  );
}
