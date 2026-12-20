import { invoiceResponseCorrection } from "../exercices/spreadsheetPresentation.js";
import { createInvoice, createInvoiceQuestion } from "../exercices/tableur_factures.js";
import { createEvaluationContent } from "../core/export/exportContent.js";
import test from "node:test";
import assert from "node:assert/strict";
import { checkAnswerSmart } from "../core/correcteur.js";
import { evaluationResult } from "../core/evaluationResult.js";
import { evaluateCurrentAnswer, getCorrectQCMAnswer } from "../core/answerEvaluation.js";
import { recordEvaluation, sessionScore } from "../core/sessionScore.js";
import { storeAnswerForCorrections } from "../core/answerHistory.js";

const custom = status => ({ type: "custom", validate: () => ({ status }) });
const evaluate = (question, selectedQCMAnswer = 0) =>
  evaluateCurrentAnswer({ question, selectedQCMAnswer, answerMode: "qcm" });

test("contrats incompatibles et exception visible à la frontière du lecteur", t => {
  for (const bad of [null, {}, {valid: 1}, {status: "other"}, {correct:true, valid:false},
    {valid:true, indeterminate:true}, {correct:true, status:"incorrect"}]) {
    assert.throws(() => evaluationResult(bad), TypeError);
  }
  const answerRule = { type: "custom", validate() { throw Error("incident"); } };
  assert.throws(() => checkAnswerSmart({ validAnswers:[1], userInput:"x", answerRule }), /incident/);
  const log = t.mock.method(console, "error", () => {});
  const {result} = evaluate({ answers:[1], answerRule });
  assert.equal(result.status, "indeterminate");
  assert.equal(result.diagnostic.kind, "exception");
  assert.equal(log.mock.callCount(), 1);
});

test("configurations invalides et limite de recherche", () => {
  for (const answerRule of [{type:"integerSet",expectedValues:[]}, {type:"calculationExpression",patterns:[]},
    {type:"custom"}]) {
    const {result} = evaluate({ answers:[1], answerRule }, "1");
    assert.equal(result.status, "indeterminate");
    assert.equal(result.diagnostic.kind, "configuration");
  }
  const invalid = checkAnswerSmart({validAnswers:["2x+2"], userInput:"2(x+1)",
    answerRule:{type:"algebra", requireFullyFactorized:true, factorSearch:{maxWork:0}}});
  assert.equal(invalid.diagnostic.kind, "configuration");
  assert.equal(invalid.status, "indeterminate");
  const result = checkAnswerSmart({validAnswers:["12x²-27"], userInput:"3(4x²-9)",
    answerRule:{type:"algebra", requireFullyFactorized:true, factorSearch:{maxWork:1}}});
  assert.equal(result.diagnostic.kind, "search-limit");
  assert.deepEqual(result.facts, { equivalent:true, requiredForm:"indeterminate" });
});

test("QCM spécifique, zéro, diagnostic conservé, référence indépendante sans repli", () => {
  const calls = [];
  const diagnostic = { code:"LIMIT", detail:{ depth:3 } };
  const question = { answers:[0], answerRule:custom("correct"), qcmAnswerRule:{
    type:"custom", validate({userInput}) {
      calls.push(userInput);
      return {valid:false, indeterminate:true, diagnostic, facts:{ equivalent:true }, showCorrectAnswer:false};
    }
  }, possible_answers:[0,1] };
  const evaluation = evaluate(question);
  assert.equal(evaluation.submission,"submitted");
  assert.equal(evaluation.result.showCorrectAnswer,false);
  assert.equal(getCorrectQCMAnswer({question,evaluation}),null);
  assert.deepEqual(calls,[0,1]);
  const entries = [];
  const entry = recordEvaluation(entries,0,evaluation,"timeout","qcm");
  assert.equal(recordEvaluation(entries,0,evaluate({answers:[0]}),"submit","qcm"),entry);
  assert.equal(entry.diagnostic,diagnostic);
  assert.equal(entry.rawAnswer,0);
  assert.equal(entry.trigger,"timeout");
  const userAnswers = [];
  storeAnswerForCorrections({entry,presentationMode:"slideshow",currentQuestion:question,userAnswers,userAnswer:0});
  assert.equal(userAnswers[0].userAnswer,0);
  assert.equal(userAnswers[0].correctQCMAnswer,null);
  assert.equal(userAnswers[0].result,evaluation.result);
});

test("deux champs et groupe, toutes les combinaisons et absence partielle", t => {
  const values = [" 2 ", "3"];
  const before = globalThis.document;
  t.after(() => { globalThis.document = before; });
  globalThis.document = { querySelectorAll: () => values.map(value => ({value})) };
  const statuses = ["correct","incorrect","indeterminate"];
  const run = (a,b,g) => evaluateCurrentAnswer({answerMode:"direct",question:{
    answerFields:[a,b].map(status => ({answer:"2",answerRule:custom(status)})),answerFieldsRule:custom(g)
  }});
  for (const a of statuses) for (const b of statuses) for (const g of statuses) {
    const {result,rawAnswer,userAnswer} = run(a,b,g);
    assert.deepEqual(rawAnswer,values);
    assert.deepEqual(userAnswer,["2","3"]);
    assert.deepEqual(result.fieldResults.map(r => r.status),[a,b]);
    assert.equal(result.groupResult.status,g);
    const all = [a,b,g];
    assert.equal(result.status, all.includes("incorrect") ? "incorrect" :
      all.includes("indeterminate") ? "indeterminate" : "correct");
  }
  values[1] = "";
  const partial = run("indeterminate","correct","correct");
  assert.equal(partial.submission,"partial");
  assert.equal(partial.result.status,"incorrect");
});

test("cases, placement de points, absence et bilan historique", t => {
  const before = globalThis.document;
  t.after(() => { globalThis.document = before; });
  globalThis.document = {querySelector:()=>({querySelectorAll:()=>[{value:"A"}]})};
  assert.equal(evaluate({answerCheckboxes:["A"]}).result.status,"correct");
  const point = {x:0,y:0};
  assert.equal(evaluate({qcmPoints:[point],answerPoint:point},point).result.status,"correct");
  assert.equal(evaluateCurrentAnswer({answerMode:"point",question:{answerPoint:point},
    selectedCartesianPoint:null}).submission,"absent");
  for (const [score,excluded,d] of [[3,0,5],[3,1,4],[4,1,4],[0,5,0]]) {
    const entries = [];
    for (let i=0;i<excluded;i++) recordEvaluation(entries,i,{result:{status:"indeterminate"}},"submit","direct");
    assert.deepEqual(sessionScore(score,5,entries),{score:d ? score : null,questionCount:5,excluded,denominator:d});
  }
  assert.equal(sessionScore(2,5).score,2);
  assert.equal(sessionScore(2,5,[{isCorrect:false}]).denominator,5);
});

test("facture, diagnostic initial et confidentialité de l’Archive", () => {
  const invoice = createInvoice(1, () => 0);
  const question = createInvoiceQuestion(invoice, invoice.targets[0], () => 0);
  const userInput = "=B2+C2";
  const result = checkAnswerSmart({ userInput, validAnswers:question.answers, answerRule:question.answerRule });
  assert.equal(result.status, "incorrect");
  const reference = question.display_answer.direct;
  assert.equal(invoiceResponseCorrection(reference, result),
    question.renderResponseCorrection({isCorrect:false,isNotAnswered:false,userAnswer:userInput,answerMode:"direct"}));
  assert.equal(invoiceResponseCorrection(reference, {status:"indeterminate",feedback:"secret"}),reference);
  const history = {question:"Q", correctAnswer:"1", answerMode:"direct"};
  const archive = entry => createEvaluationContent({userAnswers:[entry]});
  assert.equal(archive(history),archive({...history, rawAnswer:"secret",normalizedAnswer:"secret",
    userAnswer:"secret",diagnostic:{code:"secret"},result}));
});
