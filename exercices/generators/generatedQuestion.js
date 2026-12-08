import { formatAnswer } from '../../core/answerFormatting.js';
import { createQuestion } from '../../core/questionFactory.js';
import { melangerTableau } from '../../core/tableaux.js';

export const math = tex => String.raw`\(${tex}\)`;
export const number = value => formatAnswer(value, 'math');
export const fraction = (n, d) => String.raw`\dfrac{${n}}{${d}}`;
export const pick = (values, random) => values[Math.floor(random() * values.length)];
export const integer = (min, max, random) => min + Math.floor(random() * (max - min + 1));

export function createGeneratedQuestion(random, {
  answer, choices, formatChoice = value => math(number(value)), correction, ...properties
}) {
  const options = choices.map((value, index) => ({
    id: `choix-${index + 1}`, value, text: formatChoice(value)
  }));
  return createQuestion({
    ...properties,
    answer: String(answer),
    qcm: { options: melangerTableau(options, random), correctId: options[0].id },
    displayAnswer: { direct: correction, qcm: correction },
    renderResponseCorrection: () => `<div class="explanation correction-text">${correction}</div>`
  });
}
