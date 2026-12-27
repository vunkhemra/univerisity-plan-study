import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { formatCurrency, formatCurrencyPrecise, USD_TO_KHR_RATE } from '../utils/date.js';

const STORAGE_KEY = 'university_hub_currency';

const CurrencyContext = createContext(null);

function readInitialCurrency() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'KHR' ? 'KHR' : 'USD';
  } catch {
    return 'USD';
  }
}

export function CurrencyProvider({ children }) {
  const [currency, setCurrencyState] = useState(readInitialCurrency);

  const setCurrency = useCallback((next) => {
    const normalized = next === 'KHR' ? 'KHR' : 'USD';
    setCurrencyState(normalized);
    try {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // Ignore storage errors (private mode, quota, etc.)
    }
  }, []);

  const toggleCurrency = useCallback(() => {
    setCurrency(currency === 'USD' ? 'KHR' : 'USD');
  }, [currency, setCurrency]);

  const format = useCallback((amount) => formatCurrency(amount, currency), [currency]);
  const formatPrecise = useCallback((amount) => formatCurrencyPrecise(amount, currency), [currency]);

  const value = useMemo(
    () => ({
      currency,
      rate: USD_TO_KHR_RATE,
      setCurrency,
      toggleCurrency,
      format,
      formatPrecise,
    }),
    [currency, setCurrency, toggleCurrency, format, formatPrecise],
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used inside <CurrencyProvider>');
  return ctx;
}
