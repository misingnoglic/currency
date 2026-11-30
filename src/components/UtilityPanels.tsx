import { useMemo } from 'react';
import { ChevronDown, Minus, Percent, Plus, Table2, Users } from 'lucide-react';
import { type CurrencyRates } from '../services/api';
import { formatCurrencyValue, getQuickTableAmounts } from '../utils/currencyMath';

export type ActivePanel = 'none' | 'tip' | 'table';

interface UtilityPanelsProps {
  activePanel: ActivePanel;
  onTogglePanel: (panel: 'tip' | 'table') => void;
  amount: number;
  fromCurrency: string;
  toCurrency: string;
  rates: CurrencyRates;
  tipPercent: number;
  onTipChange: (percent: number) => void;
  splitCount: number;
  onSplitChange: (count: number) => void;
  onSelectAmount: (amount: number) => void;
}

const TIP_OPTIONS = [0, 10, 15, 20] as const;

export function UtilityPanels({
  activePanel,
  onTogglePanel,
  amount,
  fromCurrency,
  toCurrency,
  rates,
  tipPercent,
  onTipChange,
  splitCount,
  onSplitChange,
  onSelectAmount,
}: UtilityPanelsProps) {
  const fromRate = rates[fromCurrency] ?? 1;
  const toRate = rates[toCurrency] ?? 1;

  const convert = (val: number) => (val / fromRate) * toRate;

  const tipSummary = useMemo(() => {
    const base = Math.max(0, amount);
    const totalFrom = base * (1 + tipPercent / 100);
    const totalTo = (totalFrom / fromRate) * toRate;
    const perPersonFrom = totalFrom / splitCount;
    const perPersonTo = totalTo / splitCount;
    return { totalFrom, totalTo, perPersonFrom, perPersonTo };
  }, [amount, tipPercent, splitCount, fromRate, toRate]);

  const quickAmounts = useMemo(
    () => getQuickTableAmounts(fromCurrency, rates),
    [fromCurrency, rates],
  );

  const hasTipOrSplit = tipPercent > 0 || splitCount > 1;

  return (
    <section className="utility-section" aria-label="Calculator utilities">
      <div className="utility-bar">
        <button
          type="button"
          className={`utility-toggle ${activePanel === 'tip' ? 'active' : ''}`}
          aria-expanded={activePanel === 'tip'}
          aria-controls="panel-tip-split"
          onClick={() => onTogglePanel('tip')}
        >
          <span className="utility-toggle-label">
            <Percent size={13} aria-hidden="true" />
            <span>Tip &amp; Split</span>
            {hasTipOrSplit && (
              <span className="utility-badge tabular-nums">
                {tipPercent > 0 ? `+${tipPercent}%` : ''}
                {tipPercent > 0 && splitCount > 1 ? ' · ' : ''}
                {splitCount > 1 ? `÷${splitCount}` : ''}
              </span>
            )}
          </span>
          <ChevronDown
            size={14}
            className={`utility-chevron ${activePanel === 'tip' ? 'rotated' : ''}`}
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          className={`utility-toggle ${activePanel === 'table' ? 'active' : ''}`}
          aria-expanded={activePanel === 'table'}
          aria-controls="panel-quick-table"
          onClick={() => onTogglePanel('table')}
        >
          <span className="utility-toggle-label">
            <Table2 size={13} aria-hidden="true" />
            <span>Quick Table</span>
          </span>
          <ChevronDown
            size={14}
            className={`utility-chevron ${activePanel === 'table' ? 'rotated' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {activePanel === 'tip' && (
        <div id="panel-tip-split" className="utility-panel">
          <div className="tip-controls-row">
            <div className="tip-chips" role="group" aria-label="Tip percentage">
              {TIP_OPTIONS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  className={`tip-chip tabular-nums ${tipPercent === pct ? 'selected' : ''}`}
                  aria-pressed={tipPercent === pct}
                  onClick={() => onTipChange(pct)}
                >
                  {pct}%
                </button>
              ))}
            </div>

            <div className="split-stepper" role="group" aria-label="Split bill between people">
              <Users size={13} className="split-icon" aria-hidden="true" />
              <button
                type="button"
                className="stepper-btn"
                aria-label="Decrease split"
                disabled={splitCount <= 1}
                onClick={() => onSplitChange(Math.max(1, splitCount - 1))}
              >
                <Minus size={12} aria-hidden="true" />
              </button>
              <span className="stepper-value tabular-nums">{splitCount}</span>
              <button
                type="button"
                className="stepper-btn"
                aria-label="Increase split"
                disabled={splitCount >= 20}
                onClick={() => onSplitChange(Math.min(20, splitCount + 1))}
              >
                <Plus size={12} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="tip-results-grid">
            <div className="tip-result-cell">
              <span className="tip-result-label">Total</span>
              <span className="tip-result-primary tabular-nums">
                {formatCurrencyValue(tipSummary.totalTo, toCurrency)}
              </span>
              <span className="tip-result-secondary tabular-nums">
                {formatCurrencyValue(tipSummary.totalFrom, fromCurrency)}
              </span>
            </div>
            <div className="tip-result-cell">
              <span className="tip-result-label">
                Per person {splitCount > 1 ? `(÷${splitCount})` : ''}
              </span>
              <span className="tip-result-primary tabular-nums">
                {formatCurrencyValue(tipSummary.perPersonTo, toCurrency)}
              </span>
              <span className="tip-result-secondary tabular-nums">
                {formatCurrencyValue(tipSummary.perPersonFrom, fromCurrency)}
              </span>
            </div>
          </div>
        </div>
      )}

      {activePanel === 'table' && (
        <div id="panel-quick-table" className="utility-panel">
          <div className="quick-table-grid">
            {quickAmounts.map((val) => {
              const converted = convert(val);
              return (
                <button
                  key={val}
                  type="button"
                  className="quick-table-row"
                  onClick={() => onSelectAmount(val)}
                >
                  <span className="quick-table-from tabular-nums">
                    {formatCurrencyValue(val, fromCurrency, { maximumFractionDigits: 0 })}
                  </span>
                  <span className="quick-table-to tabular-nums">
                    {formatCurrencyValue(converted, toCurrency)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
