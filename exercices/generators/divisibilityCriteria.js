import { createAnswerCheckboxes } from '../../core/answerCheckboxes.js';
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
  divisors = [2, 3, 5, 9], minDigits = 4, maxDigits = 6, combinations
} = {}) {
  const values = [...divisors];
  if (!values.length || new Set(values).size !== values.length ||
      values.some(divisor => !Object.hasOwn(criteria, divisor) || typeof divisor !== 'number') ||
      !Number.isInteger(minDigits) || !Number.isInteger(maxDigits) ||
      minDigits < 1 || maxDigits > 15 || minDigits > maxDigits) {
    throw new RangeError('Paramètres des critères de divisibilité invalides.');
  }
  const periods = new Set(values.map(divisor => criteria[divisor].period));
  const period = [...periods].reduce((product, value) => product * value, 1);
  const byProfile = new Map();
  for (let residue = 0; residue < period; residue++) {
    const checked = values.filter(divisor => criteria[divisor].result(residue));
    if (!checked.length) continue;
    const profileKey = key(checked);
    const profile = byProfile.get(profileKey) ?? { checked, sizes: new Map() };
    for (let digits = minDigits; digits <= maxDigits; digits++) {
      const first = Math.ceil((10 ** (digits - 1) - residue) / period);
      const last = Math.floor((10 ** digits - 1 - residue) / period);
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
  const options = createAnswerCheckboxes(values.map(value => ({ value, label: math(value) })));

  return function createDivisibilityQuestion(random) {
    // Choisir le profil avant le nombre donne le même poids à tous les profils admissibles.
    const { checked, sizes } = pick(profiles, random);
    const ranges = pick([...sizes.values()], random);
    const { residue, first, last } = pick(ranges, random);
    const n = period * integer(first, last, random) + residue;
    const digits = [...String(n)].map(Number);
    const sum = digits.reduce((a, b) => a + b, 0);
    const step = divisor => {
      const yes = checked.includes(divisor);
      const reason = criteria[divisor].reason?.(digits.at(-1)) ??
        `La somme des chiffres est ${math(`${digits.join('+')}=${sum}`)}, ${yes ? 'multiple' : 'qui n’est pas un multiple'} de ${math(divisor)}.`;
      return `Par ${math(divisor)} : <strong>${yes ? 'Oui' : 'Non'}.</strong> ${reason}`;
    };
    const steps = values.map(divisor => ({ html: step(divisor) }));
    const correction = steps.map(({ html }) => `<div>${html}</div>`).join('');
    return createQuestion({
      title: 'Arithmétique', subtitle: 'Critères de divisibilité',
      questionText: `Parmi les nombres suivants, lesquels sont des diviseurs de ${math(number(n))}&nbsp;?<br>Indiquer toutes les bonnes réponses.`,
      figure: options,
      answer: checked.join(', '), answerCheckboxes: checked.map(String),
      displayAnswer: { direct: correction, qcm: correction },
      renderResponseCorrection: () => `<div class="explanation correction-text">${correction}</div>`,
      progressiveCorrection: { kind: 'steps', steps },
      sourceData: { n, divisors: [...values], checked: [...checked] }
    });
  };
}
