import React, { useContext, useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, StyleSheet, ScrollView, SafeAreaView, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Typography } from '../components/Typography';
import { spacing, rounded } from '../theme/tokens';
import { useTheme } from '../context/ThemeContext';
import { AuthContext } from '../context/AuthContext';
import { ExpenseContext } from '../context/ExpenseContext';
import { useAutoScan } from '../hooks/useAutoScan';
import {
  Menu,
  MessageSquareText,
  Sparkles,
  Utensils,
  Car,
  ShoppingBag,
  Zap,
  Film,
  HeartPulse,
  Wallet,
  Package,
} from 'lucide-react-native';
import { Dialog } from '../components/Dialog';
import dayjs from 'dayjs';

const CATEGORY_COLORS: Record<string, string> = {
  Shopping: '#8B5CF6',
  Bills: '#F43F5E',
  Food: '#F59E0B',
  Transport: '#0EA5E9',
  Entertainment: '#EC4899',
  Health: '#10B981',
  Salary: '#059669',
  General: '#64748B',
};

const renderCategoryIcon = (category: string, color: string) => {
  const size = 18;
  switch (category) {
    case 'Food':
      return <Utensils size={size} color={color} />;
    case 'Transport':
      return <Car size={size} color={color} />;
    case 'Shopping':
      return <ShoppingBag size={size} color={color} />;
    case 'Bills':
      return <Zap size={size} color={color} />;
    case 'Entertainment':
      return <Film size={size} color={color} />;
    case 'Health':
      return <HeartPulse size={size} color={color} />;
    case 'Salary':
      return <Wallet size={size} color={color} />;
    default:
      return <Package size={size} color={color} />;
  }
};

const getRelativeTime = (dateStr?: string) => {
  if (!dateStr) return 'Recently';
  const now = new Date();
  const created = new Date(dateStr);
  const diffMs = now.getTime() - created.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return dayjs(dateStr).format('MMM D');
};

const Home = ({ navigation }: any) => {
  const { colors } = useTheme();
  const { userId, logout } = useContext(AuthContext);
  const { expenses, loading } = useContext(ExpenseContext);
  const { scanSms, isScanning, scanProgress } = useAutoScan();
  const hasAutoSynced = useRef(false);
  const [isLogoutDialogVisible, setIsLogoutDialogVisible] = useState(false);
  const [homeCategory, setHomeCategory] = useState('All');

  useEffect(() => {
    hasAutoSynced.current = false;
  }, [userId]);

  const userExpenses = expenses;

  const filteredRecentExpenses = useMemo(() => {
    return userExpenses.filter(e => homeCategory === 'All' || e.category === homeCategory);
  }, [userExpenses, homeCategory]);

  const totalIncome = useMemo(
    () => userExpenses.filter(e => e.amount > 0).reduce((sum, e) => sum + e.amount, 0),
    [userExpenses],
  );

  const totalExpenses = useMemo(
    () => userExpenses.filter(e => e.amount < 0).reduce((sum, e) => sum + Math.abs(e.amount), 0),
    [userExpenses],
  );

  const leftToSpend = Math.max(totalIncome - totalExpenses, 0);
  const dayOfMonth = Math.max(new Date().getDate(), 1);
  const dailyAverage = totalExpenses / dayOfMonth;
  const usedPercent = totalIncome > 0 ? Math.min(Math.round((totalExpenses / totalIncome) * 100), 100) : 0;
  const currentMonthName = dayjs().format('MMMM');

  const categoryData = useMemo(() => {
    const expensesList = userExpenses.filter(e => e.amount < 0);
    const totals: Record<string, number> = {};
    expensesList.forEach(e => {
      totals[e.category] = (totals[e.category] || 0) + Math.abs(e.amount);
    });
    return Object.entries(totals)
      .map(([category, amount]) => ({
        category,
        amount,
        percent: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 4);
  }, [userExpenses, totalExpenses]);

  const aiInsightText = useMemo(() => {
    const expensesList = userExpenses.filter(e => e.amount < 0);
    if (expensesList.length === 0) {
      return 'No expenses recorded yet. Scan your SMS alerts or add a transaction to unlock AI insights.';
    }
    if (totalExpenses > totalIncome && totalIncome > 0 && categoryData.length > 0) {
      const top = categoryData[0];
      return `Spending (₹${totalExpenses.toFixed(0)}) exceeds income (₹${totalIncome.toFixed(0)}). ${top.category} is ${top.percent}% of total spend.`;
    }
    if (categoryData.length > 0 && categoryData[0].percent > 40) {
      const top = categoryData[0];
      return `${top.category} accounts for ${top.percent}% of your spend (₹${top.amount.toFixed(0)}) this month.`;
    }
    const largest = expensesList.reduce(
      (max, e) => (Math.abs(e.amount) > Math.abs(max.amount) ? e : max),
      expensesList[0],
    );
    return `Largest transaction: ₹${Math.abs(largest.amount).toFixed(0)} at ${largest.merchant}.`;
  }, [userExpenses, totalExpenses, totalIncome, categoryData]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  useEffect(() => {
    const runAutoSync = async () => {
      if (!userId || hasAutoSynced.current) return;
      try {
        const val = await AsyncStorage.getItem(`@auto_sync_${userId}`);
        if (val === 'true') {
          hasAutoSynced.current = true;
          await scanSms(1, false, true);
        }
      } catch (e) {
        console.warn('Failed to run auto-sync', e);
      }
    };
    runAutoSync();
  }, [userId, scanSms]);

  const [userProfile, setUserProfile] = useState({
    name: userId || 'User',
    avatarInitial: userId ? userId.slice(0, 2).toUpperCase() : 'U',
  });

  useFocusEffect(
    useCallback(() => {
      const loadProfile = async () => {
        if (!userId) return;
        try {
          const profileVal = await AsyncStorage.getItem(`@profile_${userId}`);
          if (profileVal) {
            const profile = JSON.parse(profileVal);
            const displayName = profile.name || userId || 'User';
            const parts = displayName.trim().split(/\s+/);
            const initials =
              parts.length >= 2
                ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
                : displayName.slice(0, 2).toUpperCase();
            setUserProfile({ name: displayName, avatarInitial: initials });
          }
        } catch (e) {
          console.warn('Failed to load profile in Home', e);
        }
      };
      loadProfile();
    }, [userId]),
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvasSoft }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Tallyo Header */}
        <View style={styles.header}>
          <View style={styles.userInfo}>
            <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
              <Typography variant="bodySmStrong" style={{ color: colors.onPrimary }}>
                {userProfile.avatarInitial}
              </Typography>
            </View>
            <View>
              <Typography variant="caption" style={{ color: colors.mute }}>
                {getGreeting()}
              </Typography>
              <Typography variant="bodyMdStrong" style={{ color: colors.ink }}>
                {userProfile.name}
              </Typography>
            </View>
          </View>

          <TouchableOpacity
            onPress={() => navigation.navigate('Sidebar')}
            style={[styles.iconCircle, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
            <Menu color={colors.ink} size={20} />
            <View style={styles.unreadDot} />
          </TouchableOpacity>
        </View>

        {/* Tallyo Hero Summary Card */}
        <View style={[styles.heroCard, { backgroundColor: colors.primary }]}>
          <View style={styles.heroTopRow}>
            <Typography variant="bodySm" style={{ color: '#D1FAE5' }}>
              Spent this month
            </Typography>
            <View style={styles.monthPill}>
              <Typography variant="caption" style={{ color: '#FFFFFF', fontWeight: '600' }}>
                {currentMonthName}
              </Typography>
            </View>
          </View>

          <Typography
            variant="displayLg"
            style={{ color: '#FFFFFF', fontWeight: '700', fontVariant: ['tabular-nums'], marginTop: 4 }}>
            ₹{totalExpenses.toFixed(2)}
          </Typography>

          <View style={styles.progressSection}>
            <View style={styles.progressLabels}>
              <Typography variant="caption" style={{ color: '#D1FAE5' }}>
                Income ₹{totalIncome.toFixed(0)}
              </Typography>
              <Typography variant="caption" style={{ color: '#FFFFFF', fontWeight: '600' }}>
                {usedPercent}% used
              </Typography>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${usedPercent}%` }]} />
            </View>
          </View>

          <View style={styles.heroStatsRow}>
            <View style={[styles.heroStatItem, styles.heroStatBorder]}>
              <Typography variant="bodySmStrong" style={{ color: '#FFFFFF', fontVariant: ['tabular-nums'] }}>
                ₹{leftToSpend.toFixed(0)}
              </Typography>
              <Typography variant="caption" style={{ color: '#D1FAE5' }}>
                Left to spend
              </Typography>
            </View>
            <View style={[styles.heroStatItem, styles.heroStatBorder]}>
              <Typography variant="bodySmStrong" style={{ color: '#FFFFFF', fontVariant: ['tabular-nums'] }}>
                ₹{dailyAverage.toFixed(0)}
              </Typography>
              <Typography variant="caption" style={{ color: '#D1FAE5' }}>
                Daily average
              </Typography>
            </View>
            <View style={styles.heroStatItem}>
              <Typography variant="bodySmStrong" style={{ color: '#FFFFFF', fontVariant: ['tabular-nums'] }}>
                {userExpenses.length}
              </Typography>
              <Typography variant="caption" style={{ color: '#D1FAE5' }}>
                Transactions
              </Typography>
            </View>
          </View>
        </View>

        {/* SMS Auto-Detect Card */}
        <View style={[styles.card, styles.smsCard, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
          <View style={styles.smsLeft}>
            <View style={[styles.smsIconBox, { backgroundColor: colors.emeraldSoft }]}>
              <MessageSquareText size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Typography variant="bodySmStrong" style={{ color: colors.ink }}>
                Auto-detect from SMS
              </Typography>
              <Typography variant="caption" style={{ color: colors.mute }}>
                {isScanning ? scanProgress || 'Scanning inbox...' : 'Scan bank & UPI alerts'}
              </Typography>
            </View>
          </View>
          <TouchableOpacity
            disabled={isScanning}
            onPress={() => scanSms(7, false, false)}
            style={[styles.scanButton, { backgroundColor: colors.primary, opacity: isScanning ? 0.6 : 1 }]}>
            <Typography variant="caption" style={{ color: '#FFFFFF', fontWeight: '600' }}>
              {isScanning ? 'Scanning' : 'Scan'}
            </Typography>
          </TouchableOpacity>
        </View>

        {/* Where it goes (Category Breakdown) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Typography variant="bodyMdStrong" style={{ color: colors.ink }}>
              Where it goes
            </Typography>
            <TouchableOpacity onPress={() => navigation.navigate('Reports')}>
              <Typography variant="caption" style={{ color: colors.primaryDeep, fontWeight: '600' }}>
                Details
              </Typography>
            </TouchableOpacity>
          </View>

          <View style={[styles.card, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
            {categoryData.length > 0 ? (
              categoryData.map((item, idx) => {
                const barColor = CATEGORY_COLORS[item.category] || colors.primary;
                return (
                  <View
                    key={item.category}
                    style={[styles.catBarRow, idx !== categoryData.length - 1 && { marginBottom: 14 }]}>
                    <View style={styles.catBarLabels}>
                      <Typography variant="bodySmStrong" style={{ color: colors.ink }}>
                        {item.category}
                      </Typography>
                      <Typography variant="caption" style={{ color: colors.mute, fontVariant: ['tabular-nums'] }}>
                        ₹{item.amount.toFixed(0)} · {item.percent}%
                      </Typography>
                    </View>
                    <View style={[styles.catTrack, { backgroundColor: colors.canvasSoft2 }]}>
                      <View style={[styles.catFill, { width: `${item.percent}%`, backgroundColor: barColor }]} />
                    </View>
                  </View>
                );
              })
            ) : (
              <Typography variant="bodySm" style={{ color: colors.mute, textAlign: 'center', paddingVertical: 12 }}>
                {loading ? 'Loading spending breakdown...' : 'No categorized expenses yet.'}
              </Typography>
            )}
          </View>
        </View>

        {/* Intelligence Banner */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => navigation.navigate('Chatbot')}
          style={[styles.card, styles.aiBanner, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
          <View style={[styles.aiIconTile, { backgroundColor: colors.violetSoft }]}>
            <Sparkles size={18} color={colors.violet} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.aiTitleRow}>
              <Typography variant="bodySmStrong" style={{ color: colors.ink }}>
                Tallyo Intelligence
              </Typography>
              <Typography variant="caption" style={{ color: colors.violet, fontWeight: '600' }}>
                Ask AI →
              </Typography>
            </View>
            <Typography variant="caption" style={{ color: colors.body, marginTop: 2 }}>
              {aiInsightText}
            </Typography>
          </View>
        </TouchableOpacity>

        {/* Recent Transactions */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Typography variant="bodyMdStrong" style={{ color: colors.ink }}>
              Recent
            </Typography>
            <TouchableOpacity onPress={() => navigation.navigate('Transactions')}>
              <Typography variant="caption" style={{ color: colors.primaryDeep, fontWeight: '600' }}>
                See all
              </Typography>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}>
            {['All', 'Food', 'Transport', 'Shopping', 'Bills', 'Health', 'General', 'Salary'].map(cat => {
              const active = homeCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setHomeCategory(cat)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.canvas,
                      borderColor: active ? colors.primary : colors.hairline,
                    },
                  ]}>
                  <Typography
                    variant="caption"
                    style={{ color: active ? '#FFFFFF' : colors.body, fontWeight: '600' }}>
                    {cat}
                  </Typography>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={[styles.card, { backgroundColor: colors.canvas, borderColor: colors.hairline, paddingVertical: 4 }]}>
            {filteredRecentExpenses.length > 0 ? (
              filteredRecentExpenses.slice(0, 8).map((expense, index) => {
                const isIncome = expense.amount > 0;
                const absAmount = Math.abs(expense.amount);
                const amountColor = isIncome ? colors.success : colors.error;
                const prefix = isIncome ? '+' : '-';
                const relativeTime = getRelativeTime(expense.created_at);
                const isLast = index === Math.min(filteredRecentExpenses.length, 8) - 1;

                return (
                  <TouchableOpacity
                    key={expense.id}
                    style={[
                      styles.txRow,
                      !isLast && { borderBottomWidth: 1, borderBottomColor: colors.canvasSoft2 },
                    ]}
                    onPress={() => navigation.navigate('TransactionDetail', { transaction: expense })}>
                    <View style={styles.txLeft}>
                      <View style={[styles.txIconTile, { backgroundColor: colors.canvasSoft2 }]}>
                        {renderCategoryIcon(expense.category, colors.ink)}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Typography variant="bodySmStrong" style={{ color: colors.ink }} numberOfLines={1}>
                          {expense.merchant}
                        </Typography>
                        <View style={styles.txMetaRow}>
                          <Typography variant="caption" style={{ color: colors.mute }}>
                            {expense.category} · {relativeTime}
                          </Typography>
                        </View>
                      </View>
                    </View>
                    <Typography
                      variant="bodySmStrong"
                      style={{ color: amountColor, fontVariant: ['tabular-nums'] }}>
                      {prefix}₹{absAmount.toFixed(2)}
                    </Typography>
                  </TouchableOpacity>
                );
              })
            ) : (
              <Typography variant="bodySm" style={{ color: colors.mute, textAlign: 'center', padding: 20 }}>
                {loading ? 'Loading transactions...' : 'No transactions found.'}
              </Typography>
            )}
          </View>
        </View>
      </ScrollView>

      <Dialog
        visible={isLogoutDialogVisible}
        title="Log Out"
        message="Are you sure you want to log out of your account?"
        confirmLabel="Log Out"
        onConfirm={() => {
          setIsLogoutDialogVisible(false);
          logout();
        }}
        onCancel={() => setIsLogoutDialogVisible(false)}
        isDestructive={true}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
    paddingBottom: 16,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F43F5E',
  },
  heroCard: {
    borderRadius: 24,
    padding: 20,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  monthPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  progressSection: {
    marginTop: 16,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  heroStatsRow: {
    flexDirection: 'row',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.16)',
  },
  heroStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  heroStatBorder: {
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,255,255,0.16)',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  smsCard: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  smsLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  smsIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  section: {
    marginTop: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  catBarRow: {},
  catBarLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  catTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  catFill: {
    height: '100%',
    borderRadius: 3,
  },
  aiBanner: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  aiIconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chipsScroll: {
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  txLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 12,
  },
  txIconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  txMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
});

export default Home;
