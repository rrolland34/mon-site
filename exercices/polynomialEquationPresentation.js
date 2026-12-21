import { flow } from './generators/zeroProductEquationPresentation.js';
import { radicalTex } from './generators/squareEquationPresentation.js';
import { algebraFragments, identityFormulas } from './algebraPresentation.js';
import { linearEquationStyles, linearEquationBlock as block, linearWrapper as wrap,
  boxedSolutionSet, renderLinearNumber as num } from './generators/linearEquationPresentation.js';
import { CORRECTION_RED_CSS } from '../core/correctionColors.js';

const styles = linearEquationStyles + `<style>
  .evaluation-question .dnb-linear-equation { color:#111; }
  .dnb-linear-equation { text-align:center; container-type:inline-size; }
  .dnb-linear-equation .zero-product-flow {
    display:inline-flex; flex-wrap:wrap; justify-content:center; align-items:baseline;
    row-gap:.25em; max-width:calc(100cqw - 4em);
  }
  .dnb-linear-equation .algebra-step-focus { color:${CORRECTION_RED_CSS}; }
  .dnb-linear-equation > mjx-container > mjx-math { text-align:center; }
  #feedback .dnb-linear-equation { margin-block:.45em; color:white; }
  @media print {
    .evaluation-answer .dnb-linear-equation { margin-block:0; line-height:1.15; font-size:.92em; }
    .evaluation-answer .dnb-linear-equation + .dnb-linear-equation { margin-block-start:.1em; }
  }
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
  const {analysis,solutions} = result;
  const steps = [];
  const reminders = new Set();
  const detailed = correctionStyle === 'detailed';
  let variableLabel;
  function equation(kind,{left,right},nodes=[],change) {
    const focus = new Set(highlightTransformations ? nodes : []);
    focus.strategy = true;
    focus.variableLabel = variableLabel;
    if (change?.strategy) {
      focus.products = new Set(change.products);
      focus.mode = highlightTransformations && !change.final && 'factor-only';
      focus.brackets = change.brackets;
    }
    steps.push({kind,html:row(algebraFragments(left,focus),algebraFragments(right,focus))});
  }
  function note(kind,...words) {
    const parts = words.map(w=>'\\text{'+w+'}');
    steps.push({kind,html:block(parts.length===1 ? parts[0] : wrap('instruction',terms(parts)))});
  }
  function line(kind,left,right) {
    steps.push({kind,html:row([left],[right])});
  }
  function render(path) {
    for (const {kind,change,after,focus,operand,essential} of path.trace) {
      if (kind==='complete-square' && detailed) {
        note('canonical','On complète le carré.');
        if (showIdentityFormula && !reminders.has('canonical')) {
          reminders.add('canonical');
          steps.push({kind:'formula',html:row(['u^2','{}+2hu'],['(u+h)^2','{}-h^2'])});
        }
      }
      if (showIdentityFormula) for (const formula of [change?.identity,...(change?.changes ?? []).map(c=>c.formula)]) {
        if (!formula || reminders.has(formula)) continue;
        reminders.add(formula);
        const [a,b] = identityFormulas[formula];
        steps.push({kind:'formula',html:row(a.split(/(?<=\))(?=\()/),b)});
      }
      if (!detailed && !essential && (change?.essential === false || ['add','divide'].includes(kind))) continue;
      if (kind==='cancel' && detailed) note('common','On soustrait','les termes communs','aux deux membres.');
      if (detailed) for (const [left,right] of change?.notes ?? []) equation('ratio',{left,right});
      equation(kind,after,change?.focus ?? focus ?? [operand],change);
    }
    if (path.structure==='biquadratic') {
      const x = path.analysis.variable;
      note('substitution','On pose');
      line('definition','X',x+'^2');
      steps.push({kind:'condition',html:block('X\\geqslant 0')});
      variableLabel = 'X';
      equation('auxiliary',path.auxiliary.analysis.initial);
      render(path.auxiliary);
      variableLabel = undefined;
      if (path.auxiliary.solutions.kind==='empty') note('empty','Aucune solution réelle','pour la nouvelle inconnue.');
      for (const value of path.rejected) {
        note('reject','On écarte la valeur');
        steps.push({kind:'sign',html:block(radicalTex(value)+'<0')});
      }
      if (path.returns.length) note('return','On revient à','l’inconnue initiale.');
      path.returns.forEach((branch,i)=>{
        if (i) note('or','ou');
        equation('returnEquation',branch.analysis.initial);
        render(branch);
      });
    }
    if (path.structure==='square') {
      if (detailed && showIdentityFormula && path.target.numerator>0n &&
          (variableLabel || path.trace.some(s=>s.kind==='complete-square')) && !reminders.has('square')) {
        reminders.add('square');
        steps.push({kind:'roots',html:block(wrap('instruction',terms([
          '\\text{Pour } k>0,','u^2=k','\\Longleftrightarrow','u=-\\sqrt{k}','\\text{ ou }','u=\\sqrt{k}'
        ])))});
      }
      if (!path.roots.length) note('negative','Un carré ne peut pas','être négatif.');
      const base = algebraFragments(path.base,Object.assign(new Set(),{variableLabel})).join('');
      const unknown = variableLabel ?? analysis.variable;
      path.roots.forEach((root,i)=>{
        if (i) note('or','ou');
        const radical = (i?'':'-')+'\\sqrt{'+num(path.target)+'}';
        if (detailed && path.target.numerator && radical!==radicalTex(root))
          line('root',base,radical);
        line('branch',base,radicalTex(root));
        if (base!==unknown)
          line('isolate',unknown,radicalTex(path.values[i]));
      });
    }
    if (path.branches) {
      if (path.structure==='product' && !reminders.has('product')) {
        reminders.add('product');
        note('property','Un produit est nul','si et seulement si','au moins un de ses','facteurs est nul.');
      }
      if (path.structure==='powerZero' && detailed && !reminders.has('power')) {
        reminders.add('power');
        note('power','Une puissance','d’exposant entier','strictement positif','est nulle si et','seulement si','sa base est nulle.');
      }
      path.branches.forEach((branch,i)=>{
        if (i) note('or','ou');
        equation('branch',branch.analysis.initial);
        render(branch);
      });
    }
  }
  equation('initial',analysis.initial);
  if (result.methods) {
    for (const method of result.attempts) {
      const title = method.strategy==='direct' ? 'Méthode directe' : 'Par factorisation';
      if (method.status!=='solved') {
        note('unavailable',title,method.status==='limit'?'(limite atteinte)':'(indisponible)');
        continue;
      }
      note('method',title);
      render(method);
    }
    if (result.methods.length===2) note('commonResult','Conclusion commune');
  } else render(result);
  const tex = solutions.kind === 'real' ? '\\mathbb{R}' :
    solutions.kind === 'empty' ? '\\varnothing' : solutions.values.length>1
      ? flow(solutions.values.map((v,i,all)=>(i?'':'\\{')+radicalTex(v)+(i===all.length-1?'\\}':';\\;')))
      : '\\{'+radicalTex(solutions.values[0])+'\\}';
  steps.push({kind:'solution',html:block(boxedSolutionSet(tex))});
  return {styles,correction:steps.map(s=>s.html).join(''),correctionMode:'progressive',
    progressiveCorrection:{kind:'steps',steps}};
}
