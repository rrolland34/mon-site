import { equalityWrapStyles, formatEqualityChain } from './equalityChainPresentation.js';
import { CORRECTION_RED_CSS } from '../core/correctionColors.js';

const prefix = 'algebra-step';
const styles = '<style>' + equalityWrapStyles(prefix) + `
.algebra-step-formula { display:block; text-align:left; margin:.34em 0; break-inside:avoid; }
.algebra-step-formula mjx-mrow.algebra-step-chain { justify-content:flex-start; }
#feedback .algebra-step-formula { color:white; }
.evaluation-question .algebra-step-formula { color:#111; }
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
    case 'variable': parts = [n.name]; break;
    case 'parentheses': parts = wrap(render(n.expression)); break;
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
      parts = n.implicit && !additive(n.left) ? render(n.left) : factor(n.left);
      const right = factor(n.right);
      const juxtapose = n.implicit && n.right.type !== 'number';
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

export function algebraChoice(ast) {
  return '<span class="algebra-choice">' + formatEqualityChain([fragments(ast, new Set())], prefix) + '</span>';
}

export function algebraPresentation(steps, {
  correctionStyle = 'detailed', showIdentityFormula = true, highlightTransformations = true
} = {}) {
  if (!['detailed', 'concise'].includes(correctionStyle) ||
      typeof showIdentityFormula !== 'boolean' || typeof highlightTransformations !== 'boolean')
    throw new TypeError('INVALID_PRESENTATION');
  const rows = [];
  const block = (terms, identity = false) => '<span class="algebra-step-formula"' +
    (identity ? ' data-identity' : '') + '>' + formatEqualityChain(terms, prefix) + '</span>';
  let previous;
  for (const step of steps) {
    if (correctionStyle === 'concise' && !step.essential) continue;
    const plain = fragments(step.ast, new Set()).join('');
    if (plain === previous) continue;
    previous = plain;
    if (showIdentityFormula && (step.kind === 'expand' || (step.kind === 'products' && correctionStyle === 'concise'))) {
      for (const formula of new Set(step.changes.map(c => c.formula).filter(Boolean))) {
        rows.push({ kind: 'formula', html: block(formulas[formula], true) });
      }
    }
    const focus = new Set(highlightTransformations ? step.focus : []);
    rows.push({ kind: step.kind, html: block(['A', fragments(step.ast, focus)]) });
  }
  // Les rappels précèdent le calcul et ne participent pas à la colonne des égalités.
  rows.sort((a,b) => Number(b.kind === 'formula') - Number(a.kind === 'formula'));
  return { styles, correction: rows.map(row => row.html).join(''), correctionMode: 'progressive',
    progressiveCorrection: { kind: 'steps', steps: rows } };
}
