import { multiplyProofRationals, readProofRational } from './proofRational.js';
import { normalizeAnswer } from './answerParser.js';
import { validateFractionFormat } from './validators/fractionValidator.js';

export function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

export function rational(numerator, denominator = 1n) {
  if (denominator === 0n) throw new RangeError('Dénominateur nul.');
  const sign = denominator < 0n ? -1n : 1n;
  return { numerator: numerator * sign, denominator: denominator * sign };
}

export function reduceRational({ numerator, denominator }) {
  const factor = gcd(numerator, denominator);
  return rational(numerator / factor, denominator / factor);
}

export function invertRational({ numerator, denominator }) {
  return rational(denominator, numerator);
}

export function multiplyRational(left, right) {
  const product = multiplyProofRationals(left, right);
  return rational(product.numerator, product.denominator);
}

export function addRational(left, right) {
  const common = gcd(left.denominator, right.denominator);
  const a = right.denominator / common;
  const b = left.denominator / common;
  return reduceRational(rational(left.numerator * a + right.numerator * b, left.denominator * a));
}

export function compareRational(left, right) {
  const difference = left.numerator * right.denominator - right.numerator * left.denominator;
  return difference < 0n ? -1 : difference > 0n ? 1 : 0;
}

export function distinctRationals(values) {
  const canonical = values.map(reduceRational);
  return [...new Map(canonical.map(value => [`${value.numerator}/${value.denominator}`, value])).values()].sort(compareRational);
}

export function toExactDecimal(value, maxDecimals = 12) {
  const { numerator, denominator } = reduceRational(value);
  let scale = 1n, places = 0;
  while (scale % denominator !== 0n && places < maxDecimals) {
    scale *= 10n;
    places++;
  }
  if (scale % denominator !== 0n) return null;
  const absolute = (numerator < 0n ? -numerator : numerator) * scale / denominator;
  const digits = String(absolute).padStart(places + 1, '0');
  return (numerator < 0n ? '-' : '') +
    (places ? digits.slice(0, -places) + '.' + digits.slice(-places) : digits);
}

export function readExactDecimal(value) {
  const result = readProofRational(String(value), { acceptExpression: false });
  if (!result) throw new RangeError('Une valeur décimale finie est attendue.');
  return reduceRational(result);
}

export function isExactFraction(input, { irreducible = false } = {}) {
  if (!validateFractionFormat(input).valid) return false;
  const [numerator, denominator] = normalizeAnswer(input).split('/').map(BigInt);
  return !irreducible || (denominator > 0n && gcd(numerator, denominator) === 1n);
}
