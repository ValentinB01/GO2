import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors } from '../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/stores/authStore';

const VIBES = [
  { id: 'muzica', icon: 'musical-notes', label: 'Muzică' },
  { id: 'no_smoking', icon: 'ban', label: 'Fără Țigări' },
  { id: 'pet_friendly', icon: 'paw', label: 'Pet Friendly' },
  { id: 'talkative', icon: 'chatbubble', label: 'Vorbăreț' },
  { id: 'quiet', icon: 'volume-mute', label: 'Liniștit' },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const accentColor = Colors.driver;

  if (!user) return null;

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.title}>Profil</Text>

        {/* Avatar & Info */}
        <View style={s.profileHeader}>
          <View style={[s.avatarCircle, { borderColor: accentColor }]}>
            <Text style={s.avatarText}>{user.name?.charAt(0)?.toUpperCase()}</Text>
          </View>
          <Text style={s.userName}>{user.name}</Text>
          <View style={s.ratingRow}>
            <Ionicons name="star" size={18} color={Colors.warning} />
            <Text style={s.ratingText}>{user.rating?.toFixed(1) || '0.0'}</Text>
          </View>
        </View>

        {/* Trust Badges */}
        <View style={s.badgesRow}>
          <View style={[s.trustBadge, user.verified_phone && s.trustBadgeActive]}>
            <Ionicons name="call" size={16} color={user.verified_phone ? Colors.success : Colors.textTertiary} />
            <Text style={[s.badgeLabel, user.verified_phone && { color: Colors.success }]}>Telefon confirmat</Text>
          </View>
          <View style={[s.trustBadge, user.verified_id && s.trustBadgeActive]}>
            <Ionicons name="card" size={16} color={user.verified_id ? Colors.success : Colors.textTertiary} />
            <Text style={[s.badgeLabel, user.verified_id && { color: Colors.success }]}>Buletin verificat</Text>
          </View>
        </View>

        {/* Info Section */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Informații</Text>
          <View style={s.infoRow}>
            <Ionicons name="mail-outline" size={18} color={Colors.textTertiary} />
            <Text style={s.infoText}>{user.email}</Text>
          </View>
          {user.phone ? (
            <View style={s.infoRow}>
              <Ionicons name="call-outline" size={18} color={Colors.textTertiary} />
              <Text style={s.infoText}>{user.phone}</Text>
            </View>
          ) : null}
        </View>

        {/* Vibe Section */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Preferințe de Călătorie</Text>
          <View style={s.vibesRow}>
            {VIBES.map((v) => (
              <View key={v.id} style={s.vibeChip}>
                <Ionicons name={v.icon as any} size={18} color={accentColor} />
                <Text style={s.vibeText}>{v.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Actions */}
        <View style={s.section}>
          <TouchableOpacity testID="profile-hub-btn" style={s.menuItem} onPress={() => router.push('/')}>
            <Ionicons name="home-outline" size={20} color={Colors.textSecondary} />
            <Text style={s.menuText}>Înapoi la Hub</Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.textTertiary} />
          </TouchableOpacity>
          <TouchableOpacity testID="profile-logout-btn" style={s.menuItem} onPress={logout}>
            <Ionicons name="log-out-outline" size={20} color={Colors.error} />
            <Text style={[s.menuText, { color: Colors.error }]}>Deconectare</Text>
            <Ionicons name="chevron-forward" size={18} color={Colors.error} />
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.trueBlack },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -1, paddingTop: 16, marginBottom: 24 },

  profileHeader: { alignItems: 'center', marginBottom: 24 },
  avatarCircle: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: Colors.cardBg, borderWidth: 3,
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  avatarText: { fontSize: 36, fontWeight: '800', color: Colors.textPrimary },
  userName: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  ratingText: { fontSize: 16, fontWeight: '700', color: Colors.textSecondary },

  badgesRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  trustBadge: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.cardBg, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: Colors.glassEdge,
  },
  trustBadgeActive: { borderColor: Colors.success + '40' },
  badgeLabel: { fontSize: 12, fontWeight: '600', color: Colors.textTertiary },

  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: Colors.textTertiary, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 },

  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  infoText: { fontSize: 15, color: Colors.textSecondary },

  vibesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  vibeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.cardBg, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: Colors.glassEdge,
  },
  vibeText: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },

  menuItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: Colors.cardBg, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: Colors.glassEdge, marginBottom: 8,
  },
  menuText: { flex: 1, fontSize: 15, fontWeight: '600', color: Colors.textSecondary },
});
