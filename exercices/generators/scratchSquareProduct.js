import { createGeneratedQuestion, math, pick } from './generatedQuestion.js';

export function createScratchSquareProductQuestion(random) {
  const start = pick([-2, -3, -4], random);
  const multiplier = pick([-2, -3, -4], random);
  const subtract = pick([2, 3, 4, 5, 6], random);
  const square = start ** 2;
  const product = square * multiplier;
  const result = product - subtract;
  const source = `quand @greenFlag est cliqué
demander [Choisir un nombre] et attendre
mettre [variable v] à (réponse)
mettre [résultat v] à ((variable) * (variable))
mettre [résultat v] à ((résultat) * (${multiplier}))
mettre [résultat v] à ((résultat) - (${subtract}))
dire (regrouper [Le résultat est ] et (résultat))`;
  const blockIds = ['flag', 'ask', 'input', 'square', 'multiply', 'subtract', 'say'];
  const calculateSquare = math(`(${start})^2=${square}`);
  const calculateProduct = math(String.raw`${square}\times(${multiplier})=${product}`);
  const calculateResult = math(`${product}-${subtract}=${result}`);
  const steps = [
    { active: ['ask', 'input'], html: `On choisit ${math(start)}.` },
    { active: ['square'], html: `On calcule le carré ${calculateSquare}.` },
    { active: ['multiply'], html: `On multiplie ${calculateProduct}.` },
    { active: ['subtract'], html: `On soustrait ${calculateResult}.` },
    { active: ['say'], html: `Le lutin affiche ${math(result)}.` }
  ];
  const choices = [...new Set([result, product, product + subtract, (start * multiplier) ** 2 - subtract, square - subtract])].slice(0, 4);
  return createGeneratedQuestion(random, {
    title: 'Algorithmique et programmation', subtitle: 'Programme Scratch',
    questionText: `Quel résultat le lutin affiche-t-il si on choisit ${math(start)} comme nombre de départ&nbsp;?`,
    figure: `<div class="dnb-training-scratch"><pre class="blocks">${source}</pre></div>`,
    answer: result, answerRule: { type: 'integer', numberOnly: true },
    choices,
    correction: `${calculateSquare}, puis ${calculateProduct}.<br>Le lutin affiche ${calculateResult}.`,
    progressiveCorrection: { kind: 'scratch-reasoning', source, blockIds, steps },
    sourceData: { start, multiplier, subtract, square, product, result }
  });
}
