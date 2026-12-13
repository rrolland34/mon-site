import { createGeneratedQuestion, fraction, integer, math, pick } from './generatedQuestion.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';

export function createClassPercentageQuestion(random) {
  const total = pick([20, 25], random);
  const girls = integer(6, total - 6, random);
  const boys = total - girls;
  const target = pick(['filles', 'garçons'], random);
  const count = target === 'filles' ? girls : boys;
  const factor = 100 / total;
  const result = count * factor;
  const unit = value => String.raw`${value}\,\%`;
  const choices = [...new Set([result, 100 - result, count, total, result + factor, result - factor])].slice(0, 4);
  const correction = `${remediationMathPresentation(`La classe compte ${math(`${girls}+${boys}=${total}`)} élèves.`)}<br><span class="fraction-calculation">${math(
    `${fraction(count, total)}=${fraction(`${count}\\times${factor}`, `${total}\\times${factor}`)}=${fraction(result, 100)}=${unit(result)}.`
  )}</span>`;
  return createGeneratedQuestion(random, {
    title: 'Proportionnalité', subtitle: 'Pourcentage dans une classe',
    questionText: remediationMathPresentation(
      `Une classe de troisième compte ${math(girls)} filles et ${math(boys)} garçons.<br>Quel est le pourcentage de ${target} dans cette classe\u00a0?`
    ),
    answer: `${result}%`, answerRule: { type: 'percentage' },
    choices, formatChoice: value => math(unit(value)),
    correction,
    progressiveCorrection: { kind: 'steps', steps: [{ html: `${math(String.raw`\text{Réponse :}`)} ${correction}` }] },
    sourceData: { girls, boys, target, total, result }
  });
}
