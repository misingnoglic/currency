import { useState, useEffect, useMemo, useCallback } from 'react';
import { RefreshCw, ArrowLeftRight, WifiOff } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import {
  fetchRates,
  formatFreshnessLabel,
  getInitialRatesData,
  type RatesData,
} from './services/api';
import {
  evaluatePartialExpression,
  formatCurrencyValue,
  formatResultNumber,
  formatUnitRate,
  hasBinaryOperator,
} from './utils/currencyMath';
import { CurrencySelector } from './components/CurrencySelector';
import { Numpad } from './components/Numpad';
import { UtilityPanels, type ActivePanel } from './components/UtilityPanels';

const triggerHaptic = () => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(15);
    } catch {
      // ignore unsupported environments
    }
  }
};

function App() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      if (r) {
        setInterval(() => {
          r.update();
        }, 60 * 60 * 1000);
      }
    },
  });

  const [storedRates, setStoredRates] = useState<RatesData>(() => getInitialRatesData());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [now, setNow] = useState(() => Date.now());

  const [fromCurrency, setFromCurrency] = useState(
    () => localStorage.getItem('lastFromCurrency') || 'USD',
  );
  const [toCurrency, setToCurrency] = useState(
    () => localStorage.getItem('lastToCurrency') || 'MXN',
  );
  const [amountStr, setAmountStr] = useState('0');
  const [recentCurrencies, setRecentCurrencies] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('recentCurrencies');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Collapsible utility panels state
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [tipPercent, setTipPercent] = useState(0);
  const [splitCount, setSplitCount] = useState(1);

  // Track whether any currency modal is open (disables global calculator hotkeys)
  const [isFromModalOpen, setIsFromModalOpen] = useState(false);
  const [isToModalOpen, setIsToModalOpen] = useState(false);
  const isModalOpen = isFromModalOpen || isToModalOpen;

  const refreshRates = useCallback(async (forceRefresh = false) => {
    setIsRefreshing(true);
    try {
      const result = await fetchRates({ forceRefresh });
      setStoredRates(result.data);
      const offlineNow =
        !result.refreshed &&
        (forceRefresh || (typeof navigator !== 'undefined' && !navigator.onLine));
      setIsOffline(offlineNow);
      setNow(Date.now());
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refreshRates(false);

    const handleOnline = () => {
      setIsOffline(false);
      refreshRates(true);
    };
    const handleOffline = () => {
      setIsOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const tick = setInterval(() => setNow(Date.now()), 60_000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(tick);
    };
  }, [refreshRates]);

  useEffect(() => {
    localStorage.setItem('lastFromCurrency', fromCurrency);
    setRecentCurrencies((prev) => {
      const newRecents = [fromCurrency, ...prev.filter((c) => c !== fromCurrency)].slice(0, 5);
      localStorage.setItem('recentCurrencies', JSON.stringify(newRecents));
      return newRecents;
    });
  }, [fromCurrency]);

  useEffect(() => {
    localStorage.setItem('lastToCurrency', toCurrency);
    setRecentCurrencies((prev) => {
      const newRecents = [toCurrency, ...prev.filter((c) => c !== toCurrency)].slice(0, 5);
      localStorage.setItem('recentCurrencies', JSON.stringify(newRecents));
      return newRecents;
    });
  }, [toCurrency]);

  const handleInput = useCallback((val: string) => {
    triggerHaptic();
    setAmountStr((prev) => {
      const isOperator = ['+', '-', '*', '/'].includes(val);

      if (val === '.') {
        const parts = prev.split(/[+\-*/]/);
        const lastPart = parts[parts.length - 1];
        if (lastPart.includes('.')) return prev;
        if (lastPart === '') return prev + '0.';
        return prev + '.';
      }

      if (isOperator) {
        if (prev === '0' || prev === '') {
          if (val === '-') return '-';
          return '0';
        }
        if (prev === '-') {
          return val === '-' ? '-' : '0';
        }
        const lastChar = prev.slice(-1);
        if (['+', '-', '*', '/'].includes(lastChar)) {
          // Allow unary minus after * or / (e.g. 10 * -2)
          if (val === '-' && (lastChar === '*' || lastChar === '/')) {
            return prev.length < 32 ? prev + '-' : prev;
          }
          // Replace trailing operator(s)
          return prev.replace(/[+\-*/]+$/, '') + val;
        }
        if (prev.length >= 32) return prev;
        return prev + val;
      }

      if (prev === '0') return val === '000' ? '0' : val;
      if (prev === '-0') return val === '000' ? '-0' : '-' + val;

      if (prev.length + val.length > 32) return prev;
      return prev + val;
    });
  }, []);

  const handleCalculate = useCallback(() => {
    triggerHaptic();
    setAmountStr((prev) => {
      const result = evaluatePartialExpression(prev);
      if (result === null) return prev;
      return formatResultNumber(result);
    });
  }, []);

  const handleBackspace = useCallback(() => {
    triggerHaptic();
    setAmountStr((prev) => {
      if (prev.length <= 1) return '0';
      return prev.slice(0, -1);
    });
  }, []);

  const clearInput = useCallback(() => {
    triggerHaptic();
    setAmountStr('0');
  }, []);

  const switchCurrencies = useCallback(() => {
    triggerHaptic();
    setFromCurrency(toCurrency);
    setToCurrency(fromCurrency);
  }, [fromCurrency, toCurrency]);

  const handleSelectQuickAmount = useCallback((val: number) => {
    triggerHaptic();
    setAmountStr(String(val));
  }, []);

  const handleTogglePanel = useCallback((panel: 'tip' | 'table') => {
    triggerHaptic();
    setActivePanel((prev) => (prev === panel ? 'none' : panel));
  }, []);

  // Full desktop keyboard support when the currency selector modal is closed
  useEffect(() => {
    if (isModalOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('dialog[open]')) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key;
      if (/^[0-9]$/.test(key) || key === '.') {
        e.preventDefault();
        handleInput(key);
      } else if (key === '+' || key === '-' || key === '*' || key === '/') {
        e.preventDefault();
        handleInput(key);
      } else if (key === 'Enter' || key === '=') {
        e.preventDefault();
        handleCalculate();
      } else if (key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (key === 'Escape' || key === 'Delete') {
        e.preventDefault();
        clearInput();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen, handleInput, handleCalculate, handleBackspace, clearInput]);

  const rates = storedRates.rates;

  const parsedAmount = useMemo(() => {
    const val = evaluatePartialExpression(amountStr);
    return val ?? 0;
  }, [amountStr]);

  const unitRate = useMemo(() => {
    const fromRate = rates[fromCurrency];
    const toRate = rates[toCurrency];
    if (!fromRate || !toRate) return null;
    return toRate / fromRate;
  }, [fromCurrency, toCurrency, rates]);

  const convertedAmount = useMemo(() => {
    if (unitRate === null) return 0;
    return parsedAmount * unitRate;
  }, [parsedAmount, unitRate]);

  const formattedConverted = useMemo(
    () => formatCurrencyValue(convertedAmount, toCurrency),
    [convertedAmount, toCurrency],
  );

  const formattedAmount = useMemo(() => {
    try {
      if (amountStr === '-') return '−';
      const tokens = amountStr.split(/([+\-*/])/);
      return tokens
        .map((token, idx) => {
          if (['+', '-', '*', '/'].includes(token)) {
            // Render leading unary minus or minus after * / tightly
            const prevToken = tokens[idx - 1];
            const prevPrevToken = tokens[idx - 2];
            const isUnary =
              token === '-' &&
              (idx === 1 && prevToken === ''
                ? true
                : prevToken === '' && (prevPrevToken === '*' || prevPrevToken === '/'));
            if (isUnary) return '−';
            const opMap: Record<string, string> = {
              '*': ' × ',
              '/': ' ÷ ',
              '+': ' + ',
              '-': ' − ',
            };
            return opMap[token];
          }
          if (!token) return '';
          const parts = token.split('.');
          const main = parseInt(parts[0], 10);
          if (Number.isNaN(main)) return token;
          const mainStr = main.toLocaleString('en-US');
          return parts.length > 1 ? `${mainStr}.${parts[1]}` : mainStr;
        })
        .join('');
    } catch {
      return amountStr;
    }
  }, [amountStr]);

  const showIntermediateResult = useMemo(() => hasBinaryOperator(amountStr), [amountStr]);

  const formattedIntermediate = useMemo(() => {
    if (!showIntermediateResult) return null;
    return formatCurrencyValue(parsedAmount, fromCurrency);
  }, [showIntermediateResult, parsedAmount, fromCurrency]);

  const freshnessLabel = useMemo(
    () => formatFreshnessLabel(storedRates, !isOffline, now),
    [storedRates, isOffline, now],
  );

  return (
    <main className="app-container">
      <header className="header">
        <div className="status-bar" aria-live="polite">
          <span className="unit-rate tabular-nums">
            {unitRate !== null
              ? `1 ${fromCurrency} = ${formatUnitRate(unitRate)} ${toCurrency}`
              : 'Rate unavailable'}
          </span>

          <div className="status-meta">
            <span className={`freshness-pill ${isOffline ? 'offline' : ''}`}>
              {isOffline ? (
                <WifiOff size={11} aria-hidden="true" />
              ) : (
                <span className="status-dot" aria-hidden="true" />
              )}
              <span>{freshnessLabel}</span>
            </span>

            <button
              type="button"
              className="refresh-btn"
              aria-label="Refresh exchange rates"
              disabled={isRefreshing}
              onClick={() => refreshRates(true)}
            >
              <RefreshCw
                size={13}
                className={isRefreshing ? 'spin' : ''}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        <div className="currency-controls-row">
          <CurrencySelector
            label="From"
            selectedCurrency={fromCurrency}
            onSelect={setFromCurrency}
            rates={rates}
            recentCurrencies={recentCurrencies}
            onOpenChange={setIsFromModalOpen}
          />

          <button
            type="button"
            className="switch-btn"
            aria-label="Swap currencies"
            onClick={switchCurrencies}
          >
            <ArrowLeftRight size={16} aria-hidden="true" />
          </button>

          <CurrencySelector
            label="To"
            selectedCurrency={toCurrency}
            onSelect={setToCurrency}
            rates={rates}
            recentCurrencies={recentCurrencies}
            onOpenChange={setIsToModalOpen}
          />
        </div>
      </header>

      <section
        className={`display-area ${activePanel !== 'none' ? 'compact' : ''}`}
        aria-label="Conversion result"
      >
        <div className="display-card">
          <div className="display-row-top">
            <span className="display-currency-tag">{fromCurrency}</span>
            <div className="amount-display tabular-nums" title={formattedAmount}>
              {formattedAmount}
            </div>
          </div>

          {formattedIntermediate && (
            <div className="intermediate-result tabular-nums">= {formattedIntermediate}</div>
          )}

          <div className="display-divider" />

          <div className="display-row-bottom">
            <span className="display-currency-tag">{toCurrency}</span>
            <div className="converted-display tabular-nums">{formattedConverted}</div>
          </div>
        </div>
      </section>

      <UtilityPanels
        activePanel={activePanel}
        onTogglePanel={handleTogglePanel}
        amount={parsedAmount}
        fromCurrency={fromCurrency}
        toCurrency={toCurrency}
        rates={rates}
        tipPercent={tipPercent}
        onTipChange={setTipPercent}
        splitCount={splitCount}
        onSplitChange={setSplitCount}
        onSelectAmount={handleSelectQuickAmount}
      />

      <Numpad
        onInput={handleInput}
        onClear={clearInput}
        onBackspace={handleBackspace}
        onCalculate={handleCalculate}
      />

      {needRefresh && (
        <div className="update-toast" role="status">
          <span>New version available</span>
          <button
            type="button"
            onClick={() => updateServiceWorker(true)}
            className="update-btn"
          >
            Update
          </button>
        </div>
      )}
    </main>
  );
}

export default App;
