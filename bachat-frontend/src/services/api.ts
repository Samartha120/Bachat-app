import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { CONFIG } from '@/constants/Config';
import { getLocalDateYmd } from '@/utils/dateTime';
import { CustomerModel, TransactionModel, AuditLogModel } from './mockData';

const TOKEN_KEY = 'bachat_auth_jwt_token';
const REFRESH_TOKEN_KEY = 'bachat_auth_refresh_token';
const USER_KEY = 'bachat_auth_user_payload';
const PIN_KEY = 'bachat_security_pin';
const BIOMETRIC_KEY = 'bachat_biometric_enabled';
const SAVED_CREDENTIAL_KEY = 'bachat_saved_cred';
const SERVER_IP_KEY = 'bachat_custom_server_ip';

// Web-safe storage fallback
export const storage = {
  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        localStorage.setItem(key, value);
      } catch (e) {
        console.warn('LocalStorage error:', e);
      }
    } else {
      try {
        await SecureStore.setItemAsync(key, value);
      } catch (e) {
        console.warn('SecureStore error:', e);
      }
    }
  },

  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      try {
        return localStorage.getItem(key);
      } catch (e) {
        return null;
      }
    } else {
      try {
        return await SecureStore.getItemAsync(key);
      } catch (e) {
        return null;
      }
    }
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      try {
        localStorage.removeItem(key);
      } catch (e) {
        console.warn('LocalStorage error:', e);
      }
    } else {
      try {
        await SecureStore.deleteItemAsync(key);
      } catch (e) {
        console.warn('SecureStore error:', e);
      }
    }
  },
};

export const authStorage = {
  saveToken: (token: string) => storage.setItem(TOKEN_KEY, token),
  getToken: () => storage.getItem(TOKEN_KEY),
  removeToken: () => storage.removeItem(TOKEN_KEY),

  saveRefreshToken: (token: string) => storage.setItem(REFRESH_TOKEN_KEY, token),
  getRefreshToken: () => storage.getItem(REFRESH_TOKEN_KEY),
  removeRefreshToken: () => storage.removeItem(REFRESH_TOKEN_KEY),

  saveUser: (user: any) => storage.setItem(USER_KEY, JSON.stringify(user)),
  getUser: async () => {
    const raw = await storage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  removeUser: () => storage.removeItem(USER_KEY),

  savePin: (pin: string) => storage.setItem(PIN_KEY, pin),
  getPin: () => storage.getItem(PIN_KEY),
  removePin: () => storage.removeItem(PIN_KEY),

  saveBiometricEnabled: (enabled: boolean) => storage.setItem(BIOMETRIC_KEY, enabled ? 'true' : 'false'),
  getBiometricEnabled: async () => {
    const val = await storage.getItem(BIOMETRIC_KEY);
    return val === 'true';
  },

  saveSavedCredential: (cred: { username: string; pin?: string; timestamp: number }) =>
    storage.setItem(SAVED_CREDENTIAL_KEY, JSON.stringify(cred)),
  getSavedCredential: async () => {
    const raw = await storage.getItem(SAVED_CREDENTIAL_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  removeSavedCredential: () => storage.removeItem(SAVED_CREDENTIAL_KEY),

  clearAll: async () => {
    await Promise.all([
      storage.removeItem(TOKEN_KEY),
      storage.removeItem(REFRESH_TOKEN_KEY),
      storage.removeItem(USER_KEY),
      storage.removeItem(PIN_KEY),
      storage.removeItem(BIOMETRIC_KEY),
      storage.removeItem(SAVED_CREDENTIAL_KEY),
    ]);
  },
};

export const serverStorage = {
  saveServerIp: (ip: string) => storage.setItem(SERVER_IP_KEY, ip.trim()),
  getServerIp: () => storage.getItem(SERVER_IP_KEY),
  removeServerIp: () => storage.removeItem(SERVER_IP_KEY),
};

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await authStorage.getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const customIp = await serverStorage.getServerIp();
  let baseUrl = customIp ? `http://${customIp}:8085/api/v1` : CONFIG.API_BASE_URL;
  let url = `${baseUrl}${endpoint}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (err: any) {
    // If a previously saved custom IP is stale (e.g. Wi-Fi DHCP IP changed),
    // automatically fall back to the live auto-detected Expo host URL.
    if (customIp && baseUrl !== CONFIG.API_BASE_URL) {
      try {
        const fallbackUrl = `${CONFIG.API_BASE_URL}${endpoint}`;
        response = await fetch(fallbackUrl, {
          ...options,
          headers,
        });
        baseUrl = CONFIG.API_BASE_URL;
        url = fallbackUrl;
        await serverStorage.removeServerIp();
      } catch {
        throw new Error('Network connection failed. Could not reach server at ' + baseUrl + ' or ' + CONFIG.API_BASE_URL);
      }
    } else {
      throw new Error('Network connection failed. Could not reach server at ' + baseUrl);
    }
  }

  // Spring Security can answer with 403 when the JWT filter sees an expired
  // token but does not establish an authentication. Treat 401 and 403 as
  // refreshable session failures, then preserve the original status if the
  // refreshed token still lacks permission.
  if ((response.status === 401 || response.status === 403)
    && !endpoint.includes('/auth/login')
    && !endpoint.includes('/auth/refresh')
    && !endpoint.includes('/auth/pin/login')) {
    const refreshToken = await authStorage.getRefreshToken();
    if (refreshToken) {
      try {
        const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });

        if (refreshRes.ok) {
          const freshData = await refreshRes.json();
          if (freshData.token) {
            await authStorage.saveToken(freshData.token);
            if (freshData.refreshToken) {
              await authStorage.saveRefreshToken(freshData.refreshToken);
            }
            // Retry original request with new token
            headers['Authorization'] = `Bearer ${freshData.token}`;
            const retryRes = await fetch(url, { ...options, headers });
            if (retryRes.ok) {
              return retryRes.json();
            }
          }
        }
      } catch (refreshErr) {
        // Refresh failed, proceed to handle original error
      }
    }
  }

  if (!response.ok) {
    let errorData: any = {};
    try {
      errorData = await response.json();
    } catch {
      // response is not json
    }
    const message = errorData.message || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  // If 204 No Content
  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

// =========================================================================
// Typed API Endpoints for Full PostgreSQL Backend Interfacing
// =========================================================================

export const authApi = {
  login: (username: string, password: string) =>
    apiRequest<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username: username.trim(), password }),
    }),

  loginWithPin: (username: string, pin: string) =>
    apiRequest<any>('/auth/pin/login', {
      method: 'POST',
      body: JSON.stringify({ username: username.trim(), pin: pin.trim() }),
    }),

  register: (data: { username: string; password: string; fullName: string; securityPin?: string }) =>
    apiRequest<any>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: data.username.trim(),
        password: data.password,
        fullName: data.fullName.trim(),
        securityPin: data.securityPin?.trim() || undefined,
      }),
    }),

  changePin: (oldPin: string | undefined, newPin: string) =>
    apiRequest<any>('/auth/pin/change', {
      method: 'POST',
      body: JSON.stringify({ oldPin: oldPin?.trim(), newPin: newPin.trim() }),
    }),

  resetPin: (username: string, password: string, newPin: string) =>
    apiRequest<any>('/auth/pin/reset', {
      method: 'POST',
      body: JSON.stringify({ username: username.trim(), password, newPin: newPin.trim() }),
    }),

  forgotPassword: (email: string) =>
    apiRequest<{ message: string; status: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim() }),
    }),

  resetPassword: (token: string, newPassword: string) =>
    apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: token.trim(), newPassword }),
    }),

  toggleBiometric: (enabled: boolean) =>
    apiRequest<any>('/auth/biometric', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),

  getMe: () => apiRequest<any>('/auth/me', { method: 'GET' }),

  logout: () => apiRequest<any>('/auth/logout', { method: 'POST' }),
};

export const transactionsApi = {
  getRecent: () => apiRequest<TransactionModel[]>('/transactions/recent', { method: 'GET' }),
  getReceivables: () => apiRequest<TransactionModel[]>('/transactions/receivables', { method: 'GET' }),
  getOverdue: () => apiRequest<TransactionModel[]>('/transactions/overdue', { method: 'GET' }),
  getById: (id: number) => apiRequest<TransactionModel>(`/transactions/${id}`, { method: 'GET' }),
  create: (data: any) =>
    apiRequest<TransactionModel>('/transactions', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: number, data: any) =>
    apiRequest<TransactionModel>(`/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  markAsPaid: (id: number) =>
    apiRequest<TransactionModel>(`/transactions/${id}/pay`, {
      method: 'PATCH',
    }),
  delete: (id: number) =>
    apiRequest<void>(`/transactions/${id}`, {
      method: 'DELETE',
    }),
};

export const customersApi = {
  getAll: (onlyActive: boolean = false, search?: string) => {
    let query = `?onlyActive=${onlyActive}`;
    if (search && search.trim()) {
      query += `&search=${encodeURIComponent(search.trim())}`;
    }
    return apiRequest<CustomerModel[]>(`/customers${query}`, { method: 'GET' });
  },
  getById: (id: number) => apiRequest<CustomerModel>(`/customers/${id}`, { method: 'GET' }),
  create: (data: any) =>
    apiRequest<CustomerModel>('/customers', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  update: (id: number, data: any) =>
    apiRequest<CustomerModel>(`/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  toggleActive: (id: number) =>
    apiRequest<CustomerModel>(`/customers/${id}/toggle-status`, {
      method: 'PATCH',
    }),
};

export const ledgerApi = {
  getSummary: (timeBucket: string = 'TODAY', clientDate: string = getLocalDateYmd()) =>
    apiRequest<any>(
      `/ledger/summary?timeBucket=${encodeURIComponent(timeBucket)}&clientDate=${encodeURIComponent(clientDate)}`,
      { method: 'GET' }
    ),
};

export const auditLogsApi = {
  getRecent: () => apiRequest<AuditLogModel[]>('/audit-logs/recent', { method: 'GET' }),
};
