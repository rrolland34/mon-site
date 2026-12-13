import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import series from '../exercices/dnb/amerique_du_sud_novembre_2026_gen.js';
import { loadExercise, getDnbSources } from '../core/exerciseLoader.js';
import { createDnbBank } from '../core/dnbGenerator.js';
import { evaluateCurrentAnswer, getCorrectQCMAnswer } from '../core/answerEvaluation.js';
import { formatQCMAnswer } from '../core/qcm.js';
import { checkAnswerSmart } from '../core/correcteur.js';
import { createMixedModeDistribution, createQuestionModeDistribution } from '../core/mixedMode.js';
import { getQuestionAnswerMode, createEvaluationStatement, createEvaluationWithCorrection } from '../core/export/exportEvaluationContent.js';

const source = 'amerique_du_sud_novembre_2026_gen';
const cases = {
  q1: [['3/10','6/20','0,3','30 %'], ['30','7/10','3/0','0,30000000000001']],
  q2: [['9/35','18/70','\\dfrac{9}{35}'], ['0,257142857','9/0','90000000001/350000000000']],
  q3: [['6 cm²','6 cm^2','6cm2','600 mm²','0,0006 m²'], ['6','6 cm','6 m²','12 cm²']],
  q5: [['3','9','11','27','33','99'], ['1','297','-3','0','2','3 cm','6/2']],
  q6: [['-7','−7','-07'], ['7','–7','—7','-7 cm','-12+5']],
  q7: [['52%','52,0 %'], ['52','0,52','13/25','0,52 %']],
  q8: [['48 km/h','48KM / H','48,0 km/h'], ['48','48 km','48 m/s','40/3 m/s']],
  q9: [['13','013'], ['12','14','13 %','13,0','26/2']]
};

test('catalogue et neuf occurrences fixes générales sans tirage à l’import', () => {
  assert.equal(loadExercise(source), series);
  assert.deepEqual(series.questions.map(q => q.id), Array.from({length:9}, (_,i) => 'q' + (i+1)));
  assert.equal(series.shuffle,false);
  assert.equal(series.generateQuestions,undefined);
  assert.ok(readFileSync(new URL('../automatismes_dnb.html',import.meta.url),'utf8').includes('data-exercise="' + source + '"'));
  const entries = createDnbBank(getDnbSources()).filter(e => series.questions.includes(e.question));
  assert.equal(entries.length,9);
  assert.ok(entries.every(e => e.nature === 'fixed' && e.profiles.join() === 'Générale'));
  execFileSync(process.execPath,['--input-type=module','-e',
    "Math.random = () => { throw Error('Tirage à l’import'); }; await import('./exercices/dnb/amerique_du_sud_novembre_2026_gen.js');"
  ],{cwd:new URL('..',import.meta.url)});
});

for (const question of series.questions) test(question.id + ' : réponses et QCM unique', () => {
  if (cases[question.id]) {
    const [valid,invalid] = cases[question.id];
    for (const [inputs,expected] of [[valid,true],[[...invalid,''],false]]) {
      for (const userInput of inputs) {
        assert.equal(checkAnswerSmart({userInput,validAnswers:question.answers,answerRule:question.answerRule}).correct,expected,userInput);
      }
    }
  }
  const correct = getCorrectQCMAnswer({question});
  assert.deepEqual(question.possible_answers.filter(selectedQCMAnswer =>
    evaluateCurrentAnswer({question,answerMode:'qcm',selectedQCMAnswer}).isCorrect
  ),[correct]);
});

test('QCM imposés dans le quota Mixte, y compris au-delà du quota', () => {
  const questions = [{}, {answerMode:'qcm'}, {}, {answerMode:'qcm'}, {}];
  for (const quota of [0,1,2,3,5]) {
    const modes = createQuestionModeDistribution(questions,quota,() => .5);
    assert.equal(modes[1],'qcm');
    assert.equal(modes[3],'qcm');
    assert.equal(modes.filter(mode => mode === 'qcm').length,Math.max(2,quota));
  }
  assert.deepEqual(createQuestionModeDistribution([{},{}],1,() => .5),createMixedModeDistribution(2,1,() => .5));
});

test('Sujet et Sujet corrigé : les choix de Q4 et leur ordre de session, même en Direct', () => {
  const q = series.questions[3];
  assert.deepEqual(q.possible_answers, ['Une symétrie centrale.','Une symétrie axiale.','Une translation.']);
  const order = [...q.possible_answers].reverse();
  const displays = order.map(value => formatQCMAnswer(value,q));
  assert.deepEqual(displays,order.map(value => String.raw`\(\text{${value}}\)`));
  for (const answerMode of ['direct','qcm','mixed']) {
    for (const build of [createEvaluationStatement,createEvaluationWithCorrection]) {
      const question = {...q,qcmAnswersOrder:order};
      const html = build({exercice:{...series,questions:[question]},answerMode,questionAnswerModes:['direct']});
      assert.equal(getQuestionAnswerMode(answerMode,['direct'],0,question),'qcm');
      assert.match(html,/class="archive-qcm"/);
      assert.doesNotMatch(html,/evaluation-response-space/);
      const content = html.slice(html.indexOf('class="archive-qcm"'));
      assert.ok(displays.every(display => content.includes(display)));
      assert.ok(content.indexOf(displays[0]) < content.indexOf(displays[1]) &&
        content.indexOf(displays[1]) < content.indexOf(displays[2]));
    }
  }
});
