import { Text, View } from 'react-native';
import { useBackgroundRefresh } from './backgroundRefresh';
import { Btn, c, s } from '../ui';

const LABEL: Record<string, string> = {
  queued: 'Queued, waiting for network…',
  running: 'Refreshing in background…',
  retrying: 'Network problem, retrying…',
  succeeded: 'Refreshed in background.',
};

export function RefreshPanel({ id }: { id: number }) {
  const { status, pending, note, refresh } = useBackgroundRefresh(id);
  return (
    <View style={{ gap: 6 }}>
      <Btn label="Refresh in background" kind="ghost" onPress={refresh} />
      {status.state === 'failed' ? (
        <Text style={s.err}>Refresh failed: {status.error ?? 'unknown error'}</Text>
      ) : (
        LABEL[status.state] && <Text style={{ color: pending ? c.sub : c.green }}>{LABEL[status.state]}</Text>
      )}
      {note && <Text style={s.sub}>{note}</Text>}
    </View>
  );
}
