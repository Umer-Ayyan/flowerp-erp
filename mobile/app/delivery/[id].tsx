import { useState } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { Text, Card, Button, TextInput, Chip, IconButton, Divider } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { showMessage } from 'react-native-flash-message';
import { api } from '../../src/lib/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function DeliveryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState('');
  const [collectAmount, setCollectAmount] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState<'DELIVERED' | 'FAILED'>('DELIVERED');

  const { data: delivery } = useQuery({
    queryKey: ['delivery', id],
    queryFn: async () => {
      const res = await api.get(`/distribution/deliveries/${id}`);
      return res.data;
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      let coords = null;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          coords = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
        }
      } catch {}

      return api.patch(`/distribution/deliveries/${id}`, {
        status: deliveryStatus,
        notes: notes || undefined,
        collected_amount: collectAmount ? parseFloat(collectAmount) : undefined,
        delivery_latitude: coords?.latitude,
        delivery_longitude: coords?.longitude,
        delivered_at: new Date().toISOString(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deliveries'] });
      showMessage({
        message: deliveryStatus === 'DELIVERED' ? 'Delivery confirmed!' : 'Delivery marked as failed',
        type: deliveryStatus === 'DELIVERED' ? 'success' : 'warning',
      });
      router.back();
    },
    onError: () => showMessage({ message: 'Failed to update delivery', type: 'danger' }),
  });

  const handleConfirm = () => {
    Alert.alert(
      deliveryStatus === 'DELIVERED' ? 'Confirm Delivery' : 'Mark as Failed',
      deliveryStatus === 'DELIVERED'
        ? 'Mark this delivery as successfully delivered?'
        : 'Mark this delivery as failed?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', onPress: () => confirmMutation.mutate() },
      ]
    );
  };

  const order = delivery?.sales_order;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => router.back()} />
        <Text variant="titleLarge" style={styles.title}>Delivery Confirmation</Text>
      </View>

      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.sectionTitle}>Customer Info</Text>
          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="account" size={16} color="#64748b" />
            <Text style={styles.infoText}>{order?.customer?.name}</Text>
          </View>
          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="map-marker" size={16} color="#64748b" />
            <Text style={styles.infoText}>{delivery?.delivery_address || order?.customer?.address}</Text>
          </View>
          {order?.customer?.phone && (
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="phone" size={16} color="#64748b" />
              <Text style={styles.infoText}>{order.customer.phone}</Text>
            </View>
          )}
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.sectionTitle}>Order Items</Text>
          {order?.items?.map((item: any, index: number) => (
            <View key={item.id}>
              {index > 0 && <Divider style={styles.divider} />}
              <View style={styles.itemRow}>
                <View style={styles.itemInfo}>
                  <Text variant="bodyMedium">{item.product?.name}</Text>
                  <Text variant="bodySmall" style={styles.itemSku}>SKU: {item.product?.sku}</Text>
                </View>
                <Text variant="bodyMedium" style={styles.itemQty}>x{item.quantity}</Text>
              </View>
            </View>
          ))}
          <Divider style={styles.divider} />
          <View style={styles.totalRow}>
            <Text variant="titleSmall">Total Amount</Text>
            <Text variant="titleSmall" style={styles.totalAmount}>
              PKR {order?.total_amount?.toLocaleString()}
            </Text>
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.sectionTitle}>Delivery Confirmation</Text>

          <View style={styles.statusRow}>
            <Text variant="bodySmall" style={styles.label}>Status</Text>
            <View style={styles.statusChips}>
              <Chip
                selected={deliveryStatus === 'DELIVERED'}
                onPress={() => setDeliveryStatus('DELIVERED')}
                selectedColor="#10b981"
                style={deliveryStatus === 'DELIVERED' ? styles.chipSelected : styles.chip}
              >
                Delivered
              </Chip>
              <Chip
                selected={deliveryStatus === 'FAILED'}
                onPress={() => setDeliveryStatus('FAILED')}
                selectedColor="#ef4444"
                style={deliveryStatus === 'FAILED' ? styles.chipFailedSelected : styles.chip}
              >
                Failed
              </Chip>
            </View>
          </View>

          <TextInput
            label="Amount Collected (PKR)"
            value={collectAmount}
            onChangeText={setCollectAmount}
            keyboardType="decimal-pad"
            style={styles.input}
            placeholder="0.00"
          />

          <TextInput
            label="Notes"
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
            style={styles.input}
            placeholder="e.g. Left with security, customer absent..."
          />

          <Button
            mode="contained"
            onPress={handleConfirm}
            loading={confirmMutation.isPending}
            disabled={confirmMutation.isPending}
            style={[styles.confirmBtn, deliveryStatus === 'FAILED' && styles.failedBtn]}
            contentStyle={styles.confirmBtnContent}
          >
            {deliveryStatus === 'DELIVERED' ? 'Confirm Delivery' : 'Mark as Failed'}
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 8, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  title: { color: '#1e293b', fontWeight: 'bold' },
  card: { margin: 16, marginBottom: 0, backgroundColor: 'white' },
  sectionTitle: { color: '#1e293b', fontWeight: 'bold', marginBottom: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  infoText: { color: '#475569', flex: 1 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  itemInfo: { flex: 1 },
  itemSku: { color: '#94a3b8' },
  itemQty: { color: '#1e293b', fontWeight: '600' },
  divider: { marginVertical: 4 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 },
  totalAmount: { color: '#1e40af', fontWeight: 'bold' },
  statusRow: { marginBottom: 12 },
  label: { color: '#64748b', marginBottom: 8 },
  statusChips: { flexDirection: 'row', gap: 8 },
  chip: { backgroundColor: '#f1f5f9' },
  chipSelected: { backgroundColor: '#d1fae5' },
  chipFailedSelected: { backgroundColor: '#fee2e2' },
  input: { marginBottom: 12, backgroundColor: 'white' },
  confirmBtn: { marginTop: 8 },
  failedBtn: { backgroundColor: '#ef4444' },
  confirmBtnContent: { paddingVertical: 6 },
});
