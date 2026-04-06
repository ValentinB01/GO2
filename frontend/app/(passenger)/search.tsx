import React, { useState, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  FlatList, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Colors } from '../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { apiCall } from '../../src/api/client';
import { useAuthStore } from '../../src/stores/authStore';

const FILTERS = [
  { id: 'ladies_only', label: 'Ladies Only' },
  { id: 'pet_friendly', label: 'Pet Friendly' },
  { id: 'bagaj_mare', label: 'Bagaj Mare' },
  { id: 'instant_approval', label: 'Aprobare Instantă' },
];

export default function SearchScreen() {
  const token = useAuthStore((s) => s.token);
  const [departure, setDeparture] = useState('');
  const [destination, setDestination] = useState('');
  const [rides, setRides] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [activeFilters, setActiveFilters] = useState<string[]>([]);

  const searchRides = async () => {
    setLoading(true);
    setSearched(true);
    try {
      let query = '?';
      if (departure.trim()) query += `departure=${encodeURIComponent(departure.trim())}&`;
      if (destination.trim()) query += `destination=${encodeURIComponent(destination.trim())}&`;
      const data = await apiCall(`/rides${query}`, { token: token || '' });
      setRides(data);
    } catch (e: any) {
      Alert.alert('Eroare', e.message);
    } finally {
      setLoading(false);
    }
  };

  // Load all rides on focus
  useFocusEffect(useCallback(() => {
    const loadAll = async () => {
      setLoading(true);
      try {
        const data = await apiCall('/rides', { token: token || '' });
        setRides(data);
        setSearched(true);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    loadAll();
  }, []));

  const handleBook = async (ride: any) => {
    try {
      await apiCall('/bookings', {
        method: 'POST',
        token: token || '',
        body: { ride_id: ride.id, seats: 1, seat_type: 'back' },
      });
      Alert.alert('Succes!', `Cerere trimisă pentru cursa ${ride.departure} → ${ride.destination}`);
    } catch (e: any) {
      Alert.alert('Eroare', e.message);
    }
  };

  const renderRide = ({ item }: { item: any }) => (
    <View testID={`search-ride-${item.id}`} style={s.card}>
      <View style={s.cardTop}>
        <View style={s.driverInfo}>
          <View style={s.driverAvatar}>
            <Text style={s.driverAvatarText}>{item.driver_name?.charAt(0)}</Text>
          </View>
          <View>
            <Text style={s.driverName}>{item.driver_name}</Text>
            <View style={s.ratingRow}>
              <Ionicons name="star" size={12} color={Colors.warning} />
              <Text style={s.ratingText}>{item.driver_rating?.toFixed(1) || '0.0'}</Text>
            </View>
          </View>
        </View>
        <Text style={s.cardPrice}>{item.price} RON</Text>
      </View>

      <View style={s.route}>
        <View style={s.routeDots}>
          <View style={[s.dot, { backgroundColor: Colors.passenger }]} />
          <View style={s.dotLine} />
          <View style={[s.dot, { backgroundColor: Colors.error }]} />
        </View>
        <View style={s.routeTexts}>
          <Text style={s.cityText}>{item.departure}</Text>
          <Text style={s.cityText}>{item.destination}</Text>
        </View>
      </View>

      <View style={s.cardMeta}>
        <View style={s.metaChip}>
          <Ionicons name="calendar-outline" size={13} color={Colors.textTertiary} />
          <Text style={s.metaText}>{item.date}</Text>
        </View>
        <View style={s.metaChip}>
          <Ionicons name="time-outline" size={13} color={Colors.textTertiary} />
          <Text style={s.metaText}>{item.time}</Text>
        </View>
        <View style={s.metaChip}>
          <Ionicons name="people-outline" size={13} color={Colors.textTertiary} />
          <Text style={s.metaText}>{item.available_seats} locuri</Text>
        </View>
      </View>

      {item.preferences?.length > 0 && (
        <View style={s.prefsRow}>
          {item.preferences.map((p: string) => (
            <View key={p} style={s.prefChip}>
              <Text style={s.prefText}>{p.replace('_', ' ')}</Text>
            </View>
          ))}
        </View>
      )}

      <TouchableOpacity
        testID={`book-ride-${item.id}`}
        style={s.bookBtn}
        onPress={() => handleBook(item)}
        activeOpacity={0.8}
      >
        <Text style={s.bookBtnText}>Rezervă Loc</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={s.container}>
      <Text style={s.title}>Caută Cursă</Text>

      {/* Search Bar */}
      <View style={s.searchSection}>
        <View style={s.inputRow}>
          <View style={s.inputContainer}>
            <Ionicons name="location" size={16} color={Colors.passenger} />
            <TextInput
              testID="search-departure-input"
              style={s.input}
              placeholder="De unde?"
              placeholderTextColor={Colors.textTertiary}
              value={departure}
              onChangeText={setDeparture}
            />
          </View>
          <View style={s.inputContainer}>
            <Ionicons name="flag" size={16} color={Colors.error} />
            <TextInput
              testID="search-destination-input"
              style={s.input}
              placeholder="Unde mergi?"
              placeholderTextColor={Colors.textTertiary}
              value={destination}
              onChangeText={setDestination}
            />
          </View>
        </View>

        <TouchableOpacity testID="search-btn" style={s.searchBtn} onPress={searchRides} activeOpacity={0.8}>
          <Ionicons name="search" size={20} color={Colors.textInverse} />
          <Text style={s.searchBtnText}>Caută</Text>
        </TouchableOpacity>
      </View>

      {/* Filters */}
      <View style={s.filtersRow}>
        {FILTERS.map((f) => {
          const active = activeFilters.includes(f.id);
          return (
            <TouchableOpacity
              key={f.id}
              testID={`filter-${f.id}`}
              style={[s.filterChip, active && { backgroundColor: Colors.passengerGlow, borderColor: Colors.passenger }]}
              onPress={() => setActiveFilters(prev => prev.includes(f.id) ? prev.filter(x => x !== f.id) : [...prev, f.id])}
            >
              <Text style={[s.filterText, active && { color: Colors.passenger }]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Results */}
      {loading ? (
        <ActivityIndicator color={Colors.passenger} size="large" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          testID="search-results"
          data={rides}
          renderItem={renderRide}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.list}
          ListEmptyComponent={
            searched ? (
              <View style={s.empty}>
                <Ionicons name="car-outline" size={64} color={Colors.border} />
                <Text style={s.emptyText}>Nicio cursă găsită</Text>
                <Text style={s.emptySubtext}>Încearcă alte destinații sau date</Text>
              </View>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.trueBlack },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -1, paddingHorizontal: 20, paddingTop: 16, marginBottom: 16 },

  searchSection: { paddingHorizontal: 20, marginBottom: 12 },
  inputRow: { gap: 8, marginBottom: 10 },
  inputContainer: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.cardBg, borderRadius: 14,
    borderWidth: 1, borderColor: Colors.glassEdge,
    paddingHorizontal: 14, height: 48,
  },
  input: { flex: 1, color: Colors.textPrimary, fontSize: 15 },
  searchBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.passenger, height: 48, borderRadius: 24,
  },
  searchBtnText: { fontSize: 16, fontWeight: '700', color: Colors.textInverse },

  filtersRow: { flexDirection: 'row', paddingHorizontal: 20, gap: 8, marginBottom: 16, flexWrap: 'wrap' },
  filterChip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14,
    backgroundColor: Colors.cardBg, borderWidth: 1, borderColor: Colors.glassEdge,
  },
  filterText: { fontSize: 12, fontWeight: '600', color: Colors.textTertiary },

  list: { paddingHorizontal: 20, paddingBottom: 20 },
  card: {
    backgroundColor: Colors.cardBg, borderRadius: 20,
    borderWidth: 1, borderColor: Colors.glassEdge, padding: 18, marginBottom: 14,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  driverInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  driverAvatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.passengerGlow,
    justifyContent: 'center', alignItems: 'center',
  },
  driverAvatarText: { fontSize: 16, fontWeight: '800', color: Colors.passenger },
  driverName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  ratingText: { fontSize: 12, color: Colors.textTertiary, fontWeight: '600' },
  cardPrice: { fontSize: 22, fontWeight: '900', color: Colors.passenger },

  route: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  routeDots: { alignItems: 'center', gap: 3, paddingTop: 3 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotLine: { width: 2, height: 16, backgroundColor: Colors.border },
  routeTexts: { flex: 1, justifyContent: 'space-between' },
  cityText: { fontSize: 15, fontWeight: '600', color: Colors.textPrimary },

  cardMeta: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  metaChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
    backgroundColor: Colors.deepCharcoal,
  },
  metaText: { fontSize: 11, color: Colors.textTertiary, fontWeight: '500' },

  prefsRow: { flexDirection: 'row', gap: 6, marginBottom: 12, flexWrap: 'wrap' },
  prefChip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: Colors.glassBg },
  prefText: { fontSize: 10, color: Colors.textTertiary, fontWeight: '600', textTransform: 'capitalize' },

  bookBtn: {
    backgroundColor: Colors.passenger, height: 44, borderRadius: 22,
    justifyContent: 'center', alignItems: 'center',
  },
  bookBtnText: { fontSize: 15, fontWeight: '700', color: Colors.textInverse },

  empty: { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '700', color: Colors.textSecondary },
  emptySubtext: { fontSize: 14, color: Colors.textTertiary },
});
