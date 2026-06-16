import { useState, useRef } from 'react';
import { View, StyleSheet, FlatList, Alert } from 'react-native';
import { Text, Card, Button, TextInput, Chip, IconButton } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { showMessage } from 'react-native-flash-message';
import { api } from '../../src/lib/api';

export default function PickingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showScanner, setShowScanner] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [pickedQtys, setPickedQtys] = useState<Record<string, number>>({});
  const scanned = useRef(false);

  const { data: order } = useQuery({
    queryKey: ['order', id],
    queryFn: async () => {
      const res = await api.get(`/sales/orders/${id}`);
      return res.data;
    },
  });

  const completeMutation = useMutation({
    mutationFn: () => api.post(`/sales/orders/${id}/complete-picking`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders-picking'] });
      showMessage({ message: 'Order picking completed!', type: 'success' });
      router.back();
    },
  });

  const handleBarcode = ({ data: barcode }: { data: string }) => {
    if (scanned.current) return;
    scanned.current = true;
    setShowScanner(false);

    const matchedItem = order?.items?.find(
      (item: any) => item.product?.barcode === barcode || item.product?.sku === barcode
    );

    if (matchedItem) {
      showMessage({ message: `Scanned: ${matchedItem.product.name}`, type: 'success' });
      setPickedQtys((prev) => ({
        ...prev,
        [matchedItem.id]: Math.min(
          (prev[matchedItem.id] || 0) + 1,
          matchedItem.quantity
        ),
      }));
    } else {
      showMessage({ message: 'Product not found in this order', type: 'warning' });
    }

    setTimeout(() => { scanned.current = false; }, 2000);
  };

  const handleScanPress = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert('Camera permission required', 'Please grant camera access in settings.');
        return;
      }
    }
    setShowScanner(true);
  };

  const allPicked = order?.items?.every(
    (item: any) => (pickedQtys[item.id] || 0) >= item.quantity
  );

  if (showScanner) {
    return (
      <View style={styles.scanner}>
        <CameraView
          style={StyleSheet.absoluteFillObject}
          barcodeScannerSettings={{ barcodeTypes: ['qr', 'ean13', 'ean8', 'code128', 'code39'] }}
          onBarcodeScanned={handleBarcode}
        />
        <View style={styles.scannerOverlay}>
          <View style={styles.scannerFrame} />
          <Text style={styles.scannerHint}>Point camera at barcode</Text>
          <Button mode="contained" onPress={() => setShowScanner(false)} style={styles.cancelBtn}>
            Cancel
          </Button>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" onPress={() => router.back()} />
        <View>
          <Text variant="titleLarge" style={styles.orderNum}>{order?.number}</Text>
          <Text variant="bodySmall" style={styles.customer}>{order?.customer?.name}</Text>
        </View>
        <IconButton icon="barcode-scan" onPress={handleScanPress} iconColor="#1e40af" />
      </View>

      <FlatList
        data={order?.items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const picked = pickedQtys[item.id] || 0;
          const isDone = picked >= item.quantity;
          return (
            <Card style={[styles.itemCard, isDone && styles.itemDone]}>
              <Card.Content>
                <View style={styles.itemRow}>
                  <View style={styles.itemInfo}>
                    <Text variant="titleSmall">{item.product?.name}</Text>
                    <Text variant="bodySmall" style={styles.sku}>SKU: {item.product?.sku}</Text>
                    {item.product?.barcode && (
                      <Text variant="bodySmall" style={styles.sku}>Barcode: {item.product.barcode}</Text>
                    )}
                  </View>
                  <View style={styles.itemQty}>
                    <Chip compact style={{ backgroundColor: isDone ? '#d1fae5' : '#fef3c7' }}>
                      <Text style={{ color: isDone ? '#059669' : '#d97706' }}>
                        {picked}/{item.quantity}
                      </Text>
                    </Chip>
                    <View style={styles.qtyButtons}>
                      <IconButton
                        icon="minus"
                        size={16}
                        onPress={() => setPickedQtys((p) => ({ ...p, [item.id]: Math.max(0, (p[item.id] || 0) - 1) }))}
                      />
                      <IconButton
                        icon="plus"
                        size={16}
                        onPress={() => setPickedQtys((p) => ({
                          ...p,
                          [item.id]: Math.min(item.quantity, (p[item.id] || 0) + 1),
                        }))}
                      />
                    </View>
                  </View>
                </View>
              </Card.Content>
            </Card>
          );
        }}
      />

      <View style={styles.footer}>
        <Button
          mode="contained"
          onPress={() => completeMutation.mutate()}
          loading={completeMutation.isPending}
          disabled={!allPicked || completeMutation.isPending}
          style={styles.completeBtn}
          contentStyle={styles.completeBtnContent}
        >
          {allPicked ? 'Complete Picking' : 'Pick All Items First'}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 8, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  orderNum: { color: '#1e293b', fontWeight: 'bold' },
  customer: { color: '#64748b' },
  list: { padding: 16 },
  itemCard: { marginBottom: 10, backgroundColor: 'white' },
  itemDone: { borderLeftWidth: 4, borderLeftColor: '#10b981' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  itemInfo: { flex: 1 },
  sku: { color: '#94a3b8', marginTop: 2 },
  itemQty: { alignItems: 'center' },
  qtyButtons: { flexDirection: 'row', alignItems: 'center' },
  footer: { padding: 16, backgroundColor: 'white', borderTopWidth: 1, borderTopColor: '#e2e8f0' },
  completeBtn: { borderRadius: 8 },
  completeBtnContent: { paddingVertical: 6 },
  scanner: { flex: 1 },
  scannerOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  scannerFrame: { width: 250, height: 250, borderWidth: 2, borderColor: '#1e40af', borderRadius: 12, backgroundColor: 'transparent' },
  scannerHint: { color: 'white', marginTop: 16, fontSize: 16, textShadowColor: '#000', textShadowRadius: 4 },
  cancelBtn: { marginTop: 24 },
});
