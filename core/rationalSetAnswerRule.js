import { compareExactAnswers, exactLimit } from './exactRationalAnswerRule.js';
import { normalizeAnswer } from './answerParser.js';
import { readProofRational } from './proofRational.js';
import { distinctRationals, isExactFraction } from './rationalArithmetic.js';
import { linearValueKey } from './linearEquationArithmetic.js';

export function splitSolutionSet(input) {
  let text = String(input ?? '').trim();
  if (!text || text.length > 1024 || text.includes('^')) return null;
  const named = /^s\s*=\s*/i.exec(text);
  if (named && text.slice(named[0].length).startsWith('{')) text = text.slice(named[0].length);
  if (text.startsWith('{') && text.endsWith('}')) text = text.slice(1, -1);
  return text.split(/;|\s+ou\s+/i);
}

export function readRationalSet(input, { variable, requireIrreducible = false } = {}) {
  const parts = splitSolutionSet(input);
  if (!parts) return null;
  const values = parts.map(raw => {
    const sides = normalizeAnswer(raw).split('=');
    const value = (sides.length === 2 && sides[0] === variable ? sides[1] : sides.length === 1 ? sides[0] : '')
      .replace(/^\+/, '');
    const scalar = requireIrreducible ? /^-?\d+$/ : /^-?\d+(?:\.\d+)?$/;
    return scalar.test(value) || isExactFraction(value, { irreducible: requireIrreducible })
      ? readProofRational(value) : null;
  });
  return values.every(Boolean) ? distinctRationals(values) : null;
}

export function rationalSetKey(values) {
  return distinctRationals(values).map(linearValueKey).join(' ; ');
}

export function createRationalSetAnswerRule(options) {
  return { type: 'custom', validate({ userInput, validAnswers }) {
    return compareExactAnswers(userInput, validAnswers, (input, reference) => {
      if (String(input ?? '').trim().length > 1024) return exactLimit('SOLUTION_LENGTH_LIMIT', reference);
      return readRationalSet(input, reference ? {} : options);
    }, (a, b) => rationalSetKey(a) === rationalSetKey(b));
  } };
}
