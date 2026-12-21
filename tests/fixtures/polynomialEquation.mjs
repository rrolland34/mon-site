import { solveEquation } from '../../core/polynomialEquation.js';
import { createSolutionSetAnswerRule } from '../../core/solutionSet.js';
import { equationPresentation } from '../../exercices/polynomialEquationPresentation.js';
import { createQuestion } from '../../core/questionFactory.js';

export const examples = [['3(x+2)','21','5'],
  ['3(x+2)','2(x-1)','-8'],
  ['(x+2)(x+3)','x²+16','2'],
  ['(x+3)²-x²','21','2'],
  ['3(x+2)','3x+7','∅'],
  ['2(x+3)','2x+6','ℝ'],
  ['(x+1)³','x³+3x²+7x+9','-2'],
  ['(x+1)/2','(2x-3)/3','9'],
  ['5-2(x+3)','3x+4','-1'],
  ['7','7','ℝ'],
  ['7','8','∅'],
  ['x²+3x-4','0',null]];

export function witnesses(options) {
  const title = 'Équations';
  const questions = [1,3,4,5,6,7].map(i => {
    const [left,right,answer] = examples[i];
    const {styles,correction,...progression} = equationPresentation(solveEquation(left,right),options);
    return createQuestion({title,id:'equation-'+i,answer,answerRule:createSolutionSetAnswerRule(),
      questionText:styles+progression.progressiveCorrection.steps.find(s=>s.kind==='initial').html,
      displayAnswer:correction,...progression,
      renderResponseCorrection:()=>'<div class="explanation correction-text">'+correction+'</div>'});
  });
  return {title,name:title,questions};
}
