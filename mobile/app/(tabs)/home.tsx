import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { Text, Card, Chip } from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../src/lib/api';
import { useAuthStore } from '../../src/store/auth.store';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface DashboardStats {
  orders_today: number;
  revenue_today: number;
  pending_deliveries: number;
  low_stock_items: number;
}

export default function HomeScreen() {
  const { user } = useAuthStore();

  const { data: stats, isLoading, refetch } = useQuery<DashboardStats>({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await api.get('/reporting/dashboard');
      return res.data;
    },
  });

  const { data: pendingOrders } = useQuery({
    queryKey: ['my-orders'],
    queryFn: async () => {
      const res = await api.get('/sales/orders?status=PICKING&page_size=5');
      return res.data.items || [];
    },
  });

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
    >
      <View style={styles.greeting}>
        <Text variant="headlineSmall" style={styles.greetText}>Hello, {user?.full_name?.split(' ')[0]}</Text>
        <Text variant="bodySmall" style={styles.subText}>Today's overview</Text>
      </View>

      <View style={styles.statsRow}>
        <StatCard icon="clipboard-list" label="Orders Today" value={stats?.orders_today ?? 0} color="#1e40af" />
        <StatCard icon="truck-delivery" label="Pending Deliveries" value={stats?.pending_deliveries ?? 0} color="#059669" />
      </View>
      <View style={styles.statsRow}>
        <StatCard icon="currency-inr" label="Revenue Today" value={`PKR ${(stats?.revenue_today ?? 0).toLocaleString()}`} color="#7c3aed" />
        <StatCard icon="alert-circle" label="Low Stock Items" value={stats?.low_stock_items ?? 0} color="#dc2626" />
      </View>

      <View style={styles.section}>
        <Text variant="titleMedium" style={styles.sectionTitle}>Pending Picks</Text>
        {pendingOrders?.length === 0 && (
          <Text style={styles.emptyText}>No orders to pick right now</Text>
        )}
        {pendingOrders?.map((order: any) => (
          <Card key={order.id} style={styles.orderCard}>
            <Card.Content>
              <View style={styles.orderRow}>
                <View>
                  <Text variant="titleSmall">{order.number}</Text>
                  <Text variant="bodySmall" style={styles.customerText}>{order.customer?.name}</Text>
                </View>
                <Chip compact style={styles.statusChip}>PICKING</Chip>
              </View>
            </Card.Content>
          </Card>
        ))}
      </View>
    </ScrollView>
  );
}

function StatCard({ icon, label, value, color }: { icon: string; label: string; value: any; color: string }) {
  return (
    <Card style={styles.statCard}>
      <Card.Content style={styles.statContent}>
        <MaterialCommunityIcons name={icon as any} size={28} color={color} />
        <Text variant="headlineSmall" style={[styles.statValue, { color }]}>{value}</Text>
        <Text variant="bodySmall" style={styles.statLabel}>{label}</Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  greeting: { padding: 20, paddingBottom: 8 },
  greetText: { color: '#1e293b', fontWeight: 'bold' },
  subText: { color: '#64748b' },
  statsRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 12, marginBottom: 12 },
  statCard: { flex: 1, backgroundColor: 'white' },
  statContent: { alignItems: 'center', paddingVertical: 16 },
  statValue: { fontWeight: 'bold', marginTop: 4 },
  statLabel: { color: '#64748b', textAlign: 'center', marginTop: 2 },
  section: { padding: 16 },
  sectionTitle: { color: '#1e293b', fontWeight: 'bold', marginBottom: 12 },
  orderCard: { backgroundColor: 'white', marginBottom: 8 },
  orderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  customerText: { color: '#64748b', marginTop: 2 },
  statusChip: { backgroundColor: '#dbeafe' },
  emptyText: { color: '#94a3b8', textAlign: 'center', paddingVertical: 20 },
});
