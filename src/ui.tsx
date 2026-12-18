import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

export const c = { bg: '#F6F7F9', card: '#FFFFFF', text: '#111827', sub: '#6B7280', line: '#E5E7EB', brand: '#2563EB', red: '#DC2626', green: '#059669' };

export function Btn({ label, onPress, kind = 'primary', disabled }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, kind === 'ghost' && s.ghost, kind === 'danger' && { backgroundColor: c.red }, (pressed || disabled) && { opacity: 0.6 }]}
    >
      <Text style={[s.btnText, kind === 'ghost' && { color: c.brand }]}>{label}</Text>
    </Pressable>
  );
}

export function Heart({ saved, onPress }: { saved: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={12} accessibilityLabel={saved ? 'Unsave' : 'Save'} style={s.heart}>
      <Text style={{ fontSize: 22, color: saved ? c.red : c.sub }}>{saved ? '♥' : '♡'}</Text>
    </Pressable>
  );
}

export function State({ loading, error, empty, onRetry }: { loading?: boolean; error?: string | null; empty?: string; onRetry?: () => void }) {
  if (loading) return <View style={s.state}><ActivityIndicator color={c.brand} /></View>;
  if (error)
    return (
      <View style={s.state}>
        <Text style={s.err}>{error}</Text>
        {onRetry && <Btn label="Retry" onPress={onRetry} />}
      </View>
    );
  if (empty) return <View style={s.state}><Text style={s.sub}>{empty}</Text></View>;
  return null;
}

export const s = StyleSheet.create({
  btn: { backgroundColor: c.brand, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center' },
  ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: c.brand },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  heart: { padding: 6 },
  state: { padding: 24, alignItems: 'center', gap: 12 },
  err: { color: c.red, textAlign: 'center' },
  sub: { color: c.sub },
  h1: { fontSize: 22, fontWeight: '700', color: c.text },
  title: { fontSize: 15, fontWeight: '600', color: c.text },
  price: { fontSize: 15, fontWeight: '700', color: c.green },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: c.card, borderBottomWidth: 1, borderColor: c.line },
  thumb: { width: 64, height: 64, borderRadius: 8, backgroundColor: c.line },
});
