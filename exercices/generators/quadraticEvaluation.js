import { createGeneratedQuestion, math, pick } from './generatedQuestion.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';

export function createQuadraticEvaluationQuestion(random) {
  const x = pick([-2, -3, -4], random);
  const a = pick([2, 3, 4], random);
  const b = pick([-20, -15, -12, -10, -5, -4, 2, 4, 5, 6], random);
  const signed = b > 0 ? `+${b}` : String(b);
  const square = x ** 2;
  const result = a * square + b;
  const choices = [...new Set([result, -a * square + b, a * x + b, a * square - b, a * square])].slice(0, 4);
  const calculation = String.raw`A(${x})\!=\!${a}\!\times\!(${x})^2${signed}\!=\!${a}\!\times\!${square}${signed}\!=\!${result}.`;
  const correction = `<span class="fraction-calculation quadratic-calculation">${math(calculation)}</span>`;
  return createGeneratedQuestion(random, {
    title: 'Calcul littéral', subtitle: 'Valeur d’une expression',
    questionText: remediationMathPresentation(`On donne ${math(`A(x)=${a}x^2${signed}.`)} Calculer ${math(`A(${x}).`)}`),
    answer: result, answerRule: { type: 'integer', numberOnly: true }, choices,
    correction,
    progressiveCorrection: { kind: 'steps', steps: [{ html: `${math(String.raw`\text{Réponse :}`)} ${correction}` }] },
    sourceData: { a, b, x, result }
  });
}
