import { normalizeAnswer } from '../../core/answerParser.js';
import { readProofRational } from '../../core/proofRational.js';
import { compareRational, rational, reduceRational } from '../../core/rationalArithmetic.js';
import { negateRational, linearValueKey } from '../../core/linearEquationArithmetic.js';

// Valeurs libres, valeurs dérivées, taille des calculs et complexité des quotients.
export const linearCalculationPresets = {
  mental: { coefficient: 6, factor: 4, offset: 9, constant: 36, product: 36, reduced: 48, denominator: 12, division: 72, solution: 10, solutionDenominator: 6, decimals: 1 },
  'written-easy': { coefficient: 9, factor: 5, offset: 12, constant: 60, product: 60, reduced: 90, denominator: 24, division: 144, solution: 15, solutionDenominator: 9, decimals: 2 },
  'written-intermediate': { coefficient: 12, factor: 6, offset: 15, constant: 100, product: 100, reduced: 150, denominator: 48, division: 360, solution: 20, solutionDenominator: 12, decimals: 2 },
  'written-hard': { coefficient: 16, factor: 7, offset: 18, constant: 160, product: 160, reduced: 240, denominator: 100, division: 900, solution: 30, solutionDenominator: 18, decimals: 2 },
  calculator: { coefficient: 20, factor: 8, offset: 20, constant: 250, product: 240, reduced: 400, denominator: 200, division: 2000, solution: 40, solutionDenominator: 25, decimals: 2 }
};

export function readValue(raw, name) {
  const text = normalizeAnswer(raw);
  const value = /^-?\d+(?:\.\d+|\/-?\d+)?$/.test(text) && !String(raw).includes('^') && readProofRational(text);
  if (!value) throw new RangeError(`${name} : une valeur rationnelle exacte est attendue.`);
  return reduceRational(value);
}

export function rangeOf(raw, fallback, name, magnitude = false) {
  if (raw === undefined) return fallback.map(value => rational(BigInt(value)));
  if (!Array.isArray(raw) || raw.length !== 2) throw new RangeError(`${name} : deux bornes sont attendues.`);
  const bounds = raw.map(value => readValue(value, name));
  if (compareRational(...bounds) > 0 || (magnitude && bounds[0].numerator < 0n)) {
    throw new RangeError(`${name} : bornes croissantes${magnitude ? ' et positives ou nulles' : ''} attendues.`);
  }
  return bounds;
}

export const absoluteValue = value => value.numerator < 0n ? negateRational(value) : value;
export const inRange = (value, [min, max]) => compareRational(value, min) >= 0 && compareRational(value, max) <= 0;

export function solutionKind(value) {
  if (value.denominator === 1n) return 'integer';
  let rest = value.denominator;
  for (const factor of [2n, 5n]) while (rest % factor === 0n) rest /= factor;
  return rest === 1n ? 'decimal' : 'non-terminating';
}

const fractionalVocabulary = ['1/2', '3/2', '5/2', '7/2', '1/3', '2/3', '4/3', '5/3', '5/7',
  '1/4', '3/4', '5/4', '7/4', '11/4', '1/5', '2/5', '3/5', '1/10', '7/10'];

export function unique(values) {
  return [...new Map(values.map(value => [linearValueKey(value), value])).values()];
}

export function vocabulary(cap, bounds, signed) {
  const positives = [...Array.from({ length: cap + 1 }, (_, index) => rational(BigInt(index))),
    ...fractionalVocabulary.map(value => readValue(value, 'vocabulaire')), ...bounds.map(absoluteValue)];
  return unique(signed ? [...positives, ...positives.map(negateRational)] : positives);
}

export const withinMagnitude = (value, cap, denominator) =>
  absoluteValue(value).numerator <= BigInt(cap) * value.denominator && value.denominator <= BigInt(denominator);
