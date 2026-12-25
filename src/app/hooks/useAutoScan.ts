import { useState, useContext, useCallback } from 'react';
import { PermissionsAndroid, ToastAndroid } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SmsAndroid from 'react-native-get-sms-android';
import { AuthContext } from '../context/AuthContext';
import { ExpenseContext } from '../context/ExpenseContext';
import { apiClient, EXPENSE_API_BASE_URL, DS_API_BASE_URL } from '../api/apiClient';

const MERCHANT_CATEGORIES: Record<string, string> = {
  swiggy: 'Food',
  zomato: 'Food',
  starbucks: 'Food',
  mcdonald: 'Food',
  restaurant: 'Food',
  eats: 'Food',
  food: 'Food',
  uber: 'Transport',
  ola: 'Transport',
  rapido: 'Transport',
  metro: 'Transport',
  railway: 'Transport',
  cab: 'Transport',
  taxi: 'Transport',
  amazon: 'Shopping',
  flipkart: 'Shopping',
  myntra: 'Shopping',
  retail: 'Shopping',
  grocery: 'Shopping',
  supermarket: 'Shopping',
  store: 'Shopping',
  netflix: 'Entertainment',
  spotify: 'Entertainment',
  hotstar: 'Entertainment',
  prime: 'Entertainment',
  electricity: 'Bills',
  bill: 'Bills',
  insurance: 'Bills',
  recharge: 'Bills',
  telecom: 'Bills',
  hospital: 'Health',
  pharmacy: 'Health',
  clinic: 'Health',
  medical: 'Health',
  salary: 'Salary',
  employer: 'Salary',
};

const autoCategorize = (text: string): string => {
  const lower = text.toLowerCase();
  for (const [key, category] of Object.entries(MERCHANT_CATEGORIES)) {
    if (lower.includes(key)) return category;
  }
  return 'General';
};

/** Generate unique IDs even in rapid loops */
let _idCounter = 0;
const generateUniqueId = () => `${Date.now()}_${++_idCounter}`;

/**
 * Strong transaction signals — at least ONE must be present for a real bank SMS.
 * These indicate an actual debit/credit occurred, not just a price mention.
 */
const TRANSACTION_SIGNALS = [
  'debited', 'credited', 'spent', 'debit', 'credit',
  'a/c', 'acct', 'account no', 'account number',
  'xxxx', 'xx',         // masked account number patterns
  'avl bal', 'available balance', 'bal:',
  'ref no', 'ref:', 'utr', 'transaction id', 'txn id',
  'upi ref', 'upi id',
  'neft', 'rtgs', 'imps',
  'transferred to', 'received from',
  'payment successful', 'payment done', 'payment of',
  'recharge successful', 'recharge done',  // completed recharge, not an offer
];

/**
 * Promotional/plan signals — if these are present AND no transaction signal exists,
 * the SMS is an advertisement/offer, not a real transaction.
 */
const PROMO_SIGNALS = [
  'recharge with',       // "Recharge with Rs.299" (offer, not a done txn)
  'recharge now',
  'get unlimited',
  'get free',
  'to get',              // "pay Rs.X to get Y"
  'you get',
  'enjoy',
  'validity',
  'gb/day', 'mb/day', 'gb per day',
  'days plan', 'day plan', 'days validity', 'day validity',
  'best plan', 'new plan', 'our plan', 'plan at',
  'offer price', 'special offer', 'limited offer',
  'click here', 'click now',
  'visit us', 'call us', 'call now',
  'download', 'install',
  'subscribe now', 'avail now', 'book now',
  'hurry', 'expires soon', 'valid till',
  'cashback offer',      // cashback offers (not actual cashback credited)
  'win up to', 'win rs',
  'discount of rs', 'discount of inr',
  'upgrade to',
  'due on',              // "Rs.499 due on MM/DD" — renewal reminder, not a txn
  'renewal on',
  'auto-renewal',
  'your bill of',        // bill statement, not a debit
  'minimum due',
];

/**
 * Returns true if the SMS looks like a promotional/plan/offer message
 * (i.e. mentions a price but is NOT an actual bank debit/credit event).
 */
const isPromotionalSms = (body: string): boolean => {
  const lower = body.toLowerCase();

  // If there's a strong transaction signal, it's definitely a real transaction
  const hasTransactionSignal = TRANSACTION_SIGNALS.some(s => lower.includes(s));
  if (hasTransactionSignal) return false;

  // No transaction signal — check if it's a promotional message
  const hasPromoSignal = PROMO_SIGNALS.some(s => lower.includes(s));
  return hasPromoSignal;
};

/**
 * Local regex-based SMS parser — runs entirely on-device, no network needed.
 * Returns null if no amount can be found, or if the SMS is promotional.
 */
const parseSmsFallback = (body: string): { amount: number; merchant: string; category: string } | null => {
  // Reject promotional SMS before attempting to extract
  if (isPromotionalSms(body)) {
    console.log('[AutoScan] Skipped promo SMS:', body.substring(0, 60));
    return null;
  }

  const text = body;

  // --- Extract amount ---
  // Covers: Rs.500, Rs 500, INR 500, ₹500, INR500.50, Rs.1,500.00
  const amountRegex = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
  const amountMatch = text.match(amountRegex);
  if (!amountMatch) return null;

  const rawAmount = amountMatch[1].replace(/,/g, '');
  const amount = parseFloat(rawAmount);
  if (!amount || isNaN(amount)) return null;

  // Determine sign: debit = negative, credit = positive
  const lower = text.toLowerCase();
  const isCredit =
    lower.includes('credited') ||
    lower.includes('received') ||
    (lower.includes('credit') && !lower.includes('debit'));
  const isDebit =
    lower.includes('debited') ||
    lower.includes('spent') ||
    lower.includes('paid') ||
    lower.includes('purchase') ||
    lower.includes('withdrawn') ||
    lower.includes('withdrawal') ||
    lower.includes('debit');

  // Default to debit (expense) if ambiguous
  const finalAmount = isCredit && !isDebit ? amount : -amount;

  // --- Extract merchant ---
  // Try patterns like: "at MERCHANT", "to MERCHANT", "for MERCHANT", "At MERCHANT"
  const merchantRegex = /(?:\bat\b|\bto\b|\bfor\b)\s+([A-Za-z0-9 .&'-]{2,30}?)(?:\s+(?:on|via|using|ref|upi|vpa|\d|txn|a\/c|acct)|[,.\n]|$)/i;
  const merchantMatch = text.match(merchantRegex);
  let merchant = merchantMatch ? merchantMatch[1].trim() : '';

  // Fallback: try to get UPI VPA (e.g. swiggy@icici)
  if (!merchant) {
    const upiRegex = /([a-z0-9._-]+@[a-z]+)/i;
    const upiMatch = text.match(upiRegex);
    if (upiMatch) merchant = upiMatch[1];
  }

  if (!merchant || merchant.length < 2) merchant = 'Bank Transaction';

  const category = autoCategorize(merchant + ' ' + text);

  return { amount: finalAmount, merchant, category };
};

export const useAutoScan = () => {
  const { userId } = useContext(AuthContext);
  const { addExpenseLocally, refreshExpenses } = useContext(ExpenseContext);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState('');

  /**
   * Saves an expense locally and to backend.
   */
  const saveExpense = useCallback(async (
    amount: number,
    merchant: string,
    category: string,
    currency: string,
    dateISO: string
  ): Promise<void> => {
    const uniqueId = generateUniqueId();
    const expenseData = {
      amount,
      merchant,
      category,
      currency,
      created_at: dateISO,
      user_id: userId,
      external_id: uniqueId,
    };

    try {
      await apiClient('/expense/v1/', {
        method: 'POST',
        baseUrl: EXPENSE_API_BASE_URL,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(expenseData),
      });
    } catch (postErr) {
      console.error('[AutoScan] Failed to post expense to backend', postErr);
    }

    addExpenseLocally({
      id: uniqueId,
      amount,
      merchant,
      category,
      currency,
      created_at: dateISO,
    });
  }, [userId, addExpenseLocally]);

  /**
   * Try AI first, fall back to local regex parser if server fails.
   * Returns true if the SMS was successfully parsed as a transaction.
   */
  const sendToAI = useCallback(async (messageText: string, dateMs?: number): Promise<boolean> => {
    const dateISO = dateMs ? new Date(dateMs).toISOString() : new Date().toISOString();

    // --- Early exit: skip promotional / plan / offer SMS entirely ---
    if (isPromotionalSms(messageText)) {
      console.log('[AutoScan] Skipped promo SMS (sendToAI):', messageText.substring(0, 60));
      return false;
    }

    // --- Step 1: Try the AI service ---
    try {
      const response = await apiClient('/v1/ds/message', {
        method: 'POST',
        baseUrl: DS_API_BASE_URL,
        body: JSON.stringify({ message: messageText, user_id: userId, created_at: dateISO }),
      });

      if (response.ok) {
        const data = await response.json();

        if (data && data.amount !== undefined && data.amount !== null) {
          const strAmount = String(data.amount || '0');
          const isNegative = strAmount.includes('-');
          const match = strAmount.match(/\d+(\.\d+)?/);
          let parsedAmount = match ? parseFloat(match[0]) : 0;
          if (isNegative) parsedAmount = -parsedAmount;

          if (parsedAmount !== 0) {
            const merchant = data.merchant || 'AI Scanned';
            const category = data.category || autoCategorize(merchant);
            console.log(`[AutoScan] AI parsed: ₹${parsedAmount} at ${merchant}`);
            // dsService already publishes to Kafka -> ExpenseServices, so only update local state here
            addExpenseLocally({
              id: data.external_id || generateUniqueId(),
              amount: parsedAmount,
              merchant,
              category,
              currency: data.currency || 'INR',
              created_at: dateISO,
            });
            return true;
          }
        }
        // AI returned 200 but no amount — fall through to local parser
        console.log('[AutoScan] AI returned no amount, trying local parser...');
      } else {
        let errBody = '';
        try { errBody = await response.text(); } catch (_) {}
        console.warn(`[AutoScan] AI API ${response.status}: ${errBody.substring(0, 100)} — trying local parser`);
      }
    } catch (netErr) {
      console.warn('[AutoScan] AI unreachable, using local parser:', netErr);
    }

    // --- Step 2: Local regex fallback ---
    const parsed = parseSmsFallback(messageText);
    if (parsed) {
      console.log(`[AutoScan] Local parsed: ₹${parsed.amount} at ${parsed.merchant}`);
      await saveExpense(parsed.amount, parsed.merchant, parsed.category, 'INR', dateISO);
      return true;
    }

    return false;
  }, [userId, saveExpense]);

  const requestSmsPermission = async () => {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.READ_SMS,
        {
          title: 'SMS Permission',
          message: 'App needs SMS access to scan bank transaction alerts.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (err) {
      console.warn(err);
      return false;
    }
  };

  /**
   * @param daysToLookBack  Days of history. Use 9999 for "All time".
   * @param bulk            True = skip lastScanTime guard, allow re-scanning old messages.
   * @param silent          Suppress toasts (for background auto-sync).
   */
  const scanSms = useCallback(async (
    daysToLookBack: number = 1,
    bulk: boolean = false,
    silent: boolean = false
  ): Promise<number> => {
    if (!userId) {
      if (!silent) ToastAndroid.show('User not loaded yet, please wait.', ToastAndroid.SHORT);
      return 0;
    }

    const hasPermission = await requestSmsPermission();
    if (!hasPermission) {
      if (!silent) ToastAndroid.show('SMS permission denied.', ToastAndroid.LONG);
      return 0;
    }

    setIsScanning(true);
    setScanProgress('Reading SMS inbox...');
    let processedCount = 0;

    // For "All" scans: clear processed IDs so the user truly gets a full fresh scan
    const isAllTimeScan = daysToLookBack >= 9999;
    if (isAllTimeScan) {
      await AsyncStorage.removeItem(`@processed_sms_${userId}`);
      await AsyncStorage.removeItem(`@last_sms_time_${userId}`);
      console.log('[AutoScan] All-time scan: cleared processed IDs and lastScanTime');
    }

    return new Promise<number>((resolve) => {
      const maxCount = isAllTimeScan ? 5000 : bulk ? 2000 : 300;

      SmsAndroid.list(
        JSON.stringify({ box: 'inbox', maxCount }),
        (fail: any) => {
          console.log('[AutoScan] Failed to list SMS: ' + fail);
          setIsScanning(false);
          setScanProgress('');
          resolve(0);
        },
        async (_count: number, smsList: string) => {
          const messages: any[] = JSON.parse(smsList);

          // Load processed IDs (after potential clear above)
          const processedIdsRaw = await AsyncStorage.getItem(`@processed_sms_${userId}`);
          const processedIds: string[] = processedIdsRaw ? JSON.parse(processedIdsRaw) : [];
          const processedSet = new Set(processedIds);

          console.log(`[AutoScan] Fetched ${messages.length} messages from inbox`);

          // --- Time cutoff ---
          const lastScanTimeRaw = await AsyncStorage.getItem(`@last_sms_time_${userId}`);
          const lastScanTime = lastScanTimeRaw ? parseInt(lastScanTimeRaw) : 0;
          const ageBasedCutoff = Date.now() - (daysToLookBack * 24 * 60 * 60 * 1000);
          const cutoffTime = bulk
            ? ageBasedCutoff               // bulk: full date range, no lastScanTime cap
            : Math.max(ageBasedCutoff, lastScanTime); // daily: deduplicate

          // --- Client-side bank SMS filter (mirrors Python isBankSms) ---
          const bankKeywords = [
            'spent', 'bank', 'card', 'received', 'sent', 'credited', 'debited',
            'paid', 'payment', 'upi', 'paytm', 'phonepe', 'gpay', 'googlepay',
            'neft', 'rtgs', 'imps', 'transfer',
            'rs.', 'rs ', 'inr', '₹',
            'a/c', 'acct', 'account', 'txn', 'transaction',
            'purchase', 'withdrawn', 'withdrawal', 'debit', 'credit',
            'cashback', 'refund',
          ];

          const bankRelated = messages.filter((m: any) => {
            const body = (m.body || '').toLowerCase();
            return bankKeywords.some(kw => body.includes(kw));
          });

          console.log(`[AutoScan] Bank-related: ${bankRelated.length}, cutoff: ${new Date(cutoffTime).toISOString()}`);

          // Log newest 3 for debugging
          [...bankRelated]
            .sort((a, b) => b.date - a.date)
            .slice(0, 3)
            .forEach((m: any) => {
              const ageDays = ((Date.now() - m.date) / 86400000).toFixed(1);
              console.log(`[AutoScan] ${ageDays}d old | ${(m.body || '').substring(0, 60)}`);
            });

          // --- Apply time + deduplication filter ---
          const bankMessages = bankRelated.filter((m: any) => {
            if (processedSet.has(m._id?.toString())) return false;
            return m.date > cutoffTime;
          });

          console.log(`[AutoScan] To process: ${bankMessages.length}`);

          if (bankMessages.length === 0) {
            if (!silent) {
              const newest = [...bankRelated].sort((a, b) => b.date - a.date)[0];
              if (newest) {
                const ageDays = ((Date.now() - newest.date) / 86400000).toFixed(1);
                ToastAndroid.show(
                  `No new bank SMS in selected range. Newest is ${ageDays} day(s) old. Try "All" to scan everything.`,
                  ToastAndroid.LONG
                );
              } else {
                ToastAndroid.show('No bank-related SMS found in your inbox.', ToastAndroid.LONG);
              }
            }
            setIsScanning(false);
            setScanProgress('');
            resolve(0);
            return;
          }

          // Process oldest-first in concurrent batches of 3 for faster scanning
          const sorted = [...bankMessages].sort((a, b) => a.date - b.date);
          const BATCH_SIZE = 3;

          for (let i = 0; i < sorted.length; i += BATCH_SIZE) {
            const batch = sorted.slice(i, i + BATCH_SIZE);
            setScanProgress(`Processing ${Math.min(i + BATCH_SIZE, sorted.length)} of ${sorted.length}...`);
            const results = await Promise.all(
              batch.map(msg => sendToAI(msg.body, msg.date)),
            );
            results.forEach((success, idx) => {
              if (success) {
                processedCount++;
                processedSet.add(batch[idx]._id?.toString());
              }
            });
          }

          // --- Persist state ---
          if (processedCount > 0) {
            const trimmed = Array.from(processedSet).slice(-2000);
            await AsyncStorage.setItem(`@processed_sms_${userId}`, JSON.stringify(trimmed));

            // Only advance lastScanTime for non-bulk daily scans
            if (!bulk) {
              const newestProcessed = sorted[sorted.length - 1];
              const prevMax = lastScanTime;
              if (newestProcessed.date > prevMax) {
                await AsyncStorage.setItem(`@last_sms_time_${userId}`, newestProcessed.date.toString());
              }
            }

            if (!silent) {
              ToastAndroid.show(`✓ Saved ${processedCount} expense(s) from SMS!`, ToastAndroid.LONG);
            }
          } else if (!silent) {
            ToastAndroid.show(
              `Scanned ${sorted.length} SMS but no amounts found. Make sure SMS has "Rs.", "INR" or "₹" in it.`,
              ToastAndroid.LONG
            );
          }

          setIsScanning(false);
          setScanProgress('');
          resolve(processedCount);
        }
      );
    });
  }, [userId, sendToAI, refreshExpenses]);

  return { scanSms, isScanning, scanProgress };
};
