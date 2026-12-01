import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Animated,
  ActivityIndicator,
  Platform,
  Vibration,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { authApi } from '@/services/api';
import { BachatBrandMark, BachatHeroLogo } from '@/components/BachatLogoIllustration';
import { Design } from '@/constants/Design';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const KEYPAD_WIDTH = Math.min(Math.max(SCREEN_WIDTH - 72, 240), 276);
const KEYPAD_BUTTON_SIZE = Math.min(64, Math.floor((KEYPAD_WIDTH - 24) / 3));

// Premium Color Tokens
const COLORS = {
  bg: Design.color.canvas,
  surface: Design.color.surface,
  surfaceElevated: Design.color.elevated,
  border: Design.color.border,
  borderLight: Design.color.borderStrong,
  emerald: Design.color.primary,
  mint: Design.color.mint,
  indigo: Design.color.info,
  textPrimary: Design.color.text,
  textSecondary: Design.color.textSecondary,
  textMuted: Design.color.textMuted,
  error: Design.color.error,
  warning: Design.color.warning,
};

export const AuthGate: React.FC = () => {
  const {
    user,
    unlockWithPin,
    loginWithCredentials,
    registerWithCredentials,
    loginWithBiometrics,
    continueWithBiometricsForgotPin,
    resetPinWithPassword,
    isBiometricSupported,
    isBiometricEnrolled,
    isBiometricEnabled,
    biometricType,
  } = useAuth();
  const { colors, t, themeMode } = usePreferences();

  const [authMode, setAuthMode] = useState<'PIN' | 'CREDENTIALS'>('PIN');
  const [isRegister, setIsRegister] = useState<boolean>(false);

  // Registration form
  const [regFullName, setRegFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regPin, setRegPin] = useState('');
  const [regConfirmPin, setRegConfirmPin] = useState('');

  // Credentials login
  const [username, setUsername] = useState(user?.username || 'samartha.shrestha@gmail.com');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // PIN state
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [credError, setCredError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals
  const [showForgotPinModal, setShowForgotPinModal] = useState(false);
  const [showResetPinModal, setShowResetPinModal] = useState(false);
  const [resetPinPass, setResetPinPass] = useState('');
  const [resetPinNew, setResetPinNew] = useState('');
  const [resetPinConfirm, setResetPinConfirm] = useState('');
  const [resetPinError, setResetPinError] = useState<string | null>(null);

  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [forgotStep, setForgotStep] = useState<1 | 2>(1);
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);

  // Animation Values
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (user?.username) {
      setUsername(user.username);
    }
  }, [user?.username]);

  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const anim = Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: useNative }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.015, duration: 4000, useNativeDriver: useNative }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 4000, useNativeDriver: useNative }),
        ])
      ),
    ]);
    anim.start();
    return () => anim.stop();
  }, []);

  const triggerShake = () => {
    if (Platform.OS !== 'web') {
      try {
        Vibration.vibrate(80);
      } catch (e) {}
    }
    const useNative = Platform.OS !== 'web';
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 12, duration: 50, useNativeDriver: useNative }),
      Animated.timing(shakeAnim, { toValue: -12, duration: 50, useNativeDriver: useNative }),
      Animated.timing(shakeAnim, { toValue: 8, duration: 50, useNativeDriver: useNative }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 50, useNativeDriver: useNative }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: useNative }),
    ]).start();
  };

  // PIN Keypad Handling
  const handleKeyPress = async (digit: string) => {
    if (isSubmitting) return;
    setPinError(null);
    setCredError(null);
    if (pin.length < 4) {
      const nextPin = pin + digit;
      setPin(nextPin);

      if (nextPin.length === 4) {
        setIsSubmitting(true);
        const targetUser = user?.username || username;
        const result = await unlockWithPin(nextPin, targetUser);
        setIsSubmitting(false);

        if (!result.success) {
          triggerShake();
          setPinError(result.message || 'Incorrect Security PIN');
          setPin('');
        }
      }
    }
  };

  const handleDelete = () => {
    if (isSubmitting) return;
    setPinError(null);
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
    }
  };

  // Credentials Submit
  const handleCredentialsSubmit = async () => {
    setCredError(null);
    if (!username.trim() || !password.trim()) {
      setCredError('Please enter both corporate email and password.');
      triggerShake();
      return;
    }

    setIsSubmitting(true);
    const result = await loginWithCredentials(username.trim(), password);
    setIsSubmitting(false);

    if (!result.success) {
      triggerShake();
      setCredError(result.message || 'Invalid email or password.');
    }
  };

  // Complete Registration Submit
  const handleRegisterSubmit = async () => {
    setCredError(null);
    if (!regFullName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setCredError('Please fill in all mandatory fields.');
      triggerShake();
      return;
    }
    if (regPassword.length < 6) {
      setCredError('Password must contain at least 6 characters.');
      triggerShake();
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setCredError('Passwords do not match.');
      triggerShake();
      return;
    }
    if (regPin.trim() && (regPin.length < 4 || regPin.length > 6)) {
      setCredError('Security PIN must be between 4 and 6 digits.');
      triggerShake();
      return;
    }
    if (regPin.trim() && regPin !== regConfirmPin) {
      setCredError('Security PIN confirmation does not match.');
      triggerShake();
      return;
    }

    setIsSubmitting(true);
    const result = await registerWithCredentials({
      fullName: regFullName.trim(),
      username: regEmail.trim(),
      password: regPassword,
      securityPin: regPin.trim() || undefined,
    });
    setIsSubmitting(false);

    if (!result.success) {
      triggerShake();
      setCredError(result.message || 'Account registration failed.');
    }
  };

  // Biometric Direct Login
  const handleBiometricPress = async () => {
    setPinError(null);
    setIsSubmitting(true);
    const res = await loginWithBiometrics();
    setIsSubmitting(false);
    if (!res.success) {
      triggerShake();
      setPinError(res.message || 'Biometric authentication was not completed.');
    }
  };

  // Forgot PIN -> Continue with Biometrics (Section 8 Flow)
  const handleContinueWithBiometrics = async () => {
    setShowForgotPinModal(false);
    setIsSubmitting(true);
    const res = await continueWithBiometricsForgotPin();
    setIsSubmitting(false);
    if (!res.success) {
      triggerShake();
      setPinError(res.message || 'Biometric unlock failed.');
    }
  };

  // Reset PIN Form Submit
  const handleResetPinSubmit = async () => {
    setResetPinError(null);
    if (!resetPinPass.trim() || !resetPinNew.trim()) {
      setResetPinError('Password and new PIN are required.');
      return;
    }
    if (resetPinNew.length < 4 || resetPinNew.length > 6) {
      setResetPinError('PIN must be 4 to 6 digits.');
      return;
    }
    if (resetPinNew !== resetPinConfirm) {
      setResetPinError('New PIN confirmation does not match.');
      return;
    }

    setIsSubmitting(true);
    const res = await resetPinWithPassword(resetPinPass, resetPinNew, username);
    setIsSubmitting(false);

    if (res.success) {
      setShowResetPinModal(false);
      setSuccessMsg('Security PIN reset successfully. You are now logged in.');
    } else {
      setResetPinError(res.message || 'Identity verification failed.');
    }
  };

  // Forgot Password Submit
  const handleForgotPasswordRequest = async () => {
    setForgotMsg(null);
    if (!forgotEmail.trim()) {
      setForgotMsg('Please enter your corporate email.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.forgotPassword(forgotEmail.trim());
      setIsSubmitting(false);
      setForgotStep(2);
      setForgotMsg(res.message || 'Verification code dispatched.');
    } catch (e: any) {
      setIsSubmitting(false);
      setForgotMsg(e?.message || 'Error generating reset code.');
    }
  };

  const handleResetPasswordSubmit = async () => {
    if (!forgotOtp.trim() || !forgotNewPass.trim()) {
      setForgotMsg('Please enter both OTP code and new password.');
      return;
    }
    if (forgotNewPass.length < 6) {
      setForgotMsg('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.resetPassword(forgotOtp.trim(), forgotNewPass);
      setIsSubmitting(false);
      setShowForgotPasswordModal(false);
      setSuccessMsg(res.message || 'Password reset successfully. Sign in with your new password.');
      setAuthMode('CREDENTIALS');
      setIsRegister(false);
    } catch (e: any) {
      setIsSubmitting(false);
      setForgotMsg(e?.message || 'Invalid or expired OTP code.');
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.canvas }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Centered Brand Header */}
          <View style={styles.topBarCentered}>
            <View style={styles.brandTitleRow}>
              <BachatBrandMark isDark={themeMode === 'dark'} size={30} />
              <Text style={[styles.appName, { color: colors.text }]}>Bachat</Text>
            </View>
            <Text style={[styles.appTagline, { color: colors.textSecondary }]}>{t('appTagline')}</Text>
          </View>

          {/* Bachat Hero Growth Logo Illustration */}
          <Animated.View
            style={[
              styles.heroLogoContainer,
              {
                opacity: fadeAnim,
                transform: [
                  { scale: pulseAnim },
                  { translateX: shakeAnim },
                ],
              },
            ]}
          >
            <BachatHeroLogo isDark={themeMode === 'dark'} width={240} height={152} />
          </Animated.View>

          {/* Mode Switcher Tabs */}
          <View style={[styles.authModeTabs, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TouchableOpacity
              style={[styles.authTab, authMode === 'PIN' && { backgroundColor: colors.elevated }]}
              onPress={() => {
                setAuthMode('PIN');
                setPinError(null);
                setCredError(null);
              }}
              activeOpacity={0.8}
            >
              <Ionicons
                name="keypad"
                size={16}
                color={authMode === 'PIN' ? colors.text : colors.textMuted}
              />
              <Text style={[styles.authTabText, { color: authMode === 'PIN' ? colors.text : colors.textMuted }]}>
                {t('quickPin')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.authTab, authMode === 'CREDENTIALS' && { backgroundColor: colors.elevated }]}
              onPress={() => {
                setAuthMode('CREDENTIALS');
                setPinError(null);
                setCredError(null);
              }}
              activeOpacity={0.8}
            >
              <Ionicons
                name="person"
                size={16}
                color={authMode === 'CREDENTIALS' ? colors.text : colors.textMuted}
              />
              <Text style={[styles.authTabText, { color: authMode === 'CREDENTIALS' ? colors.text : colors.textMuted }]}>
                {t('passwordSignIn')}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Feedback Banners */}
          {successMsg && (
            <View style={styles.successBanner}>
              <Ionicons name="checkmark-circle" size={16} color={COLORS.mint} />
              <Text style={styles.successBannerText}>{successMsg}</Text>
            </View>
          )}

          {pinError && authMode === 'PIN' && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={16} color={COLORS.error} />
              <Text style={styles.errorBannerText}>{pinError}</Text>
            </View>
          )}

          {credError && authMode === 'CREDENTIALS' && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={16} color={COLORS.error} />
              <Text style={styles.errorBannerText}>{credError}</Text>
            </View>
          )}

          {/* ============================================================= */}
          {/* AUTH MODE 1: QUICK PIN AUTHENTICATION                         */}
          {/* ============================================================= */}
          {authMode === 'PIN' && (
            <View style={styles.pinSection}>
              <Text style={[styles.pinInstruction, { color: colors.text }]}>{t('enterPin')}</Text>
              <Text style={[styles.pinSubInstruction, { color: colors.textSecondary }]}>
                {t('signedInAs')} {user?.username || username || 'Samartha Shrestha'}
              </Text>

              {/* PIN Dot Indicators or Loading State */}
              {isSubmitting ? (
                <View style={[styles.pinDotsRow, { height: 14, alignItems: 'center' }]}>
                  <ActivityIndicator size="small" color={colors.text} />
                </View>
              ) : (
                <View style={styles.pinDotsRow}>
                  {[0, 1, 2, 3].map(idx => {
                    const filled = pin.length > idx;
                    return (
                      <View
                        key={idx}
                        style={[
                          styles.pinDot,
                          { borderColor: colors.borderStrong },
                          filled && { backgroundColor: colors.text, borderColor: colors.text },
                          pinError ? styles.pinDotError : null,
                        ]}
                      />
                    );
                  })}
                </View>
              )}

              {/* PIN Keypad Grid with Sub-letters */}
              <View style={styles.keypad}>
                {[
                  [
                    { d: '1', sub: '' },
                    { d: '2', sub: 'A B C' },
                    { d: '3', sub: 'D E F' },
                  ],
                  [
                    { d: '4', sub: 'G H I' },
                    { d: '5', sub: 'J K L' },
                    { d: '6', sub: 'M N O' },
                  ],
                  [
                    { d: '7', sub: 'P Q R S' },
                    { d: '8', sub: 'T U V' },
                    { d: '9', sub: 'W X Y Z' },
                  ],
                ].map((row, rIdx) => (
                  <View key={rIdx} style={styles.keypadRow}>
                    {row.map(item => (
                      <TouchableOpacity
                        key={item.d}
                        style={[styles.keypadBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                        onPress={() => handleKeyPress(item.d)}
                        activeOpacity={0.65}
                      >
                        <Text style={[styles.keypadNum, { color: colors.text }]}>{item.d}</Text>
                        {item.sub ? (
                          <Text style={[styles.keypadLetters, { color: colors.textMuted }]}>{item.sub}</Text>
                        ) : null}
                      </TouchableOpacity>
                    ))}
                  </View>
                ))}

                {/* Bottom Keypad Row: Biometrics / 0 / Delete */}
                <View style={styles.keypadRow}>
                  {/* Biometric Button */}
                  <TouchableOpacity
                    style={[
                      styles.keypadBtn,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                      (!isBiometricSupported || !isBiometricEnrolled) && { opacity: 0.35 },
                    ]}
                    onPress={handleBiometricPress}
                    disabled={!isBiometricSupported || !isBiometricEnrolled}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={biometricType === 'Face ID' ? 'scan' : 'finger-print'}
                      size={26}
                      color={colors.success}
                    />
                  </TouchableOpacity>

                  {/* Digit 0 */}
                  <TouchableOpacity
                    style={[styles.keypadBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    onPress={() => handleKeyPress('0')}
                    activeOpacity={0.65}
                  >
                    <Text style={[styles.keypadNum, { color: colors.text }]}>0</Text>
                    <Text style={[styles.keypadLetters, { color: colors.textMuted }]}>+</Text>
                  </TouchableOpacity>

                  {/* Backspace Delete */}
                  <TouchableOpacity
                    style={[styles.keypadBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                    onPress={handleDelete}
                    activeOpacity={0.65}
                  >
                    <Ionicons name="backspace-outline" size={22} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Forgot Security PIN Action Link */}
              <TouchableOpacity
                style={styles.forgotPinLink}
                onPress={() => setShowForgotPinModal(true)}
                activeOpacity={0.7}
              >
                <Text style={[styles.forgotPinText, { color: colors.textSecondary }]}>{t('forgotPinLink')}</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ============================================================= */}
          {/* AUTH MODE 2: CORPORATE CREDENTIALS & ACCOUNT CREATION        */}
          {/* ============================================================= */}
          {authMode === 'CREDENTIALS' && (
            <View style={styles.credSection}>
              {/* Sign In vs Create Account Sub-toggle */}
              <View style={[styles.subToggleContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <TouchableOpacity
                  style={[
                    styles.subToggleBtn,
                    !isRegister && [styles.subToggleBtnActive, { backgroundColor: colors.elevated }],
                  ]}
                  onPress={() => {
                    setIsRegister(false);
                    setCredError(null);
                  }}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.subToggleText,
                      { color: colors.textMuted },
                      !isRegister && [styles.subToggleTextActive, { color: colors.text }],
                    ]}
                  >
                    {t('signInTab')}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.subToggleBtn,
                    isRegister && [styles.subToggleBtnActive, { backgroundColor: colors.elevated }],
                  ]}
                  onPress={() => {
                    setIsRegister(true);
                    setCredError(null);
                  }}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.subToggleText,
                      { color: colors.textMuted },
                      isRegister && [styles.subToggleTextActive, { color: colors.text }],
                    ]}
                  >
                    {t('createAccountTab')}
                  </Text>
                </TouchableOpacity>
              </View>

              {!isRegister ? (
                /* Sign In Form */
                <View style={[styles.formContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.formTitle, { color: colors.text }]}>{t('corporateSignIn')}</Text>
                  <Text style={[styles.formSubtitle, { color: colors.textSecondary }]}>
                    {t('corporateSignInSub')}
                  </Text>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('corporateEmail')}</Text>
                    <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                      <Ionicons name="mail-outline" size={18} color={colors.textSecondary} />
                      <TextInput
                        style={[styles.textInput, { color: colors.text }]}
                        value={username}
                        onChangeText={setUsername}
                        placeholder="samartha.shrestha@gmail.com"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="none"
                        keyboardType="email-address"
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('passwordLabel')}</Text>
                      <TouchableOpacity
                        onPress={() => {
                          setForgotEmail(username);
                          setShowForgotPasswordModal(true);
                        }}
                      >
                        <Text style={[styles.forgotPassText, { color: colors.textSecondary }]}>{t('forgotPasswordLink')}</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                      <Ionicons name="key-outline" size={18} color={colors.textSecondary} />
                      <TextInput
                        style={[styles.textInput, { color: colors.text }]}
                        value={password}
                        onChangeText={setPassword}
                        placeholder="••••••••••••"
                        placeholderTextColor={colors.textMuted}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                      />
                      <TouchableOpacity
                        onPress={() => setShowPassword(!showPassword)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                          size={20}
                          color={colors.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryActionBtn, { backgroundColor: colors.actionPrimary }, isSubmitting && { opacity: 0.7 }]}
                    onPress={handleCredentialsSubmit}
                    disabled={isSubmitting}
                    activeOpacity={0.85}
                  >
                    <View style={styles.primaryGradient}>
                      {isSubmitting ? (
                        <ActivityIndicator size="small" color={colors.actionPrimaryText} />
                      ) : (
                        <>
                          <Text style={[styles.primaryActionBtnText, { color: colors.actionPrimaryText }]}>{t('signInBtn')}</Text>
                          <Ionicons name="arrow-forward" size={18} color={colors.actionPrimaryText} />
                        </>
                      )}
                    </View>
                  </TouchableOpacity>
                </View>
              ) : (
                /* Registration Form */
                <View style={[styles.formContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <Text style={[styles.formTitle, { color: colors.text }]}>{t('createCorporateAccount')}</Text>
                  <Text style={[styles.formSubtitle, { color: colors.textSecondary }]}>
                    {t('createAccountSub')}
                  </Text>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('fullLegalName')}</Text>
                    <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                      <Ionicons name="person-outline" size={18} color={colors.textSecondary} />
                      <TextInput
                        style={[styles.textInput, { color: colors.text }]}
                        value={regFullName}
                        onChangeText={setRegFullName}
                        placeholder="Samartha Shrestha"
                        placeholderTextColor={colors.textMuted}
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('corporateEmail')}</Text>
                    <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                      <Ionicons name="mail-outline" size={18} color={colors.textSecondary} />
                      <TextInput
                        style={[styles.textInput, { color: colors.text }]}
                        value={regEmail}
                        onChangeText={setRegEmail}
                        placeholder="samartha.shrestha@gmail.com"
                        placeholderTextColor={colors.textMuted}
                        autoCapitalize="none"
                        keyboardType="email-address"
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('passwordMin6')}</Text>
                    <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                      <Ionicons name="key-outline" size={18} color={colors.textSecondary} />
                      <TextInput
                        style={[styles.textInput, { color: colors.text }]}
                        value={regPassword}
                        onChangeText={setRegPassword}
                        placeholder="••••••••••••"
                        placeholderTextColor={colors.textMuted}
                        secureTextEntry
                        autoCapitalize="none"
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('confirmPassword')}</Text>
                    <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                      <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} />
                      <TextInput
                        style={[styles.textInput, { color: colors.text }]}
                        value={regConfirmPassword}
                        onChangeText={setRegConfirmPassword}
                        placeholder="••••••••••••"
                        placeholderTextColor={colors.textMuted}
                        secureTextEntry
                        autoCapitalize="none"
                      />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('pinRange')}</Text>
                      <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                        <Ionicons name="keypad-outline" size={18} color={colors.textSecondary} />
                        <TextInput
                          style={[styles.textInput, { color: colors.text }]}
                          value={regPin}
                          onChangeText={setRegPin}
                          placeholder="1234"
                          placeholderTextColor={colors.textMuted}
                          keyboardType="numeric"
                          maxLength={6}
                          secureTextEntry
                        />
                      </View>
                    </View>

                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('confirmPin')}</Text>
                      <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                        <Ionicons name="shield-outline" size={18} color={colors.textSecondary} />
                        <TextInput
                          style={[styles.textInput, { color: colors.text }]}
                          value={regConfirmPin}
                          onChangeText={setRegConfirmPin}
                          placeholder="1234"
                          placeholderTextColor={colors.textMuted}
                          keyboardType="numeric"
                          maxLength={6}
                          secureTextEntry
                        />
                      </View>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryActionBtn, { backgroundColor: colors.actionPrimary }, isSubmitting && { opacity: 0.7 }]}
                    onPress={handleRegisterSubmit}
                    disabled={isSubmitting}
                    activeOpacity={0.85}
                  >
                    <View style={styles.primaryGradient}>
                      {isSubmitting ? (
                        <ActivityIndicator size="small" color={colors.actionPrimaryText} />
                      ) : (
                        <>
                          <Text style={[styles.primaryActionBtnText, { color: colors.actionPrimaryText }]}>{t('createAccountBtn')}</Text>
                          <Ionicons name="checkmark-circle-outline" size={18} color={colors.actionPrimaryText} />
                        </>
                      )}
                    </View>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Footer Indicator */}
          <View style={[styles.footerNote, { borderTopColor: colors.border, justifyContent: 'center' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <Ionicons name="lock-closed" size={13} color={colors.mint} />
              <Text style={[styles.footerNoteText, { color: colors.textMuted }]} numberOfLines={1}>
                {t('footerEncrypted')}
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ============================================================= */}
      {/* MODAL: FORGOT SECURITY PIN (SECTION 8 EXACT REQUIRED FLOW)     */}
      {/* ============================================================= */}
      <Modal
        visible={showForgotPinModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowForgotPinModal(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalContainer, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
            <View style={[styles.modalIconWrap, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}>
              <Ionicons name="finger-print" size={30} color={colors.text} />
            </View>

            <Text style={[styles.modalTitle, { color: colors.text }]}>{t('forgotPinTitle')}</Text>
            <Text style={[styles.modalBody, { color: colors.textSecondary }]}>
              {t('forgotPinBody')}
            </Text>

            <View style={styles.modalButtons}>
              {/* Option 1: Continue with Biometrics */}
              <TouchableOpacity
                style={[styles.modalActionPrimary, { backgroundColor: colors.actionPrimary }]}
                onPress={handleContinueWithBiometrics}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={biometricType === 'Face ID' ? 'scan' : 'finger-print'}
                  size={18}
                  color={colors.actionPrimaryText}
                />
                <Text style={[styles.modalActionPrimaryText, { color: colors.actionPrimaryText }]}>
                  {t('continueWith')} {biometricType}
                </Text>
              </TouchableOpacity>

              {/* Option 2: Reset Security PIN */}
              <TouchableOpacity
                style={[styles.modalActionSecondary, { backgroundColor: colors.elevated, borderColor: colors.border }]}
                onPress={() => {
                  setShowForgotPinModal(false);
                  setShowResetPinModal(true);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="key-outline" size={18} color={colors.text} />
                <Text style={[styles.modalActionSecondaryText, { color: colors.text }]}>{t('resetPinAction')}</Text>
              </TouchableOpacity>

              {/* Option 3: Cancel */}
              <TouchableOpacity
                style={styles.modalActionCancel}
                onPress={() => setShowForgotPinModal(false)}
                activeOpacity={0.8}
              >
                <Text style={[styles.modalActionCancelText, { color: colors.textMuted }]}>{t('cancel')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ============================================================= */}
      {/* MODAL: RESET SECURITY PIN WITH CORPORATE PASSWORD             */}
      {/* ============================================================= */}
      <Modal
        visible={showResetPinModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowResetPinModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
        >
          <View style={[styles.modalContainer, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{t('resetPinAction')}</Text>
            <Text style={[styles.modalBody, { color: colors.textSecondary }]}>
              Verify your corporate password to assign a new 4-digit security PIN.
            </Text>

            {resetPinError && (
              <View style={[styles.errorBanner, { backgroundColor: colors.dangerWash, borderColor: colors.error }]}>
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <Text style={[styles.errorBannerText, { color: colors.error }]}>{resetPinError}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('passwordLabel')}</Text>
              <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                <Ionicons name="key-outline" size={16} color={colors.textSecondary} />
                <TextInput
                  style={[styles.textInput, { color: colors.text }]}
                  value={resetPinPass}
                  onChangeText={setResetPinPass}
                  placeholder="••••••••••••"
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('pinRange')}</Text>
              <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                <Ionicons name="keypad-outline" size={16} color={colors.textSecondary} />
                <TextInput
                  style={[styles.textInput, { color: colors.text }]}
                  value={resetPinNew}
                  onChangeText={setResetPinNew}
                  placeholder="1234"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  maxLength={6}
                  secureTextEntry
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('confirmPin')}</Text>
              <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                <Ionicons name="shield-outline" size={16} color={colors.textSecondary} />
                <TextInput
                  style={[styles.textInput, { color: colors.text }]}
                  value={resetPinConfirm}
                  onChangeText={setResetPinConfirm}
                  placeholder="1234"
                  placeholderTextColor={colors.textMuted}
                  keyboardType="numeric"
                  maxLength={6}
                  secureTextEntry
                />
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalActionPrimary, { backgroundColor: colors.actionPrimary }]}
                onPress={handleResetPinSubmit}
                disabled={isSubmitting}
                activeOpacity={0.8}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={colors.actionPrimaryText} />
                ) : (
                  <Text style={[styles.modalActionPrimaryText, { color: colors.actionPrimaryText }]}>Save New PIN</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalActionCancel}
                onPress={() => setShowResetPinModal(false)}
                activeOpacity={0.8}
              >
                <Text style={[styles.modalActionCancelText, { color: colors.textMuted }]}>{t('cancel')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================= */}
      {/* MODAL: FORGOT PASSWORD FLOW (SECTION 9)                       */}
      {/* ============================================================= */}
      <Modal
        visible={showForgotPasswordModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowForgotPasswordModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
        >
          <View style={[styles.modalContainer, { backgroundColor: colors.surface, borderColor: colors.borderStrong }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{t('passwordRecoveryTitle')}</Text>
            <Text style={[styles.modalBody, { color: colors.textSecondary }]}>
              {forgotStep === 1
                ? 'Enter your corporate email to generate a secure recovery verification code.'
                : 'Enter the 6-digit verification code and set your new password.'}
            </Text>

            {forgotMsg && (
              <View style={[styles.successBanner, { backgroundColor: colors.primaryWash, borderColor: colors.primary, marginBottom: 16 }]}>
                <Ionicons name="information-circle" size={16} color={colors.mint} />
                <Text style={[styles.successBannerText, { color: colors.mint }]}>{forgotMsg}</Text>
              </View>
            )}

            {forgotStep === 1 ? (
              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{t('corporateEmail')}</Text>
                <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                  <Ionicons name="mail-outline" size={16} color={colors.textSecondary} />
                  <TextInput
                    style={[styles.textInput, { color: colors.text }]}
                    value={forgotEmail}
                    onChangeText={setForgotEmail}
                    placeholder="user@shrestha.com"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
              </View>
            ) : (
              <>
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>6-Digit Verification Code</Text>
                  <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                    <Ionicons name="keypad-outline" size={16} color={colors.textSecondary} />
                    <TextInput
                      style={[styles.textInput, { color: colors.text }]}
                      value={forgotOtp}
                      onChangeText={setForgotOtp}
                      placeholder="123456"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="numeric"
                      maxLength={6}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>New Corporate Password</Text>
                  <View style={[styles.inputFieldWrapper, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
                    <Ionicons name="key-outline" size={16} color={colors.textSecondary} />
                    <TextInput
                      style={[styles.textInput, { color: colors.text }]}
                      value={forgotNewPass}
                      onChangeText={setForgotNewPass}
                      placeholder="••••••••••••"
                      placeholderTextColor={colors.textMuted}
                      secureTextEntry
                      autoCapitalize="none"
                    />
                  </View>
                </View>
              </>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalActionPrimary, { backgroundColor: colors.actionPrimary }]}
                onPress={forgotStep === 1 ? handleForgotPasswordRequest : handleResetPasswordSubmit}
                disabled={isSubmitting}
                activeOpacity={0.8}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color={colors.actionPrimaryText} />
                ) : (
                  <Text style={[styles.modalActionPrimaryText, { color: colors.actionPrimaryText }]}>
                    {forgotStep === 1 ? 'Send Recovery Code' : 'Update Password'}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalActionCancel}
                onPress={() => {
                  setShowForgotPasswordModal(false);
                  setForgotStep(1);
                  setForgotMsg(null);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.modalActionCancelText, { color: colors.textMuted }]}>{t('cancel')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 40,
  },
  topBarCentered: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  appName: {
    color: COLORS.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  appTagline: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 4,
    textAlign: 'center',
  },
  heroLogoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },

  // 3D Realistic Card Styles
  card3DContainer: {
    marginVertical: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  financialCard: {
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    overflow: 'hidden',
    position: 'relative',
  },
  cardSheen: {
    position: 'absolute',
    top: 0,
    left: 40,
    width: 120,
    height: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    transform: [{ skewX: '-25deg' }],
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 26,
  },
  chipAndContactless: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  realEmvChip: {
    width: 40,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#D4AF37',
    borderWidth: 1,
    borderColor: '#F3E5AB',
    position: 'relative',
    overflow: 'hidden',
  },
  emvPadTopLeft: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 18,
    height: 12,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#996515',
  },
  emvPadTopRight: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 20,
    height: 12,
    borderBottomWidth: 1,
    borderColor: '#996515',
  },
  emvPadCenter: {
    position: 'absolute',
    top: 9,
    left: 11,
    width: 17,
    height: 11,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#996515',
  },
  emvPadBottomLeft: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 18,
    height: 12,
    borderRightWidth: 1,
    borderTopWidth: 1,
    borderColor: '#996515',
  },
  emvPadBottomRight: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 20,
    height: 12,
    borderTopWidth: 1,
    borderColor: '#996515',
  },
  contactlessWave: {
    transform: [{ rotate: '90deg' }],
  },
  cardBrandWatermark: {
    alignItems: 'flex-end',
  },
  cardBankTitle: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
  },
  cardBankSub: {
    color: '#D4AF37',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 1,
  },
  cardNumberContainer: {
    marginBottom: 24,
  },
  cardNumberText: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 3,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  cardLabel: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 2,
  },
  cardHolderName: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  cardExpiryText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  cardLogoCluster: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardLogoCircleLeft: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(239, 68, 68, 0.75)',
    marginRight: -8,
  },
  cardLogoCircleRight: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(245, 158, 11, 0.75)',
  },

  // Auth Mode Tabs
  authModeTabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 4,
    marginTop: 8,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  authTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 8,
  },
  authTabActive: {
    backgroundColor: COLORS.surfaceElevated,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  authTabText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  authTabTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },

  // Feedback Banners
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  successBannerText: {
    color: COLORS.mint,
    fontSize: 13,
    flex: 1,
    fontWeight: '500',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorBannerText: {
    color: '#FCA5A5',
    fontSize: 13,
    flex: 1,
    fontWeight: '500',
  },

  // PIN Section
  pinSection: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  pinInstruction: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 4,
  },
  pinSubInstruction: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 16,
  },
  pinDotsRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 22,
  },
  pinDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    backgroundColor: 'transparent',
  },
  pinDotFilled: {
    backgroundColor: COLORS.textPrimary,
    borderColor: COLORS.textPrimary,
  },
  pinDotError: {
    borderColor: COLORS.error,
    backgroundColor: 'rgba(239, 68, 68, 0.3)',
  },

  // Keypad
  keypad: {
    width: KEYPAD_WIDTH,
    gap: 14,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  keypadBtn: {
    width: KEYPAD_BUTTON_SIZE,
    height: KEYPAD_BUTTON_SIZE,
    borderRadius: KEYPAD_BUTTON_SIZE / 2,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  keypadNum: {
    color: COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '600',
  },
  keypadLetters: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 1,
  },
  forgotPinLink: {
    marginTop: 18,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  forgotPinText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },

  // Credentials & Forms
  credSection: {
    marginTop: 4,
  },
  subToggleContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  subToggleBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  subToggleBtnActive: {
    backgroundColor: COLORS.surfaceElevated,
  },
  subToggleText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  subToggleTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '700',
  },
  formContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  formTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  formSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginBottom: 18,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  inputFieldWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    height: 50,
    gap: 10,
  },
  textInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 15,
  },
  forgotPassText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  primaryActionBtn: {
    borderRadius: 12,
    backgroundColor: Design.color.actionPrimary,
    overflow: 'hidden',
    marginTop: 10,
  },
  primaryGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    gap: 8,
  },
  primaryActionBtnText: {
    color: Design.color.actionPrimaryText,
    fontSize: 15,
    fontWeight: '700',
  },

  // Footer Note
  footerNote: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 32,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerNoteText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1,
  },
  footerIpText: {
    color: COLORS.textMuted,
    fontSize: 11,
  },

  // Modal Styles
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
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  modalIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  modalTitle: {
    color: COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalBody: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 20,
  },
  modalButtons: {
    gap: 10,
    marginTop: 8,
  },
  modalActionPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Design.color.actionPrimary,
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  modalActionPrimaryText: {
    color: Design.color.actionPrimaryText,
    fontSize: 14,
    fontWeight: '700',
  },
  modalActionSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  modalActionSecondaryText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  modalActionCancel: {
    paddingVertical: 11,
    alignItems: 'center',
  },
  modalActionCancelText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
});
