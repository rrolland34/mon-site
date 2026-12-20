import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswerSmart } from '../core/correcteur.js';
import { getCorrectQCMAnswer } from '../core/answerEvaluation.js';
import { createSurdSetAnswerRule } from '../core/surdSetAnswerRule.js';
import { createRationalSetAnswerRule } from '../core/rationalSetAnswerRule.js';
import { createExactRationalAnswerRule, validateExactDecimal } from '../core/exactRationalAnswerRule.js';
import { validateExpandedDecimalFraction } from '../core/validators/decompositionValidator.js';

const check = (userInput, validAnswers, answerRule) => checkAnswerSmart({ userInput, validAnswers, answerRule });
const algebra = (input, refs = [input], options = {}) => check(input, refs, { type: 'algebra', ...options });
function limited(result, code, kind = 'exact-limit') {
  assert.equal(result.status, 'indeterminate', JSON.stringify(result));
  assert.deepEqual(result.diagnostic, { kind, code });
}

test('Plafonds exacts et syntaxe', () => {
  const max = (1n << 1023n) - 1n;
  for (const [build, code] of [
    [i => String(max + BigInt(i)), 'COEFFICIENT_LIMIT'],
    [i => 'x^' + (128+i), 'EXPONENT_LIMIT'],
    [i => '-'.repeat(128+i)+'x', 'EXPRESSION_TOO_DEEP'],
    [i => '0'.repeat(4095+i)+'1', 'EXPRESSION_TOO_LONG']
  ]) {
    for (const i of [-1,0]) assert.equal(algebra(build(i)).status, 'correct');
    limited(algebra(build(1)), code);
  }
  for (const [input, code] of [
    ['x'.repeat(2049),'TOO_MANY_TOKENS'], ['9'.repeat(310),'INVALID_NUMBER_RANGE'],
    ['(a+b+c+d+e)^9','MONOMIAL_LIMIT'], ['(x+y+z)^30-(x+y+z)^30','POLYNOMIAL_WORK_LIMIT'],
    ['(x/10000000000+y/10000000000+z/10000000000)^30','RATIONAL_WORK_LIMIT']
  ]) limited(algebra(input),code);
  for (const input of ['x+', 'x/0', '0^0', '2x']) assert.equal(algebra(input,['x']).status,'incorrect');
});

test('Budgets à une unité près, sans changer les plafonds', () => {
  // 76 puissances à 259 unités et 75 produits à 2, puis 165 et 0 à 2 parenthèses.
  const poly = Array(76).fill('1^128').join('*')+'*1^80';
  // 2 040 produits et 1 225 accumulations, puis deux allers-retours sur 136
  // coefficients, à 16 + 256 unités chacun. Reste 2 751 sur 80 000.
  const scale = String(1n << 960n);
  const rational = '(x+y+z)^15'+('*'+scale+'/'+scale).repeat(2);
  // 32 groupes de 31 nombres avec 2 parenthèses et 31 séparateurs.
  const tokens = Array(32).fill('('+Array(31).fill('1').join('+')+')').join('+');
  for (const i of [-1,0,1]) {
    for (const [input, code] of [
      ['('.repeat(i+1)+poly+')'.repeat(i+1),'POLYNOMIAL_WORK_LIMIT'],
      [rational+'*0+'+'1^128*'.repeat(21)+'1^'+(42+i),'RATIONAL_WORK_LIMIT'],
      ['+'.repeat(i+1)+tokens,'TOO_MANY_TOKENS'],
      ['(x+y+z)^30+('+Array.from({length:16+i},(_,j)=>'a^'+(j+1)).join('+')+')','MONOMIAL_LIMIT']
    ]) {
      if (i === 1) limited(algebra(input),code);
      else assert.equal(algebra(input).status,'correct',code+' '+i);
    }
  }
});

test('Alternatives, forme indépendante et QCM', () => {
  for (const bad of ['x^129','x/0']) {
    assert.equal(algebra('x',[bad,'x']).status,'correct');
    for (const refs of [[bad,'y'],[bad,bad]]) {
      assert.equal(algebra('x',refs).diagnostic.kind,bad === 'x/0' ? 'reference-invalid' : 'reference-limit');
      const form = algebra('2(x+1)',refs,{ requireDeveloped:true });
      assert.equal(form.status,'incorrect');
      assert.equal(form.facts.equivalent,'indeterminate');
    }
  }
  assert.equal(algebra('x',['y','z']).status,'incorrect');
  const question = { answers:['x^129','x'], answerRule:{type:'algebra'}, possible_answers:['y','x^129'] };
  assert.equal(getCorrectQCMAnswer({question}),null);
  question.possible_answers.push('x');
  assert.equal(getCorrectQCMAnswer({question}),'x');
});

test('Recherche et sélection, erreur décisive, exception imprévue', () => {
  const factor = input => algebra(input,[input],{requiredCommonFactor:'z^8'});
  assert.equal(factor('z^8(x+1)').status,'correct');
  assert.equal(factor('abcdefgh').status,'incorrect');
  const long = 'abcdefghijklmnop';
  limited(factor(long),'COMMON_FACTOR_LIMIT','factor-selection-limit');
  assert.equal(algebra(long,[long],{requiredCommonFactor:'z^8',maxNonConstantFactors:3}).status,'incorrect');
  const full = factorSearch => algebra('3(4x²-9)',['12x²-27'],{requireFullyFactorized:true,factorSearch});
  limited(full({maxWork:1}),'FACTOR_WORK_LIMIT','search-limit');
  assert.equal(full({maxWork:0}).diagnostic.kind,'configuration');
  assert.equal(algebra('x',['x'],{form:'unknown'}).diagnostic.kind,'configuration');
  assert.equal(algebra('x',['x'],{requireReduced:1}).diagnostic.kind,'configuration');
  assert.equal(full({}).errorCode,'FACTORIZATION_CAN_CONTINUE');
  assert.equal(algebra('3(2x-3)(2x+3)',['12x²-27'],{requireFullyFactorized:true}).status,'correct');
  assert.throws(()=>full({rules:[{id:'incident',recognize(){throw new RangeError('BUG_LIMIT')},build(){}}]}),/BUG_LIMIT/);
});

test('Structure, calcul exact et modèles multiples', () => {
  const calc = (s, patterns=['2+3']) => check(s,['5'],{type:'calculationExpression',patterns});
  const long = '2'.repeat(4097);
  limited(calc(long),'EXPRESSION_TOO_LONG');
  limited(calc('1+2',[long]),'EXPRESSION_TOO_LONG','reference-limit');
  assert.equal(calc('2+3',[long,'2+3']).status,'correct');
  assert.equal(calc('1/(0.1+0.2-0.3)').status,'incorrect');
  assert.equal(calc('9007199254740993+1',['9007199254740992+1']).status,'incorrect');
  assert.equal(validateExpandedDecimalFraction('1+10/100').errorCode,'NUMERATOR_TOO_LARGE');
});

test('Réponses exactes, ensembles et racines', () => {
  for (const rule of [createExactRationalAnswerRule(()=>true),{type:'custom',validate:validateExactDecimal},
    createRationalSetAnswerRule(),createSurdSetAnswerRule()]) {
    const long = '1'.repeat(1025);
    assert.equal(check(long,['1'],rule).status,'indeterminate');
    assert.equal(check('1',[long,'1'],rule).status,'correct');
    assert.equal(check('1',[long,'2'],rule).diagnostic.kind,'reference-limit');
    assert.equal(check('1',['1/0'],rule).diagnostic.kind,'reference-invalid');
    assert.equal(check('1/0',['1'],rule).status,'incorrect');
  }
  const root = input => check(input,['1'],createSurdSetAnswerRule());
  for (const [input, code] of [['√100000001','RADICAND_LIMIT'],['√2+√3','SURD_DOMAIN_LIMIT'],
    ['1'.repeat(19),'SURD_LITERAL_LIMIT'],['1;'.repeat(12)+'1','SOLUTION_COUNT_LIMIT'],
    ['1+'.repeat(32)+'1','SURD_TOKEN_LIMIT']]) limited(root(input),code);
  for (const input of ['√99999999','√100000000','√(-1)','1'.repeat(18)]) assert.equal(root(input).status,'incorrect');
  limited(check('1',['10^1001'],createExactRationalAnswerRule(()=>true)),'RATIONAL_EXPONENT_LIMIT','reference-limit');
});

test('Plage numérique et unités', () => {
  for (const [type,unit] of [['length','cm'],['area','cm²'],['speed','km/h'],['volume','cm³'],['integer','']]) {
    const rule = { type };
    limited(check('9'.repeat(400)+unit,['1'+unit],rule),'NUMBER_RANGE','numeric-limit');
    assert.equal(check('1'+unit,['?', '1'+unit],rule).status,'correct');
    assert.equal(check('1'+unit,['?', '2'+unit],rule).status,'indeterminate');
  }
  limited(check('0.'+'1'.repeat(1023)+'cm³',['1cm³'],{type:'volume',valueRule:{type:'exactDecimal'}}),'RATIONAL_LENGTH_LIMIT');
  const huge = '1'+'0'.repeat(307)+'km';
  limited(check(huge,['1km'],{type:'length'}),'NUMBER_RANGE','numeric-limit');
  assert.equal(check(huge,['1m'],{type:'length',requiredUnit:'m'}).status,'incorrect');
  assert.equal(check('9'.repeat(400)+'km',['1m'],{type:'length',requiredUnit:'m'}).status,'incorrect');
  for (const [type,input] of [['power','10^400'],['scientificNotation','1*10^-400']]) {
    limited(check(input,['1'],{type,expectedValue:1}),'NUMBER_RANGE','numeric-limit');
  }
  for (const type of ['probability','symbolicExact']) {
    assert.equal(check('1',[null,'0'],{type}).status,'indeterminate');
    assert.equal(check('1',[null,'1'],{type}).status,'correct');
  }
});
