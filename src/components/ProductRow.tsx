import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import type { Product } from '../data/api';
import { djKey, useSaved, wishlist } from '../store/wishlist';
import { c, Heart, s } from '../ui';

// Each row subscribes to its own saved flag, so toggling anywhere re-renders only this row.
export const ProductRow = memo(function ProductRow({ p, onOpen }: { p: Product; onOpen: (id: number) => void }) {
  const saved = useSaved(djKey(p.id));
  return (
    <Pressable onPress={() => onOpen(p.id)} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
      <Image source={p.thumbnail} style={s.thumb} cachePolicy="disk" />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.title} numberOfLines={2}>{p.title}</Text>
        <Text style={s.price}>${p.price}</Text>
        {saved && <Text style={{ color: c.red, fontSize: 12 }}>Saved</Text>}
      </View>
      <Heart saved={saved} onPress={() => wishlist.toggleProduct(p)} />
    </Pressable>
  );
});
