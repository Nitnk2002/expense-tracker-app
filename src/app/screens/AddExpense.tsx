import React, { useState, useContext, useRef, useEffect } from 'react';
import { View, StyleSheet, ScrollView, SafeAreaView, TouchableOpacity, Alert, ActivityIndicator, ToastAndroid, Animated, TextInput } from 'react-native';
import { Card } from '../components/Card';
import { FadeInView } from '../components/FadeInView';
import { Typography } from '../components/Typography';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { spacing, rounded } from '../theme/tokens';
import { useTheme } from '../context/ThemeContext';
import { AuthContext } from '../context/AuthContext';
import { ExpenseContext } from '../context/ExpenseContext';
// Removed useDialog
import { apiClient, EXPENSE_API_BASE_URL } from '../api/apiClient';
import { useAutoScan } from '../hooks/useAutoScan';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';

const DS_API_BASE_URL = 'https://nitnkumar-expense-ai.hf.space/auth';

const AddExpense = ({ navigation }: any) => {
  const { colors, isDarkMode } = useTheme();
  const { userId } = useContext(AuthContext);
  const { addExpenseLocally } = useContext(ExpenseContext);
  const { scanSms, isScanning, scanProgress } = useAutoScan();
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(false);
  const [lookbackDays, setLookbackDays] = useState<number>(1);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [categoriesList, setCategoriesList] = useState(['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Health', 'General', 'Salary']);

  const bgAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(bgAnim, {
      toValue: type === 'expense' ? 0 : 1,
      duration: 400,
      useNativeDriver: false,
    }).start();
  }, [type]);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const categoriesRes = await apiClient(`/expense/v1/categories?userId=${userId}`, {
          baseUrl: EXPENSE_API_BASE_URL,
          method: 'GET'
        });
        if (categoriesRes.ok) {
          const cats = await categoriesRes.json();
          if (cats && cats.length > 0) {
            const allCats = ['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Health', 'General', 'Salary'];
            cats.forEach((c: any) => {
              if (!allCats.includes(c.name)) allCats.push(c.name);
            });
            setCategoriesList(allCats);
          }
        }
      } catch (e) {
        // Silent fail, just use default categories
      }
    };
    if (userId) fetchCategories();
  }, [userId]);

  const handleSave = async () => {
    if (!amount || !merchant) {
      ToastAndroid.show('Please enter amount and merchant', ToastAndroid.SHORT);
      return;
    }

    setLoading(true);
    try {
      const finalAmount = type === 'expense' ? -Math.abs(parseFloat(amount)) : Math.abs(parseFloat(amount));

      const expenseData = {
        user_id: userId,
        amount: finalAmount,
        merchant: merchant,
        currency: 'INR',
        externalId: Date.now().toString(),
        category: type === 'expense' ? (category || 'General') : 'Income',
      };

      const response = await apiClient('/expense/v1/', {
        method: 'POST',
        baseUrl: EXPENSE_API_BASE_URL,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(expenseData)
      });

      if (response.ok) {
        ToastAndroid.show('Transaction saved successfully!', ToastAndroid.SHORT);
        
        addExpenseLocally({
          id: expenseData.externalId,
          amount: expenseData.amount,
          merchant: expenseData.merchant,
          category: expenseData.category,
          currency: expenseData.currency,
          created_at: new Date(date).toISOString()
        });

        setAmount('');
        setMerchant('');
        setCategory('');
        setNotes('');
        setDate(new Date().toISOString().split('T')[0]);
      } else {
        ToastAndroid.show('Failed to save transaction', ToastAndroid.SHORT);
      }
    } catch (error) {
      ToastAndroid.show('Network error occurred', ToastAndroid.SHORT);
    } finally {
      setLoading(false);
    }
  };

  const handleBulkScan = async () => {
    // lookback > 1 day means historical/bulk — skip lastScanTime guard
    const isBulk = lookbackDays > 1;
    await scanSms(lookbackDays, isBulk);
  };

  const handleScanReceipt = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        includeBase64: true,
      });

      if (result.didCancel) return;
      if (result.errorMessage) {
        ToastAndroid.show('Image Picker error: ' + result.errorMessage, ToastAndroid.SHORT);
        return;
      }
      
      const asset = result.assets?.[0];
      if (asset?.base64) {
        setLoading(true);
        try {
          const res = await apiClient('/v1/ds/receipt', {
            method: 'POST',
            baseUrl: DS_API_BASE_URL,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image: asset.base64 })
          });
          
          if (res.ok) {
            const data = await res.json();
            if (data.amount) setAmount(data.amount.toString());
            if (data.merchant) setMerchant(data.merchant);
            setType('expense');
            ToastAndroid.show('Receipt scanned successfully!', ToastAndroid.SHORT);
          } else {
             ToastAndroid.show('Failed to scan receipt', ToastAndroid.SHORT);
          }
        } catch (e) {
           ToastAndroid.show('Error scanning receipt', ToastAndroid.SHORT);
        } finally {
          setLoading(false);
        }
      }
    } catch (e) {
      console.warn(e);
    }
  };

  const dynamicStyles = {
    screen: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    header: {
      borderBottomColor: colors.hairline,
    },
    segmentedControl: {
      backgroundColor: colors.canvasSoft2,
    },
    segmentActiveExpense: {
      backgroundColor: colors.error,
    },
    segmentActiveIncome: {
      backgroundColor: colors.success,
    },
    segmentActiveScan: {
      backgroundColor: colors.primary,
    },
    categoryChip: {
      backgroundColor: colors.canvasSoft2,
    },
    categoryChipActive: {
      backgroundColor: colors.primary,
    },
    categoryChipTextActive: {
      color: colors.onPrimary,
      fontWeight: 'bold',
    },
  };

  const backgroundColor = bgAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [isDarkMode ? '#3b1c1c' : '#ffebee', isDarkMode ? '#1b3320' : '#e8f5e9']
  });

  return (
    <SafeAreaView style={dynamicStyles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <FadeInView delay={0} style={[styles.header, dynamicStyles.header]}>
          <Typography variant="displayMd">Add Transaction</Typography>
        </FadeInView>

        <View style={styles.container}>
          <FadeInView delay={100}>
            <Card variant="soft" style={styles.bulkCard}>
              <Typography variant="bodyMdStrong" style={{ marginBottom: spacing.md }}>Auto-Scan SMS</Typography>
              
              <View style={[styles.segmentedControl, dynamicStyles.segmentedControl]}>
                {[1, 7, 30, 9999].map(days => (
                  <TouchableOpacity 
                    key={days}
                    style={[styles.segment, lookbackDays === days && dynamicStyles.segmentActiveScan]}
                    onPress={() => setLookbackDays(days)}
                    disabled={isScanning}
                  >
                    <Typography variant="bodySmStrong" style={{ color: lookbackDays === days ? colors.onPrimary : colors.ink }}>
                      {days === 1 ? '1 Day' : days === 9999 ? 'All' : `${days} Days`}
                    </Typography>
                  </TouchableOpacity>
                ))}
              </View>

              {isScanning ? (
                <View style={styles.scanningState}>
                  <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: spacing.sm }} />
                  <Typography variant="bodyMd">{scanProgress || 'Scanning...'}</Typography>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
                  <Button 
                    title={`Scan SMS`} 
                    onPress={handleBulkScan} 
                    variant="outline"
                    style={{ flex: 1 }}
                  />
                  <Button 
                    title={`Scan Receipt (AI)`} 
                    onPress={handleScanReceipt} 
                    variant="primary"
                    style={{ flex: 1 }}
                  />
                </View>
              )}
            </Card>
          </FadeInView>
          
          <FadeInView delay={150} style={styles.divider}>
            <Typography variant="captionMono" style={{color: colors.mute}}>OR ADD MANUALLY</Typography>
          </FadeInView>

          {/* Segmented Control */}
          <FadeInView delay={200} style={[styles.segmentedControl, dynamicStyles.segmentedControl]}>
            <TouchableOpacity 
              style={[styles.segment, type === 'expense' && dynamicStyles.segmentActiveExpense]}
              onPress={() => setType('expense')}
            >
              <Typography variant="bodySmStrong" style={{ color: type === 'expense' ? colors.onPrimary : colors.ink }}>
                Expense
              </Typography>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.segment, type === 'income' && dynamicStyles.segmentActiveIncome]}
              onPress={() => setType('income')}
            >
              <Typography variant="bodySmStrong" style={{ color: type === 'income' ? colors.onPrimary : colors.ink }}>
                Income
              </Typography>
            </TouchableOpacity>
          </FadeInView>

          <FadeInView delay={300}>
            <Animated.View style={[styles.formCard, { backgroundColor, borderRadius: rounded.lg }]}>
              
              {/* Massive Amount Input */}
              <View style={styles.massiveInputContainer}>
                <Typography variant="displayLg" style={{ color: type === 'expense' ? colors.error : colors.success, marginRight: spacing.xs }}>₹</Typography>
                <TextInput
                  style={[styles.massiveInput, { color: type === 'expense' ? colors.error : colors.success }]}
                  placeholder="0.00"
                  placeholderTextColor={colors.mute}
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="decimal-pad"
                  autoFocus
                />
              </View>

              <View style={styles.formGroup}>
                <Typography variant="captionMono" style={styles.label}>
                  {type === 'expense' ? 'MERCHANT' : 'SOURCE'}
                </Typography>
                <Input 
                  placeholder={type === 'expense' ? "e.g. Swiggy" : "e.g. Salary"} 
                  value={merchant} 
                  onChangeText={setMerchant} 
                />
              </View>

              {type === 'expense' && (
                <View style={styles.formGroup}>
                  <Typography variant="captionMono" style={styles.label}>CATEGORY</Typography>
                  <Input 
                    placeholder="e.g. Food, Transport" 
                    value={category} 
                    onChangeText={setCategory} 
                  />
                  <View style={styles.categoryChips}>
                    {categoriesList.map(cat => (
                      <TouchableOpacity 
                        key={cat} 
                        style={[
                          styles.categoryChip, 
                          dynamicStyles.categoryChip, 
                          category === cat && dynamicStyles.categoryChipActive
                        ]}
                        onPress={() => setCategory(cat)}
                      >
                        <Typography style={[
                          styles.categoryChipText, 
                          { color: colors.text }, 
                          category === cat && dynamicStyles.categoryChipTextActive as any
                        ]}>
                          {cat}
                        </Typography>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.formGroup}>
                <Typography variant="captionMono" style={styles.label}>DATE (YYYY-MM-DD)</Typography>
                <Input 
                  placeholder="YYYY-MM-DD" 
                  value={date} 
                  onChangeText={setDate} 
                />
              </View>

              <View style={styles.formGroup}>
                <Typography variant="captionMono" style={styles.label}>NOTES</Typography>
                <Input 
                  placeholder="Add details..." 
                  value={notes} 
                  onChangeText={setNotes} 
                  style={{ minHeight: 60, textAlignVertical: 'top' }}
                  multiline={true}
                  numberOfLines={3}
                />
              </View>

              <View style={styles.actions}>
                {loading ? (
                  <ActivityIndicator size="large" color={colors.primary} />
                ) : (
                  <View style={styles.buttonRow}>
                    <Button 
                      title="Cancel" 
                      onPress={() => {
                        setAmount('');
                        setMerchant('');
                        setCategory('');
                        setNotes('');
                        setDate(new Date().toISOString().split('T')[0]);
                      }} 
                      variant="secondary"
                      style={{ flex: 1, marginRight: spacing.sm }}
                    />
                    <Button title="Save" onPress={handleSave} style={{ flex: 1 }} />
                  </View>
                )}
              </View>
            </Animated.View>
          </FadeInView>
        </View>
      </ScrollView>

      {/* AI Chatbot FAB */}
      <FadeInView delay={500} style={[styles.fabContainer, { bottom: spacing.xl, right: spacing.lg }]}>
        <TouchableOpacity 
          style={[styles.fab, { backgroundColor: colors.primary, shadowColor: colors.ink }]}
          onPress={() => (navigation as any).navigate('Chatbot')}
        >
          <Logo showText={false} size={28} color={colors.onPrimary} style={{ marginBottom: 0 }} />
        </TouchableOpacity>
      </FadeInView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: spacing['4xl'],
  },
  header: {
    padding: spacing.lg,
    paddingTop: spacing.xl,
    borderBottomWidth: 1,
  },
  container: {
    padding: spacing.lg,
  },
  bulkCard: {
    padding: spacing.lg,
  },
  scanningState: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  segmentedControl: {
    flexDirection: 'row',
    borderRadius: rounded.md,
    padding: 4,
    marginBottom: spacing.xl,
  },
  segment: {
    flex: 1,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    borderRadius: rounded.sm,
  },
  formCard: {
    padding: spacing.lg,
    overflow: 'hidden',
  },
  massiveInputContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing['2xl'],
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
    marginBottom: spacing.xl,
  },
  massiveInput: {
    fontSize: 56,
    fontWeight: 'bold',
    padding: 0,
    margin: 0,
    minWidth: 150,
    textAlign: 'center',
  },
  formGroup: {
    marginBottom: spacing.md,
  },
  label: {
    marginBottom: spacing.xxs,
    marginLeft: spacing.xxs,
  },
  actions: {
    marginTop: spacing.lg,
  },
  divider: {
    marginVertical: spacing.lg,
    alignItems: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  categoryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: spacing.xs,
  },
  categoryChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: rounded.full,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
  },
  categoryChipText: {
    fontSize: 12,
  },
  fabContainer: {
    position: 'absolute',
    zIndex: 10,
  },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
});

export default AddExpense;
