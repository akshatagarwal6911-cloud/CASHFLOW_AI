import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RotateCcw, Send, Sparkles } from 'lucide-react-native';
import {
  useAccounts,
  useBudget,
  useTransactions,
  useUserProfile,
} from '@/hooks/useFinanceData';
import { askSpendingAssistant } from '@/lib/gemini';
import { useResponsive } from '@/lib/responsive';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hi! I am CashFlow AI, powered by the latest Gemini Flash model. Ask me anything about your spending, accounts, or monthly budget.',
};

const SUGGESTED_PROMPTS = [
  'How much did I spend this month?',
  'What is my top expense category?',
  'Am I on track for my monthly budget?',
  'Summarize my current account balances',
];

export default function AssistantScreen() {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { isWide } = useResponsive();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);

  const { data: profile } = useUserProfile();
  const { data: accounts = [] } = useAccounts();
  const { data: budget = null } = useBudget();
  const { data: transactions = [] } = useTransactions();

  const currency = profile?.currency ?? 'USD';

  const sendMessage = async (textOverride?: string) => {
    const question = (textOverride ?? input).trim();
    if (!question || loading) return;

    const priorTurns = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: question,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setLoading(true);

    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);

    try {
      const reply = await askSpendingAssistant(question, {
        currency,
        accounts,
        budget,
        transactions,
        history: priorTurns,
      });

      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `Unable to reach Gemini AI: ${(err as Error).message}`,
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const resetChat = () => {
    setMessages([WELCOME_MESSAGE]);
  };

  const chatBody = (
    <View
      className="mx-auto min-h-0 w-full max-w-4xl flex-1 px-4 pt-5 md:px-8 md:pt-7"
      style={{ width: '100%', maxWidth: 896, alignSelf: 'center' }}
    >
      {/* Header */}
      <View className="mb-4 flex-row items-center justify-between border-b border-surface-border pb-4">
        <View className="flex-1 flex-row items-center gap-2.5">
          <View className="rounded-xl border border-blue-200 bg-blue-50 p-2.5">
            <Sparkles size={20} color="#2563EB" />
          </View>
          <View className="flex-1">
            <Text className="text-xl font-bold text-slate-900">
              CashFlow AI
            </Text>
            <Text className="text-xs text-slate-500">
              Grounded in your {accounts.length} account
              {accounts.length === 1 ? '' : 's'} & {transactions.length}{' '}
              transactions
            </Text>
          </View>
        </View>

        {messages.length > 1 ? (
          <Pressable
            onPress={resetChat}
            className="flex-row items-center gap-1.5 rounded-xl border border-surface-border bg-surface-card px-3 py-2 active:opacity-80"
          >
            <RotateCcw size={13} color="#475569" />
            <Text className="text-xs font-medium text-slate-700">
              Clear
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Suggested Prompts */}
      {isWide ? (
        <View className="mb-3 flex-row flex-wrap gap-2">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <Pressable
              key={prompt}
              onPress={() => sendMessage(prompt)}
              disabled={loading}
              className="rounded-full border border-surface-border bg-surface-card px-3.5 py-2 shadow-sm active:opacity-80"
            >
              <Text className="text-xs font-medium text-brand-royal">
                {prompt}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-3 max-h-10 grow-0"
        >
          <View className="flex-row gap-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <Pressable
                key={prompt}
                onPress={() => sendMessage(prompt)}
                disabled={loading}
                className="rounded-full border border-surface-border bg-surface-card px-3.5 py-2 shadow-sm"
              >
                <Text className="text-xs font-medium text-brand-royal">
                  {prompt}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      {/* Messages */}
      <ScrollView
        ref={scrollRef}
        className="min-h-0 flex-1"
        contentContainerClassName="gap-3 pb-4"
      >
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <View
              key={msg.id}
              className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                isUser
                  ? 'self-end bg-brand-royal shadow-sm'
                  : 'self-start border border-surface-border bg-surface-card shadow-sm'
              }`}
            >
              <Text
                className={`text-sm leading-5 ${
                  isUser ? 'text-white' : 'text-slate-800'
                }`}
              >
                {msg.text}
              </Text>
            </View>
          );
        })}

        {loading ? (
          <View className="flex-row items-center gap-2 self-start rounded-2xl border border-surface-border bg-surface-card px-4 py-3 shadow-sm">
            <ActivityIndicator size="small" color="#2563EB" />
            <Text className="text-xs text-slate-500">
              Analyzing your finances...
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Input Bar */}
      <View className="mb-4 mt-2 flex-row items-center gap-2 rounded-2xl border border-surface-border bg-surface-card p-2 shadow-sm">
        <TextInput
          className="flex-1 px-3 py-2 text-sm text-slate-900"
          placeholder="Ask about your spending, budget, or savings..."
          placeholderTextColor="#94A3B8"
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => sendMessage()}
          returnKeyType="send"
        />
        <Pressable
          onPress={() => sendMessage()}
          disabled={loading || !input.trim()}
          className={`rounded-xl p-3 ${
            input.trim() && !loading ? 'bg-brand-royal' : 'bg-surface-elevated'
          }`}
        >
          <Send
            size={16}
            color={input.trim() && !loading ? '#FFFFFF' : '#94A3B8'}
          />
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} className="min-h-0 flex-1 bg-surface-bg">
      {Platform.OS === 'web' ? (
        <View className="min-h-0 flex-1">{chatBody}</View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          {chatBody}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
