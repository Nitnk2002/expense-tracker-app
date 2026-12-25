import React, { useEffect, useState, useContext, useMemo } from 'react';
import { View, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity } from 'react-native';
import Svg, { Polyline, Defs, LinearGradient, Stop, Circle, Polygon } from 'react-native-svg';
import { Typography } from '../components/Typography';
import { useTheme } from '../context/ThemeContext';
import { ExpenseContext } from '../context/ExpenseContext';
import { Sparkles, RefreshCw } from 'lucide-react-native';
import dayjs from 'dayjs';

interface DailySpend {
  label: string;
  amount: number;
}

interface CategorySpend {
  category: string;
  amount: number;
  percentage: number;
}

const SLICE_COLORS = ['#059669', '#0F766E', '#F59E0B', '#0EA5E9', '#8B5CF6', '#F43F5E'];

const Reports = ({ navigation }: any) => {
  const { colors } = useTheme();
  const { expenses, refreshExpenses } = useContext(ExpenseContext);
  const [totalSpent, setTotalSpent] = useState(0);
  const [txCount, setTxCount] = useState(0);
  const [dailyTrend, setDailyTrend] = useState<DailySpend[]>([]);
  const [topCategories, setTopCategories] = useState<CategorySpend[]>([]);
  const [period, setPeriod] = useState<'week' | 'month' | 'year'>('month');

  useEffect(() => {
    processExpenses(expenses, period);
  }, [expenses, period]);

  const processExpenses = (data: any[], currentPeriod: 'week' | 'month' | 'year') => {
    let total = 0;
    let count = 0;
    const categoryMap: Record<string, number> = {};
    const dateMap: Record<string, number> = {};

    let daysToLookBack = 30;
    if (currentPeriod === 'week') daysToLookBack = 7;
    if (currentPeriod === 'year') daysToLookBack = 365;

    const cutoffTime = Date.now() - daysToLookBack * 24 * 60 * 60 * 1000;

    if (currentPeriod === 'year') {
      for (let i = 11; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
        dateMap[label] = 0;
      }
    } else {
      for (let i = daysToLookBack - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        dateMap[label] = 0;
      }
    }

    data.forEach(exp => {
      const match = exp.amount ? String(exp.amount).match(/-?\d+(\.\d+)?/) : null;
      const amount = match ? parseFloat(match[0]) : 0;

      if (amount < 0) {
        const absAmount = Math.abs(amount);
        if (exp.created_at) {
          const d = new Date(exp.created_at);
          if (d.getTime() >= cutoffTime) {
            total += absAmount;
            count++;
            const cat = exp.category || 'General';
            categoryMap[cat] = (categoryMap[cat] || 0) + absAmount;

            const label =
              currentPeriod === 'year'
                ? d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
                : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

            if (dateMap[label] !== undefined) {
              dateMap[label] += absAmount;
            }
          }
        }
      }
    });

    setTotalSpent(total);
    setTxCount(count);

    setDailyTrend(Object.keys(dateMap).map(label => ({ label, amount: dateMap[label] })));

    setTopCategories(
      Object.keys(categoryMap)
        .map(cat => ({
          category: cat,
          amount: categoryMap[cat],
          percentage: total > 0 ? (categoryMap[cat] / total) * 100 : 0,
        }))
        .sort((a, b) => b.amount - a.amount),
    );
  };

  const topMerchants = useMemo(() => {
    const days = period === 'week' ? 7 : period === 'year' ? 365 : 30;
    const cutoff = Date.now() - days * 86400000;
    const map: Record<string, { count: number; total: number }> = {};

    expenses.forEach(exp => {
      if (exp.amount < 0 && exp.created_at && new Date(exp.created_at).getTime() >= cutoff) {
        const name = exp.merchant || 'Unknown';
        if (!map[name]) map[name] = { count: 0, total: 0 };
        map[name].count += 1;
        map[name].total += Math.abs(exp.amount);
      }
    });

    return Object.entries(map)
      .map(([merchant, stats]) => ({ merchant, ...stats }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 4);
  }, [expenses, period]);

  const maxDailyAmount = Math.max(...dailyTrend.map(d => d.amount), 1);
  const CHART_WIDTH = 300;
  const CHART_HEIGHT = 140;

  const pointsArray = dailyTrend.map((d, index) => {
    const x = (index / Math.max(dailyTrend.length - 1, 1)) * CHART_WIDTH;
    const y = CHART_HEIGHT - (d.amount / maxDailyAmount) * (CHART_HEIGHT - 16) - 8;
    return `${x},${y}`;
  });
  const polylinePoints = pointsArray.join(' ');
  const areaPoints =
    pointsArray.length > 0 ? `0,${CHART_HEIGHT} ${polylinePoints} ${CHART_WIDTH},${CHART_HEIGHT}` : '';

  const daysDivisor = period === 'week' ? 7 : period === 'year' ? 365 : 30;
  const avgPerDay = totalSpent / daysDivisor;
  const periodLabel = period === 'week' ? 'this week' : period === 'year' ? 'this year' : dayjs().format('MMMM');

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvasSoft }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Typography variant="caption" style={{ color: colors.mute }}>
              {dayjs().format('MMMM YYYY')}
            </Typography>
            <Typography variant="displayMd" style={{ color: colors.ink, fontWeight: '700' }}>
              Insights
            </Typography>
          </View>
          <TouchableOpacity
            onPress={() => refreshExpenses()}
            style={[styles.circleBtn, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
            <RefreshCw size={18} color={colors.ink} />
          </TouchableOpacity>
        </View>

        {/* Segmented Period Switcher */}
        <View style={[styles.segmentedWrap, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
          {(['week', 'month', 'year'] as const).map(p => {
            const active = period === p;
            return (
              <TouchableOpacity
                key={p}
                onPress={() => setPeriod(p)}
                style={[styles.segmentBtn, active && { backgroundColor: colors.primary }]}>
                <Typography
                  variant="bodySmStrong"
                  style={{ color: active ? '#FFFFFF' : colors.body }}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Typography>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Summary Gradient Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.primary }]}>
          <Typography variant="bodySm" style={{ color: '#D1FAE5' }}>
            Spent in {periodLabel}
          </Typography>
          <Typography
            style={{
              fontSize: 32,
              fontWeight: '700',
              color: '#FFFFFF',
              fontVariant: ['tabular-nums'],
              marginTop: 4,
            }}>
            ₹{totalSpent.toFixed(2)}
          </Typography>
          <Typography variant="caption" style={{ color: '#D1FAE5', marginTop: 6 }}>
            Avg. ₹{avgPerDay.toFixed(0)} per day · {txCount} transactions
          </Typography>
        </View>

        {/* Spending Trend Chart */}
        <View style={[styles.card, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
          <View style={styles.cardHeader}>
            <Typography variant="bodyMdStrong" style={{ color: colors.ink }}>
              Spending trend
            </Typography>
            <Typography variant="caption" style={{ color: colors.mute }}>
              INR
            </Typography>
          </View>

          {dailyTrend.length > 0 ? (
            <View style={{ alignItems: 'center', marginTop: 8 }}>
              <Svg width="100%" height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
                <Defs>
                  <LinearGradient id="tallyoGrad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#10B981" stopOpacity="0.25" />
                    <Stop offset="1" stopColor="#10B981" stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                {areaPoints ? <Polygon points={areaPoints} fill="url(#tallyoGrad)" /> : null}
                {polylinePoints ? (
                  <Polyline
                    points={polylinePoints}
                    fill="none"
                    stroke={colors.primary}
                    strokeWidth="2.5"
                  />
                ) : null}
                {dailyTrend.map((d, idx) => {
                  if (d.amount <= 0) return null;
                  const x = (idx / Math.max(dailyTrend.length - 1, 1)) * CHART_WIDTH;
                  const y = CHART_HEIGHT - (d.amount / maxDailyAmount) * (CHART_HEIGHT - 16) - 8;
                  return <Circle key={idx} cx={x} cy={y} r="3.5" fill={colors.primary} />;
                })}
              </Svg>
            </View>
          ) : (
            <Typography variant="bodySm" style={{ color: colors.mute, textAlign: 'center', padding: 24 }}>
              No spending data for this period.
            </Typography>
          )}
        </View>

        {/* By Category Card */}
        <View style={[styles.card, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
          <Typography variant="bodyMdStrong" style={{ color: colors.ink, marginBottom: 14 }}>
            By category
          </Typography>
          {topCategories.length > 0 ? (
            topCategories.map((cat, idx) => {
              const barColor = SLICE_COLORS[idx % SLICE_COLORS.length];
              return (
                <View key={cat.category} style={{ marginBottom: idx === topCategories.length - 1 ? 0 : 14 }}>
                  <View style={styles.catLabels}>
                    <View style={styles.dotRow}>
                      <View style={[styles.dot, { backgroundColor: barColor }]} />
                      <Typography variant="bodySmStrong" style={{ color: colors.ink }}>
                        {cat.category}
                      </Typography>
                    </View>
                    <Typography variant="caption" style={{ color: colors.mute, fontVariant: ['tabular-nums'] }}>
                      ₹{cat.amount.toFixed(0)} · {Math.round(cat.percentage)}%
                    </Typography>
                  </View>
                  <View style={[styles.track, { backgroundColor: colors.canvasSoft2 }]}>
                    <View style={[styles.fill, { width: `${cat.percentage}%`, backgroundColor: barColor }]} />
                  </View>
                </View>
              );
            })
          ) : (
            <Typography variant="bodySm" style={{ color: colors.mute }}>
              No category breakdown available.
            </Typography>
          )}
        </View>

        {/* Top Merchants Card */}
        <View style={[styles.card, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
          <View style={styles.cardHeader}>
            <Typography variant="bodyMdStrong" style={{ color: colors.ink }}>
              Top merchants
            </Typography>
            <TouchableOpacity onPress={() => navigation.navigate('Transactions')}>
              <Typography variant="caption" style={{ color: colors.primaryDeep, fontWeight: '600' }}>
                See all
              </Typography>
            </TouchableOpacity>
          </View>

          {topMerchants.length > 0 ? (
            topMerchants.map((item, idx) => (
              <View
                key={item.merchant}
                style={[
                  styles.merchantRow,
                  idx !== topMerchants.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: colors.canvasSoft2,
                  },
                ]}>
                <View>
                  <Typography variant="bodySmStrong" style={{ color: colors.ink }}>
                    {item.merchant}
                  </Typography>
                  <Typography variant="caption" style={{ color: colors.mute }}>
                    {item.count} {item.count === 1 ? 'transaction' : 'transactions'}
                  </Typography>
                </View>
                <Typography variant="bodySmStrong" style={{ color: colors.ink, fontVariant: ['tabular-nums'] }}>
                  ₹{item.total.toFixed(0)}
                </Typography>
              </View>
            ))
          ) : (
            <Typography variant="bodySm" style={{ color: colors.mute }}>
              No merchants recorded in this period.
            </Typography>
          )}
        </View>

        {/* Smart Tip Banner */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => navigation.navigate('Chatbot')}
          style={[styles.tipBanner, { backgroundColor: colors.amberSoft, borderColor: '#FEF3C7' }]}>
          <View style={[styles.tipIcon, { backgroundColor: '#FFFFFF' }]}>
            <Sparkles size={18} color={colors.amber} />
          </View>
          <View style={{ flex: 1 }}>
            <Typography variant="bodySmStrong" style={{ color: '#78350F' }}>
              Ask Tallyo Intelligence
            </Typography>
            <Typography variant="caption" style={{ color: '#92400E', marginTop: 2 }}>
              Tap here to chat with AI about your {periodLabel} spending patterns.
            </Typography>
          </View>
        </TouchableOpacity>
      </ScrollView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 16,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentedWrap: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  summaryCard: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 5,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  catLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  dotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  merchantRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  tipBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  tipIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default Reports;
