import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../core/quadraticSurdArithmetic.js';
import { readSurdSet, surdSetKey } from '../core/surdSetAnswerRule.js';
import { createSquareEquationGenerator as create } from '../exercices/generators/squareEquation.js';
import { createDnbSquareEquation } from '../exercices/generators/dnbCustomQuestionGenerators.js';
import { execFileSync } from 'node:child_process';

function seeded(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
}
const read = s => readSurdSet(s)[0];
test('radicaux, opérations et bornes',()=>{
  for (const [source,key] of [
    ['√72','6sqrt(2)'],['√(8/9)','(2sqrt(2))/3'],['√(2/3)','(sqrt(6))/3'],
    ['(6+√8)/2','3+sqrt(2)'],['√50-√8','3sqrt(2)'],['√6*√15','3sqrt(10)'],
    ['√18/√2','3'],['2√3*2√3','12'],['3√2+5√2','8sqrt(2)'],['1/(1+√2)','-1+sqrt(2)']
  ]) assert.equal(S.serialize(read(source)),key);
  assert.ok(S.compare(read('√2'),read('√3'))<0);
  for (const s of ['1/0','√(-1)','1/2√3','√2+√3','√2*(1+√3)','1 2','√100000001','('.repeat(33)+'1'+')'.repeat(33),'1'.repeat(1025),'',';','1;']) {
    assert.equal(readSurdSet(s),null,s);
  }
});
function validate(q,userInput) {
  return q.answerRule.validate({userInput,validAnswers:q.answers}).valid;
}
test('ensemble, syntaxe et forme avant réduction',()=>{
  const question = opts => create({allowedRadicands:[8],...opts})(seeded(1));
  for (const s of ['-sqrt(8);sqrt(8)','-√8;√8','2sqrt(2);-2sqrt(2)','x=-√8 ou x=√8','S={-√8;√8}'])
    assert.ok(validate(question({}),s),s);
  for (const s of ['√8','-√8;√8;0','-2.828;2.828','∅','y=√8;-√8']) assert.ok(!validate(question({}),s));
  assert.ok(!validate(question({requireSimplifiedRadicals:true}),'-√8;√8'));
  assert.ok(validate(question({requireSimplifiedRadicals:true}),'-2√2;2√2'));
  assert.ok(!validate(question({requireIrreducible:true}),'4√2/2;-√8'));
  const empty = create({allowedRadicands:[-49],allowNoSolution:true})(seeded(2));
  for (const s of ['aucune solution','pas de solution','∅','S=∅']) assert.ok(validate(empty,s));
  assert.ok(!validate(empty,''));
  assert.ok(validate(question({}), '-√(8);√(8)'));
  for (const style of ['detailed','concise']) {
    const q = create({allowedRadicands:[-9],allowNoSolution:true,correctionStyle:style})(seeded(2));
    const steps = q.progressiveCorrection.steps.map(step => step.html);
    assert.equal(q.display_answer.direct,steps.join(''));
    assert.match(steps[0],/x\^2=-9/);
    assert.match(steps[1],/positif ou nul/);
    assert.match(steps[2],/Cette équation n'a pas.*de solution/);
    assert.match(steps[3],/\\boxed\{S=\\varnothing\}/);
    assert.match(q.qcmOptions.find(option => option.id === q.qcmAnswer).text,/Aucune solution/);
    assert.doesNotMatch(q.directInputHelp,/varnothing/);
  }
  const affine = create({equationTypes:'affine-square',coefficientRange:[2,2],constantRange:[3,3],allowedRadicands:[7]})(seeded(3));
  assert.ok(validate(affine,'(-3+√7)/2 ; -3/2-√7/2'));
  assert.ok(validate(affine,'(-6+2√7)/4 ; (-6-2√7)/4'));
});
const broad = {equationTypes:'all',allowDecimalSolutions:true,allowNonTerminatingFractionSolutions:true,
  allowSingleSolution:true,allowNoSolution:true,allowNegativeCoefficients:true,
  allowFractionalCoefficients:true,allowDecimalCoefficients:true,radicandRange:[-12,20]};
test('substitution, six familles, distracteurs, reproductibilité et profils',()=>{
  const seen = new Set(), kinds = new Set(), counts = new Set();
  for (const calculationProfile of ['mental','written-easy','written-intermediate','written-hard','calculator']) {
    const options = {...broad,calculationProfile};
    const gen = create(options);
    const alt = create({...options,shuffleTerms:true,shuffleMembers:true,correctionStyle:'concise',simplifyRadicals:false,requireIrreducible:true});
    const random = seeded(31), other = seeded(31);
    for (let i=0;i<200;i++) {
      const data = gen.drawData(random);
      assert.deepEqual(data,alt.drawData(other));
      const q = gen(seeded(1234567*i));
      for (const prompt of Object.values(q.question)) {
        assert.match(prompt,/Résoudre l'équation\./);
        assert.doesNotMatch(prompt,/Résoudre dans|\\mathbb\{R\}/);
      }
      assert.ok(validate(q,q.answers[0]));
      assert.equal(new Set(q.qcmOptions.map(o=>surdSetKey(readSurdSet(o.value)))).size,4);
      assert.equal(q.qcmOptions.filter(o=>validate(q,o.value)).length,1);
      const steps = q.progressiveCorrection.steps.map(s=>s.html);
      assert.ok(steps.every((s,j)=>!j || s!==steps[j-1]));
      assert.equal(steps.join(''),q.display_answer.direct);
      seen.add(data.equationType);
      counts.add(data.solutions.length);
      data.solutionKinds.forEach(k=>kinds.add(k));
      const [a,b,c,d,e] = [data.a,data.b,data.c,data.d,data.e].map(read);
      for (const sol of data.solutions) {
        const lhs = S.add(S.multiply(a,S.square(S.add(S.multiply(b,read(sol)),c))),d);
        assert.ok(S.equal(lhs,e));
      }
    }
  }
  assert.deepEqual([seen.size,kinds.size,counts.size],[6,4,3]);
});
test('petits domaines exhaustifs, mélange des natures et incompatibilités',()=>{
  const gen = create({equationTypes:'general-square',coefficientRange:[2,3],constantRange:[1,2],allowedRadicands:[1,4],
    allowNonTerminatingFractionSolutions:true,allowDecimalSolutions:true});
  const random = seeded(19);
  assert.equal(new Set(Array.from({length:2000},()=>JSON.stringify(gen.drawData(random)))).size,32);
  const mixed = create({equationTypes:'affine-square',coefficientRange:[3,3],constantRange:[1,1],allowedRadicands:[1],
    allowNonTerminatingFractionSolutions:true,requiredSolutionKinds:['integer','non-terminating']});
  assert.deepEqual(mixed.drawData(random).solutions,['-2/3','0']);
  for (const options of [{allowedRadicands:[0]},{allowedRadicands:[-1]},{allowedRadicands:[7],allowIrrationalSolutions:false},
    {equationTypes:'scaled-square',coefficientRange:[0,1]},{familyWeights:{}},{radicandTypes:'unknown'},{solutionRange:[2,1]}])
    assert.throws(()=>create(options),RangeError);
});
test('isolation à l’import et à la préparation',()=>{
  execFileSync(process.execPath,['--input-type=module','-e',`
    Math.random=()=>{throw Error('tirage')};
    const m=await import('./exercices/generators/squareEquation.js');
    m.createSquareEquationGenerator();
  `]);
});
test('campagne DNB et coûts',()=>{
  for (const [name,build] of [['DNB',createDnbSquareEquation],['large',()=>create({...broad,calculationProfile:'calculator',radicandRange:[-100,150]})]]) {
    global.gc?.();
    const memory = process.memoryUsage().heapUsed;
    const start = performance.now(), gen = build(), ready = performance.now();
    const random = seeded(2026), counts = {}, seen = new Set();
    for (let i=0;i<10000;i++) {
      const x = gen.drawData(random);
      if (name==='DNB') {
        assert.ok(+x.k>0 && Number.isInteger(+x.k) && +x.k<=(x.calculationProfile==='mental'?100:144));
        for (const key of [x.calculationProfile,x.radicandType]) counts[key]=(counts[key]??0)+1;
        seen.add(x.k);
      }
    }
    const end = performance.now();
    global.gc?.();
    console.log(name,counts,seen.size,ready-start,end-ready,process.memoryUsage().heapUsed-memory);
    if (name==='DNB') {
      assert.equal(seen.size,144);
      assert.ok(Math.abs(counts.mental-5000)<250 && Math.abs(counts['perfect-square']-5000)<250 && Math.abs(counts.simplifiable-2500)<200);
    }
  }
});

test('témoins de correction indépendants de la normalisation',()=>{
  for (const correctionStyle of ['concise','detailed']) for (const simplifyRadicals of [false,true]) {
    const build = (k,opts={}) => create({allowedRadicands:[k],correctionStyle,simplifyRadicals,...opts})(seeded(88));
    const q = build(72);
    const rows = q.progressiveCorrection.steps.map(s=>s.html);
    assert.equal(rows.length,simplifyRadicals ? 4 : 3);
    assert.ok(rows[1].includes('-\\sqrt{72}'));
    assert.ok(rows.at(-1).includes(simplifyRadicals ? '-6\\sqrt{2}' : '-\\sqrt{72}'));
    const square = build(64);
    const steps = square.progressiveCorrection.steps.map(s=>s.html);
    assert.equal(steps.length,4);
    assert.match(steps[0],/x\^2=64/);
    assert.match(steps[1],/right\}\{\\sqrt\{64\}.*\\text\{ou\}.*right\}\{-\\sqrt\{64\}/);
    assert.match(steps[2],/right\}\{8\}.*\\text\{ou\}.*right\}\{-8\}/);
    assert.match(steps[3],/\\boxed\{S=.*\\\{-8;.*8\\\}/);
    assert.equal(square.display_answer.direct,steps.join(''));
    assert.match(square.directInputHelp,/Séparer les solutions.*par un point-virgule\./);
    assert.doesNotMatch(square.directInputHelp,/sqrt/);
    assert.equal(build(7).progressiveCorrection.steps.length,3);
    assert.doesNotMatch(build(0,{allowSingleSolution:true}).display_answer.direct,/sqrt/);
    assert.ok(build(0,{allowSingleSolution:true}).answers[0]==='0');
    assert.ok(build(-7,{allowNoSolution:true}).display_answer.direct.includes('positif ou nul'));
    const affine = build(72,{equationTypes:'affine-square',coefficientRange:[2,2],constantRange:[3,3]});
    assert.ok(affine.progressiveCorrection.steps.at(-1).html.includes(simplifyRadicals ? '-3-6\\sqrt{2}' : '-3-\\sqrt{72}'));
    assert.ok(validate(affine,'(-3-√72)/2;(-3+√72)/2'));
  }
  for (const [a,opts] of [['1/2',{allowDecimalCoefficients:true}],['1/3',{allowFractionalCoefficients:true}]]) {
    const gen = create({...opts,coefficientRange:[a,a],equationTypes:'scaled-square',allowedRadicands:[9]});
    assert.equal(gen.drawData(seeded(5)).a,a);
  }
  const strict = create({equationTypes:'affine-square',coefficientRange:[2,2],constantRange:[3,3],
    allowedRadicands:[7],requireIrreducible:true})(seeded(3));
  assert.ok(!validate(strict,'(-6+2√7)/4 ; (-6-2√7)/4'));
  assert.ok(validate(strict,'(-3+√7)/2 ; (-3-√7)/2'));
});
