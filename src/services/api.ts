export interface CurrencyRates {
  [currencyCode: string]: number;
}

export type RateSource = 'fxratesapi' | 'open.er-api' | 'fallback';

export interface RatesData {
  base: string;
  rates: CurrencyRates;
  updatedAt: number;
  source: RateSource;
}

const CACHE_KEY = 'rates_cache';
const CACHE_EXPIRY_MS = 60 * 60 * 1000; // 1 hour
const FETCH_TIMEOUT_MS = 5_000;
const MIN_VALID_RATES = 10;

const PRIMARY_URL = 'https://api.fxratesapi.com/latest?base=USD';
const FALLBACK_URL = 'https://open.er-api.com/v6/latest/USD';

/**
 * Bundled baseline rates relative to USD so the converter works immediately
 * even if opened offline on the very first visit.
 */
export const FALLBACK_RATES: CurrencyRates = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 152.5,
  CAD: 1.39,
  AUD: 1.53,
  CHF: 0.88,
  CNY: 7.24,
  HKD: 7.78,
  NZD: 1.68,
  SEK: 10.75,
  KRW: 1390,
  SGD: 1.34,
  NOK: 10.95,
  MXN: 19.8,
  INR: 84.4,
  ZAR: 18.1,
  TRY: 34.4,
  BRL: 5.78,
  TWD: 32.4,
  DKK: 6.87,
  PLN: 4.04,
  THB: 34.5,
  IDR: 15850,
  HUF: 382,
  CZK: 23.4,
  ILS: 3.74,
  CLP: 970,
  PHP: 58.6,
  AED: 3.6725,
  COP: 4380,
  SAR: 3.75,
  MYR: 4.44,
  RON: 4.58,
  VND: 25350,
  ARS: 1005,
  PEN: 3.77,
  UAH: 41.3,
  EGP: 49.3,
  NGN: 1650,
  PKR: 278,
  BDT: 119.5,
  MAD: 9.92,
  ISK: 138,
};

export const FALLBACK_DATA: RatesData = {
  base: 'USD',
  rates: FALLBACK_RATES,
  updatedAt: 0,
  source: 'fallback',
};

function validateRates(raw: unknown): CurrencyRates | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const cleaned: CurrencyRates = {};
  for (const [code, value] of Object.entries(raw as Record<string, unknown>)) {
    if (
      /^[A-Z]{3}$/.test(code) &&
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value > 0
    ) {
      cleaned[code] = value;
    }
  }

  if (Object.keys(cleaned).length < MIN_VALID_RATES) {
    return null;
  }

  // Ensure base USD is always present and normalized
  if (!cleaned.USD) {
    cleaned.USD = 1;
  }

  // Sanity check that key major currencies exist
  if (!cleaned.EUR || !cleaned.GBP || !cleaned.JPY) {
    return null;
  }

  return cleaned;
}

export function readCachedRates(): RatesData | null {
  if (typeof localStorage === 'undefined') return null;

  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rates = validateRates(parsed.rates);
    if (!rates) return null;

    // Support both new { base, rates, updatedAt, source } and legacy { timestamp, rates }
    const updatedAt =
      typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
        ? parsed.updatedAt
        : typeof parsed.timestamp === 'number' && Number.isFinite(parsed.timestamp)
          ? parsed.timestamp
          : Date.now();

    const base = typeof parsed.base === 'string' && parsed.base ? parsed.base : 'USD';
    const source: RateSource =
      parsed.source === 'fxratesapi' ||
      parsed.source === 'open.er-api' ||
      parsed.source === 'fallback'
        ? parsed.source
        : 'fxratesapi';

    return { base, rates, updatedAt, source };
  } catch {
    return null;
  }
}

function writeCachedRates(data: RatesData): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function getInitialRatesData(): RatesData {
  return readCachedRates() ?? FALLBACK_DATA;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromFxRatesApi(): Promise<RatesData> {
  const data = (await fetchJsonWithTimeout(PRIMARY_URL)) as {
    success?: boolean;
    base?: string;
    rates?: unknown;
  };

  if (data.success === false) {
    throw new Error('fxratesapi returned success=false');
  }

  const rates = validateRates(data.rates);
  if (!rates) {
    throw new Error('fxratesapi returned invalid rates payload');
  }

  return {
    base: typeof data.base === 'string' && data.base ? data.base : 'USD',
    rates,
    updatedAt: Date.now(),
    source: 'fxratesapi',
  };
}

async function fetchFromOpenErApi(): Promise<RatesData> {
  const data = (await fetchJsonWithTimeout(FALLBACK_URL)) as {
    result?: string;
    base_code?: string;
    rates?: unknown;
  };

  if (data.result && data.result !== 'success') {
    throw new Error(`open.er-api returned result=${data.result}`);
  }

  const rates = validateRates(data.rates);
  if (!rates) {
    throw new Error('open.er-api returned invalid rates payload');
  }

  return {
    base: typeof data.base_code === 'string' && data.base_code ? data.base_code : 'USD',
    rates,
    updatedAt: Date.now(),
    source: 'open.er-api',
  };
}

export interface FetchRatesResult {
  data: RatesData;
  refreshed: boolean;
}

export async function fetchRates(options?: { forceRefresh?: boolean }): Promise<FetchRatesResult> {
  const forceRefresh = options?.forceRefresh ?? false;
  const cached = readCachedRates();
  const now = Date.now();

  if (!forceRefresh && cached && cached.source !== 'fallback' && now - cached.updatedAt < CACHE_EXPIRY_MS) {
    return { data: cached, refreshed: false };
  }

  try {
    const fresh = await fetchFromFxRatesApi();
    writeCachedRates(fresh);
    return { data: fresh, refreshed: true };
  } catch (primaryErr) {
    console.warn('Primary rates API failed, trying fallback:', primaryErr);
  }

  try {
    const secondary = await fetchFromOpenErApi();
    writeCachedRates(secondary);
    return { data: secondary, refreshed: true };
  } catch (secondaryErr) {
    console.warn('Secondary rates API failed:', secondaryErr);
  }

  if (cached) {
    return { data: cached, refreshed: false };
  }

  return { data: FALLBACK_DATA, refreshed: false };
}

function formatShortDate(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
      new Date(timestamp)
    );
  } catch {
    return new Date(timestamp).toDateString();
  }
}

export function formatFreshnessLabel(
  data: RatesData,
  isOnline: boolean,
  now = Date.now()
): string {
  if (data.source === 'fallback' || data.updatedAt <= 0) {
    return isOnline ? 'Built-in rates' : 'Offline · Built-in rates';
  }

  if (!isOnline) {
    return `Offline · Cached ${formatShortDate(data.updatedAt)}`;
  }

  const diffMs = Math.max(0, now - data.updatedAt);
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) return 'Updated just now';
  if (diffMin < 60) return `Updated ${diffMin}m ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Updated ${diffHours}h ago`;

  return `Cached ${formatShortDate(data.updatedAt)}`;
}
