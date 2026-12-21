import { solveEquation } from '../../core/polynomialEquation.js';
import { createSolutionSetAnswerRule } from '../../core/solutionSet.js';
import { equationPresentation } from '../../exercices/polynomialEquationPresentation.js';
import { createQuestion } from '../../core/questionFactory.js';

export const settings = {resolutionStrategy:'auto',completeSquare:true,biquadratic:true};
export const cases = [
  ['x²+3x-4','0','-4 ; 1'],
  ['x²+5x','2x+4','-4 ; 1'],
  ['2x²-8x+6','0','1 ; 3'],
  ['-2x²+8x-6','0','1 ; 3'],
  ['4x²+12x+9','0','-3/2'],
  ['x²+2x+5','0','∅'],
  ['x²+2x-1','0','-1-sqrt(2) ; -1+sqrt(2)'],
  ['2x²+3x-1','0','(-3-sqrt(17))/4 ; (-3+sqrt(17))/4'],
  ['(1/2)x²-(3/2)x+1','0','1 ; 2'],
  ['0,5x²+0,25x-0,25','0','-1 ; 1/2'],
  ['x²-5x','0','0 ; 5'],
  ['(x+1)³+x²+3x','(x+1)³+4','-4 ; 1'],
  ['x^4-5x²+4','0','-2 ; -1 ; 1 ; 2'],
  ['x^4+x²-2','0','-1 ; 1'],
  ['x^4-4x²','0','-2 ; 0 ; 2'],
  ['x^4-4x²+4','0','-sqrt(2) ; sqrt(2)'],
  ['x^4+5x²+4','0','∅'],
  ['x^4-4x²+2','0','limit'],
  ['x^4','0','0'],
  ['2x^4-10x²+8','0','-2 ; -1 ; 1 ; 2'],
  ['-x^4+5x²-4','0','-2 ; -1 ; 1 ; 2'],
  ['(1/2)x^4-(5/2)x²+2','0','-2 ; -1 ; 1 ; 2'],
  ['x^4+4x²+2','0','∅'],
  ['x^4-6x²+1','0','limit'],
  ['x^4+x³-5x²+4','0','unsupported'],
  ['(x-1)(x^4-5x²+4)','0','-2 ; -1 ; 1 ; 2']
];
export function witnesses(options) {
  const title = 'Équations';
  const questions = [8,7,3,5,12,13,22,25].map(i => {
    const [left,right,answer] = cases[i];
    const {styles,correction,...progression} = equationPresentation(solveEquation(left,right,settings),options);
    return createQuestion({title,id:'equation-'+i,answer,answerRule:createSolutionSetAnswerRule(),
      questionText:styles+progression.progressiveCorrection.steps.find(s=>s.kind==='initial').html,
      displayAnswer:correction,...progression,
      renderResponseCorrection:()=>'<div class="explanation correction-text">'+correction+'</div>'});
  });
  return {title,name:title,questions};
}
