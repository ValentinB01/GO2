import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Switch, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors } from '../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../src/api/client';
import { useAuthStore } from '../../src/stores/authStore';

const PREFERENCES = [
  { id: 'ladies_only', label: 'Ladies Only', icon: 'female' },
  { id: 'pet_friendly', label: 'Pet Friendly', icon: 'paw' },
  { id: 'bagaj_mare', label: 'Bagaj Mare', icon: 'briefcase' },
  { id: 'instant_approval', label: 'Aprobare Instantă', icon: 'flash' },
  { id: 'no_smoking', label: 'Fără Țigări', icon: 'ban' },
  { id: 'muzica', label: 'Muzică', icon: 'musical-notes' },
];

export default function PublishRideScreen() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const { user } = useAuthStore();
  const [departure, setDeparture] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [price, setPrice] = useState(60);
  const [seats, setSeats] = useState(3);
  const [acceptPackages, setAcceptPackages] = useState(false);
  const [selectedPrefs, setSelectedPrefs] = useState<string[]>([]);
  const [isPublishing, setIsPublishing] = useState(false);

  const togglePref = (id: string) => {
    setSelectedPrefs((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

const handlePublish = async () => {
  if (!departure.trim() || !destination.trim() || !date.trim() || !time.trim()) {
    Alert.alert('Eroare', 'Completează toate câmpurile obligatorii');
    return;
  }

  if (!user) {
    Alert.alert('Eroare', 'Trebuie să fii autentificat pentru a publica.');
    return;
  }

  setIsPublishing(true);
  try {
    const departureDateTime = new Date(`${date}T${time}:00`).toISOString();

    const { error } = await supabase.from('rides').insert({
      driver_id: user.id,
      departure_text: departure.trim(),
      destination_text: destination.trim(),
      departure_geom: `Point(26.1025 44.4268)`,
      destination_geom: `Point(23.6236 46.7712)`,
      
      departure_time: departureDateTime,
      price: Number(price),
      available_seats: Number(seats),
      accept_packages: acceptPackages,
      preferences: selectedPrefs,
      
      package_price_s: acceptPackages ? 15 : null,
      package_price_m: acceptPackages ? 30 : null,
      package_price_l: acceptPackages ? 50 : null,
    });

    if (error) {
      throw error;
    }

    Alert.alert('Succes!', 'Cursa ta a fost publicată cu succes!', [
      { text: 'OK', onPress: () => router.push('/(driver)/rides') },
    ]);
  } catch (e: any) {
    console.error("Eroare la publicarea cursei:", e);
    Alert.alert('Eroare', e.message || 'A apărut o problemă la publicare.');
  } finally {
    setIsPublishing(false);
  }
};

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity testID="publish-back-btn" onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Publică Cursa</Text>
        </View>

        {/* Route Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Traseul</Text>
          <View style={styles.routeContainer}>
            <View style={styles.routeDots}>
              <View style={[styles.dot, { backgroundColor: Colors.driver }]} />
              <View style={styles.dotLine} />
              <View style={[styles.dot, { backgroundColor: Colors.error }]} />
            </View>
            <View style={styles.routeInputs}>
              <View style={styles.inputContainer}>
                <TextInput
                  testID="publish-departure-input"
                  style={styles.input}
                  placeholder="Plecare din..."
                  placeholderTextColor={Colors.textTertiary}
                  value={departure}
                  onChangeText={setDeparture}
                />
              </View>
              <View style={styles.inputContainer}>
                <TextInput
                  testID="publish-destination-input"
                  style={styles.input}
                  placeholder="Destinația..."
                  placeholderTextColor={Colors.textTertiary}
                  value={destination}
                  onChangeText={setDestination}
                />
              </View>
            </View>
          </View>
        </View>

        {/* Date & Time */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Data și Ora</Text>
          <View style={styles.row}>
            <View style={[styles.inputContainer, styles.halfInput]}>
              <Ionicons name="calendar-outline" size={18} color={Colors.textTertiary} style={styles.inputIcon} />
              <TextInput
                testID="publish-date-input"
                style={styles.input}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={Colors.textTertiary}
                value={date}
                onChangeText={setDate}
              />
            </View>
            <View style={[styles.inputContainer, styles.halfInput]}>
              <Ionicons name="time-outline" size={18} color={Colors.textTertiary} style={styles.inputIcon} />
              <TextInput
                testID="publish-time-input"
                style={styles.input}
                placeholder="HH:MM"
                placeholderTextColor={Colors.textTertiary}
                value={time}
                onChangeText={setTime}
              />
            </View>
          </View>
        </View>

        {/* Price */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Prețul</Text>
          <View style={styles.priceRow}>
            <TouchableOpacity
              testID="publish-price-minus"
              style={styles.priceBtn}
              onPress={() => setPrice(Math.max(10, price - 5))}
            >
              <Ionicons name="remove" size={24} color={Colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.priceCenter}>
              <Text style={styles.priceValue}>{price}</Text>
              <Text style={styles.priceCurrency}>RON</Text>
            </View>
            <TouchableOpacity
              testID="publish-price-plus"
              style={styles.priceBtn}
              onPress={() => setPrice(Math.min(300, price + 5))}
            >
              <Ionicons name="add" size={24} color={Colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Seats */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Locuri Disponibile</Text>
          <View style={styles.seatsRow}>
            {[1, 2, 3, 4].map((n) => (
              <TouchableOpacity
                key={n}
                testID={`publish-seats-${n}`}
                style={[styles.seatBtn, seats === n && { backgroundColor: Colors.driver }]}
                onPress={() => setSeats(n)}
              >
                <Text style={[styles.seatText, seats === n && { color: Colors.textPrimary }]}>{n}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Accept Packages Toggle */}
        <View style={styles.section}>
          <View style={styles.toggleRow}>
            <View style={styles.toggleLeft}>
              <Ionicons name="cube-outline" size={22} color={Colors.sender} />
              <Text style={styles.toggleLabel}>Accept și Pachete</Text>
            </View>
            <Switch
              testID="publish-packages-toggle"
              value={acceptPackages}
              onValueChange={setAcceptPackages}
              trackColor={{ false: Colors.border, true: Colors.senderGlow }}
              thumbColor={acceptPackages ? Colors.sender : Colors.textTertiary}
            />
          </View>
        </View>

        {/* Preferences */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferințe</Text>
          <View style={styles.chipsRow}>
            {PREFERENCES.map((pref) => {
              const active = selectedPrefs.includes(pref.id);
              return (
                <TouchableOpacity
                  key={pref.id}
                  testID={`publish-pref-${pref.id}`}
                  style={[styles.chip, active && { backgroundColor: Colors.driverGlow, borderColor: Colors.driver }]}
                  onPress={() => togglePref(pref.id)}
                >
                  <Ionicons name={pref.icon as any} size={16} color={active ? Colors.driver : Colors.textTertiary} />
                  <Text style={[styles.chipText, active && { color: Colors.driver }]}>{pref.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Publish Button */}
        <TouchableOpacity
          testID="publish-submit-btn"
          style={[styles.publishBtn, isPublishing && styles.publishBtnDisabled]}
          onPress={handlePublish}
          disabled={isPublishing}
          activeOpacity={0.8}
        >
          {isPublishing ? (
            <ActivityIndicator color={Colors.textPrimary} />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={22} color={Colors.textPrimary} />
              <Text style={styles.publishBtnText}>Publică</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.trueBlack },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 8, marginBottom: 24 },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -1 },

  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.textSecondary, marginBottom: 12, textTransform: 'uppercase', letterSpacing: 1 },

  routeContainer: { flexDirection: 'row', gap: 12 },
  routeDots: { alignItems: 'center', paddingTop: 18, gap: 4 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotLine: { width: 2, height: 36, backgroundColor: Colors.border },
  routeInputs: { flex: 1, gap: 10 },

  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cardBg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.glassEdge,
    paddingHorizontal: 14,
    height: 50,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: Colors.textPrimary, fontSize: 15 },
  row: { flexDirection: 'row', gap: 10 },
  halfInput: { flex: 1 },

  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 },
  priceBtn: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: Colors.cardBg, borderWidth: 1, borderColor: Colors.glassEdge,
    justifyContent: 'center', alignItems: 'center',
  },
  priceCenter: { alignItems: 'center' },
  priceValue: { fontSize: 42, fontWeight: '900', color: Colors.driver, letterSpacing: -2 },
  priceCurrency: { fontSize: 14, color: Colors.textTertiary, fontWeight: '600' },

  seatsRow: { flexDirection: 'row', gap: 12 },
  seatBtn: {
    flex: 1, height: 50, borderRadius: 14,
    backgroundColor: Colors.cardBg, borderWidth: 1, borderColor: Colors.glassEdge,
    justifyContent: 'center', alignItems: 'center',
  },
  seatText: { fontSize: 18, fontWeight: '700', color: Colors.textTertiary },

  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toggleLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  toggleLabel: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },

  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 10,
    borderRadius: 20, backgroundColor: Colors.cardBg,
    borderWidth: 1, borderColor: Colors.glassEdge,
  },
  chipText: { fontSize: 13, fontWeight: '600', color: Colors.textTertiary },

  publishBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: Colors.driver, height: 56, borderRadius: 28,
    marginTop: 8,
  },
  publishBtnDisabled: { opacity: 0.6 },
  publishBtnText: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },
});
