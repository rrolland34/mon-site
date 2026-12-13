import { createCartesianPlaneSVG } from './cartesianPlaneFigure.js';

export function poolFigure(xStep, yStep, corrected = false) {
  const duration = 26 * xStep / 5;
  const svg = createCartesianPlaneSVG({
    width: 550, height: 240,
    padding: { left: 27, right: 12, top: 10, bottom: 12 },
    range: { xMin: -0.4 * xStep, xMax: 6.6 * xStep, yMin: -0.4 * yStep, yMax: 2.4 * yStep },
    axes: { x: { show: true, step: xStep, strokeWidth: 2 }, y: { show: true, step: yStep, strokeWidth: 2 } },
    grid: {
      main: { show: true, xStep, yStep, strokeWidth: 0.8, opacity: 0.5 },
      sub: { show: true, xStep: xStep / 5, yStep: yStep / 5, strokeWidth: 0.5, opacity: 0.27 }
    },
    polylines: [{ points: [[-0.4 * xStep, 1.316 * yStep], [duration, 0], [6.6 * xStep, -0.329 * yStep]], strokeWidth: 2.5 }],
    points: corrected ? [{ x: duration, y: 0, marker: 'cross', markerSize: 11, markerStrokeWidth: 3 }] : [],
    texts: [
      { x: 6.55 * xStep, y: 0.16 * yStep, text: 'Durée en minutes', anchor: 'end', fontSize: 16 },
      { x: 0.12 * xStep, y: 2.13 * yStep, text: 'Volume en m³', anchor: 'start', fontSize: 16 }
    ]
  });
  const graph = svg.replace('aria-label="Repère cartésien"', 'aria-label="Volume d’eau de la piscine en fonction du temps"');
  // Les corrections de l’Archive s’insèrent dans un paragraphe.
  return corrected ? `<span class="training-pool training-annotated">${graph}</span>`
    : `<div class="training-pool">${graph}</div>`;
}

export const translationPoints = Object.freeze([
  ['A', 0, 1], ['B', 0, 2], ['C', 1, 2], ['D', 1, 1], ['E', 1, 0], ['F', 0, 0],
  ['G', 2, 2], ['H', 3, 2], ['I', 3, 1], ['J', 2, 1], ['K', 3, 0], ['L', 2, 0]
].map(Object.freeze));

function arrow([, x, y], [, endX, endY]) {
  const length = Math.hypot(endX - x, endY - y);
  const ux = (endX - x) / length;
  const uy = (endY - y) / length;
  const tip = [endX - 0.09 * ux, endY - 0.09 * uy];
  const [a, b] = tip;
  const backX = a - 0.16 * ux;
  const backY = b - 0.16 * uy;
  return [
    { points: [[x + 0.1 * ux, y + 0.1 * uy], tip] },
    { points: [[backX - 0.09 * uy, backY + 0.09 * ux], tip, [backX + 0.09 * uy, backY - 0.09 * ux]] }
  ];
}

export function translationFigure(movements = []) {
  const svg = createCartesianPlaneSVG({
    width: 256, height: 186,
    padding: { left: 13, right: 12, top: 13, bottom: 12 },
    range: { xMin: -0.15, xMax: 3.15, yMin: -0.15, yMax: 2.15 },
    axes: {}, grid: {},
    points: translationPoints.map(([name, x, y]) => ({ name, x, y, markerSize: 10, nameOffset: 8 })),
    polylines: movements.flatMap(([from, to]) => arrow(from, to))
  });
  const graph = svg.replace('aria-label="Repère cartésien"', 'aria-label="Douze points nommés de A à L"');
  return movements.length ? `<span class="training-translation training-annotated">${graph}</span>`
    : `<div class="training-translation">${graph}</div>`;
}

export function cylinderFigure(radius, height) {
  return `<svg class="training-cylinder" viewBox="0 0 230 210" width="230" role="img"
    aria-label="Cylindre de rayon ${radius} cm et de hauteur ${height} cm" xmlns="http://www.w3.org/2000/svg">
    <g fill="none" stroke="currentColor" stroke-width="1.6">
      <ellipse cx="91" cy="36" rx="69" ry="14"/>
      <path d="M22 36v140m138-140v140M22 176a69 14 0 0 0 138 0"/>
      <path d="M22 176a69 14 0 0 1 138 0" stroke-dasharray="5 4"/>
      <path d="M91 36h69m-62-4-7 4 7 4m55-8 7 4-7 4M176 36v140m-4-133 4-7 4 7m-8 126 4 7 4-7"/>
    </g>
    <g fill="currentColor" font-family="sans-serif" font-size="16">
      <text x="126" y="18" text-anchor="middle">${radius} cm</text><text x="183" y="110">${height} cm</text>
    </g>
  </svg>`;
}

export const trainingStyles = `<style>
  .training-pool { width:min(100%, 550px); }
  .training-translation { width:min(100%, 256px); }
  .training-cylinder { width:min(100%, 210px); }
  .training-pool,.training-translation,.training-cylinder,.training-scratch { margin: 6px auto; }
  .training-annotated { display:block; }
  .training-pool svg,.training-translation svg,.training-cylinder,.training-scratch svg,
  body:has(.dnb-training-question) .scratch-reasoning-program svg { display:block; max-width:100%; height:auto; }
  .training-pool polyline { stroke:#2581ce; }
  .training-pool text[font-size="12"][text-anchor="middle"] {transform:translateY(12px);}
  .training-pool text[font-size="12"][text-anchor="middle"]:first-of-type {transform:translate(-9px,12px);}
  .training-pool.training-annotated g[stroke-width="3"],.training-translation polyline { stroke:#2581ce; }
  .training-scratch { width: fit-content; max-width: 100%; }
  .training-scratch pre { margin:0; }
  .dnb-training-question { min-width:0; width:100%; }
  .dnb-training-explanation { color:var(--correction-red, #FF8A80); margin-top:6px; }
  .training-fraction-steps > span {display:inline-block;}
  body:has(.dnb-training-question) .scratch-reasoning-layout {
    display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:16px;
  }
  body:has(.dnb-training-question) .scratch-reasoning-text .step-correction-content {
    color:var(--correction-red);
  }
  @media(max-width:650px) {
    body:has(.dnb-training-question) .scratch-reasoning-layout {grid-template-columns:minmax(0,1fr);}
    .flash-reader .dnb-training-question {font-size:clamp(1.25rem,6vw,1.5rem);}
    .flash-reader:has(.dnb-training-question) #feedback {font-size:clamp(1.125rem,5.5vw,1.375rem);}
    .training-pool text[font-size="12"] {font-size:21px;}
    .training-pool text[font-size="12"][text-anchor="middle"] {transform:translateY(16px);}
    .training-pool text[font-size="12"][text-anchor="middle"]:first-of-type {transform:translate(-12px,16px);}
    .training-pool text[font-size="16"] {font-size:23px;}
  }
</style>`;

export const evaluationPrintStyles = `
  @media print {
    @page dnb-training { size:A4; margin:10mm 14mm; }
    body { page:dnb-training; line-height:1.24; }
    body > .evaluation-header { margin-bottom:12px; padding-bottom:6px; }
    .evaluation-student-identity { margin-bottom:14px; }
    .evaluation-question { display:flow-root; margin-bottom:8px; }
    .evaluation-question:has(.dnb-training-page-two) { break-before:page; }
    .evaluation-question h2 { margin-bottom:4px; }
    .evaluation-question p { margin:0 0 3px; }
    .evaluation-question .archive-qcm {
      display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:4px 10px; margin:5px 0;
    }
    .evaluation-question .archive-qcm > div { margin:0; }
    .evaluation-question .evaluation-answer,.evaluation-question .evaluation-response-space { margin-top:5px; }
    .evaluation-question .evaluation-response-row { margin-top:4px; }
    .evaluation-question .training-pool { width:410px; }
    .evaluation-question .training-translation { width:146px; }
    .evaluation-question .training-cylinder { width:136px; }
    .evaluation-question .question-display { margin:4px 0; }
    .evaluation-question:has(.training-cylinder) .question-display,
    .evaluation-question:has(.training-translation):not(:has(.training-annotated)) .question-display,
    .evaluation-question .evaluation-answer .training-translation {
      float:right; margin:-14px 0 0 12px;
    }
    .evaluation-question:has(.training-annotated) .question-display { display:none; }
    .evaluation-question .evaluation-answer .training-pool { float:right; margin:0 0 0 12px; }
    .evaluation-question:has(.training-translation) .archive-qcm,
    .evaluation-question:has(.training-cylinder) .archive-qcm,
    .evaluation-question.export-scratch-compact .archive-qcm { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .evaluation-question.export-scratch-compact .archive-qcm,
    .evaluation-question:has(.training-cylinder) .archive-qcm,
    .evaluation-question:has(.training-translation) .archive-qcm { overflow:hidden; }
  }
`;
