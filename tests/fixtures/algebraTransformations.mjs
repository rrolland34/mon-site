import { transformAlgebra } from '../../core/algebraTransformations.js';
import { algebraPresentation } from '../../exercices/algebraPresentation.js';
import { createQuestion } from '../../core/questionFactory.js';

export const examples = [
  ['3x+5+2x-7','5x-2'], ['5x-(2x-3)','3x+3'], ['-3(2x-5)','-6x+15'],
  ['(2x+3)(x-4)','2x²-5x-12'], ['(2x+3)²','4x²+12x+9'], ['(3x-4)²','9x²-24x+16'],
  ['(3x+5)(3x-5)','9x²-25'], ['3(x+2)-(2x-1)(x+4)','-2x²-4x+10'],
  ['(x/2+3)²','x²/4+3x+9'], ['(0,5x-2)²','0,25x²-2x+4'],
  ['(x+2)²-(x-2)²','8x'], ['(2x+3y)(2x-3y)','4x²-9y²']
];

export const settings = ['detailed','concise'].flatMap(correctionStyle =>
  [true,false].flatMap(showIdentityFormula => [true,false].map(highlightTransformations =>
    ({ correctionStyle, showIdentityFormula, highlightTransformations }))));

export function witnesses(options) {
  const title = 'Calcul littéral';
  const questions = examples.map(([input, answer], i) => {
    const { styles, correction, ...progression } = algebraPresentation(transformAlgebra(input), options);
    return createQuestion({
      title, subtitle: 'Développer et réduire', id: 'transformation-' + i,
      questionText: styles + progression.progressiveCorrection.steps.find(row=>row.kind==='initial').html,
      answer, answerRule: { type: 'algebra', requireDeveloped: true, requireReduced: true },
      displayAnswer: correction, ...progression,
      renderResponseCorrection: () => '<div class="explanation correction-text">' + correction + '</div>'
    });
  });
  return { title, name: title, questions };
}
