import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import {
  CustomerModel,
  TransactionModel,
  AuditLogModel,
  INITIAL_CUSTOMERS,
  INITIAL_TRANSACTIONS,
  INITIAL_AUDIT_LOGS,
} from '@/services/mockData';
import { useAuth } from './AuthContext';
import { transactionsApi, customersApi, ledgerApi, auditLogsApi } from '@/services/api';
import {
  extractLocalHour,
  getDaySlotIndexFromHour,
  getLocalDateYmd,
  parseLocalYmd,
} from '@/utils/dateTime';
import { Alert } from 'react-native';

export type TimeBucket = 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'THIS_YEAR';

export interface ChartDataPoint {
  label: string;
  value: number;
  dataPointText?: string;
  frontColor?: string;
}

interface LedgerContextType {
  timeBucket: TimeBucket;
  setTimeBucket: (bucket: TimeBucket) => void;
  transactions: TransactionModel[];
  filteredTransactions: TransactionModel[];
  customers: CustomerModel[];
  auditLogs: AuditLogModel[];
  totalIncome: number;
  totalExpenses: number;
  netMargin: number;
  agingReceivables: number;
  overdueReceivables: number;
  overdueTransactions: TransactionModel[];
  pendingTransactions: TransactionModel[];
  chartData: {
    incomeData: ChartDataPoint[];
    expenseData: ChartDataPoint[];
    surplusData: ChartDataPoint[];
  };
  openingSurplus: number;
  addTransaction: (tx: Omit<TransactionModel, 'id' | 'createdAt' | 'formattedAmount'>) => Promise<boolean>;
  deleteTransaction: (id: number) => Promise<boolean>;
  markAsPaid: (id: number) => Promise<boolean>;
  addCustomer: (customer: Omit<CustomerModel, 'id' | 'createdAt' | 'outstandingBalance' | 'formattedOutstandingBalance' | 'transactionCount'>) => Promise<CustomerModel>;
  updateCustomer: (id: number, data: Partial<CustomerModel>) => Promise<boolean>;
  toggleCustomerActive: (id: number) => Promise<boolean>;
  refreshData: () => Promise<void>;
  syncData: () => Promise<void>;
  isRefreshing: boolean;
}

const LedgerContext = createContext<LedgerContextType | undefined>(undefined);

export const LedgerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAdmin, isLocked } = useAuth();
  const [timeBucket, setTimeBucket] = useState<TimeBucket>('TODAY');
  const [transactions, setTransactions] = useState<TransactionModel[]>(INITIAL_TRANSACTIONS);
  const [customers, setCustomers] = useState<CustomerModel[]>(INITIAL_CUSTOMERS);
  const [auditLogs, setAuditLogs] = useState<AuditLogModel[]>(INITIAL_AUDIT_LOGS);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [serverSummary, setServerSummary] = useState<any>(null);
  const requestSeqRef = React.useRef(0);

  // Fetch real data from PostgreSQL backend whenever user is authenticated & app unlocked
  const loadDataFromBackend = useCallback(async () => {
    if (isLocked || !user) return;
    const reqId = ++requestSeqRef.current;

    try {
      // 1. Load Customers from PostgreSQL
      const custData = await customersApi.getAll(false);
      if (reqId === requestSeqRef.current && Array.isArray(custData)) {
        setCustomers(custData);
      }

      // 2. Load Transactions from PostgreSQL
      const txData = await transactionsApi.getRecent();
      if (reqId === requestSeqRef.current && Array.isArray(txData)) {
        setTransactions(txData);
      }

      // 3. Load Ledger Summary from Backend Engine for exact local date & bucket
      try {
        const summary = await ledgerApi.getSummary(timeBucket, getLocalDateYmd());
        if (reqId === requestSeqRef.current && summary) {
          setServerSummary(summary);
        }
      } catch { }

      // 4. Load Audit Logs (Office Admin only)
      if (isAdmin) {
        try {
          const logs = await auditLogsApi.getRecent();
          if (reqId === requestSeqRef.current && Array.isArray(logs)) {
            setAuditLogs(logs);
          }
        } catch { }
      }
    } catch (e) {
      console.warn('Backend sync note: Using cached records while reconnecting...', e);
    }
  }, [isLocked, user, isAdmin, timeBucket]);

  useEffect(() => {
    if (isLocked || !user) {
      setServerSummary(null);
      return;
    }
    loadDataFromBackend();
  }, [loadDataFromBackend, isLocked, user]);

  // Synchronize overdue status dynamically based on current local date
  useEffect(() => {
    const today = getLocalDateYmd();
    setTransactions(prev =>
      prev.map(t => {
        if (t.status === 'PENDING' && t.dueDate && t.dueDate < today) {
          const days = Math.floor(
            (parseLocalYmd(today).getTime() - parseLocalYmd(t.dueDate).getTime()) / (1000 * 3600 * 24)
          );
          return {
            ...t,
            status: 'OVERDUE',
            daysOverdue: days,
          };
        }
        return t;
      })
    );
  }, []);

  // Gate serverSummary strictly to the active timeBucket so switches never show stale charts
  const activeSummary = useMemo(() => {
    return serverSummary && serverSummary.timeBucket === timeBucket ? serverSummary : null;
  }, [serverSummary, timeBucket]);

  // Filter transactions based on selected Time Bucket (strictly local calendar)
  const filteredTransactions = useMemo(() => {
    const now = new Date();
    const todayStr = getLocalDateYmd(now);

    return transactions.filter(t => {
      const txDate = parseLocalYmd(t.transactionDate);
      if (timeBucket === 'TODAY') {
        return (t.transactionDate || '').slice(0, 10) === todayStr;
      }
      if (timeBucket === 'THIS_WEEK') {
        const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const day = startOfWeek.getDay() || 7;
        startOfWeek.setDate(startOfWeek.getDate() - day + 1);
        startOfWeek.setHours(0, 0, 0, 0);

        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(endOfWeek.getDate() + 6);
        endOfWeek.setHours(23, 59, 59, 999);

        return txDate >= startOfWeek && txDate <= endOfWeek;
      }
      if (timeBucket === 'THIS_MONTH') {
        return (
          txDate.getFullYear() === now.getFullYear() &&
          txDate.getMonth() === now.getMonth()
        );
      }
      if (timeBucket === 'THIS_YEAR') {
        return txDate.getFullYear() === now.getFullYear();
      }
      return true;
    });
  }, [transactions, timeBucket]);

  // Key Aggregation Metrics from PostgreSQL transactions
  const totalIncome = useMemo(() => {
    if (activeSummary && activeSummary.totalIncome !== undefined) {
      return Number(activeSummary.totalIncome);
    }
    return filteredTransactions
      .filter(t => t.type === 'INCOME')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  }, [filteredTransactions, activeSummary]);

  const totalExpenses = useMemo(() => {
    if (activeSummary && activeSummary.totalExpenses !== undefined) {
      return Number(activeSummary.totalExpenses);
    }
    return filteredTransactions
      .filter(t => t.type === 'EXPENSE')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  }, [filteredTransactions, activeSummary]);

  const netMargin = useMemo(() => {
    if (activeSummary && activeSummary.netMargin !== undefined) {
      return Number(activeSummary.netMargin);
    }
    return totalIncome - totalExpenses;
  }, [totalIncome, totalExpenses, activeSummary]);

  // Aging receivables (All pending & overdue income across all time)
  const agingReceivables = useMemo(() => {
    if (activeSummary && activeSummary.agingReceivables !== undefined) {
      return Number(activeSummary.agingReceivables);
    }
    return transactions
      .filter(t => t.type === 'INCOME' && (t.status === 'PENDING' || t.status === 'OVERDUE'))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  }, [transactions, activeSummary]);

  const overdueReceivables = useMemo(() => {
    if (activeSummary && activeSummary.totalReceivablesOverdue !== undefined) {
      return Number(activeSummary.totalReceivablesOverdue);
    }
    return transactions
      .filter(t => t.type === 'INCOME' && t.status === 'OVERDUE')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  }, [transactions, activeSummary]);

  const overdueTransactions = useMemo(() => {
    return transactions.filter(t => t.status === 'OVERDUE');
  }, [transactions]);

  const pendingTransactions = useMemo(() => {
    return transactions.filter(t => t.status === 'PENDING');
  }, [transactions]);

  // Prior cumulative cash surplus carried into the selected period
  const openingSurplus = useMemo(() => {
    if (activeSummary && activeSummary.openingSurplus !== undefined && activeSummary.openingSurplus !== null) {
      return Number(activeSummary.openingSurplus);
    }
    const now = new Date();
    const todayStr = getLocalDateYmd(now);

    let bucketStartStr = todayStr;
    if (timeBucket === 'THIS_WEEK') {
      const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const day = startOfWeek.getDay() || 7;
      startOfWeek.setDate(startOfWeek.getDate() - day + 1);
      bucketStartStr = getLocalDateYmd(startOfWeek);
    } else if (timeBucket === 'THIS_MONTH') {
      bucketStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    } else if (timeBucket === 'THIS_YEAR') {
      bucketStartStr = `${now.getFullYear()}-01-01`;
    }

    return transactions
      .filter(t => (t.transactionDate || '').slice(0, 10) < bucketStartStr)
      .reduce(
        (sum, t) => sum + (t.type === 'INCOME' ? Number(t.amount || 0) : -Number(t.amount || 0)),
        0
      );
  }, [transactions, timeBucket, activeSummary]);

  // Chart Data Preparation: uses live backend aggregations or real transaction grouping
  const chartData = useMemo(() => {
    let incomeData: ChartDataPoint[] = [];
    let expenseData: ChartDataPoint[] = [];
    let backendSurplus: number[] | null = null;

    if (activeSummary && Array.isArray(activeSummary.chartPoints) && activeSummary.chartPoints.length > 0) {
      incomeData = activeSummary.chartPoints.map((p: any) => ({
        label: p.label,
        value: Math.round(Number(p.income || 0)),
      }));
      expenseData = activeSummary.chartPoints.map((p: any) => ({
        label: p.label,
        value: Math.round(Number(p.expense || 0)),
      }));
      if (activeSummary.chartPoints.every((p: any) => p.surplus !== undefined && p.surplus !== null)) {
        backendSurplus = activeSummary.chartPoints.map((p: any) => Math.round(Number(p.surplus)));
      }
    } else if (timeBucket === 'TODAY') {
      const slots = [
        { label: 'Morning', inc: 0, exp: 0 },
        { label: 'Midday', inc: 0, exp: 0 },
        { label: 'Afternoon', inc: 0, exp: 0 },
        { label: 'Evening', inc: 0, exp: 0 },
      ];
      filteredTransactions.forEach(t => {
        const hour = extractLocalHour(t.createdAt, 12);
        const idx = getDaySlotIndexFromHour(hour);
        if (t.type === 'INCOME') slots[idx].inc += Number(t.amount || 0);
        else slots[idx].exp += Number(t.amount || 0);
      });
      incomeData = slots.map(s => ({ label: s.label, value: Math.round(s.inc) }));
      expenseData = slots.map(s => ({ label: s.label, value: Math.round(s.exp) }));
    } else if (timeBucket === 'THIS_WEEK') {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const slots = days.map(label => ({ label, inc: 0, exp: 0 }));
      filteredTransactions.forEach(t => {
        const jsDay = parseLocalYmd(t.transactionDate).getDay();
        const idx = jsDay === 0 ? 6 : jsDay - 1;
        if (t.type === 'INCOME') slots[idx].inc += Number(t.amount || 0);
        else slots[idx].exp += Number(t.amount || 0);
      });
      incomeData = slots.map(s => ({ label: s.label, value: Math.round(s.inc) }));
      expenseData = slots.map(s => ({ label: s.label, value: Math.round(s.exp) }));
    } else if (timeBucket === 'THIS_YEAR') {
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const slots = months.map(label => ({ label, inc: 0, exp: 0 }));
      filteredTransactions.forEach(t => {
        const m = parseLocalYmd(t.transactionDate).getMonth();
        if (m >= 0 && m < 12) {
          if (t.type === 'INCOME') slots[m].inc += Number(t.amount || 0);
          else slots[m].exp += Number(t.amount || 0);
        }
      });
      incomeData = slots.map(s => ({ label: s.label, value: Math.round(s.inc) }));
      expenseData = slots.map(s => ({ label: s.label, value: Math.round(s.exp) }));
    } else {
      const now = new Date();
      const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const weekSize = Math.max(1, Math.floor(daysInMonth / 4));
      const slots = ['W1', 'W2', 'W3', 'W4'].map(label => ({ label, inc: 0, exp: 0 }));
      filteredTransactions.forEach(t => {
        const dayOfMonth = parseLocalYmd(t.transactionDate).getDate();
        const idx = Math.min(3, Math.floor((dayOfMonth - 1) / weekSize));
        if (t.type === 'INCOME') slots[idx].inc += Number(t.amount || 0);
        else slots[idx].exp += Number(t.amount || 0);
      });
      incomeData = slots.map(s => ({ label: s.label, value: Math.round(s.inc) }));
      expenseData = slots.map(s => ({ label: s.label, value: Math.round(s.exp) }));
    }

    // Build day-to-day running surplus progression across all slots in this period
    let running = Math.round(openingSurplus);
    const surplusData: ChartDataPoint[] = incomeData.map((incPoint, i) => {
      if (backendSurplus && backendSurplus[i] !== undefined) {
        return {
          label: incPoint.label,
          value: backendSurplus[i],
        };
      }
      const expVal = expenseData[i]?.value || 0;
      running += incPoint.value - expVal;
      return {
        label: incPoint.label,
        value: running,
      };
    });

    return { incomeData, expenseData, surplusData };
  }, [timeBucket, filteredTransactions, activeSummary, openingSurplus]);

  // Recalculate customer balances whenever transactions change
  useEffect(() => {
    setCustomers(prev =>
      prev.map(c => {
        const custTx = transactions.filter(t => t.customerId === c.id);
        const outstanding = custTx
          .filter(t => t.status === 'PENDING' || t.status === 'OVERDUE')
          .reduce((sum, t) => sum + Number(t.amount || 0), 0);

        return {
          ...c,
          transactionCount: custTx.length,
          outstandingBalance: outstanding,
          formattedOutstandingBalance: 'NPR ' + outstanding.toLocaleString('en-US', { minimumFractionDigits: 2 }),
        };
      })
    );
  }, [transactions]);

  // =========================================================================
  // Transaction Operations Persisted to PostgreSQL Backend
  // =========================================================================

  const addTransaction = async (txData: Omit<TransactionModel, 'id' | 'createdAt' | 'formattedAmount'>) => {
    try {
      // 1. Post to Spring Boot PostgreSQL backend
      const created = await transactionsApi.create({
        amount: txData.amount,
        type: txData.type,
        category: txData.category,
        transactionDate: txData.transactionDate,
        status: txData.status,
        dueDate: txData.dueDate || undefined,
        customerId: txData.customerId || undefined,
        notes: txData.notes || undefined,
        paymentReference: txData.paymentReference || undefined,
      });

      if (created && created.id) {
        setTransactions(prev => [created, ...prev]);
        await loadDataFromBackend();
        return true;
      }
    } catch (e: any) {
      console.warn('Backend create transaction error:', e?.message);
    }

    // Optimistic fallback
    const today = getLocalDateYmd();
    let status = txData.status;
    let daysOverdue: number | undefined;

    if (status === 'PENDING' && txData.dueDate && txData.dueDate < today) {
      status = 'OVERDUE';
      daysOverdue = Math.floor(
        (parseLocalYmd(today).getTime() - parseLocalYmd(txData.dueDate).getTime()) / (1000 * 3600 * 24)
      );
    }

    const newTx: TransactionModel = {
      ...txData,
      id: Date.now(),
      status,
      daysOverdue,
      formattedAmount: 'NPR ' + Number(txData.amount).toLocaleString('en-US', { minimumFractionDigits: 2 }),
      createdByUsername: user?.username || 'admin@shrestha.com',
      createdAt: new Date().toISOString(),
    };

    setTransactions(prev => [newTx, ...prev]);
    return true;
  };

  const deleteTransaction = async (id: number) => {
    if (!isAdmin) {
      Alert.alert(
        'RBAC Permission Denied',
        'Staff Users do not have authorization to delete financial records. Contact an Office Admin.'
      );
      return false;
    }

    try {
      await transactionsApi.delete(id);
    } catch (e: any) {
      console.warn('Backend delete error:', e?.message);
    }

    setTransactions(prev => prev.filter(t => t.id !== id));
    await loadDataFromBackend();
    return true;
  };

  const markAsPaid = async (id: number) => {
    try {
      const updated = await transactionsApi.markAsPaid(id);
      if (updated) {
        setTransactions(prev =>
          prev.map(t => (t.id === id ? { ...t, status: 'PAID', daysOverdue: undefined } : t))
        );
        await loadDataFromBackend();
        return true;
      }
    } catch (e: any) {
      console.warn('Backend markAsPaid error:', e?.message);
    }

    // Optimistic update
    setTransactions(prev =>
      prev.map(t => (t.id === id ? { ...t, status: 'PAID', daysOverdue: undefined } : t))
    );
    return true;
  };

  // =========================================================================
  // Customer Operations Persisted to PostgreSQL Backend
  // =========================================================================

  const addCustomer = async (
    data: Omit<CustomerModel, 'id' | 'createdAt' | 'outstandingBalance' | 'formattedOutstandingBalance' | 'transactionCount'>
  ): Promise<CustomerModel> => {
    try {
      const created = await customersApi.create({
        name: data.name,
        corporateEmail: data.corporateEmail,
        phoneNumber: data.phoneNumber,
        address: data.address,
        panVatNumber: data.panVatNumber,
        active: data.active ?? true,
      });

      if (created && created.id) {
        setCustomers(prev => [created, ...prev]);
        loadDataFromBackend();
        return created;
      }
    } catch (e: any) {
      console.warn('Backend customer create error:', e?.message);
    }

    const newCustomer: CustomerModel = {
      ...data,
      id: Date.now(),
      outstandingBalance: 0,
      formattedOutstandingBalance: 'NPR 0.00',
      transactionCount: 0,
      createdAt: new Date().toISOString(),
    };

    setCustomers(prev => [newCustomer, ...prev]);
    return newCustomer;
  };

  const updateCustomer = async (id: number, data: Partial<CustomerModel>) => {
    try {
      await customersApi.update(id, data);
    } catch (e: any) {
      console.warn('Backend customer update error:', e?.message);
    }

    setCustomers(prev => prev.map(c => (c.id === id ? { ...c, ...data } : c)));
    loadDataFromBackend();
    return true;
  };

  const toggleCustomerActive = async (id: number) => {
    if (!isAdmin) {
      Alert.alert('Permission Denied', 'Only Office Admins can change client active/deactivated status.');
      return false;
    }

    try {
      await customersApi.toggleActive(id);
    } catch (e: any) {
      console.warn('Backend toggleActive error:', e?.message);
    }

    setCustomers(prev =>
      prev.map(c => (c.id === id ? { ...c, active: !c.active } : c))
    );
    loadDataFromBackend();
    return true;
  };

  const refreshData = async () => {
    setIsRefreshing(true);
    await loadDataFromBackend();
    setIsRefreshing(false);
  };

  return (
    <LedgerContext.Provider
      value={{
        timeBucket,
        setTimeBucket,
        transactions,
        filteredTransactions,
        customers,
        auditLogs,
        totalIncome,
        totalExpenses,
        netMargin,
        agingReceivables,
        overdueReceivables,
        overdueTransactions,
        pendingTransactions,
        chartData,
        openingSurplus,
        addTransaction,
        deleteTransaction,
        markAsPaid,
        addCustomer,
        updateCustomer,
        toggleCustomerActive,
        refreshData,
        syncData: loadDataFromBackend,
        isRefreshing,
      }}>
      {children}
    </LedgerContext.Provider>
  );
};

export const useLedger = () => {
  const context = useContext(LedgerContext);
  if (!context) {
    throw new Error('useLedger must be used within a LedgerProvider');
  }
  return context;
};
