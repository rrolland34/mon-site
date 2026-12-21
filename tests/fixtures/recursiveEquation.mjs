import { solveEquation } from '../../core/polynomialEquation.js';
import { createSolutionSetAnswerRule } from '../../core/solutionSet.js';
import { equationPresentation } from '../../exercices/polynomialEquationPresentation.js';
import { createQuestion } from '../../core/questionFactory.js';

export const cases = [
  ['4x²-12x','0','0 ; 3'],
  ['(x-2)(3x+1)+(x-2)(x+5)','0','-3/2 ; 2'],
  ['9x²-25','0','-5/3 ; 5/3'],
  ['4x²+12x+9','0','-3/2'],
  ['2x³-18x','0','-3 ; 0 ; 3'],
  ['3x²+5x','x²+11x','0 ; 3'],
  ['4x²+7','32','-5/2 ; 5/2'],
  ['4x²+12x','-9','-3/2'],
  ['x³-2x','0','-sqrt(2) ; 0 ; sqrt(2)'],
  ['(x²-2)(x²-9)(2x+1)','0','-3 ; -sqrt(2) ; -1/2 ; sqrt(2) ; 3'],
  ['(x-3)^20(2x+1)','0','-1/2 ; 3'],
  ['(x-2)²(x²-4)','0','-2 ; 2'],
  ['(x²+1)(x-3)','0','3'],
  ['(x-x)(x²+1)','0','ℝ'],
  ['(x²+1)(x²+4)','0','∅'],
  ['(x+1)^8','(x+1)^8','ℝ'],
  ['(x+1)^8+3x','(x+1)^8+12','4'],
  ['x(x-1)','2x','0 ; 3'],
  ['(x-1)(x²+3x-4)','0',null],
  ['(2x+6)(4x-1)+(x+3)(2x+5)','0','-3 ; -3/10'],
  ['(x²-8)(x²-2)(x²-8)','0','-2sqrt(2) ; -sqrt(2) ; sqrt(2) ; 2sqrt(2)'],
  ['(x²-8)(2x²-16)','0','-2sqrt(2) ; 2sqrt(2)']
];
export function witnesses(options) {
  const title = 'Équations';
  const questions = [2,4,8,10,16,19,9,20].map(i => {
    const [left,right,answer] = cases[i];
    const {styles,correction,...progression} = equationPresentation(solveEquation(left,right,{resolutionStrategy:i===2?'both':i===4?'factorization':'auto'}),options);
    return createQuestion({title,id:'equation-'+i,answer,answerRule:createSolutionSetAnswerRule(),
      questionText:styles+progression.progressiveCorrection.steps.find(s=>s.kind==='initial').html,
      displayAnswer:correction,...progression,
      renderResponseCorrection:()=>'<div class="explanation correction-text">'+correction+'</div>'});
  });
  return {title,name:title,questions};
}
