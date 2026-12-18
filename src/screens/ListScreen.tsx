import { useState } from 'react';
import { ActivityIndicator, FlatList, Text, TextInput, View } from 'react-native';
import { useProductSearch } from '../hooks/useProductSearch';
import { ProductRow } from '../components/ProductRow';
import { c, s, State } from '../ui';

export function ListScreen({ onOpen }: { onOpen: (id: number) => void }) {
  const [query, setQuery] = useState('');
  const { items, total, state, moreState, error, hasMore, loadMore, retry } = useProductSearch(query);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 12, backgroundColor: c.card, borderBottomWidth: 1, borderColor: c.line }}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search products"
          autoCorrect={false}
          style={{ backgroundColor: c.bg, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 }}
        />
      </View>
      <FlatList
        data={items}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => <ProductRow p={item} onOpen={onOpen} />}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <State
            loading={state === 'loading'}
            error={state === 'error' ? error : null}
            empty={state === 'idle' ? `No products found${query.trim() ? ` for "${query.trim()}"` : ''}` : undefined}
            onRetry={retry}
          />
        }
        ListFooterComponent={
          moreState === 'loading' ? (
            <ActivityIndicator style={{ margin: 16 }} color={c.brand} />
          ) : moreState === 'error' ? (
            <State error="Couldn't load more" onRetry={retry} />
          ) : items.length > 0 && !hasMore ? (
            <Text style={[s.sub, { textAlign: 'center', margin: 16 }]}>End of results · {total}</Text>
          ) : undefined
        }
      />
    </View>
  );
}
