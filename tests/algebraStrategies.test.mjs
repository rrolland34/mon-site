import test from 'node:test';
import assert from 'node:assert/strict';
import { planAlgebra } from '../core/algebraStrategies.js';
import { factorRules } from '../core/algebraFactorization.js';
import { signature, structure, verifyAlgebraSteps } from '../core/algebraTransformations.js';
import { parseAlgebraExpression as parse } from '../core/validators/algebraValidator.js';
import { algebraPresentation } from '../exercices/algebraPresentation.js';
import { sourceIssues,sourceManifest } from './helpers/mathJaxConformity.mjs';
import { examples, full, via } from './fixtures/algebraStrategies.mjs';
import { seeded } from './fixtures/mathJaxCases.mjs';

const plan = i => planAlgebra(examples[i][0],examples[i][2]);
const plain = html => html.replace(/<[^>]+>|\\class\{[^}]+\}|[{} ]|\\[()]|\\phantom\{[A-Z]\}/g,'');
for (const [i,[input,answer]] of examples.entries()) test(i+' '+input,()=>{
  const {status,steps}=plan(i);
  assert.equal(status,'found');
  verifyAlgebraSteps(steps,{developed:false,reduced:false,irreducible:false});
  assert.equal(signature(steps.at(-1).ast),signature(parse(answer)));
  const before=steps.map(s=>structure(s.ast));
  for (const correctionStyle of ['detailed','concise'])
    for (const factorHighlightMode of ['factor-only','factor-and-operator'])
      for (let mask=0; mask<8; mask++) {
        const options={correctionStyle,factorHighlightMode,highlightTransformations:!!(mask&1),
          showDistributivityFormula:!!(mask&2),showIdentityFormula:!!(mask&4)};
        const {correction,progressiveCorrection:{steps:rows}}=algebraPresentation(steps,options);
        assert.deepEqual(sourceIssues(sourceManifest(correction)),[]);
        assert.equal(correction,rows.map(r=>r.html).join(''));
        assert.equal(correction.split('data-result').length,2);
        assert.doesNotMatch(rows.at(-1).html,/algebra-step-focus/);
        if (!(mask&1)) assert.doesNotMatch(correction,/algebra-step-focus/);
        assert.equal(plain(rows.at(-1).html).replace(/^=/,''),answer.replaceAll('²','^2').replaceAll('x/2','\\dfrac12x').replaceAll('1/3','\\dfrac13'));
      }
  assert.deepEqual(steps.map(s=>structure(s.ast)),before);
});

test('Chaînes, signes et portée du marquage',()=>{
  const lines=(i,options)=>algebraPresentation(plan(i).steps,options).progressiveCorrection.steps.map(s=>plain(s.html));
  assert.deepEqual(lines(0),['A=2x+3x^2','=x\\times2+x\\times3x','=x\\times(2+3x)','=x(3x+2)']);
  assert.deepEqual(lines(1,{correctionStyle:'concise'}),['A=4x^2-20x','=4x(x-5)']);
  assert.ok(lines(2).includes('=(x-1)\\times[(x-1)+(2x-1)]'));
  assert.ok(lines(4).includes('=(4x-3)(2x+1-4x+3)'));
  assert.ok(lines(4).includes('=(4x-3)\\times(-2)(x-2)'));
  assert.ok(lines(7).includes('3-x=-(x-3)'));
  assert.ok(lines(8).includes('2x+6=2(x+3)'));
  assert.ok(lines(22).includes('=10\\times4x'));
  for (const [i,f] of ['x','4x','(x-1)','(4x-3)'].entries()) {
    for (const mode of ['factor-only','factor-and-operator']) {
      const {correction}=algebraPresentation(plan(i).steps,{factorHighlightMode:mode});
      const colored=[...correction.replaceAll('{}','').matchAll(/\\class\{algebra-step-focus\}\{([^}]*)\}/g)];
      assert.deepEqual(colored.map(m=>m[1]),Array(3).fill(f+(mode==='factor-only'?'':'\\times ')));
    }
  }
});

test('Politique, arrêt et diagnostics',()=>{
  const s='4x²-20x';
  assert.equal(planAlgebra(s,{required:'literal'}).steps.at(-1).changes[0].match.kind,'literal');
  assert.equal(planAlgebra(s,{preferred:'absent'}).status,'found');
  assert.equal(planAlgebra(s,{required:'absent'}).status,'none');
  assert.equal(planAlgebra(s,{maxSteps:2}).status,'limited');
  assert.equal(planAlgebra(s,{maxStates:1}).status,'limited');
  assert.equal(planAlgebra(s,{maxWork:1}).status,'limited');
  assert.equal(planAlgebra('x²+1').status,'none');
  assert.equal(planAlgebra('x^4-16').route.length,1);
  assert.equal(plan(17).route.length,2);
  assert.equal(planAlgebra('x^4-16',{requirements:{requireLinearFactors:true}}).status,'none');
  assert.equal(planAlgebra('12x²-27',{...full,rules:[factorRules[0]]}).route.length,1);
  assert.equal(planAlgebra('x²+2x+2x+4',{required:'square-of-sum'}).route.at(-1),'square-of-sum');
  assert.equal(planAlgebra('(x+3)²-x²',{goal:'simplify'}).route.length,0);
  assert.equal(planAlgebra('x+1',via).status,'none');
  assert.equal(planAlgebra('x+1',{goal:'develop',preferred:'factor'}).status,'found');
  assert.equal(planAlgebra('x²-9',{requirements:{requiredCommonFactor:'3-x'}}).status,'none');
  assert.equal(planAlgebra('x²-9',{requirements:{requiredCommonFactor:'x-3'}}).status,'found');
  const rule={id:'custom',*recognize({terms}){if (terms.length===3) yield {};},build:()=>parse('(x+2)(x+3)')};
  assert.deepEqual(planAlgebra('x²+5x+6',{rules:[rule]}).route,['custom']);
  assert.throws(()=>planAlgebra('x²+x+1',{rules:[rule]}),/NOT_EQUIVALENT_FACTOR/);
});

test('64 tirages reproductibles, facteurs construits indépendamment',()=>{
  for (let seed=1;seed<=64;seed++) {
    const random=seeded(seed*7919);
    const k=2+Math.floor(random()*12), a=1+Math.floor(random()*15);
    const input=k+'x²-'+k*a+'x';
    const options={requirements:{requireMaximalNumericFactor:true,requireMaximalLiteralFactor:true,requireLinearFactors:true}};
    const r=planAlgebra(input,options);
    assert.equal(r.status,'found');
    assert.equal(plain(algebraPresentation(r.steps).progressiveCorrection.steps.at(-1).html),'='+k+'x(x-'+a+')');
    assert.deepEqual(r,planAlgebra(input,options));
  }
});

test('Facteurs signés, réduction et absence de retour au départ',()=>{
  for (const requiredCommonFactor of ['2x','-2x','-4x','x','4x']) {
    const result=planAlgebra('4x²-20x',{requirements:{requiredCommonFactor}});
    assert.equal(result.status,'found',requiredCommonFactor);
    assert.equal(signature(result.steps.at(-1).changes[0].match.factor),signature(parse(requiredCommonFactor)));
  }
  assert.equal(planAlgebra('x²-9',via).status,'none');
  assert.equal(planAlgebra(examples[3][0],{requirements:{requireReduced:true}}).status,'found');
  const limited=planAlgebra('x^4-16',{...full,maxWork:2});
  assert.equal(limited.status,'limited');
  assert.deepEqual(limited.steps,[]);
  const invalid=planAlgebra('x²-9',{requirements:{requiredCommonFactor:'1'}});
  assert.equal(invalid.reason,'INVALID_FACTORIZATION_REQUIREMENTS');
});

test('Identification explicite avant application, sans incidence sur le style concis',()=>{
  const expected = new Map([
    [9,['=(3x^2)^2-(5y)^2']],
    [10,['=(2x)^2+2\\times2x\\times3y+(3y)^2']],
    [11,['=(x^2)^2-2\\timesx^2\\times3+3^2']],
    [12,[]], [13,['=(\\dfrac12x)^2-(\\dfrac13)^2']],
    [14,['=(x^2-3^2)+(x-3)(2x+5)']],
    [17,['=(x^2)^2-4^2','=(x^2-2^2)(x^2+4)']],
    [18,['=3((2x)^2-3^2)']], [20,[]], [22,[]]
  ]);
  for (const [i,lines] of expected) {
    const {steps}=plan(i);
    const isRecognition=s=>s.kind==='recognize-identity';
    assert.equal(steps.filter(isRecognition).length,lines.length);
    for (const highlightTransformations of [true,false]) for (const showIdentityFormula of [true,false]) {
      const options={highlightTransformations,showIdentityFormula};
      const rows=algebraPresentation(steps,options).progressiveCorrection.steps;
      assert.deepEqual(rows.filter(isRecognition).map(s=>plain(s.html)),lines);
      assert.equal(rows.filter(s=>s.kind==='formula').length,Number(showIdentityFormula));
      for (const row of rows.filter(isRecognition)) {
        const marks=row.html.match(/algebra-step-focus/g) ?? [];
        assert.equal(marks.length,highlightTransformations ? ([10,11].includes(i)?4:2) : 0);
      }
      const concise={...options,correctionStyle:'concise'};
      assert.deepEqual(algebraPresentation(steps,concise),algebraPresentation(steps.filter(s=>!isRecognition(s)),concise));
    }
  }
});

test('Bases composées, structure déjà explicite et développement après identité',()=>{
  for (const input of ['(3x²)²-(5y)²','(2x)²+2*2x*3y+(3y)²','(x+2)²-(2x-1)²']) {
    const result=planAlgebra(input);
    assert.equal(result.status,'found');
    assert.ok(!result.steps.some(s=>s.kind==='recognize-identity'));
  }
  for (const options of [{},via]) {
    const result=planAlgebra('(x+2)²-9',options);
    assert.equal(result.status,'found');
    const recognition=result.steps.find(s=>s.kind==='recognize-identity');
    assert.equal(signature(recognition.ast),signature(parse('(x+2)²-3²')));
    assert.equal(plain(algebraPresentation(result.steps).progressiveCorrection.steps
      .find(s=>s.kind==='recognize-identity').html),'=(x+2)^2-3^2');
  }
});
