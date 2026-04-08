import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Colors } from '../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../src/api/client';
import { useAuthStore } from '../../src/stores/authStore';

export default function MyRidesScreen() {
  const [rides, setRides] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const user = useAuthStore((s) => s.user);
  const fetchRides = async () => {
    try {
      if (!user?.id) {
        setRides([]);
        return; 
      }

      const { data, error } = await supabase
        .from('rides')
        .select('*')
        .eq('driver_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      setRides(data || []);

    } catch (e) {
      console.error("Eroare la aducerea curselor:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  useFocusEffect(
    useCallback(() => {
      fetchRides();
    }, [user])
  );
  useFocusEffect(useCallback(() => { fetchRides(); }, []));

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return Colors.success;
      case 'completed': return Colors.driver;
      case 'cancelled': return Colors.error;
      default: return Colors.textTertiary;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active': return 'Activă';
      case 'completed': return 'Finalizată';
      case 'cancelled': return 'Anulată';
      default: return status;
    }
  };

  const renderRide = ({ item }: { item: any }) => (
    <View testID={`ride-card-${item.id}`} style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '20' }]}>
          <View style={[styles.statusDot, { backgroundColor: getStatusColor(item.status) }]} />
          <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>{getStatusLabel(item.status)}</Text>
        </View>
        <Text style={styles.price}>{item.price} RON</Text>
      </View>

      <View style={styles.route}>
        <View style={styles.routeDots}>
          <View style={[styles.dot, { backgroundColor: Colors.driver }]} />
          <View style={styles.dotLine} />
          <View style={[styles.dot, { backgroundColor: Colors.error }]} />
        </View>
        <View style={styles.routeTexts}>
          <Text style={styles.cityText}>{item.departure}</Text>
          <Text style={styles.cityText}>{item.destination}</Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <View style={styles.infoChip}>
          <Ionicons name="calendar-outline" size={14} color={Colors.textTertiary} />
          <Text style={styles.infoText}>{item.date} • {item.time}</Text>
        </View>
        <View style={styles.infoChip}>
          <Ionicons name="people-outline" size={14} color={Colors.textTertiary} />
          <Text style={styles.infoText}>{item.booked_seats || 0}/{item.available_seats + (item.booked_seats || 0)} locuri</Text>
        </View>
        {item.accept_packages && (
          <View style={[styles.infoChip, { borderColor: Colors.sender }]}>
            <Ionicons name="cube-outline" size={14} color={Colors.sender} />
            <Text style={[styles.infoText, { color: Colors.sender }]}>Pachete</Text>
          </View>
        )}
      </View>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator color={Colors.driver} size="large" style={{ marginTop: 100 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Cursele Mele</Text>
      <FlatList
        testID="rides-list"
        data={rides}
        renderItem={renderRide}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); fetchRides(); }}
            tintColor={Colors.driver}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="car-outline" size={64} color={Colors.border} />
            <Text style={styles.emptyText}>Nu ai publicat nicio cursă</Text>
            <Text style={styles.emptySubtext}>Publică prima ta cursă din tab-ul Publică</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.trueBlack },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -1, paddingHorizontal: 20, paddingTop: 16, marginBottom: 16 },
  list: { paddingHorizontal: 20, paddingBottom: 20 },

  card: {
    backgroundColor: Colors.cardBg, borderRadius: 20,
    borderWidth: 1, borderColor: Colors.glassEdge,
    padding: 20, marginBottom: 14,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 12, fontWeight: '700' },
  price: { fontSize: 20, fontWeight: '900', color: Colors.driver },

  route: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  routeDots: { alignItems: 'center', gap: 4, paddingTop: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotLine: { width: 2, height: 20, backgroundColor: Colors.border },
  routeTexts: { flex: 1, justifyContent: 'space-between' },
  cityText: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },

  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  infoChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 10, borderWidth: 1, borderColor: Colors.border,
  },
  infoText: { fontSize: 12, color: Colors.textTertiary, fontWeight: '500' },

  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '700', color: Colors.textSecondary },
  emptySubtext: { fontSize: 14, color: Colors.textTertiary },
});
