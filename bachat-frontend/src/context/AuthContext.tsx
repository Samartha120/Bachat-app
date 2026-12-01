import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';
import { authStorage, authApi } from '@/services/api';

export type UserRole = 'ROLE_OFFICE_ADMIN' | 'ROLE_STAFF_USER';

export interface UserSession {
  userId: number;
  username: string;
  fullName: string;
  role: UserRole;
  companyName: string;
  token: string;
  hasPinSetup?: boolean;
  biometricEnabled?: boolean;
}

interface AuthContextType {
  user: UserSession | null;
  isAdmin: boolean;
  isLoading: boolean;
  isLocked: boolean;
  hasPinSetup: boolean;
  isBiometricSupported: boolean;
  isBiometricEnrolled: boolean;
  isBiometricEnabled: boolean;
  biometricType: string;

  // Actions
  unlockWithPin: (pin: string, usernameOverride?: string) => Promise<{ success: boolean; message?: string }>;
  loginWithCredentials: (username: string, password: string) => Promise<{ success: boolean; message?: string }>;
  registerWithCredentials: (data: {
    username: string;
    password: string;
    fullName: string;
    securityPin?: string;
  }) => Promise<{ success: boolean; message?: string }>;
  loginWithBiometrics: () => Promise<{ success: boolean; message?: string }>;
  continueWithBiometricsForgotPin: () => Promise<{ success: boolean; message?: string }>;
  changePin: (oldPin: string | undefined, newPin: string) => Promise<{ success: boolean; message?: string }>;
  resetPinWithPassword: (password: string, newPin: string, usernameOverride?: string) => Promise<{ success: boolean; message?: string }>;
  enableBiometrics: () => Promise<boolean>;
  disableBiometrics: () => Promise<boolean>;
  lockApp: () => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(true);
  const [hasPinSetup, setHasPinSetup] = useState(false);

  // Biometric state
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);
  const [isBiometricEnrolled, setIsBiometricEnrolled] = useState(false);
  const [isBiometricEnabled, setIsBiometricEnabled] = useState(false);
  const [biometricType, setBiometricType] = useState('Biometrics');

  // Check device biometric capabilities on mount
  useEffect(() => {
    async function initBiometrics() {
      if (Platform.OS === 'web') return;

      try {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        setIsBiometricSupported(hasHardware);

        if (hasHardware) {
          const isEnrolled = await LocalAuthentication.isEnrolledAsync();
          setIsBiometricEnrolled(isEnrolled);

          const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
          if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
            setBiometricType('Face ID');
          } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
            setBiometricType('Fingerprint');
          } else {
            setBiometricType('Biometrics');
          }

          const enabledPref = await authStorage.getBiometricEnabled();
          setIsBiometricEnabled(enabledPref);
        }
      } catch (e) {
        console.warn('Biometric detection error:', e);
      }
    }

    initBiometrics();
  }, []);

  // Restore and validate session from secure storage
  useEffect(() => {
    async function loadSavedSession() {
      try {
        const savedUser = await authStorage.getUser();
        const bioEnabled = await authStorage.getBiometricEnabled();
        setIsBiometricEnabled(bioEnabled);

        if (savedUser && savedUser.token) {
          try {
            // Verify session with the real Spring Boot PostgreSQL backend
            const response = await authApi.getMe();
            if (response && response.userId) {
              const updatedSession: UserSession = {
                ...savedUser,
                fullName: response.fullName || savedUser.fullName,
                role: response.role || savedUser.role,
                hasPinSetup: response.hasPinSetup,
                biometricEnabled: response.biometricEnabled ?? bioEnabled,
              };
              setUser(updatedSession);
              setHasPinSetup(response.hasPinSetup);
              if (response.biometricEnabled !== undefined) {
                setIsBiometricEnabled(response.biometricEnabled);
                await authStorage.saveBiometricEnabled(response.biometricEnabled);
              }
            } else {
              setUser(savedUser);
            }
          } catch (e) {
            // Token may need refresh, or server unreachable — keep savedUser for display
            setUser(savedUser);
          }
        }
      } catch (e) {
        console.warn('Session load error:', e);
      } finally {
        setIsLoading(false);
      }
    }

    loadSavedSession();
  }, []);

  // 1. PIN-based authentication against PostgreSQL Backend
  const unlockWithPin = async (
    pin: string,
    usernameOverride?: string
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      const targetUsername = usernameOverride || user?.username;
      if (!targetUsername) {
        return { success: false, message: 'Please sign in with your corporate email first.' };
      }

      const response = await authApi.loginWithPin(targetUsername, pin);
      if (response && response.token) {
        const session: UserSession = {
          userId: response.userId,
          username: response.username,
          fullName: response.fullName,
          role: response.role,
          companyName: response.companyName || 'Shrestha Services',
          token: response.token,
          hasPinSetup: response.hasPinSetup,
          biometricEnabled: response.biometricEnabled,
        };

        await authStorage.saveUser(session);
        await authStorage.saveToken(session.token);
        if (response.refreshToken) {
          await authStorage.saveRefreshToken(response.refreshToken);
        }

        // Cache credential securely for biometric instant unlock
        await authStorage.saveSavedCredential({
          username: session.username,
          pin,
          timestamp: Date.now(),
        });

        setUser(session);
        setHasPinSetup(true);
        setIsLocked(false);
        return { success: true };
      }
      return { success: false, message: 'PIN authentication failed.' };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Invalid security PIN.' };
    }
  };

  // 2. Email + Password Authentication
  const loginWithCredentials = async (
    username: string,
    password: string
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      const response = await authApi.login(username, password);

      if (response && response.token) {
        const session: UserSession = {
          userId: response.userId,
          username: response.username,
          fullName: response.fullName,
          role: response.role,
          companyName: response.companyName || 'Shrestha Services',
          token: response.token,
          hasPinSetup: response.hasPinSetup,
          biometricEnabled: response.biometricEnabled,
        };

        await authStorage.saveUser(session);
        await authStorage.saveToken(session.token);
        if (response.refreshToken) {
          await authStorage.saveRefreshToken(response.refreshToken);
        }

        await authStorage.saveSavedCredential({
          username: session.username,
          timestamp: Date.now(),
        });

        setUser(session);
        setHasPinSetup(response.hasPinSetup);
        setIsLocked(false);
        return { success: true };
      }

      return { success: false, message: 'Authentication failed.' };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Invalid handler credentials.' };
    }
  };

  // 3. Signup / Account Creation with PostgreSQL Persistence
  const registerWithCredentials = async (data: {
    username: string;
    password: string;
    fullName: string;
    securityPin?: string;
  }): Promise<{ success: boolean; message?: string }> => {
    try {
      const response = await authApi.register(data);

      if (response && response.token) {
        const session: UserSession = {
          userId: response.userId,
          username: response.username,
          fullName: response.fullName,
          role: response.role,
          companyName: response.companyName || 'Shrestha Services',
          token: response.token,
          hasPinSetup: response.hasPinSetup,
          biometricEnabled: false,
        };

        await authStorage.saveUser(session);
        await authStorage.saveToken(session.token);
        if (response.refreshToken) {
          await authStorage.saveRefreshToken(response.refreshToken);
        }

        if (data.securityPin) {
          await authStorage.saveSavedCredential({
            username: session.username,
            pin: data.securityPin,
            timestamp: Date.now(),
          });
        }

        setUser(session);
        setHasPinSetup(response.hasPinSetup);
        setIsLocked(false);
        return { success: true };
      }

      return { success: false, message: 'Registration failed.' };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Registration failed.' };
    }
  };

  const restoreSessionAfterBiometric = async (): Promise<{ success: boolean; message?: string }> => {
    try {
      // A local biometric result is only the user-presence check. Restore the
      // server session with the saved PIN or the refresh-token flow.
      const savedCred = await authStorage.getSavedCredential();
      const savedUser = await authStorage.getUser();

      if (savedCred?.pin && (savedCred.username || savedUser?.username)) {
        // Authenticate with backend using saved PIN
        const targetUsername = savedCred.username || savedUser.username;
        const pinRes = await unlockWithPin(savedCred.pin, targetUsername);
        if (pinRes.success) {
          return { success: true };
        }
      }

      // If token exists, verify with backend /auth/me
      const token = await authStorage.getToken();
      if (token) {
        try {
          const me = await authApi.getMe();
          if (me && me.userId) {
            setIsLocked(false);
            return { success: true };
          }
        } catch {
          // apiRequest already attempts a refresh with the stored refresh token.
          // Do not fall back to a guessed PIN or an empty-password login.
        }
      }

      return { success: false, message: 'Session expired. Please log in with your password or PIN.' };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Biometric session restoration failed.' };
    }
  };

  // 4. Native Biometric Authentication
  const loginWithBiometrics = async (): Promise<{ success: boolean; message?: string }> => {
    if (Platform.OS === 'web') {
      return { success: false, message: 'Biometrics are not supported on web.' };
    }

    if (!isBiometricSupported || !isBiometricEnrolled) {
      return { success: false, message: `${biometricType} is not available or not enrolled on this device.` };
    }

    try {
      const authResult = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Bachat Financial Vault',
        fallbackLabel: 'Use Security PIN',
        cancelLabel: 'Cancel',
        disableDeviceFallback: false,
      });

      if (!authResult.success) {
        return { success: false, message: 'Biometric verification cancelled.' };
      }

      return restoreSessionAfterBiometric();
    } catch (e: any) {
      return { success: false, message: e?.message || 'Biometric authentication failed.' };
    }
  };

  // 5. Forgot Security PIN -> Continue with Biometrics (Section 8 Exact Flow)
  const continueWithBiometricsForgotPin = async (): Promise<{ success: boolean; message?: string }> => {
    if (Platform.OS === 'web') {
      return { success: false, message: 'Biometrics are unavailable in browser mode.' };
    }

    if (!isBiometricSupported || !isBiometricEnrolled) {
      return {
        success: false,
        message: 'Biometric authentication is not configured on this device. Please reset your PIN with your password.',
      };
    }

    if (!isBiometricEnabled) {
      return {
        success: false,
        message: 'Biometric login was not previously enabled for this account on this device.',
      };
    }

    try {
      const authResult = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate with Biometrics to Unlock Bachat',
        fallbackLabel: 'Cancel',
        cancelLabel: 'Cancel',
      });

      if (!authResult.success) {
        return { success: false, message: 'Biometric verification was cancelled.' };
      }

      return restoreSessionAfterBiometric();
    } catch (e: any) {
      return { success: false, message: e?.message || 'Biometric authentication error.' };
    }
  };

  // 6. Change Security PIN
  const changePin = async (
    oldPin: string | undefined,
    newPin: string
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      const response = await authApi.changePin(oldPin, newPin);
      if (response && response.token) {
        setHasPinSetup(true);
        if (user) {
          await authStorage.saveSavedCredential({
            username: user.username,
            pin: newPin,
            timestamp: Date.now(),
          });
        }
        return { success: true };
      }
      return { success: false, message: 'PIN change failed.' };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Could not update security PIN.' };
    }
  };

  // 7. Reset Security PIN using account password
  const resetPinWithPassword = async (
    password: string,
    newPin: string,
    usernameOverride?: string
  ): Promise<{ success: boolean; message?: string }> => {
    try {
      const targetUsername = usernameOverride || user?.username;
      if (!targetUsername) {
        return { success: false, message: 'Username is required.' };
      }

      const response = await authApi.resetPin(targetUsername, password, newPin);
      if (response && response.token) {
        setHasPinSetup(true);
        const session: UserSession = {
          userId: response.userId,
          username: response.username,
          fullName: response.fullName,
          role: response.role,
          companyName: response.companyName || 'Shrestha Services',
          token: response.token,
          hasPinSetup: true,
          biometricEnabled: response.biometricEnabled,
        };
        await authStorage.saveUser(session);
        await authStorage.saveToken(session.token);
        await authStorage.saveSavedCredential({
          username: session.username,
          pin: newPin,
          timestamp: Date.now(),
        });
        setUser(session);
        setIsLocked(false);
        return { success: true };
      }
      return { success: false, message: 'PIN reset failed.' };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Invalid password.' };
    }
  };

  // 8. Enable / Disable Biometrics
  const enableBiometrics = async (): Promise<boolean> => {
    if (Platform.OS === 'web') return false;
    try {
      const savedCredential = await authStorage.getSavedCredential();
      if (!savedCredential?.pin || !savedCredential?.username) {
        return false;
      }

      const authResult = await LocalAuthentication.authenticateAsync({
        promptMessage: `Confirm ${biometricType} to Enable Instant Unlock`,
      });
      if (authResult.success) {
        if (user) {
          await authApi.toggleBiometric(true);
        }
        await authStorage.saveBiometricEnabled(true);
        setIsBiometricEnabled(true);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const disableBiometrics = async (): Promise<boolean> => {
    await authStorage.saveBiometricEnabled(false);
    setIsBiometricEnabled(false);
    if (user) {
      try {
        await authApi.toggleBiometric(false);
      } catch {}
    }
    return true;
  };

  const lockApp = () => {
    setIsLocked(true);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {}
    await authStorage.clearAll();
    setUser(null);
    setIsLocked(true);
  };

  const isAdmin = user?.role === 'ROLE_OFFICE_ADMIN';

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin,
        isLoading,
        isLocked,
        hasPinSetup,
        isBiometricSupported,
        isBiometricEnrolled,
        isBiometricEnabled,
        biometricType,
        unlockWithPin,
        loginWithCredentials,
        registerWithCredentials,
        loginWithBiometrics,
        continueWithBiometricsForgotPin,
        changePin,
        resetPinWithPassword,
        enableBiometrics,
        disableBiometrics,
        lockApp,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
