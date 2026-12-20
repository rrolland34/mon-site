import { createRationalSetAnswerRule, rationalSetKey } from '../../core/rationalSetAnswerRule.js';
import { addRational, compareRational, invertRational, rational } from '../../core/rationalArithmetic.js';
import { linearEquationSteps, negateRational } from '../../core/linearEquationArithmetic.js';
import { clearMath } from '../../core/mathRendering.js';
import { affineFactorSide } from '../../core/zeroProductArithmetic.js';
import { createGeneratedQuestion, math } from './generatedQuestion.js';
import { readValue } from './linearEquationDomains.js';
import { boxedSolutionSet, linearEquationStyles, linearEquationBlock as block,
  renderLinearRow, renderLinearTerms, renderRationalSet } from './linearEquationPresentation.js';

const styles = `<style>
  .zero-product-flow { display:inline-flex; flex-wrap:wrap; justify-content:center; align-items:baseline; gap:.2em 0; max-width:100%; }
  .zero-product-center { display:flex; flex-wrap:wrap; justify-content:center; align-items:baseline; gap:.16em .28em; }
  .zero-product-center + .zero-product-center { margin-block-start:.3em; }
  .zero-product-center > mjx-mspace { display:none; }
  .zero-product-fragment { white-space:nowrap; }
  .zero-product-choice > mjx-container { max-width:100%; }
  #zero-product-input-help { display:block; width:100%; margin-top:.3em; }
  .zero-product-resolution.dnb-linear-equation { max-width:58rem; container-type:inline-size; }
  .zero-product-resolution-2.dnb-linear-equation { max-width:46rem; }
  .zero-product-resolution-wide.dnb-linear-equation { max-width:80rem; }
  .zero-product-line { display:grid; grid-template-columns:minmax(0,1fr); align-items:baseline; gap:.18em .35em; }
  .zero-product-line > mjx-mspace { display:none; }
  .zero-product-or { text-align:center; }
  .zero-product-branch { min-width:0; }
  .zero-product-resolution .zero-product-line > [space] { margin-inline:0; padding-inline:0; }
  .zero-product-resolution .dnb-linear-equation-row { grid-template-columns:minmax(0,1fr) 1em minmax(0,1fr); }
  .zero-product-resolution .dnb-linear-equation-equals { text-align:center; }
  .zero-product-resolution .dnb-linear-equation-row > * { margin-inline:0; padding-inline:0; }
  @container (min-width:27rem) {
    .zero-product-resolution:not(.zero-product-resolution-wide) .zero-product-line-2 {
      grid-template-columns:minmax(0,1fr) 1.2em minmax(0,1fr);
    }
  }
  @container (min-width:39rem) {
    .zero-product-resolution:not(.zero-product-resolution-wide) .zero-product-line-3 {
      grid-template-columns:minmax(0,1fr) 1.2em minmax(0,1fr) 1.2em minmax(0,1fr);
    }
  }
  @container (min-width:43rem) {
    .zero-product-resolution-wide .zero-product-line-2 { grid-template-columns:minmax(0,1fr) 1.2em minmax(0,1fr); }
  }
  @container (min-width:68rem) {
    .zero-product-resolution-wide .zero-product-line-3 {
      grid-template-columns:minmax(0,1fr) 1.2em minmax(0,1fr) 1.2em minmax(0,1fr);
    }
  }
  @media print { .zero-product-resolution { break-inside:avoid; } }
</style>`;
const css = (name, tex) => String.raw`\class{zero-product-${name}}{${tex}}`;
const fragments = pieces => pieces.map(tex => css('fragment', tex)).join('');
const flow = pieces => css('flow', fragments(pieces));
// Un nœud d’espacement nul empêche MathJax de placer la classe flex sur les glyphes d’un texte seul.
const center = pieces => css('center', String.raw`\kern0pt` + fragments(pieces));
const zeroSide = [];
const inputHelp = block(center([String.raw`\text{Séparer les solutions}`, String.raw`\text{par un point-virgule.}`]));

function initializeResponse({ document }, helpContent = inputHelp) {
  const field = document.getElementById('user-answer');
  if (!field || !field.getClientRects().length || field.disabled) return;
  const help = document.createElement('span');
  help.id = 'zero-product-input-help';
  help.innerHTML = helpContent;
  const prompt = document.querySelectorAll('#question .dnb-linear-equation');
  if (!prompt.length) return;
  prompt[prompt.length - 1].after(help);
  const previous = field.getAttribute('aria-describedby');
  field.setAttribute('aria-describedby', [previous, help.id].filter(Boolean).join(' '));
  return () => {
    clearMath(help);
    help.remove();
    if (previous === null) field.removeAttribute('aria-describedby');
    else field.setAttribute('aria-describedby', previous);
  };
}

function resolutionLines(factors, variable, decimals, detailed) {
  const branches = factors.map(factor =>
    linearEquationSteps(affineFactorSide(factor, factor.reversed), zeroSide, { detailed })
      .map(row => {
        // Dans le passage synthétique, 0 + b et 0 - b ont déjà leur ligne réduite.
        const right = row.right.filter(term => term.value?.numerator !== 0n || term.raw);
        return renderLinearRow({ ...row, right }, variable, decimals);
      }).filter((row, i, all) => i === 0 || row !== all[i - 1]));
  const lines = Math.max(...branches.map(rows => rows.length));
  const wide = detailed && factors.some(({ slope }) => slope.denominator !== 1n);
  const layout = `zero-product-resolution-${branches.length}${wide ? ' zero-product-resolution-wide' : ''}`;
  return Array.from({ length: lines }, (_, index) => {
    const cells = branches.map(rows => css('branch', rows[Math.min(index, rows.length - 1)]));
    const line = css(`line zero-product-line-${cells.length}`,
      String.raw`\kern0pt` + cells.join(css('or', String.raw`\text{ou}`)));
    return { html: `<span class="dnb-linear-equation zero-product-resolution ${layout}">${math(line)}</span>` };
  });
}

function renderProduct({ factors, equationType, variable }, decimals) {
  const square = equationType === 'square';
  const displayed = square ? factors.slice(0, 1) : factors;
  const pieces = displayed.map((factor, index) => {
    const body = renderLinearTerms(affineFactorSide(factor, factor.reversed), variable, decimals);
    if (square) return factor.constant.numerator || factor.slope.numerator !== factor.slope.denominator
      ? `(${body})^2` : `${body}^2`;
    if (factor.constant.numerator) return `(${body})`;
    return index ? String.raw`{}\times ${factor.slope.numerator < 0n ? `(${body})` : body}` : body;
  });
  pieces[pieces.length - 1] += '=0';
  return flow(pieces);
}

function renderSet(key) {
  return renderRationalSet(key.split(' ; ').map(value => readValue(value, 'solution')), flow);
}

function distractors({ factors, roots, solutions }) {
  const answer = rationalSetKey(solutions);
  const choices = new Set([answer]);
  const add = values => { if (values.length) choices.add(rationalSetKey(values)); };
  const replace = (solution, other) => add([...solutions.filter(value => value !== solution), other]);
  const zero = solutions.find(value => !value.numerator);
  if (zero) add(solutions.filter(value => value !== zero));
  const nonzero = solutions.find(value => value.numerator);
  if (nonzero) add(solutions.filter(value => value !== nonzero));
  if (!nonzero) {
    // Confondre le coefficient d’un monôme avec sa racine, avec ou sans le zéro.
    const mistaken = factors.find(({ slope }) => slope.numerator !== slope.denominator)?.slope ?? rational(1n);
    add([mistaken]);
    add([zero, mistaken]);
    add([negateRational(mistaken)]);
  }
  for (const solution of solutions) if (solution.numerator) {
    replace(solution, negateRational(solution));
    if (solution.denominator !== 1n) replace(solution, invertRational(solution));
  }
  for (const [i, factor] of factors.entries()) {
    const solution = solutions.find(value => compareRational(value, roots[i]) === 0);
    replace(solution, negateRational(factor.constant));
  }
  // Trois valeurs distinctes au-delà de la plus grande racine garantissent quatre choix.
  for (const delta of [1n, 2n, 3n]) add([...solutions, addRational(solutions.at(-1), rational(delta))]);
  return [...choices].slice(0, 4);
}

export function renderZeroProductQuestion(random, data, { correctionStyle, requireIrreducible, decimals }, sourceData) {
  const { equationType, factors, variable, solutions } = data;
  const answer = rationalSetKey(solutions);
  const square = equationType === 'square';
  const equation = renderProduct(data, decimals);
  const instruction = requireIrreducible
    ? [String.raw`\text{Écrire chaque solution}`, String.raw`\text{sous forme d'un entier}`,
      String.raw`\text{ou d'une fraction irréductible.}`]
    : [];
  const prompt = linearEquationStyles + styles + block(center([String.raw`\text{Résoudre l'équation.}`]) + center([equation]));
  const statement = prompt + (instruction.length ? block(center(instruction)) : '');
  const property = square
    ? [String.raw`\text{Un carré est nul}`, String.raw`\text{si et seulement si}`, String.raw`\text{son facteur est nul.}`]
    : [String.raw`\text{Un produit de facteurs est nul}`, String.raw`\text{si et seulement si}`,
      String.raw`\text{au moins l'un}`, String.raw`\text{de ses facteurs est nul.}`];
  const displayed = square ? factors.slice(0, 1) : factors;
  const steps = [{ html: block(center([equation]) + center(property)) },
    ...resolutionLines(displayed, variable, decimals, correctionStyle === 'detailed')];
  const conclusion = solutions.length < factors.length
    ? block(center([String.raw`\text{Une solution commune}`, String.raw`\text{à plusieurs facteurs}`,
      String.raw`\text{ne s'écrit qu'une fois.}`]))
    : '';
  steps.push({ html: conclusion + block(center([boxedSolutionSet(renderSet(answer))])) });

  return createGeneratedQuestion(random, {
    title: 'Calcul littéral', subtitle: "Résolution d'une équation",
    questionText: { direct: statement, qcm: prompt },
    initializeResponse: context => initializeResponse(context), directInputHelp: inputHelp,
    answer, answerRule: createRationalSetAnswerRule({ variable, requireIrreducible }),
    choices: distractors(data), formatChoice: key => `<span class="zero-product-choice">${math(renderSet(key))}</span>`,
    correction: steps.map(({ html }) => html).join(''), correctionMode: 'progressive',
    progressiveCorrection: { kind: 'steps', steps }, sourceData
  });
}

export { styles, css, flow, center, initializeResponse };
