import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Colors } from '../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../src/api/client';
import { useAuthStore } from '../../src/stores/authStore';

const SIZES = [
  { id: 'S', label: 'Mic', desc: 'Chei, documente, plicuri', icon: 'document-text', price: '15 RON' },
  { id: 'M', label: 'Mediu', desc: 'Cutie de pantofi, laptop', icon: 'laptop', price: '30 RON' },
  { id: 'L', label: 'Mare', desc: 'Valiză, cutie mare', icon: 'briefcase', price: '50 RON' },
];

export default function SendPackageScreen() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const [size, setSize] = useState('M');
  const [departure, setDeparture] = useState('');
  const [destination, setDestination] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [description, setDescription] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSend = async () => {
    if (!departure.trim() || !destination.trim() || !receiverName.trim() || !receiverPhone.trim()) {
      Alert.alert('Eroare', 'Completează toate câmpurile obligatorii');
      return;
    }

    if (!user?.id) {
      Alert.alert('Eroare', 'Trebuie să fii autentificat pentru a trimite un pachet.');
      return;
    }

    setIsSending(true);
    try {
      const { error } = await supabase.from('packages').insert({
        sender_id: user.id,
        size,
        departure: departure.trim(),
        destination: destination.trim(),
        departure_text: departure.trim(),
        destination_text: destination.trim(),
        receiver_name: receiverName.trim(),
        receiver_phone: receiverPhone.trim(),
        description: description.trim() || null,
        status: 'pending',
      });

      if (error) {
        throw error;
      }

      Alert.alert('Succes!', 'Cererea de pachet a fost creată!', [
        { text: 'OK', onPress: () => router.push('/(sender)/packages') },
      ]);
    } catch (e: any) {
      Alert.alert('Eroare', e.message || 'Nu am putut crea cererea de pachet.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.header}>
          <TouchableOpacity testID="send-back-btn" onPress={() => router.back()} style={s.backBtn}>
            <Ionicons name="arrow-back" size={24} color={Colors.textPrimary} />
          </TouchableOpacity>
          <Text style={s.title}>Trimite Pachet</Text>
        </View>

        {/* Package Size Selection */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Dimensiunea Pachetului</Text>
          <View style={s.sizesRow}>
            {SIZES.map((sz) => {
              const active = size === sz.id;
              return (
                <TouchableOpacity
                  key={sz.id}
                  testID={`size-${sz.id}`}
                  style={[s.sizeCard, active && { borderColor: Colors.sender, backgroundColor: Colors.senderGlow }]}
                  onPress={() => setSize(sz.id)}
                  activeOpacity={0.8}
                >
                  <Ionicons name={sz.icon as any} size={28} color={active ? Colors.sender : Colors.textTertiary} />
                  <Text style={[s.sizeLabel, active && { color: Colors.sender }]}>{sz.label}</Text>
                  <Text style={s.sizeId}>{sz.id}</Text>
                  <Text style={[s.sizePrice, active && { color: Colors.sender }]}>{sz.price}</Text>
                  <Text style={s.sizeDesc} numberOfLines={2}>{sz.desc}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Route */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Ruta</Text>
          <View style={s.routeContainer}>
            <View style={s.routeDots}>
              <View style={[s.dot, { backgroundColor: Colors.sender }]} />
              <View style={s.dotLine} />
              <View style={[s.dot, { backgroundColor: Colors.error }]} />
            </View>
            <View style={s.routeInputs}>
              <View style={s.inputContainer}>
                <TextInput
                  testID="send-departure-input"
                  style={s.input}
                  placeholder="De unde trimiți?"
                  placeholderTextColor={Colors.textTertiary}
                  value={departure}
                  onChangeText={setDeparture}
                />
              </View>
              <View style={s.inputContainer}>
                <TextInput
                  testID="send-destination-input"
                  style={s.input}
                  placeholder="Unde ajunge?"
                  placeholderTextColor={Colors.textTertiary}
                  value={destination}
                  onChangeText={setDestination}
                />
              </View>
            </View>
          </View>
        </View>

        {/* Receiver Info */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Destinatarul</Text>
          <View style={s.inputContainer}>
            <Ionicons name="person-outline" size={18} color={Colors.textTertiary} style={s.inputIcon} />
            <TextInput
              testID="send-receiver-name"
              style={s.input}
              placeholder="Numele destinatarului"
              placeholderTextColor={Colors.textTertiary}
              value={receiverName}
              onChangeText={setReceiverName}
            />
          </View>
          <View style={[s.inputContainer, { marginTop: 10 }]}>
            <Ionicons name="call-outline" size={18} color={Colors.textTertiary} style={s.inputIcon} />
            <TextInput
              testID="send-receiver-phone"
              style={s.input}
              placeholder="Telefonul destinatarului"
              placeholderTextColor={Colors.textTertiary}
              value={receiverPhone}
              onChangeText={setReceiverPhone}
              keyboardType="phone-pad"
            />
          </View>
        </View>

        {/* Description */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Descriere (opțional)</Text>
          <View style={[s.inputContainer, { height: 80, alignItems: 'flex-start', paddingTop: 12 }]}>
            <TextInput
              testID="send-description-input"
              style={[s.input, { textAlignVertical: 'top' }]}
              placeholder="Ce conține pachetul?"
              placeholderTextColor={Colors.textTertiary}
              value={description}
              onChangeText={setDescription}
              multiline
            />
          </View>
        </View>

        {/* Send Button */}
        <TouchableOpacity
          testID="send-submit-btn"
          style={[s.sendBtn, isSending && s.sendBtnDisabled]}
          onPress={handleSend}
          disabled={isSending}
          activeOpacity={0.8}
        >
          {isSending ? (
            <ActivityIndicator color={Colors.textInverse} />
          ) : (
            <>
              <Ionicons name="paper-plane" size={20} color={Colors.textInverse} />
              <Text style={s.sendBtnText}>Găsește Șofer</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.trueBlack },
  scroll: { paddingHorizontal: 20, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 8, marginBottom: 24 },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -1 },

  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: Colors.textTertiary, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12 },

  sizesRow: { flexDirection: 'row', gap: 10 },
  sizeCard: {
    flex: 1, alignItems: 'center', gap: 6,
    backgroundColor: Colors.cardBg, borderRadius: 18, padding: 16,
    borderWidth: 1.5, borderColor: Colors.glassEdge,
  },
  sizeLabel: { fontSize: 14, fontWeight: '700', color: Colors.textSecondary },
  sizeId: { fontSize: 22, fontWeight: '900', color: Colors.textTertiary },
  sizePrice: { fontSize: 13, fontWeight: '700', color: Colors.textTertiary },
  sizeDesc: { fontSize: 10, color: Colors.textTertiary, textAlign: 'center' },

  routeContainer: { flexDirection: 'row', gap: 12 },
  routeDots: { alignItems: 'center', paddingTop: 18, gap: 4 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotLine: { width: 2, height: 36, backgroundColor: Colors.border },
  routeInputs: { flex: 1, gap: 10 },

  inputContainer: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.cardBg, borderRadius: 14,
    borderWidth: 1, borderColor: Colors.glassEdge,
    paddingHorizontal: 14, height: 50,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: Colors.textPrimary, fontSize: 15 },

  sendBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: Colors.sender, height: 56, borderRadius: 28,
  },
  sendBtnDisabled: { opacity: 0.6 },
  sendBtnText: { fontSize: 17, fontWeight: '700', color: Colors.textInverse },
});
