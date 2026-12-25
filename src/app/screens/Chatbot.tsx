import React, { useState, useContext, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { ArrowLeft, ArrowUp, Sparkles } from 'lucide-react-native';
import { Typography } from '../components/Typography';
import { useTheme } from '../context/ThemeContext';
import { ExpenseContext } from '../context/ExpenseContext';
import { apiClient, DS_API_BASE_URL } from '../api/apiClient';

type Message = {
  id: string;
  text: string;
  isUser: boolean;
};

const SUGGESTIONS = ['Cut my bills', 'Top spending category', 'How much on food?'];

const Chatbot = ({ navigation }: any) => {
  const { colors } = useTheme();
  const { expenses } = useContext(ExpenseContext);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: "Hello! I'm Tallyo AI. Ask me anything about your expenses, top merchants, or monthly spending.",
      isUser: false,
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const scrollViewRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  const sendQuery = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: text.trim(),
      isUser: true,
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsLoading(true);

    try {
      const response = await apiClient('/v1/ds/chat', {
        method: 'POST',
        baseUrl: DS_API_BASE_URL,
        body: JSON.stringify({
          query: userMessage.text,
          expenses: expenses,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setMessages(prev => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            text: data.reply,
            isUser: false,
          },
        ]);
      } else {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to fetch response');
      }
    } catch (error: any) {
      setMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          text: `Sorry, I encountered an error: ${error.message}`,
          isUser: false,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvasSoft }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <View style={[styles.header, { backgroundColor: colors.canvas, borderBottomColor: colors.hairline }]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.circleBtn, { backgroundColor: colors.canvasSoft, borderColor: colors.hairline }]}>
            <ArrowLeft size={18} color={colors.ink} />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Typography variant="displaySm" style={{ color: colors.ink, fontWeight: '700' }}>
              Intelligence
            </Typography>
            <Typography variant="caption" style={{ color: colors.mute }}>
              Tallyo AI · private to your device
            </Typography>
          </View>
        </View>

        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}>
          {/* AI Status Hero Card */}
          <View style={[styles.aiHeroCard, { backgroundColor: colors.violetDeep }]}>
            <View style={styles.aiHeroTop}>
              <View style={styles.sparklesBadge}>
                <Sparkles size={16} color="#FFFFFF" />
              </View>
              <View style={styles.activePill}>
                <View style={styles.activeDot} />
                <Typography variant="caption" style={{ color: '#FFFFFF', fontWeight: '600' }}>
                  Active
                </Typography>
              </View>
            </View>
            <Typography variant="bodyMdStrong" style={{ color: '#FFFFFF', marginTop: 12 }}>
              Learning from {expenses.length} transactions
            </Typography>
            <Typography variant="caption" style={{ color: '#E9D5FF', marginTop: 4 }}>
              Answers are grounded in your recorded ledger via local Ollama AI.
            </Typography>
          </View>

          {/* Messages */}
          {messages.map(msg => (
            <View
              key={msg.id}
              style={[
                styles.msgRow,
                msg.isUser ? styles.msgRowUser : styles.msgRowAi,
              ]}>
              {!msg.isUser && (
                <View style={[styles.aiAvatar, { backgroundColor: colors.primary }]}>
                  <Sparkles size={14} color="#FFFFFF" />
                </View>
              )}
              <View
                style={[
                  styles.bubble,
                  msg.isUser
                    ? [styles.userBubble, { backgroundColor: colors.primary }]
                    : [styles.aiBubble, { backgroundColor: colors.canvas, borderColor: colors.hairline }],
                ]}>
                <Typography
                  variant="bodySm"
                  style={{ color: msg.isUser ? '#FFFFFF' : colors.ink, lineHeight: 20 }}>
                  {msg.text}
                </Typography>
              </View>
            </View>
          ))}

          {isLoading && (
            <View style={[styles.msgRow, styles.msgRowAi]}>
              <View style={[styles.aiAvatar, { backgroundColor: colors.primary }]}>
                <Sparkles size={14} color="#FFFFFF" />
              </View>
              <View style={[styles.bubble, styles.aiBubble, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            </View>
          )}
        </ScrollView>

        {/* Quick Suggestions */}
        <View style={styles.suggestionsWrap}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsScroll}>
            {SUGGESTIONS.map(s => (
              <TouchableOpacity
                key={s}
                onPress={() => sendQuery(s)}
                style={[styles.suggestionChip, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
                <Typography variant="caption" style={{ color: colors.body, fontWeight: '600' }}>
                  {s}
                </Typography>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Floating Input Bar */}
        <View style={[styles.inputBarWrap, { backgroundColor: colors.canvas, borderTopColor: colors.hairline }]}>
          <View style={[styles.inputPill, { backgroundColor: colors.canvasSoft, borderColor: colors.hairline }]}>
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="Ask about your money…"
              placeholderTextColor={colors.mute}
              style={[styles.textInput, { color: colors.ink }]}
              onSubmitEditing={() => sendQuery(inputText)}
              returnKeyType="send"
            />
            <TouchableOpacity
              onPress={() => sendQuery(inputText)}
              disabled={!inputText.trim() || isLoading}
              style={[
                styles.sendBtn,
                {
                  backgroundColor: inputText.trim() ? colors.primary : colors.hairlineStrong,
                },
              ]}>
              <ArrowUp size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatContent: {
    padding: 20,
    paddingBottom: 16,
  },
  aiHeroCard: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 5,
  },
  aiHeroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sparklesBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#6EE7B7',
  },
  msgRow: {
    flexDirection: 'row',
    marginBottom: 14,
    alignItems: 'flex-end',
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  msgRowAi: {
    justifyContent: 'flex-start',
  },
  aiAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
  },
  userBubble: {
    borderBottomRightRadius: 4,
  },
  aiBubble: {
    borderBottomLeftRadius: 4,
    borderWidth: 1,
  },
  suggestionsWrap: {
    paddingVertical: 8,
  },
  suggestionsScroll: {
    paddingHorizontal: 20,
    gap: 8,
  },
  suggestionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  inputBarWrap: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  inputPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 6,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default Chatbot;
