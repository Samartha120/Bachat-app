import Constants from 'expo-constants';
import { Platform } from 'react-native';

export function getHostIp(): string {
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
    (Constants as any).manifest?.debuggerHost;

  if (hostUri) {
    const detected = hostUri.split(':')[0];
    if (detected && detected !== 'localhost' && detected !== '127.0.0.1') {
      return detected;
    }
  }
  if (process.env.EXPO_PUBLIC_API_HOST) {
    return process.env.EXPO_PUBLIC_API_HOST;
  }
  return '10.24.74.219';
}

export function getDefaultApiBaseUrl(): string {
  const port = process.env.EXPO_PUBLIC_API_PORT || '8085';
  if (Platform.OS === 'web') {
    return `http://localhost:${port}/api/v1`;
  }
  return `http://${getHostIp()}:${port}/api/v1`;
}

export const CONFIG = {
  COMPANY_NAME: 'Shrestha Services',
  APP_NAME: 'Bachat',
  APP_TAGLINE: 'Corporate Finance & Ledger',
  CURRENCY: 'NPR',
  CURRENCY_SYMBOL: 'Rs.',
  get API_BASE_URL(): string {
    return getDefaultApiBaseUrl();
  },
  
  // Corporate Payment Details for Automated Reminders
  PAYMENT_INFO: {
    BANK_NAME: 'Nabil Bank Limited',
    ACCOUNT_NAME: 'Shrestha Services Pvt. Ltd.',
    ACCOUNT_NUMBER: '01001017500124',
    BRANCH: 'Pulchowk Branch, Lalitpur',
    ESEWA_ID: '9841234567',
    KHALTI_ID: '9841234567',
    OFFICE_CONTACT: '+977-1-5542100',
    OFFICE_EMAIL: 'accounts@shresthaservices.com.np',
  },

  DEFAULT_CATEGORIES: {
    INCOME: [
      'Enterprise Retainer',
      'Consulting Fee',
      'System Integration',
      'Cloud Migration',
      'Annual Maintenance (AMC)',
      'Hardware Procurement Margin',
      'Other Income',
    ],
    EXPENSE: [
      'Cloud Infrastructure',
      'High-Speed Fiber Internet',
      'Staff Payroll Advance',
      'Office Supplies & Hardware',
      'Corporate Tax & Duties',
      'Utilities & Electricity',
      'Travel & Client Meetings',
      'Software Licenses',
      'Miscellaneous',
    ],
  },
};
