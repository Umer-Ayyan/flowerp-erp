import { useState } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { Text, Card, Chip, Searchbar, Button } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { showMessage } from 'react-native-flash-message';
import { api } from '../../src/lib/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function DeliveriesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['deliveries', search],
    queryFn: async () => {
      const res = await api.get(`/distribution/deliveries?search=${search}&page_size=50`);
      return res.data.items || [];
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ deliveryId, status }: { deliveryId: string; status: string }) =>
      api.patch(`/distribution/deliveries/${deliveryId}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      showMessage({ message: 'Status updated', type: 'success' });
    },
    onError: () => showMessage({ message: 'Failed to update', type: 'danger' }),
  });

  const STATUS_COLOR: Record<string, string> = {
    PENDING: '#f59e0b',
    OUT_FOR_DELIVERY: '#3b82f6',
    DELIVERED: '#10b981',
    FAILED: '#ef4444',
  };

  const renderDelivery = ({ item }: { item: any }) => (
    <Card style={styles.card} onPress={() => router.push(`/delivery/${item.id}` as any)}>
      <Card.Content>
        <View style={styles.row}>
          <View style={styles.info}>
            <Text variant="titleSmall" style={styles.number}>{item.delivery_number || item.id.slice(0, 8)}</Text>
            <Text variant="bodySmall" style={styles.customer}>{item.sales_order?.customer?.name}</Text>
            <Text variant="bodySmall" style={styles.address}>{item.delivery_address || 'No address'}</Text>
            <Text variant="bodySmall" style={styles.route}>{item.route?.name}</Text>
          </View>
          <View style={styles.actions}>
            <Chip compact style={{ backgroundColor: (STATUS_COLOR[item.status] || '#94a3b8') + '25' }}>
              <Text style={{ color: STATUS_COLOR[item.status] || '#94a3b8', fontSize: 11 }}>
                {item.status?.replace('_', ' ')}
              </Text>
            </Chip>
            {item.status === 'PENDING' && (
              <Button
                compact
                mode="outlined"
                onPress={() => updateMutation.mutate({ deliveryId: item.id, status: 'OUT_FOR_DELIVERY' })}
                style={styles.btn}
              >
                Start
              </Button>
            )}
            {item.status === 'OUT_FOR_DELIVERY' && (
              <Button
                compact
                mode="contained"
                onPress={() => router.push(`/delivery/${item.id}` as any)}
                style={styles.btn}
              >
                Deliver
              </Button>
            )}
          </View>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <View style={styles.container}>
      <Searchbar
        placeholder="Search deliveries..."
        value={search}
        onChangeText={setSearch}
        style={styles.search}
      />
      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        renderItem={renderDelivery}
        contentContainerStyle={styles.list}
        onRefresh={refetch}
        refreshing={isLoading}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="truck-outline" size={48} color="#cbd5e1" />
            <Text style={styles.emptyText}>No deliveries assigned</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  search: { margin: 16, backgroundColor: 'white' },
  list: { padding: 16, paddingTop: 0 },
  card: { marginBottom: 12, backgroundColor: 'white' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  info: { flex: 1 },
  number: { color: '#1e293b', fontWeight: 'bold' },
  customer: { color: '#475569', marginTop: 2 },
  address: { color: '#94a3b8', marginTop: 2 },
  route: { color: '#3b82f6', marginTop: 2, fontSize: 12 },
  actions: { alignItems: 'flex-end', gap: 8 },
  btn: { marginTop: 4 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyText: { color: '#94a3b8', marginTop: 12, fontSize: 16 },
});
