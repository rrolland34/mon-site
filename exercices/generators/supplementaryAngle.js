import { createGeneratedQuestion, integer, math } from './generatedQuestion.js';
import { checkAnswerSmart } from '../../core/correcteur.js';
import { addRational, rational, readExactDecimal, toExactDecimal } from '../../core/rationalArithmetic.js';
import { formatEqualityChain, equalityWrapStyles } from '../equalityChainPresentation.js';
import { getCalculationPreset } from './calculationProfiles.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';

const presets = {
  mental: { step: 5 },
  'written-easy': { step: 1 },
  'written-intermediate': { step: 0.1 },
  'written-hard': { step: 0.01 }
};

function renderAngleQuestion(random, { angle, result, total, choices, requireDegree, explain, allowDecimals, legacy }) {
  const supplementary = total === 180;
  const adjective = supplementary ? 'supplémentaire' : 'complémentaire';
  const degrees = value => String.raw`${String(value).replace('.', '{,}')}^\circ`;
  const statement = `Donner la mesure de l’angle ${adjective} à un angle de ${math(degrees(angle) + '.')}`;
  const valueRule = { type: allowDecimals ? 'decimal' : 'integer' };
  const withDegree = { type: 'valueWithUnit', requiredUnit: '°', valueRule };
  const answerRule = requireDegree ? withDegree : {
    type: 'custom',
    validate({ userInput, validAnswers }) {
      const { correct, feedback } = checkAnswerSmart({
        userInput, validAnswers, answerRule: String(userInput).trim().endsWith('°') ? withDegree : valueRule
      });
      return { valid: correct, feedback };
    }
  };
  const reminder = remediationMathPresentation(
    `Deux angles ${adjective}s ont une somme de ${math(degrees(total) + '.')}<br>`
  );
  const formula = `${degrees(total)}-${degrees(angle)}`;
  const calculation = legacy ? math(`${formula}=${degrees(result)}.`)
    : `<span class="dnb-angle-formula">${formatEqualityChain([formula, degrees(result) + '.'], 'dnb-angle')}</span>`;
  const instruction = requireDegree ? 'Indiquer le symbole degré.' : 'Donner la valeur numérique en degrés.';
  return createGeneratedQuestion(random, {
    title: 'Géométrie', subtitle: `Angle ${adjective}`,
    questionText: legacy ? remediationMathPresentation(statement)
      : `<style>${equalityWrapStyles('dnb-angle')}</style>${remediationMathPresentation(`${statement} ${instruction}`)}`,
    answer: result, answerRule,
    choices, formatChoice: value => math(degrees(value)),
    correction: (explain ? reminder : '') + calculation,
    sourceData: { angle, result }
  });
}

export function createSupplementaryAngleQuestion(random, options) {
  if (options) return createAngleGenerator('supplementary', options)(random);
  const draw = integer(20, 159, random);
  const angle = draw < 90 ? draw : draw + 1;
  const result = 180 - angle;
  const choices = [...new Set([result, angle, Math.abs(90 - angle), 360 - angle, 180])].slice(0, 4);
  return renderAngleQuestion(random, { angle, result, total:180, choices, requireDegree:true, explain:true, legacy:true });
}

export function createAngleGenerator(model, {
  calculationProfile = 'written-easy', measures, excluded = [],
  min, max, step, maxDecimals = 2, allowDecimals, allowDegenerate = false,
  requireDegree = true, explain = true
} = {}) {
  const total = { supplementary:180, complementary:90 }[model];
  if (!Number.isInteger(total) || !Number.isInteger(maxDecimals) || maxDecimals < 0 || maxDecimals > 3) {
    throw new RangeError('Modèle d’angle ou précision invalide.');
  }
  const preset = getCalculationPreset(presets, calculationProfile);
  const explicitStep = step !== undefined;
  step ??= preset.step;
  allowDecimals ??= !Number.isInteger(Number(String(step).replace(',', '.')));
  const margin = measures || allowDegenerate ? 0 : (total === 180 ? 20 : 10);
  min ??= margin;
  max ??= total - margin;
  const scale = 10n ** BigInt(maxDecimals);
  const units = value => {
    const decimal = readExactDecimal(value);
    if (scale % decimal.denominator !== 0n) throw new RangeError('La mesure dépasse la précision autorisée.');
    return Number(decimal.numerator * (scale / decimal.denominator));
  };
  const low = units(min), high = units(max), increment = units(step), limit = units(total);
  if (low < 0 || high > limit || low > high || increment <= 0) throw new RangeError('Intervalle ou pas d’angle invalide.');
  const exclusions = new Set(excluded.map(units));
  const candidates = measures
    ? [...new Set(measures.map(units))]
    : Array.from({length:Math.floor((high-low)/increment)+1}, (_,i) => low+i*increment);
  const valid = candidates.filter(value => value >= low && value <= high && !exclusions.has(value) &&
    (allowDegenerate || (value > 0 && value < limit)) && (allowDecimals || value % Number(scale) === 0) &&
    (!measures || !explicitStep || (value - low) % increment === 0));
  if (!valid.length) throw new RangeError('Aucune mesure admissible.');
  const asNumber = value => Number(toExactDecimal(rational(BigInt(value),scale),maxDecimals));
  return random => {
    const drawn = valid[integer(0,valid.length-1,random)];
    const result = asNumber(limit-drawn);
    const angle = asNumber(drawn);
    const alternative = total === 180 ? Math.abs(units(90) - drawn) : units(180) - drawn;
    const choices = [...new Set([result, angle, asNumber(alternative), asNumber(units(360) - drawn), total, total / 2, 360])].slice(0, 4);
    return renderAngleQuestion(random, { angle, result, total, choices, requireDegree, explain, allowDecimals });
  };
}

export function createComplementaryAngleQuestion(random, options) {
  return createAngleGenerator('complementary', options)(random);
}
