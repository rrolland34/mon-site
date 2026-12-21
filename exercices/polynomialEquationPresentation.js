import { algebraFragments, identityFormulas } from './algebraPresentation.js';
import { linearEquationStyles, linearEquationBlock as block, linearWrapper as wrap,
  boxedSolutionSet, renderRationalSet } from './generators/linearEquationPresentation.js';
import { CORRECTION_RED_CSS } from '../core/correctionColors.js';

const styles = linearEquationStyles + `<style>
  .evaluation-question .dnb-linear-equation { color:#111; }
  .dnb-linear-equation { text-align:center; }
  .dnb-linear-equation .algebra-step-focus { color:${CORRECTION_RED_CSS}; }
  #feedback .dnb-linear-equation { margin-block:.45em; }
  @media screen and (max-width:480px) {
    #feedback:has(.dnb-linear-equation) {
      width:calc(100vw - 20px);
      margin-inline:calc(50% - 50vw + 10px);
    }
    #feedback .dnb-linear-equation { font-size:clamp(20px,6.25vw,25px); }
  }
</style>`;
const terms = parts => parts.map(p=>wrap('term',p)).join('');
const row = (left,right) => block(wrap('row',wrap('left',terms(left))+wrap('equals','=')+wrap('right',terms(right))));

export function equationPresentation(result,{
  correctionStyle='detailed',highlightTransformations=true,showIdentityFormula=true
}={}) {
  if (result.status !== 'solved' || !['detailed','concise'].includes(correctionStyle) ||
      typeof highlightTransformations !== 'boolean' || typeof showIdentityFormula !== 'boolean')
    throw new TypeError('INVALID_EQUATION_PRESENTATION');
  const {analysis,trace,solutions} = result;
  const steps = [];
  const reminders = new Set();
  const detailed = correctionStyle === 'detailed';
  function equation(kind,{left,right},nodes=[]) {
    const focus = new Set(highlightTransformations ? nodes : []);
    focus.strategy = true;
    steps.push({kind,html:row(algebraFragments(left,focus),algebraFragments(right,focus))});
  }
  equation('initial',analysis.initial);
  for (const {kind,change,after,focus,operand} of trace) {
    if (showIdentityFormula) for (const {formula} of change?.changes ?? []) {
      if (!formula || reminders.has(formula)) continue;
      reminders.add(formula);
      const [a,b] = identityFormulas[formula];
      steps.unshift({kind:'formula',html:row([a],b)});
    }
    if (!detailed && (change?.essential === false || ['add','divide'].includes(kind))) continue;
    equation(kind,after,change?.focus ?? focus ?? [operand]);
  }
  if (solutions.kind === 'finite' && solutions.values.some(v=>v.v.numerator))
    throw new TypeError('EXPECTED_RATIONAL_SOLUTIONS');
  const tex = solutions.kind === 'real' ? '\\mathbb{R}' :
    solutions.kind === 'empty' ? '\\varnothing' : renderRationalSet(solutions.values.map(v=>v.u));
  steps.push({kind:'solution',html:block(boxedSolutionSet(tex))});
  return {styles,correction:steps.map(s=>s.html).join(''),correctionMode:'progressive',
    progressiveCorrection:{kind:'steps',steps}};
}
