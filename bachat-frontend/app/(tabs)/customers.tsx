import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Modal,
  Share,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { HeaderBranding } from '@/components/HeaderBranding';
import { useLedger } from '@/context/LedgerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { CustomerModel } from '@/services/mockData';
import { CONFIG } from '@/constants/Config';
import { PartyKhataModal } from '@/components/PartyKhataModal';

export default function CustomersScreen() {
  const { customers, addCustomer } = useLedger();
  const { colors, t } = usePreferences();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'ALL' | 'DUE' | 'SETTLED'>('ALL');
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerModel | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [panVat, setPanVat] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalReceivables = customers.reduce(
    (acc, c) => acc + (c.outstandingBalance || 0),
    0
  );

  const filteredCustomers = customers.filter(c => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.corporateEmail && c.corporateEmail.toLowerCase().includes(searchQuery.toLowerCase())) ||
      c.phoneNumber.includes(searchQuery) ||
      (c.panVatNumber && c.panVatNumber.includes(searchQuery));

    if (!matchesSearch) return false;

    if (filterType === 'DUE') return (c.outstandingBalance || 0) > 0;
    if (filterType === 'SETTLED') return (c.outstandingBalance || 0) === 0;
    return true;
  });

  const handleSendReminder = async (c: CustomerModel) => {
    try {
      const balance = c.outstandingBalance || 0;
      const message =
        `Hello ${c.name},\n\n` +
        `This is a reminder from Shrestha Services regarding your outstanding balance of ${CONFIG.CURRENCY_SYMBOL} ${balance.toLocaleString('en-US')}.\n\n` +
        `Corporate Payment Details:\n` +
        `• Bank: ${CONFIG.PAYMENT_INFO.BANK_NAME}\n` +
        `• Account Number: ${CONFIG.PAYMENT_INFO.ACCOUNT_NUMBER}\n` +
        `• Account Name: ${CONFIG.PAYMENT_INFO.ACCOUNT_NAME}\n` +
        `• eSewa / Khalti: ${CONFIG.PAYMENT_INFO.ESEWA_ID}\n\n` +
        `Please contact our accounts team at ${CONFIG.PAYMENT_INFO.OFFICE_CONTACT} once processed.\n\n` +
        `Thank you,\nShrestha Services`;

      await Share.share({
        message,
        title: `Payment Reminder - ${c.name}`,
      });
    } catch (e) {
      console.warn('Share error:', e);
    }
  };

  const handleCreateCustomer = async () => {
    if (!name.trim()) {
      Alert.alert(t('validationError'), t('clientNameReq'));
      return;
    }
    if (!phone.trim()) {
      Alert.alert(t('validationError'), t('phoneReq'));
      return;
    }

    setIsSubmitting(true);
    try {
      await addCustomer({
        name: name.trim(),
        corporateEmail: email.trim(),
        phoneNumber: phone.trim(),
        address: address.trim(),
        panVatNumber: panVat.trim(),
        active: true,
      });

      Alert.alert(t('addNewClient'), `${name.trim()}`);
      setName('');
      setEmail('');
      setPhone('');
      setAddress('');
      setPanVat('');
      setModalVisible(false);
    } catch (e: any) {
      Alert.alert(t('validationError'), e.message || 'Failed to add client.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <HeaderBranding subtitle={t('clientDirectory')} />

        {/* Summary Card */}
        <View style={[styles.summaryContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.summaryBox}>
            <View style={[styles.summaryIconWrapGet, { backgroundColor: colors.primaryWash }]}>
              <Ionicons name="arrow-down-circle-outline" size={20} color={colors.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>{t('totalReceivable')}</Text>
              <Text style={[styles.summaryAmountGet, { color: colors.success }]} numberOfLines={1} adjustsFontSizeToFit>
                {CONFIG.CURRENCY_SYMBOL} {totalReceivables.toLocaleString('en-US')}
              </Text>
            </View>
          </View>

          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />

          <View style={styles.summaryBox}>
            <View style={[styles.summaryIconWrapNeutral, { backgroundColor: colors.elevated }]}>
              <Ionicons name="people-outline" size={20} color={colors.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>{t('activeClients')}</Text>
              <Text style={[styles.summaryAmountNeutral, { color: colors.text }]}>
                {customers.filter(c => c.active).length}
              </Text>
            </View>
          </View>
        </View>

        {/* Search & Add Button */}
        <View style={styles.searchRow}>
          <View style={[styles.searchContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} style={styles.searchIcon} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder={t('searchClientsPlaceholder')}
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

          <TouchableOpacity
            style={[styles.addBtn, { backgroundColor: colors.actionPrimary }]}
            onPress={() => setModalVisible(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="person-add-outline" size={20} color={colors.actionPrimaryText} />
          </TouchableOpacity>
        </View>

        {/* Filter Chips */}
        <View style={styles.filterPillsRow}>
          {(['ALL', 'DUE', 'SETTLED'] as const).map(f => {
            const active = filterType === f;
            const label =
              f === 'ALL'
                ? `${t('filterAll')} (${customers.length})`
                : f === 'DUE'
                ? `${t('filterDue')} (${customers.filter(c => (c.outstandingBalance || 0) > 0).length})`
                : `${t('settled')} (${customers.filter(c => (c.outstandingBalance || 0) === 0).length})`;
            return (
              <TouchableOpacity
                key={f}
                style={[
                  styles.filterPill,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  active && { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
                ]}
                onPress={() => setFilterType(f)}
                activeOpacity={0.75}
              >
                <Text style={[styles.filterPillText, { color: active ? colors.text : colors.textMuted }]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Client Cards */}
        <View style={styles.customerList}>
          {filteredCustomers.length > 0 ? (
            filteredCustomers.map(customer => {
              const balance = customer.outstandingBalance || 0;
              const hasDebt = balance > 0;

              return (
                <TouchableOpacity
                  key={customer.id}
                  style={[styles.customerCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={() => setSelectedCustomer(customer)}
                  activeOpacity={0.8}
                >
                  <View style={styles.cardHeader}>
                    <View
                      style={[
                        styles.avatarBox,
                        {
                          backgroundColor: colors.elevated,
                          borderColor: hasDebt ? 'rgba(239, 68, 68, 0.4)' : colors.borderStrong,
                        },
                      ]}
                    >
                      <Text style={[styles.avatarText, { color: colors.text }]}>
                        {customer.name.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.infoCol}>
                      <View style={styles.nameRow}>
                        <Text style={[styles.customerName, { color: colors.text }]} numberOfLines={1}>
                          {customer.name}
                        </Text>
                        {!customer.active && (
                          <View style={[styles.inactiveBadge, { backgroundColor: colors.dangerWash }]}>
                            <Text style={[styles.inactiveText, { color: colors.error }]}>Inactive</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.contactInline, { color: colors.textSecondary }]}>
                        {customer.phoneNumber}
                      </Text>
                    </View>

                    <View style={styles.balanceCol}>
                      <Text
                        style={[
                          styles.balanceStatus,
                          { color: hasDebt ? colors.error : colors.success },
                        ]}
                      >
                        {hasDebt ? t('balanceDue') : t('settled')}
                      </Text>
                      <Text style={[styles.balanceValue, { color: colors.text }]}>
                        {CONFIG.CURRENCY_SYMBOL} {balance.toLocaleString('en-US')}
                      </Text>
                    </View>
                  </View>

                  {(customer.panVatNumber || customer.corporateEmail) && (
                    <View style={[styles.contactDetailsRow, { borderTopColor: colors.border }]}>
                      {customer.panVatNumber ? (
                        <View style={[styles.panChip, { backgroundColor: colors.elevated, borderColor: colors.border }]}>
                          <Text style={[styles.panChipText, { color: colors.textSecondary }]}>
                            PAN: {customer.panVatNumber}
                          </Text>
                        </View>
                      ) : null}
                      {customer.corporateEmail ? (
                        <View style={styles.contactChip}>
                          <Ionicons name="mail-outline" size={13} color={colors.textMuted} />
                          <Text style={[styles.contactChipText, { color: colors.textSecondary }]} numberOfLines={1}>
                            {customer.corporateEmail}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  )}

                  <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                    <View style={styles.viewLedgerBtn}>
                      <Ionicons name="document-text-outline" size={15} color={colors.textSecondary} />
                      <Text style={[styles.viewLedgerText, { color: colors.textSecondary }]}>
                        {t('viewStatement')}
                      </Text>
                    </View>

                    {hasDebt && (
                      <TouchableOpacity
                        style={[styles.remindBtn, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}
                        onPress={() => handleSendReminder(customer)}
                        activeOpacity={0.75}
                      >
                        <Ionicons name="share-outline" size={14} color={colors.text} />
                        <Text style={[styles.remindBtnText, { color: colors.text }]}>{t('remind')}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={40} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('noClientsFound')}</Text>
              <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>{t('noClientsDesc')}</Text>
            </View>
          )}
        </View>
      </ScrollView>

      <PartyKhataModal
        visible={!!selectedCustomer}
        customer={selectedCustomer}
        onClose={() => setSelectedCustomer(null)}
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: colors.text }]}>{t('addNewClient')}</Text>
                <Text style={[styles.modalSubtitle, { color: colors.textMuted }]}>{t('addClientSub')}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.modalClose}
              >
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('clientNameReq')}</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                  placeholder="e.g. Himalayan Tech Pvt. Ltd."
                  placeholderTextColor={colors.textMuted}
                  value={name}
                  onChangeText={setName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('phoneReq')}</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                  placeholder="+977-98XXXXXXXX"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('emailAddress')}</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                  placeholder="accounts@company.com"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('panVatNumber')}</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                  placeholder="9-digit tax ID"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  value={panVat}
                  onChangeText={setPanVat}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('billingAddress')}</Text>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                  placeholder="e.g. Pulchowk, Lalitpur"
                  placeholderTextColor={colors.textMuted}
                  value={address}
                  onChangeText={setAddress}
                />
              </View>

              <TouchableOpacity
                style={[styles.modalSubmitBtn, { backgroundColor: colors.actionPrimary }, isSubmitting && { opacity: 0.7 }]}
                onPress={handleCreateCustomer}
                disabled={isSubmitting}
                activeOpacity={0.85}
              >
                <Text style={[styles.modalSubmitText, { color: colors.actionPrimaryText }]}>
                  {isSubmitting ? t('saving') : t('saveClient')}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  scrollContent: { paddingBottom: 40 },
  summaryContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  summaryBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  summaryIconWrapGet: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryIconWrapNeutral: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryLabel: { fontSize: 12, fontWeight: '600' },
  summaryAmountGet: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  summaryAmountNeutral: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  summaryDivider: { width: 1, marginHorizontal: 14 },
  searchRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginVertical: 8,
    gap: 10,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
  },
  searchIcon: { marginRight: 10 },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  addBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterPillsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 10,
    marginVertical: 8,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
  },
  filterPillText: { fontSize: 13, fontWeight: '600' },
  customerList: {
    paddingHorizontal: 20,
    marginTop: 8,
    gap: 12,
  },
  customerCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { fontSize: 15, fontWeight: '700' },
  infoCol: { flex: 1, justifyContent: 'center', marginRight: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  customerName: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  contactInline: { fontSize: 13, marginTop: 2 },
  inactiveBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  inactiveText: { fontSize: 11, fontWeight: '600' },
  contactDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  contactChip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  contactChipText: { fontSize: 12 },
  panChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  panChipText: { fontSize: 12, fontWeight: '600' },
  balanceCol: { alignItems: 'flex-end', flexShrink: 0 },
  balanceStatus: { fontSize: 12, fontWeight: '600' },
  balanceValue: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  viewLedgerBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  viewLedgerText: { fontSize: 13, fontWeight: '600' },
  remindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
  },
  remindBtnText: { fontSize: 12, fontWeight: '600' },
  emptyState: { alignItems: 'center', padding: 36, marginTop: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '700', marginTop: 12 },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    maxWidth: 280,
    lineHeight: 19,
  },
  modalOverlay: { flex: 1, justifyContent: 'center', padding: 20 },
  modalContent: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 22,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalSubtitle: { fontSize: 13, marginTop: 2 },
  modalClose: { padding: 4 },
  inputGroup: { marginBottom: 14 },
  inputLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  modalInput: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  modalSubmitBtn: {
    marginTop: 12,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
  },
  modalSubmitText: { fontSize: 15, fontWeight: '700' },
});
