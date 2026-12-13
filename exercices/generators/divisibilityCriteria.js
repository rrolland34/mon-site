import { createAnswerCheckboxes } from '../../core/answerCheckboxes.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';
import { createQuestion } from '../../core/questionFactory.js';
import { integer, math, number, pick } from './generatedQuestion.js';

const criteria = {
  2: { period: 10, result: n => n % 2 === 0, reason: last => `Le chiffre des unités est ${math(last)}, il est ${last % 2 === 0 ? 'pair' : 'impair'}.` },
  3: { period: 9, result: n => n % 3 === 0 },
  5: { period: 10, result: n => n % 5 === 0, reason: last => `Le chiffre des unités est ${math(last)}. Un multiple de ${math(5)} se termine par ${math(0)} ou ${math(5)}.` },
  9: { period: 9, result: n => n % 9 === 0 },
  10: { period: 10, result: n => n % 10 === 0, reason: last => `Le chiffre des unités est ${math(last)}. Un multiple de ${math(10)} se termine par ${math(0)}.` }
};

function key(divisors) {
  return [...divisors].sort((a, b) => a - b).join('/');
}

export function createDivisibilityGenerator({
  divisors = [2, 3, 5, 9], minDigits = 4, maxDigits = 6, combinations,
  min = 1, max = 10 ** 15 - 1, allowNone = false, minMatches = allowNone ? 0 : 1,
  maxMatches = divisors.length, distribution = 'balanced', weights
} = {}) {
  const values = [...divisors];
  if (!values.length || new Set(values).size !== values.length ||
      values.some(divisor => !Object.hasOwn(criteria, divisor) || typeof divisor !== 'number') ||
      !Number.isInteger(minDigits) || !Number.isInteger(maxDigits) ||
      minDigits < 1 || maxDigits > 15 || minDigits > maxDigits ||
      !Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < 1 || min > max ||
      !Number.isInteger(minMatches) || !Number.isInteger(maxMatches) ||
      minMatches < 0 || maxMatches > values.length || minMatches > maxMatches ||
      !['balanced', 'weighted', 'natural'].includes(distribution) ||
      (weights !== undefined && distribution !== 'weighted')) {
    throw new RangeError('Paramètres des critères de divisibilité invalides.');
  }
  const periods = new Set(values.map(divisor => criteria[divisor].period));
  const period = [...periods].reduce((product, value) => product * value, 1);
  const byProfile = new Map();
  for (let residue = 0; residue < period; residue++) {
    const checked = values.filter(divisor => criteria[divisor].result(residue));
    if ((!allowNone && !checked.length) || checked.length < minMatches || checked.length > maxMatches) continue;
    const profileKey = key(checked);
    const profile = byProfile.get(profileKey) ?? { checked, sizes: new Map() };
    for (let digits = minDigits; digits <= maxDigits; digits++) {
      const first = Math.ceil((Math.max(min, 10 ** (digits - 1)) - residue) / period);
      const last = Math.floor((Math.min(max, 10 ** digits - 1) - residue) / period);
      if (first > last) continue;
      const ranges = profile.sizes.get(digits) ?? [];
      ranges.push({ residue, first, last });
      profile.sizes.set(digits, ranges);
    }
    if (profile.sizes.size) byProfile.set(profileKey, profile);
  }
  const allowed = combinations === undefined ? [...byProfile.keys()] : combinations.map(key);
  if (!allowed.length || allowed.some(profile => !byProfile.has(profile))) {
    throw new RangeError('Une combinaison demandée est impossible ou vide.');
  }
  const profiles = [...new Set(allowed)].map(profile => byProfile.get(profile));
  const choices = values.map(value => ({ value, label: math(value) }));
  if (allowNone) choices.push({ value: 'none', label: math(String.raw`\text{Aucun de ces critères}`) });
  const options = createAnswerCheckboxes(choices);

  const naturalClasses = distribution === 'natural' ? profiles.flatMap(({ checked, sizes }) =>
    [...sizes.values()].flat().map(range => ({ ...range, checked }))) : [];
  const sampleByWeight = (entries, weight) => {
    let total = 0;
    const limits = entries.map(entry => (total += weight(entry)));
    if (!Number.isFinite(total) || total <= 0) throw new RangeError('Pondération de divisibilité invalide.');
    return draw => {
      const rank = draw * total;
      const index = limits.findIndex(limit => limit > rank);
      return { entry: entries[index], rank: rank - (limits[index - 1] ?? 0) };
    };
  };
  const sampleNatural = naturalClasses.length && sampleByWeight(naturalClasses, range => range.last - range.first + 1);
  if (distribution === 'weighted' && Object.entries(weights ?? {}).some(([profile, weight]) =>
    !allowed.includes(profile) || !Number.isFinite(weight) || weight < 0)) {
    throw new RangeError('Poids ou combinaison de divisibilité invalide.');
  }
  const sampleProfile = distribution === 'weighted' && sampleByWeight(profiles, ({ checked }) => weights?.[key(checked)] ?? 1);

  function drawData(random) {
    if (sampleNatural) {
      const { entry: { checked, residue, first }, rank } = sampleNatural(random());
      return { n: period * (first + Math.floor(rank)) + residue, divisors: [...values], checked: [...checked] };
    }
    const { checked, sizes } = sampleProfile ? sampleProfile(random()).entry : pick(profiles, random);
    const ranges = pick([...sizes.values()], random);
    const { residue, first, last } = pick(ranges, random);
    return { n: period * integer(first, last, random) + residue, divisors: [...values], checked: [...checked] };
  }

  function createDivisibilityQuestion(random) {
    const data = drawData(random);
    const { n, checked } = data;
    const digits = [...String(n)].map(Number);
    const sum = digits.reduce((a, b) => a + b, 0);
    const step = divisor => {
      const yes = checked.includes(divisor);
      const reason = criteria[divisor].reason?.(digits.at(-1)) ??
        `La somme des chiffres est ${math(`${digits.join('+')}=${sum}`)}, ${yes ? 'multiple' : 'qui n’est pas un multiple'} de ${math(divisor)}.`;
      return `Par ${math(divisor)} : <strong>${yes ? 'Oui' : 'Non'}.</strong> ${reason}`;
    };
    const steps = values.map(divisor => ({ html: remediationMathPresentation(step(divisor)) }));
    if (!checked.length) steps.push({ html: math(String.raw`\text{Aucun de ces critères.}`) });
    const correction = steps.map(({ html }) => `<div>${html}</div>`).join('');
    return createQuestion({
      title: 'Arithmétique', subtitle: 'Critères de divisibilité',
      questionText: remediationMathPresentation(
        `Parmi les nombres suivants, lesquels sont des diviseurs de ${math(number(n) + String.raw`\;?`)}<br>Indiquer toutes les bonnes réponses.`
      ),
      figure: options,
      answer: checked.length ? checked.join(', ') : 'Aucun de ces critères',
      answerCheckboxes: checked.length ? checked.map(String) : ['none'],
      ...(allowNone ? { exclusiveAnswerCheckbox: 'none' } : {}),
      displayAnswer: { direct: correction, qcm: correction },
      renderResponseCorrection: () => `<div class="explanation correction-text">${correction}</div>`,
      progressiveCorrection: { kind: 'steps', steps },
      sourceData: data
    });
  };
  return Object.assign(createDivisibilityQuestion, { drawData });
}
