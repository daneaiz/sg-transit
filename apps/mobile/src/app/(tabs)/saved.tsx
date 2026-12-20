import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { stops, theme } from '@transport/shared';
import { AlertBanner } from '../../components/AlertBanner';
import { StopCard } from '../../components/StopCard';
import { useFavourites } from '../../hooks/useFavourites';
import { savedEntries } from '../../lib/saved';

export default function Saved() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { codes } = useFavourites();
  const [refreshToken, setRefreshToken] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const entries = useMemo(() => savedEntries(codes, stops), [codes]);

  return (
    <FlatList
      style={{ backgroundColor: p.bg }}
      data={entries}
      ListHeaderComponent={<AlertBanner />}
      keyExtractor={(e) => e.code}
      renderItem={({ item }) => <StopCard code={item.code} stop={item.stop} refreshToken={refreshToken} />}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            setRefreshToken((t) => t + 1);
            setTimeout(() => setRefreshing(false), 800);
          }}
        />
      }
      contentContainerStyle={entries.length === 0 ? styles.emptyWrap : undefined}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={{ color: p.mute, fontSize: 16 }}>Tap ★ on a stop to keep it here.</Text>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', padding: 24 },
});
