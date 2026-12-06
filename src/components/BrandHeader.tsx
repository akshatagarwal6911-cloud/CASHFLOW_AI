import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { LogOut, Sparkles } from 'lucide-react-native';
import { useAuth, useUser } from '@clerk/clerk-expo';

interface BrandHeaderProps {
  subtitle?: string;
  rightSlot?: React.ReactNode;
  showSignOut?: boolean;
}

export function BrandHeader({
  subtitle,
  rightSlot,
  showSignOut = false,
}: BrandHeaderProps) {
  const { signOut } = useAuth();
  const { user } = useUser();

  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="flex-1 flex-row items-center gap-3">
        <View
          className="overflow-hidden rounded-xl border border-brand-sky/30 bg-brand-ice shadow-sm"
          style={{ width: 40, height: 40 }}
        >
          <Image
            source={require('../../assets/images/cashflow.png')}
            style={{ width: 40, height: 40, borderRadius: 12 }}
            resizeMode="cover"
          />
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-lg font-bold tracking-tight text-slate-900">
              CashFlow_AI
            </Text>
            <View className="flex-row items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5">
              <Sparkles size={11} color="#2563EB" />
              <Text className="text-[10px] font-semibold text-brand-royal">
                AI
              </Text>
            </View>
          </View>
          {subtitle ? (
            <Text className="text-xs text-slate-500" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View className="flex-row items-center gap-2">
        {rightSlot}
        {showSignOut ? (
          <Pressable
            onPress={() => signOut()}
            className="flex-row items-center gap-1.5 rounded-xl border border-surface-border bg-surface-card px-3 py-2 active:opacity-80"
            accessibilityLabel="Sign out"
          >
            <LogOut size={15} color="#475569" />
            <Text className="hidden text-xs font-medium text-slate-700 md:flex">
              {user?.firstName ? `Sign out (${user.firstName})` : 'Sign out'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
