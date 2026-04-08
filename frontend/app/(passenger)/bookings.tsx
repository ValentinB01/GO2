import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Colors } from '../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../src/api/client';
import { useAuthStore } from '../../src/stores/authStore';

export default function BookingsScreen() {
  const user = useAuthStore((s) => s.user);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch = async () => {
    try {
      if (!user?.id) {
        setBookings([]);
        return;
      }

      const { data, error } = await supabase
        .from('bookings')
        .select(`
          id,
          status,
          seats,
          price,
          rides (
            departure_text,
            destination_text,
            departure_time,
            price
          )
        `)
        .eq('passenger_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      const normalized = (data || []).map((booking: any) => {
        const depTime = booking.rides?.departure_time;
        let dateStr = '';
        let timeStr = '';
        
        if (depTime) {
          const dateObj = new Date(depTime);
          dateStr = dateObj.toISOString().split('T')[0];
          timeStr = dateObj.toISOString().split('T')[1].substring(0, 5);
        }

        return {
          ...booking,
          departure: booking.rides?.departure_text || 'Necunoscut',
          destination: booking.rides?.destination_text || 'Necunoscut',
          date: dateStr,
          time: timeStr,
          price: booking.price || booking.rides?.price,
        };
      });

      setBookings(normalized);
    } catch (e) { 
      console.error("Eroare la aducerea rezervărilor:", e); 
    } finally { 
      setLoading(false); 
      setRefreshing(false); 
    }
  };

  useFocusEffect(useCallback(() => { fetch(); }, []));

  const statusInfo = (s: string) => {
    switch (s) {
      case 'pending': return { label: 'În așteptare', color: Colors.warning, icon: 'time' };
      case 'accepted': return { label: 'Confirmată', color: Colors.success, icon: 'checkmark-circle' };
      case 'rejected': return { label: 'Refuzată', color: Colors.error, icon: 'close-circle' };
      case 'completed': return { label: 'Finalizată', color: Colors.passenger, icon: 'flag' };
      default: return { label: s, color: Colors.textTertiary, icon: 'help-circle' };
    }
  };

  const renderBooking = ({ item }: { item: any }) => {
    const si = statusInfo(item.status);
    return (
      <View testID={`booking-${item.id}`} style={st.card}>
        <View style={st.cardHeader}>
          <View style={[st.statusBadge, { backgroundColor: si.color + '20' }]}>
            <Ionicons name={si.icon as any} size={14} color={si.color} />
            <Text style={[st.statusText, { color: si.color }]}>{si.label}</Text>
          </View>
          <Text style={st.price}>{item.price} RON</Text>
        </View>
        <View style={st.route}>
          <View style={st.routeDots}>
            <View style={[st.dot, { backgroundColor: Colors.passenger }]} />
            <View style={st.dotLine} />
            <View style={[st.dot, { backgroundColor: Colors.error }]} />
          </View>
          <View style={st.routeTexts}>
            <Text style={st.city}>{item.departure}</Text>
            <Text style={st.city}>{item.destination}</Text>
          </View>
        </View>
        <View style={st.metaRow}>
          <Ionicons name="calendar-outline" size={13} color={Colors.textTertiary} />
          <Text style={st.metaText}>{item.date} • {item.time}</Text>
          <Ionicons name="people-outline" size={13} color={Colors.textTertiary} style={{ marginLeft: 12 }} />
          <Text style={st.metaText}>{item.seats} loc(uri)</Text>
        </View>
      </View>
    );
  };

  if (loading) return <SafeAreaView style={st.container}><ActivityIndicator color={Colors.passenger} size="large" style={{ marginTop: 100 }} /></SafeAreaView>;

  return (
    <SafeAreaView style={st.container}>
      <Text style={st.title}>Rezervările Mele</Text>
      <FlatList
        testID="bookings-list"
        data={bookings}
        renderItem={renderBooking}
        keyExtractor={(item) => item.id}
        contentContainerStyle={st.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch(); }} tintColor={Colors.passenger} />}
        ListEmptyComponent={
          <View style={st.empty}>
            <Ionicons name="ticket-outline" size={64} color={Colors.border} />
            <Text style={st.emptyText}>Nicio rezervare</Text>
            <Text style={st.emptySubtext}>Caută o cursă și rezervă un loc</Text>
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
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontSize: 12, fontWeight: '700' },
  price: { fontSize: 20, fontWeight: '900', color: Colors.passenger },
  route: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  routeDots: { alignItems: 'center', gap: 3, paddingTop: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotLine: { width: 2, height: 16, backgroundColor: Colors.border },
  routeTexts: { flex: 1, justifyContent: 'space-between' },
  city: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: Colors.textTertiary, fontWeight: '500' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '700', color: Colors.textSecondary },
  emptySubtext: { fontSize: 14, color: Colors.textTertiary },
});