import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Colors } from '../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../src/api/client';
import { useAuthStore } from '../../src/stores/authStore';

export default function PackagesScreen() {
  const user = useAuthStore((s) => s.user);
  const [packages, setPackages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPkgs = async () => {
    try {
      if (!user?.id) {
        setPackages([]);
        return;
      }

      const { data, error } = await supabase
        .from('packages')
        .select('*')
        .eq('sender_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      const normalized = (data || []).map((pkg: any) => ({
        ...pkg,
        size: pkg.size ?? pkg.package_size,
        departure: pkg.departure ?? pkg.departure_text,
        destination: pkg.destination ?? pkg.destination_text,
        receiver_name: pkg.receiver_name ?? pkg.recipient_name,
        receiver_phone: pkg.receiver_phone ?? pkg.recipient_phone,
      }));

      setPackages(normalized);
    } catch (e) { console.error(e); }
    finally { setLoading(false); setRefreshing(false); }
  };

  useFocusEffect(useCallback(() => { fetchPkgs(); }, []));

  const statusInfo = (s: string) => {
    switch (s) {
      case 'pending': return { label: 'În căutare', color: Colors.warning, icon: 'search' };
      case 'accepted': return { label: 'Preluată', color: Colors.sender, icon: 'checkmark-circle' };
      case 'in_transit': return { label: 'În tranzit', color: Colors.driver, icon: 'car' };
      case 'delivered': return { label: 'Livrat', color: Colors.success, icon: 'checkmark-done-circle' };
      default: return { label: s, color: Colors.textTertiary, icon: 'help-circle' };
    }
  };

  const sizeEmoji = (sz: string) => {
    switch (sz) { case 'S': return 'S'; case 'M': return 'M'; case 'L': return 'L'; default: return sz; }
  };

  const renderPackage = ({ item }: { item: any }) => {
    const si = statusInfo(item.status);
    return (
      <View testID={`pkg-${item.id}`} style={st.card}>
        <View style={st.cardHeader}>
          <View style={[st.sizeBadge, { backgroundColor: Colors.senderGlow }]}>
            <Text style={st.sizeText}>{sizeEmoji(item.size)}</Text>
          </View>
          <View style={st.headerMid}>
            <Text style={st.pkgRoute}>{item.departure} → {item.destination}</Text>
            <View style={[st.statusBadge, { backgroundColor: si.color + '20' }]}>
              <Ionicons name={si.icon as any} size={12} color={si.color} />
              <Text style={[st.statusLabel, { color: si.color }]}>{si.label}</Text>
            </View>
          </View>
          <Text style={st.price}>{item.price} RON</Text>
        </View>

        <View style={st.receiverRow}>
          <Ionicons name="person-outline" size={14} color={Colors.textTertiary} />
          <Text style={st.receiverText}>Destinatar: {item.receiver_name}</Text>
          <Text style={st.receiverPhone}>{item.receiver_phone}</Text>
        </View>

        {item.pin && (
          <View style={st.pinRow}>
            <Ionicons name="key-outline" size={14} color={Colors.sender} />
            <Text style={st.pinLabel}>PIN confirmare:</Text>
            <Text style={st.pinValue}>{item.pin}</Text>
          </View>
        )}
      </View>
    );
  };

  if (loading) return <SafeAreaView style={st.container}><ActivityIndicator color={Colors.sender} size="large" style={{ marginTop: 100 }} /></SafeAreaView>;

  return (
    <SafeAreaView style={st.container}>
      <Text style={st.title}>Pachetele Mele</Text>
      <FlatList
        testID="packages-list"
        data={packages}
        renderItem={renderPackage}
        keyExtractor={(item) => item.id}
        contentContainerStyle={st.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPkgs(); }} tintColor={Colors.sender} />}
        ListEmptyComponent={
          <View style={st.empty}>
            <Ionicons name="cube-outline" size={64} color={Colors.border} />
            <Text style={st.emptyText}>Niciun pachet trimis</Text>
            <Text style={st.emptySubtext}>Trimite primul tău pachet cu un șofer de încredere</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.trueBlack },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -1, paddingHorizontal: 20, paddingTop: 16, marginBottom: 16 },
  list: { paddingHorizontal: 20, paddingBottom: 20 },

  card: { backgroundColor: Colors.cardBg, borderRadius: 20, borderWidth: 1, borderColor: Colors.glassEdge, padding: 18, marginBottom: 14 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  sizeBadge: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  sizeText: { fontSize: 18, fontWeight: '900', color: Colors.sender },
  headerMid: { flex: 1 },
  pkgRoute: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, marginTop: 4, alignSelf: 'flex-start' },
  statusLabel: { fontSize: 11, fontWeight: '700' },
  price: { fontSize: 18, fontWeight: '900', color: Colors.sender },

  receiverRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  receiverText: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
  receiverPhone: { fontSize: 13, color: Colors.textTertiary },

  pinRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.senderGlow, borderRadius: 10, padding: 10,
  },
  pinLabel: { fontSize: 13, color: Colors.textSecondary, fontWeight: '500' },
  pinValue: { fontSize: 16, fontWeight: '900', color: Colors.sender, letterSpacing: 2 },

  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '700', color: Colors.textSecondary },
  emptySubtext: { fontSize: 14, color: Colors.textTertiary, textAlign: 'center', paddingHorizontal: 40 },
});
