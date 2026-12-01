import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  Switch,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';

import { HeaderBranding } from '@/components/HeaderBranding';
import { useAuth } from '@/context/AuthContext';
import { useLedger } from '@/context/LedgerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { CONFIG } from '@/constants/Config';

export default function UserProfileScreen() {
  const {
    user,
    isAdmin,
    hasPinSetup,
    lockApp,
    logout,
    changePin,
    isBiometricSupported,
    isBiometricEnrolled,
    isBiometricEnabled,
    biometricType,
    enableBiometrics,
    disableBiometrics,
  } = useAuth();

  const { auditLogs } = useLedger();
  const { colors, themeMode, setThemeMode, language, setLanguage, t } = usePreferences();

  const [copiedAccount, setCopiedAccount] = useState(false);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isPinSubmitting, setIsPinSubmitting] = useState(false);
  const [isBioToggling, setIsBioToggling] = useState(false);

  const initials = (user?.fullName || user?.username || 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase())
    .join('');

  const handleToggleBiometrics = async (value: boolean) => {
    setIsBioToggling(true);
    if (value) {
      const success = await enableBiometrics();
      if (!success) {
        Alert.alert(
          t('securitySection'),
          `Could not verify ${biometricType}. Ensure biometrics are enrolled in your device settings.`
        );
      }
    } else {
      await disableBiometrics();
    }
    setIsBioToggling(false);
  };

  const handleChangePinSubmit = async () => {
    setPinError(null);
    if (hasPinSetup && !oldPin.trim()) {
      setPinError('Please enter your current security PIN.');
      return;
    }
    if (!newPin || newPin.length < 4 || newPin.length > 6) {
      setPinError('New security PIN must be 4 to 6 numeric digits.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('The confirmation PIN does not match.');
      return;
    }

    setIsPinSubmitting(true);
    const result = await changePin(oldPin.trim() || undefined, newPin.trim());
    setIsPinSubmitting(false);

    if (result.success) {
      Alert.alert(t('securityPin'), t('savePin'));
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
      setPinModalVisible(false);
    } else {
      setPinError(result.message || 'Could not update security PIN.');
    }
  };

  const copyBankDetails = async () => {
    const text =
      `Bank: ${CONFIG.PAYMENT_INFO.BANK_NAME}\n` +
      `Account Name: ${CONFIG.PAYMENT_INFO.ACCOUNT_NAME}\n` +
      `Account Number: ${CONFIG.PAYMENT_INFO.ACCOUNT_NUMBER}\n` +
      `Branch: ${CONFIG.PAYMENT_INFO.BRANCH}\n` +
      `eSewa / Khalti: ${CONFIG.PAYMENT_INFO.ESEWA_ID}`;
    await Clipboard.setStringAsync(text);
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 2500);
  };

  const handleLogout = () => {
    Alert.alert(t('signOut'), t('signOutConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('signOut'),
        style: 'destructive',
        onPress: logout,
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <HeaderBranding subtitle={t('userAccount')} />

        {/* ============================================================ */}
        {/* SECTION 1: USER PROFILE                                      */}
        {/* ============================================================ */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>{t('userProfile')}</Text>

          <View style={styles.userHeaderRow}>
            <View style={[styles.userAvatar, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}>
              <Text style={[styles.userAvatarText, { color: colors.text }]}>{initials || 'U'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
                {user?.fullName || t('userAccount')}
              </Text>
              <Text style={[styles.userEmail, { color: colors.textSecondary }]} numberOfLines={1}>
                {user?.username}
              </Text>
              <View style={styles.userMetaRow}>
                <View style={[styles.rolePill, { backgroundColor: colors.elevated, borderColor: colors.border }]}>
                  <View
                    style={[
                      styles.roleDot,
                      { backgroundColor: isAdmin ? colors.success : colors.warning },
                    ]}
                  />
                  <Text style={[styles.rolePillText, { color: colors.text }]}>
                    {isAdmin ? t('roleAdministrator') : t('roleStaffMember')}
                  </Text>
                </View>
                <Text style={[styles.companyLabel, { color: colors.textMuted }]}>
                  {user?.companyName || 'Shrestha Services'}
                </Text>
              </View>
            </View>
          </View>

          <View style={[styles.userActionRow, { borderTopColor: colors.border }]}>
            <TouchableOpacity
              style={[styles.userSecondaryBtn, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}
              onPress={lockApp}
              activeOpacity={0.75}
            >
              <Ionicons name="lock-closed-outline" size={16} color={colors.text} />
              <Text style={[styles.userSecondaryBtnText, { color: colors.text }]}>{t('lockScreen')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.userSignOutBtn, { backgroundColor: colors.dangerWash }]}
              onPress={handleLogout}
              activeOpacity={0.75}
            >
              <Ionicons name="log-out-outline" size={16} color={colors.error} />
              <Text style={[styles.userSignOutBtnText, { color: colors.error }]}>{t('signOut')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ============================================================ */}
        {/* SECTION 2: APPEARANCE & LANGUAGE                             */}
        {/* ============================================================ */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>{t('appearanceAndLanguage')}</Text>

          {/* Dark / Light Mode Selector */}
          <View style={styles.prefBlock}>
            <View style={styles.prefLabelCol}>
              <Text style={[styles.settingLabel, { color: colors.text }]}>{t('themeLabel')}</Text>
              <Text style={[styles.settingSubLabel, { color: colors.textMuted }]}>{t('themeSub')}</Text>
            </View>
            <View style={[styles.segmentedPill, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
              <TouchableOpacity
                style={[
                  styles.segmentOption,
                  themeMode === 'dark' && { backgroundColor: colors.elevated, borderColor: colors.borderStrong, borderWidth: 1 },
                ]}
                onPress={() => setThemeMode('dark')}
                activeOpacity={0.75}
              >
                <Ionicons
                  name="moon-outline"
                  size={15}
                  color={themeMode === 'dark' ? colors.text : colors.textMuted}
                />
                <Text style={[styles.segmentOptionText, { color: themeMode === 'dark' ? colors.text : colors.textMuted }]}>
                  {t('darkMode')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentOption,
                  themeMode === 'light' && { backgroundColor: colors.elevated, borderColor: colors.borderStrong, borderWidth: 1 },
                ]}
                onPress={() => setThemeMode('light')}
                activeOpacity={0.75}
              >
                <Ionicons
                  name="sunny-outline"
                  size={15}
                  color={themeMode === 'light' ? colors.text : colors.textMuted}
                />
                <Text style={[styles.segmentOptionText, { color: themeMode === 'light' ? colors.text : colors.textMuted }]}>
                  {t('lightMode')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Language Switcher (English / Nepali) */}
          <View style={[styles.prefBlock, styles.prefDivider, { borderTopColor: colors.border }]}>
            <View style={styles.prefLabelCol}>
              <Text style={[styles.settingLabel, { color: colors.text }]}>{t('languageLabel')}</Text>
              <Text style={[styles.settingSubLabel, { color: colors.textMuted }]}>{t('languageSub')}</Text>
            </View>
            <View style={[styles.segmentedPill, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
              <TouchableOpacity
                style={[
                  styles.segmentOption,
                  language === 'en' && { backgroundColor: colors.elevated, borderColor: colors.borderStrong, borderWidth: 1 },
                ]}
                onPress={() => setLanguage('en')}
                activeOpacity={0.75}
              >
                <Text style={[styles.segmentOptionText, { color: language === 'en' ? colors.text : colors.textMuted }]}>
                  {t('langEnglish')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentOption,
                  language === 'ne' && { backgroundColor: colors.elevated, borderColor: colors.borderStrong, borderWidth: 1 },
                ]}
                onPress={() => setLanguage('ne')}
                activeOpacity={0.75}
              >
                <Text style={[styles.segmentOptionText, { color: language === 'ne' ? colors.text : colors.textMuted }]}>
                  {t('langNepali')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* ============================================================ */}
        {/* SECTION 3: SECURITY (Face ID / Biometrics + PIN)             */}
        {/* ============================================================ */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.text} />
            <Text style={[styles.cardSectionTitle, { color: colors.text }]}>{t('securitySection')}</Text>
          </View>

          {/* Biometric Row */}
          <View style={[styles.securityItem, { borderTopColor: colors.border }]}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <Text style={[styles.settingLabel, { color: colors.text }]}>
                {biometricType} {t('biometricAuth')}
              </Text>
              <Text style={[styles.settingSubLabel, { color: colors.textMuted }]}>
                {!isBiometricSupported
                  ? t('bioNotSupported')
                  : !isBiometricEnrolled
                  ? t('bioNotEnrolled')
                  : isBiometricEnabled
                  ? t('bioEnabledDesc')
                  : t('bioDisabledDesc')}
              </Text>
            </View>

            {isBioToggling ? (
              <ActivityIndicator size="small" color={colors.text} />
            ) : (
              <Switch
                value={isBiometricEnabled && isBiometricSupported && isBiometricEnrolled}
                onValueChange={handleToggleBiometrics}
                disabled={!isBiometricSupported || !isBiometricEnrolled || isBioToggling}
                trackColor={{ false: colors.elevated, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            )}
          </View>

          {/* Change Security PIN Row */}
          <TouchableOpacity
            style={[styles.securityRowButton, { borderTopColor: colors.border }]}
            onPress={() => {
              setPinError(null);
              setPinModalVisible(true);
            }}
            activeOpacity={0.75}
          >
            <View style={styles.securityRowLeft}>
              <Ionicons name="keypad-outline" size={18} color={colors.textSecondary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>{t('securityPin')}</Text>
                <Text style={[styles.settingSubLabel, { color: colors.textMuted }]}>{t('changePinDesc')}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* ============================================================ */}
        {/* SECTION 4: AUDIT LOG TRAIL (Separate Dedicated Card)         */}
        {/* ============================================================ */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="document-text-outline" size={18} color={colors.text} />
            <Text style={[styles.cardSectionTitle, { color: colors.text }]}>{t('auditLogTrail')}</Text>
          </View>
          <Text style={[styles.sectionDesc, { color: colors.textMuted }]}>
            {isAdmin ? t('auditDescAdmin') : t('auditDescStaff')}
          </Text>

          {isAdmin ? (
            auditLogs.length > 0 ? (
              <View style={styles.auditList}>
                {auditLogs.slice(0, 8).map((log, idx) => (
                  <View
                    key={log.id}
                    style={[
                      styles.auditRow,
                      { borderBottomColor: colors.border },
                      idx === Math.min(auditLogs.length, 8) - 1 && { borderBottomWidth: 0 },
                    ]}
                  >
                    <View style={[styles.auditDot, { backgroundColor: colors.textSecondary }]} />
                    <View style={{ flex: 1 }}>
                      <View style={styles.auditHeaderRow}>
                        <Text style={[styles.auditAction, { color: colors.text }]}>{log.action}</Text>
                        <Text style={[styles.auditTime, { color: colors.textMuted }]}>
                          {new Date(log.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </Text>
                      </View>
                      <Text style={[styles.auditDetails, { color: colors.textSecondary }]} numberOfLines={2}>
                        {log.details}
                      </Text>
                      <Text style={[styles.auditMeta, { color: colors.textMuted }]}>
                        {log.username} • {log.ipAddress}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.emptyAuditText, { color: colors.textMuted }]}>{t('noAuditLogs')}</Text>
            )
          ) : (
            <View style={[styles.restrictedNotice, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
              <Ionicons name="lock-closed-outline" size={16} color={colors.textMuted} />
              <Text style={[styles.restrictedNoticeText, { color: colors.textSecondary }]}>
                {t('auditAdminOnly')}
              </Text>
            </View>
          )}
        </View>

        {/* ============================================================ */}
        {/* SECTION 5: COMPANY PAYMENT DETAILS                           */}
        {/* ============================================================ */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.coordHeader}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={[styles.cardSectionTitle, { color: colors.text }]}>{t('companyPaymentDetails')}</Text>
              <Text style={[styles.sectionDesc, { color: colors.textMuted }]}>{t('companyPaymentDesc')}</Text>
            </View>
            <TouchableOpacity
              style={[styles.copyBtn, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}
              onPress={copyBankDetails}
              activeOpacity={0.75}
            >
              <Ionicons
                name={copiedAccount ? 'checkmark' : 'copy-outline'}
                size={15}
                color={copiedAccount ? colors.success : colors.textSecondary}
              />
              <Text style={[styles.copyBtnText, { color: copiedAccount ? colors.success : colors.text }]}>
                {copiedAccount ? t('copied') : t('copy')}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.bankDetailTable, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
            <View style={[styles.bankRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.bankLabel, { color: colors.textMuted }]}>{t('bankName')}</Text>
              <Text style={[styles.bankValue, { color: colors.text }]}>{CONFIG.PAYMENT_INFO.BANK_NAME}</Text>
            </View>
            <View style={[styles.bankRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.bankLabel, { color: colors.textMuted }]}>{t('accountName')}</Text>
              <Text style={[styles.bankValue, { color: colors.text }]}>{CONFIG.PAYMENT_INFO.ACCOUNT_NAME}</Text>
            </View>
            <View style={[styles.bankRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.bankLabel, { color: colors.textMuted }]}>{t('accountNumber')}</Text>
              <Text style={[styles.bankValue, { color: colors.text }]}>{CONFIG.PAYMENT_INFO.ACCOUNT_NUMBER}</Text>
            </View>
            <View style={[styles.bankRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.bankLabel, { color: colors.textMuted }]}>{t('branch')}</Text>
              <Text style={[styles.bankValue, { color: colors.text }]}>{CONFIG.PAYMENT_INFO.BRANCH}</Text>
            </View>
            <View style={[styles.bankRow, { borderBottomWidth: 0 }]}>
              <Text style={[styles.bankLabel, { color: colors.textMuted }]}>{t('esewaKhaltiId')}</Text>
              <Text style={[styles.bankValue, { color: colors.text }]}>{CONFIG.PAYMENT_INFO.ESEWA_ID}</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* CHANGE PIN MODAL */}
      <Modal
        visible={pinModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPinModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalContainer, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{t('changeSecurityPin')}</Text>
            <Text style={[styles.modalBody, { color: colors.textSecondary }]}>{t('changePinModalDesc')}</Text>

            {pinError && (
              <View style={[styles.modalErrorBanner, { backgroundColor: colors.dangerWash }]}>
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <Text style={[styles.modalErrorText, { color: colors.error }]}>{pinError}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('currentPin')}</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                value={oldPin}
                onChangeText={setOldPin}
                placeholder="••••"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                maxLength={6}
                secureTextEntry
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('newPin')}</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                value={newPin}
                onChangeText={setNewPin}
                placeholder="••••"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                maxLength={6}
                secureTextEntry
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('confirmNewPin')}</Text>
              <TextInput
                style={[styles.modalInput, { backgroundColor: colors.canvas, borderColor: colors.border, color: colors.text }]}
                value={confirmPin}
                onChangeText={setConfirmPin}
                placeholder="••••"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
                maxLength={6}
                secureTextEntry
              />
            </View>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { backgroundColor: colors.elevated }]}
                onPress={() => setPinModalVisible(false)}
              >
                <Text style={[styles.modalCancelText, { color: colors.textSecondary }]}>{t('cancel')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalSaveBtn, { backgroundColor: colors.actionPrimary }]}
                onPress={handleChangePinSubmit}
                disabled={isPinSubmitting}
              >
                {isPinSubmitting ? (
                  <ActivityIndicator size="small" color={colors.actionPrimaryText} />
                ) : (
                  <Text style={[styles.modalSaveText, { color: colors.actionPrimaryText }]}>{t('savePin')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  container: { flex: 1 },
  scrollContent: { paddingTop: 4, paddingBottom: 40 },
  sectionCard: {
    borderRadius: 16,
    marginHorizontal: 20,
    padding: 20,
    marginBottom: 14,
    borderWidth: 1,
  },
  sectionEyebrow: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 14,
  },
  userHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userAvatar: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1,
  },
  userAvatarText: { fontSize: 18, fontWeight: '700' },
  userName: { fontSize: 17, fontWeight: '700' },
  userEmail: { fontSize: 13, marginTop: 2 },
  userMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 8,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  roleDot: { width: 6, height: 6, borderRadius: 3, marginRight: 6 },
  rolePillText: { fontSize: 12, fontWeight: '600' },
  companyLabel: { fontSize: 12, fontWeight: '500' },
  userActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  userSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    gap: 6,
  },
  userSecondaryBtnText: { fontSize: 13, fontWeight: '600' },
  userSignOutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.25)',
    borderRadius: 10,
    paddingVertical: 11,
    gap: 6,
  },
  userSignOutBtnText: { fontSize: 13, fontWeight: '600' },

  // Appearance & Language Card
  prefBlock: {
    gap: 12,
    paddingBottom: 14,
  },
  prefDivider: {
    borderTopWidth: 1,
    paddingTop: 14,
    paddingBottom: 0,
  },
  prefLabelCol: {
    gap: 2,
  },
  segmentedPill: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
  },
  segmentOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 8,
    gap: 6,
  },
  segmentOptionText: {
    fontSize: 13,
    fontWeight: '600',
  },

  // Security Section
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  cardSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  securityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderTopWidth: 1,
  },
  securityRowButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 2,
    borderTopWidth: 1,
  },
  securityRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 10,
  },
  settingLabel: { fontSize: 14, fontWeight: '600' },
  settingSubLabel: { fontSize: 12, marginTop: 2 },

  // Audit Log Section
  sectionDesc: { fontSize: 13, lineHeight: 18, marginBottom: 12 },
  auditList: { marginTop: 4 },
  auditRow: {
    flexDirection: 'row',
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  auditDot: { width: 7, height: 7, borderRadius: 3.5, marginTop: 6, marginRight: 10 },
  auditHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
    gap: 8,
  },
  auditAction: { fontSize: 13, fontWeight: '600' },
  auditTime: { fontSize: 12 },
  auditDetails: { fontSize: 12, lineHeight: 17 },
  auditMeta: { fontSize: 11, marginTop: 3 },
  emptyAuditText: { fontSize: 13, paddingVertical: 8 },
  restrictedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  restrictedNoticeText: { fontSize: 12, flex: 1 },

  // Payment Details
  coordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 5,
  },
  copyBtnText: { fontSize: 12, fontWeight: '600' },
  bankDetailTable: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
  },
  bankRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 11,
    borderBottomWidth: 1,
    gap: 12,
  },
  bankLabel: { fontSize: 13 },
  bankValue: { fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'right' },

  // Modal
  modalBackdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContainer: { width: '100%', maxWidth: 400, borderRadius: 20, padding: 22, borderWidth: 1 },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: 6 },
  modalBody: { fontSize: 13, lineHeight: 19, marginBottom: 16 },
  modalErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  modalErrorText: { fontSize: 13, flex: 1 },
  inputGroup: { marginBottom: 14 },
  inputLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  modalInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    letterSpacing: 1.2,
  },
  modalButtonRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
  modalCancelBtn: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10 },
  modalCancelText: { fontSize: 14, fontWeight: '600' },
  modalSaveBtn: { paddingVertical: 12, paddingHorizontal: 22, borderRadius: 10 },
  modalSaveText: { fontSize: 14, fontWeight: '700' },
});
