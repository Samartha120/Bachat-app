import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

import { HeaderBranding } from '@/components/HeaderBranding';
import { useLedger } from '@/context/LedgerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { CONFIG } from '@/constants/Config';
import { getLocalDateYmd, getOffsetLocalDateYmd } from '@/utils/dateTime';

export default function FastDataEntryScreen() {
  const params = useLocalSearchParams<{ preselectedType?: string }>();
  const { addTransaction, customers } = useLedger();
  const { colors, t } = usePreferences();

  const PAYMENT_MODES = [
    { id: 'CASH', label: t('modeCash'), icon: 'cash-outline' },
    { id: 'BANK', label: t('modeBank'), icon: 'business-outline' },
    { id: 'ESEWA', label: t('modeEsewa'), icon: 'phone-portrait-outline' },
    { id: 'KHALTI', label: t('modeKhalti'), icon: 'wallet-outline' },
    { id: 'CHEQUE', label: t('modeCheque'), icon: 'document-text-outline' },
  ];

  const [type, setType] = useState<'INCOME' | 'EXPENSE'>('INCOME');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState(CONFIG.DEFAULT_CATEGORIES.INCOME[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [paymentMode, setPaymentMode] = useState<string>('BANK');
  const [status, setStatus] = useState<'PAID' | 'PENDING'>('PAID');
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | undefined>(undefined);
  const [dueDateDays, setDueDateDays] = useState<number>(7);
  const [notes, setNotes] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (params.preselectedType === 'EXPENSE') {
      setType('EXPENSE');
      setCategory(CONFIG.DEFAULT_CATEGORIES.EXPENSE[0]);
    } else if (params.preselectedType === 'INCOME') {
      setType('INCOME');
      setCategory(CONFIG.DEFAULT_CATEGORIES.INCOME[0]);
    }
  }, [params.preselectedType]);

  const categoryList =
    type === 'INCOME'
      ? CONFIG.DEFAULT_CATEGORIES.INCOME
      : CONFIG.DEFAULT_CATEGORIES.EXPENSE;

  const today = getLocalDateYmd();

  const computeDueDate = () => getOffsetLocalDateYmd(dueDateDays);

  const handleTypeChange = (newType: 'INCOME' | 'EXPENSE') => {
    setType(newType);
    setCategory(
      newType === 'INCOME'
        ? CONFIG.DEFAULT_CATEGORIES.INCOME[0]
        : CONFIG.DEFAULT_CATEGORIES.EXPENSE[0]
    );
  };

  const handleAddQuickAmount = (increment: number) => {
    const current = parseFloat(amountStr.replace(/[^0-9.]/g, '')) || 0;
    const next = current + increment;
    setAmountStr(next.toString());
  };

  const resetForm = () => {
    setAmountStr('');
    setCustomCategory('');
    setNotes('');
    setPaymentRef('');
    setSelectedCustomerId(undefined);
    setStatus('PAID');
  };

  const handleSubmit = async () => {
    const rawAmount = parseFloat(amountStr.replace(/[^0-9.]/g, ''));
    if (isNaN(rawAmount) || rawAmount <= 0) {
      Alert.alert(t('validationError'), t('invalidAmountMsg'));
      return;
    }

    const finalCategory = customCategory.trim() || category;

    if (status === 'PENDING' && !selectedCustomerId) {
      Alert.alert(t('clientRequiredTitle'), t('clientRequiredMsg'));
      return;
    }

    setIsSubmitting(true);

    try {
      const selectedCustomer = customers.find(c => c.id === selectedCustomerId);

      const refNote = [
        paymentRef ? `Ref: ${paymentRef}` : '',
        `Method: ${paymentMode}`,
        notes ? notes.trim() : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const success = await addTransaction({
        amount: rawAmount,
        type,
        category: finalCategory,
        transactionDate: today,
        status,
        dueDate: status === 'PENDING' ? computeDueDate() : undefined,
        customerId: selectedCustomerId,
        customerName: selectedCustomer ? selectedCustomer.name : undefined,
        customerPhone: selectedCustomer ? selectedCustomer.phoneNumber : undefined,
        customerEmail: selectedCustomer ? selectedCustomer.corporateEmail : undefined,
        notes: refNote || undefined,
        paymentReference: paymentRef.trim() || `${paymentMode}-${Date.now().toString().slice(-6)}`,
      });

      if (success) {
        resetForm();
        Alert.alert(
          t('txRecordedTitle'),
          `${CONFIG.CURRENCY_SYMBOL} ${rawAmount.toLocaleString('en-US')}`,
          [
            {
              text: t('viewLedger'),
              onPress: () => router.navigate('/(tabs)'),
            },
            {
              text: t('addAnother'),
              style: 'cancel',
            },
          ]
        );
      }
    } catch (e: any) {
      Alert.alert(t('validationError'), e.message || 'Failed to save transaction.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <HeaderBranding subtitle={t('recordTransaction')} />

          {/* Income vs Expense Selector */}
          <View style={[styles.typeSelectorContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TouchableOpacity
              style={[
                styles.typeBtn,
                type === 'INCOME' && {
                  backgroundColor: colors.elevated,
                  borderWidth: 1,
                  borderColor: 'rgba(34, 197, 94, 0.3)',
                },
              ]}
              onPress={() => handleTypeChange('INCOME')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="arrow-down-circle-outline"
                size={18}
                color={type === 'INCOME' ? colors.success : colors.textMuted}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: type === 'INCOME' ? colors.success : colors.textMuted },
                ]}
              >
                {t('income')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.typeBtn,
                type === 'EXPENSE' && {
                  backgroundColor: colors.elevated,
                  borderWidth: 1,
                  borderColor: 'rgba(239, 68, 68, 0.3)',
                },
              ]}
              onPress={() => handleTypeChange('EXPENSE')}
              activeOpacity={0.8}
            >
              <Ionicons
                name="arrow-up-circle-outline"
                size={18}
                color={type === 'EXPENSE' ? colors.error : colors.textMuted}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.typeBtnText,
                  { color: type === 'EXPENSE' ? colors.error : colors.textMuted },
                ]}
              >
                {t('expense')}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Amount Card */}
          <View style={[styles.amountInputCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('amount')}</Text>
            <View style={styles.amountInputRow}>
              <Text style={[styles.currencyPrefix, { color: colors.textMuted }]}>{CONFIG.CURRENCY_SYMBOL}</Text>
              <TextInput
                style={[styles.amountInput, { color: colors.text }]}
                placeholder="0.00"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                value={amountStr}
                onChangeText={setAmountStr}
              />
            </View>

            <View style={[styles.quickAmountRow, { borderTopColor: colors.border }]}>
              {[1000, 5000, 10000, 50000, 100000].map(val => (
                <TouchableOpacity
                  key={val}
                  style={[styles.quickAmountChip, { backgroundColor: colors.canvas, borderColor: colors.border }]}
                  onPress={() => handleAddQuickAmount(val)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickAmountText, { color: colors.textSecondary }]}>
                    +{val >= 1000 ? `${val / 1000}K` : val}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Client / Party Selection */}
          <View style={styles.formSection}>
            <View style={styles.partyHeaderRow}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('clientParty')}</Text>
              {selectedCustomerId && (
                <TouchableOpacity onPress={() => setSelectedCustomerId(undefined)}>
                  <Text style={[styles.clearPartyText, { color: colors.error }]}>{t('clear')}</Text>
                </TouchableOpacity>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.customerScroll}>
              <TouchableOpacity
                style={[
                  styles.customerChip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  !selectedCustomerId && { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
                ]}
                onPress={() => setSelectedCustomerId(undefined)}
              >
                <Text
                  style={[
                    styles.customerChipText,
                    { color: !selectedCustomerId ? colors.text : colors.textMuted },
                  ]}
                >
                  {t('generalOffice')}
                </Text>
              </TouchableOpacity>

              {customers
                .filter(c => c.active)
                .map(c => {
                  const isSelected = selectedCustomerId === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.customerChip,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        isSelected && { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
                      ]}
                      onPress={() => setSelectedCustomerId(c.id)}
                      activeOpacity={0.75}
                    >
                      <Ionicons
                        name="business-outline"
                        size={14}
                        color={isSelected ? colors.text : colors.textMuted}
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        style={[
                          styles.customerChipText,
                          { color: isSelected ? colors.text : colors.textMuted },
                        ]}
                        numberOfLines={1}
                      >
                        {c.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </View>

          {/* Payment Method */}
          <View style={styles.formSection}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('paymentMethod')}</Text>
            <View style={styles.paymentModesRow}>
              {PAYMENT_MODES.map(mode => {
                const isSelected = paymentMode === mode.id;
                return (
                  <TouchableOpacity
                    key={mode.id}
                    style={[
                      styles.modeChip,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      isSelected && { borderColor: colors.borderStrong, backgroundColor: colors.elevated },
                    ]}
                    onPress={() => setPaymentMode(mode.id)}
                    activeOpacity={0.75}
                  >
                    <Ionicons
                      name={mode.icon as any}
                      size={15}
                      color={isSelected ? colors.text : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.modeChipText,
                        { color: isSelected ? colors.text : colors.textMuted },
                      ]}
                    >
                      {mode.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Payment Status */}
          <View style={styles.formSection}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('paymentStatus')}</Text>
            <View style={styles.statusToggleRow}>
              <TouchableOpacity
                style={[
                  styles.statusToggleBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  status === 'PAID' && { borderColor: 'rgba(34, 197, 94, 0.35)', backgroundColor: colors.elevated },
                ]}
                onPress={() => setStatus('PAID')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color={status === 'PAID' ? colors.success : colors.textMuted}
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={[
                    styles.statusToggleText,
                    { color: status === 'PAID' ? colors.success : colors.textSecondary },
                  ]}
                >
                  {t('paidImmediately')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.statusToggleBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  status === 'PENDING' && { borderColor: 'rgba(245, 158, 11, 0.35)', backgroundColor: colors.elevated },
                ]}
                onPress={() => setStatus('PENDING')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="time-outline"
                  size={18}
                  color={status === 'PENDING' ? colors.warning : colors.textMuted}
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={[
                    styles.statusToggleText,
                    { color: status === 'PENDING' ? colors.warning : colors.textSecondary },
                  ]}
                >
                  {t('creditPending')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {status === 'PENDING' && (
            <View style={[styles.conditionalCard, { backgroundColor: colors.surface }]}>
              <Text style={[styles.conditionalFieldLabel, { color: colors.warning }]}>
                {t('dueDate')}: {computeDueDate()}
              </Text>
              <View style={styles.dueDaysRow}>
                {[3, 7, 15, 30].map(days => (
                  <TouchableOpacity
                    key={days}
                    style={[
                      styles.dueDayChip,
                      { backgroundColor: colors.canvas, borderColor: colors.border },
                      dueDateDays === days && { backgroundColor: colors.elevated, borderColor: colors.warning },
                    ]}
                    onPress={() => setDueDateDays(days)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.dueDayText,
                        { color: dueDateDays === days ? colors.warning : colors.textSecondary },
                      ]}
                    >
                      +{days} {t('daysUnit')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Category Presets */}
          <View style={styles.formSection}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('category')}</Text>
            <View style={styles.chipGrid}>
              {categoryList.map(cat => {
                const isSelected = category === cat && !customCategory.trim();
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryChip,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      isSelected && { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
                    ]}
                    onPress={() => {
                      setCategory(cat);
                      setCustomCategory('');
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        { color: isSelected ? colors.text : colors.textMuted },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Invoice Reference */}
          <View style={styles.formSection}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('invoiceRef')}</Text>
            <TextInput
              style={[styles.textInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
              placeholder={t('invoiceRefPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={paymentRef}
              onChangeText={setPaymentRef}
            />
          </View>

          {/* Notes */}
          <View style={styles.formSection}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('notes')}</Text>
            <TextInput
              style={[styles.notesInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
              placeholder={t('notesPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={2}
            />
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: colors.actionPrimary }, isSubmitting && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={isSubmitting}
            activeOpacity={0.85}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={20}
              color={colors.actionPrimaryText}
              style={{ marginRight: 8 }}
            />
            <Text style={[styles.submitBtnText, { color: colors.actionPrimaryText }]}>
              {isSubmitting
                ? t('savingTransaction')
                : type === 'INCOME'
                ? t('saveIncome')
                : t('saveExpense')}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  scrollContent: { paddingBottom: 44 },
  typeSelectorContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginVertical: 10,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 9,
  },
  typeBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  amountInputCard: {
    borderRadius: 16,
    padding: 18,
    marginHorizontal: 20,
    marginVertical: 8,
    borderWidth: 1,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  currencyPrefix: {
    fontSize: 26,
    fontWeight: '700',
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: '800',
    padding: 0,
    fontVariant: ['tabular-nums'],
  },
  quickAmountRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  quickAmountChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
  },
  quickAmountText: {
    fontSize: 12,
    fontWeight: '600',
  },
  formSection: {
    marginHorizontal: 20,
    marginVertical: 10,
  },
  partyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  clearPartyText: {
    fontSize: 13,
    fontWeight: '600',
  },
  customerScroll: {
    flexDirection: 'row',
  },
  customerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    marginRight: 10,
    maxWidth: 220,
  },
  customerChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  paymentModesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 7,
  },
  modeChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  statusToggleRow: {
    gap: 10,
  },
  statusToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  statusToggleText: {
    fontSize: 14,
    fontWeight: '600',
  },
  conditionalCard: {
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 20,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  conditionalFieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  dueDaysRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dueDayChip: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
  },
  dueDayText: {
    fontSize: 12,
    fontWeight: '600',
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryChip: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  categoryChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  textInput: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    fontSize: 15,
  },
  notesInput: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderWidth: 1,
    fontSize: 15,
    minHeight: 68,
    textAlignVertical: 'top',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    marginHorizontal: 20,
    marginTop: 18,
    paddingVertical: 16,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
