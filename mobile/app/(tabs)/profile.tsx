import { View, StyleSheet, Alert } from 'react-native';
import { Text, Card, Button, Avatar, Divider, List } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useAuthStore } from '../../src/store/auth.store';

export default function ProfileScreen() {
  const { user, orgSlug, logout } = useAuthStore();
  const router = useRouter();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/login');
        },
      },
    ]);
  };

  const initials = user?.full_name
    ?.split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?';

  return (
    <View style={styles.container}>
      <Card style={styles.profileCard}>
        <Card.Content style={styles.profileContent}>
          <Avatar.Text size={64} label={initials} style={styles.avatar} />
          <Text variant="titleLarge" style={styles.name}>{user?.full_name}</Text>
          <Text variant="bodyMedium" style={styles.email}>{user?.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{user?.role?.toUpperCase()?.replace(/_/g, ' ')}</Text>
          </View>
          <Text variant="bodySmall" style={styles.org}>Organization: {orgSlug}</Text>
        </Card.Content>
      </Card>

      <Card style={styles.infoCard}>
        <List.Section>
          <List.Subheader>Account</List.Subheader>
          <List.Item
            title="Permissions"
            description={`${user?.permissions?.length || 0} permissions granted`}
            left={(props) => <List.Icon {...props} icon="shield-check" />}
          />
          <Divider />
          <List.Item
            title="App Version"
            description="1.0.0"
            left={(props) => <List.Icon {...props} icon="information" />}
          />
        </List.Section>
      </Card>

      <Button
        mode="outlined"
        onPress={handleLogout}
        style={styles.logoutBtn}
        textColor="#ef4444"
        icon="logout"
      >
        Sign Out
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  profileCard: { backgroundColor: 'white', marginBottom: 16 },
  profileContent: { alignItems: 'center', padding: 24 },
  avatar: { backgroundColor: '#1e40af', marginBottom: 12 },
  name: { fontWeight: 'bold', color: '#1e293b' },
  email: { color: '#64748b', marginTop: 4 },
  roleBadge: { backgroundColor: '#dbeafe', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginTop: 8 },
  roleText: { color: '#1e40af', fontSize: 12, fontWeight: '600' },
  org: { color: '#94a3b8', marginTop: 8 },
  infoCard: { backgroundColor: 'white', marginBottom: 16 },
  logoutBtn: { borderColor: '#ef4444', marginTop: 8 },
});
