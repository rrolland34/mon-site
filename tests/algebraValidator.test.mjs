import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAlgebraExpression as parse, astToPolynomial, evaluateAlgebraAst,
  areAlgebraExpressionsEquivalent as sample,
  areAlgebraExpressionsSymbolicallyEquivalent as symbolic,
  isPerfectSquareTrinomial, isDifferenceOfSquares, validateAlgebra
} from '../core/validators/algebraValidator.js';
import { checkAnswerSmart } from '../core/correcteur.js';

const polynomial = input => astToPolynomial(parse(input));
const verdict = (userInput, reference, form) =>
  validateAlgebra({ userInput, validAnswers: [reference], form });

test('AST historique, lexème non énumérable et séparateurs décimaux', () => {
  const tree = parse('−02,50X');
  assert.deepEqual(tree, {
    type: 'multiply', implicit: true,
    left: { type: 'unaryMinus', operand: { type: 'number', value: 2.5 } },
    right: { type: 'variable', name: 'x' }
  });
  assert.equal(tree.left.operand.lexeme, '02,50');
  assert.deepEqual(JSON.parse(JSON.stringify(tree)), tree);
  for (const raw of ['12', '2.', '.5', ',5', '00{,}50', '0.10000000000000001']) {
    assert.equal(parse(raw).lexeme, raw);
  }
  for (const op of ['*', '×', '\\times ']) assert.equal(parse('3' + op + 'x').implicit, false);
  assert.equal(parse('2(x+1)').right.type, 'parentheses');
  assert.equal(parse('1\\,000{,}50').lexeme, '1000{,}50');
  assert.equal(parse('−+x').operand.type, 'unaryPlus');
});

test('Priorités, puissances à droite et produits implicites historiques', () => {
  for (const [input, expected] of [
    ['-2^2', -4], ['(-2)²', 4], ['2^3^2', 512], ['--3+2*4', 11],
    ['2(x-(3-(x+1)))', 12], ['1/2x', 2], ['1/(2x)', 0.125], ['x1', 4],
    ['\\(\\dfrac{3}{2}x\\)', 6], ['2,5x−x/2', 8]
  ]) assert.equal(evaluateAlgebraAst(parse(input), { x: 4 }), expected, input);
});

test('Polynômes multivariés, monômes commutatifs et fractions constantes', () => {
  assert.deepEqual(polynomial('3x²-2yx-3xy+2y-7'),
    new Map([['x^2', 3], ['x^1*y^1', -5], ['y^1', 2], ['', -7]]));
  for (const [left, right] of [
    ['(x+y)³', 'x³+3x²y+3xy²+y³'], ['(x/2+1)^2', 'x²/4+x+1'],
    ['−0,5x', '-x/2'], ['x/(x-x+2)', 'x/2'], ['x^0', '1'], ['0²', '0']
  ]) assert.ok(symbolic(parse(left), parse(right)), left);
  assert.equal(symbolic(parse('xy'), parse('x+y')), false);
});

const forms = ['equivalent', 'developed', 'reduced', 'developedAndReduced', 'factorized', 'fullyFactorized'];
const expanded = '111100', product = '101011', partial = '101010';
for (const [reference, input, pattern] of [
  ['3x+6', '3(x+2)', product], ['3(x+2)', '3x+6', expanded],
  ['3x+6', '2x+x+6', '110000'], ['3x+6', '6+3x', expanded],
  ['x²+3x+2', '2+3x+x²', expanded], ['x²−4', '(x+2)(x−2)', product],
  ['x²+6x+9', '(x+3)²', product], ['x²−6x+9', '(x−3)²', product],
  ['4x²−12x', '4x(x−3)', product], ['9x²−25', '(3x−5)(3x+5)', product],
  ['4x²+12x+9', '(2x+3)²', product], ['4x²−12x', '-4x(3-x)', product],
  ['4x²−12x', '2x(2x-6)', partial], ['4x²−12x', '4(x²-3x)', partial],
  ['9x²−25', '(3x+5)(3x-5)', product], ['4x²+12x+9', '(-2x-3)²', product],
  ['x²+2xy+y²', '(y+x)²', product], ['x²-4', '(x+2)²', '000000']
]) test('Six formes pour ' + input + ' face à ' + reference, () => {
  forms.forEach((form, i) => {
    const expected = pattern[i] === '1';
    assert.equal(verdict(input, reference, form).valid, expected, form);
    assert.equal(checkAnswerSmart({ userInput: input, validAnswers: [reference],
      answerRule: { type: 'algebra', form } }).correct, expected, form);
  });
});

test('Détecteurs des trois identités et faux amis', () => {
  for (const input of ['x²+6x+9','x²−6x+9','4x²+12x+9','y²-2xy+x²']) {
    assert.ok(isPerfectSquareTrinomial(parse(input)), input);
  }
  assert.ok(isDifferenceOfSquares(parse('9x²−25')));
  assert.ok(!isDifferenceOfSquares(parse('9x²+25')));
  assert.ok(!isPerfectSquareTrinomial(parse('4x²+6x+9')));
});

// Anomalies de forme recensées dans le rapport, sans figer leurs verdicts.
test('2E.3 — la réduction pédagogique reste optionnelle', () => {
  for (const userInput of ['1x', 'x*x', 'x+0']) {
    const args = { userInput, validAnswers: userInput, form: 'reduced' };
    assert.equal(validateAlgebra(args).valid, true, userInput);
    assert.equal(validateAlgebra({ ...args, requireReduced: true }).errorCode, 'NOT_REDUCED');
  }
  const fraction = { userInput: '(1/2)x', validAnswers: 'x/2' };
  assert.equal(validateAlgebra({ ...fraction, form: 'reduced' }).valid, false);
  assert.equal(validateAlgebra({ ...fraction, requireReduced: true }).valid, true);
});
test('2F.2 — factorisations artificielles et carrés rationnels, sur demande uniquement', () => {
  for (const [userInput, validAnswers, option, code] of [
    ['2*(1/2)*(x+2)', 'x+2', 'requireNonTrivialFactorization', 'TRIVIAL_FACTORIZATION'],
    ['2(x²/4-1/9)', 'x²/2-2/9', 'requireFullyFactorized', 'FACTORIZATION_CAN_CONTINUE']
  ]) {
    assert.equal(validateAlgebra({ userInput, validAnswers, form: 'fullyFactorized' }).valid, true);
    assert.equal(validateAlgebra({ userInput, validAnswers, [option]: true }).errorCode, code);
  }
});

test('Rejet des littéraux invalides et non finis avant toute conversion polynomiale', () => {
  for (const input of ['.', ',', '{,}', 'x+.', '..2', '2.3.4', '2,3.4', '1{,},2',
    '9'.repeat(310), '0.' + '0'.repeat(350) + '1', Infinity, NaN]) {
    assert.throws(() => parse(input), /INVALID_NUMBER/);
    assert.equal(verdict(input, '0').errorCode, 'INVALID_ALGEBRA_EXPRESSION');
  }
  assert.ok(!verdict('x+.', 'x').valid);
});

test('Domaine polynomial et refus contrôlé des opérations indéfinies', () => {
  for (const input of ['1/0', '0/0', '0*(1/0)', 'x/(2-2)', '1/(x-x)', '0^0', '(x-x)^0', '(-0)^0']) {
    assert.throws(() => polynomial(input), /DIVISION_BY_ZERO|ZERO_TO_ZERO/, input);
    assert.equal(verdict(input, '1').errorCode, 'INVALID_ALGEBRA_EXPRESSION');
    assert.equal(symbolic(parse(input), parse(input)), false);
  }
  for (const input of ['x²/x', 'x^(-1)', 'x^0.5', 'x^y', '√2', '(x', 'x+']) {
    assert.equal(verdict(input, input).valid, false, input);
  }
  assert.ok(validateAlgebra({userInput: 'x', validAnswers: ['0/0', 'x']}).valid);
});

test('Échantillonnage historique sans point valide et indépendance du chemin symbolique', () => {
  assert.equal(sample(parse('1/0'), parse('7')), false);
  assert.equal(sample(parse('x+x'), parse('2x')), true);
  assert.equal(sample(parse('x'), parse('x+1')), false);
  assert.equal(verdict('y', 'x+2').valid, false);
});

test('Codes du correcteur et refus sans exception des limites de calcul', () => {
  for (const [userInput, form, errorCode] of [
    ['3x+7', 'equivalent', 'WRONG_ALGEBRA_VALUE'],
    ['3(x+2)', 'developedAndReduced', 'NOT_DEVELOPED'],
    ['2x+x+6', 'developedAndReduced', 'NOT_REDUCED'],
    ['3x+6', 'factorized', 'NOT_FACTORIZED'],
    ['x^129', 'equivalent', 'INVALID_ALGEBRA_EXPRESSION'],
    ['x/0', 'equivalent', 'INVALID_ALGEBRA_EXPRESSION']
  ]) {
    const result = checkAnswerSmart({ userInput, validAnswers: ['3x+6'], answerRule: {type: 'algebra', form} });
    assert.equal(result.correct, false);
    assert.equal(result.errorCode, errorCode);
  }
});

test('Plafonds de saisie et de profondeur, chaînes itératives comprises', () => {
  assert.ok(parse(' '.repeat(4095) + 'x'));
  assert.ok(parse('-'.repeat(128) + 'x'));
  for (const [input, reason] of [
    [' '.repeat(4096) + 'x', /EXPRESSION_TOO_LONG/], ['x'.repeat(2049), /TOO_MANY_TOKENS/],
    ['('.repeat(129) + 'x' + ')'.repeat(129), /EXPRESSION_TOO_DEEP/],
    ['-'.repeat(129) + 'x', /EXPRESSION_TOO_DEEP/], ['x+'.repeat(129) + 'x', /EXPRESSION_TOO_DEEP/],
    ['x^'.repeat(129) + 'x', /EXPRESSION_TOO_DEEP/]
  ]) {
    assert.throws(() => parse(input), reason);
    assert.equal(verdict(input, 'x').errorCode, 'INVALID_ALGEBRA_EXPRESSION');
  }
});

test('Plafonds de calcul, y compris les résultats intermédiaires ensuite annulés', () => {
  assert.equal(polynomial('x^128').get('x^128'), 1);
  assert.equal(polynomial('(a+b+c+d)^8').size, 165);
  for (const [input, reason] of [
    ['x^129', /EXPONENT_LIMIT/], ['(x^16)^9', /EXPONENT_LIMIT/],
    ['(a+b+c+d+e)^9', /MONOMIAL_LIMIT/], ['(x+y+z)^30-(x+y+z)^30', /POLYNOMIAL_WORK_LIMIT/],
    ['(2^128)^8', /COEFFICIENT_LIMIT/], ['0*((2^128)^8)', /COEFFICIENT_LIMIT/],
    ['(1/2^128)^8', /COEFFICIENT_LIMIT/], ['(2^128)^7*2^127', /COEFFICIENT_LIMIT/],
    ['(x/10000000000+y/10000000000+z/10000000000)^30', /RATIONAL_WORK_LIMIT/]
  ]) {
    assert.throws(() => polynomial(input), reason, input);
    assert.equal(verdict(input, '0').errorCode, 'INVALID_ALGEBRA_EXPRESSION');
  }
});
