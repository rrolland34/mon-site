import { createExactRationalAnswerRule } from '../../core/exactRationalAnswerRule.js';
import { compareRational, gcd, isExactFraction, rational, reduceRational } from '../../core/rationalArithmetic.js';
import { validateIntegerFormat } from '../../core/validators/integerValidator.js';
import { equalityWrapStyles, formatEqualityChain } from '../equalityChainPresentation.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';
import { getCalculationPreset } from './calculationProfiles.js';
import { createGeneratedQuestion, fraction, math, pick } from './generatedQuestion.js';

const profiles = {
  mental: { maxD: 9, maxN: 8, maxLCM: 12, maxFactor: 3, maxScaled: 18, maxRaw: 24, maxSimplification: 6 },
  'written-easy': { maxD: 12, maxN: 10, maxLCM: 30, maxFactor: 5, maxScaled: 35, maxRaw: 50, maxSimplification: 12 },
  'written-intermediate': { maxD: 16, maxN: 14, maxLCM: 60, maxFactor: 8, maxScaled: 80, maxRaw: 120, maxSimplification: 24 },
  'written-hard': { maxD: 22, maxN: 20, maxLCM: 132, maxFactor: 12, maxScaled: 180, maxRaw: 250, maxSimplification: 60 },
  calculator: { maxD: 30, maxN: 30, maxLCM: 400, maxFactor: 25, maxScaled: 600, maxRaw: 900, maxSimplification: 400 }
};

const operations = {
  add: { direction: 1n, subtitle: 'Addition de fractions' },
  subtract: { direction: -1n, subtitle: 'Soustraction de fractions' }
};
const relations = ['equal', 'multiple', 'coprime', 'non-coprime'];
const signs = ['++', '+-', '-+', '--'];
const absolute = value => value < 0n ? -value : value;
const pair = ({ numerator, denominator }) => [String(numerator), String(denominator)];
const mathStyles = `<style>${equalityWrapStyles('dnb-fraction-sum')}
  @media screen and (max-width:900px) {
    .flash-reader .dnb-fraction-sum-expression mjx-assistive-mml {
      width:1px !important; height:1px !important; overflow:hidden !important;
    }
  }
</style>`;

function choicesFrom(values, valid, name) {
  if (!Array.isArray(values) || !values.length || values.some(value => !valid.includes(value))) {
    throw new RangeError(`Liste ${name} invalide.`);
  }
  return [...new Set(values)];
}

function interval(bounds, minimum, maximum, name) {
  const [min, max] = Array.isArray(bounds) ? bounds : [bounds?.min, bounds?.max];
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < minimum || max < min ||
      (Array.isArray(bounds) && bounds.length !== 2)) {
    throw new RangeError(`Intervalle ${name} invalide.`);
  }
  return Array.from({ length: Math.max(0, Math.min(max, maximum) - min + 1) }, (_, index) => min + index);
}

function allowedDenominatorValues(values, maximum) {
  if (!Array.isArray(values)) return interval(values ?? [2, maximum], 1, maximum, 'allowedDenominators');
  if (!values.length || values.some(value => !Number.isSafeInteger(value) || value < 1)) {
    throw new RangeError('Liste allowedDenominators invalide.');
  }
  return [...new Set(values)].filter(value => value <= maximum);
}

function denominatorPairs(denominators, allowedRelations, preset, maxLCM) {
  const pairs = [];
  for (const left of denominators) for (const right of denominators) {
    const divisor = gcd(left, right);
    const leftFactor = right / divisor, rightFactor = left / divisor;
    const common = left * leftFactor;
    const relation = left === right ? 'equal' : leftFactor === 1n || rightFactor === 1n ? 'multiple'
      : divisor === 1n ? 'coprime' : 'non-coprime';
    if (allowedRelations.includes(relation) && common <= maxLCM &&
        leftFactor <= preset.maxFactor && rightFactor <= preset.maxFactor) {
      pairs.push({ left, right, leftFactor, rightFactor, common, relation });
    }
  }
  return pairs;
}

function operandsFor(numerators, denominator, multiplier, sign, settings) {
  return numerators.filter(n => (sign !== '-' || n !== 0n) &&
      (settings.allowImproperFractions || n <= denominator) &&
      (!settings.irreducibleOperands || gcd(n, denominator) === 1n) &&
      n * multiplier <= settings.maxScaled)
    .map(n => sign === '-' ? -n : n);
}

function allowsResult(numerator, denominator, settings) {
  if (absolute(numerator) > settings.maxRaw || (numerator < 0n && !settings.allowNegativeResult)) return false;
  if (numerator === 0n ? !settings.allowZeroResult : !settings.allowIntegerResult && numerator % denominator === 0n) return false;
  const divisor = gcd(numerator, denominator);
  return (divisor === denominator || divisor <= settings.maxSimplification) &&
    (!settings.requireSimplification || divisor > 1n);
}

export function createFractionSumGenerator({
  allowedOperations = ['add', 'subtract'], denominatorRelations, allowedDenominators, maxLCM,
  numeratorRange, irreducibleOperands = true, allowImproperFractions = false,
  allowNegativeOperands = false, signPatterns, allowNegativeResult = false,
  allowZeroResult = false, allowIntegerResult = true, requireSimplification = false,
  requireIrreducible = true, calculationProfile = 'written-easy'
} = {}) {
  const preset = getCalculationPreset(profiles, calculationProfile);
  for (const [name, value] of Object.entries({ irreducibleOperands, allowImproperFractions, allowNegativeOperands,
    allowNegativeResult, allowZeroResult, allowIntegerResult, requireSimplification, requireIrreducible })) {
    if (typeof value !== 'boolean') throw new TypeError(`Réglage booléen invalide : ${name}.`);
  }
  const selectedOperations = choicesFrom(allowedOperations, Object.keys(operations), 'allowedOperations');
  const selectedRelations = choicesFrom(denominatorRelations ?? relations, relations, 'denominatorRelations');
  const selectedSigns = choicesFrom(signPatterns ?? (allowNegativeOperands ? signs : ['++']),
    allowNegativeOperands ? signs : ['++'], 'signPatterns');
  maxLCM ??= preset.maxLCM;
  if (!Number.isSafeInteger(maxLCM) || maxLCM < 1) throw new RangeError('PPCM maximal invalide.');
  const denominatorValues = allowedDenominatorValues(allowedDenominators, preset.maxD);
  const numerators = interval(numeratorRange ?? [1, preset.maxN], 0, preset.maxN, 'numeratorRange').map(BigInt);
  const pairs = denominatorPairs(denominatorValues.map(BigInt), selectedRelations, preset, BigInt(Math.min(maxLCM, preset.maxLCM)));
  const settings = { irreducibleOperands, allowImproperFractions, allowNegativeResult, allowZeroResult,
    allowIntegerResult, requireSimplification, maxScaled: BigInt(preset.maxScaled),
    maxRaw: BigInt(preset.maxRaw), maxSimplification: BigInt(preset.maxSimplification) };

  const buckets = pairs.flatMap(denominators => selectedSigns.map(pattern => ({
    denominators, pattern,
    left: operandsFor(numerators, denominators.left, denominators.leftFactor, pattern[0], settings),
    right: operandsFor(numerators, denominators.right, denominators.rightFactor, pattern[1], settings)
  }))).filter(bucket => bucket.left.length && bucket.right.length);
  const rawNumerator = (left, right, denominators, direction) =>
    left * denominators.leftFactor + direction * right * denominators.rightFactor;
  const feasibleRelations = new Set(), feasibleSigns = new Set();
  const pools = selectedOperations.map(operation => {
    const { direction, subtitle } = operations[operation];
    const compatible = buckets.filter(({ left, right, denominators }) => left.some(a => right.some(b =>
      allowsResult(rawNumerator(a, b, denominators, direction), denominators.common, settings))));
    if (!compatible.length) throw new RangeError(`Aucun tirage compatible pour ${subtitle.toLowerCase()}.`);
    for (const { denominators, pattern } of compatible) {
      feasibleRelations.add(denominators.relation);
      feasibleSigns.add(pattern);
    }
    const byRelation = Map.groupBy(compatible, bucket => bucket.denominators.relation);
    return { operation, direction, relations: [...byRelation.values()].map(group =>
      [...Map.groupBy(group, bucket => bucket.pattern).values()]) };
  });
  for (const relation of denominatorRelations ?? []) {
    if (!feasibleRelations.has(relation)) throw new RangeError(`Relation impossible : ${relation}.`);
  }
  for (const pattern of signPatterns ?? []) {
    if (!feasibleSigns.has(pattern)) throw new RangeError(`Configuration de signes impossible : ${pattern}.`);
  }

  function drawData(random) {
    const { operation, direction, relations } = pick(pools, random);
    const bucket = pick(pick(pick(relations, random), random), random);
    const { denominators } = bucket;
    const compatible = [];
    for (const a of bucket.left) for (const b of bucket.right) {
      const numerator = rawNumerator(a, b, denominators, direction);
      if (allowsResult(numerator, denominators.common, settings)) compatible.push([a, b, numerator]);
    }
    const [a, b, numerator] = pick(compatible, random);
    const raw = rational(numerator, denominators.common);
    return {
      operation, relation: denominators.relation, calculationProfile,
      left: rational(a, denominators.left), right: rational(b, denominators.right),
      leftFactor: denominators.leftFactor, rightFactor: denominators.rightFactor,
      raw, result: reduceRational(raw)
    };
  }
  const generate = random => renderQuestion(random, drawData(random), { requireIrreducible, allowIntegerResult });
  return Object.assign(generate, { drawData });
}

function fractionTex(numerator, denominator) {
  return (numerator < 0n ? '-' : '') + fraction(absolute(numerator), denominator);
}

function renderQuestion(random, data, { requireIrreducible, allowIntegerResult }) {
  const { operation, left, right, leftFactor, rightFactor, raw, result, relation, calculationProfile } = data;
  const { direction, subtitle } = operations[operation];
  const a = left.numerator, b = right.numerator, common = raw.denominator;
  const signedRight = direction * b;
  const normalized = (n, d, r, s) => fractionTex(n, d) + (r < 0n ? '-' : '+') + fraction(absolute(r), s);
  const rightTex = fractionTex(b, right.denominator);
  const expression = fractionTex(a, left.denominator) + (direction < 0n ? '-' : '+') +
    (b < 0n ? String.raw`\bigl(${rightTex}\bigr)` : rightTex);
  const showValue = value => allowIntegerResult && value.denominator === 1n ? String(value.numerator)
    : fractionTex(value.numerator, value.denominator);
  const terms = [expression];
  if (b < 0n) terms.push(normalized(a, left.denominator, signedRight, right.denominator));
  if (leftFactor !== 1n || rightFactor !== 1n) terms.push(normalized(a * leftFactor, common, signedRight * rightFactor, common));
  terms.push(fractionTex(raw.numerator, common));
  if (terms.at(-1) !== showValue(result)) terms.push(showValue(result));
  terms[terms.length - 1] += '.';
  const correction = `<span class="dnb-fraction-sum-formula">${formatEqualityChain(terms, 'dnb-fraction-sum')}</span>`;

  const denominatorError = left.denominator + direction * right.denominator;
  const alternatives = [
    ...(denominatorError === 0n ? [] : [rational(a + signedRight, denominatorError)]),
    rational(a + signedRight, common),
    rational(a * leftFactor + signedRight, common),
    rational(a + signedRight * rightFactor, common),
    rational(a * leftFactor - signedRight * rightFactor, common),
    rational(-raw.numerator, common),
    ...[1n, -1n, 2n, -2n].map(offset => rational(raw.numerator + offset, common))
  ];
  const choices = [result];
  for (const candidate of alternatives) {
    if (!choices.some(value => compareRational(value, candidate) === 0)) choices.push(reduceRational(candidate));
    if (choices.length === 4) break;
  }
  const form = requireIrreducible ? 'une fraction irréductible' : 'une fraction';
  const instruction = `Donner le résultat sous forme d’${form}${allowIntegerResult ? ' ou d’un nombre entier' : ''}.`;
  const shape = input => !String(input).includes('^') && (
    isExactFraction(input, { irreducible: requireIrreducible }) ||
    (allowIntegerResult && validateIntegerFormat(input).valid)
  );
  const prompt = `Calculer <span class="dnb-fraction-sum-expression">${math(expression + '.')}</span> ${instruction}`;
  return createGeneratedQuestion(random, {
    title: 'Calcul numérique', subtitle,
    questionText: mathStyles + remediationMathPresentation(prompt),
    answer: allowIntegerResult && result.denominator === 1n ? String(result.numerator) : pair(result).join('/'),
    answerRule: createExactRationalAnswerRule(shape), inputTools: ['fraction'],
    choices: choices.map(showValue), formatChoice: math, correction,
    progressiveCorrection: { kind: 'steps', steps: [{ html: correction }] },
    sourceData: { operation, relation, calculationProfile, left: pair(left), right: pair(right),
      raw: pair(raw), result: pair(result) }
  });
}
