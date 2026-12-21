import { normalizeAnswer } from '../../core/answerParser.js';
import { createExactRationalAnswerRule } from '../../core/exactRationalAnswerRule.js';
import { addRational, invertRational, isExactFraction, rational, reduceRational, toExactDecimal } from '../../core/rationalArithmetic.js';
import { divideRational, expandLinearSide, linearEquationSteps, linearValueKey, negateRational,
  solveLinearEquation } from '../../core/linearEquationArithmetic.js';
import { createGeneratedQuestion, fraction, math, number } from './generatedQuestion.js';

const prefix = 'dnb-linear-equation';
const styles = `<style>
  .${prefix} { display:block; width:100%; max-width:32em; margin-inline:auto; }
  .${prefix} + .${prefix} { margin-block-start:.26em; }
  .${prefix} > mjx-container, .${prefix} > mjx-container > mjx-math { display:block; width:100%; max-width:100%; }
  mjx-mrow.${prefix}-row {
    display:grid; grid-template-columns:minmax(0,1fr) max-content minmax(0,1fr);
    align-items:baseline; gap:.3em; width:100%;
  }
  .${prefix}-left, .${prefix}-right, .${prefix}-group, .${prefix}-prompt, .${prefix}-instruction {
    display:inline-flex; flex-wrap:wrap; align-items:baseline; max-width:100%; row-gap:.15em;
  }
  .${prefix}-left { justify-content:flex-end; }
  .${prefix}-right { justify-content:flex-start; }
  .${prefix}-prompt { justify-content:center; column-gap:.3em; width:100%; }
  .${prefix}-prompt .${prefix}-row { flex-basis:100%; }
  .${prefix}-instruction { flex-basis:100%; justify-content:center; column-gap:.3em; }
  @media screen {
    .${prefix} mjx-assistive-mml { width:1px !important; height:1px !important; overflow:hidden !important; }
  }
  @media print {
    .${prefix} { break-inside:avoid; }
  }
</style>`;

const wrapped = (name, tex) => String.raw`\class{${prefix}-${name}}{${tex}}`;
const block = tex => `<span class="${prefix}">${math(tex)}</span>`;
const absolute = value => value.numerator < 0n ? negateRational(value) : value;

function renderNumber(value, decimals = 0) {
  const magnitude = absolute(value);
  const decimal = toExactDecimal(magnitude, decimals);
  const tex = decimal === null ? fraction(number(magnitude.numerator), number(magnitude.denominator)) : number(decimal);
  return (value.numerator < 0n ? '-' : '') + tex;
}

export const boxedSolutionSet = tex => '\\boxed{S=' + tex + '}';

export function renderRationalSet(values, wrap = pieces => pieces.join('')) {
  return wrap(values.map((value, index) => (index === 0 ? '\\{' : '') + renderNumber(value) +
    (index === values.length - 1 ? '\\}' : String.raw`;\;`)));
}

function renderTerms(terms, variable, decimals, final = false) {
  if (!terms.length) return '0';
  return terms.map((item, index) => {
    const value = item.factor ?? item.value;
    const negative = value.numerator < 0n;
    const sign = index ? (negative ? '{}-' : '{}+') : (negative ? '-' : '');
    const magnitude = absolute(value);
    const multiplier = magnitude.numerator === magnitude.denominator ? '' : renderNumber(magnitude, decimals);
    let tex;
    if (item.terms) {
      return wrapped('group', `${wrapped('term', sign + multiplier + '(')}${renderTerms(item.terms, variable, decimals)}${wrapped('term', ')')}`);
    }
    if (item.product) {
      const [factor, coefficient] = item.product.map(absolute);
      const operand = item.degree && coefficient.numerator === coefficient.denominator ? '' : renderNumber(coefficient, decimals);
      tex = String.raw`${renderNumber(factor, decimals)}\times ${operand}${item.degree ? variable : ''}`;
    } else if (item.degree) tex = multiplier + variable;
    else if (item.raw) tex = fraction(number(absolute(item.raw).numerator), number(item.raw.denominator));
    else tex = renderNumber(magnitude, final ? 0 : decimals);
    return wrapped('term', sign + tex);
  }).join('');
}

function renderRow({ left, right, divisor, final }, variable, decimals) {
  const side = terms => {
    const tex = renderTerms(terms, variable, decimals, final);
    if (!divisor) return tex;
    if (divisor.denominator === 1n) return fraction(tex, renderNumber(divisor, decimals));
    const inverse = invertRational(divisor);
    const operand = renderNumber(inverse, decimals);
    return tex + wrapped('term', String.raw`{}\times ${inverse.numerator < 0n ? `(${operand})` : operand}`);
  };
  return wrapped('row', `${wrapped('left', side(left))}${wrapped('equals', '=')}${wrapped('right', side(right))}`);
}

function answerRule(variable, requireIrreducible) {
  const integer = /^-?\d+$/;
  const exact = createExactRationalAnswerRule(input => (requireIrreducible ? integer : /^-?\d+(?:\.\d+)?$/).test(input) ||
    isExactFraction(input, { irreducible: requireIrreducible }));
  return { type: 'custom', validate({ userInput, validAnswers }) {
    if (String(userInput).includes('^')) return { valid: false };
    const sides = normalizeAnswer(userInput).split('=');
    const value = sides.length === 1 ? sides[0] : sides.length === 2 && sides.includes(variable)
      ? sides[Number(sides[0] === variable)] : '';
    return exact.validate({ userInput: value.replace(/^\+/, ''), validAnswers });
  } };
}

function distractors({ left, right, solution }) {
  const { members: [l, r], coefficient, constant } = solveLinearEquation(left, right);
  const choices = new Set([linearValueKey(solution)]);
  const add = value => choices.add(linearValueKey(reduceRational(value)));
  const quotient = (numerator, denominator) => {
    if (denominator.numerator !== 0n) add(divideRational(numerator, denominator));
  };
  if (l.constant.numerator !== 0n) quotient(addRational(r.constant, l.constant), coefficient);
  if (r.slope.numerator !== 0n) quotient(constant, addRational(l.slope, r.slope));
  if (left.some(term => term.terms)) {
    const incomplete = left.flatMap(term => term.terms
      ? [...expandLinearSide([term]).filter(item => item.degree === 1), ...term.terms.filter(item => item.degree === 0)] : [term]);
    const mistake = solveLinearEquation(incomplete, right).solution;
    if (mistake) add(mistake);
  }
  quotient(coefficient, constant);
  add(constant);
  add(negateRational(solution));
  add(divideRational(r.constant, coefficient));
  for (const delta of [1n, -1n, 2n]) add(addRational(solution, rational(delta)));
  return [...choices].slice(0, 4);
}

// Valeurs de QCM déjà sérialisées comme entiers ou fractions irréductibles.
function renderChoice(value) {
  const [numerator, denominator = '1'] = value.split('/');
  return renderNumber(rational(BigInt(numerator), BigInt(denominator)));
}

export function renderLinearQuestion(random, data, options, sourceData) {
  const { left, right, variable, swapped, solution } = data;
  const { correctionStyle, requireIrreducible, allowDecimalCoefficients, decimalPlaces } = options;
  const decimals = allowDecimalCoefficients ? decimalPlaces : 0;
  const initial = renderRow({ left: swapped ? right : left, right: swapped ? left : right }, variable, decimals);
  const instruction = requireIrreducible ? wrapped('instruction',
    wrapped('term', String.raw`\text{Donner un entier ou}`) + wrapped('term', String.raw`\text{une fraction irréductible.}`)) : '';
  const rows = linearEquationSteps(left, right, { detailed: correctionStyle === 'detailed', swapped })
    .map(row => {
      // Un membre vide et un terme constant nul affichent le même zéro.
      const canonicalZero = side => side.length === 1 && side[0].value?.numerator === 0n && !side[0].raw ? [] : side;
      return renderRow({ ...row, left: canonicalZero(row.left), right: canonicalZero(row.right) }, variable, decimals);
    }).filter((row, index, list) => index === 0 || row !== list[index - 1]);
  const steps = [...rows, wrapped('prompt', boxedSolutionSet(renderRationalSet([solution])))].map(row => ({ html: block(row) }));
  return createGeneratedQuestion(random, {
    title: 'Calcul littéral', subtitle: "Résolution d'une équation",
    questionText: styles + block(wrapped('prompt', String.raw`\text{Résoudre l'équation.}${initial}${instruction}`)),
    answer: linearValueKey(solution), answerRule: answerRule(variable, requireIrreducible),
    choices: distractors(data), formatChoice: value => math(`${variable}=${renderChoice(value)}`),
    correction: steps.map(({ html }) => html).join(''), correctionMode: 'progressive',
    progressiveCorrection: { kind: 'steps', steps }, sourceData
  });
}

export { wrapped as linearWrapper, styles as linearEquationStyles, block as linearEquationBlock, renderNumber as renderLinearNumber,
  renderTerms as renderLinearTerms, renderRow as renderLinearRow };
