import React from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { useAuth, useUser } from '@clerk/clerk-expo';
import { Tabs, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeftRight,
  Camera,
  LayoutDashboard,
  LogOut,
  Mic,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react-native';
import { AddTransactionModal } from '@/components/AddTransactionModal';
import { useAccounts, useUserProfile } from '@/hooks/useFinanceData';
import { useResponsive } from '@/lib/responsive';
import { useAppStore } from '@/store/useAppStore';

const NAV_ITEMS = [
  {
    name: 'index',
    href: '/(tabs)',
    matchPath: '/',
    label: 'Dashboard',
    icon: LayoutDashboard,
  },
  {
    name: 'transactions',
    href: '/(tabs)/transactions',
    matchPath: '/transactions',
    label: 'Transactions',
    icon: ArrowLeftRight,
  },
  {
    name: 'accounts',
    href: '/(tabs)/accounts',
    matchPath: '/accounts',
    label: 'Accounts',
    icon: Wallet,
  },
  {
    name: 'assistant',
    href: '/(tabs)/assistant',
    matchPath: '/assistant',
    label: 'AI Assistant',
    icon: Sparkles,
  },
] as const;

export default function TabsLayout() {
  const { isWide } = useResponsive();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useAuth();
  const { user } = useUser();

  const { data: profile } = useUserProfile();
  const { data: accounts = [] } = useAccounts();
  const openAddModal = useAppStore((s) => s.openAddModal);
  const currency = profile?.currency ?? 'USD';

  return (
    <View
      className="min-h-0 flex-1 flex-row bg-surface-bg"
      style={Platform.OS === 'web' ? { height: '100%' } : undefined}
    >
      {/* Desktop / Tablet Persistent Sidebar */}
      {isWide ? (
        <View className="w-64 justify-between border-r border-surface-border bg-surface-card px-4 py-6">
          <View>
            {/* Brand */}
            <View className="flex-row items-center gap-3 border-b border-surface-border px-2 pb-5">
              <Image
                source={require('../../assets/images/cashflow.png')}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: '#BFDBFE',
                }}
                resizeMode="cover"
              />
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Text className="text-base font-bold text-slate-900">
                    CashFlow_AI
                  </Text>
                  <Sparkles size={12} color="#2563EB" />
                </View>
                <Text className="text-[11px] text-slate-500">
                  Smart Finance Suite
                </Text>
              </View>
            </View>

            {/* Primary Add CTA */}
            <View className="mt-5 gap-2">
              <Pressable
                onPress={() => openAddModal('MANUAL')}
                className="flex-row items-center justify-center gap-2 rounded-xl bg-brand-royal py-2.5 shadow-sm active:opacity-90"
              >
                <Plus size={16} color="#FFFFFF" />
                <Text className="text-xs font-semibold text-white">
                  Add Transaction
                </Text>
              </Pressable>

              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => openAddModal('RECEIPT_SCAN')}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-surface-border bg-surface-bg py-2 active:opacity-80"
                >
                  <Camera size={13} color="#2563EB" />
                  <Text className="text-[11px] font-semibold text-slate-700">
                    Receipt
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => openAddModal('VOICE')}
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-surface-border bg-surface-bg py-2 active:opacity-80"
                >
                  <Mic size={13} color="#2563EB" />
                  <Text className="text-[11px] font-semibold text-slate-700">
                    Voice
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Navigation Links */}
            <View className="mt-6 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.name === 'index'
                    ? pathname === '/' ||
                      pathname === '/index' ||
                      pathname === '/(tabs)'
                    : pathname.startsWith(item.matchPath);

                return (
                  <Pressable
                    key={item.name}
                    onPress={() => router.push(item.href)}
                    className={`flex-row items-center gap-3 rounded-xl border px-3.5 py-2.5 ${
                      active
                        ? 'border-blue-200 bg-blue-50'
                        : 'border-transparent bg-transparent'
                    }`}
                  >
                    <Icon size={18} color={active ? '#2563EB' : '#64748B'} />
                    <Text
                      className={`text-sm font-semibold ${
                        active ? 'text-brand-royal' : 'text-slate-600'
                      }`}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Bottom User Card */}
          <View className="rounded-xl border border-surface-border bg-surface-bg p-3.5">
            <Text
              className="text-xs font-semibold text-slate-900"
              numberOfLines={1}
            >
              {user?.fullName || user?.firstName || 'CashFlow User'}
            </Text>
            <Text className="mt-0.5 text-[11px] text-slate-500" numberOfLines={1}>
              {user?.primaryEmailAddress?.emailAddress ?? ''}
            </Text>
            <Pressable
              onPress={() => signOut()}
              className="mt-3 flex-row items-center justify-center gap-1.5 rounded-lg border border-surface-border bg-surface-card py-2 active:opacity-80"
            >
              <LogOut size={13} color="#475569" />
              <Text className="text-xs font-medium text-slate-700">
                Sign Out
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Route Viewport */}
      <View className="min-h-0 flex-1 bg-surface-bg">
        <Tabs
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: '#F4F7FB', flex: 1 },
            tabBarActiveTintColor: '#2563EB',
            tabBarInactiveTintColor: '#64748B',
            tabBarStyle: isWide
              ? { display: 'none' }
              : {
                  backgroundColor: '#FFFFFF',
                  borderTopColor: '#DCE5F2',
                  borderTopWidth: 1,
                  height: 60 + insets.bottom,
                  paddingBottom: Math.max(insets.bottom, 8),
                  paddingTop: 6,
                },
            tabBarLabelStyle: {
              fontSize: 11,
              fontWeight: '600',
            },
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: 'Dashboard',
              tabBarIcon: ({ color, size }) => (
                <LayoutDashboard size={size} color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="transactions"
            options={{
              title: 'Transactions',
              tabBarIcon: ({ color, size }) => (
                <ArrowLeftRight size={size} color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="accounts"
            options={{
              title: 'Accounts',
              tabBarIcon: ({ color, size }) => (
                <Wallet size={size} color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="assistant"
            options={{
              title: 'Assistant',
              tabBarIcon: ({ color, size }) => (
                <Sparkles size={size} color={color} />
              ),
            }}
          />
        </Tabs>
      </View>

      <AddTransactionModal accounts={accounts} currency={currency} />
    </View>
  );
}
