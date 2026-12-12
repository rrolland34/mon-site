import { createStudentIdentity, createResponseSpace } from "./exportStudentWriting.js";
// core/export/exportEvaluationContent.js

import { getDisplayAnswer } from "../answerDisplay.js";
import { resolveForcedQcm } from "../mixedMode.js";
import { correctionHtml } from '../correctionColors.js';

import {
  formatQCMAnswer
} from "../qcm.js";

import {
  getCorrectQCMAnswer
} from "../answerEvaluation.js";

import {
  formatExportAnswer
} from "./exportAnswerFormatting.js";

// Sans répartition exploitable, conserver le repli historique du générateur.
export function getQuestionAnswerMode(answerMode, questionAnswerModes, index, question) {
  const forcedMode = resolveForcedQcm(question);
  if (forcedMode) return forcedMode;
  const mode = questionAnswerModes?.[index];
  const resolved = answerMode === "mixed" && (mode === "direct" || mode === "qcm" || mode === "point")
    ? mode
    : answerMode;
  // Contrat explicite de la seule série de repérage ; repli historique ailleurs.
  if (!question?.exportCartesianFigure) return resolved;
  const cartesianMode = resolved === "mixed" ? "direct" : resolved;
  return question.answerMode === "point" && cartesianMode === "direct" ? "point" : cartesianMode;
}

export function createEvaluationStatement({
  exercice,
  answerMode = "direct",
  questionAnswerModes
}) {
  const studentIdentity = createStudentIdentity();

  const questionsContent =
    exercice.questions
      .map(
      (
        question,
        index
      ) => {
        const questionAnswerMode = getQuestionAnswerMode(answerMode, questionAnswerModes, index, question);
        const questionText =
          typeof question.question ===
          "string"

            ? question.question

            : (
                question.question?.[
                  questionAnswerMode
                ] ??
                question.question?.direct ??
                question.question?.qcm ??
                question.question?.point ??
                ""
              );

          const qcmContent =
            questionAnswerMode === "qcm" &&
            Array.isArray(
              question.possible_answers
            )
              ? `
                  <div class="archive-qcm">
                    ${(resolveForcedQcm(question) ? question.qcmAnswersOrder ?? question.possible_answers : question.possible_answers)
                      .map(
                        (
                          answer,
                          answerIndex
                        ) => {
                          const displayedQCMAnswer =
                            formatQCMAnswer(
                              answer,
                              question
                            );

                          return `
                            <div>
                              ${String.fromCharCode(
                                65 + answerIndex
                              )}.
                              ${displayedQCMAnswer}
                            </div>
                          `;
                        }
                      )
                      .join("")}
                  </div>
                `
              : "";

            const answerLines =
              Number.isInteger(
                question.exportAnswerLines
              ) &&
              question.exportAnswerLines > 0
                ? question.exportAnswerLines
                : 1;

            const answerSpace =
              questionAnswerMode === "direct" && !question.answerCheckboxes
                ? createResponseSpace(answerLines)
                : "";

        return `
          <section class="evaluation-question"${question.exportCartesianFigure ? ` data-question-index="${index}"` : ""}>
            <h2>
              Question ${index + 1}
            </h2>

            <div>
              ${questionText}
            </div>

            ${qcmContent}

            ${answerSpace}
          </section>
        `;
      }
    )
    .join("");

  return `
    ${studentIdentity}
    ${questionsContent}
  `;
}


export function createEvaluationWithCorrection({
  exercice,
  answerMode = "direct",
  questionAnswerModes
}) {
  return exercice.questions
    .map(
      (
        question,
        index
      ) => {
        const questionAnswerMode = getQuestionAnswerMode(answerMode, questionAnswerModes, index, question);
        const questionText =
          typeof question.question ===
          "string"

            ? question.question

            : (
                question.question?.[
                  questionAnswerMode
                ] ??
                question.question?.direct ??
                question.question?.qcm ??
                question.question?.point ??
                ""
              );

        const qcmContent =
          questionAnswerMode === "qcm" &&
          Array.isArray(
            question.possible_answers
          )
            ? `
                <div class="archive-qcm">
                    ${(resolveForcedQcm(question) ? question.qcmAnswersOrder ?? question.possible_answers : question.possible_answers)
                    .map(
                      (
                        answer,
                        answerIndex
                      ) => {
                        const displayedQCMAnswer =
                          formatQCMAnswer(
                            answer,
                            question
                          );

                        return `
                          <div>
                            ${String.fromCharCode(
                              65 + answerIndex
                            )}.
                            ${displayedQCMAnswer}
                          </div>
                        `;
                      }
                    )
                    .join("")}
                </div>
              `
            : "";

        const modeCorrection = question.display_answer && typeof question.display_answer === "object"
          ? getDisplayAnswer(question, questionAnswerMode) : null;
        const scratchCorrection = question.progressiveCorrection?.kind === "scratch" && typeof question.display_answer === "string";
        const rawAnswer =
          modeCorrection ?? (scratchCorrection ? question.display_answer : questionAnswerMode === "qcm"
            ? (
                getCorrectQCMAnswer({
                  question
                }) ??
                ""
              )
            : (
                question.display_answer ??
                question.answers?.[0] ??
                ""
              ));

        const graphicalAnswer = question.exportCartesianFigure && question.answerPoint
          ? `${question.answerPoint.name}(${question.answerPoint.x};${question.answerPoint.y})` : null;
        const displayedAnswer = graphicalAnswer !== null ? formatExportAnswer(graphicalAnswer) :
          (modeCorrection !== null || scratchCorrection) ? formatExportAnswer(rawAnswer) : questionAnswerMode === "qcm"
            ? correctionHtml(formatQCMAnswer(
                rawAnswer,
                question
              ), { target: 'export' })
            : questionAnswerMode === "point"
              ? ""
              : formatExportAnswer(
                  rawAnswer
                );

        return `
          <section class="evaluation-question"${question.exportCartesianFigure ? ` data-question-index="${index}"` : ""}>
            <h2>
              Question ${index + 1}
            </h2>

            <div>
              ${questionText}
            </div>

            ${qcmContent}

            <div class="evaluation-answer">
              ${exercice.correctionMode === "answer-only" ? "" : "Réponse :"}
              ${displayedAnswer}
            </div>
          </section>
        `;
      }
    )
    .join("");
}
