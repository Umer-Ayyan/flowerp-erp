import { useState } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { Text, Card, Chip, Searchbar, Button, Badge } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { showMessage } from 'react-native-flash-message';
import { api } from '../../src/lib/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const STATUS_COLORS: Record<string, string> = {
  APPROVED: '#f59e0b',
  PICKING: '#3b82f6',
  PICKED: '#10b981',
};

export default function PickingScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['orders-picking', search],
    queryFn: async () => {
      const res = await api.get(`/sales/orders?status=APPROVED,PICKING&search=${search}`);
      return res.data.items || [];
    },
  });

  const startPickingMutation = useMutation({
    mutationFn: (orderId: string) => api.post(`/sales/orders/${orderId}/start-picking`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders-picking'] });
      showMessage({ message: 'Picking started', type: 'success' });
    },
  });

  const completeMutation = useMutation({
    mutationFn: (orderId: string) => api.post(`/sales/orders/${orderId}/complete-picking`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders-picking'] });
      showMessage({ message: 'Order fully picked!', type: 'success' });
    },
  });

  const renderOrder = ({ item }: { item: any }) => (
    <Card style={styles.card} onPress={() => router.push(`/picking/${item.id}` as any)}>
      <Card.Content>
        <View style={styles.row}>
          <View style={styles.orderInfo}>
            <Text variant="titleMedium" style={styles.orderNum}>{item.number}</Text>
            <Text variant="bodySmall" style={styles.customerName}>{item.customer?.name}</Text>
            <Text variant="bodySmall" style={styles.meta}>
              {item.items?.length ?? 0} items · {item.warehouse?.name}
            </Text>
          </View>
          <View style={styles.rightCol}>
            <Chip compact style={{ backgroundColor: STATUS_COLORS[item.status] + '30' }}>
              <Text style={{ color: STATUS_COLORS[item.status], fontSize: 11 }}>{item.status}</Text>
            </Chip>
            {item.status === 'APPROVED' && (
              <Button
                compact
                mode="outlined"
                onPress={() => startPickingMutation.mutate(item.id)}
                style={styles.actionBtn}
                loading={startPickingMutation.isPending}
              >
                Start
              </Button>
            )}
            {item.status === 'PICKING' && (
              <Button
                compact
                mode="contained"
                onPress={() => completeMutation.mutate(item.id)}
                style={styles.actionBtn}
                loading={completeMutation.isPending}
              >
                Complete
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
        placeholder="Search orders..."
        value={search}
        onChangeText={setSearch}
        style={styles.search}
      />
      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        renderItem={renderOrder}
        contentContainerStyle={styles.list}
        onRefresh={refetch}
        refreshing={isLoading}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="package-variant-closed" size={48} color="#cbd5e1" />
            <Text style={styles.emptyText}>No orders to pick</Text>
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
  orderInfo: { flex: 1 },
  orderNum: { color: '#1e293b', fontWeight: 'bold' },
  customerName: { color: '#475569', marginTop: 2 },
  meta: { color: '#94a3b8', marginTop: 4 },
  rightCol: { alignItems: 'flex-end', gap: 8 },
  actionBtn: { marginTop: 4 },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyText: { color: '#94a3b8', marginTop: 12, fontSize: 16 },
});
