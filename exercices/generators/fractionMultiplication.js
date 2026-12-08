import { readProofRational, sameProofRational } from '../../core/proofRational.js';
import { createGeneratedQuestion, fraction, integer, math } from './generatedQuestion.js';

const tex = pair => fraction(...pair);
const value = pair => pair.join('/');

function numerator(draw, denominator, excludeUnitFractions) {
  const value = 2 + Math.floor(draw * (excludeUnitFractions ? 4 : 5));
  return excludeUnitFractions && value >= denominator ? value + 1 : value;
}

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
    questionText: `Calculer ${math(expression)}. Donner le résultat sous forme d’une fraction.`,
    answer: value(result), answerRule: { type: 'fraction' }, inputTools: ['fraction'],
    choices, formatChoice: pair => math(tex(pair)),
    correction: `<span class="fraction-calculation">${math(calculation)}</span>`,
    progressiveCorrection: { kind: 'steps', steps: [
      { html: `<span class="fraction-calculation">${math(String.raw`\text{Réponse : }\;${calculation}`)}</span>` }
    ] },
    sourceData: { a, b, c, d, result }
  });
}
