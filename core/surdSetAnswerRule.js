import { gcd, readExactDecimal } from './rationalArithmetic.js';
import * as S from './quadraticSurdArithmetic.js';
import { splitSolutionSet } from './rationalSetAnswerRule.js';

function invalid() { throw new RangeError('Expression non admise.'); }

// Descente récursive bornée. Les contraintes portent sur les opérandes avant réduction.
function expression(raw, { requireIrreducible, requireSimplifiedRadicals }) {
  const tokens = raw.replaceAll('−','-').replaceAll(',','.').replaceAll('×','*')
    .match(/sqrt|√|\d+(?:\.\d+)?|[^\s]/gu) ?? [];
  if (tokens.length > 64) invalid();
  let i = 0;
  const take = t => tokens[i] === t && ++i;
  const radical = () => ['sqrt','√'].includes(tokens[i]);
  function atom() {
    if (take('(')) {
      const x = sum();
      if (!take(')')) invalid();
      return x;
    }
    if (radical()) {
      if (tokens[i++] === 'sqrt' && tokens[i] !== '(') invalid();
      if (radical()) invalid();
      const arg = atom();
      if (arg.v.numerator) invalid();
      const root = S.sqrtRational(arg.u);
      if (requireSimplifiedRadicals && (arg.u.denominator !== 1n || root.d !== arg.u.numerator || root.d === 1n)) invalid();
      return root;
    }
    const token = tokens[i++];
    if (!token || token.length > 18 || !/^\d+(?:\.\d+)?$/.test(token)) invalid();
    const value = readExactDecimal(token);
    if (!value) invalid();
    return S.fromRational(value);
  }
  function product() {
    const negative = take('-');
    if (!negative) take('+');
    let x = atom();
    if (negative) x = S.negate(x);
    let quotient = false;
    while (i < tokens.length) {
      if (take('/')) {
        if (quotient) invalid();
        quotient = true;
        const y = atom();
        if (requireIrreducible) {
          const {a,b} = S.components(x);
          if (y.v.numerator || y.u.denominator !== 1n || gcd(gcd(a,b),y.u.numerator) !== 1n) invalid();
        }
        x = S.divide(x,y);
      } else if (take('*') || (radical() && !quotient)) x = S.multiply(x,atom());
      else break;
    }
    return x;
  }
  function sum() {
    let x = product();
    while (['+','-'].includes(tokens[i])) {
      const op = tokens[i++];
      if (['+','-'].includes(tokens[i])) invalid();
      x = (op === '+' ? S.add : S.subtract)(x,product());
    }
    return x;
  }
  const value = sum();
  if (i !== tokens.length) invalid();
  return value;
}

export function surdSetKey(values) {
  return [...new Set([...values].sort(S.compare).map(S.serialize))].join(' ; ') || '∅';
}
export function readSurdSet(input, options = {}) {
  const text = String(input ?? '');
  if (!text.trim() || text.length > 1024) return null;
  if (/^(?:s\s*=\s*)?(?:∅|aucune solution|pas de solution)$/i.test(text.trim())) return [];
  const parts = splitSolutionSet(text);
  if (!parts || parts.length > 12) return null;
  try {
    return parts.map(part => {
      const sides = part.split('=').map(s => s.trim());
      if (sides.length === 2 && sides[0] === options.variable) sides.shift();
      if (sides.length !== 1) invalid();
      return expression(sides[0],options);
    });
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
export function createSurdSetAnswerRule(options) {
  return { type:'custom', validate({ userInput, validAnswers }) {
    const values = readSurdSet(userInput,options);
    return { valid: values !== null && validAnswers.some(answer => {
      const expected = readSurdSet(answer);
      return expected !== null && surdSetKey(values) === surdSetKey(expected);
    }) };
  } };
}
