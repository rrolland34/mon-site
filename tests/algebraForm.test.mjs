import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { validateAlgebra } from '../core/validators/algebraValidator.js';
import { checkAnswerSmart } from '../core/correcteur.js';
import { evaluateCurrentAnswer, getCorrectQCMAnswer } from '../core/answerEvaluation.js';

const developed = 'requireDeveloped';
const reduced = 'requireReduced';
const fractions = 'requireIrreducibleCoefficients';
const codes = {
  [developed]: 'NOT_DEVELOPED',
  [reduced]: 'NOT_REDUCED',
  [fractions]: 'NOT_IRREDUCIBLE_COEFFICIENTS'
};

function examples(flag, accepted, refused) {
  for (const userInput of [...accepted, ...refused]) {
    const args = { userInput, validAnswers: [userInput] };
    assert.equal(validateAlgebra(args).valid, true, userInput);
    const valid = accepted.includes(userInput);
    assert.deepEqual(validateAlgebra({ ...args, [flag]: true }),
      { valid, errorCode: valid ? null : codes[flag] }, userInput);
  }
}

const coefficients = ['x/2','(1/2)x','0,5x','3x/6','(3/6)x'];
test('Distributivité, parenthèses et quotients', () => {
  examples(developed, [...coefficients, '3x+6','3x+2x+6','x*x+3','x²+4x+4','x/3+2/3',
    '(((x+2)))','3((x))+((6))','x+(y+z)'],
    ['3(x+2)','-(x+2)','(x+2)(x-3)','(x+2)^2','(x+2)/3','x-((y-z))',
      '((x+1)/2)y','2(+(x+1))']);
});

test('Réduction récursive et liberté des permutations', () => {
  examples(reduced, [...coefficients, '3(x+2)','x(x+2)','(x+2)^2','5(x+1)','-(x+2)',
    'x²+3','x²+x³','3x²+2x-5','2x-5+3x²','-5+2x+3x²','xy','yx','x²+2x+1',
    'x','-x','0','1','x²','x³','x^5','6x²','3x','((x))((y))','x²*3',
    '2(x+1)+3(x+1,00000000000000001)','(x+1)(x+1,00000000000000001)'],
    ['3(x+x+2)','2*3(x+2)','x*x(x+2)','(x+2)(x+2)','2(x+1)+3(x+1)',
      '3x+2x+6','xy+yx','1x','(-1)x','0x','x+0','0+x','x-0','x*1','x*0','x^1',
      'x^0','x/1','-(-x)','3x-3x','x*x','x²*x','x²*x³','2x*3x','3*x','3×x',
      'x+x','2x+3x','x²+x²','x²*x²','x+x+x','x*x*x','x*y','2*(x+1)',
      'x+(+y)','--x','x-(-y)','x+(-y)','(-x)(-y)','(x²)^3','(x+x)^2','xy+z+((yx))',
      '2(x+1)+3(x+1,00)','(1+x)(x+1,00)','(x+1)^2(1+x)','(2/3)xy-yx/5',
      '(1/2)(x+1)+(1+x)/3','(2/3)/(4/5)','2*3','x²*2x']);
});

test('PGCD sur les facteurs écrits, signes et décimaux exacts', () => {
  examples(fractions, ['x/2','(1/2)x','0,5x','(2/3)x','2x/3','(2/3)(x+1)',
    '(-2/3)x','2x/(-3)','x/1','0/1','1/(2/3)','9007199254740993x/2','3*x','x+x'],
    ['3x/6','(3/6)x','(4/6)x','-4x/6','4x/(-6)','(-4/-6)x','(0/4)x',
      '(4/4)x','(2/3)/(4/5)','(4/6)(x+1)','x(6/8)','9007199254740992x/2',
      '2(x/4)','(x+2/4)^2','1/(6/8)']);
});

test('Huit combinaisons et priorité de la valeur sur la forme', () => {
  for (let mask = 0; mask < 8; mask++) {
    const flags = { requireDeveloped: !!(mask & 1), requireReduced: !!(mask & 2),
      requireIrreducibleCoefficients: !!(mask & 4) };
    for (const [userInput, reference, failures] of [
      ['x/(-2)','-x/2',2], ['-x/2','x/(-2)',0], ['(-x)/2','-x/2',0],
      ['(-x)/(-2)','x/2',2], ['3x/(-6)','-x/2',6], ['-3x/6','-x/2',4],
      ['(1/(-2))(x+1)','-(x+1)/2',3], ['(x/(-2)+1)²','x²/4-x+1',3],
      ['(2/4)(x+x+2)','x+1',7], ['(2/4)(x+2)','x/2+1',5],
      ['3(x+2)','3x+6',1], ['x*x','x²',2], ['3x/6','0,5x',4],
      ['(1/2)x','x/2',0], ['2x/3','(2/3)x',0], ['(2/3)(x+1)','2x/3+2/3',1]
    ]) {
      const bad = mask & failures;
      const expected = bad & 1 ? codes[developed] : bad & 2 ? codes[reduced] :
        bad & 4 ? codes[fractions] : null;
      const args = { userInput, validAnswers: [reference] };
      assert.equal(validateAlgebra({ ...args, ...flags }).errorCode, expected, userInput);
      const result = checkAnswerSmart({ ...args, answerRule: { type: 'algebra', ...flags } });
      assert.equal(result.correct, !expected);
      if (expected) {
        assert.equal(result.errorCode, expected);
        assert.equal(result.showCorrectAnswer, false);
        assert.ok(result.feedback && !result.feedback.includes(reference));
      }
    }
    assert.equal(validateAlgebra({ userInput: '3*(x+2)', validAnswers: '3x+6,00000000000000001',
      ...flags }).errorCode, 'WRONG_ALGEBRA_VALUE');
  }
});

test('Règles directe et QCM sur la même question', t => {
  const question = { answers: ['x²'], possible_answers: ['x*x','x²'],
    answerRule: { type: 'algebra', requireReduced: true } };
  t.after(() => { delete globalThis.document; });
  globalThis.document = { getElementById: () => ({ value: 'x*x' }) };
  assert.equal(getCorrectQCMAnswer({ question }), 'x²');
  for (const answerMode of ['direct','qcm']) {
    assert.equal(evaluateCurrentAnswer({ question, answerMode, selectedQCMAnswer: 'x*x' })
      .result.errorCode, 'NOT_REDUCED');
  }
  question.qcmAnswerRule = { type: 'algebra' };
  assert.ok(evaluateCurrentAnswer({ question, answerMode: 'qcm', selectedQCMAnswer: 'x*x' }).isCorrect);
});

test('Les plafonds et le domaine exact précèdent les contrôles de forme', () => {
  for (const userInput of ['x^129','1/x','1/0','x'.repeat(4097),'('.repeat(130)+'x'+')'.repeat(130),
    '(a+b+c+d+e)^9','0^0','x^1.00000000000000001']) {
    assert.equal(validateAlgebra({ userInput, validAnswers: ['0'], requireDeveloped: true,
      requireReduced: true, requireIrreducibleCoefficients: true }).errorCode,
    'INVALID_ALGEBRA_EXPRESSION', userInput);
  }
});

test('Simulation sur les 143 témoins sans migration des règles historiques', () => {
  const cases = JSON.parse(readFileSync(new URL('./fixtures/algebra-2e1.json', import.meta.url), 'utf8'));
  assert.equal(cases.length, 143);
  const changes = [];
  for (const { userInput, validAnswers, form, reference } of cases) {
    const args = { userInput, validAnswers };
    assert.deepEqual(validateAlgebra({ ...args, form, requireReduced: false,
      requireDeveloped: false, requireIrreducibleCoefficients: false }), reference);
    const flags = {
      developed: { requireDeveloped: true },
      reduced: { requireReduced: true },
      developedAndReduced: { requireDeveloped: true, requireReduced: true }
    }[form];
    const verdict = validateAlgebra({ ...args, ...(flags ?? { form }) });
    if (verdict.errorCode !== reference.errorCode) {
      changes.push([userInput, form, reference.errorCode, verdict.errorCode]);
    }
  }
  assert.deepEqual(changes, [['3*x+6','developedAndReduced',null,'NOT_REDUCED']]);
});

test('Import isolé et analyse sans tirage aléatoire', async t => {
  const random = t.mock.method(Math, 'random', () => { throw new Error('tirage inattendu'); });
  const { validateAlgebra: validate } = await import('../core/validators/algebraValidator.js?isolation');
  assert.ok(validate({ userInput: 'xy', validAnswers: 'yx', requireReduced: true }).valid);
  assert.equal(random.mock.callCount(), 0);
});

test('Exposants Unicode contigus, priorités et limites exactes', () => {
  for (const [userInput, reference] of [
    ...Array.from('⁰¹²³⁴⁵⁶⁷⁸⁹', (digit, i) => ['x'+digit, 'x^'+i]),
    ['x¹²','x^12'], ['x²³','x^23'], ['x¹²⁸','x^128'], ['(x+1)³','(x+1)^3'],
    ['x²y³','x^2*y^3'], ['-x⁴','-(x^4)'], ['(-x)⁴','x^4'], ['x^2³','x^8']
  ]) {
    assert.ok(validateAlgebra({ userInput, validAnswers: [reference] }).valid, userInput);
  }
  for (const userInput of ['x¹²⁹','x¹²⁸x','x⁻²','x^(-2)','x^(1/2)','x¹⁄²','x'+'⁹'.repeat(4096)]) {
    assert.equal(validateAlgebra({ userInput, validAnswers: ['x'] }).errorCode,
      'INVALID_ALGEBRA_EXPRESSION', userInput);
  }
  examples(reduced, ['x⁵','x¹²'], ['x⁰','x¹','x²x³']);
  examples(developed, ['x²y³'], ['(x+1)⁴']);
});
