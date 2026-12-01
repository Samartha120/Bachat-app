import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TransactionModel } from '@/services/mockData';
import { StatusBadge } from './StatusBadge';
import { TransactionVoucherModal } from './TransactionVoucherModal';
import { usePreferences } from '@/context/PreferencesContext';

interface TransactionRowProps {
  transaction: TransactionModel;
}

export const TransactionRow: React.FC<TransactionRowProps> = ({ transaction }) => {
  const { colors } = usePreferences();
  const [modalVisible, setModalVisible] = useState(false);

  const isIncome = transaction.type === 'INCOME';
  const amountColor = isIncome ? colors.success : colors.error;

  return (
    <>
      <TouchableOpacity
        style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.75}
      >
        <View
          style={[
            styles.iconBox,
            { backgroundColor: isIncome ? colors.primaryWash : colors.dangerWash },
          ]}
        >
          <Ionicons
            name={isIncome ? 'arrow-down' : 'arrow-up'}
            size={18}
            color={amountColor}
          />
        </View>

        <View style={styles.detailsCol}>
          <Text style={[styles.categoryTitle, { color: colors.text }]} numberOfLines={1}>
            {transaction.category}
          </Text>

          <View style={styles.metaRow}>
            <Text style={[styles.dateText, { color: colors.textMuted }]}>
              {transaction.transactionDate}
            </Text>
            {transaction.customerName ? (
              <>
                <Text style={[styles.metaDot, { color: colors.textMuted }]}>•</Text>
                <Text style={[styles.customerName, { color: colors.textSecondary }]} numberOfLines={1}>
                  {transaction.customerName}
                </Text>
              </>
            ) : null}
          </View>
        </View>

        <View style={styles.amountCol}>
          <Text style={[styles.amountText, { color: isIncome ? colors.success : colors.text }]}>
            {isIncome ? '+' : '-'} {transaction.formattedAmount}
          </Text>
          <View style={styles.badgeRow}>
            <StatusBadge
              status={transaction.status}
              daysOverdue={transaction.daysOverdue}
              size="small"
            />
          </View>
        </View>
      </TouchableOpacity>

      <TransactionVoucherModal
        visible={modalVisible}
        transaction={transaction}
        onClose={() => setModalVisible(false)}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginHorizontal: 20,
    marginVertical: 5,
    borderWidth: 1,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  detailsCol: {
    flex: 1,
    justifyContent: 'center',
    marginRight: 10,
  },
  categoryTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '500',
  },
  metaDot: {
    marginHorizontal: 6,
    fontSize: 11,
  },
  customerName: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  amountCol: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  amountText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    fontVariant: ['tabular-nums'],
  },
  badgeRow: {
    marginTop: 5,
  },
});
