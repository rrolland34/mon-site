import { melangerTableau } from '../../core/tableaux.js';
import { normalizeMathMinus } from '../../core/answerParser.js';
import { createRightTriangleSVG } from '../figures/rightTriangle.js';
import { createRightTriangleFigureOptions } from '../figures/rightTriangleConfigurations.js';
import { createPythagorasReasoning } from '../pythagore/pythagorasProof.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';
import { createGeneratedQuestion, math } from './generatedQuestion.js';

function segment(name) {
  return [...name].sort().join('');
}

function normalizedMember(member) {
  const terms = member.split('+').map(term => /^([A-Z]{2})\^2$/.exec(term)?.[1]);
  return terms.every(Boolean) ? terms.map(segment).sort().join('+') : null;
}

export function validatePythagorasEquality(userInput, { hypotenuse, leg1, leg2 }, { allowTransposedEquality = false } = {}) {
  const members = normalizeMathMinus(String(userInput ?? '')).trim()
    .replace(/^\\\((.*)\\\)$/s, '$1')
    .replace(/\\mathrm\{([a-z]{2})\}/gi, '$1')
    .replace(/\^\{2\}|²/g, '^2')
    .replace(/\s|\\[,; ]/g, '')
    .toUpperCase().split('=');
  if (members.length !== 2) return false;
  const [left, right] = members.map(normalizedMember);
  const alone = segment(hypotenuse);
  const sum = [segment(leg1), segment(leg2)].sort().join('+');
  if ((left === alone && right === sum) || (right === alone && left === sum)) return true;
  return allowTransposedEquality && [[members[0], members[1]], [members[1], members[0]]].some(
    ([single, difference]) => {
      const terms = difference.split('-');
      if (terms.length !== 2 || normalizedMember(terms[0]) !== alone) return false;
      const other = normalizedMember(terms[1]);
      return [[leg1, leg2], [leg2, leg1]].some(([a, b]) =>
        normalizedMember(single) === segment(a) && other === segment(b));
    }
  );
}

export function createPythagorasEqualityQuestion(random, configuration) {
  return configuration ? createPythagorasGenerator(configuration)(random) : defaultGenerator(random);
}

export function createPythagorasGenerator({
  letters = 'ABCDEFGHJKLMNPQRSTUV', rightAnglePosition = 0, configuration = 'random',
  orientation, dimensions, showFigure = true, allowTransposedEquality = false
} = {}) {
  const labels = [...letters];
  if (labels.length < 3 || new Set(labels).size !== labels.length || labels.some(label => !/^[A-Z]$/.test(label)) ||
      ![0, 1, 2, 'random'].includes(rightAnglePosition) ||
      (orientation !== undefined && !Number.isFinite(orientation)) ||
      (dimensions && ![dimensions.leg1, dimensions.leg2].every(side => Number.isFinite(side) && side > 0))) {
    throw new RangeError('Configuration de l’égalité de Pythagore invalide.');
  }
  if (configuration !== 'random') createRightTriangleFigureOptions(configuration);
  return random => {
    const triangleOrder = melangerTableau(labels, random).slice(0, 3);
    const index = rightAnglePosition === 'random' ? Math.floor(random() * 3) : rightAnglePosition;
    const vertices = [triangleOrder[index], ...triangleOrder.filter((_, position) => position !== index)];
    const figureOptions = showFigure ? {
      ...createRightTriangleFigureOptions(configuration, random),
      ...(orientation !== undefined ? { rotation: orientation } : {}),
      ...(dimensions ? { dimensions: { ...dimensions } } : {})
    } : {};
    return renderQuestion(random, vertices, triangleOrder, figureOptions, showFigure, allowTransposedEquality);
  };
}

const defaultGenerator = createPythagorasGenerator();

function renderQuestion(random, vertices, triangleOrder, figureOptions, showFigure, allowTransposedEquality) {
  const [a, b, c] = vertices;
  const sideNames = { hypotenuse: b + c, leg1: a + b, leg2: a + c };
  const exercise = { vertices, sideNames, triangleOrder };
  const figure = showFigure ? createRightTriangleSVG({ ...figureOptions, vertices, markSides: true })
    .replaceAll('triangle-arrow-head', 'training-two-triangle-arrow') : undefined;
  const [hypothesis, theorem, equality] = createPythagorasReasoning(exercise);
  const { hypotenuse, leg1, leg2 } = sideNames;
  const segmentTex = side => String.raw`\mathrm{${side}}`;
  const choices = [
    equality.correct, ...equality.distractors.slice(-2),
    math(`${segmentTex(hypotenuse)}=${segmentTex(leg1)}+${segmentTex(leg2)}`)
  ];
  const correction = `${hypothesis.correct}<br><span class="dnb-pythagoras-equality">${theorem.correct} ${equality.correct}</span>`;
  const prompt = showFigure ? 'Écrire l’égalité de Pythagore pour le triangle rectangle représenté.'
    : `${math(segmentTex(triangleOrder.join('')))} est un triangle rectangle en ${math(segmentTex(a) + '.')} Écrire l’égalité de Pythagore.`;
  return createGeneratedQuestion(random, {
    title: 'Géométrie', subtitle: 'Égalité de Pythagore',
    questionText: remediationMathPresentation(prompt),
    hasFigure: showFigure, figure: figure && `<div class="dnb-training-triangle">${figure}</div>`,
    answer: `${hypotenuse}^2=${leg1}^2+${leg2}^2`,
    answerRule: { type: 'custom', validate: ({ userInput }) => ({ valid: validatePythagorasEquality(userInput, sideNames, { allowTransposedEquality }) }) },
    inputTools: ['power'], choices, formatChoice: value => value, correction,
    progressiveCorrection: { kind: 'steps', steps: [
      { html: `${hypothesis.correct}<br><span class="dnb-pythagoras-hypotenuse">${math(String.raw`[\mathrm{${hypotenuse}}]\text{ est l’hypoténuse.}`)}</span>` },
      { html: `${theorem.correct}<br><span class="dnb-pythagoras-equality">${equality.correct}</span>` }
    ] },
    sourceData: { vertices, sideNames, rotation: figureOptions.rotation }
  });
}
