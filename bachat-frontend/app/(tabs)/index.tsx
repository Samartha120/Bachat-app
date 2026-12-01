import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  RefreshControl,
  TextInput,
  TouchableOpacity,
  Animated,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';

import { HeaderBranding } from '@/components/HeaderBranding';
import { TimeBucketFilter } from '@/components/TimeBucketFilter';
import { FinancialChart } from '@/components/FinancialChart';
import { TransactionRow } from '@/components/TransactionRow';
import { useLedger } from '@/context/LedgerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { CONFIG } from '@/constants/Config';

export default function LedgerScreen() {
  const {
    timeBucket,
    setTimeBucket,
    filteredTransactions,
    totalIncome,
    totalExpenses,
    netMargin,
    agingReceivables,
    overdueTransactions,
    chartData,
    refreshData,
    syncData,
    isRefreshing,
  } = useLedger();

  const { colors, t } = usePreferences();

  useFocusEffect(
    useCallback(() => {
      syncData();
    }, [syncData])
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | 'INCOME' | 'EXPENSE' | 'DUE'>('ALL');
  const [showBalance, setShowBalance] = useState(true);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const anim = Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 320, useNativeDriver: useNative }),
      Animated.timing(slideAnim, { toValue: 0, duration: 320, useNativeDriver: useNative }),
    ]);
    anim.start();
    return () => anim.stop();
  }, []);

  const formatNpr = (val: number) => {
    return `${CONFIG.CURRENCY_SYMBOL} ${Math.abs(val).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const displayedTransactions = filteredTransactions.filter(tx => {
    const matchesSearch =
      tx.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (tx.customerName && tx.customerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (tx.notes && tx.notes.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (selectedFilter === 'ALL') return true;
    if (selectedFilter === 'INCOME') return tx.type === 'INCOME';
    if (selectedFilter === 'EXPENSE') return tx.type === 'EXPENSE';
    if (selectedFilter === 'DUE') return tx.status === 'OVERDUE' || tx.status === 'PENDING';
    return true;
  });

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
        <HeaderBranding subtitle={t('financialOverview')} />

        <TimeBucketFilter selected={timeBucket} onSelect={setTimeBucket} />

        {/* Overdue Alert */}
        {overdueTransactions.length > 0 && (
          <TouchableOpacity
            style={[styles.overdueBanner, { backgroundColor: colors.surface }]}
            onPress={() => router.navigate('/(tabs)/receivables')}
            activeOpacity={0.8}
          >
            <View style={[styles.overdueIconWrap, { backgroundColor: colors.dangerWash }]}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
            </View>
            <View style={styles.overdueTextWrap}>
              <Text style={[styles.overdueTitle, { color: colors.text }]}>
                {overdueTransactions.length}{' '}
                {overdueTransactions.length > 1 ? t('overdueInvoices') : t('overdueInvoice')}
              </Text>
              <Text style={[styles.overdueSubtitle, { color: colors.textSecondary }]}>
                {t('tapToReview')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        {/* Balance Overview Card */}
        <Animated.View
          style={[
            styles.heroCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <TouchableOpacity
                onPress={() => setShowBalance(!showBalance)}
                style={styles.balanceToggleRow}
                activeOpacity={0.7}
              >
                <Text style={[styles.heroSubtitle, { color: colors.textMuted }]}>
                  {t('netCashBalance')}
                </Text>
                <Ionicons
                  name={showBalance ? 'eye-outline' : 'eye-off-outline'}
                  size={16}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
              <Text style={[styles.heroMainAmount, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {showBalance ? (netMargin >= 0 ? '' : '- ') + formatNpr(netMargin) : 'Rs. ••••••••'}
              </Text>
            </View>

            <View
              style={[
                styles.netStatusPill,
                { backgroundColor: netMargin >= 0 ? colors.primaryWash : colors.dangerWash },
              ]}
            >
              <Ionicons
                name={netMargin >= 0 ? 'trending-up' : 'trending-down'}
                size={14}
                color={netMargin >= 0 ? colors.success : colors.error}
              />
              <Text
                style={[
                  styles.netStatusText,
                  { color: netMargin >= 0 ? colors.success : colors.error },
                ]}
              >
                {netMargin >= 0 ? t('surplus') : t('deficit')}
              </Text>
            </View>
          </View>

          <View style={[styles.heroDivider, { backgroundColor: colors.border }]} />

          <View style={styles.heroFlowRow}>
            <TouchableOpacity
              style={styles.flowMetric}
              onPress={() => setSelectedFilter('INCOME')}
              activeOpacity={0.75}
            >
              <View style={[styles.flowIconIn, { backgroundColor: colors.primaryWash }]}>
                <Ionicons name="arrow-down" size={15} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.flowLabel, { color: colors.textMuted }]}>
                  {t('totalIncome')}
                </Text>
                <Text style={[styles.flowAmountIn, { color: colors.success }]} numberOfLines={1} adjustsFontSizeToFit>
                  {showBalance ? '+ ' + formatNpr(totalIncome) : '••••••'}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={[styles.flowVerticalDivider, { backgroundColor: colors.border }]} />

            <TouchableOpacity
              style={styles.flowMetric}
              onPress={() => setSelectedFilter('EXPENSE')}
              activeOpacity={0.75}
            >
              <View style={[styles.flowIconOut, { backgroundColor: colors.dangerWash }]}>
                <Ionicons name="arrow-up" size={15} color={colors.error} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.flowLabel, { color: colors.textMuted }]}>
                  {t('totalExpense')}
                </Text>
                <Text style={[styles.flowAmountOut, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                  {showBalance ? '- ' + formatNpr(totalExpenses) : '••••••'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Quick Actions */}
        <View style={styles.quickActionRow}>
          <TouchableOpacity
            style={[styles.actionPrimaryBtn, { backgroundColor: colors.actionPrimary }]}
            onPress={() => router.navigate({ pathname: '/(tabs)/entry', params: { preselectedType: 'INCOME' } })}
            activeOpacity={0.8}
          >
            <Ionicons name="add" size={19} color={colors.actionPrimaryText} />
            <Text style={[styles.actionPrimaryText, { color: colors.actionPrimaryText }]}>
              {t('recordIncome')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.actionSecondaryBtn,
              { backgroundColor: colors.surface, borderColor: colors.borderStrong },
            ]}
            onPress={() => router.navigate({ pathname: '/(tabs)/entry', params: { preselectedType: 'EXPENSE' } })}
            activeOpacity={0.8}
          >
            <Ionicons name="remove" size={19} color={colors.text} />
            <Text style={[styles.actionSecondaryText, { color: colors.text }]}>
              {t('recordExpense')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Pending Receivables Summary Row */}
        <TouchableOpacity
          style={[styles.receivableQuickCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => router.navigate('/(tabs)/receivables')}
          activeOpacity={0.8}
        >
          <View style={styles.rqLeft}>
            <View style={[styles.rqIconWrap, { backgroundColor: colors.warningWash }]}>
              <Ionicons name="time-outline" size={18} color={colors.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rqTitle, { color: colors.text }]} numberOfLines={1}>
                {t('pendingReceivables')}
              </Text>
              <Text style={[styles.rqSubtitle, { color: colors.textMuted }]} numberOfLines={1}>
                {t('uncollectedInvoices')}
              </Text>
            </View>
          </View>
          <View style={styles.rqRight}>
            <Text style={[styles.rqAmount, { color: colors.warning }]}>{formatNpr(agingReceivables)}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </View>
        </TouchableOpacity>

        {/* Interactive Cash Flow Chart */}
        <FinancialChart
          incomeData={chartData.incomeData}
          expenseData={chartData.expenseData}
          surplusData={chartData.surplusData}
          timeBucket={timeBucket}
          onSelectTimeBucket={setTimeBucket}
          title={t('cashFlow')}
        />

        {/* Recent Transactions Section */}
        <View style={styles.ledgerHeader}>
          <View>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t('recentTransactions')}
            </Text>
            <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
              {displayedTransactions.length}{' '}
              {displayedTransactions.length === 1 ? t('entryInPeriod') : t('entriesInPeriod')}
            </Text>
          </View>
        </View>

        {/* Filter Chips */}
        <View style={styles.filterPills}>
          {(['ALL', 'INCOME', 'EXPENSE', 'DUE'] as const).map(filter => {
            const active = selectedFilter === filter;
            const label =
              filter === 'ALL'
                ? t('filterAll')
                : filter === 'INCOME'
                ? t('filterIncome')
                : filter === 'EXPENSE'
                ? t('filterExpense')
                : t('filterDue');
            return (
              <TouchableOpacity
                key={filter}
                style={[
                  styles.miniPill,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  active && { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
                ]}
                onPress={() => setSelectedFilter(filter)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.miniPillText,
                    { color: active ? colors.text : colors.textMuted },
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Search Bar */}
        <View style={[styles.searchContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={17} color={colors.textMuted} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder={t('searchTxPlaceholder')}
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Transaction List */}
        {displayedTransactions.length > 0 ? (
          displayedTransactions.map(tx => (
            <TransactionRow key={tx.id} transaction={tx} />
          ))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={38} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>
              {t('noTransactionsFound')}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
              {t('noTransactionsHint')}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  overdueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 20,
    marginBottom: 10,
  },
  overdueIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  overdueTextWrap: {
    flex: 1,
  },
  overdueTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  overdueSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  heroCard: {
    marginHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginVertical: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  balanceToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 13,
    fontWeight: '600',
  },
  heroMainAmount: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  netStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 5,
  },
  netStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroDivider: {
    height: 1,
    marginVertical: 18,
  },
  heroFlowRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  flowMetric: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  flowIconIn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  flowIconOut: {
    width: 34,
    height: 34,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  flowLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  flowAmountIn: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  flowAmountOut: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  flowVerticalDivider: {
    width: 1,
    height: 36,
    marginHorizontal: 12,
  },
  quickActionRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    gap: 12,
    marginTop: 10,
    marginBottom: 8,
  },
  actionPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 14,
    gap: 6,
  },
  actionPrimaryText: {
    fontWeight: '700',
    fontSize: 14,
  },
  actionSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 14,
    gap: 6,
  },
  actionSecondaryText: {
    fontWeight: '600',
    fontSize: 14,
  },
  receivableQuickCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  rqLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  rqIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rqTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rqSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  rqRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rqAmount: {
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ledgerHeader: {
    paddingHorizontal: 20,
    marginTop: 18,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  sectionSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  filterPills: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  miniPill: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
  },
  miniPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginHorizontal: 20,
    marginBottom: 10,
    borderWidth: 1,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  emptyState: {
    alignItems: 'center',
    padding: 36,
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 280,
    lineHeight: 19,
  },
});
