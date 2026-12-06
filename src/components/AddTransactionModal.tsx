import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import * as ImagePicker from 'expo-image-picker';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { File as ExpoFile } from 'expo-file-system';
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Mic,
  MicOff,
  PenLine,
  Sparkles,
  X,
} from 'lucide-react-native';
import { useCreateTransaction } from '@/hooks/useFinanceData';
import {
  extractReceiptTransaction,
  parseVoiceAudio,
  parseVoiceTransaction,
} from '@/lib/gemini';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  transactionSchema,
  type AccountRow,
  type InputMethod,
  type TransactionFormValues,
} from '@/schemas/finance';
import { useAppStore } from '@/store/useAppStore';

interface AddTransactionModalProps {
  accounts: AccountRow[];
  currency: string;
}

export function AddTransactionModal({
  accounts,
  currency,
}: AddTransactionModalProps) {
  const isOpen = useAppStore((s) => s.isAddModalOpen);
  const initialTab = useAppStore((s) => s.addModalTab);
  const closeModal = useAppStore((s) => s.closeAddModal);

  const [activeTab, setActiveTab] = useState<InputMethod>(initialTab);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState<string | null>(null);
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const createTransaction = useCreateTransaction();
  const defaultAccount = accounts.find((a) => a.is_default) ?? accounts[0];

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema) as never,
    defaultValues: {
      account_id: defaultAccount?.id ?? '',
      type: 'EXPENSE',
      amount: 0,
      category: 'Groceries',
      description: '',
      date: new Date().toISOString().slice(0, 10),
      input_method: 'MANUAL',
      voice_transcript: null,
    },
  });

  const watchedType = watch('type');
  const watchedAccountId = watch('account_id');
  const watchedCategory = watch('category');

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setAiError(null);
      setAiSuccess(null);
      setReceiptUri(null);
      setTranscript('');
      reset({
        account_id: defaultAccount?.id ?? '',
        type: 'EXPENSE',
        amount: undefined as unknown as number,
        category: 'Groceries',
        description: '',
        date: new Date().toISOString().slice(0, 10),
        input_method: initialTab,
        voice_transcript: null,
      });
    }
  }, [isOpen, initialTab, defaultAccount?.id, reset]);

  const handleClose = async () => {
    if (isListening) {
      try {
        await audioRecorder.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
    }
    closeModal();
  };

  const applyParsedPayload = (
    parsed: Awaited<ReturnType<typeof extractReceiptTransaction>>,
    method: InputMethod,
    rawTranscript?: string
  ) => {
    setValue('type', parsed.type);
    setValue('amount', parsed.amount);
    setValue('category', parsed.category);
    setValue('description', parsed.description);
    setValue('date', parsed.date);
    setValue('input_method', method);
    if (rawTranscript) {
      setValue('voice_transcript', rawTranscript);
    }
    setAiSuccess('Fields extracted with Gemini AI — review and save below.');
  };

  const handlePickReceipt = async (useCamera: boolean) => {
    setAiError(null);
    setAiSuccess(null);

    try {
      if (useCamera && Platform.OS !== 'web') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setAiError('Camera permission is required to capture receipts.');
          return;
        }
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            base64: true,
            quality: 0.7,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            base64: true,
            quality: 0.7,
          });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setReceiptUri(asset.uri);

      if (!asset.base64) {
        setAiError('Unable to read base64 data from the selected image.');
        return;
      }

      setAiLoading(true);
      const mime = asset.mimeType ?? 'image/jpeg';
      const parsed = await extractReceiptTransaction(asset.base64, mime);
      applyParsedPayload(parsed, 'RECEIPT_SCAN');
    } catch (err) {
      setAiError((err as Error).message || 'Receipt scanning failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const readAudioAsBase64 = async (
    uri: string
  ): Promise<{ base64: string; mimeType: string }> => {
    if (Platform.OS === 'web') {
      const res = await fetch(uri);
      const blob = await res.blob();
      const mimeType = blob.type?.split(';')[0] || 'audio/webm';
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result;
          if (typeof result !== 'string') {
            reject(new Error('Failed to read recorded audio.'));
            return;
          }
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
        reader.readAsDataURL(blob);
      });
      return { base64, mimeType };
    }

    const file = new ExpoFile(uri);
    const base64 = await file.base64();
    const lower = uri.toLowerCase();
    const mimeType = lower.endsWith('.3gp')
      ? 'audio/3gpp'
      : lower.endsWith('.wav')
        ? 'audio/wav'
        : lower.endsWith('.mp3')
          ? 'audio/mp3'
          : 'audio/mp4';
    return { base64, mimeType };
  };

  const toggleVoiceRecording = async () => {
    setAiError(null);
    setAiSuccess(null);

    if (isListening) {
      setIsListening(false);
      setAiLoading(true);
      try {
        await audioRecorder.stop();
        if (Platform.OS !== 'web') {
          await setAudioModeAsync({ allowsRecording: false });
        }
        const uri = audioRecorder.uri;
        if (!uri) {
          setAiError('No recorded audio was captured. Please try again.');
          return;
        }
        const { base64, mimeType } = await readAudioAsBase64(uri);
        if (!base64) {
          setAiError('Recorded audio was empty. Please speak clearly and try again.');
          return;
        }
        const parsed = await parseVoiceAudio(base64, mimeType);
        const spokenText = parsed.transcript || '(Voice recording)';
        setTranscript(spokenText);
        applyParsedPayload(parsed, 'VOICE', spokenText);
      } catch (err) {
        setAiError((err as Error).message || 'Could not process voice recording.');
      } finally {
        setAiLoading(false);
      }
      return;
    }

    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setAiError('Microphone permission is required for voice entry.');
        return;
      }

      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
      }

      setTranscript('');
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setIsListening(true);
    } catch (err) {
      setIsListening(false);
      setAiError((err as Error).message || 'Could not start microphone recording.');
    }
  };

  const handleParseVoice = async () => {
    const clean = transcript.trim();
    if (!clean) {
      setAiError('Record or type a spoken transaction first.');
      return;
    }

    setAiError(null);
    setAiSuccess(null);
    setAiLoading(true);
    try {
      const parsed = await parseVoiceTransaction(clean);
      applyParsedPayload(parsed, 'VOICE', clean);
    } catch (err) {
      setAiError((err as Error).message || 'Voice parsing failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const onSubmit = async (values: TransactionFormValues) => {
    try {
      await createTransaction.mutateAsync(values);
      handleClose();
    } catch (err) {
      Alert.alert('Save failed', (err as Error).message);
    }
  };

  const categoryList =
    watchedType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View className="flex-1 items-center justify-center bg-slate-900/45 px-4 py-6">
        <View className="max-h-[92%] w-full max-w-xl rounded-2xl border border-surface-border bg-surface-card shadow-xl">
          {/* Header */}
          <View className="flex-row items-center justify-between border-b border-surface-border px-5 py-4">
            <View className="flex-row items-center gap-2">
              <Text className="text-lg font-bold text-slate-900">
                Add Transaction
              </Text>
              <View className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5">
                <Text className="text-[10px] font-semibold text-brand-royal">
                  Gemini AI
                </Text>
              </View>
            </View>
            <Pressable
              onPress={handleClose}
              className="rounded-lg bg-surface-elevated p-1.5"
            >
              <X size={18} color="#475569" />
            </Pressable>
          </View>

          {/* Input Method Tabs */}
          <View className="flex-row gap-2 border-b border-surface-border px-5 py-3">
            {(
              [
                { id: 'MANUAL', label: 'Manual', icon: PenLine },
                { id: 'RECEIPT_SCAN', label: 'Receipt Scan', icon: Camera },
                { id: 'VOICE', label: 'Voice Entry', icon: Mic },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    setActiveTab(tab.id);
                    setValue('input_method', tab.id);
                    setAiError(null);
                  }}
                  className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border py-2.5 ${
                    active
                      ? 'border-brand-royal bg-blue-50'
                      : 'border-surface-border bg-surface-bg'
                  }`}
                >
                  <Icon size={15} color={active ? '#2563EB' : '#64748B'} />
                  <Text
                    className={`text-xs font-semibold ${
                      active ? 'text-brand-royal' : 'text-slate-600'
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ScrollView className="px-5 py-4" keyboardShouldPersistTaps="handled">
            {/* AI Receipt Scan Controls */}
            {activeTab === 'RECEIPT_SCAN' ? (
              <View className="mb-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                <Text className="text-sm font-semibold text-slate-900">
                  Scan Receipt with Gemini AI
                </Text>
                <Text className="mt-1 text-xs text-slate-600">
                  Capture or upload a receipt photo to auto-fill amount, category, merchant, and date.
                </Text>

                <View className="mt-3 flex-row gap-2.5">
                  {Platform.OS !== 'web' ? (
                    <Pressable
                      onPress={() => handlePickReceipt(true)}
                      disabled={aiLoading}
                      className="flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-brand-royal py-2.5"
                    >
                      <Camera size={16} color="#FFFFFF" />
                      <Text className="text-xs font-semibold text-white">
                        Take Photo
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => handlePickReceipt(false)}
                    disabled={aiLoading}
                    className="flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-blue-300 bg-white py-2.5"
                  >
                    <ImagePlus size={16} color="#2563EB" />
                    <Text className="text-xs font-semibold text-brand-royal">
                      {Platform.OS === 'web'
                        ? 'Upload Receipt Image'
                        : 'Choose Photo'}
                    </Text>
                  </Pressable>
                </View>

                {receiptUri ? (
                  <Image
                    source={{ uri: receiptUri }}
                    style={{
                      width: '100%',
                      height: 144,
                      borderRadius: 12,
                      marginTop: 12,
                      borderWidth: 1,
                      borderColor: '#DCE5F2',
                    }}
                    resizeMode="cover"
                  />
                ) : null}
              </View>
            ) : null}

            {/* AI Voice Entry Controls */}
            {activeTab === 'VOICE' ? (
              <View className="mb-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                <Text className="text-sm font-semibold text-slate-900">
                  AI Voice Entry
                </Text>
                <Text className="mt-1 text-xs text-slate-600">
                  Speak or type naturally, e.g. &quot;I spent 400 on groceries yesterday&quot;.
                </Text>

                <View className="mt-3 flex-row gap-2">
                  <Pressable
                    onPress={toggleVoiceRecording}
                    disabled={aiLoading}
                    className={`flex-row items-center justify-center gap-2 rounded-xl px-4 py-2.5 ${
                      isListening ? 'bg-finance-expense' : 'bg-brand-royal'
                    }`}
                  >
                    {isListening ? (
                      <MicOff size={16} color="#FFFFFF" />
                    ) : (
                      <Mic size={16} color="#FFFFFF" />
                    )}
                    <Text className="text-xs font-semibold text-white">
                      {isListening ? 'Stop & Transcribe' : 'Start Mic'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleParseVoice}
                    disabled={aiLoading || isListening || !transcript.trim()}
                    className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-blue-300 bg-white px-4 py-2.5"
                  >
                    <Sparkles size={15} color="#2563EB" />
                    <Text className="text-xs font-semibold text-brand-royal">
                      Parse with AI
                    </Text>
                  </Pressable>
                </View>

                {isListening ? (
                  <View className="mt-3 flex-row items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2">
                    <View className="h-2.5 w-2.5 rounded-full bg-finance-expense" />
                    <Text className="text-xs font-medium text-rose-700">
                      Recording audio... speak clearly, then tap Stop &amp; Transcribe.
                    </Text>
                  </View>
                ) : null}

                <TextInput
                  className="mt-3 rounded-xl border border-surface-border bg-white px-3.5 py-2.5 text-sm text-slate-900"
                  placeholder="Transcript appears here (or type manually)..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  value={transcript}
                  onChangeText={setTranscript}
                />
              </View>
            ) : null}

            {aiLoading ? (
              <View className="mb-4 flex-row items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                <ActivityIndicator size="small" color="#2563EB" />
                <Text className="text-xs font-medium text-brand-royal">
                  Analyzing with Gemini AI...
                </Text>
              </View>
            ) : null}

            {aiError ? (
              <View className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                <Text className="text-xs text-rose-700">{aiError}</Text>
              </View>
            ) : null}

            {aiSuccess ? (
              <View className="mb-4 flex-row items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <CheckCircle2 size={16} color="#059669" />
                <Text className="flex-1 text-xs text-emerald-700">
                  {aiSuccess}
                </Text>
              </View>
            ) : null}

            {/* Type Toggle */}
            <Text className="mb-1.5 text-xs font-medium text-slate-700">
              Type
            </Text>
            <View className="mb-4 flex-row gap-2.5">
              {(['EXPENSE', 'INCOME'] as const).map((t) => {
                const active = watchedType === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => {
                      setValue('type', t);
                      setValue(
                        'category',
                        t === 'INCOME' ? 'Salary' : 'Groceries'
                      );
                    }}
                    className={`flex-1 items-center rounded-xl border py-2.5 ${
                      active
                        ? t === 'INCOME'
                          ? 'border-emerald-500 bg-emerald-50'
                          : 'border-rose-500 bg-rose-50'
                        : 'border-surface-border bg-surface-bg'
                    }`}
                  >
                    <Text
                      className={`text-sm font-semibold ${
                        active
                          ? t === 'INCOME'
                            ? 'text-emerald-700'
                            : 'text-rose-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {t === 'INCOME' ? 'Income (+)' : 'Expense (-)'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Account Selector */}
            <Text className="mb-1.5 text-xs font-medium text-slate-700">
              Account
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mb-4"
            >
              <View className="flex-row gap-2">
                {accounts.map((acc) => {
                  const selected = watchedAccountId === acc.id;
                  return (
                    <Pressable
                      key={acc.id}
                      onPress={() => setValue('account_id', acc.id)}
                      className={`rounded-xl border px-3.5 py-2 ${
                        selected
                          ? 'border-brand-royal bg-blue-50'
                          : 'border-surface-border bg-surface-bg'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          selected ? 'text-brand-royal' : 'text-slate-600'
                        }`}
                      >
                        {acc.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            {errors.account_id ? (
              <Text className="mb-3 text-xs text-finance-expense">
                {errors.account_id.message}
              </Text>
            ) : null}

            {/* Amount & Date Row */}
            <View className="mb-4 flex-row gap-3">
              <View className="flex-1">
                <Text className="mb-1.5 text-xs font-medium text-slate-700">
                  Amount ({currency})
                </Text>
                <Controller
                  control={control}
                  name="amount"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      className="rounded-xl border border-surface-border bg-surface-bg px-3.5 py-3 text-base text-slate-900"
                      keyboardType="numeric"
                      placeholder="0.00"
                      placeholderTextColor="#94A3B8"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={
                        value !== undefined && value !== null ? String(value) : ''
                      }
                    />
                  )}
                />
                {errors.amount ? (
                  <Text className="mt-1 text-xs text-finance-expense">
                    {errors.amount.message}
                  </Text>
                ) : null}
              </View>

              <View className="flex-1">
                <Text className="mb-1.5 text-xs font-medium text-slate-700">
                  Date (YYYY-MM-DD)
                </Text>
                <Controller
                  control={control}
                  name="date"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      className="rounded-xl border border-surface-border bg-surface-bg px-3.5 py-3 text-base text-slate-900"
                      placeholder="2026-12-06"
                      placeholderTextColor="#94A3B8"
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                    />
                  )}
                />
                {errors.date ? (
                  <Text className="mt-1 text-xs text-finance-expense">
                    {errors.date.message}
                  </Text>
                ) : null}
              </View>
            </View>

            {/* Category Chips */}
            <Text className="mb-1.5 text-xs font-medium text-slate-700">
              Category
            </Text>
            <View className="mb-4 flex-row flex-wrap gap-2">
              {categoryList.map((cat) => {
                const selected = watchedCategory === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setValue('category', cat)}
                    className={`rounded-full border px-3 py-1.5 ${
                      selected
                        ? 'border-brand-royal bg-blue-50'
                        : 'border-surface-border bg-surface-bg'
                    }`}
                  >
                    <Text
                      className={`text-xs font-medium ${
                        selected ? 'text-brand-royal' : 'text-slate-600'
                      }`}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Description */}
            <Text className="mb-1.5 text-xs font-medium text-slate-700">
              Description
            </Text>
            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => (
                <TextInput
                  className="mb-4 rounded-xl border border-surface-border bg-surface-bg px-3.5 py-3 text-sm text-slate-900"
                  placeholder="Merchant or note (optional)"
                  placeholderTextColor="#94A3B8"
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value ?? ''}
                />
              )}
            />
          </ScrollView>

          {/* Footer Actions */}
          <View className="flex-row justify-end gap-3 border-t border-surface-border px-5 py-4">
            <Pressable
              onPress={handleClose}
              className="rounded-xl border border-surface-border bg-surface-elevated px-4 py-2.5"
            >
              <Text className="text-sm font-medium text-slate-700">Cancel</Text>
            </Pressable>
            <Pressable
              onPress={() => handleSubmit(onSubmit)()}
              disabled={createTransaction.isPending || accounts.length === 0}
              className="flex-row items-center gap-2 rounded-xl bg-brand-royal px-5 py-2.5"
            >
              {createTransaction.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : null}
              <Text className="text-sm font-semibold text-white">
                Save Transaction
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
