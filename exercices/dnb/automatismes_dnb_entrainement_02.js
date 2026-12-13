import { melangerTableau } from '../../core/tableaux.js';
import { createSupplementaryAngleQuestion } from '../generators/supplementaryAngle.js';
import { createClassPercentageQuestion } from '../generators/classPercentage.js';
import { createDivisibilityGenerator } from '../generators/divisibilityCriteria.js';
import { createMarbleProbabilityQuestion } from '../generators/dnbProfessionalTrainingQuestions.js';
import { createFractionMultiplicationQuestion } from '../generators/fractionMultiplication.js';
import { createQuadraticEvaluationQuestion } from '../generators/quadraticEvaluation.js';
import { createPythagorasEqualityQuestion } from '../generators/pythagorasEquality.js';
import { createCubeVolumeQuestion } from '../generators/cubeVolume.js';
import { createScratchSquareProductQuestion } from '../generators/scratchSquareProduct.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';

const divisibility = createDivisibilityGenerator({ divisors: [2, 3, 5, 9], minDigits: 4, maxDigits: 6 });
const urnCounts = [[2, 3, 4], [3, 4, 8], [2, 4, 6], [3, 5, 7], [2, 3, 5], [2, 5, 5]];
const urn = {
  container: 'Une urne opaque', singular: 'boule', colors: ['blanche', 'jaune', 'rouge'],
  present: html => remediationMathPresentation(html.replaceAll('&nbsp;', '\u00a0'))
};
const generators = [
  createSupplementaryAngleQuestion, createClassPercentageQuestion, divisibility,
  random => createMarbleProbabilityQuestion(random, urnCounts, urn),
  random => createFractionMultiplicationQuestion(random, { excludeUnitFractions: true }),
  createQuadraticEvaluationQuestion,
  createPythagorasEqualityQuestion, createCubeVolumeQuestion, createScratchSquareProductQuestion
];

const trainingStyles = `<style>
  .dnb-general-training-two { min-width:0; width:100%; overflow-wrap:break-word; }
  .dnb-training-triangle svg { display:block; width:min(100%, 300px); height:auto; margin:auto; }
  .dnb-training-scratch { width:fit-content; max-width:100%; margin:auto; }
  .dnb-training-scratch svg,
  body:has(.dnb-general-training-two) .scratch-reasoning-program svg { display:block; max-width:100%; height:auto; }
  body:has(.dnb-general-training-two) .correction-text,
  body:has(.dnb-general-training-two) .step-correction-content { color:var(--correction-red); }
  .flash-reader:has(#feedback .dnb-pythagoras-hypotenuse) #question [data-triangle-side="hypotenuse"],
  .flash-reader:has(#feedback .dnb-pythagoras-equality) #question [data-triangle-side] {
    stroke:var(--correction-red); stroke-width:6;
  }
  .dnb-general-training-two .answer-checkboxes {
    display:flex; flex-wrap:wrap; justify-content:center; gap:10px clamp(18px, 7vw, 48px);
    min-inline-size:0; border:0; padding:0; margin:4px auto;
  }
  .dnb-general-training-two .answer-checkboxes label {
    display:inline-flex; align-items:center; gap:0.38em; white-space:nowrap; cursor:pointer;
  }
  .dnb-general-training-two .answer-checkboxes:disabled label { cursor:default; }
  .flash-reader .dnb-general-training-two .answer-checkboxes label mjx-container {
    font-size:clamp(0.9rem, 0.55em, 1.35rem) !important;
  }
  .dnb-general-training-two .answer-checkboxes input {
    appearance:none; display:grid; place-items:center; flex:none; margin:0;
    inline-size:max(22px, 0.9em); block-size:max(22px, 0.9em);
    border:2px solid currentColor; border-radius:0; color:inherit; opacity:1;
  }
  .dnb-general-training-two .answer-checkboxes input:checked::after {
    content:""; inline-size:0.48em; block-size:0.28em;
    border:solid currentColor; border-width:0 0 2px 2px;
    transform:translateY(-0.08em) rotate(-45deg);
  }
  .dnb-general-training-two .answer-checkboxes input:focus-visible {
    outline:2px solid currentColor; outline-offset:3px;
  }
  @media (max-width:650px) {
    .flash-reader .dnb-general-training-two { font-size:clamp(1.15rem, 5.5vw, 1.45rem); }
    .flash-reader:has(.dnb-general-training-two) :is(#qcm-buttons, #feedback) { font-size:clamp(1rem, 5vw, 1.4rem); }
    .flash-reader:has(.dnb-general-training-two) #feedback .fraction-calculation {
      display:inline-block; font-size:clamp(0.9rem, 4.65vw, 1.4rem); white-space:nowrap;
    }
    .flash-reader:has(.dnb-general-training-two) #feedback .quadratic-calculation {
      display:block; font-size:clamp(0.75rem, 3.8vw, 1.4rem); text-align:center;
    }
    .flash-reader #feedback .quadratic-calculation mjx-assistive-mml {
      max-inline-size:1px; max-block-size:1px; overflow:hidden;
    }
    body:has(.dnb-general-training-two) .scratch-reasoning-layout { grid-template-columns:minmax(0, 1fr); }
  }
</style>`;

const evaluationPrintStyles = `
  @media print {
    @page dnb-general-training-two { size:A4; margin:10mm 14mm; }
    body { page:dnb-general-training-two; line-height:1.26; }
    body > .evaluation-header { margin-bottom:12px; padding-bottom:6px; }
    .evaluation-student-identity { margin-bottom:12px; }
    .evaluation-question { display:flow-root; break-inside:avoid-page; margin-bottom:8px; }
    .evaluation-question:has(.dnb-general-training-two-page-two) { break-before:page; }
    .evaluation-question h2 { margin-bottom:4px; }
    .evaluation-question p { margin:0 0 3px; }
    .evaluation-question .archive-qcm {
      display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:4px 10px; margin:5px 0;
    }
    .evaluation-question .archive-qcm > div { margin:0; }
    .evaluation-question:has(.dnb-training-triangle) {
      display:grid; grid-template-columns:minmax(0, 1fr) 165px; column-gap:12px;
    }
    .evaluation-question:has(.dnb-training-triangle) > h2 { grid-column:1 / -1; grid-row:1; }
    .evaluation-question > div:has(.dnb-training-triangle),
    .evaluation-question .dnb-general-training-two:has(.dnb-training-triangle),
    .evaluation-question .dnb-general-training-two:has(.dnb-training-triangle) > div,
    .evaluation-question .question-with-figure:has(.dnb-training-triangle) { display:contents; }
    .evaluation-question .dnb-general-training-two:has(.dnb-training-triangle) p { grid-column:1; grid-row:2; }
    .evaluation-question:has(.dnb-training-triangle) .archive-qcm {
      grid-column:1; grid-row:3; grid-template-columns:repeat(2, minmax(0, 1fr));
    }
    .evaluation-question:has(.dnb-training-triangle) :is(.evaluation-answer, .evaluation-response-space) {
      grid-column:1; grid-row:4;
    }
    .evaluation-question .dnb-training-triangle {
      grid-column:2; grid-row:2 / 5; align-self:center;
    }
    .evaluation-question .dnb-training-triangle svg { width:100%; height:140px; }
    .evaluation-question .dnb-training-scratch svg { width:285px; max-width:100%; }
    .evaluation-question .answer-checkboxes { justify-content:flex-start; gap:24px; margin:5px 0; }
    .evaluation-question .answer-checkboxes input {
      inline-size:5mm; block-size:5mm; border:1.5px solid #111; background:white;
    }
    .evaluation-question .evaluation-answer, .evaluation-question .evaluation-response-space { margin-top:5px; }
    .evaluation-question .evaluation-response-row { margin-top:4px; }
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
  const items = generators.map((generate, i) => ({ ...generate(random), id: `q${i + 1}` }));
  const short = melangerTableau(items.filter((_, i) => ![2, 6, 8].includes(i)), random);
  const first = melangerTableau([items[6], ...short.slice(0, 4)], random);
  const second = melangerTableau([items[2], items[8], ...short.slice(4)], random);
  const questions = [...first, ...second].map((item, index) => {
    const pageTwo = index === first.length ? ' dnb-general-training-two-page-two' : '';
    const wrap = html => `${trainingStyles}<div class="dnb-general-training-two${pageTwo}">${html}</div>`;
    const question = typeof item.question === 'string' ? wrap(item.question)
      : Object.fromEntries(Object.entries(item.question).map(([mode, html]) => [mode, wrap(html)]));
    const renderResponseCorrection = item.renderResponseCorrection ??
      (() => `<div class="explanation correction-text">${item.display_answer.direct}</div>`);
    return { ...item, question, renderResponseCorrection };
  });
  return { questions, mixedRandom: random };
}

export default {
  title: 'Entraînement n° 2',
  series: 'Générale',
  training: true,
  questionCapacity: 9,
  shuffle: false,
  preserveQcmOrder: true,
  correctionMode: 'progressive',
  correctionLabel: 'Réponse :',
  archivePrintStyles: evaluationPrintStyles,
  evaluationPrintStyles,
  drawSession
};
