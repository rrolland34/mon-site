import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  parseAlgebraExpression as parse, astToPolynomial, astToExactPolynomial,
  serializeExactPolynomial, areAlgebraExpressionsSymbolicallyEquivalent as equivalent,
  validateAlgebra, isPerfectSquareTrinomial, isDifferenceOfSquares
} from '../core/validators/algebraValidator.js';
import qcm from '../exercices/tests/test_qcm_latex.js';
import { checkAnswerSmart } from '../core/correcteur.js';

const exact = input => astToExactPolynomial(parse(input));
const serialized = input => serializeExactPolynomial(exact(input));

test('143 verdicts historiques de 0bd9e99, codes compris', () => {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/algebra-2e1.json', import.meta.url), 'utf8'));
  assert.equal(cases.length, 143);
  for (const { source, reference, evolution, userInput, validAnswers, form } of cases) {
    // Pour une évolution pédagogique validée, garder le témoin et préciser le nouveau verdict.
    if (evolution) {
      assert.ok(evolution.lot && evolution.reason);
      assert.notDeepEqual(evolution.expected, reference);
    }
    const label = JSON.stringify({ source, userInput, validAnswers, form });
    const args = { userInput, validAnswers, form };
    const expected = evolution ? evolution.expected : reference;
    assert.deepEqual(validateAlgebra(args), expected, label);
    const result = checkAnswerSmart({ userInput, validAnswers, answerRule: { type: 'algebra', form } });
    assert.equal(result.correct, expected.valid, label);
    if (!expected.valid) assert.equal(result.errorCode, expected.errorCode, label);
  }
});

test('Précision des six formes et des facteurs répétés', () => {
  const check = (userInput, form, validAnswers = userInput) =>
    validateAlgebra({ userInput, validAnswers, form, tolerance: 1 }).errorCode;
  for (const form of ['equivalent','developed','reduced','developedAndReduced','factorized','fullyFactorized']) {
    assert.equal(check('2(x+1.00000000000000001)', form, '2x+2'), 'WRONG_ALGEBRA_VALUE', form);
    assert.equal(check('(x+1)^1.99999999999999999', form), 'INVALID_ALGEBRA_EXPRESSION', form);
  }
  assert.equal(check('2(x+1)+3(x+1.00000000000000001)', 'reduced'), null);
  assert.equal(check('2(x+1)+3(x+1,00)', 'reduced'), 'NOT_REDUCED');
  for (const form of ['reduced','developedAndReduced']) {
    assert.equal(check('0,0000000000001x+x', form), 'NOT_REDUCED');
  }
  for (const [factor, reducible] of [
    ['9007199254740993x+2',false], ['9007199254740992x+2',true],
    ['10000000000000001x²-1',false], ['10000000000000000x²-1',true],
    ['x²+2.00000000000000001x+1',false], ['x²+2x+1',true]
  ]) {
    const input = '3('+factor+')';
    assert.equal(check(input, 'factorized'), null);
    assert.equal(check(input, 'fullyFactorized'), reducible ? 'NOT_FULLY_FACTORIZED' : null, factor);
  }
});

test('Égalité exacte, même si une tolérance est transmise', () => {
  for (const [left, right, expected] of [
    ['0,1x+0,2x','0,3x',true], ['x/3+2x/3','x',true],
    ['(1/2)x+(1/3)x','(5/6)x',true], ['(x/2+1)²','x²/4+x+1',true],
    ['(x+y)³','x³+3x²y+3xy²+y³',true], ['(x+y)(x-y)','x²-y²',true],
    ['xy','yx',true], ['x/3-x/3','0',true],
    ['0,0000000000001x+x-x','0,0000000000001x',true],
    ['-(zyx/3)/(-2/7)','7xyz/6',true], ['x^(1-1)','1',true],
    ['x^(0,1+0,2+0,7)','x',true], ['.5x+2.x','2{,}50x',true],
    ['1/3','0,333333333',false], ['x+1','x+1,0000000001',false],
    ['0,1','0,10000000000000001',false], ['0,0000000000001x','0',false],
    ['y','x+2',false], ['9007199254740992','9007199254740993',false]
  ]) {
    assert.equal(equivalent(parse(left), parse(right), { tolerance: 100 }), expected, left);
    assert.deepEqual(validateAlgebra({ userInput: left, validAnswers: right, tolerance: 100 }),
      { valid: expected, errorCode: expected ? null : 'WRONG_ALGEBRA_VALUE' }, left);
    assert.equal(checkAnswerSmart({ userInput: left, validAnswers: [right],
      answerRule: { type: 'algebra' } }).correct, expected, left);
  }
});

test('Normalisation, projection historique et sérialisation JSON déterministe', () => {
  assert.deepEqual(exact('0'), new Map());
  assert.deepEqual(exact('x/7-x/7'), new Map());
  assert.deepEqual(astToPolynomial(parse('0')), new Map([['', 0]]));
  assert.deepEqual(exact('(6/35)*(-14/9)x'), new Map([['x^1', { numerator: -4n, denominator: 15n }]]));
  const expected = [['','-3','2'], ['x^1*y^1','5','6'], ['z^1','9007199254740993','1']];
  assert.deepEqual(JSON.parse(JSON.stringify(serialized('9007199254740993z+5yx/6-1,5'))), expected);
  assert.deepEqual(serialized('-3/2+5xy/6+9007199254740993z'), expected);
  assert.deepEqual(serialized('0,10000000000000001'), [['','10000000000000001','100000000000000000']]);
});

test('Aucun repli sur value après perte du lexème ou arrondi', () => {
  for (const ast of [{ ...parse('1.00000000000000001') }, JSON.parse(JSON.stringify(parse('2x'))),
    { type: 'number', value: 2 }, { type: 'number', value: 2, lexeme: '3' },
    parse(0.1), parse(9007199254740992)]) {
    assert.throws(() => astToExactPolynomial(ast), /LEXEME|INVALID_NUMBER|INEXACT_NUMBER_INPUT/);
    assert.equal(equivalent(ast, ast), false);
  }
  assert.deepEqual(astToExactPolynomial({ type: 'number', value: 0.1, lexeme: '0,1' }), exact('1/10'));
  assert.deepEqual(exact(42), exact('42'));
});

test('Anciennes bornes Number, seuils BigInt et domaine polynomial', () => {
  for (const [userInput, validAnswers] of [
    ['9007199254740992','2^53'], ['0*(10^16)','0'],
    ['9007199254740991+1','9007199254740992'], ['1/0.00000000000000001','10^17']
  ]) assert.ok(validateAlgebra({ userInput, validAnswers }).valid, userInput);
  const max = (1n << 1023n) - 1n;
  assert.equal(exact(String(max)).get('').numerator, max);
  assert.equal(exact('1/'+max).get('').denominator, max);
  assert.deepEqual(exact('('+max+'/3)*(3/'+max+')'), exact('1'));
  for (const userInput of [max+'+1','1/('+max+'+1)','x²/x','x^1.00000000000000001',
    'x^(1/2)','1/(0,1+0,2-0,3)','(x-x)^(1-1)','x/(1+0,0000000000001x)']) {
    assert.equal(validateAlgebra({ userInput, validAnswers: userInput }).errorCode,
      'INVALID_ALGEBRA_EXPRESSION', userInput);
  }
  assert.ok(isDifferenceOfSquares(parse('10000000000000000x²-1')));
  assert.ok(!isDifferenceOfSquares(parse('10000000000000001x²-1')));
  assert.ok(!isPerfectSquareTrinomial(parse('x²+2.00000000000000001x+1')));
});

test('Cinq références algébriques du QCM historique', () => {
  const items = qcm.questions.filter(q => q.answerRule?.type === 'algebra');
  assert.equal(items.length, 5);
  for (const { answers, answerRule } of items) {
    assert.ok(checkAnswerSmart({ userInput: answers[0], validAnswers: answers, answerRule }).correct);
  }
});

test('Lois de Q[x,y] et coefficients indépendants sur 48 graines', () => {
  for (let seed = 1; seed <= 48; seed++) {
    let state = seed;
    function draw(n) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return Math.floor(state * n / 2 ** 32);
    }
    // Oracle entier indépendant pour deux formes linéaires de dénominateurs 5 et 7.
    const [a,b,c,d,e,f] = Array.from({ length: 6 }, () => (draw(2) ? 1 : -1) * (1 + draw(9)));
    const p = '('+a+'x+'+b+'y)/5', q = '('+c+'x+'+d+'y)/7', r = '('+e+'xy+'+f+')/3';
    const product = exact(p+'*'+q);
    assert.ok(product.size > 0, String(seed));
    const terms = [['x^2',a*c], ['x^1*y^1',a*d+b*c], ['y^2',b*d]].filter(([,n]) => n);
    assert.equal(product.size, terms.length);
    for (const [key,n] of terms) {
      const factor = (n % 5 === 0 ? 5 : 1) * (n % 7 === 0 ? 7 : 1);
      assert.deepEqual(product.get(key), { numerator: BigInt(n/factor), denominator: BigInt(35/factor) });
    }
    const equal = (left,right) => assert.deepEqual(serialized(left), serialized(right), String(seed));
    for (const op of ['+','*']) {
      equal(p+op+q, q+op+p);
      equal('('+p+op+q+')'+op+r, p+op+'('+q+op+r+')');
    }
    equal(p+'*('+q+'+'+r+')', p+'*'+q+'+'+p+'*'+r);
    equal(p+'+0',p);
    equal(p+'*1',p);
    assert.deepEqual(serialized(p+'+-('+p+')'), []);
  }
});
