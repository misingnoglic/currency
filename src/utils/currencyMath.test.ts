import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateExpression,
  evaluatePartialExpression,
  formatResultNumber,
  formatUnitRate,
  getQuickTableAmounts,
  hasBinaryOperator,
} from './currencyMath.ts';

describe('evaluateExpression', () => {
  it('parses integers and decimals', () => {
    assert.equal(evaluateExpression('0'), 0);
    assert.equal(evaluateExpression('42'), 42);
    assert.equal(evaluateExpression('3.14159'), 3.14159);
    assert.equal(evaluateExpression('.5'), 0.5);
    assert.equal(evaluateExpression('12.'), 12);
  });

  it('handles basic arithmetic operations', () => {
    assert.equal(evaluateExpression('10 + 5'), 15);
    assert.equal(evaluateExpression('10 - 5'), 5);
    assert.equal(evaluateExpression('10 * 5'), 50);
    assert.equal(evaluateExpression('10 / 4'), 2.5);
    assert.equal(evaluateExpression('10 × 5'), 50);
    assert.equal(evaluateExpression('10 ÷ 4'), 2.5);
  });

  it('respects operator precedence and left-associativity', () => {
    assert.equal(evaluateExpression('2 + 3 * 4'), 14);
    assert.equal(evaluateExpression('2 * 3 + 4'), 10);
    assert.equal(evaluateExpression('20 - 12 / 4'), 17);
    assert.equal(evaluateExpression('10 - 3 - 2'), 5);
    assert.equal(evaluateExpression('24 / 6 / 2'), 2);
    assert.equal(evaluateExpression('2 + 3 * 4 - 6 / 2'), 11);
  });

  it('handles unary minus and unary plus', () => {
    assert.equal(evaluateExpression('-5'), -5);
    assert.equal(evaluateExpression('--5'), 5);
    assert.equal(evaluateExpression('-5 + 10'), 5);
    assert.equal(evaluateExpression('10 * -2'), -20);
    assert.equal(evaluateExpression('10 + -3.5'), 6.5);
    assert.equal(evaluateExpression('+7'), 7);
    assert.equal(Object.is(evaluateExpression('-0'), 0), true);
  });

  it('handles parentheses when provided', () => {
    assert.equal(evaluateExpression('(2 + 3) * 4'), 20);
    assert.equal(evaluateExpression('-(2 + 3)'), -5);
  });

  it('returns null on division by zero', () => {
    assert.equal(evaluateExpression('10 / 0'), null);
    assert.equal(evaluateExpression('10 / (5 - 5)'), null);
  });

  it('rejects malformed or unsafe input', () => {
    assert.equal(evaluateExpression(''), null);
    assert.equal(evaluateExpression('   '), null);
    assert.equal(evaluateExpression('.'), null);
    assert.equal(evaluateExpression('1.2.3'), null);
    assert.equal(evaluateExpression('5 +'), null);
    assert.equal(evaluateExpression('* 5'), null);
    assert.equal(evaluateExpression('1 + 2)'), null);
    assert.equal(evaluateExpression('(1 + 2'), null);
    assert.equal(evaluateExpression('process.exit(1)'), null);
    assert.equal(evaluateExpression('alert(1)'), null);
    assert.equal(evaluateExpression('1; 2'), null);
  });
});

describe('evaluatePartialExpression', () => {
  it('evaluates expressions with trailing operators or decimal points', () => {
    assert.equal(evaluatePartialExpression('25+'), 25);
    assert.equal(evaluatePartialExpression('10+5*'), 15);
    assert.equal(evaluatePartialExpression('12.'), 12);
    assert.equal(evaluatePartialExpression('-'), 0);
    assert.equal(evaluatePartialExpression(''), 0);
  });
});

describe('formatResultNumber', () => {
  it('rounds floating-point artifacts cleanly', () => {
    assert.equal(formatResultNumber(0.1 + 0.2), '0.3');
    assert.equal(formatResultNumber(-0), '0');
    assert.equal(formatResultNumber(10 / 3), '3.333333');
  });
});

describe('hasBinaryOperator', () => {
  it('detects binary operators while ignoring leading unary minus and trailing ops', () => {
    assert.equal(hasBinaryOperator('100'), false);
    assert.equal(hasBinaryOperator('-100'), false);
    assert.equal(hasBinaryOperator('100+'), false);
    assert.equal(hasBinaryOperator('100+50'), true);
    assert.equal(hasBinaryOperator('-100*2'), true);
  });
});

describe('formatUnitRate and getQuickTableAmounts', () => {
  it('formats unit rates by magnitude', () => {
    assert.equal(formatUnitRate(18.42345), '18.4235');
    assert.equal(formatUnitRate(154.2), '154.20');
    assert.equal(formatUnitRate(0.05432), '0.0543');
    assert.equal(formatUnitRate(0.000039), '0.000039');
  });

  it('scales quick table amounts by currency rate relative to USD', () => {
    const rates = { USD: 1, MXN: 18.5, JPY: 152, KRW: 1380, VND: 25400 };
    assert.deepEqual(getQuickTableAmounts('USD', rates), [1, 5, 10, 20, 50, 100]);
    assert.deepEqual(getQuickTableAmounts('MXN', rates), [50, 100, 200, 500, 1000, 2000]);
    assert.deepEqual(getQuickTableAmounts('JPY', rates), [100, 500, 1000, 2000, 5000, 10000]);
    assert.deepEqual(getQuickTableAmounts('KRW', rates), [1000, 5000, 10000, 20000, 50000, 100000]);
    assert.deepEqual(getQuickTableAmounts('VND', rates), [10000, 20000, 50000, 100000, 200000, 500000]);
  });
});
