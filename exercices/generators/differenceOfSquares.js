import { normalizeAnswer } from '../../core/answerParser.js';
import { createExactRationalAnswerRule } from '../../core/exactRationalAnswerRule.js';
import { readProofRational } from '../../core/proofRational.js';
import { validateFractionFormat } from '../../core/validators/fractionValidator.js';
import { equalityWrapStyles, formatEqualityChain } from '../equalityChainPresentation.js';
import { getCalculationPreset } from './calculationProfiles.js';
import { createGeneratedQuestion, math, number, pick } from './generatedQuestion.js';

const presets = {
  'mental': { coefficient: 10, radicand: 9, radicalSquare: 100, difference: 100 },
  'written-easy': { coefficient: 12, radicand: 12, radicalSquare: 240, difference: 200 },
  'written-intermediate': { coefficient: 20, radicand: 20, radicalSquare: 750, difference: 600 },
  'written-hard': { coefficient: 30, radicand: 30, radicalSquare: 2400, difference: 2000 },
  'calculator': { coefficient: 99, radicand: 99, radicalSquare: 980000, difference: 980000 }
};

const prefix = 'dnb-difference-of-squares';
const styles = `<style>${equalityWrapStyles(prefix)}
  .${prefix}-statement { display:inline-block; max-width:100%; }
  .${prefix}-statement mjx-container, .${prefix}-statement mjx-math { max-width:100%; }
  .${prefix}-statement mjx-mrow.${prefix}-prompt, .${prefix}-statement mjx-mrow.${prefix}-product {
    display:inline-flex; flex-wrap:wrap; align-items:baseline; justify-content:center; max-width:100%;
    gap:.2em 0;
  }
  .${prefix}-statement mjx-mrow.${prefix}-prompt { column-gap:.3em; }
  .${prefix}-statement-part { flex:none; }
  @media screen {
    .${prefix}-statement mjx-assistive-mml {
      width:1px !important; height:1px !important; overflow:hidden !important;
    }
  }
</style>`;

function positiveRange(name, bounds, cap) {
  if (!Array.isArray(bounds) || bounds.length !== 2 ||
      !bounds.every(value => Number.isSafeInteger(value) && value > 0) || bounds[0] > bounds[1]) {
    throw new RangeError(`${name} : bornes entières positives dans l'ordre croissant attendues.`);
  }
  const [min, max] = bounds;
  return Array.from({ length: Math.max(0, Math.min(max, cap) - min + 1) }, (_, index) => min + index);
}

function prepareRadicands(range, allowed, cap, allowPerfectSquares) {
  if (range !== undefined && allowed !== undefined) {
    throw new RangeError('Indiquer radicandRange ou allowedRadicands.');
  }
  if (allowed !== undefined && (!Array.isArray(allowed) || !allowed.length ||
      !allowed.every(value => Number.isSafeInteger(value) && value > 0))) {
    throw new RangeError('allowedRadicands : liste non vide d’entiers positifs attendue.');
  }
  const values = allowed === undefined ? positiveRange('radicandRange', range === undefined ? [2, cap] : range, cap)
    : [...new Set(allowed)].filter(value => value <= cap);
  const perfectSquares = new Set();
  for (let root = 1; root * root <= cap; root++) perfectSquares.add(root * root);
  return values.filter(value => allowPerfectSquares || !perfectSquares.has(value));
}

function lowerSquareIndex(terms, square) {
  let low = 0, high = terms.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (terms[middle].square < square) low = middle + 1;
    else high = middle;
  }
  return low;
}

function indexPairs(left, right, windows) {
  const rows = [];
  let count = 0;
  for (const a of left) {
    for (const [min, max] of windows(a)) {
      if (max < min) continue;
      const start = lowerSquareIndex(right, min);
      const length = lowerSquareIndex(right, max + 1) - start;
      if (length === 0) continue;
      const firstRank = count;
      count += length;
      rows.push({ a, start, firstRank, end: count });
    }
  }
  return { rows, right, count };
}

const decimalIntegerCap = 12000;
const decimalScales = { tens: 10, hundreds: 100, thousands: 1000 };
const descendingScales = Object.entries(decimalScales).reverse();
const defaultSquareFamilies = ['usual', ...Object.keys(decimalScales)];
const squareFamilies = [...defaultSquareFamilies, 'ending-five'];

function squareFamily(value) {
  if (value <= 12) return 'usual';
  if (value <= 95 && value % 10 === 5) return 'ending-five';
  // Classer par le nombre de zéros finaux. Le carré du préfixe doit être usuel.
  for (const [family, scale] of descendingScales) {
    if (value % scale === 0) return value / scale <= 12 ? family : null;
  }
  return null;
}

function roleOption(option, role) {
  return option && !Array.isArray(option) && typeof option === 'object' ? option[role] : option;
}

function prepareIntegerTerms(range, allowed, families, fallback, cap) {
  if (range !== undefined && allowed !== undefined) throw new RangeError('Indiquer integerTermRange ou allowedIntegerTerms pour chaque rôle.');
  if (allowed !== undefined && (!Array.isArray(allowed) || !allowed.length ||
      !allowed.every(value => Number.isSafeInteger(value) && value > 0))) {
    throw new RangeError('allowedIntegerTerms : liste non vide d’entiers positifs attendue.');
  }
  if (families !== undefined && (!Array.isArray(families) || !families.length ||
      !families.every(value => squareFamilies.includes(value)))) {
    throw new RangeError('integerSquareFamilies : familles de carrés inconnues.');
  }
  const values = allowed === undefined ? (range === undefined ? fallback : positiveRange('integerTermRange', range, cap))
    : [...new Set(allowed)].filter(value => value <= cap).sort((a, b) => a - b);
  return values.filter(value => !families || families.includes(squareFamily(value)))
    .map(coefficient => ({ coefficient, radicand: null, square: coefficient ** 2 }));
}

function indexConfiguration(left, right, { difference, allowNegative, allowZero, numeric, smallTermMax }) {
  const maximumPositiveSquare = a => numeric ? (a.coefficient - 2) ** 2 : Infinity;
  const ordinary = indexPairs(left, right, a => {
    if (numeric && a.coefficient < 3) return [];
    const upper = Math.min(maximumPositiveSquare(a), a.square - (allowZero && !numeric ? 0 : 1));
    const windows = [[a.square - difference, upper]];
    if (allowNegative && !numeric) windows.push([a.square + 1, a.square + difference]);
    return windows;
  });
  const segments = [ordinary];
  if (smallTermMax) {
    // Au-delà du plafond usuel, associer un grand carré facile à un petit carré connu.
    const round = term => term.coefficient > 12 && term.coefficient % 10 === 0;
    const endingFive = term => term.coefficient > 12 && term.coefficient % 10 === 5;
    const small = (terms, limit) => terms.filter(term => term.coefficient <= limit);
    for (const [large, limit] of [[round, smallTermMax], [endingFive, Math.min(5, smallTermMax)]]) {
      segments.push(indexPairs(left.filter(large), small(right, limit), a =>
        [[1, Math.min(a.square - difference - 1, maximumPositiveSquare(a))]]));
      if (allowNegative && !numeric) segments.push(indexPairs(small(left, limit), right.filter(large), a =>
        [[a.square + difference + 1, Infinity]]));
    }
  }
  return { segments, count: segments.reduce((sum, segment) => sum + segment.count, 0) };
}

function drawPair(pool, random) {
  let rank = Math.floor(random() * pool.count);
  for (const { count, rows, right } of pool.segments) {
    if (rank < count) {
      const { a, start, firstRank } = rows.find(({ end }) => rank < end);
      return [a, right[start + rank - firstRank]];
    }
    rank -= count;
  }
}

export function createDifferenceOfSquaresGenerator({
  radicalCount = 1, radicalPosition = 'either', coefficientRange, radicandRange, allowedRadicands,
  allowNegativeResult = false, allowZeroResult = false, shuffleFactors = true,
  allowPerfectSquareRadicands = false, calculationProfile = 'written-easy',
  integerTermRange, allowedIntegerTerms, integerSquareStrategy = 'ordinary', integerSquareFamilies,
  mentalSmallTermMax = 10, statementForm = 'explicit'
} = {}) {
  const preset = getCalculationPreset(presets, calculationProfile);
  const counts = [...new Set(Array.isArray(radicalCount) ? radicalCount : [radicalCount])];
  if (!counts.length || !counts.every(value => [0, 1, 2].includes(value))) {
    throw new RangeError('radicalCount : choisir parmi 0, 1 et 2.');
  }
  if (!['a', 'b', 'either'].includes(radicalPosition)) {
    throw new RangeError('radicalPosition : choisir a, b ou either.');
  }
  if (!['explicit', 'numeric', 'mixed'].includes(statementForm) ||
      (statementForm === 'numeric' && counts.some(count => count !== 0))) {
    throw new RangeError('statementForm : la forme numeric exige radicalCount=0.');
  }
  const decimalMental = integerSquareStrategy === 'decimal' && calculationProfile === 'mental' && counts.includes(0);
  if ((!decimalMental && (integerSquareStrategy !== 'ordinary' || integerSquareFamilies !== undefined)) ||
      !Number.isInteger(mentalSmallTermMax) || mentalSmallTermMax < 1 || mentalSmallTermMax > 10) {
    throw new RangeError('La stratégie décimale exige le profil mental et radicalCount=0 parmi les configurations. mentalSmallTermMax doit être compris entre 1 et 10.');
  }
  for (const option of [integerTermRange, allowedIntegerTerms, integerSquareFamilies]) {
    if (option && !Array.isArray(option) && typeof option === 'object' &&
        (!Object.keys(option).length || Object.keys(option).some(key => !['a', 'b'].includes(key)))) {
      throw new RangeError('Les options de termes entiers par rôle acceptent les clés a et b.');
    }
  }
  if (![allowNegativeResult, allowZeroResult, shuffleFactors, allowPerfectSquareRadicands]
    .every(value => typeof value === 'boolean')) {
    throw new RangeError('Les options allowNegativeResult, allowZeroResult, shuffleFactors et allowPerfectSquareRadicands sont booléennes.');
  }
  const coefficients = positiveRange('coefficientRange',
    coefficientRange === undefined ? [1, preset.coefficient] : coefficientRange, preset.coefficient);
  const radicands = prepareRadicands(radicandRange, allowedRadicands, preset.radicand, allowPerfectSquareRadicands);
  // Les plafonds des profils gardent k²n et la différence dans les entiers exacts de Number.
  const prepareIntegers = (cap, fallback, familiesByRole) => ['a', 'b'].map(role => prepareIntegerTerms(
    roleOption(integerTermRange, role), roleOption(allowedIntegerTerms, role),
    familiesByRole?.(role), fallback, cap
  ));
  const ordinaryIntegers = prepareIntegers(preset.coefficient, coefficients);
  const integers = decimalMental ? prepareIntegers(decimalIntegerCap,
    positiveRange('integerTermRange', [1, decimalIntegerCap], decimalIntegerCap),
    role => roleOption(integerSquareFamilies, role) ?? defaultSquareFamilies) : ordinaryIntegers;
  const radicals = coefficients.flatMap(coefficient => radicands
    .map(radicand => ({ coefficient, radicand, square: coefficient ** 2 * radicand }))
    .filter(term => term.square <= preset.radicalSquare))
    .sort((left, right) => left.square - right.square);

  const configurations = counts.map(count => {
    const positions = count === 1 ? (radicalPosition === 'either' ? ['a', 'b'] : [radicalPosition]) : [null];
    const [left, right] = count === 0 ? integers : ordinaryIntegers;
    const pools = positions.map(position => indexConfiguration(
      count === 2 || position === 'a' ? radicals : left,
      count === 2 || position === 'b' ? radicals : right,
      { difference: preset.difference, allowNegative: allowNegativeResult, allowZero: allowZeroResult,
        numeric: statementForm === 'numeric', smallTermMax: decimalMental && count === 0 ? mentalSmallTermMax : 0 }
    )).filter(pool => pool.count);
    if (!pools.length) {
      const position = count === 1 ? `, position ${radicalPosition}` : '';
      throw new RangeError(`Aucun couple admissible pour radicalCount=${count}${position} avec le profil ${calculationProfile}.`);
    }
    return { count, pools };
  });

  function drawData(random) {
    const { count: radicalCount, pools } = pick(configurations, random);
    const pool = pick(pools, random);
    const [a, b] = drawPair(pool, random);
    return {
      a: { ...a }, b: { ...b }, result: a.square - b.square, radicalCount, calculationProfile,
      factorsReversed: shuffleFactors && random() < 0.5
    };
  }

  return Object.assign(random => renderQuestion(random, drawData(random), statementForm), { drawData });
}

function termTex({ coefficient, radicand }) {
  if (radicand === null) return number(coefficient);
  return String.raw`${coefficient === 1 ? '' : number(coefficient)}\sqrt{${number(radicand)}}`;
}

function squareTex(term) {
  const value = termTex(term);
  return (term.radicand === null ? value : `(${value})`) + '^2';
}

function choicesFor({ a, b, result, radicalCount }) {
  const choices = new Set([result, a.square + b.square, -result]);
  if (a.radicand !== null) choices.add(a.coefficient * a.radicand - b.square);
  if (b.radicand !== null) choices.add(a.square - b.coefficient * b.radicand);
  if (!radicalCount) choices.add((a.coefficient - b.coefficient) ** 2);
  const productOfSquares = a.square * b.square;
  if (Number.isSafeInteger(productOfSquares)) choices.add(productOfSquares);
  // Même lorsque des erreurs coïncident (par exemple résultat nul), les deux omissions sont distinctes.
  choices.add(a.square).add(-b.square);
  return [...choices].slice(0, 4);
}

const exactAnswer = createExactRationalAnswerRule(input =>
  validateFractionFormat(input).valid || Boolean(readProofRational(input, { acceptExpression: false })));
const answerRule = {
  ...exactAnswer,
  validate({ userInput, ...context }) {
    if (String(userInput).includes('^')) return { valid: false };
    return exactAnswer.validate({ ...context, userInput: normalizeAnswer(userInput).replace(/^\+/, '') });
  }
};

function renderStatement(parts) {
  const part = tex => String.raw`\class{${prefix}-statement-part}{${tex}}`;
  const product = String.raw`\class{${prefix}-product}{${parts.map((tex, index) =>
    part(tex + (index === parts.length - 1 ? String.raw`\text{.}` : ''))).join('')}}`;
  const prompt = String.raw`\class{${prefix}-prompt}{${part(String.raw`\text{Calculer}`)}${product}}`;
  return `<span class="${prefix}-statement">${math(prompt)}</span>`;
}

function renderQuestion(random, data, statementForm) {
  const { a, b, result, radicalCount, factorsReversed } = data;
  const plus = `(${termTex(a)}+${termTex(b)})`;
  const minus = `(${termTex(a)}-${termTex(b)})`;
  const factors = factorsReversed ? [minus, plus] : [plus, minus];
  const stages = [factors, `${squareTex(a)}-${squareTex(b)}`, `${number(a.square)}-${number(b.square)}`, `${number(result)}.`];
  const numeric = statementForm === 'numeric' || (statementForm === 'mixed' &&
    radicalCount === 0 && a.coefficient - b.coefficient >= 2 && random() < 0.5);
  let statement = factors;
  if (numeric) {
    const sum = a.coefficient + b.coefficient;
    const difference = a.coefficient - b.coefficient;
    const multiplication = factorsReversed ? [difference, sum] : [sum, difference];
    const writtenProduct = multiplication.map(number).join(String.raw`\times `);
    stages.unshift(writtenProduct);
    statement = [writtenProduct];
  }
  const correction = `<span class="${prefix}-formula">${formatEqualityChain(stages, prefix)}</span>`;
  return createGeneratedQuestion(random, {
    title: 'Calcul numérique', subtitle: 'Identité remarquable',
    questionText: styles + renderStatement(statement),
    answer: result, answerRule, choices: choicesFor(data), correction, sourceData: data
  });
}
