import React, { useState, useContext } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  ToastAndroid,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthContext } from '../context/AuthContext';
import { ExpenseContext, Expense } from '../context/ExpenseContext';
import { useDialog } from '../context/DialogContext';
import { Typography } from '../components/Typography';
import { apiClient, EXPENSE_API_BASE_URL } from '../api/apiClient';
import { useTheme } from '../context/ThemeContext';
import { X, Store, Calendar, IndianRupee } from 'lucide-react-native';
import dayjs from 'dayjs';

const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Health', 'General', 'Salary'];

const TransactionDetail = ({ route, navigation }: any) => {
  const { transaction } = route.params as { transaction: Expense };
  const { userId } = useContext(AuthContext);
  const { expenses, updateExpenseLocally, removeExpenseLocally } = useContext(ExpenseContext);
  const { showDialog } = useDialog();
  const { colors } = useTheme();

  const currentTransaction = expenses.find(e => e.id === transaction.id) || transaction;

  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [amount, setAmount] = useState(Math.abs(currentTransaction.amount).toString());
  const [type, setType] = useState<'expense' | 'income'>(
    currentTransaction.amount < 0 ? 'expense' : 'income',
  );
  const [merchant, setMerchant] = useState(currentTransaction.merchant);
  const [category, setCategory] = useState(currentTransaction.category);

  const handleSave = async () => {
    if (!amount || !merchant) {
      ToastAndroid.show('Please enter an amount and merchant', ToastAndroid.SHORT);
      return;
    }

    setLoading(true);
    try {
      const parsed = parseFloat(amount) || 0;
      const finalAmount = type === 'expense' ? -Math.abs(parsed) : Math.abs(parsed);

      const payload = {
        amount: String(finalAmount),
        currency: currentTransaction.currency || 'INR',
        category: category || 'General',
        merchant: merchant,
        userId: userId,
      };

      const response = await apiClient(`/expense/v1/${currentTransaction.id}`, {
        method: 'PUT',
        baseUrl: EXPENSE_API_BASE_URL,
        body: JSON.stringify(payload),
      });

      updateExpenseLocally({
        ...currentTransaction,
        amount: finalAmount,
        merchant,
        category: category || 'General',
      });

      ToastAndroid.show(
        response.ok ? 'Expense saved' : 'Updated locally',
        ToastAndroid.SHORT,
      );
      navigation.goBack();
    } catch (error: any) {
      ToastAndroid.show(error.message || 'Network error occurred', ToastAndroid.SHORT);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    showDialog({
      title: 'Delete expense',
      message: 'Are you sure you want to delete this transaction?',
      onConfirm: async () => {
        setDeleting(true);
        try {
          await apiClient(`/expense/v1/${currentTransaction.id}?userId=${userId}`, {
            method: 'DELETE',
            baseUrl: EXPENSE_API_BASE_URL,
          });
        } catch (_) {
          // Fallback to local soft-delete
        } finally {
          removeExpenseLocally(currentTransaction.id);
          setDeleting(false);
          navigation.goBack();
        }
      },
    });
  };

  const numericDisplay = (parseFloat(amount) || 0).toFixed(2);
  const amountPrefix = type === 'expense' ? '-' : '+';
  const amountColor = type === 'expense' ? colors.error : colors.success;
  const formattedDate = currentTransaction.created_at
    ? dayjs(currentTransaction.created_at).format('MMM D, YYYY · h:mm A')
    : 'Today';

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.canvasSoft }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Sticky Header */}
        <View style={[styles.header, { borderBottomColor: colors.hairline }]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[styles.circleBtn, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
            <X size={18} color={colors.ink} />
          </TouchableOpacity>

          <Typography variant="bodyMdStrong" style={{ color: colors.ink }}>
            Edit expense
          </Typography>

          <TouchableOpacity onPress={handleDelete} disabled={deleting}>
            <Typography variant="bodySmStrong" style={{ color: colors.error }}>
              {deleting ? 'Deleting...' : 'Delete'}
            </Typography>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Hero Amount */}
          <View style={styles.heroAmountBox}>
            <Typography variant="caption" style={{ color: colors.mute, letterSpacing: 1.5, fontWeight: '600' }}>
              AMOUNT
            </Typography>
            <Typography
              style={{
                fontSize: 44,
                fontWeight: '700',
                color: amountColor,
                fontVariant: ['tabular-nums'],
                marginTop: 6,
              }}>
              {amountPrefix}₹{numericDisplay}
            </Typography>

            <View style={[styles.typeSwitch, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
              {(['expense', 'income'] as const).map(t => {
                const active = type === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setType(t)}
                    style={[
                      styles.typeBtn,
                      active && { backgroundColor: t === 'expense' ? colors.error : colors.primary },
                    ]}>
                    <Typography
                      variant="caption"
                      style={{ color: active ? '#FFFFFF' : colors.body, fontWeight: '600' }}>
                      {t === 'expense' ? 'Expense' : 'Income'}
                    </Typography>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Grouped Form Card */}
          <View style={[styles.formCard, { backgroundColor: colors.canvas, borderColor: colors.hairline }]}>
            {/* Merchant */}
            <View style={[styles.formRow, { borderBottomColor: colors.canvasSoft2 }]}>
              <Typography variant="caption" style={[styles.rowLabel, { color: colors.mute }]}>
                Merchant
              </Typography>
              <View style={styles.inputRow}>
                <Store size={18} color={colors.mute} />
                <TextInput
                  value={merchant}
                  onChangeText={setMerchant}
                  placeholder="Merchant name"
                  placeholderTextColor={colors.mute}
                  style={[styles.textInput, { color: colors.ink }]}
                />
              </View>
            </View>

            {/* Amount */}
            <View style={[styles.formRow, { borderBottomColor: colors.canvasSoft2 }]}>
              <Typography variant="caption" style={[styles.rowLabel, { color: colors.mute }]}>
                Amount (INR)
              </Typography>
              <View style={styles.inputRow}>
                <IndianRupee size={18} color={colors.mute} />
                <TextInput
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={colors.mute}
                  style={[styles.textInput, { color: colors.ink, fontVariant: ['tabular-nums'] }]}
                />
              </View>
            </View>

            {/* Category Chips */}
            <View style={[styles.formRow, { borderBottomColor: colors.canvasSoft2 }]}>
              <Typography variant="caption" style={[styles.rowLabel, { color: colors.mute }]}>
                Category
              </Typography>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}>
                {CATEGORIES.map(cat => {
                  const active = category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={[
                        styles.catChip,
                        {
                          backgroundColor: active ? colors.primary : colors.canvasSoft,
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
            </View>

            {/* Date */}
            <View style={styles.formRowLast}>
              <Typography variant="caption" style={[styles.rowLabel, { color: colors.mute }]}>
                Date
              </Typography>
              <View style={styles.inputRow}>
                <Calendar size={18} color={colors.mute} />
                <Typography variant="bodySmStrong" style={{ color: colors.ink, marginLeft: 10 }}>
                  {formattedDate}
                </Typography>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Footer */}
        <View style={[styles.footer, { backgroundColor: colors.canvas, borderTopColor: colors.hairline }]}>
          <TouchableOpacity
            onPress={handleSave}
            disabled={loading}
            style={[styles.primaryCta, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Typography variant="bodyMdStrong" style={{ color: '#FFFFFF' }}>
                Save expense
              </Typography>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.secondaryBtn}>
            <Typography variant="bodySmStrong" style={{ color: colors.mute }}>
              Cancel
            </Typography>
          </TouchableOpacity>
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
    justifyContent: 'space-between',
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  heroAmountBox: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  typeSwitch: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    marginTop: 14,
    gap: 4,
  },
  typeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
  },
  formCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  formRow: {
    padding: 16,
    borderBottomWidth: 1,
  },
  formRowLast: {
    padding: 16,
  },
  rowLabel: {
    marginBottom: 8,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    marginLeft: 10,
    paddingVertical: 2,
  },
  chipsRow: {
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
  },
  primaryCta: {
    height: 50,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 4,
  },
});

export default TransactionDetail;
