import { normalizeAnswer } from '../../core/answerParser.js';
import { createExactRationalAnswerRule } from '../../core/exactRationalAnswerRule.js';
import { readProofRational } from '../../core/proofRational.js';
import { addRational, multiplyRational, rational, readExactDecimal, toExactDecimal } from '../../core/rationalArithmetic.js';
import { validateCanonicalDecimalFormat } from '../../core/validators/canonicalDecimalValidator.js';
import { validateDecimalFormat } from '../../core/validators/decimalValidator.js';
import { equalityWrapStyles, formatEqualityChain } from '../equalityChainPresentation.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';
import { getCalculationPreset } from './calculationProfiles.js';
import { createGeneratedQuestion, math, pick } from './generatedQuestion.js';
import { melangerTableau } from '../../core/tableaux.js';

const presets = {
  mental: { terms: 3, minExponent: -2, maxExponent: 2, span: 3, places: 1, coefficient: 9, whole: 3, scale: 2, resultWhole: 4, overlap: 2 },
  'written-easy': { terms: 4, minExponent: -3, maxExponent: 3, span: 5, places: 2, coefficient: 10, whole: 4, scale: 4, resultWhole: 5, overlap: 4 },
  'written-intermediate': { terms: 4, minExponent: -4, maxExponent: 4, span: 7, places: 2, coefficient: 20, whole: 6, scale: 6, resultWhole: 7, overlap: 6 },
  'written-hard': { terms: 4, minExponent: -5, maxExponent: 5, span: 9, places: 2, coefficient: 50, whole: 7, scale: 7, resultWhole: 8, overlap: 8 },
  calculator: { terms: 4, minExponent: -6, maxExponent: 6, span: 12, places: 3, coefficient: 25, whole: 8, scale: 9, resultWhole: 9, overlap: 17 }
};

const ten = exponent => 10n ** BigInt(exponent);
const abs = value => value < 0n ? -value : value;
const prefix = 'dnb-power-expression';
const styles = '<style>' + equalityWrapStyles(prefix, '') + [
  '@media screen {',
  '  .flash-reader .' + prefix + '-statement { display:block; }',
  '  .flash-reader .' + prefix + '-statement, .flash-reader .' + prefix + '-formula { font-size:clamp(19px, 4vw, 34px); }',
  '  .' + prefix + '-statement mjx-container, .' + prefix + '-formula mjx-container { max-width:100%; }',
  '  .' + prefix + '-formula mjx-mrow.' + prefix + '-chain { align-items:baseline; }',
  '  .' + prefix + '-formula .' + prefix + '-term { max-width:100%; }',
  '  .' + prefix + '-sum { display:inline-flex; flex-wrap:wrap; align-items:baseline; justify-content:center; max-width:100%; }',
  '  .' + prefix + '-addend { flex:none; }',
  '  .' + prefix + '-statement mjx-assistive-mml { width:1px !important; height:1px !important; overflow:hidden !important; }',
  '}',
  '@media print {',
  '  .' + prefix + '-formula { display:inline-block; max-width:100%; vertical-align:middle; white-space:normal; }',
  '  .' + prefix + '-formula mjx-container { max-width:100%; }',
  '  .' + prefix + '-formula mjx-mrow.' + prefix + '-chain { display:inline-flex; flex-wrap:wrap; align-items:baseline; max-width:100%; }',
  '  .' + prefix + '-term { flex:none; max-width:100%; }',
  '  .' + prefix + '-sum { display:inline-flex; flex-wrap:wrap; align-items:baseline; max-width:100%; }',
  '  .' + prefix + '-addend { flex:none; }',
  '}'
].join('\n') + '</style>';

function choices(value, allowed, name) {
  const list = Array.isArray(value) ? value : [value];
  if (!list.length || list.some(item => !allowed.includes(item))) {
    throw new RangeError('Valeurs incompatibles pour ' + name + '.');
  }
  return [...new Set(list)];
}

function bounds(value, name) {
  const pair = Array.isArray(value) ? value : [value?.min, value?.max];
  if (pair.length !== 2 || pair.some(item => item == null)) throw new RangeError('Intervalle invalide : ' + name + '.');
  return pair;
}

function floorAt(value, scale) {
  return value.numerator * scale / value.denominator;
}

function ceilAt(value, scale) {
  return (value.numerator * scale + value.denominator - 1n) / value.denominator;
}

function digitMask(units) {
  let mask = 0, bit = 1;
  for (let n = units; n > 0n; n /= 10n, bit *= 2) {
    if (n % 10n) mask |= bit;
  }
  return mask;
}

function withinOverlap(mask, limit) {
  for (let count = 0; mask; mask &= mask - 1) if (++count > limit) return false;
  return true;
}

function coefficientGroups(exponent, precision, minimum, maximum, preset) {
  const wholeLimit = ten(preset.whole + preset.scale);
  return precision.flatMap(places => {
    const shift = exponent + preset.scale - places;
    if (shift < 0) return [];
    const scale = ten(places), factor = ten(shift);
    const lower = ceilAt(minimum, scale);
    const upper = floorAt(maximum, scale);
    const values = [];
    for (let n = lower === 0n ? 1n : lower; n <= upper; n++) {
      if (places > 0 && n % 10n === 0n) continue;
      const units = n * factor;
      if (units >= wholeLimit) break;
      values.push({ n, scale, units, mask: digitMask(units) });
    }
    return values.length ? [values] : [];
  });
}

function exponentLayouts(exponents, count, span, repeat) {
  const layouts = [];
  function collect(layout, from) {
    if (layout.length === count) {
      layouts.push(layout);
      return;
    }
    for (let i = from; i < exponents.length; i++) {
      const exponent = exponents[i];
      if (layout.length && exponent - layout[0] > span) break;
      collect([...layout, exponent], i + Number(!repeat));
    }
  }
  collect([], 0);
  return layouts;
}

export function createPowerOfTenExpressionGenerator({
  termCount, exponentRange, allowedExponents, coefficientRange, coefficientDecimalPlaces,
  allowedOperations = ['add', 'subtract'], allowNegativeCoefficients = false, allowRepeatedExponents = false,
  allowNegativeResult = false, allowZeroResult = false, allowIntegerResult = true, allowTrivialCancellation = false,
  requireCanonicalDecimal = false, showZeroExponent = false, showOneExponent = false, simplifySigns = true,
  calculationProfile = 'written-easy'
} = {}) {
  const preset = getCalculationPreset(presets, calculationProfile);
  for (const [name, value] of Object.entries({ allowNegativeCoefficients, allowRepeatedExponents, allowNegativeResult,
    allowZeroResult, allowIntegerResult, allowTrivialCancellation, requireCanonicalDecimal, showZeroExponent, showOneExponent,
    simplifySigns })) {
    if (typeof value !== 'boolean') throw new TypeError('Réglage booléen invalide : ' + name + '.');
  }
  const counts = choices(termCount ?? [2, 3, 4].filter(n => n <= preset.terms),
    [2, 3, 4].filter(n => n <= preset.terms), 'termCount');
  const operations = choices(allowedOperations, ['add', 'subtract'], 'allowedOperations');
  const precision = choices(coefficientDecimalPlaces ?? Array.from({ length: preset.places + 1 }, (_, i) => i),
    Array.from({ length: preset.places + 1 }, (_, i) => i), 'coefficientDecimalPlaces');
  const [first, last] = bounds(exponentRange ?? [preset.minExponent, preset.maxExponent], 'exponentRange');
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first > last) throw new RangeError('Intervalle d’exposants invalide.');
  if (allowedExponents !== undefined &&
      (!Array.isArray(allowedExponents) || !allowedExponents.length || !allowedExponents.every(Number.isSafeInteger))) {
    throw new RangeError('Liste d’exposants invalide.');
  }
  const [lower, upper] = bounds(coefficientRange ?? [1, preset.coefficient], 'coefficientRange').map(readExactDecimal);
  const cap = rational(BigInt(preset.coefficient));
  const maximum = upper.numerator > cap.numerator * upper.denominator ? cap : upper;
  if (lower.numerator < 0n || lower.numerator * maximum.denominator > maximum.numerator * lower.denominator) {
    throw new RangeError('Intervalle de coefficients incompatible avec le profil.');
  }
  const groups = new Map();
  for (let e = Math.max(first, preset.minExponent); e <= Math.min(last, preset.maxExponent); e++) {
    if (allowedExponents && !allowedExponents.includes(e)) continue;
    const group = coefficientGroups(e, precision, lower, maximum, preset);
    if (group.length) groups.set(e, group);
  }
  const scale = ten(preset.scale);
  const resultLimit = ten(preset.resultWhole) * scale;
  const coefficientSigns = allowNegativeCoefficients ? [1n, -1n] : [1n];
  const extremes = new Map([...groups].map(([exponent, choices]) => [
    exponent, {
      min: choices.reduce((min, group) => group[0].units < min ? group[0].units : min, choices[0][0].units),
      max: choices.reduce((max, group) => group.at(-1).units > max ? group.at(-1).units : max, 0n)
    }
  ]));
  const succeeds = result => abs(result) < resultLimit &&
    (result === 0n ? allowZeroResult : (allowNegativeResult || result > 0n) && (allowIntegerResult || result % scale !== 0n));

  function search(exponents, random) {
    const remaining = random ? null : exponents.reduceRight((ranges, exponent, index) => {
      const { min, max } = extremes.get(exponent);
      const canAdd = index === 0 || operations.includes('add');
      const canSubtract = index > 0 && operations.includes('subtract');
      const next = ranges[0];
      return [{
        min: next.min + (allowNegativeCoefficients || canSubtract ? -max : min),
        max: next.max + (allowNegativeCoefficients || canAdd ? max : -min)
      }, ...ranges];
    }, [{ min: 0n, max: 0n }]);

    function extend(terms, sum, occupied, overlap) {
      const index = terms.length;
      if (index === exponents.length) return succeeds(sum) ? { terms, sum, overlap } : null;
      if (remaining) {
        const { min, max } = remaining[index];
        if (sum + min >= resultLimit || sum + max <= -resultLimit ||
            (!allowNegativeResult && sum + max < (allowZeroResult ? 0n : 1n))) return null;
      }
      const exponent = exponents[index];
      const possible = groups.get(exponent);
      const candidateGroups = random ? [[pick(pick(possible, random), random)]] : possible;
      const signs = random ? [pick(coefficientSigns, random)] : coefficientSigns;
      const links = index === 0 ? [null] : random ? [pick(operations, random)] : operations;
      for (const group of candidateGroups) for (const entry of group) {
        const nextOverlap = overlap | (occupied & entry.mask);
        if (!withinOverlap(nextOverlap, preset.overlap)) continue;
        for (const operation of links) for (const sign of signs) {
          const value = sign * entry.units;
          const contribution = operation === 'subtract' ? -value : value;
          if (!allowTrivialCancellation && terms.some(term => term.contribution === -contribution)) continue;
          const term = { coefficient: rational(sign * entry.n, entry.scale), operation, exponent, value, contribution };
          const choice = extend([...terms, term], sum + contribution, occupied | entry.mask, nextOverlap);
          if (choice) return choice;
        }
      }
      return null;
    }
    return extend([], 0n, 0, 0);
  }

  const catalog = counts.map(count => {
    const layouts = exponentLayouts([...groups.keys()], count, preset.span, allowRepeatedExponents);
    // L'ordre des termes ne change ni les valeurs réalisables ni les colonnes occupées.
    // Pour une soustraction, le premier exposant peut en revanche changer le signe du résultat.
    let witness;
    for (const layout of layouts) {
      if (!allowIntegerResult && !allowZeroResult &&
          layout.every(exponent => groups.get(exponent).every(group => group.every(entry => entry.units % scale === 0n)))) continue;
      for (const firstExponent of new Set(layout)) {
        const rest = layout.filter((_, index) => index !== layout.indexOf(firstExponent));
        if ((witness = search([firstExponent, ...rest]))) break;
      }
      if (witness) break;
    }
    if (!witness) throw new RangeError('Aucun tirage compatible à ' + count + ' termes.');
    return { layouts, witness };
  });

  function drawData(random) {
    const { layouts, witness } = pick(catalog, random);
    let picked;
    for (let attempt = 0; attempt < 64 && !picked; attempt++) {
      picked = search(melangerTableau(pick(layouts, random), random), random);
    }
    const { terms, sum, overlap } = picked ?? witness;
    return {
      calculationProfile, fallback: !picked, overlap: overlap.toString(2).replaceAll('0', '').length,
      terms: terms.map(({ coefficient, exponent, operation, value }) =>
        ({ coefficient: toExactDecimal(coefficient), exponent, operation, value: toExactDecimal(rational(value, scale)) })),
      result: toExactDecimal(rational(sum, scale))
    };
  }

  const presentation = { showZeroExponent, showOneExponent, requireCanonicalDecimal, simplifySigns };
  return Object.assign(random => renderQuestion(random, drawData(random), presentation), { drawData });
}

function decimalTex(value) {
  const [whole, fraction] = value.split('.');
  return whole.replace(/\B(?=(\d{3})+$)/g, '\\,') + (fraction ? '{,}' + fraction : '');
}

function powerTerm(coefficient, exponent, { showZeroExponent, showOneExponent }) {
  if (exponent === 0 && !showZeroExponent) return decimalTex(coefficient);
  const power = exponent === 1 && !showOneExponent ? '10' : '10^{' + exponent + '}';
  if (coefficient === '1' || coefficient === '-1') return (coefficient.startsWith('-') ? '-' : '') + power;
  return decimalTex(coefficient) + '\\times ' + power;
}

function sumTex(values, terms, simplifySigns, punctuation = '') {
  const parts = values.map((value, index) => {
    if (!index) return value;
    let operator = terms[index].operation === 'subtract' ? '-' : '+';
    if (value.startsWith('-')) {
      if (simplifySigns) {
        operator = operator === '-' ? '+' : '-';
        value = value.slice(1);
      } else value = '\\bigl(' + value + '\\bigr)';
    }
    return '{}' + operator + value;
  });
  parts[parts.length - 1] += punctuation;
  return '\\class{' + prefix + '-sum}{' + parts.map(part => '\\class{' + prefix + '-addend}{' + part + '}').join('') + '}';
}

function distractors({ terms, result }) {
  const target = readExactDecimal(result);
  const choices = new Set([result]);
  function replace(value, alternative) {
    choices.add(toExactDecimal(addRational(target, addRational(alternative, rational(-value.numerator, value.denominator)))));
  }
  for (const { coefficient, exponent, operation, value } of terms) {
    const sign = operation === 'subtract' ? -1n : 1n;
    const term = multiplyRational(readExactDecimal(value), rational(sign));
    const inverse = exponent < 0 ? rational(ten(-exponent)) : rational(1n, ten(exponent));
    if (exponent) replace(term, multiplyRational(readExactDecimal(coefficient), multiplyRational(inverse, rational(sign))));
    replace(term, multiplyRational(term, rational(1n, 10n)));
    replace(term, rational(-term.numerator, term.denominator));
    replace(term, rational(0n));
    replace(term, multiplyRational(term, rational(10n)));
    if (choices.size >= 4) break;
  }
  return [...choices].slice(0, 4);
}

function renderQuestion(random, data, presentation) {
  const { terms, result } = data;
  const displayed = terms.map(term => powerTerm(term.coefficient, term.exponent, presentation));
  const decimalTerms = terms.map(term => decimalTex(term.value));
  const expression = sumTex(displayed, terms, presentation.simplifySigns);
  const simplified = sumTex(displayed, terms, true);
  const expanded = sumTex(decimalTerms, terms, true);
  const stages = [expression];
  if (expression !== simplified) stages.push(simplified);
  if (simplified !== expanded) stages.push(expanded);
  const final = decimalTex(result);
  stages.push(final + '.');
  const correction = '<span class="' + prefix + '-formula">' + formatEqualityChain(stages, prefix) + '</span>';
  const instruction = presentation.requireCanonicalDecimal
    ? 'Donner le résultat en écriture décimale, sans zéro inutile après la virgule.'
    : 'Donner le résultat en écriture décimale.';
  const prompt = sumTex(displayed, terms, presentation.simplifySigns, '.');
  const statement = 'Calculer <span class="' + prefix + '-statement">' + math(prompt) + '</span> ' + instruction;
  const shape = input => !String(input).includes('^') && validateDecimalFormat(input).valid &&
    Boolean(readProofRational(normalizeAnswer(input), { acceptExpression: false })) &&
    (!presentation.requireCanonicalDecimal || validateCanonicalDecimalFormat(input).valid);
  return createGeneratedQuestion(random, {
    title: 'Calcul numérique', subtitle: 'Puissances', questionText: styles + remediationMathPresentation(statement),
    answer: result, answerRule: createExactRationalAnswerRule(shape),
    choices: distractors(data), formatChoice: value => math(decimalTex(value)), correction,
    progressiveCorrection: { kind: 'steps', steps: [{ html: correction }] }, sourceData: data
  });
}
