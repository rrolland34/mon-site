import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswerSmart } from '../core/correcteur.js';
import { parseAnswer } from '../core/answerParser.js';
import { readProofRational } from '../core/proofRational.js';
import { evaluateCurrentAnswer } from '../core/answerEvaluation.js';
import { storeAnswerForCorrections } from '../core/answerHistory.js';

const unicode = value => value.replaceAll('-', '−');
const cases = [
  ['entier', {type:'integer'}, '-7', '-7', ['-8','-7,0','-7 cm']],
  ['décimal', {type:'decimal'}, '-2,5', '-2,5', ['-2,6','-5/2']],
  ['fraction', {type:'fraction'}, '-3/4', '-6/8', ['-3/0','-0,75']],
  ['fraction irréductible', {type:'fraction',irreducible:true}, '-3/4', '-3/4', ['-6/8']],
  ['coordonnées', {type:'coordinates',valueRule:{type:'integer'}}, '(-2;3)', '(-2;3)', ['(-3;2)','(-2,0;3)']],
  ['expression', {type:'algebra',form:'equivalent'}, '3x-5', '3x-5', ['3x-6']],
  ['expression réduite', {type:'algebra',form:'developedAndReduced'}, '-5a-13', '-5a-13', ['-5a-12','-5a-12-1']],
  ['équation', {type:'symbolicExact'}, 'x=-7', 'x=-7', ['x=-8','-7']],
  ['exposant négatif', {type:'power',expectedBase:10,expectedValue:0.01}, '10^-2', '10^{-2}', ['10^-3','0,01','100^-1']],
  ['écriture scientifique', {type:'scientificNotation',expectedValue:.00647}, '6,47*10^-3', '6,47*10^-3', ['6,47*10^-4','64,7*10^-4','0,00647']],
  ['unité requise', {type:'valueWithUnit',requiredUnit:'°',valueRule:{type:'integer'}}, '-7', '-7°', ['-7','-7 cm']]
];

for (const [label, answerRule, answer, accepted, rejected] of cases) test(label + ' : mêmes verdicts et retours', () => {
  const evaluate = userInput => checkAnswerSmart({userInput,validAnswers:[answer],answerRule});
  for (const [value, correct] of [[accepted,true], ...rejected.map(value => [value,false])]) {
    const ascii = evaluate(value);
    assert.equal(ascii.correct,correct,value);
    assert.deepEqual(evaluate(unicode(value)),ascii,value);
  }
});

test('analyses communes : signe dans une fraction ou un exposant, tirets exclus', () => {
  assert.deepEqual(parseAnswer('−3/4'),parseAnswer('-3/4'));
  assert.deepEqual(readProofRational('−10^−3'),readProofRational('-10^-3'));
  for (const dash of ['–','—']) {
    assert.equal(parseAnswer(dash+'7').valid,false);
    assert.equal(readProofRational(dash+'7'),null);
  }
});

test('réponse à plusieurs champs : normalisation pour la règle de groupe, saisie originale dans l’historique', t => {
  const values = ['−2','3'];
  const originalDocument = globalThis.document;
  t.after(() => { if (originalDocument === undefined) delete globalThis.document; else globalThis.document = originalDocument; });
  globalThis.document = {querySelectorAll:() => values.map(value => ({value}))};
  const currentQuestion = {
    question:'Coordonnées', answers:['-2','3'],
    answerFields:[{answer:'-2',answerRule:{type:'integer'}},{answer:'3',answerRule:{type:'integer'}}],
    answerFieldsRule:{type:'custom',validate:({userInput}) => ({valid:userInput.join(';') === '-2;3'})}
  };
  const result = evaluateCurrentAnswer({question:currentQuestion,answerMode:'direct'});
  assert.equal(result.isCorrect,true);
  const userAnswers = [];
  storeAnswerForCorrections({presentationMode:'slideshow',userAnswers,currentQuestion,answerMode:'direct',...result});
  assert.deepEqual(userAnswers[0].userAnswer,values);
});
