import { melangerTableau } from '../../core/tableaux.js';
import {
  createCoordinateReadingQuestion, createUsualFractionQuestion, createFourNoteMedianQuestion,
  createLargeIntegerScientificQuestion, createMarbleProbabilityQuestion, createPythagorasClassificationQuestion,
  createLitreConversionQuestion, createMotorwayDistanceQuestion, createScratchSquareQuestion
} from '../generators/dnbProfessionalTrainingQuestions.js';

const trainingStyles = `<style>
  .dnb-pro-question { min-width:0; width:100%; }
  .dnb-pro-question .cartesian-plane { display:block; width:min(100%, 320px) !important; height:auto; margin:auto; }
  .dnb-pro-question .cartesian-plane text[font-size="12"] { font-size:26px; }
  .dnb-pro-question .cartesian-plane text[text-anchor="middle"] { transform:translateY(9px); }
  .dnb-pro-question .cartesian-plane text[text-anchor="end"] { transform:translate(-6px, 4px); }
  .dnb-pro-question .selected-cartesian-point text { font-size:30px; transform:translate(4px, -2px); }
  .dnb-pro-scratch { width:fit-content; max-width:100%; margin:6px auto; }
  .dnb-pro-scratch pre { margin:0; }
  .dnb-pro-scratch svg,
  body:has(.dnb-pro-question) .scratch-reasoning-program svg { display:block; max-width:100%; height:auto; }
  .dnb-pro-correction,
  body:has(.dnb-pro-question) .scratch-reasoning-text .step-correction-content { color:#FF8A80; }
  body:has(.dnb-pro-question) .scratch-reasoning-layout {
    display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);
    align-items:start; gap:16px;
  }
  body:has(.dnb-pro-question) .scratch-reasoning-program { max-width:400px; margin:auto; }
  @media (max-width:650px) {
    body:has(.dnb-pro-question) .scratch-reasoning-layout { grid-template-columns:minmax(0, 1fr); }
    .flash-reader .dnb-pro-question { font-size:clamp(1.25rem, 6vw, 1.5rem); }
    .flash-reader:has(.dnb-pro-question) #feedback { font-size:clamp(1.125rem, 5.5vw, 1.375rem); }
  }
</style>`;

const evaluationPrintStyles = `
  @media print {
    @page dnb-professional-training { size:A4; margin:10mm 14mm; }
    body { page:dnb-professional-training; line-height:1.24; }
    body > .evaluation-header { margin-bottom:12px; padding-bottom:6px; }
    .evaluation-student-identity { margin-bottom:14px; }
    .evaluation-question { display:flow-root; break-inside:avoid-page; margin-bottom:8px; }
    .evaluation-question:has(.dnb-pro-page-two) { break-before:page; }
    .evaluation-question h2 { margin-bottom:4px; }
    .evaluation-question p { margin:0 0 3px; }
    .evaluation-question .archive-qcm {
      display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:4px 10px; margin:5px 0;
    }
    .evaluation-question:has(.dnb-pro-q1) .archive-qcm,
    .evaluation-question:has(.dnb-pro-q6) .archive-qcm,
    .evaluation-question.export-scratch-compact .archive-qcm { grid-template-columns:repeat(2, minmax(0, 1fr)); }
    .evaluation-question .archive-qcm > div { margin:0; }
    .evaluation-question .evaluation-answer, .evaluation-question .evaluation-response-space { margin-top:5px; }
    .evaluation-question .evaluation-response-row { margin-top:4px; }
    /* Le repère accompagne aussi les questions courtes qui suivent. */
    .evaluation-question:has(.dnb-pro-q1) { display:block; }
    .evaluation-question:has(.dnb-pro-q1) .question-display {
      float:right; margin:0 0 0 12px;
    }
    .evaluation-question:has(.dnb-pro-q1) .cartesian-plane { width:230px !important; }
    .evaluation-question:has(.dnb-pro-q1) :is(.archive-qcm, .evaluation-response-space, .evaluation-answer) {
      overflow:hidden;
    }
  }
`;

function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function drawSession(seed) {
  const random = createRandom(seed ?? globalThis.crypto.getRandomValues(new Uint32Array(1))[0]);
  const coordinate = createCoordinateReadingQuestion(random);
  const short = melangerTableau([
    createUsualFractionQuestion, createFourNoteMedianQuestion, createLitreConversionQuestion
  ].map(build => build(random)), random);
  const calculations = melangerTableau([
    createLargeIntegerScientificQuestion(random), createMotorwayDistanceQuestion(random)
  ], random);
  const probability = createMarbleProbabilityQuestion(random);
  const pythagoras = createPythagorasClassificationQuestion(random);
  const scratch = createScratchSquareQuestion(random);
  // La page du repère accueille cinq questions et l’en-tête. Le corrigé
  // de Pythagore reste sur la seconde page, avec un seul des deux calculs.
  const first = [coordinate, ...melangerTableau([probability, calculations[0], ...short.slice(0, 2)], random)];
  const second = melangerTableau([scratch, pythagoras, calculations[1], short[2]], random);
  const questions = [...first, ...second].map((item, index) => {
    const startPageTwo = index === first.length ? ' dnb-pro-page-two' : '';
    const wrap = html => `${trainingStyles}<div class="dnb-pro-question dnb-pro-${item.id}${startPageTwo}">${html}</div>`;
    const question = typeof item.question === 'string' ? wrap(item.question)
      : Object.fromEntries(Object.entries(item.question).map(([mode, html]) => [mode, wrap(html)]));
    return { ...item, question };
  });
  return { questions, mixedRandom: random };
}

export default {
  title: 'Entraînement n° 1',
  series: 'Professionnelle',
  training: true,
  questionCapacity: 9,
  shuffle: false,
  preserveQcmOrder: true,
  correctionMode: 'progressive',
  evaluationPrintStyles,
  drawSession
};
