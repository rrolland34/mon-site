import { createGeneratedQuestion, math, pick } from './generatedQuestion.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';

export function createCubeVolumeQuestion(random) {
  const edge = pick([2, 3, 4, 5], random);
  const unit = pick(['cm', 'dm', 'm'], random);
  const result = edge ** 3;
  const cubic = String.raw`\mathrm{${unit}}^3`;
  const volume = value => String.raw`${value}\,${cubic}`;
  const choices = [...new Set([result, edge ** 2, 3 * edge, 6 * edge ** 2, edge])].slice(0, 4);
  return createGeneratedQuestion(random, {
    title: 'Grandeurs et mesures', subtitle: 'Volume d’un cube',
    questionText: remediationMathPresentation(
      `Un cube a une arête de ${math(String.raw`${edge}\,\mathrm{${unit}}.`)} Quel est son volume en ${math(cubic + String.raw`\;?`)}`
    ),
    answer: `${result} ${unit}3`, answerRule: { type: 'volume', requiredUnit: `${unit}3`, valueRule: { type: 'exactDecimal' } },
    inputTools: ['power'], choices, formatChoice: value => math(volume(value)),
    correction: `${remediationMathPresentation('On multiplie trois fois la longueur de l’arête.')}<br>${math(String.raw`V=${edge}\times${edge}\times${edge}=${volume(result)}.`)}`,
    sourceData: { edge, unit, result }
  });
}
