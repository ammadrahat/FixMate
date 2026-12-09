import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/context/ThemeContext';
import { supabase } from '@/lib/supabase';
import { JobMessage } from '@/types';
import { Spacing, BorderRadius } from '@/constants/Theme';

interface JobChatModalProps {
  visible: boolean;
  onClose: () => void;
  orderId: string;
  orderTitle: string;
  currentUserId: string;
  currentUserName: string;
  currentUserRole: 'customer' | 'provider';
  peerName?: string;
  peerPhone?: string;
}

export function JobChatModal({
  visible,
  onClose,
  orderId,
  orderTitle,
  currentUserId,
  currentUserName,
  currentUserRole,
  peerName,
  peerPhone,
}: JobChatModalProps) {
  const { colors, isDark } = useTheme();
  const [messages, setMessages] = useState<JobMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<JobMessage>>(null);

  useEffect(() => {
    if (!visible || !orderId) return;

    let active = true;
    const loadMessages = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('job_messages')
          .select('*')
          .eq('order_id', orderId)
          .order('created_at', { ascending: true });

        if (!error && data && active) {
          setMessages(data as JobMessage[]);
        }
      } catch {
        // Offline / mock fallback keeps local state
      } finally {
        if (active) setLoading(false);
      }
    };

    loadMessages();

    const channel = supabase
      .channel(`job-chat-${orderId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'job_messages',
          filter: `order_id=eq.${orderId}`,
        },
        (payload) => {
          const incoming = payload.new as JobMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [visible, orderId]);

  const handleSend = async () => {
    const body = draft.trim();
    if (!body || sending) return;

    setSending(true);
    setDraft('');

    const optimistic: JobMessage = {
      id: `local-${Date.now()}`,
      order_id: orderId,
      sender_id: currentUserId,
      sender_name: currentUserName,
      sender_role: currentUserRole,
      body,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const { data, error } = await supabase
        .from('job_messages')
        .insert([
          {
            order_id: orderId,
            sender_id: currentUserId,
            sender_name: currentUserName,
            sender_role: currentUserRole,
            body,
          },
        ])
        .select()
        .single();

      if (!error && data) {
        setMessages((prev) =>
          prev.map((m) => (m.id === optimistic.id ? (data as JobMessage) : m))
        );
      }
    } catch {
      // Optimistic message remains visible in offline/mock mode
    } finally {
      setSending(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const handleCall = () => {
    if (!peerPhone) return;
    const clean = peerPhone.replace(/[^+\d]/g, '');
    if (clean) {
      Linking.openURL(`tel:${clean}`).catch(() => {});
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.container, { backgroundColor: colors.background }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.headerTextBox}>
            <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
              {peerName || 'Order Chat'}
            </Text>
            <Text style={[styles.headerSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {orderTitle}
            </Text>
          </View>
          {Boolean(peerPhone) && (
            <TouchableOpacity
              onPress={handleCall}
              style={[styles.callBtn, { backgroundColor: colors.successLight }]}
            >
              <Ionicons name="call" size={16} color={colors.success} />
              <Text style={[styles.callBtnText, { color: colors.success }]}>Call</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <View style={styles.emptyBox}>
                <Ionicons name="chatbubbles-outline" size={40} color={colors.textMuted} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  Start a live conversation about arrival time, location pin, or parts.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const isMine = item.sender_id === currentUserId;
              return (
                <View
                  style={[
                    styles.bubble,
                    isMine
                      ? [styles.bubbleMine, { backgroundColor: colors.primary }]
                      : [
                          styles.bubbleTheirs,
                          { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
                        ],
                  ]}
                >
                  {!isMine && (
                    <Text style={[styles.senderLabel, { color: isDark ? '#93C5FD' : colors.primary }]}>
                      {item.sender_name}
                    </Text>
                  )}
                  <Text style={[styles.bubbleText, { color: isMine ? '#FFFFFF' : colors.text }]}>
                    {item.body}
                  </Text>
                  <Text
                    style={[
                      styles.timeText,
                      { color: isMine ? 'rgba(255,255,255,0.7)' : colors.textMuted },
                    ]}
                  >
                    {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              );
            }}
          />
        )}

        <View style={[styles.inputBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Type a message..."
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, backgroundColor: colors.background }]}
            onSubmitEditing={handleSend}
            returnKeyType="send"
          />
          <TouchableOpacity
            onPress={handleSend}
            disabled={!draft.trim() || sending}
            style={[
              styles.sendBtn,
              { backgroundColor: draft.trim() ? colors.primary : colors.border },
            ]}
          >
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
    borderBottomWidth: 1,
    gap: 10,
  },
  iconBtn: { padding: 4 },
  headerTextBox: { flex: 1 },
  headerTitle: { fontSize: 16, fontWeight: '800' },
  headerSub: { fontSize: 12 },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
  },
  callBtnText: { fontSize: 12, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { padding: Spacing.md, gap: 10, flexGrow: 1 },
  emptyBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60, paddingHorizontal: 24 },
  emptyText: { textAlign: 'center', marginTop: 10, fontSize: 13 },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: BorderRadius.lg,
  },
  bubbleMine: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  bubbleTheirs: { alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  senderLabel: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
  bubbleText: { fontSize: 14, lineHeight: 20 },
  timeText: { fontSize: 10, marginTop: 4, alignSelf: 'flex-end' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.sm + 2,
    borderTopWidth: 1,
    gap: 8,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
