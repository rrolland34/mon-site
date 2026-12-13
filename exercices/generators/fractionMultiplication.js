import { readProofRational, sameProofRational } from '../../core/proofRational.js';
import { createExactRationalAnswerRule } from '../../core/exactRationalAnswerRule.js';
import { validateIntegerFormat } from '../../core/validators/integerValidator.js';
import { compareRational, gcd, invertRational, isExactFraction, multiplyRational, rational, reduceRational } from '../../core/rationalArithmetic.js';
import { equalityWrapStyles, formatEqualityChain } from '../equalityChainPresentation.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';
import { getCalculationPreset } from './calculationProfiles.js';
import { createGeneratedQuestion, fraction, integer, math, pick } from './generatedQuestion.js';

const tex = pair => fraction(...pair);
const value = pair => pair.join('/');

function numerator(draw, denominator, excludeUnitFractions) {
  const value = 2 + Math.floor(draw * (excludeUnitFractions ? 4 : 5));
  return excludeUnitFractions && value >= denominator ? value + 1 : value;
}

// excludeUnitFractions désigne historiquement les fractions de valeur 1 (b/b).
// Les nouvelles configurations emploient allowValueOne.
export function createFractionMultiplicationQuestion(random, { sameDenominator = true, excludeUnitFractions = false } = {}) {
  const firstDraw = random();
  const b = integer(2, 5, random);
  const secondDraw = random();
  const d = sameDenominator ? b : integer(2, 5, random);
  const a = numerator(firstDraw, b, excludeUnitFractions);
  const c = numerator(secondDraw, d, excludeUnitFractions);
  const result = [a * c, b * d];
  const choices = [result];
  const candidates = [[a * c, b], [a + c, b * d], [a + c, b + d], [b * d, a * c], [a * d, b * c], [result[0] + 1, result[1]], [result[0] + 2, result[1]]];
  for (const candidate of candidates) {
    if (!choices.some(option => sameProofRational(readProofRational(value(option)), readProofRational(value(candidate))))) {
      choices.push(candidate);
    }
    if (choices.length === 4) break;
  }
  const expression = String.raw`${tex([a, b])}\times${tex([c, d])}`;
  const calculation = `${expression}=${fraction(`${a}\\times${c}`, `${b}\\times${d}`)}=${tex(result)}.`;
  return createGeneratedQuestion(random, {
    title: 'Calcul numérique', subtitle: 'Produit de fractions',
    questionText: remediationMathPresentation(`Calculer ${math(expression + '.')} Donner le résultat sous forme d’une fraction.`),
    answer: value(result), answerRule: { type: 'fraction' }, inputTools: ['fraction'],
    choices, formatChoice: pair => math(tex(pair)),
    correction: `<span class="fraction-calculation">${math(calculation)}</span>`,
    progressiveCorrection: { kind: 'steps', steps: [
      { html: `<span class="fraction-calculation">${math(String.raw`\text{Réponse : }\;${calculation}`)}</span>` }
    ] },
    sourceData: { a, b, c, d, result }
  });
}

const operations = {
  multiply: { subtitle: 'Produit de fractions', symbol: '\\times', equalProbability: 0.1 },
  divide: { subtitle: 'Quotient de fractions', symbol: '\\div', equalProbability: 0.05 }
};

const profiles = {
  mental: { maxNumerator: 8, maxDenominator: 10, limit: 12 },
  'written-easy': { maxNumerator: 9, maxDenominator: 9, limit: 35 },
  'written-intermediate': { maxNumerator: 14, maxDenominator: 12, limit: 90 },
  'written-hard': { maxNumerator: 19, maxDenominator: 16, limit: 250 },
  calculator: { maxNumerator: 31, maxDenominator: 22, limit: Infinity }
};

const abs = value => value < 0n ? -value : value;
const relationNames = ['denominators', 'numerators', 'values', 'inverses', 'crossSimplification'];
const range = (min, max) => Array.from({ length: max - min + 1 }, (_, index) => min + index);
const pair = ({ numerator, denominator }) => [String(numerator), String(denominator)];

function checkRelation(policy, met) {
  if (policy === 'required') return met ? 1 : 0;
  if (policy === 'forbidden') return met ? 0 : 1;
  return policy === 'preferred' && met ? 2 : 1;
}

function findFractionPairs(operands, operation, settings) {
  const { relations, limit, allowNegativeResult, allowIntegerResult, allowZeroResult, simplifiableResult } = settings;
  const equal = [], different = [];
  let totalEqual = 0, totalDifferent = 0;
  for (const left of operands) {
    for (const right of operands) {
      if (operation === 'divide' && right.numerator === 0n) continue;
      const factor = operation === 'divide' ? invertRational(right) : right;
      const sign = left.numerator * factor.numerator;
      if ((!allowNegativeResult && sign < 0n) || (!allowZeroResult && sign === 0n)) continue;
      const sameValue = compareRational(left, right) === 0;
      // L’inversion est effectuée avant le calcul des simplifications croisées.
      const cross1 = gcd(left.numerator, factor.denominator);
      const cross2 = gcd(factor.numerator, left.denominator);
      const weight =
        checkRelation(relations.denominators, left.denominator === right.denominator) *
        checkRelation(relations.numerators, left.numerator === right.numerator) *
        checkRelation(relations.values, sameValue) *
        checkRelation(relations.inverses, left.numerator * right.numerator === left.denominator * right.denominator) *
        checkRelation(relations.crossSimplification, cross1 > 1n || cross2 > 1n);
      if (!weight) continue;
      const raw = multiplyRational(left, factor);
      if (!allowIntegerResult && raw.numerator % raw.denominator === 0n) continue;
      if (simplifiableResult !== undefined && simplifiableResult !== (gcd(raw.numerator, raw.denominator) > 1n)) continue;
      if (limit !== Infinity) {
        const lhs = reduceRational(left), rhs = reduceRational(factor);
        const cancel1 = gcd(lhs.numerator, rhs.denominator), cancel2 = gcd(rhs.numerator, lhs.denominator);
        if ([abs(lhs.numerator) / cancel1, rhs.denominator / cancel1, abs(rhs.numerator) / cancel2, lhs.denominator / cancel2]
          .some(value => value > BigInt(limit))) continue;
      }
      if (sameValue) {
        totalEqual += weight;
        equal.push({ left, right, limit: totalEqual });
      } else {
        totalDifferent += weight;
        different.push({ left, right, limit: totalDifferent });
      }
    }
  }
  return { equal, different };
}

function selectWeighted(pool, random) {
  const rank = random() * pool.at(-1).limit;
  let low = 0, high = pool.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (rank < pool[middle].limit) high = middle;
    else low = middle + 1;
  }
  return pool[low];
}

export function createFractionOperationGenerator({
  allowedOperations = ['multiply'], equalProbabilities = {}, relations = {},
  calculationProfile = 'written-easy', minNumerator, maxNumerator, numerators, denominators,
  irreducibleOperands = true, allowNegativeOperands = false, allowZeroOperands = false,
  allowImproper = true, allowValueOne = false, allowNegativeResult = true,
  allowIntegerResult = true, allowZeroResult = false, simplifiableResult,
  requireIrreducible = true, acceptIntegerAnswer = true
} = {}) {
  const preset = getCalculationPreset(profiles, calculationProfile);
  maxNumerator ??= preset.maxNumerator;
  minNumerator ??= allowNegativeOperands ? -maxNumerator : (allowZeroOperands ? 0 : 1);
  if (!numerators && (!Number.isSafeInteger(minNumerator) || !Number.isSafeInteger(maxNumerator) ||
      maxNumerator < minNumerator || maxNumerator - minNumerator > 150)) {
    throw new RangeError('Intervalle de numérateurs invalide ou trop large.');
  }
  const ns = [...new Set(numerators ?? range(minNumerator, maxNumerator))];
  const ds = [...new Set(denominators ?? range(2, preset.maxDenominator))];
  if (!ns.length || ns.some(n => !Number.isSafeInteger(n)) || !ds.length ||
      ds.some(d => !Number.isSafeInteger(d) || d <= 0) || !allowedOperations.length ||
      allowedOperations.some(operation => !Object.hasOwn(operations, operation)) ||
      Object.keys(equalProbabilities).some(operation => !Object.hasOwn(operations, operation)) ||
      Object.entries(relations).some(([key, policy]) => !relationNames.includes(key) ||
        !['free', 'required', 'preferred', 'forbidden'].includes(policy))) {
    throw new RangeError('Configuration du générateur de fractions invalide.');
  }
  const operands = ns.flatMap(n => ds.map(d => rational(BigInt(n), BigInt(d)))).filter(({ numerator: n, denominator: d }) =>
    (allowNegativeOperands || n >= 0n) && (allowZeroOperands || n !== 0n) &&
    (allowImproper || abs(n) <= d) && (allowValueOne || n !== d) && (!irreducibleOperands || gcd(n, d) === 1n));
  if (operands.length > 1500) throw new RangeError('Trop d’opérandes de fractions admissibles. Préciser leurs listes.');
  const settings = { relations, limit: preset.limit, allowNegativeResult, allowIntegerResult, allowZeroResult, simplifiableResult };
  const pools = [...new Set(allowedOperations)].map(operation => {
    const probability = equalProbabilities[operation] ?? (
      relations.values === 'required' ? 1 : relations.values === 'forbidden' ? 0 :
        operations[operation].equalProbability * (relations.values === 'preferred' ? 2 : 1)
    );
    if (!Number.isFinite(probability) || probability < 0 || probability > 1) throw new RangeError('Probabilité d’égalité invalide.');
    const { equal, different } = findFractionPairs(operands, operation, settings);
    if ((probability > 0 && !equal.length) || (probability < 1 && !different.length)) {
      throw new RangeError(`Aucun tirage de fractions compatible avec les contraintes et la probabilité d’égalité pour ${operations[operation].subtitle}.`);
    }
    return { operation, probability, equal, different };
  });
  const answerOptions = { requireIrreducible, acceptIntegerAnswer };
  function drawData(random) {
    const { operation, probability, equal, different } = pick(pools, random);
    const { left, right } = selectWeighted(random() < probability ? equal : different, random);
    const factor = operation === 'divide' ? invertRational(right) : right;
    const raw = multiplyRational(left, factor);
    return { operation, left: { ...left }, right: { ...right }, factor: { ...factor }, raw, answer: reduceRational(raw) };
  }
  const generate = random => renderFractionOperation(random, drawData(random), answerOptions);
  return Object.assign(generate, { drawData });
}

function renderFractionOperation(random, { operation, left, right, factor, raw, answer }, { requireIrreducible, acceptIntegerAnswer }) {
  const divide = operation === 'divide';
  const { subtitle, symbol } = operations[operation];
  const asTex = value => tex(pair(value));
  const asAnswer = value => acceptIntegerAnswer && value.denominator === 1n ? String(value.numerator) : asTex(value);
  const expression = `${asTex(left)}${symbol}${asTex(right)}`;
  const intermediate = `${asTex(left)}\\times${asTex(factor)}`;
  const grouped = value => value < 0n ? `(${value})` : String(value);
  const products = fraction(`${grouped(left.numerator)}\\times${grouped(factor.numerator)}`,
    `${left.denominator}\\times${factor.denominator}`);
  const terms = [expression];
  if (divide) terms.push(intermediate);
  terms.push(products, asTex(raw));
  if (terms.at(-1) !== asAnswer(answer)) terms.push(asAnswer(answer));
  terms[terms.length - 1] += '.';
  const calculation = `<span class="dnb-fractions-formula">${formatEqualityChain(terms, 'dnb-fractions')}</span>`;
  const form = requireIrreducible ? 'une fraction irréductible' : 'une fraction';
  const instruction = `Donner le résultat sous forme d’${form}${acceptIntegerAnswer ? ' ou d’un nombre entier' : ''}.`;
  const alternatives = divide ? [
    multiplyRational(left, right),
    ...(left.numerator === 0n ? [] : [multiplyRational(invertRational(left), right), multiplyRational(invertRational(left), factor)])
  ] : [
    rational(raw.numerator, left.denominator),
    rational(left.numerator + right.numerator, raw.denominator),
    rational(left.numerator + right.numerator, left.denominator + right.denominator)
  ];
  alternatives.push(rational(-answer.numerator, answer.denominator));
  for (const offset of [1n, -1n, 2n, -2n]) alternatives.push(rational(answer.numerator + offset, answer.denominator));
  const choices = [answer];
  for (const value of alternatives) {
    if (!choices.some(existing => compareRational(existing, value) === 0)) choices.push(reduceRational(value));
    if (choices.length === 4) break;
  }
  const shape = input => !String(input).includes('^') && (
    isExactFraction(input, { irreducible: requireIrreducible }) ||
    (acceptIntegerAnswer && validateIntegerFormat(input).valid)
  );
  return createGeneratedQuestion(random, {
    title: 'Calcul numérique', subtitle,
    questionText: `<style>${equalityWrapStyles('dnb-fractions')}</style>${remediationMathPresentation(`Calculer ${math(expression + '.')} ${instruction}`)}`,
    answer: acceptIntegerAnswer && answer.denominator === 1n ? String(answer.numerator) : pair(answer).join('/'),
    answerRule: createExactRationalAnswerRule(shape), inputTools: ['fraction'],
    choices: choices.map(value => asAnswer(value)), formatChoice: math, correction: calculation,
    progressiveCorrection: { kind: 'steps', steps: [{ html: calculation }] },
    sourceData: { operation, left: pair(left), right: pair(right), raw: pair(raw), result: pair(answer) }
  });
}
