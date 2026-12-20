import { evaluationResult, cumulativeResult } from "./evaluationResult.js";
// core/answerEvaluation.js
import { evaluateAnswerCheckboxes } from "./answerCheckboxes.js";

import {
  checkAnswerSmart
} from "./correcteur.js";

import {
  normalizeQCMLatex
} from "./validators/qcmLatexNormalizer.js";

function absent(value) {
  return value == null || value === "";
}

// Seule la frontière du lecteur récupère les incidents inattendus.
function evaluateSafely(options) {
  try {
    return checkAnswerSmart(options);
  } catch (error) {
    console.error("Incident du correcteur", error);
    return evaluationResult({ status: "indeterminate", diagnostic: {
      kind: "exception", name: error?.name, message: error?.message ?? String(error)
    } });
  }
}

export function evaluateCurrentAnswer({ question, answerMode, selectedQCMAnswer, selectedCartesianPoint }) {
  const fields = answerMode === "direct" && Array.isArray(question.answerFields) && question.answerFields.length > 0;
  const point = answerMode === "point" || (answerMode === "qcm" && Array.isArray(question.qcmPoints));
  let rawAnswer, evaluation;
  if (question.answerCheckboxes) {
    evaluation = evaluateAnswerCheckboxes(question.answerCheckboxes, document.querySelector("#question .answer-checkboxes"));
    rawAnswer = evaluation.userAnswer;
  } else if (point) {
    rawAnswer = answerMode === "point" ? selectedCartesianPoint : selectedQCMAnswer;
    const expected = question.answerPoint;
    const correct = rawAnswer != null && rawAnswer.x === expected.x && rawAnswer.y === expected.y;
    evaluation = { userAnswer: rawAnswer, validAnswers: [expected], correctAnswer: expected,
      result: { correct, feedback: correct ? "" : rawAnswer != null ? "Réponse incorrecte !" :
        answerMode === "point" ? "Aucun point n'a été placé." : "Aucun point n'a été sélectionné." } };
  } else {
    rawAnswer = fields ? Array.from(document.querySelectorAll(".multi-answer-input"), input => input.value)
      : answerMode === "direct" ? document.getElementById("user-answer").value : selectedQCMAnswer;
    const input = fields ? rawAnswer.map(value => value.trim()) :
      answerMode === "direct" ? rawAnswer.trim() : normalizeQCMLatex(rawAnswer);
    evaluation = evaluateInput(question, answerMode, input);
  }
  const values = Array.isArray(evaluation.userAnswer) ? evaluation.userAnswer : [evaluation.userAnswer];
  // Certaines interactions (aiguilles) valident un état graphique hors du champ texte.
  const validated = evaluationResult(evaluation.result);
  const empty = values.every(absent) && !(validated.status === "correct" && !question.answerCheckboxes);
  const submission = empty ? "absent" : values.some(absent) && fields ? "partial" : "submitted";
  const result = empty && validated.status !== "incorrect"
    ? evaluationResult({ correct: false, feedback: "", validation: validated }) : validated;
  return { ...evaluation, rawAnswer, submission, result, isCorrect: result.status === "correct" };
}

function evaluateInput(question, answerMode, userAnswer) {
  const validAnswers =
    answerMode === "qcm" &&
    question.qcmAnswer !== undefined
      ? [question.qcmAnswer]
      : (
          answerMode === "direct" &&
          Array.isArray(question.answerFields)
            ? question.answerFields.map(
                field => field.answer
              )
            : question.answers
        );

  const qcmCompatibleRules = [
    "custom",
    "integerSet",
    "calculationExpression",
    "probability",
    "length",
    "lengthUnit",
    "area",
    "areaUnit",
    "volume",
    "volumeUnit",
    "speed",
    "duration",
    "multipleOf",
    "divisorOf",
    "symbolicExact",
    "valueWithUnit",
    "thalesRelation",
    "ratioComparison",
    "coordinates",
    "power",
    "repeatedProduct",
    "scientificNotation",
    "algebra",
    "canonicalDecimal",
    "canonicalDecimalFraction",
    "simplifiedValue",
    "integer",
    "decimal",
    "fraction",
    "decimalFraction",
    "percentage",
    "integerPlusDecimalFraction",
    "expandedDecimalFraction"
  ];

  const resolvedAnswerRule =
    answerMode === "qcm"
      ? (
          question.qcmAnswerRule ??
          question.answerRule ??
          null
        )
      : (
          question.answerRule ??
          null
        );

  const shouldUseAnswerRule =
    answerMode === "direct" ||
    qcmCompatibleRules.includes(
      resolvedAnswerRule?.type
    );

  if (
    answerMode === "direct" &&
    Array.isArray(question.answerFields) &&
    question.answerFields.length > 0
  ) {
    const fieldResults =
      question.answerFields.map(
        (field, index) =>
          absent(userAnswer[index]) ? evaluationResult({ correct: false }) : evaluateSafely({
            userInput:
              userAnswer[index],

            validAnswers: [
              field.answer
            ],

            answerRule:
              field.answerRule ?? null
          })
      );

    // Certaines réponses doivent aussi être vérifiées ensemble (paire de rotations).
    const groupResult = question.answerFieldsRule
      ? evaluateSafely({
          userInput: userAnswer,
          validAnswers,
          answerRule: question.answerFieldsRule
        })
      : null;

    return { userAnswer, validAnswers, correctAnswer: validAnswers,
      result: cumulativeResult(fieldResults, groupResult) };
  }

  const customInteraction = answerMode === "direct" && resolvedAnswerRule?.type === "custom";
  const result = absent(userAnswer) && !customInteraction
    ? evaluationResult({ correct: false })
    : evaluateSafely({
      userInput: userAnswer,
      validAnswers: answerMode === "qcm" && resolvedAnswerRule?.type === "symbolicExact"
        ? validAnswers?.map(normalizeQCMLatex)
        : validAnswers,

      answerRule:
        shouldUseAnswerRule
          ? resolvedAnswerRule
          : null
    });

  return { userAnswer, validAnswers, result, correctAnswer: validAnswers?.[0] };
}

export function getCorrectQCMAnswer({ question, evaluation }) {
  const options = question.qcmAnswersOrder ?? question.possible_answers ?? [];
  // Certains corrigés imprimés disposent uniquement d’une référence QCM explicite.
  if (!options.length && !question.qcmAnswerRule && !question.answerRule) return question.qcmAnswer ?? null;
  for (const option of options) {
    const input = normalizeQCMLatex(option);
    const result = evaluation && input === evaluation.userAnswer
      ? evaluation.result : evaluateInput(question, "qcm", input).result;
    if (result.status === "correct") return option;
  }
  return null;
}
