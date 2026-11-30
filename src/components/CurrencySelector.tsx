import { useState, useMemo, useCallback, useRef, useEffect, useId } from 'react';
import { ChevronDown, Search, X, Check } from 'lucide-react';
import type { CurrencyRates } from '../services/api';

interface CurrencySelectorProps {
  label: string;
  selectedCurrency: string;
  onSelect: (currency: string) => void;
  rates: CurrencyRates;
  recentCurrencies?: string[];
  onOpenChange?: (open: boolean) => void;
}

export function CurrencySelector({
  label,
  selectedCurrency,
  onSelect,
  rates,
  recentCurrencies,
  onOpenChange,
}: CurrencySelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  const currencyNames = useMemo(() => {
    try {
      return new Intl.DisplayNames(['en'], { type: 'currency' });
    } catch {
      return null;
    }
  }, []);

  const getCurrencyName = useCallback(
    (code: string) => {
      if (!currencyNames) return code;
      try {
        return currencyNames.of(code) || code;
      } catch {
        return code;
      }
    },
    [currencyNames],
  );

  const availableCurrencies = useMemo(() => {
    const codes = Object.keys(rates);
    if (!codes.includes('USD')) {
      codes.push('USD');
    }
    return codes.sort();
  }, [rates]);

  const filteredCurrencies = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) return availableCurrencies;
    return availableCurrencies.filter(code => {
      const name = getCurrencyName(code).toLowerCase();
      return code.toLowerCase().includes(trimmed) || name.includes(trimmed);
    });
  }, [searchQuery, availableCurrencies, getCurrencyName]);

  const recentFiltered = useMemo(() => {
    if (!recentCurrencies || recentCurrencies.length === 0) return [];
    return recentCurrencies.filter(c => availableCurrencies.includes(c));
  }, [recentCurrencies, availableCurrencies]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
      // Ensure search input is focused on repeat opens as well as initial open
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    } else if (dialog.open) {
      dialog.close();
    }

    onOpenChange?.(isOpen);
  }, [isOpen, onOpenChange]);

  const closeModal = () => {
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleSelect = (code: string) => {
    onSelect(code);
    closeModal();
  };

  // Fallback light-dismiss for browsers without native dialog closedby="any" (e.g. Safari)
  const isPointerOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  const handleDialogPointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    pressedOutsideRef.current = isPointerOutside(e);
  };

  const handleDialogPointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    if (pressedOutsideRef.current && isPointerOutside(e)) {
      closeModal();
    }
    pressedOutsideRef.current = false;
  };

  const selectedName = getCurrencyName(selectedCurrency);

  return (
    <>
      <div className="currency-input">
        <span className="currency-input-label">{label}</span>
        <button
          type="button"
          className="currency-select-btn"
          onClick={() => setIsOpen(true)}
          aria-label={`Select ${label} currency, currently ${selectedCurrency}`}
        >
          <span className="currency-select-text">
            <span className="currency-select-code">{selectedCurrency}</span>
            {selectedName !== selectedCurrency && (
              <span className="currency-select-sub">{selectedName}</span>
            )}
          </span>
          <ChevronDown size={16} className="currency-select-chevron" />
        </button>
      </div>

      <dialog
        ref={dialogRef}
        className="currency-dialog"
        aria-labelledby={titleId}
        onClose={closeModal}
        onPointerDown={handleDialogPointerDown}
        onPointerUp={handleDialogPointerUp}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div className="modal-header">
          <h1 id={titleId} className="modal-title">
            Select {label} Currency
          </h1>
          <button
            type="button"
            className="close-btn"
            aria-label="Close currency selector"
            onClick={closeModal}
          >
            <X size={18} />
          </button>
        </div>

        <div className="search-input-wrapper">
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            autoFocus
            className="search-input"
            placeholder="Search code or currency name..."
            aria-label="Search currencies"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="currency-list">
          {!searchQuery.trim() && recentFiltered.length > 0 && (
            <div className="currency-section">
              <div className="section-title">Recent</div>
              {recentFiltered.map(code => {
                const name = getCurrencyName(code);
                const isSelected = selectedCurrency === code;
                return (
                  <button
                    type="button"
                    key={`recent-${code}`}
                    className={`currency-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelect(code)}
                  >
                    <span className="currency-item-info">
                      <span className="currency-code">{code}</span>
                      <span className="currency-name">{code !== name ? name : ''}</span>
                    </span>
                    {isSelected && <Check size={16} aria-hidden="true" />}
                  </button>
                );
              })}
              <div className="section-title section-title-spaced">All Currencies</div>
            </div>
          )}

          {filteredCurrencies.length > 0 ? (
            filteredCurrencies.map(code => {
              const name = getCurrencyName(code);
              const isSelected = selectedCurrency === code;
              return (
                <button
                  type="button"
                  key={code}
                  className={`currency-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleSelect(code)}
                >
                  <span className="currency-item-info">
                    <span className="currency-code">{code}</span>
                    <span className="currency-name">{code !== name ? name : ''}</span>
                  </span>
                  {isSelected && <Check size={16} aria-hidden="true" />}
                </button>
              );
            })
          ) : (
            <div className="currency-empty">No currencies found</div>
          )}
        </div>
      </dialog>
    </>
  );
}
