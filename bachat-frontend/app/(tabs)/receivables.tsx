import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  Alert,
  Share,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';

import { HeaderBranding } from '@/components/HeaderBranding';
import { StatusBadge } from '@/components/StatusBadge';
import { useLedger } from '@/context/LedgerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { CONFIG } from '@/constants/Config';
import { TransactionModel } from '@/services/mockData';

export default function ReceivablesScreen() {
  const {
    agingReceivables,
    overdueReceivables,
    overdueTransactions,
    pendingTransactions,
    markAsPaid,
    refreshData,
    isRefreshing,
  } = useLedger();

  const { colors, t } = usePreferences();

  const [activeFilter, setActiveFilter] = useState<'ALL' | 'OVERDUE' | 'PENDING'>('ALL');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const outstandingList =
    activeFilter === 'OVERDUE'
      ? overdueTransactions
      : activeFilter === 'PENDING'
      ? pendingTransactions
      : [...overdueTransactions, ...pendingTransactions];

  const generateReminderText = (item: TransactionModel) => {
    const customer = item.customerName || 'Valued Client';
    const invoiceRef = item.paymentReference || `INV-${item.id}`;
    const daysNotice =
      item.status === 'OVERDUE'
        ? `(Overdue by ${item.daysOverdue || 0} days)`
        : `(Due on ${item.dueDate || 'scheduled date'})`;

    return (
      `Dear ${customer},\n\n` +
      `This is a payment reminder from Shrestha Services regarding invoice #${invoiceRef}.\n\n` +
      `Category: ${item.category}\n` +
      `Amount Due: ${item.formattedAmount}\n` +
      `Status: ${item.status} ${daysNotice}\n\n` +
      `Corporate Bank & Payment Details:\n` +
      `• Bank: ${CONFIG.PAYMENT_INFO.BANK_NAME}\n` +
      `• Account Name: ${CONFIG.PAYMENT_INFO.ACCOUNT_NAME}\n` +
      `• Account No: ${CONFIG.PAYMENT_INFO.ACCOUNT_NUMBER}\n` +
      `• eSewa / Khalti: ${CONFIG.PAYMENT_INFO.ESEWA_ID}\n\n` +
      `Please share your payment confirmation with ${CONFIG.PAYMENT_INFO.OFFICE_EMAIL} or call ${CONFIG.PAYMENT_INFO.OFFICE_CONTACT}.\n\n` +
      `Thank you,\nShrestha Services Accounts Desk`
    );
  };

  const handleCopyReminder = async (item: TransactionModel) => {
    const text = generateReminderText(item);
    await Clipboard.setStringAsync(text);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 3000);
  };

  const handleShareReminder = async (item: TransactionModel) => {
    const text = generateReminderText(item);
    try {
      await Share.share({
        title: `Payment Reminder — ${item.customerName || item.category}`,
        message: text,
      });
    } catch (e) {
      console.warn('Share dismissed or failed:', e);
    }
  };

  const handleSettle = (item: TransactionModel) => {
    Alert.alert(
      t('confirmSettlement'),
      `${item.customerName || item.category} (${item.formattedAmount})`,
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('confirmPayment'),
          onPress: () => markAsPaid(item.id),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refreshData}
            tintColor={colors.text}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <HeaderBranding subtitle={t('accountsReceivable')} />

        {/* Summary Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.summaryHeader}>
            <View style={[styles.summaryIconBox, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}>
              <Ionicons
                name={overdueTransactions.length > 0 ? 'alert-circle-outline' : 'receipt-outline'}
                size={20}
                color={overdueTransactions.length > 0 ? colors.error : colors.text}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.summaryTitle, { color: colors.text }]}>{t('outstandingReceivables')}</Text>
              <Text style={[styles.summarySubtitle, { color: colors.textMuted }]}>
                {overdueTransactions.length > 0
                  ? `${overdueTransactions.length} ${t('overdueFollowUp')}`
                  : t('withinDueDates')}
              </Text>
            </View>
          </View>

          <View style={[styles.statsRow, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
            <View style={styles.statBox}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('overdue')}</Text>
              <Text style={[styles.statValueOverdue, { color: colors.error }]} numberOfLines={1} adjustsFontSizeToFit>
                NPR {overdueReceivables.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            <View style={styles.statBox}>
              <Text style={[styles.statLabel, { color: colors.textMuted }]}>{t('totalPending')}</Text>
              <Text style={[styles.statValueTotal, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                NPR {agingReceivables.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </Text>
            </View>
          </View>
        </View>

        {/* Filter Segment */}
        <View style={[styles.filterSegment, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Pressable
            style={[
              styles.segmentBtn,
              activeFilter === 'ALL' && {
                backgroundColor: colors.elevated,
                borderWidth: 1,
                borderColor: colors.borderStrong,
              },
            ]}
            onPress={() => setActiveFilter('ALL')}
          >
            <Text style={[styles.segmentText, { color: activeFilter === 'ALL' ? colors.text : colors.textMuted }]}>
              {t('filterAll')} ({overdueTransactions.length + pendingTransactions.length})
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.segmentBtn,
              activeFilter === 'OVERDUE' && {
                backgroundColor: colors.elevated,
                borderWidth: 1,
                borderColor: colors.borderStrong,
              },
            ]}
            onPress={() => setActiveFilter('OVERDUE')}
          >
            <Text style={[styles.segmentText, { color: activeFilter === 'OVERDUE' ? colors.text : colors.textMuted }]}>
              {t('overdue')} ({overdueTransactions.length})
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.segmentBtn,
              activeFilter === 'PENDING' && {
                backgroundColor: colors.elevated,
                borderWidth: 1,
                borderColor: colors.borderStrong,
              },
            ]}
            onPress={() => setActiveFilter('PENDING')}
          >
            <Text style={[styles.segmentText, { color: activeFilter === 'PENDING' ? colors.text : colors.textMuted }]}>
              {t('pending')} ({pendingTransactions.length})
            </Text>
          </Pressable>
        </View>

        {copiedId && (
          <View style={[styles.copiedToast, { backgroundColor: colors.surface }]}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <Text style={[styles.copiedToastText, { color: colors.text }]}>
              {t('reminderCopied')}
            </Text>
          </View>
        )}

        {/* Outstanding List */}
        <View style={styles.listContainer}>
          {outstandingList.length > 0 ? (
            outstandingList.map(item => {
              const isOverdue = item.status === 'OVERDUE';
              return (
                <View
                  key={item.id}
                  style={[
                    styles.invoiceCard,
                    { backgroundColor: colors.surface, borderColor: isOverdue ? 'rgba(239, 68, 68, 0.35)' : colors.border },
                  ]}
                >
                  <View style={styles.cardTopRow}>
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text style={[styles.customerName, { color: colors.text }]} numberOfLines={1}>
                        {item.customerName || item.category}
                      </Text>
                      <Text style={[styles.categorySub, { color: colors.textSecondary }]}>{item.category}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={[styles.amountText, { color: colors.text }]}>{item.formattedAmount}</Text>
                      <View style={{ marginTop: 4 }}>
                        <StatusBadge status={item.status} daysOverdue={item.daysOverdue} />
                      </View>
                    </View>
                  </View>

                  <View style={styles.detailsRow}>
                    <View style={styles.detailItem}>
                      <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
                      <Text style={[styles.detailText, { color: colors.textSecondary }]}>
                        {t('dueLabel')}: {item.dueDate || 'N/A'}
                      </Text>
                    </View>
                    {item.customerPhone ? (
                      <View style={styles.detailItem}>
                        <Ionicons name="call-outline" size={14} color={colors.textMuted} />
                        <Text style={[styles.detailText, { color: colors.textSecondary }]}>{item.customerPhone}</Text>
                      </View>
                    ) : null}
                  </View>

                  {item.notes ? (
                    <Text style={[styles.memoText, { color: colors.textMuted }]} numberOfLines={2}>
                      {item.notes}
                    </Text>
                  ) : null}

                  <View style={[styles.actionRow, { borderTopColor: colors.border }]}>
                    <Pressable
                      style={[styles.actionBtnOutline, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}
                      onPress={() => handleCopyReminder(item)}
                    >
                      <Ionicons
                        name={copiedId === item.id ? 'checkmark' : 'copy-outline'}
                        size={16}
                        color={copiedId === item.id ? colors.success : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.actionBtnOutlineText,
                          { color: copiedId === item.id ? colors.success : colors.text },
                        ]}
                      >
                        {copiedId === item.id ? t('copied') : t('copy')}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={[styles.actionBtnOutline, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}
                      onPress={() => handleShareReminder(item)}
                    >
                      <Ionicons name="share-outline" size={16} color={colors.textSecondary} />
                      <Text style={[styles.actionBtnOutlineText, { color: colors.text }]}>{t('share')}</Text>
                    </Pressable>

                    <Pressable
                      style={[styles.actionBtnSettle, { backgroundColor: colors.actionPrimary }]}
                      onPress={() => handleSettle(item)}
                    >
                      <Ionicons name="checkmark-done" size={16} color={colors.actionPrimaryText} />
                      <Text style={[styles.actionBtnSettleText, { color: colors.actionPrimaryText }]}>
                        {t('markPaid')}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="checkmark-circle-outline" size={44} color={colors.success} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('allInvoicesSettled')}</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
                {t('noReceivablesDesc')}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },
  summaryCard: {
    marginHorizontal: 20,
    marginVertical: 10,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  summaryIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  summaryTitle: { fontSize: 16, fontWeight: '700' },
  summarySubtitle: { fontSize: 13, marginTop: 2 },
  statsRow: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
  },
  statBox: { flex: 1 },
  statDivider: { width: 1, marginHorizontal: 14 },
  statLabel: { fontSize: 12, fontWeight: '600' },
  statValueOverdue: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  statValueTotal: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  filterSegment: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    marginHorizontal: 20,
    marginVertical: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 9,
  },
  segmentText: { fontSize: 13, fontWeight: '600' },
  copiedToast: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.35)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginHorizontal: 20,
    marginVertical: 8,
    gap: 8,
  },
  copiedToastText: { fontSize: 13, fontWeight: '600', flex: 1 },
  listContainer: {
    paddingHorizontal: 20,
    marginTop: 6,
    gap: 12,
  },
  invoiceCard: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  customerName: { fontSize: 16, fontWeight: '700' },
  categorySub: { fontSize: 13, marginTop: 2 },
  amountText: {
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    marginVertical: 4,
  },
  detailItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detailText: { fontSize: 13 },
  memoText: { fontSize: 13, marginTop: 6, marginBottom: 4 },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  actionBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  actionBtnOutlineText: { fontSize: 13, fontWeight: '600' },
  actionBtnSettle: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  actionBtnSettleText: { fontSize: 13, fontWeight: '700' },
  emptyState: { alignItems: 'center', padding: 40 },
  emptyTitle: { fontSize: 17, fontWeight: '700', marginTop: 12 },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 280,
    lineHeight: 19,
  },
});
