import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CustomerModel } from '@/services/mockData';
import { useLedger } from '@/context/LedgerContext';
import { CONFIG } from '@/constants/Config';
import { TransactionRow } from './TransactionRow';
import { usePreferences } from '@/context/PreferencesContext';

interface PartyKhataModalProps {
  visible: boolean;
  customer: CustomerModel | null;
  onClose: () => void;
}

export const PartyKhataModal: React.FC<PartyKhataModalProps> = ({
  visible,
  customer,
  onClose,
}) => {
  const { transactions } = useLedger();
  const { colors, t } = usePreferences();
  const [filterType, setFilterType] = useState<'ALL' | 'INCOME' | 'EXPENSE'>('ALL');

  useEffect(() => {
    setFilterType('ALL');
  }, [customer?.id, visible]);

  if (!customer) return null;

  const partyTransactions = transactions.filter(t => t.customerId === customer.id);

  const displayedTx = partyTransactions.filter(tx => {
    if (filterType === 'ALL') return true;
    return tx.type === filterType;
  });

  const totalInvoiced = partyTransactions
    .filter(tx => tx.type === 'INCOME')
    .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);

  const totalSettled = partyTransactions
    .filter(tx => tx.type === 'INCOME' && tx.status === 'PAID')
    .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);

  const computedDue = partyTransactions
    .filter(tx => tx.type === 'INCOME' && (tx.status === 'PENDING' || tx.status === 'OVERDUE'))
    .reduce((acc, tx) => acc + Number(tx.amount || 0), 0);

  const balanceDue = partyTransactions.length > 0 ? computedDue : Number(customer.outstandingBalance || 0);

  const handleShareStatement = async () => {
    try {
      const txLines = partyTransactions
        .map(
          tx =>
            `• ${tx.transactionDate}: ${tx.category} — ${CONFIG.CURRENCY_SYMBOL} ${Number(tx.amount || 0).toLocaleString('en-US')} [${tx.status}]`
        )
        .join('\n');

      const message =
        `CLIENT STATEMENT — SHRESTHA SERVICES\n` +
        `----------------------------------------\n` +
        `Client: ${customer.name}\n` +
        `Phone: ${customer.phoneNumber}\n` +
        (customer.panVatNumber ? `PAN/VAT: ${customer.panVatNumber}\n` : '') +
        `----------------------------------------\n` +
        `Total Billed: ${CONFIG.CURRENCY_SYMBOL} ${totalInvoiced.toLocaleString('en-US')}\n` +
        `Total Received: ${CONFIG.CURRENCY_SYMBOL} ${totalSettled.toLocaleString('en-US')}\n` +
        `Net Balance Due: ${CONFIG.CURRENCY_SYMBOL} ${balanceDue.toLocaleString('en-US')}\n` +
        `----------------------------------------\n` +
        `Transactions:\n${txLines || 'No entries recorded'}\n\n` +
        `Corporate Bank Details:\n` +
        `• Bank: ${CONFIG.PAYMENT_INFO.BANK_NAME}\n` +
        `• Account: ${CONFIG.PAYMENT_INFO.ACCOUNT_NUMBER} (${CONFIG.PAYMENT_INFO.ACCOUNT_NAME})\n` +
        `• eSewa / Khalti: ${CONFIG.PAYMENT_INFO.ESEWA_ID}\n\n` +
        `Shrestha Services Accounts Desk`;

      await Share.share({
        message,
        title: `Client Statement - ${customer.name}`,
      });
    } catch (e) {
      console.warn('Share statement failed:', e);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.canvas }]} edges={['top', 'bottom']}>
        <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <TouchableOpacity
            style={[styles.backButton, { backgroundColor: colors.elevated, borderColor: colors.border }]}
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>

          <View style={styles.headerCenter}>
            <Text style={[styles.headerCompany, { color: colors.text }]} numberOfLines={1}>
              {customer.name}
            </Text>
            <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
              {t('clientStatement')}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.shareHeaderBtn, { backgroundColor: colors.elevated, borderColor: colors.border }]}
            onPress={handleShareStatement}
            activeOpacity={0.8}
          >
            <Ionicons name="share-outline" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
          <View style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.heroTop}>
              <View style={[styles.avatar, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}>
                <Text style={[styles.avatarText, { color: colors.text }]}>
                  {customer.name.slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={styles.heroInfo}>
                <Text style={[styles.clientName, { color: colors.text }]}>{customer.name}</Text>
                <Text style={[styles.clientContact, { color: colors.textSecondary }]}>
                  {customer.phoneNumber}
                </Text>
                {customer.corporateEmail ? (
                  <Text style={[styles.clientEmail, { color: colors.textMuted }]}>
                    {customer.corporateEmail}
                  </Text>
                ) : null}
                {customer.panVatNumber ? (
                  <Text style={[styles.clientPan, { color: colors.textSecondary }]}>
                    PAN / VAT: {customer.panVatNumber}
                  </Text>
                ) : null}
              </View>
            </View>

            <View style={[styles.heroDivider, { backgroundColor: colors.border }]} />

            <View style={styles.balanceGrid}>
              <View style={styles.balanceCol}>
                <Text style={[styles.balanceLabel, { color: colors.textMuted }]}>{t('totalBilled')}</Text>
                <Text style={[styles.balanceValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                  {CONFIG.CURRENCY_SYMBOL} {totalInvoiced.toLocaleString('en-US')}
                </Text>
              </View>

              <View style={styles.balanceCol}>
                <Text style={[styles.balanceLabel, { color: colors.textMuted }]}>{t('received')}</Text>
                <Text style={[styles.balanceValue, { color: colors.success }]} numberOfLines={1} adjustsFontSizeToFit>
                  {CONFIG.CURRENCY_SYMBOL} {totalSettled.toLocaleString('en-US')}
                </Text>
              </View>

              <View style={styles.balanceCol}>
                <Text style={[styles.balanceLabel, { color: colors.textMuted }]}>{t('balanceDue')}</Text>
                <Text
                  style={[
                    styles.balanceValue,
                    { color: balanceDue > 0 ? colors.error : colors.success },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {CONFIG.CURRENCY_SYMBOL} {balanceDue.toLocaleString('en-US')}
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.sendStatementBtn, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}
            onPress={handleShareStatement}
            activeOpacity={0.8}
          >
            <Ionicons name="document-text-outline" size={18} color={colors.text} />
            <Text style={[styles.sendStatementText, { color: colors.text }]}>
              {t('sendStatementBtn')}
            </Text>
          </TouchableOpacity>

          <View style={styles.filterSection}>
            <Text style={[styles.txListTitle, { color: colors.text }]}>
              {t('transactionsLabel')} ({partyTransactions.length})
            </Text>
            <View style={[styles.filterPills, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {(['ALL', 'INCOME', 'EXPENSE'] as const).map(f => (
                <TouchableOpacity
                  key={f}
                  style={[styles.pill, filterType === f && { backgroundColor: colors.elevated }]}
                  onPress={() => setFilterType(f)}
                >
                  <Text
                    style={[
                      styles.pillText,
                      { color: filterType === f ? colors.text : colors.textMuted },
                    ]}
                  >
                    {f === 'ALL' ? t('filterAll') : f === 'INCOME' ? t('filterIncome') : t('filterExpense')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {displayedTx.length > 0 ? (
            displayedTx.map(tx => <TransactionRow key={tx.id} transaction={tx} />)
          ) : (
            <View style={styles.emptyWrap}>
              <Ionicons name="receipt-outline" size={34} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>{t('noClientTx')}</Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCenter: {
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 12,
  },
  headerCompany: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  shareHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  heroCard: {
    borderRadius: 16,
    marginHorizontal: 20,
    marginTop: 18,
    marginBottom: 14,
    padding: 20,
    borderWidth: 1,
  },
  heroTop: {
    flexDirection: 'row',
    gap: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
  },
  heroInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  clientName: {
    fontSize: 16,
    fontWeight: '700',
  },
  clientContact: {
    fontSize: 13,
    marginTop: 3,
  },
  clientEmail: {
    fontSize: 12,
    marginTop: 1,
  },
  clientPan: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  heroDivider: {
    height: 1,
    marginVertical: 16,
  },
  balanceGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  balanceCol: {
    flex: 1,
  },
  balanceLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  balanceValue: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sendStatementBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    marginHorizontal: 20,
    paddingVertical: 14,
    gap: 8,
    marginBottom: 18,
  },
  sendStatementText: {
    fontSize: 14,
    fontWeight: '600',
  },
  filterSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 12,
    gap: 10,
  },
  txListTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  filterPills: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 7,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyWrap: {
    alignItems: 'center',
    padding: 36,
  },
  emptyText: {
    fontSize: 14,
    marginTop: 10,
    textAlign: 'center',
  },
});
