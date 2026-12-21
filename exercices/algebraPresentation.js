import { equalityWrapStyles, formatEqualityChain } from './equalityChainPresentation.js';
import { CORRECTION_RED_CSS } from '../core/correctionColors.js';

const prefix = 'algebra-step';
const styles = '<style>' + equalityWrapStyles(prefix) + `
.algebra-step-formula { display:block; text-align:left; margin:.34em 0; break-inside:avoid; }
.algebra-step-formula mjx-mrow.algebra-step-chain { justify-content:flex-start; }
#feedback .algebra-step-formula { color:white; }
.evaluation-question .algebra-step-formula { color:#111; }
.algebra-step-formula[data-result] mjx-math { display:inline-flex; align-items:baseline; }
.algebra-step-formula[data-result] mjx-mrow.algebra-step-chain {
  outline:.055em solid currentColor; outline-offset:.12em; margin:.19em; min-width:0;
}
.algebra-step-focus { color:${CORRECTION_RED_CSS}; }
.algebra-step-formula mjx-container { margin:0; }
@media screen {
  #question .algebra-step-formula mjx-mrow.algebra-step-chain { justify-content:center; }
  #question .algebra-step-formula, #feedback .algebra-step-formula[data-identity] { text-align:center; }
  #feedback :is(.correction-text,.step-correction-content):has(.algebra-step-formula) {
    display:grid; grid-template-columns:minmax(0,1fr) var(--algebra-width,fit-content(100%)) minmax(0,1fr);
    width:100%; min-width:0;
  }
  #feedback .step-correction-content > div:has(> .algebra-step-formula) { display:contents; }
  #feedback .algebra-step-formula { grid-column:2; min-width:0; }
  #feedback .algebra-step-formula[data-identity] { grid-column:1/-1; margin-bottom:.65em; }
}
@media screen and (max-width:480px) {
  #feedback:has(.algebra-step-formula[data-strategy]) {
    width:calc(100vw - 20px);
    margin-inline:calc(50% - 50vw + 10px);
  }
  #feedback :is(.correction-text,.step-correction-content):has(.algebra-step-formula[data-strategy]) {
    font-size:clamp(20px,6.25vw,25px);
  }
}
</style>`;
const formulas = {
  sum: ['(a+b)^2', ['a^2','{}+2ab','{}+b^2']],
  difference: ['(a-b)^2', ['a^2','{}-2ab','{}+b^2']],
  conjugates: ['(a+b)(a-b)', ['a^2','{}-b^2']]
};
const additive = n => ['add', 'subtract'].includes(n.type);
const signed = n => ['unaryMinus', 'unaryPlus'].includes(n.type);
const leadingSign = n => signed(n) || (n.type === 'multiply' && n.implicit && leadingSign(n.left));
const mark = tex => '\\class{algebra-step-focus}{' + tex + '}';
const wrap = parts => {
  parts[0] = '(' + parts[0];
  parts[parts.length - 1] += ')';
  return parts;
};

// Chaque fragment est autonome en TeX, y compris au milieu d'une parenthèse.
function fragments(n, focus) {
  const render = child => fragments(child, focus);
  const factor = child => additive(child) || leadingSign(child) ? wrap(render(child)) : render(child);
  let parts;
  switch (n.type) {
    case 'number': {
      const [whole, fraction] = n.lexeme.split(/\{,\}|[.,]/);
      parts = [whole.replace(/\B(?=(\d{3})+$)/g, '\\,') + (fraction ? '{,}' + fraction : '')];
      break;
    }
    case 'variable': parts = [focus.variableLabel ?? n.name]; break;
    case 'parentheses': {
      parts = wrap(render(n.expression));
      // Garder les petits binômes entiers, même en cas de repli du produit.
      if (focus.strategy && parts.length === 2 && parts.join('').replaceAll('{}','').length <= 7)
        parts = [parts.join('')];
      if (focus.strategy && parts.length === 4 && parts.every(p => p.replaceAll('{}','').length <= 4))
        parts = [parts[0]+parts[1],parts[2]+parts[3]];
      break;
    }
    case 'unaryPlus':
    case 'unaryMinus':
      parts = additive(n.operand) || signed(n.operand) ? wrap(render(n.operand)) : render(n.operand);
      parts[0] = (n.type === 'unaryMinus' ? '-' : '+') + parts[0];
      break;
    case 'add':
    case 'subtract': {
      const right = leadingSign(n.right) || (n.type === 'subtract' && additive(n.right))
        ? wrap(render(n.right)) : render(n.right);
      const sign = n.type === 'add' ? '+' : '-';
      right[0] = '{}' + (focus.has(n.right) ? mark(sign) : sign) + right[0];
      parts = [...render(n.left), ...right];
      break;
    }
    case 'multiply': {
      if (focus.products?.has(n)) {
        const left = factor(n.left).join('');
        const op = '\\times ';
        const head = focus.mode === 'factor-only' ? mark(left) + op :
          focus.mode ? mark(left + op) : left + op;
        const right = factor(n.right);
        if (focus.brackets) {
          right[0] = '[' + right[0].slice(1);
          right[right.length-1] = right.at(-1).slice(0,-1) + ']';
        }
        parts = [head, ...right];
        break;
      }
      parts = n.implicit && !additive(n.left) ? render(n.left) : factor(n.left);
      const right = factor(n.right);
      const juxtapose = n.implicit && n.right.type !== 'number';
      if (focus.strategy && (n.right.type === 'parentheses' || !juxtapose)) {
        if (!juxtapose) parts[parts.length-1] += '\\times ';
        parts.push(...right);
        break;
      }
      parts[parts.length - 1] += (juxtapose ? '' : '\\times ') + right[0];
      parts.push(...right.slice(1));
      break;
    }
    case 'divide':
      parts = ['\\dfrac{' + render(n.left).join('') + '}{' + render(n.right).join('') + '}'];
      break;
    case 'power':
      parts = ['number','variable','parentheses'].includes(n.base.type) ? render(n.base) : wrap(render(n.base));
      parts[parts.length - 1] += '^{' + render(n.exponent).join('') + '}';
      break;
    default: throw new Error('UNKNOWN_ALGEBRA_NODE');
  }
  return focus.has(n) ? parts.map(mark) : parts;
}

export { fragments as algebraFragments, formulas as identityFormulas };

export function algebraChoice(ast) {
  return '<span class="algebra-choice">' + formatEqualityChain([fragments(ast, new Set())], prefix) + '</span>';
}

export function algebraPresentation(steps, {
  correctionStyle = 'detailed', showIdentityFormula = true, highlightTransformations = true,
  factorHighlightMode = 'factor-and-operator', showDistributivityFormula = false, label = 'A'
} = {}) {
  if (!['factor-and-operator','factor-only'].includes(factorHighlightMode) ||
      typeof showDistributivityFormula !== 'boolean' || !/^[A-Za-z]?$/.test(label) ||
      !['detailed', 'concise'].includes(correctionStyle) ||
      typeof showIdentityFormula !== 'boolean' || typeof highlightTransformations !== 'boolean')
    throw new TypeError('INVALID_PRESENTATION');
  const rows = [];
  const block = (terms, identity = false, result = null) => '<span class="algebra-step-formula"' +
    (steps[0]?.strategy ? ' data-strategy' : '') +
    (identity ? ' data-identity' : result ? ' data-result' : '') + '>' +
    (result ? formatEqualityChain(terms,prefix).replace('\\(','\\('+result) : formatEqualityChain(terms,prefix)) + '</span>';
  const reminders = new Set();
  const remind = terms => {
    const html = block(terms,true);
    if (!reminders.has(html)) rows.push({kind:'formula',html});
    reminders.add(html);
  };
  const plainTex = n => fragments(n,new Set()).join('');
  let previous;
  for (const step of steps) {
    if (step.identity && showIdentityFormula) {
      const [left,right] = formulas[step.identity];
      remind([right,step.identity === 'conjugates' ? ['(a-b)','(a+b)'] : left]);
    }
    if (step.distribution && showDistributivityFormula) {
      const k = !highlightTransformations ? 'k\\times ' : factorHighlightMode === 'factor-only'
        ? mark('k')+'\\times ' : mark('k\\times ');
      remind([[k+'a','{}'+step.distribution+k+'b'],k+'(a'+step.distribution+'b)']);
    }
    for (const pair of step.notes ?? []) rows.push({kind:'note',html:block(pair.map(plainTex),true)});
    if (correctionStyle === 'concise' && !step.essential) continue;
    const plain = plainTex(step.ast);
    if (plain === previous) {
      if (!step.final) continue;
      rows.pop();
    }
    previous = plain;
    if (showIdentityFormula && (step.kind === 'expand' || (step.kind === 'products' && correctionStyle === 'concise'))) {
      for (const formula of new Set(step.changes.map(c => c.formula).filter(Boolean))) {
        rows.push({ kind: 'formula', html: block(formulas[formula], true) });
      }
    }
    const focus = new Set(highlightTransformations ? step.focus : []);
    if (step.strategy) {
      if (step.kind !== 'recognize-identity') focus.clear();
      focus.strategy = true;
      focus.products = new Set(step.products);
      focus.mode = highlightTransformations && !step.final && factorHighlightMode;
      focus.brackets = step.brackets;
    }
    const name = step.strategy && step.kind !== 'initial' && label ? '\\phantom{'+label+'}' : label;
    const parts = fragments(step.ast,focus);
    const html = step.final
      ? block([parts],false,name+'{}=')
      : block(name ? [name, parts] : step.kind==='initial' ? [parts] : [['{}='+parts[0],...parts.slice(1)]]);
    rows.push({kind:step.kind,html});
  }
  // Les rappels précèdent le calcul et ne participent pas à la colonne des égalités.
  rows.sort((a,b) => Number(b.kind === 'formula') - Number(a.kind === 'formula'));
  // La règle invisible doit hériter du même corps que les étapes visibles.
  const ruler = steps[0]?.strategy ? `<style media="screen and (max-width:480px)">
    #feedback [aria-hidden="true"]:has(> .algebra-step-formula[data-strategy]) {
      font-size:clamp(20px,6.25vw,25px);
    }
  </style>` : '';
  return { styles:styles+ruler, correction: rows.map(row => row.html).join(''), correctionMode: 'progressive',
    progressiveCorrection: { kind: 'steps', steps: rows } };
}
