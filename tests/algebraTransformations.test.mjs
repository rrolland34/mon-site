import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAlgebraExpression as parse, astToExactPolynomial, serializeExactPolynomial,
  inspectAlgebraAstForm } from '../core/validators/algebraValidator.js';
import { transformAlgebra, verifyAlgebraSteps } from '../core/algebraTransformations.js';
import { algebraPresentation } from '../exercices/algebraPresentation.js';
import { examples, settings } from './fixtures/algebraTransformations.mjs';
import { sourceIssues, sourceManifest } from './helpers/mathJaxConformity.mjs';
import { seeded } from './fixtures/mathJaxCases.mjs';

const exact = ast => serializeExactPolynomial(astToExactPolynomial(ast));
const corpus = [...examples,
  ['1x','x'], ['0x','0'], ['x+0','x'], ['x × 1','x'], ['3 × x','3x'], ['x × x','x²'],
  ['x+x','2x'], ['2x × 3x','6x²'], ['2x+3x','5x'], ['x² × x³','x^5'], ['x²+x²','2x²'],
  ['xy+yx','2xy'], ['3x-3x','0'], ['-(-x)','x'], ['-1x','-x'], ['x^0+x^1','x+1'],
  ['3(x+2)','3x+6'], ['3x(2x-5)','6x²-15x'], ['-2x(3x+4)','-6x²-8x'],
  ['(x+2) × 3','3x+6'], ['(x-2)(-3)','-3x+6'], ['(1/2)(4x-6)','2x-3'],
  ['0,5x(2x+4)','x²+2x'], ['2x(3y-4x)','6xy-8x²'], ['2(x-y+3)','2x-2y+6'],
  ['(x+y+1)(x-y+2)','x²-y²+3x+y+2'], ['(x/3-2)(x/2+1)','x²/6-2x/3-2'],
  ['(2x+3y)²','4x²+12xy+9y²'], ['(2x-3y)²','4x²-12xy+9y²'],
  ['(x²+2)²','x^4+4x²+4'], ['(x-3)(x+3)','x²-9'],
  ['3(x+2)+2(x-5)','5x-4'], ['4x-2(3x-1)','-2x+2'], ['(x+3)²-x²','6x+9'],
  ['2(x+1)(x-3)','2x²-4x-6'], ['3(x-(2x+1))','-3x-3'], ['x-(y-z)','x-y+z'],
  ['x+(y-(x+z))','y-z'], ['x-x+5','5'], ['(x+y)/3','x/3+y/3'],
  ['0,1x+0,2x','0,3x'], ['0,5x+x/3','5x/6'], ['x/(-2)','-x/2'],
  ['(x+1)^0','1'], ['(x+1)^1','x+1'], ['9007199254740993x-x','9007199254740992x']
];

function check(input, expected, options) {
  const steps = transformAlgebra(input, options);
  const target = exact(parse(expected));
  for (const step of steps) assert.deepEqual(exact(step.ast), target, input);
  assert.deepEqual(inspectAlgebraAstForm(steps.at(-1).ast), { developed:true, reduced:true, irreducible:true });
  return steps;
}

test('références, étapes exactes et conformité des huit présentations', () => {
  for (const [input, expected] of corpus) {
    const steps = check(input, expected);
    const identities = steps.filter(s => s.kind === 'expand').flatMap(s => s.changes.filter(c => c.formula));
    for (const options of settings) {
      const { correction, progressiveCorrection: { steps: rows } } = algebraPresentation(steps, options);
      assert.equal(correction, rows.map(r => r.html).join(''));
      assert.equal(rows.some(r => r.kind === 'formula'), !!identities.length && options.showIdentityFormula, input);
      if (!options.highlightTransformations) assert.doesNotMatch(correction, /algebra-step-focus/);
      assert.deepEqual(sourceIssues(sourceManifest(correction)), []);
      for (const row of rows) assert.equal(sourceManifest(row.html).tex.length, 1);
      const plain = algebraPresentation(steps, { ...options, highlightTransformations:false }).progressiveCorrection.steps;
      const calculations = plain.filter(r => r.kind !== 'formula').map(r => r.html);
      assert.equal(new Set(calculations).size, calculations.length, input);
      assert.equal(calculations[0], algebraPresentation(steps.slice(0,1)).correction);
      assert.equal(calculations.at(-1), algebraPresentation([{ ...steps.at(-1), kind:'final', focus:[] }]).correction);
    }
    assert.deepEqual(exact(steps.at(-1).ast), exact(parse(expected)));
  }
});

test('étapes pédagogiques, méthode et foyers structurels', () => {
  const kinds = input => algebraPresentation(transformAlgebra(input), { correctionStyle:'concise' })
    .progressiveCorrection.steps.map(r => r.kind);
  assert.deepEqual(kinds(examples[0][0]), ['initial','reduce']);
  assert.deepEqual(kinds(examples[1][0]), ['initial','unbracket','reduce']);
  assert.deepEqual(kinds(examples[3][0]), ['initial','products','reduce']);
  assert.deepEqual(kinds(examples[7][0]), ['initial','products','unbracket','reduce']);
  assert.deepEqual(transformAlgebra(examples[0][0]).map(s=>s.kind), ['initial','group','coefficients','reduce']);
  const [,raw,products] = transformAlgebra(examples[3][0]);
  assert.deepEqual(raw.focus,[raw.ast]);
  assert.deepEqual(products.ast,parse('2x²-8x+3x-12'));
  for (const [input, expected] of examples.slice(4,7)) {
    const [,identity] = transformAlgebra(input);
    assert.equal(identity.focus.length,2);
    const [,distributed] = check(input, expected, {method:'distribute'});
    assert.equal(distributed.changes[0].kind,'double');
    assert.doesNotMatch(algebraPresentation([distributed]).correction,/a\^2/);
  }
  assert.match(algebraPresentation(transformAlgebra('0,1x+0,2x')).correction,/0\{,\}3x/);
  assert.match(algebraPresentation(transformAlgebra('0,5x+x/3')).correction,/\\dfrac\{5\}\{6\}/);
  const local = transformAlgebra('x+(3(x+1))', {path:['right','expression']});
  assert.deepEqual(local.at(-1).ast,parse('x+(3x+3)'));
  check(local.at(-1).ast,'4x+3');
  const nested = transformAlgebra('3(x-(2x+1))');
  assert.equal(nested[1].kind,'unbracket');
  assert.equal(nested[1].essential,true);
  assert.deepEqual(nested[1].ast,parse('3(x-2x-1)'));
  const [,signs] = transformAlgebra('5x-(2x-3)');
  assert.deepEqual(signs.focus,[signs.ast.left.right, signs.ast.right]);
  const [,cancel] = transformAlgebra('3x-3x');
  assert.deepEqual(cancel.focus,[cancel.ast.left]);
});

test('propriétés reproductibles de deux facteurs affines', () => {
  const random = seeded(20261219);
  for (let i=0; i<250; i++) {
    const [a,b,c,d] = Array.from({length:4},()=>Math.floor(random()*15)-7);
    check(`(${a}x+${b})(${c}x+${d})`, `${a*c}x²+${a*d+b*c}x+${b*d}`);
  }
});

test('rejets explicites et limites', () => {
  const step = s => ({ast:parse(s)});
  assert.throws(()=>verifyAlgebraSteps([step('x'),step('y'),step('x')]),/NOT_EQUIVALENT/);
  assert.throws(()=>verifyAlgebraSteps([step('x'),step('1x')]),/INVALID_FINAL_FORM/);
  assert.throws(()=>verifyAlgebraSteps([step('x'),step('1x'),step('x')]),/CYCLE/);
  assert.throws(()=>transformAlgebra('x+x',{maxSteps:1}),/STEPS/);
  assert.throws(()=>transformAlgebra('('.repeat(120)+'x'+')'.repeat(120)),/SIZE/);
  assert.throws(()=>verifyAlgebraSteps(Array(33).fill(step('1'))),/STEPS/);
  assert.throws(()=>transformAlgebra('(x+1)^3'),/UNSUPPORTED_SUM_POWER/);
  assert.throws(()=>transformAlgebra('(a+b+c+d+e+f+g+h+i)(x+y+z+a+b+c+d+e)'),/PRODUCTS/);
  assert.throws(()=>transformAlgebra('x/0'));
  assert.throws(()=>transformAlgebra('x',{path:['left']}),/PATH/);
});

test('aucun tirage à l’import ni au rendu', async t => {
  const random = t.mock.method(Math,'random',()=>{throw Error('tirage');});
  const core = await import('../core/algebraTransformations.js?isolation');
  const view = await import('../exercices/algebraPresentation.js?isolation');
  for (const options of settings) view.algebraPresentation(core.transformAlgebra('(x+1)²'), options);
  assert.equal(random.mock.callCount(),0);
});
