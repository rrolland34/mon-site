import { melangerTableau } from '../../core/tableaux.js';
import { createRightTriangleSVG } from '../figures/rightTriangle.js';
import { createRightTriangleFigureOptions } from '../figures/rightTriangleConfigurations.js';
import { createPythagorasReasoning } from '../pythagore/pythagorasProof.js';
import { createGeneratedQuestion, math } from './generatedQuestion.js';

function segment(name) {
  return [...name].sort().join('');
}

function normalizedMember(member) {
  const terms = member.split('+').map(term => /^([A-Z]{2})\^2$/.exec(term)?.[1]);
  return terms.every(Boolean) ? terms.map(segment).sort().join('+') : null;
}

export function validatePythagorasEquality(userInput, { hypotenuse, leg1, leg2 }) {
  const members = String(userInput ?? '').trim()
    .replace(/^\\\((.*)\\\)$/s, '$1')
    .replace(/\\mathrm\{([a-z]{2})\}/gi, '$1')
    .replace(/\^\{2\}|²/g, '^2')
    .replace(/\s|\\[,; ]/g, '')
    .toUpperCase().split('=');
  if (members.length !== 2) return false;
  const [left, right] = members.map(normalizedMember);
  const alone = segment(hypotenuse);
  const sum = [segment(leg1), segment(leg2)].sort().join('+');
  return (left === alone && right === sum) || (right === alone && left === sum);
}

export function createPythagorasEqualityQuestion(random) {
  const [a, b, c] = melangerTableau([...'ABCDEFGHJKLMNPQRSTUV'], random).slice(0, 3);
  const vertices = [a, b, c];
  const sideNames = { hypotenuse: b + c, leg1: a + b, leg2: a + c };
  const exercise = { vertices, sideNames };
  const figureOptions = { ...createRightTriangleFigureOptions('random', random), vertices };
  const figure = createRightTriangleSVG({ ...figureOptions, markSides: true })
    .replaceAll('triangle-arrow-head', 'training-two-triangle-arrow');
  const [hypothesis, theorem, equality] = createPythagorasReasoning(exercise);
  const { hypotenuse, leg1, leg2 } = sideNames;
  const segmentTex = side => String.raw`\mathrm{${side}}`;
  const choices = [
    equality.correct, ...equality.distractors.slice(-2),
    math(`${segmentTex(hypotenuse)}=${segmentTex(leg1)}+${segmentTex(leg2)}`)
  ];
  const correction = `${hypothesis.correct}<br><span class="dnb-pythagoras-equality">${theorem.correct} ${equality.correct}</span>`;
  return createGeneratedQuestion(random, {
    title: 'Géométrie', subtitle: 'Égalité de Pythagore',
    questionText: 'Écrire l’égalité de Pythagore pour le triangle rectangle représenté.',
    hasFigure: true, figure: `<div class="dnb-training-triangle">${figure}</div>`,
    answer: `${hypotenuse}^2=${leg1}^2+${leg2}^2`,
    answerRule: { type: 'custom', validate: ({ userInput }) => ({ valid: validatePythagorasEquality(userInput, sideNames) }) },
    inputTools: ['power'], choices, formatChoice: value => value, correction,
    progressiveCorrection: { kind: 'steps', steps: [
      { html: `${hypothesis.correct}<br><span class="dnb-pythagoras-hypotenuse">${math(String.raw`[\mathrm{${hypotenuse}}]\text{ est l’hypoténuse.}`)}</span>` },
      { html: `${theorem.correct}<br><span class="dnb-pythagoras-equality">${equality.correct}</span>` }
    ] },
    sourceData: { vertices, sideNames, rotation: figureOptions.rotation }
  });
}
