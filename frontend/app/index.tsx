import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../src/stores/authStore';
import { Colors } from '../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

export default function HubScreen() {
  const router = useRouter();
  const { user, isReady } = useAuthStore();

  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingLogo}>go2</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.welcomeContainer}>
          <Text style={styles.logo}>go2</Text>
          <Text style={styles.tagline}>Călătorește. Trimite. Conectează.</Text>
          <View style={styles.welcomeButtons}>
            <TouchableOpacity
              testID="hub-login-btn"
              style={[styles.welcomeBtn, { backgroundColor: Colors.driver }]}
              onPress={() => router.push('/(auth)/login')}
              activeOpacity={0.8}
            >
              <Text style={styles.welcomeBtnText}>Intră în cont</Text>
            </TouchableOpacity>
            <TouchableOpacity
              testID="hub-register-btn"
              style={[styles.welcomeBtn, styles.welcomeBtnOutline]}
              onPress={() => router.push('/(auth)/register')}
              activeOpacity={0.8}
            >
              <Text style={[styles.welcomeBtnText, { color: Colors.textPrimary }]}>Creează cont</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.greeting}>Bună, {user.name?.split(' ')[0]}!</Text>
          <Text style={styles.question}>Ce vrei să faci azi?</Text>
        </View>
        <TouchableOpacity
          testID="hub-logout-btn"
          onPress={() => useAuthStore.getState().logout()}
          style={styles.logoutBtn}
        >
          <Ionicons name="log-out-outline" size={24} color={Colors.textTertiary} />
        </TouchableOpacity>
      </View>

      <View style={styles.cardsContainer}>
        {/* Driver Card */}
        <TouchableOpacity
          testID="hub-driver-mode-btn"
          style={[styles.modeCard, { borderColor: Colors.driver }]}
          onPress={() => router.push('/(driver)/publish')}
          activeOpacity={0.85}
        >
          <View style={[styles.modeIconBg, { backgroundColor: Colors.driverGlow }]}>
            <Ionicons name="car-sport" size={32} color={Colors.driver} />
          </View>
          <Text style={styles.modeTitle}>Publică Cursa</Text>
          <Text style={styles.modeDesc}>Oferă locuri în mașina ta</Text>
          <View style={[styles.modeArrow, { backgroundColor: Colors.driver }]}>
            <Ionicons name="arrow-forward" size={20} color={Colors.textPrimary} />
          </View>
        </TouchableOpacity>

        {/* Passenger Card */}
        <TouchableOpacity
          testID="hub-passenger-mode-btn"
          style={[styles.modeCard, { borderColor: Colors.passenger }]}
          onPress={() => router.push('/(passenger)/search')}
          activeOpacity={0.85}
        >
          <View style={[styles.modeIconBg, { backgroundColor: Colors.passengerGlow }]}>
            <Ionicons name="walk" size={32} color={Colors.passenger} />
          </View>
          <Text style={styles.modeTitle}>Călătorește</Text>
          <Text style={styles.modeDesc}>Găsește o cursă disponibilă</Text>
          <View style={[styles.modeArrow, { backgroundColor: Colors.passenger }]}>
            <Ionicons name="arrow-forward" size={20} color={Colors.textInverse} />
          </View>
        </TouchableOpacity>

        {/* Sender Card */}
        <TouchableOpacity
          testID="hub-sender-mode-btn"
          style={[styles.modeCard, { borderColor: Colors.sender }]}
          onPress={() => router.push('/(sender)/send')}
          activeOpacity={0.85}
        >
          <View style={[styles.modeIconBg, { backgroundColor: Colors.senderGlow }]}>
            <Ionicons name="cube" size={32} color={Colors.sender} />
          </View>
          <Text style={styles.modeTitle}>Trimite Pachet</Text>
          <Text style={styles.modeDesc}>Trimite un pachet cu un șofer</Text>
          <View style={[styles.modeArrow, { backgroundColor: Colors.sender }]}>
            <Ionicons name="arrow-forward" size={20} color={Colors.textInverse} />
          </View>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.trueBlack, paddingHorizontal: 20 },
  loadingContainer: { flex: 1, backgroundColor: Colors.trueBlack, justifyContent: 'center', alignItems: 'center' },
  loadingLogo: { fontSize: 64, fontWeight: '900', color: Colors.textPrimary, letterSpacing: -4 },

  // Welcome (unauthenticated)
  welcomeContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  logo: { fontSize: 72, fontWeight: '900', color: Colors.textPrimary, letterSpacing: -4 },
  tagline: { fontSize: 17, color: Colors.textTertiary, marginTop: 12, marginBottom: 48 },
  welcomeButtons: { width: '100%', gap: 14 },
  welcomeBtn: { height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center' },
  welcomeBtnOutline: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: Colors.glassEdge },
  welcomeBtnText: { fontSize: 17, fontWeight: '700', color: Colors.textPrimary },

  // Authenticated Hub
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 16, marginBottom: 32 },
  greeting: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -1 },
  question: { fontSize: 16, color: Colors.textTertiary, marginTop: 4 },
  logoutBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },

  cardsContainer: { flex: 1, gap: 16 },
  modeCard: {
    flex: 1,
    backgroundColor: Colors.cardBg,
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    justifyContent: 'center',
  },
  modeIconBg: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  modeTitle: { fontSize: 22, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5 },
  modeDesc: { fontSize: 14, color: Colors.textTertiary, marginTop: 4 },
  modeArrow: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
