import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAlgebra, parseAlgebraExpression as parse } from '../core/validators/algebraValidator.js';
import { inspectFactorization } from '../core/validators/algebraFactorForm.js';
import { factorRules, factorAlgebra } from '../core/algebraFactorization.js';
import { checkAnswerSmart } from '../core/correcteur.js';

const basic = { requireFactorized: true };
const useful = { requireNonTrivialFactorization: true };
const numeric = { requireMaximalNumericFactor: true };
const literal = { requireMaximalLiteralFactor: true };
const linear = { requireLinearFactors: true };
const full = { requireFullyFactorized: true };
const ref = '12x²-18x';
function check(validAnswers, userInput, options, code = null) {
  const args = { validAnswers: [validAnswers], userInput };
  const result = validateAlgebra({ ...args, form: 'equivalent', ...options });
  assert.equal(result.errorCode, code, userInput + ' ' + JSON.stringify(options));
  assert.equal(result.valid, !code);
  const smart = checkAnswerSmart({ ...args, answerRule: { type: 'algebra', ...options } });
  assert.equal(smart.errorCode, code);
  assert.equal(smart.correct, !code);
  if (code && !['INVALID_ALGEBRA_EXPRESSION', 'WRONG_ALGEBRA_VALUE'].includes(code)) {
    assert.match(smart.feedback, /est correcte/);
    assert.equal(smart.showCorrectAnswer, false);
  }
  if (['INVALID_FACTORIZATION_REQUIREMENTS', 'FACTORIZATION_UNDETERMINED'].includes(code)) {
    assert.ok(result.indeterminate && smart.indeterminate);
  }
}

test('produit entier, signes, unités compensées, fractions et priorités', () => {
  for (const input of ['1(12x²-18x)', '−(18x−12x²)', '2 × (1/2) × (12x²−18x)', '-2(18x-12x²)/2']) {
    check(ref, input, basic);
    check(ref, input, useful, 'TRIVIAL_FACTORIZATION');
  }
  for (const input of ['6(2x²-3x)', '4(3x²-4,5x)', 'x(12x-18)', '2x(6x-9)', '6x(2x-3)', '-6x(3-2x)']) {
    check(ref, input, basic);
    check(ref, input, useful);
    check(ref, input, linear, /^[46]\(/.test(input) ? 'NON_LINEAR_FACTOR' : null);
  }
  check('6x+12', '(1/2)(12x+24)', useful);
  check('6x+12', '(12x+24)/2', basic, 'NOT_FACTORIZED');
  check('6x+12', '3(4x+8)/2', basic);
  check('3x²+6x+5', '3x(x+2)+5', basic, 'NOT_FACTORIZED');
  check(ref, 'x²/x', basic, 'INVALID_ALGEBRA_EXPRESSION');
  check(ref, 'x+1', full, 'WRONG_ALGEBRA_VALUE');
  for (const input of ['0(x+1)', '(x-x)(x+1)', '2*3', 'x', '(x+2)^1']) {
    check(input, input, basic, 'NOT_FACTORIZED');
  }
  check('x²','x*x', { ...useful, requireDeveloped: true });
  check('x²','x²', useful);
  check(ref,'6x(2x-3)', { ...basic, requireDeveloped: true }, 'NOT_DEVELOPED');
});

test('contenu exact et signe indépendant', () => {
  for (const input of ['6x(2x-3)', '-6x(3-2x)', '2 × 3x(2x-3)']) check(ref,input,numeric);
  for (const input of ['2x(6x-9)', 'x(12x-18)']) check(ref,input,numeric,'NOT_MAXIMAL_NUMERIC_FACTOR');
  check(ref,'-6x(3-2x)', { ...numeric, requirePositiveNumericFactor: true }, 'NEGATIVE_NUMERIC_FACTOR');
  check(ref,'2*3x(2x-3)', { ...numeric, requireReduced: true }, 'NOT_REDUCED');
  check('(2/3)x²+(4/9)x','(2/9)x(3x+2)',numeric);
  check('(2/3)x²+(4/9)x','(4/18)x(3x+2)',{ ...numeric, ...full });
  check('(2/3)x²+(4/9)x','(4/18)x(3x+2)',{ ...full, requireIrreducibleCoefficients: true },
    'NOT_IRREDUCIBLE_COEFFICIENTS');
  const p = '18x³y²−12x²y⁴+30x⁴y';
  check(p,'6x²y(3xy−2y³+5x²)',{ ...numeric, ...literal });
  check(p,'x²y(18xy−12y³+30x²)',literal);
  check(p,'x²y(18xy−12y³+30x²)',numeric,'NOT_MAXIMAL_NUMERIC_FACTOR');
  check(p,'6xy(3x²y−2xy³+5x³)',numeric);
  check(p,'6xy(3x²y−2xy³+5x³)',literal,'NOT_MAXIMAL_LITERAL_FACTOR');
});

test('sous-produits visibles, équivalents, permutés ou proportionnels', () => {
  const by = requiredCommonFactor => ({ requiredCommonFactor });
  for (const input of ['3x(2x+3)', '(2x+3)3x', '3 × x(2x+3)', 'x × 3(2x+3)']) check('6x²+9x',input,by('3x'));
  check('6x²+6x','(2*3)x(x+1)',by('3x'));
  for (const input of ['−3x(−2x−3)', '-x(-2x-3)3', '6x(x+1,5)', 'x(6x+9)', '-(3x)(-2x-3)']) {
    check('6x²+9x',input,by('3x'),'MISSING_COMMON_FACTOR');
  }
  check('6x²+9x','6x²+9x',by('3x'),'NOT_FACTORIZED');
  const p = '(2x+3)(4x-5)-(6x+7)(2x+3)';
  for (const input of ['(2x+3)(−2x−12)', '-2(x+6)(3+x+x)']) check(p,input,by('2x+3'));
  check(p,'2(-3-2x)(x+6)',by('2x+3'),'MISSING_COMMON_FACTOR');
  check(p,'-(4x+6)(x+6)',by('2x+3'),'MISSING_COMMON_FACTOR');
  check('2x³-2x','(x+1)2x(x-1)',by('x²-1'));
  check('2x³-2x','2(x³-x)',by('x²-1'),'MISSING_COMMON_FACTOR');
  check('3x³+12x²+12x','3x(x+2)²',by('x²+4x+4'));
});

test('degré total, classes, puissances, bornes indépendantes et réduction', () => {
  const shape = inspectFactorization('3x(x+2)²');
  assert.equal(shape.count, 3);
  assert.deepEqual(shape.classes.map(c => c.multiplicity), [1,2]);
  assert.equal(inspectFactorization('(x+2)(4+2x)').classes.length, 1);
  assert.equal(inspectFactorization('2(xy+1)').factors[0].degree, 2);
  check('3x³+12x²+12x','3x(x+2)²',{ minNonConstantFactors:3, maxNonConstantFactors:3 });
  check('3x³+12x²+12x','3x(x+2)²',{ maxNonConstantFactors:2 },'WRONG_FACTOR_COUNT');
  check(ref,'6(2x²-3x)',{ minNonConstantFactors:2 },'WRONG_FACTOR_COUNT');
  check(ref,'6(2x²-3x)',{ maxNonConstantFactors:1 });
  check('1','1',{ maxNonConstantFactors:0 });
  for (const input of ['(2x+3)²','(2x+3)(2x+3)','(−2x−3)²']) check('4x²+12x+9',input,full);
  check('4x²+12x+9','(2x+3)(2x+3)',{ ...basic, requireReduced:true },'NOT_REDUCED');
  const p = '4(2x+3)-2x-3';
  for (const input of ['(2x+3)(4-1)','3(x+x+3)']) {
    check(p,input,basic);
    check(p,input,{ ...basic, requireReduced:true },'NOT_REDUCED');
  }
  check(p,'3(2x+3)',{ ...basic, requireReduced:true });
  check(p,'6x+9',{ requireReduced:true });
  check(p,'6x+9',basic,'NOT_FACTORIZED');
});

test('complétude relative, progression, registre local et limites', () => {
  for (const [p, partial, complete] of [
    ['x⁴-16','(x²-4)(x²+4)','(x-2)(x+2)(x²+4)'],
    ['12x²-27','3(4x²-9)','3(2x-3)(2x+3)'],
    ['2x³+12x²+18x','2x(x²+6x+9)','2x(x+3)²'],
    ['2x⁴-4x²+2','2(x²-1)²','2(x-1)²(x+1)²'],
    ['2x³-12x²+18x','2x(x²-6x+9)','2x(x-3)²'],
    [ref,'x(12x-18)','6x(2x-3)']
  ]) {
    check(p,partial,full,'FACTORIZATION_CAN_CONTINUE');
    check(p,complete,full);
  }
  check('x⁴-16','(x-2)(x+2)(x²+4)',linear,'NON_LINEAR_FACTOR');
  check('12x²-27','3(4x²-9)',{ ...full, factorSearch:{ rules:factorRules.filter(r=>r.id==='content') } });
  check('12x²-27','3(4x²-9)',{ ...full, factorSearch:{ maxWork:1 } },'FACTORIZATION_UNDETERMINED');
  assert.equal(factorAlgebra('x²+5x+6').status,'none');
  const p = '2x²+10x+12', input = '2(x²+5x+6)';
  check(p,input,full);
  const rule = { id:'local', *recognize(){ yield 1; }, build:()=>parse('(x+2)(x+3)') };
  check(p,input,{ ...full, factorSearch:{ rules:[...factorRules,rule] } },'FACTORIZATION_CAN_CONTINUE');
  for (const result of ['1(x²+5x+6)','2(x²/2+5x/2+3)']) {
    check(p,input,{ ...full, factorSearch:{ rules:[{ ...rule, build:()=>parse(result) }] } });
  }
  check('2x²+8x+6','2((x+1)x+3(x+1))',full,'FACTORIZATION_CAN_CONTINUE');
});

test('configurations invalides', () => {
  for (const options of [{ minNonConstantFactors:3,maxNonConstantFactors:2 },{ ...linear,maxNonConstantFactors:0 },
    { minNonConstantFactors:-1 },{ maxNonConstantFactors:1.5 },{ requireFactorized:1 },
    { requiredCommonFactor:'x-x' },{ requiredCommonFactor:'1/x' },{ requiredCommonFactor:'-1' },
    { factorSearch:{} },{ ...full,factorSearch:{ rules:[] } },{ ...full,factorSearch:{ maxWork:0 } },
    { ...full,factorSearch:{ rules:[factorRules[0],factorRules[0]] } }]) {
    check('2x+2','2(x+1)',options,'INVALID_FACTORIZATION_REQUIREMENTS');
  }
});

test('64 graines, développement entier indépendant et références alternatives', () => {
  for (let seed=1;seed<=64;seed++) {
    let state=seed;
    const draw = () => 2+((state=(Math.imul(state,1664525)+1013904223)>>>0)>>>16)%17;
    const a=draw(), k=draw(), b=a+1;
    const p=k*a+'x²y+'+k*b+'xy²';
    check(p,'('+b+'y+'+a+'x)y*'+k+'x',{ ...linear,...numeric,...literal,...full,minNonConstantFactors:3 });
    check(p,'xy('+k*a+'x+'+k*b+'y)',numeric,'NOT_MAXIMAL_NUMERIC_FACTOR');
  }
});

test('budget du sous-produit et isolation des analyses', async t => {
  const mock = t.mock.method(Math,'random',()=>{ throw new Error('tirage inattendu'); });
  const { inspectFactorization: inspect } = await import('../core/validators/algebraFactorForm.js?isolation');
  assert.equal(inspect('2(xy+1)³').count, 3);
  const input = 'abcdefghijklmnop';
  check(input,input,{ requiredCommonFactor:'z^8' },'FACTORIZATION_UNDETERMINED');
  check(ref,'6x(2x-3)',full);
  assert.equal(mock.mock.callCount(),0);
});

test('facteur imposé signé, indépendance du contenu et du signe global', () => {
  const p = '6x²+9x';
  const negative = { ...numeric, ...literal, ...linear, ...full, requiredCommonFactor:'-3x' };
  for (const input of ['-3x(-2x-3)', '(-2x-3)(-3)x', '3(-x)(-2x-3)', '-(3x)(-2x-3)']) {
    check(p,input,negative);
    check(p,input,{ ...negative,requiredCommonFactor:'3x' },'MISSING_COMMON_FACTOR');
  }
  check(p,'3x(2x+3)',negative,'MISSING_COMMON_FACTOR');
  check(p,'-3x(-2x-3)',{ ...negative,requirePositiveNumericFactor:true },'NEGATIVE_NUMERIC_FACTOR');
  for (const [input,sign] of [
    ['(2x+3)(x-4)',1], ['(3+2x)(x-4)',1], ['(-2x-3)(4-x)',-1],
    ['(-(2x+3))(4-x)',-1], ['(4-x)(-3-2x)',-1]
  ]) {
    for (const requested of [1,-1]) {
      check('2x²-5x-12',input,{ requiredCommonFactor:requested===1?'2x+3':'-2x-3' },
        requested===sign ? null : 'MISSING_COMMON_FACTOR');
    }
  }
});

test('quotient seul, coefficient rationnel et produit au numérateur', () => {
  for (const input of ['(1/2)(4x+6)','0,5(4x+6)','(4x+6) × (1/2)','(4x+6) × 0,5']) {
    check('2x+3',input,basic);
  }
  check('2x+3','(4x+6)/2',basic,'NOT_FACTORIZED');
  for (const input of ['x(2x+3)/2','(x/2)(2x+3)','x((2x+3)/2)']) {
    check('x²+1,5x',input,basic);
  }
});
