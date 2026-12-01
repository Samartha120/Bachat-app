import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Share,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TransactionModel } from '@/services/mockData';
import { CONFIG } from '@/constants/Config';
import { StatusBadge } from './StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useLedger } from '@/context/LedgerContext';
import { usePreferences } from '@/context/PreferencesContext';

interface TransactionVoucherModalProps {
  visible: boolean;
  transaction: TransactionModel | null;
  onClose: () => void;
}

export const TransactionVoucherModal: React.FC<TransactionVoucherModalProps> = ({
  visible,
  transaction,
  onClose,
}) => {
  const { isAdmin } = useAuth();
  const { markAsPaid, deleteTransaction } = useLedger();
  const { colors, t } = usePreferences();

  if (!transaction) return null;

  const isIncome = transaction.type === 'INCOME';

  const handleShareReceipt = async () => {
    try {
      const message =
        `SHRESTHA SERVICES — PAYMENT RECEIPT\n` +
        `----------------------------------------\n` +
        `Reference: ${transaction.paymentReference || 'TX-' + transaction.id}\n` +
        `Date: ${transaction.transactionDate}\n` +
        `Client / Party: ${transaction.customerName || 'General Office'}\n` +
        `Category: ${transaction.category}\n` +
        `Amount: ${isIncome ? '+' : '-'} ${transaction.formattedAmount}\n` +
        `Status: ${transaction.status}\n` +
        (transaction.dueDate ? `Due Date: ${transaction.dueDate}\n` : '') +
        (transaction.notes ? `Notes: ${transaction.notes}\n` : '') +
        `----------------------------------------\n` +
        `Accounts Desk: ${CONFIG.PAYMENT_INFO.OFFICE_CONTACT}\n` +
        `Email: ${CONFIG.PAYMENT_INFO.OFFICE_EMAIL}`;

      await Share.share({
        message,
        title: `Receipt - ${transaction.paymentReference || transaction.id}`,
      });
    } catch (e) {
      console.warn('Share receipt failed:', e);
    }
  };

  const handleSettle = () => {
    Alert.alert(
      t('confirmSettlement'),
      `${transaction.formattedAmount} — ${t('confirmPayment')}?`,
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('confirmPayment'),
          onPress: async () => {
            await markAsPaid(transaction.id);
            onClose();
          },
        },
      ]
    );
  };

  const handleDelete = () => {
    Alert.alert(
      t('deleteRecord'),
      `${transaction.category} (${transaction.formattedAmount})?`,
      [
        { text: t('cancel'), style: 'cancel' },
        {
          text: t('delete'),
          style: 'destructive',
          onPress: async () => {
            await deleteTransaction(transaction.id);
            onClose();
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.sheetContainer, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
          <View style={styles.sheetHeader}>
            <View>
              <Text style={[styles.brandTitle, { color: colors.textMuted }]}>{t('companyName')}</Text>
              <Text style={[styles.voucherSubtitle, { color: colors.text }]}>{t('transactionReceipt')}</Text>
            </View>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: colors.elevated }]}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.amountHero,
              {
                backgroundColor: isIncome ? colors.primaryWash : colors.dangerWash,
                borderColor: isIncome ? 'rgba(34, 197, 94, 0.25)' : 'rgba(239, 68, 68, 0.25)',
              },
            ]}
          >
            <Text style={[styles.amountLabel, { color: colors.textSecondary }]}>
              {isIncome ? t('cashInflow') : t('cashOutflow')}
            </Text>
            <Text
              style={[
                styles.amountValue,
                { color: isIncome ? colors.success : colors.error },
              ]}
            >
              {isIncome ? '+' : '-'} {transaction.formattedAmount}
            </Text>
            <View style={styles.badgeWrap}>
              <StatusBadge
                status={transaction.status}
                daysOverdue={transaction.daysOverdue}
              />
            </View>
          </View>

          <View style={[styles.detailsList, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
            <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.detailLabel, { color: colors.textMuted }]}>{t('clientParty')}</Text>
              <Text style={[styles.detailValue, { color: colors.text }]} numberOfLines={1}>
                {transaction.customerName || t('generalOffice')}
              </Text>
            </View>

            <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.detailLabel, { color: colors.textMuted }]}>{t('category')}</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{transaction.category}</Text>
            </View>

            <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.detailLabel, { color: colors.textMuted }]}>{t('dateLabel')}</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{transaction.transactionDate}</Text>
            </View>

            {transaction.dueDate && (
              <View style={[styles.detailRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>{t('dueDate')}</Text>
                <Text style={[styles.detailValue, { color: colors.error }]}>
                  {transaction.dueDate}
                </Text>
              </View>
            )}

            <View style={[styles.detailRow, { borderBottomColor: colors.border }, !transaction.notes && { borderBottomWidth: 0 }]}>
              <Text style={[styles.detailLabel, { color: colors.textMuted }]}>{t('refLabel')}</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>
                {transaction.paymentReference || `TX-${transaction.id}`}
              </Text>
            </View>

            {transaction.notes && (
              <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
                <Text style={[styles.detailLabel, { color: colors.textMuted }]}>{t('notes')}</Text>
                <Text style={[styles.detailNotes, { color: colors.textSecondary }]}>{transaction.notes}</Text>
              </View>
            )}
          </View>

          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.shareBtn, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}
              onPress={handleShareReceipt}
              activeOpacity={0.8}
            >
              <Ionicons name="share-outline" size={17} color={colors.text} />
              <Text style={[styles.shareBtnText, { color: colors.text }]}>{t('shareReceipt')}</Text>
            </TouchableOpacity>

            {transaction.status !== 'PAID' && (
              <TouchableOpacity
                style={[styles.settleBtn, { backgroundColor: colors.actionPrimary }]}
                onPress={handleSettle}
                activeOpacity={0.8}
              >
                <Ionicons name="checkmark-done" size={17} color={colors.actionPrimaryText} />
                <Text style={[styles.settleBtnText, { color: colors.actionPrimaryText }]}>{t('markPaid')}</Text>
              </TouchableOpacity>
            )}

            {isAdmin && (
              <TouchableOpacity
                style={[styles.deleteBtn, { backgroundColor: colors.dangerWash }]}
                onPress={handleDelete}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={18} color={colors.error} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheetContainer: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  brandTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  voucherSubtitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  amountHero: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 18,
  },
  amountLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  amountValue: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  badgeWrap: {
    marginTop: 10,
  },
  detailsList: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  detailNotes: {
    fontSize: 13,
    flexShrink: 1,
    textAlign: 'right',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 13,
    gap: 6,
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  settleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 13,
    gap: 6,
  },
  settleBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  deleteBtn: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.28)',
    borderRadius: 12,
  },
});
