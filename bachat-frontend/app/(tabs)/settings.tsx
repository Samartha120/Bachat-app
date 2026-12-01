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
import { LinearGradient } from 'expo-linear-gradient';

import { HeaderBranding } from '@/components/HeaderBranding';
import { useAuth } from '@/context/AuthContext';
import { useLedger } from '@/context/LedgerContext';
import { CONFIG } from '@/constants/Config';
import { Palette } from '@/constants/Colors';
import { Design } from '@/constants/Design';

export default function SecuritySettingsScreen() {
  const {
    user,
    isAdmin,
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

  const [copiedAccount, setCopiedAccount] = useState(false);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [isPinSubmitting, setIsPinSubmitting] = useState(false);
  const [isBioToggling, setIsBioToggling] = useState(false);

  // Biometric toggle handler
  const handleToggleBiometrics = async (value: boolean) => {
    setIsBioToggling(true);
    if (value) {
      const success = await enableBiometrics();
      if (!success) {
        Alert.alert(
          'Biometric Setup',
          `Could not verify ${biometricType}. Ensure your biometrics are enrolled in device settings.`
        );
      }
    } else {
      await disableBiometrics();
    }
    setIsBioToggling(false);
  };

  const handleChangePinSubmit = async () => {
    setPinError(null);
    if (!newPin || newPin.length < 4 || newPin.length > 6) {
      setPinError('Security PIN must be between 4 and 6 numeric digits.');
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
      Alert.alert('Security PIN Updated', 'Your new security PIN has been saved to the PostgreSQL backend.');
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
    Alert.alert(
      'Lock & Sign Out',
      'Are you sure you want to lock the vault and sign out of Bachat?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Lock Vault',
          style: 'destructive',
          onPress: logout,
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <HeaderBranding subtitle="Vault Security & Handler Access" />

        {/* VAULT SECURITY LOCK CARD */}
        <View style={styles.vaultSecurityCard}>
          <LinearGradient
            colors={['#10B981', '#047857']}
            style={styles.vaultIconBox}
          >
            <Ionicons name="shield-checkmark" size={24} color="#FFFFFF" />
          </LinearGradient>

          <View style={styles.vaultTextWrap}>
            <Text style={styles.vaultTitle}>Office Security Vault</Text>
            <Text style={styles.vaultSubtitle}>
              Backend: PostgreSQL (Bacchat) • Active
            </Text>
          </View>

          <TouchableOpacity
            style={styles.instantLockBtn}
            onPress={lockApp}
            activeOpacity={0.8}
          >
            <Ionicons name="lock-closed" size={14} color="#FFFFFF" />
            <Text style={styles.instantLockText}>Lock Now</Text>
          </TouchableOpacity>
        </View>

        {/* ACTIVE HANDLER PROFILE */}
        <View style={styles.userCard}>
          <View style={styles.userAvatar}>
            <Ionicons
              name={isAdmin ? 'shield-checkmark' : 'person'}
              size={24}
              color={isAdmin ? '#10B981' : '#F59E0B'}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user?.fullName || 'Active Handler'}</Text>
            <Text style={styles.userEmail}>{user?.username}</Text>
            <View style={styles.rolePillWrap}>
              <View
                style={[
                  styles.rolePill,
                  { backgroundColor: isAdmin ? Design.color.primaryWash : Design.color.warningWash },
                ]}
              >
                <Text
                  style={[
                    styles.rolePillText,
                    { color: isAdmin ? '#10B981' : '#F59E0B' },
                  ]}
                >
                  {isAdmin ? 'EXECUTIVE HANDLER (ROLE_OFFICE_ADMIN)' : 'STAFF OPERATOR (ROLE_STAFF_USER)'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* BIOMETRIC AUTHENTICATION SETTINGS (SECTION 7 & 8) */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderWithIcon}>
            <Ionicons
              name={biometricType === 'Face ID' ? 'scan-outline' : 'finger-print-outline'}
              size={20}
              color={Palette.emerald}
            />
            <Text style={styles.sectionHeaderTitle}>NATIVE BIOMETRIC AUTHENTICATION</Text>
          </View>
          <Text style={styles.sectionDesc}>
            Enable {biometricType} for instant touch unlock without entering your security PIN every time.
          </Text>

          <View style={styles.settingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.settingLabel}>Enable {biometricType} Login</Text>
              <Text style={styles.settingSubLabel}>
                {!isBiometricSupported
                  ? 'Hardware not available on this device'
                  : !isBiometricEnrolled
                  ? 'No biometric credentials enrolled in device settings'
                  : isBiometricEnabled
                  ? `Active • ${biometricType} verified on this device`
                  : 'Disabled • Tap toggle to enroll'}
              </Text>
            </View>

            {isBioToggling ? (
              <ActivityIndicator size="small" color={Palette.emerald} />
            ) : (
              <Switch
                value={isBiometricEnabled && isBiometricSupported && isBiometricEnrolled}
                onValueChange={handleToggleBiometrics}
                disabled={!isBiometricSupported || !isBiometricEnrolled || isBioToggling}
                trackColor={{ false: '#1E293B', true: Palette.emerald }}
                thumbColor="#FFFFFF"
              />
            )}
          </View>
        </View>

        {/* PIN MANAGEMENT (SECTION 6) */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderWithIcon}>
            <Ionicons name="keypad-outline" size={20} color={Palette.emerald} />
            <Text style={styles.sectionHeaderTitle}>SECURITY PIN CREDENTIALS</Text>
          </View>
          <Text style={styles.sectionDesc}>
            The 4-digit security PIN is hashed using BCrypt on the PostgreSQL backend.
          </Text>

          <TouchableOpacity
            style={styles.actionBtnOutline}
            onPress={() => {
              setPinError(null);
              setPinModalVisible(true);
            }}
            activeOpacity={0.75}
          >
            <Ionicons name="key-outline" size={16} color={Palette.emerald} />
            <Text style={styles.actionBtnOutlineText}>Change Security PIN</Text>
            <Ionicons name="chevron-forward" size={16} color="#64748B" />
          </TouchableOpacity>
        </View>

        {/* CORPORATE PAYMENT COORDINATES */}
        <View style={styles.sectionCard}>
          <View style={styles.coordHeader}>
            <View>
              <Text style={styles.sectionHeaderTitle}>SHRESTHA SERVICES BANK DETAILS</Text>
              <Text style={styles.sectionDesc}>
                Attached automatically to client payment notices & receipts.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.copyBtn}
              onPress={copyBankDetails}
              activeOpacity={0.7}
            >
              <Ionicons
                name={copiedAccount ? 'checkmark' : 'copy-outline'}
                size={15}
                color={copiedAccount ? '#10B981' : '#94A3B8'}
              />
              <Text style={[styles.copyBtnText, copiedAccount && { color: '#10B981' }]}>
                {copiedAccount ? 'Copied' : 'Copy'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.bankDetailTable}>
            <View style={styles.bankRow}>
              <Text style={styles.bankLabel}>Bank Name:</Text>
              <Text style={styles.bankValue}>{CONFIG.PAYMENT_INFO.BANK_NAME}</Text>
            </View>
            <View style={styles.bankRow}>
              <Text style={styles.bankLabel}>Account Name:</Text>
              <Text style={styles.bankValue}>{CONFIG.PAYMENT_INFO.ACCOUNT_NAME}</Text>
            </View>
            <View style={styles.bankRow}>
              <Text style={styles.bankLabel}>Account Number:</Text>
              <Text style={[styles.bankValue, { color: '#10B981', fontWeight: '800' }]}>
                {CONFIG.PAYMENT_INFO.ACCOUNT_NUMBER}
              </Text>
            </View>
            <View style={styles.bankRow}>
              <Text style={styles.bankLabel}>Branch:</Text>
              <Text style={styles.bankValue}>{CONFIG.PAYMENT_INFO.BRANCH}</Text>
            </View>
            <View style={[styles.bankRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.bankLabel}>eSewa / Khalti ID:</Text>
              <Text style={[styles.bankValue, { color: '#818CF8', fontWeight: '800' }]}>
                {CONFIG.PAYMENT_INFO.ESEWA_ID}
              </Text>
            </View>
          </View>
        </View>

        {/* AUDIT LOG TRAIL (SECTION 12 & 13) */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderWithIcon}>
            <Ionicons name="document-text-outline" size={20} color={Palette.emerald} />
            <Text style={styles.sectionHeaderTitle}>POSTGRESQL AUDIT LOG TRAIL</Text>
          </View>
          <Text style={styles.sectionDesc}>
            {isAdmin
              ? 'Real-time security events and transactions recorded in PostgreSQL.'
              : 'Audit log access is restricted to Executive Handlers (ROLE_OFFICE_ADMIN).'}
          </Text>

          {isAdmin ? (
            <View style={styles.auditList}>
              {auditLogs.slice(0, 8).map(log => (
                <View key={log.id} style={styles.auditRow}>
                  <View style={styles.auditDot} />
                  <View style={{ flex: 1 }}>
                    <View style={styles.auditHeaderRow}>
                      <Text style={styles.auditAction}>{log.action}</Text>
                      <Text style={styles.auditTime}>
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                    <Text style={styles.auditDetails} numberOfLines={2}>{log.details}</Text>
                    <Text style={styles.auditMeta}>by {log.username} • {log.ipAddress}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.restrictedNotice}>
              <Ionicons name="lock-closed" size={16} color="#94A3B8" />
              <Text style={styles.restrictedNoticeText}>
                Restricted to Office Admin accounts
              </Text>
            </View>
          )}
        </View>

        {/* SIGN OUT BUTTON */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={18} color="#EF4444" />
          <Text style={styles.logoutBtnText}>Lock Vault & Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* CHANGE PIN MODAL */}
      <Modal
        visible={pinModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPinModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Update Security PIN</Text>
            <Text style={styles.modalBody}>
              Enter your current PIN (if set) and your new 4-digit code.
            </Text>

            {pinError && (
              <View style={styles.modalErrorBanner}>
                <Ionicons name="alert-circle" size={16} color="#EF4444" />
                <Text style={styles.modalErrorText}>{pinError}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Current Security PIN (Optional)</Text>
              <TextInput
                style={styles.modalInput}
                value={oldPin}
                onChangeText={setOldPin}
                placeholder="Current PIN"
                placeholderTextColor="#64748B"
                keyboardType="numeric"
                maxLength={6}
                secureTextEntry
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>New Security PIN (4-6 Digits)</Text>
              <TextInput
                style={styles.modalInput}
                value={newPin}
                onChangeText={setNewPin}
                placeholder="New PIN"
                placeholderTextColor="#64748B"
                keyboardType="numeric"
                maxLength={6}
                secureTextEntry
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Confirm New Security PIN</Text>
              <TextInput
                style={styles.modalInput}
                value={confirmPin}
                onChangeText={setConfirmPin}
                placeholder="Confirm New PIN"
                placeholderTextColor="#64748B"
                keyboardType="numeric"
                maxLength={6}
                secureTextEntry
              />
            </View>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setPinModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleChangePinSubmit}
                disabled={isPinSubmitting}
              >
                {isPinSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Save PIN</Text>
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
  safeArea: {
    flex: 1,
    backgroundColor: Design.color.canvas,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  vaultSecurityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Design.color.surface,
    borderRadius: Design.radius.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Design.color.border,
  },
  vaultIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  vaultTextWrap: {
    flex: 1,
  },
  vaultTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  vaultSubtitle: {
    color: '#6EE7B7',
    fontSize: 12,
    marginTop: 2,
  },
  instantLockBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1B2433',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2A374D',
    gap: 6,
  },
  instantLockText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Design.color.surface,
    borderRadius: Design.radius.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Design.color.border,
  },
  userAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1B2433',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
    borderWidth: 1,
    borderColor: '#2A374D',
  },
  userName: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  userEmail: {
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 2,
  },
  rolePillWrap: {
    marginTop: 6,
  },
  rolePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  rolePillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  sectionCard: {
    backgroundColor: Design.color.surface,
    borderRadius: Design.radius.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Design.color.border,
  },
  cardHeaderWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  sectionHeaderTitle: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  sectionDesc: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 14,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
  },
  settingLabel: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
  settingSubLabel: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  actionBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1B2433',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A374D',
  },
  actionBtnOutlineText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    marginLeft: 10,
  },
  coordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1B2433',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2A374D',
    gap: 4,
  },
  copyBtnText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  bankDetailTable: {
    marginTop: 8,
    backgroundColor: Design.color.canvas,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Design.color.border,
  },
  bankRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  bankLabel: {
    color: '#94A3B8',
    fontSize: 12,
  },
  bankValue: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '600',
  },
  auditList: {
    marginTop: 4,
  },
  auditRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  auditDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
    marginTop: 5,
    marginRight: 10,
  },
  auditHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  auditAction: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  auditTime: {
    color: '#64748B',
    fontSize: 11,
  },
  auditDetails: {
    color: '#94A3B8',
    fontSize: 11,
    lineHeight: 16,
  },
  auditMeta: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 2,
  },
  restrictedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: Design.color.canvas,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Design.color.border,
  },
  restrictedNoticeText: {
    color: '#94A3B8',
    fontSize: 12,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
    marginTop: 8,
    marginBottom: 20,
  },
  logoutBtnText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Design.color.surface,
    borderRadius: Design.radius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: Design.color.borderStrong,
  },
  modalTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  modalBody: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 16,
  },
  modalErrorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  modalErrorText: {
    color: '#FCA5A5',
    fontSize: 12,
    flex: 1,
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  modalInput: {
    backgroundColor: Design.color.canvas,
    borderWidth: 1,
    borderColor: Design.color.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: Design.color.text,
    fontSize: 13,
    letterSpacing: 1.2,
  },
  modalButtonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  modalCancelText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  modalSaveBtn: {
    backgroundColor: Design.color.primary,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
