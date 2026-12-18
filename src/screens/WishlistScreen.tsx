import { FlatList, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useWishlist, wishlist, type Item } from '../store/wishlist';
import { Btn, c, Heart, s, State } from '../ui';

export function WishlistScreen({ onOpen, onImport }: { onOpen: (id: number) => void; onImport: () => void }) {
  const items = useWishlist();
  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 12 }}>
        <Btn label="Import from website" kind="ghost" onPress={onImport} />
      </View>
      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        renderItem={({ item }) => <WishRow item={item} onOpen={onOpen} />}
        ListEmptyComponent={<State empty="Your wishlist is empty. Tap ♡ on a product to save it." />}
      />
    </View>
  );
}

function WishRow({ item, onOpen }: { item: Item; onOpen: (id: number) => void }) {
  const dj = item.kind === 'dummyjson';
  const title = dj ? item.product.title : item.title;
  const price = dj ? `$${item.product.price}` : item.price ?? 'Price unavailable';
  const image = dj ? item.product.thumbnail : item.image;
  return (
    <Pressable onPress={() => dj && onOpen(item.productId)} style={({ pressed }) => [s.row, pressed && dj && { opacity: 0.7 }]}>
      <Image source={image ?? undefined} style={s.thumb} cachePolicy="disk" />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.title} numberOfLines={2}>{title}</Text>
        <Text style={s.price}>{price}</Text>
        {!dj && <Text style={{ color: c.sub, fontSize: 12 }}>From website · {item.availability ?? 'availability unknown'}</Text>}
      </View>
      <Heart saved onPress={() => wishlist.remove(item.key)} />
    </Pressable>
  );
}
