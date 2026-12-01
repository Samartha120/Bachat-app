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
import { serverStorage, authApi } from '@/services/api';
import { getHostIp } from '@/constants/Config';
import { LinearGradient } from 'expo-linear-gradient';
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

  // Server IP Modal
  const [showServerModal, setShowServerModal] = useState(false);
  const [serverIpInput, setServerIpInput] = useState('');
  const [currentIp, setCurrentIp] = useState(getHostIp());

  // 3D Card Animation Values
  const cardTiltY = useRef(new Animated.Value(0)).current;
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (user?.username) {
      setUsername(user.username);
    }
  }, [user?.username]);

  useEffect(() => {
    serverStorage.getServerIp().then(saved => {
      if (saved) {
        setCurrentIp(saved);
        setServerIpInput(saved);
      } else {
        setServerIpInput(getHostIp());
      }
    });

    const useNative = Platform.OS !== 'web';
    const anim = Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: useNative }),
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.01, duration: 4000, useNativeDriver: useNative }),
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

  // 3D Card Tilt Interaction
  const handleCardPressIn = () => {
    Animated.spring(cardTiltY, {
      toValue: 1,
      friction: 6,
      tension: 100,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const handleCardPressOut = () => {
    Animated.spring(cardTiltY, {
      toValue: 0,
      friction: 6,
      tension: 100,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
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
      setCredError(result.message || 'Invalid handler credentials.');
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

  const cardRotateX = cardTiltY.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '8deg'],
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Bar with Server IP Setup */}
          <View style={styles.topBar}>
            <View style={styles.brandingHeader}>
              <Text style={styles.companyBadge}>SHRESTHA SERVICES</Text>
              <Text style={styles.appName}>Bachat</Text>
              <Text style={styles.appTagline}>Enterprise Financial Engine & Khata Ledger</Text>
            </View>

            <TouchableOpacity
              onPress={() => setShowServerModal(true)}
              style={styles.settingsCog}
              activeOpacity={0.7}
            >
              <Ionicons name="settings-sharp" size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Realistic 3D Interactive Financial Vault Card */}
          <Animated.View
            style={[
              styles.card3DContainer,
              {
                transform: [
                  { perspective: 800 },
                  { rotateX: cardRotateX },
                  { scale: pulseAnim },
                  { translateX: shakeAnim },
                ],
              },
            ]}
          >
            <TouchableOpacity
              activeOpacity={0.95}
              onPressIn={handleCardPressIn}
              onPressOut={handleCardPressOut}
            >
              <LinearGradient
                colors={['#172033', '#0F1626', '#090D18']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.financialCard}
              >
                {/* Metallic Sheen Line */}
                <View style={styles.cardSheen} />

                <View style={styles.cardHeaderRow}>
                  <View style={styles.chipAndContactless}>
                    {/* Realistic EMV Smart Chip */}
                    <View style={styles.realEmvChip}>
                      <View style={styles.emvPadTopLeft} />
                      <View style={styles.emvPadTopRight} />
                      <View style={styles.emvPadCenter} />
                      <View style={styles.emvPadBottomLeft} />
                      <View style={styles.emvPadBottomRight} />
                    </View>
                    <Ionicons name="radio-outline" size={18} color="rgba(248, 250, 252, 0.45)" style={styles.contactlessWave} />
                  </View>

                  <View style={styles.cardBrandWatermark}>
                    <Text style={styles.cardBankTitle}>SHRESTHA SERVICES</Text>
                    <Text style={styles.cardBankSub}>PRIVATE WEALTH</Text>
                  </View>
                </View>

                <View style={styles.cardNumberContainer}>
                  <Text style={styles.cardNumberText}>••••  ••••  ••••  8085</Text>
                </View>

                <View style={styles.cardFooterRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardLabel}>CARDHOLDER</Text>
                    <Text style={styles.cardHolderName} numberOfLines={1}>
                      {user?.fullName?.toUpperCase() || 'SAMARTHA SHRESTHA'}
                    </Text>
                  </View>

                  <View style={{ marginRight: 20 }}>
                    <Text style={styles.cardLabel}>EXPIRES</Text>
                    <Text style={styles.cardExpiryText}>08/29</Text>
                  </View>

                  <View style={styles.cardLogoCluster}>
                    <View style={styles.cardLogoCircleLeft} />
                    <View style={styles.cardLogoCircleRight} />
                  </View>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>

          {/* Mode Switcher Tabs */}
          <View style={styles.authModeTabs}>
            <TouchableOpacity
              style={[styles.authTab, authMode === 'PIN' && styles.authTabActive]}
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
                color={authMode === 'PIN' ? COLORS.mint : COLORS.textMuted}
              />
              <Text style={[styles.authTabText, authMode === 'PIN' && styles.authTabTextActive]}>
                Quick PIN
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.authTab, authMode === 'CREDENTIALS' && styles.authTabActive]}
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
                color={authMode === 'CREDENTIALS' ? COLORS.mint : COLORS.textMuted}
              />
              <Text style={[styles.authTabText, authMode === 'CREDENTIALS' && styles.authTabTextActive]}>
                Password Sign In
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
              <Text style={styles.pinInstruction}>Enter Security PIN</Text>
              <Text style={styles.pinSubInstruction}>
                Signed in as {user?.username || username || 'Samartha Shrestha'}
              </Text>

              {/* PIN Dot Indicators or Loading State */}
              {isSubmitting ? (
                <View style={[styles.pinDotsRow, { height: 14, alignItems: 'center' }]}>
                  <ActivityIndicator size="small" color={COLORS.mint} />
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
                          filled && styles.pinDotFilled,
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
                        style={styles.keypadBtn}
                        onPress={() => handleKeyPress(item.d)}
                        activeOpacity={0.65}
                      >
                        <Text style={styles.keypadNum}>{item.d}</Text>
                        {item.sub ? (
                          <Text style={styles.keypadLetters}>{item.sub}</Text>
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
                      (!isBiometricSupported || !isBiometricEnrolled) && { opacity: 0.35 },
                    ]}
                    onPress={handleBiometricPress}
                    disabled={!isBiometricSupported || !isBiometricEnrolled}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={biometricType === 'Face ID' ? 'scan' : 'finger-print'}
                      size={26}
                      color={COLORS.mint}
                    />
                  </TouchableOpacity>

                  {/* Digit 0 */}
                  <TouchableOpacity
                    style={styles.keypadBtn}
                    onPress={() => handleKeyPress('0')}
                    activeOpacity={0.65}
                  >
                    <Text style={styles.keypadNum}>0</Text>
                    <Text style={styles.keypadLetters}>+</Text>
                  </TouchableOpacity>

                  {/* Backspace Delete */}
                  <TouchableOpacity
                    style={styles.keypadBtn}
                    onPress={handleDelete}
                    activeOpacity={0.65}
                  >
                    <Ionicons name="backspace-outline" size={22} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Forgot Security PIN Action Link */}
              <TouchableOpacity
                style={styles.forgotPinLink}
                onPress={() => setShowForgotPinModal(true)}
                activeOpacity={0.7}
              >
                <Text style={styles.forgotPinText}>Forgot Security PIN?</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ============================================================= */}
          {/* AUTH MODE 2: CORPORATE CREDENTIALS & ACCOUNT CREATION        */}
          {/* ============================================================= */}
          {authMode === 'CREDENTIALS' && (
            <View style={styles.credSection}>
              {/* Sign In vs Create Account Sub-toggle */}
              <View style={styles.subToggleContainer}>
                <TouchableOpacity
                  style={[styles.subToggleBtn, !isRegister && styles.subToggleBtnActive]}
                  onPress={() => {
                    setIsRegister(false);
                    setCredError(null);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.subToggleText, !isRegister && styles.subToggleTextActive]}>
                    Sign In
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.subToggleBtn, isRegister && styles.subToggleBtnActive]}
                  onPress={() => {
                    setIsRegister(true);
                    setCredError(null);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.subToggleText, isRegister && styles.subToggleTextActive]}>
                    Create Account
                  </Text>
                </TouchableOpacity>
              </View>

              {!isRegister ? (
                /* Sign In Form */
                <View style={styles.formContainer}>
                  <Text style={styles.formTitle}>Corporate Sign In</Text>
                  <Text style={styles.formSubtitle}>
                    Access executive daybook, client accounts, and treasury
                  </Text>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Corporate Email</Text>
                    <View style={styles.inputFieldWrapper}>
                      <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} />
                      <TextInput
                        style={styles.textInput}
                        value={username}
                        onChangeText={setUsername}
                        placeholder="samartha.shrestha@gmail.com"
                        placeholderTextColor={COLORS.textMuted}
                        autoCapitalize="none"
                        keyboardType="email-address"
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={styles.inputLabel}>Password</Text>
                      <TouchableOpacity
                        onPress={() => {
                          setForgotEmail(username);
                          setShowForgotPasswordModal(true);
                        }}
                      >
                        <Text style={styles.forgotPassText}>Forgot Password?</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.inputFieldWrapper}>
                      <Ionicons name="key-outline" size={18} color={COLORS.textSecondary} />
                      <TextInput
                        style={styles.textInput}
                        value={password}
                        onChangeText={setPassword}
                        placeholder="••••••••••••"
                        placeholderTextColor={COLORS.textMuted}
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
                          color={COLORS.textSecondary}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryActionBtn, isSubmitting && { opacity: 0.7 }]}
                    onPress={handleCredentialsSubmit}
                    disabled={isSubmitting}
                    activeOpacity={0.85}
                  >
                    <LinearGradient
                      colors={[COLORS.emerald, '#059669']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.primaryGradient}
                    >
                      {isSubmitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Text style={styles.primaryActionBtnText}>Sign In to Bachat</Text>
                          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                        </>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              ) : (
                /* Registration Form */
                <View style={styles.formContainer}>
                  <Text style={styles.formTitle}>Create Corporate Account</Text>
                  <Text style={styles.formSubtitle}>
                    Register a new Shrestha Services member profile
                  </Text>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Full Legal Name</Text>
                    <View style={styles.inputFieldWrapper}>
                      <Ionicons name="person-outline" size={18} color={COLORS.textSecondary} />
                      <TextInput
                        style={styles.textInput}
                        value={regFullName}
                        onChangeText={setRegFullName}
                        placeholder="Samartha Shrestha"
                        placeholderTextColor={COLORS.textMuted}
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Corporate Email</Text>
                    <View style={styles.inputFieldWrapper}>
                      <Ionicons name="mail-outline" size={18} color={COLORS.textSecondary} />
                      <TextInput
                        style={styles.textInput}
                        value={regEmail}
                        onChangeText={setRegEmail}
                        placeholder="samartha.shrestha@gmail.com"
                        placeholderTextColor={COLORS.textMuted}
                        autoCapitalize="none"
                        keyboardType="email-address"
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Password (Min 6 chars)</Text>
                    <View style={styles.inputFieldWrapper}>
                      <Ionicons name="key-outline" size={18} color={COLORS.textSecondary} />
                      <TextInput
                        style={styles.textInput}
                        value={regPassword}
                        onChangeText={setRegPassword}
                        placeholder="••••••••••••"
                        placeholderTextColor={COLORS.textMuted}
                        secureTextEntry
                        autoCapitalize="none"
                      />
                    </View>
                  </View>

                  <View style={styles.inputGroup}>
                    <Text style={styles.inputLabel}>Confirm Password</Text>
                    <View style={styles.inputFieldWrapper}>
                      <Ionicons name="lock-closed-outline" size={18} color={COLORS.textSecondary} />
                      <TextInput
                        style={styles.textInput}
                        value={regConfirmPassword}
                        onChangeText={setRegConfirmPassword}
                        placeholder="••••••••••••"
                        placeholderTextColor={COLORS.textMuted}
                        secureTextEntry
                        autoCapitalize="none"
                      />
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>Security PIN (4-6)</Text>
                      <View style={styles.inputFieldWrapper}>
                        <Ionicons name="keypad-outline" size={18} color={COLORS.textSecondary} />
                        <TextInput
                          style={styles.textInput}
                          value={regPin}
                          onChangeText={setRegPin}
                          placeholder="Required"
                          placeholderTextColor={COLORS.textMuted}
                          keyboardType="numeric"
                          maxLength={6}
                          secureTextEntry
                        />
                      </View>
                    </View>

                    <View style={[styles.inputGroup, { flex: 1 }]}>
                      <Text style={styles.inputLabel}>Confirm PIN</Text>
                      <View style={styles.inputFieldWrapper}>
                        <Ionicons name="shield-outline" size={18} color={COLORS.textSecondary} />
                        <TextInput
                          style={styles.textInput}
                          value={regConfirmPin}
                          onChangeText={setRegConfirmPin}
                          placeholder="Repeat PIN"
                          placeholderTextColor={COLORS.textMuted}
                          keyboardType="numeric"
                          maxLength={6}
                          secureTextEntry
                        />
                      </View>
                    </View>
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryActionBtn, isSubmitting && { opacity: 0.7 }]}
                    onPress={handleRegisterSubmit}
                    disabled={isSubmitting}
                    activeOpacity={0.85}
                  >
                    <LinearGradient
                      colors={[COLORS.indigo, '#4F46E5']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.primaryGradient}
                    >
                      {isSubmitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Text style={styles.primaryActionBtnText}>Create Corporate Account</Text>
                          <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                        </>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* Footer Indicator */}
          <View style={styles.footerNote}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="lock-closed" size={13} color={COLORS.mint} />
              <Text style={styles.footerNoteText}>Shrestha Financial Network • 256-bit Encrypted</Text>
            </View>
            <Text style={styles.footerIpText}>Port 8085</Text>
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
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContainer}>
            <View style={styles.modalIconWrap}>
              <Ionicons name="finger-print" size={32} color={COLORS.mint} />
            </View>

            <Text style={styles.modalTitle}>Forgot your security PIN?</Text>
            <Text style={styles.modalBody}>
              You can securely access your account using your registered biometric authentication, if you previously enabled it on this device.
            </Text>

            <View style={styles.modalButtons}>
              {/* Option 1: Continue with Biometrics */}
              <TouchableOpacity
                style={styles.modalActionPrimary}
                onPress={handleContinueWithBiometrics}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={biometricType === 'Face ID' ? 'scan' : 'finger-print'}
                  size={18}
                  color="#FFFFFF"
                />
                <Text style={styles.modalActionPrimaryText}>
                  Continue with {biometricType}
                </Text>
              </TouchableOpacity>

              {/* Option 2: Reset Security PIN */}
              <TouchableOpacity
                style={styles.modalActionSecondary}
                onPress={() => {
                  setShowForgotPinModal(false);
                  setShowResetPinModal(true);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="key-outline" size={18} color={COLORS.mint} />
                <Text style={styles.modalActionSecondaryText}>Reset Security PIN</Text>
              </TouchableOpacity>

              {/* Option 3: Cancel */}
              <TouchableOpacity
                style={styles.modalActionCancel}
                onPress={() => setShowForgotPinModal(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalActionCancelText}>Cancel</Text>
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
          style={styles.modalBackdrop}
        >
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Reset Security PIN</Text>
            <Text style={styles.modalBody}>
              Verify your corporate password to assign a new 4-digit security PIN.
            </Text>

            {resetPinError && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={16} color={COLORS.error} />
                <Text style={styles.errorBannerText}>{resetPinError}</Text>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Account Password</Text>
              <View style={styles.inputFieldWrapper}>
                <Ionicons name="key-outline" size={16} color={COLORS.textSecondary} />
                <TextInput
                  style={styles.textInput}
                  value={resetPinPass}
                  onChangeText={setResetPinPass}
                  placeholder="Corporate password"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>New Security PIN (4-6 digits)</Text>
              <View style={styles.inputFieldWrapper}>
                <Ionicons name="keypad-outline" size={16} color={COLORS.textSecondary} />
                <TextInput
                  style={styles.textInput}
                  value={resetPinNew}
                  onChangeText={setResetPinNew}
                  placeholder="New PIN"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  maxLength={6}
                  secureTextEntry
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Confirm New Security PIN</Text>
              <View style={styles.inputFieldWrapper}>
                <Ionicons name="shield-outline" size={16} color={COLORS.textSecondary} />
                <TextInput
                  style={styles.textInput}
                  value={resetPinConfirm}
                  onChangeText={setResetPinConfirm}
                  placeholder="Confirm new PIN"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="numeric"
                  maxLength={6}
                  secureTextEntry
                />
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalActionPrimary}
                onPress={handleResetPinSubmit}
                disabled={isSubmitting}
                activeOpacity={0.8}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalActionPrimaryText}>Save New PIN</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalActionCancel}
                onPress={() => setShowResetPinModal(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalActionCancelText}>Cancel</Text>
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
          style={styles.modalBackdrop}
        >
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Password Recovery</Text>
            <Text style={styles.modalBody}>
              {forgotStep === 1
                ? 'Enter your corporate email to generate a secure recovery verification code.'
                : 'Enter the 6-digit verification code and set your new password.'}
            </Text>

            {forgotMsg && (
              <View style={[styles.successBanner, { marginBottom: 16 }]}>
                <Ionicons name="information-circle" size={16} color={COLORS.mint} />
                <Text style={styles.successBannerText}>{forgotMsg}</Text>
              </View>
            )}

            {forgotStep === 1 ? (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Corporate Email</Text>
                <View style={styles.inputFieldWrapper}>
                  <Ionicons name="mail-outline" size={16} color={COLORS.textSecondary} />
                  <TextInput
                    style={styles.textInput}
                    value={forgotEmail}
                    onChangeText={setForgotEmail}
                    placeholder="handler@shrestha.com"
                    placeholderTextColor={COLORS.textMuted}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
              </View>
            ) : (
              <>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>6-Digit Verification Code</Text>
                  <View style={styles.inputFieldWrapper}>
                    <Ionicons name="keypad-outline" size={16} color={COLORS.textSecondary} />
                    <TextInput
                      style={styles.textInput}
                      value={forgotOtp}
                      onChangeText={setForgotOtp}
                      placeholder="123456"
                      placeholderTextColor={COLORS.textMuted}
                      keyboardType="numeric"
                      maxLength={6}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>New Corporate Password</Text>
                  <View style={styles.inputFieldWrapper}>
                    <Ionicons name="key-outline" size={16} color={COLORS.textSecondary} />
                    <TextInput
                      style={styles.textInput}
                      value={forgotNewPass}
                      onChangeText={setForgotNewPass}
                      placeholder="••••••••••••"
                      placeholderTextColor={COLORS.textMuted}
                      secureTextEntry
                      autoCapitalize="none"
                    />
                  </View>
                </View>
              </>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalActionPrimary}
                onPress={forgotStep === 1 ? handleForgotPasswordRequest : handleResetPasswordSubmit}
                disabled={isSubmitting}
                activeOpacity={0.8}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalActionPrimaryText}>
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
                <Text style={styles.modalActionCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================= */}
      {/* MODAL: SERVER IP CONFIGURATION                                */}
      {/* ============================================================= */}
      <Modal
        visible={showServerModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowServerModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Backend IP Gateway</Text>
            <Text style={styles.modalBody}>
              Configure the host machine IP address running the PostgreSQL backend (port 8085).
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Server IP Address</Text>
              <View style={styles.inputFieldWrapper}>
                <Ionicons name="globe-outline" size={16} color={COLORS.textSecondary} />
                <TextInput
                  style={styles.textInput}
                  value={serverIpInput}
                  onChangeText={setServerIpInput}
                  placeholder="10.24.73.99"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalActionPrimary}
                onPress={async () => {
                  if (serverIpInput.trim()) {
                    await serverStorage.saveServerIp(serverIpInput.trim());
                    setCurrentIp(serverIpInput.trim());
                  }
                  setShowServerModal(false);
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.modalActionPrimaryText}>Save Connection IP</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalActionCancel}
                onPress={() => setShowServerModal(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalActionCancelText}>Close</Text>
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
    paddingTop: 10,
    paddingBottom: 40,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  brandingHeader: {
    flex: 1,
  },
  companyBadge: {
    color: COLORS.mint,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 4,
  },
  appName: {
    color: COLORS.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  appTagline: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  settingsCog: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  // 3D Realistic Card Styles
  card3DContainer: {
    marginVertical: 12,
    shadowColor: COLORS.emerald,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 10,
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
    borderWidth: 2,
    borderColor: COLORS.borderLight,
    backgroundColor: 'transparent',
  },
  pinDotFilled: {
    backgroundColor: COLORS.mint,
    borderColor: COLORS.emerald,
    shadowColor: COLORS.emerald,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 6,
    elevation: 4,
  },
  pinDotError: {
    borderColor: COLORS.error,
    backgroundColor: 'rgba(239, 68, 68, 0.3)',
  },

  // Keypad
  keypad: {
    width: KEYPAD_WIDTH,
    gap: 12,
  },
  keypadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  keypadBtn: {
    width: KEYPAD_BUTTON_SIZE,
    height: KEYPAD_BUTTON_SIZE,
    borderRadius: KEYPAD_BUTTON_SIZE / 2,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  keypadNum: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '600',
  },
  keypadLetters: {
    color: '#94A3B8',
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
    color: COLORS.mint,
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
    fontSize: 12,
    marginBottom: 18,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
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
    paddingHorizontal: 12,
    height: 48,
    gap: 10,
  },
  textInput: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  forgotPassText: {
    color: COLORS.mint,
    fontSize: 12,
    fontWeight: '600',
  },
  primaryActionBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 8,
    shadowColor: COLORS.emerald,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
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
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.3)',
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
    backgroundColor: COLORS.emerald,
    borderRadius: 12,
    paddingVertical: 13,
    gap: 8,
  },
  modalActionPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  modalActionSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 12,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  modalActionSecondaryText: {
    color: COLORS.mint,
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
