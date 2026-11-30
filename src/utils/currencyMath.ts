type Token =
  | { type: 'number'; value: number }
  | { type: 'operator'; value: '+' | '-' | '*' | '/' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenize(input: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      tokens.push({ type: 'operator', value: ch });
      i++;
      continue;
    }

    if (ch === '×') {
      tokens.push({ type: 'operator', value: '*' });
      i++;
      continue;
    }

    if (ch === '÷') {
      tokens.push({ type: 'operator', value: '/' });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    if ((ch >= '0' && ch <= '9') || ch === '.') {
      const start = i;
      let hasDigit = false;
      let hasDot = false;

      while (i < input.length) {
        const c = input[i];
        if (c >= '0' && c <= '9') {
          hasDigit = true;
          i++;
        } else if (c === '.') {
          if (hasDot) return null;
          hasDot = true;
          i++;
        } else {
          break;
        }
      }

      if (!hasDigit) return null;
      const num = Number(input.slice(start, i));
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: 'number', value: num });
      continue;
    }

    return null;
  }

  return tokens;
}

class ExpressionParser {
  private readonly tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  parse(): number | null {
    if (this.tokens.length === 0) return null;
    const value = this.parseExpression();
    if (value === null || this.pos !== this.tokens.length) {
      return null;
    }
    if (!Number.isFinite(value)) return null;
    return Object.is(value, -0) ? 0 : value;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  // expr -> term (('+' | '-') term)*
  private parseExpression(): number | null {
    let left = this.parseTerm();
    if (left === null) return null;

    while (true) {
      const token = this.peek();
      if (token?.type === 'operator' && (token.value === '+' || token.value === '-')) {
        this.consume();
        const right = this.parseTerm();
        if (right === null) return null;
        left = token.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }

    return left;
  }

  // term -> unary (('*' | '/') unary)*
  private parseTerm(): number | null {
    let left = this.parseUnary();
    if (left === null) return null;

    while (true) {
      const token = this.peek();
      if (token?.type === 'operator' && (token.value === '*' || token.value === '/')) {
        this.consume();
        const right = this.parseUnary();
        if (right === null) return null;
        if (token.value === '/') {
          if (right === 0) return null;
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }

    return left;
  }

  // unary -> ('-' | '+') unary | primary
  private parseUnary(): number | null {
    const token = this.peek();
    if (token?.type === 'operator' && (token.value === '-' || token.value === '+')) {
      this.consume();
      const operand = this.parseUnary();
      if (operand === null) return null;
      return token.value === '-' ? -operand : operand;
    }
    return this.parsePrimary();
  }

  // primary -> NUMBER | '(' expr ')'
  private parsePrimary(): number | null {
    const token = this.peek();
    if (!token) return null;

    if (token.type === 'number') {
      this.consume();
      return token.value;
    }

    if (token.type === 'lparen') {
      this.consume();
      const value = this.parseExpression();
      if (value === null) return null;
      if (this.peek()?.type !== 'rparen') return null;
      this.consume();
      return value;
    }

    return null;
  }
}

/**
 * Safely evaluates an arithmetic expression using recursive-descent parsing.
 * Supports +, -, *, /, unary minus/plus, decimals, and parentheses with
 * standard operator precedence. Returns null on invalid input or division by zero.
 */
export function evaluateExpression(input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const tokens = tokenize(trimmed);
  if (!tokens) return null;

  return new ExpressionParser(tokens).parse();
}

/**
 * Evaluates an in-progress calculator expression by stripping trailing
 * operators or decimal points before evaluating.
 */
export function evaluatePartialExpression(input: string): number | null {
  const sanitized = input.trim().replace(/[+\-*/×÷.]+$/, '');
  if (!sanitized) return 0;
  return evaluateExpression(sanitized);
}

/**
 * Formats a computed number cleanly for the calculator input string,
 * avoiding floating-point artifacts like 0.30000000000000004.
 */
export function formatResultNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Number(value.toFixed(6));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

/**
 * Returns true if the expression contains a binary operator (not just a leading minus).
 */
export function hasBinaryOperator(input: string): boolean {
  const sanitized = input.trim().replace(/[+\-*/×÷.]+$/, '');
  return /[+\-*/×÷]/.test(sanitized.replace(/^[+-]/, ''));
}

/**
 * Formats a numeric value in the given ISO currency code, with graceful fallback.
 */
export function formatCurrencyValue(
  amount: number,
  currency: string,
  options?: { maximumFractionDigits?: number; minimumFractionDigits?: number }
): string {
  const safeAmount = Number.isFinite(amount) ? (Object.is(amount, -0) ? 0 : amount) : 0;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: options?.maximumFractionDigits ?? 2,
      minimumFractionDigits: options?.minimumFractionDigits,
    }).format(safeAmount);
  } catch {
    return `${safeAmount.toFixed(options?.maximumFractionDigits ?? 2)} ${currency}`;
  }
}

/**
 * Formats a unit exchange rate with precision appropriate to its magnitude.
 */
export function formatUnitRate(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '—';
  if (rate >= 1000) {
    return rate.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  if (rate >= 100) {
    return rate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (rate >= 1) {
    return rate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }
  if (rate >= 0.01) {
    return rate.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  }
  return rate.toLocaleString('en-US', { minimumFractionDigits: 6, maximumFractionDigits: 6 });
}

/**
 * Returns common quick-reference amounts scaled to the active From currency.
 */
export function getQuickTableAmounts(
  fromCurrency: string,
  rates: Record<string, number> | null
): number[] {
  const usdRate = rates?.[fromCurrency] ?? 1;
  if (usdRate >= 5000) return [10000, 20000, 50000, 100000, 200000, 500000];
  if (usdRate >= 500) return [1000, 5000, 10000, 20000, 50000, 100000];
  if (usdRate >= 50) return [100, 500, 1000, 2000, 5000, 10000];
  if (usdRate >= 8) return [50, 100, 200, 500, 1000, 2000];
  return [1, 5, 10, 20, 50, 100];
}
