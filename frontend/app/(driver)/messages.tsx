import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Colors } from '../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../src/api/client';
import { useAuthStore } from '../../src/stores/authStore';

export default function DriverMessagesScreen() {
  // 1. Luăm `user` din store în loc de `token`
  const { user } = useAuthStore(); 
  const [conversations, setConversations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    const fetchConversations = async () => {
      if (!user) return;

      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
          .order('created_at', { ascending: false });

        if (error) {
          if (error.code === '42P01') {
            console.log("Tabelul 'messages' nu există încă în Supabase.");
            setConversations([]);
            return;
          }
          throw error;
        }

        const grouped = new Map();

        (data || []).forEach((msg) => {
          const convId = msg.chat_type === 'group' 
            ? msg.ride_id 
            : (msg.sender_id === user.id ? msg.recipient_id : msg.sender_id);

          if (!convId) return;

          if (!grouped.has(convId)) {
            grouped.set(convId, {
              conversation_id: convId,
              last_message: msg,
              unread_count: (msg.sender_id !== user.id && !msg.read) ? 1 : 0
            });
          } else {
            if (msg.sender_id !== user.id && !msg.read) {
              const existing = grouped.get(convId);
              existing.unread_count += 1;
            }
          }
        });

        setConversations(Array.from(grouped.values()));

      } catch (e) { 
        console.error("Eroare la aducerea conversațiilor:", e); 
      } finally { 
        setLoading(false); 
      }
    };

    fetchConversations();
  }, [user]));

  if (loading) {
    return <SafeAreaView style={s.container}><ActivityIndicator color={Colors.driver} size="large" style={{ marginTop: 100 }} /></SafeAreaView>;
  }

  return (
    <SafeAreaView style={s.container}>
      <Text style={s.title}>Mesaje</Text>
      <FlatList
        testID="messages-list"
        data={conversations}
        keyExtractor={(item, idx) => item.conversation_id || String(idx)}
        contentContainerStyle={s.list}
        renderItem={({ item }) => (
          <TouchableOpacity testID={`conv-${item.conversation_id}`} style={s.convCard}>
            <View style={[s.avatar, { backgroundColor: item.last_message?.chat_type === 'group' ? Colors.driverGlow : Colors.senderGlow }]}>
              <Ionicons name={item.last_message?.chat_type === 'group' ? 'people' : 'person'} size={22} color={item.last_message?.chat_type === 'group' ? Colors.driver : Colors.sender} />
            </View>
            <View style={s.convContent}>
              <Text style={s.convName} numberOfLines={1}>{item.last_message?.sender_name || 'Conversație'}</Text>
              <Text style={s.convMsg} numberOfLines={1}>{item.last_message?.content || ''}</Text>
            </View>
            {item.unread_count > 0 && (
              <View style={s.badge}><Text style={s.badgeText}>{item.unread_count}</Text></View>
            )}
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={s.empty}>
            <Ionicons name="chatbubble-ellipses-outline" size={64} color={Colors.border} />
            <Text style={s.emptyText}>Niciun mesaj momentan</Text>
            <Text style={s.emptySubtext}>Mesajele vor apărea aici când ai o cursă activă</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.trueBlack },
  title: { fontSize: 28, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -1, paddingHorizontal: 20, paddingTop: 16, marginBottom: 16 },
  list: { paddingHorizontal: 20, paddingBottom: 20 },
  convCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: Colors.cardBg, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: Colors.glassEdge, marginBottom: 10,
  },
  avatar: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  convContent: { flex: 1 },
  convName: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary },
  convMsg: { fontSize: 13, color: Colors.textTertiary, marginTop: 2 },
  badge: { backgroundColor: Colors.driver, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: Colors.textPrimary, fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: '700', color: Colors.textSecondary },
  emptySubtext: { fontSize: 14, color: Colors.textTertiary, textAlign: 'center', paddingHorizontal: 40 },
});
