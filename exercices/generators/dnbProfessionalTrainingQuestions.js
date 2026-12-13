import { formatAnswer } from '../../core/answerFormatting.js';
import { readProofRational, sameProofRational } from '../../core/proofRational.js';
import { createQuestion } from '../../core/questionFactory.js';
import { melangerTableau } from '../../core/tableaux.js';
import { validateFractionFormat } from '../../core/validators/fractionValidator.js';
import { validateProbability } from '../../core/validators/probabilityValidator.js';
import { formatCoordinatesAnswer } from '../coordinatesPresentation.js';
import { decimalFractionPrompt } from '../decimalFractionPresentation.js';
import { formatPowersAnswer } from '../powersPresentation.js';
import { formatSpeedTimeAnswer } from '../speedTimePresentation.js';
import { remediationMathPresentation as presentText } from '../remediationMathPresentation.js';
import { createOrthonormalPlane, createQCMCoordinates, figureConfig, generateCoordinatePoint } from './coordinateReading.js';
import { median } from './median.js';
import { createPythagorasConverseExercise } from './pythagorasConverseGenerator.js';
import { createScientificQuestion } from './scientificNotation.js';
import { createDistanceQuestion } from './speedDistance.js';
import { createPythagorasConverseProof } from '../pythagore/pythagorasConverseProof.js';

const math = tex => String.raw`\(${tex}\)`;
const number = value => formatAnswer(value, 'math');
const fraction = (n, d) => String.raw`\dfrac{${number(n)}}{${number(d)}}`;
const measure = (value, unit) => String.raw`${number(value)}\,${unit}`;
const choose = (values, random) => values[Math.floor(random() * values.length)];
const integer = (min, max, random) => min + Math.floor(random() * (max - min + 1));

const exactDecimal = {
  type: 'custom',
  validate({ userInput, validAnswers }) {
    const actual = readProofRational(String(userInput).trim(), { acceptExpression: false });
    return { valid: validAnswers.some(answer => sameProofRational(actual, readProofRational(answer))) };
  }
};

function question(id, random, { choices, formatChoice, answer, answers = [String(answer)],
  correctChoice = choices[0], correction, ...properties }) {
  const options = choices.map((value, index) => ({
    id: `choix-${index + 1}`, value, text: formatChoice(value)
  }));
  return createQuestion({
    id, answers, ...properties,
    qcm: {
      options: random ? melangerTableau(options, random) : options,
      correctId: options[choices.indexOf(correctChoice)].id
    },
    displayAnswer: { direct: correction, qcm: correction }
  });
}

export function createCoordinateReadingQuestion(random) {
  const point = generateCoordinatePoint(random, []);
  const givenPoint = { ...point, name: 'A' };
  const choices = createQCMCoordinates(point, givenPoint.name);
  return question('q1', random, {
    title: 'Repérage', subtitle: 'Coordonnées d’un point',
    questionText: presentText(`Déterminer les coordonnées du point ${math(String.raw`\mathrm{A}`)} placé dans le repère.`),
    figure: createOrthonormalPlane(), figureConfig, givenPoint, exportCartesianFigure: true,
    answer: choices[0], choices, formatChoice: formatCoordinatesAnswer,
    answerRule: { type: 'coordinates', valueRule: { type: 'integer' } },
    correction: presentText(`L’abscisse de ${math(String.raw`\mathrm{A}`)} est ${math(point.x)} et son ordonnée est ${math(point.y + '.')}<br>Donc ${formatCoordinatesAnswer(choices[0])}.`),
    sourceData: point
  });
}

const usualFractions = [
  [1, [3, 7, 9]], [2, [1, 3, 4, 5, 7, 9]], [4, [1, 2, 3, 5, 7]],
  [10, [1, 3, 7, 13]], [100, [1, 7, 25, 100]]
].flatMap(([d, numerators]) => numerators.map(n => [n, d]));

export function createUsualFractionQuestion(random, bank = usualFractions) {
  const [n, d] = choose(bank, random);
  const hundredths = n * (100 / d);
  const result = hundredths / 100;
  const commonErrors = [n, n / 10, n / 100, (hundredths + 10) / 100, (hundredths + 100) / 100];
  const choices = [...new Set([result, ...commonErrors])].slice(0, 4);
  const converted = d === 2 || d === 4 ? `=${fraction(hundredths, 100)}` : '';
  return question('q2', random, {
    title: 'Calcul numérique', subtitle: 'Écriture décimale d’une fraction',
    questionText: decimalFractionPrompt('Donner l’écriture décimale de', fraction(n, d) + '.'),
    answer: result, answerRule: exactDecimal, choices, formatChoice: value => math(number(value)),
    correction: math(`${fraction(n, d)}${converted}=${number(result)}.`),
    sourceData: { numerator: n, denominator: d, result }
  });
}

export function createFourNoteMedianQuestion(random) {
  const notes = Array.from({ length: 4 }, () => integer(0, 20, random));
  const sorted = [...notes].sort((a, b) => a - b);
  const result = median(sorted);
  const [a, b] = sorted.slice(1, 3);
  const list = values => values.join(String.raw`\,;\,`);
  const choices = [...new Set([result, a, b, (notes[1] + notes[2]) / 2,
    sorted[0], sorted[3], result + 1, result - 1, result + 2, result - 2, result + 3, result - 3]
    .filter(value => value >= 0 && value <= 20))].slice(0, 4);
  return question('q3', random, {
    title: 'Statistiques', subtitle: 'Médiane',
    questionText: presentText(`Voici quatre notes ${math(list(notes) + '.')}<br>Quelle est la médiane de cette série\u00a0?`),
    answer: result, answerRule: exactDecimal, choices, formatChoice: value => math(number(value)),
    correction: presentText(`Dans l’ordre croissant, on obtient ${math(list(sorted) + '.')}<br>La médiane est ${math(String.raw`\dfrac{${a}+${b}}{2}=${number(result)}.`)}`),
    sourceData: { notes, result }
  });
}

const scientificExamples = [
  [1.104, 10], [2.04, 10], [3.002, 10], [5.12, 10],
  [1.25, 9], [4.08, 9], [6.015, 9], [7.3, 9],
  [1.09, 11], [2.6, 11], [3.005, 11], [8.04, 11]
];

export function createLargeIntegerScientificQuestion(random, bank = scientificExamples) {
  const [coefficient, exponent] = choose(bank, random);
  const subtitle = 'Écriture scientifique';
  const { answers, answerRule, possible_answers: choices, inputTools } =
    createScientificQuestion({ id: 'q4', subtitle, coefficient, exponent, random });
  const [answer] = answers;
  const value = answerRule.expectedValue;
  return question('q4', null, {
    title: 'Calcul numérique', subtitle,
    questionText: presentText(`Quelle est l’écriture scientifique de ${math(number(value) + String.raw`\;?`)}`),
    answer, answerRule, choices, correctChoice: answer, formatChoice: formatPowersAnswer, inputTools,
    correction: presentText(`On déplace la virgule de ${math(exponent)} rangs vers la gauche.<br>On obtient ${math(String.raw`${number(coefficient)}\times 10^{${exponent}}.`)}`),
    sourceData: { coefficient, exponent, value }
  });
}

const marbleCounts = [[1, 2, 3], [2, 3, 3], [2, 3, 4], [2, 3, 5]];
const colors = ['rouge', 'verte', 'bleue'];
const fractionProbability = {
  type: 'custom',
  validate({ userInput, validAnswers }) {
    const valid = validateFractionFormat(userInput).valid &&
      validateProbability({ userInput, validAnswers }).valid;
    return { valid, feedback: 'Une fraction égale à la probabilité est attendue.' };
  }
};

export function createMarbleProbabilityQuestion(random, bank = marbleCounts, {
  container = 'Un sac opaque', singular = 'bille', colors: palette = colors,
  present = presentText
} = {}) {
  const counts = melangerTableau(choose(bank, random), random);
  const colorIndex = integer(0, 2, random);
  const favorable = counts[colorIndex];
  const others = counts.filter((_, index) => index !== colorIndex);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const answer = `${favorable}/${total}`;
  const candidates = [...others.map(n => `${n}/${total}`), ...others.map(n => `${favorable}/${total - n}`),
    `${favorable}/${total - favorable}`, `${total - favorable}/${total}`, `1/${total}`, `1/2`, '1/1'];
  const choices = [answer];
  for (const candidate of candidates) {
    const { errorCode } = validateProbability({ userInput: candidate, validAnswers: choices });
    if (errorCode === 'WRONG_PROBABILITY_VALUE') choices.push(candidate);
    if (choices.length === 4) break;
  }
  const description = counts.map((count, index) =>
    `${math(count)} ${singular}${count > 1 ? 's' : ''} ${palette[index]}${count > 1 ? 's' : ''}`);
  const prompt = `${container} contient ${description[0]}, ${description[1]} et ${description[2]}, indiscernables au toucher.<br>On tire une ${singular} au hasard. Quelle est la probabilité d’obtenir une ${singular} ${palette[colorIndex]}\u00a0?`;
  return question('q5', random, {
    title: 'Probabilités', subtitle: `Tirage d’une ${singular}`,
    questionText: { direct: present(prompt + '<br>Donner la réponse sous forme de fraction.'), qcm: present(prompt) },
    answer, answerRule: fractionProbability, choices,
    formatChoice: value => math(fraction(...value.split('/'))),
    correction: present(`Il y a ${math(`${counts.join('+')}=${total}`)} ${singular}s, dont ${math(favorable)} de la couleur demandée.<br>La probabilité est ${math(fraction(favorable, total) + '.')}`),
    sourceData: { counts, colorIndex, favorable, total }
  });
}

const rightTriangles = [[3, 4, 5], [6, 8, 10]];
const otherTriangles = [[3, 4, 6], [6, 8, 9]];
const verticesABC = ['A', 'B', 'C'];
const triangleChoices = ['A', 'B', 'C', 'non rectangle'];
const triangleChoiceText = value => {
  const verdict = value === 'non rectangle' ? String.raw`\text{n’est pas rectangle.}`
    : String.raw`\text{est rectangle en }\mathrm{${value}}.`;
  return `${math(String.raw`\text{Le triangle }\mathrm{ABC}`)} ${math(verdict)}`;
};

export function createPythagorasClassificationQuestion(random, { right = rightTriangles, other = otherTriangles } = {}) {
  const answer = choose(triangleChoices, random);
  const isRight = answer !== 'non rectangle';
  const [a, b, c] = choose(isRight ? right : other, random);
  if (a + b <= c || c <= Math.max(a, b) || (a ** 2 + b ** 2 === c ** 2) !== isRight) {
    throw new RangeError('Longueurs incompatibles avec la conclusion de Pythagore.');
  }
  const opposite = isRight ? answer : choose(verticesABC, random);
  const vertices = [opposite, ...melangerTableau(verticesABC.filter(vertex => vertex !== opposite), random)];
  const [leg1, leg2] = melangerTableau([a, b], random);
  const lengths = { leg1, leg2, hypotenuse: c };
  const data = createPythagorasConverseExercise({
    vertices, lengths, unit: 'cm', caseType: isRight ? 'converse' : 'contrapositive'
  });
  const sideNames = Object.fromEntries(Object.entries(data.sideNames)
    .map(([role, side]) => [role, [...side].sort().join('')]));
  const bySide = Object.fromEntries(Object.entries(sideNames)
    .map(([role, side]) => [side, lengths[role]]));
  const [ab, bc, ac] = ['AB', 'BC', 'AC'].map(side =>
    math(String.raw`\mathrm{${side}}=${measure(bySide[side], String.raw`\mathrm{cm}`)}`));
  const statement = `Le triangle ${math(String.raw`\mathrm{ABC}`)} est tel que ${ab}, ${bc} et ${ac}.`;
  const proof = createPythagorasConverseProof({ ...data, sideNames }, {
    mathjax: true, splitSquareSum: true, triangleName: 'ABC'
  });
  return question('q6', random, {
    title: 'Géométrie', subtitle: 'Réciproque et contraposée de Pythagore',
    questionText: {
      direct: presentText(statement + '<br>Donner le sommet de l’angle droit ou écrire « non rectangle ».'),
      qcm: presentText(statement + '<br>Que peut-on affirmer\u00a0?')
    },
    answers: isRight ? [answer, `en ${answer}`, `rectangle en ${answer}`, `ABC est rectangle en ${answer}`]
      : [answer, 'pas rectangle', 'ABC n’est pas rectangle', "ABC n'est pas rectangle"],
    choices: triangleChoices, correctChoice: answer, formatChoice: triangleChoiceText,
    answerRule: { type: 'symbolicExact' },
    correction: presentText(`${proof[0].correct}<br>${proof[1].correct} et ${proof[2].correct}.<br>${proof[3].correct}. ${proof[4].correct} ${proof[5].correct}`),
    sourceData: { bySide, isRight, answer }
  });
}

const litreValues = [5, 20, 35, 50, 100, 250, 400, 1200];
const cubicMeters = String.raw`\mathrm{m}^3`;

export function createLitreConversionQuestion(random, bank = litreValues) {
  const litres = choose(bank, random);
  const result = litres / 1000;
  const from = measure(litres, String.raw`\mathrm{L}`);
  return question('q7', random, {
    title: 'Grandeurs et mesures', subtitle: 'Conversion de volumes',
    questionText: presentText(`Convertir ${math(from)} en ${math(cubicMeters + '.')} Donner le résultat avec son unité.`),
    answer: `${result} m3`, choices: [result, litres / 100, litres / 10, litres / 10000],
    formatChoice: value => math(measure(value, cubicMeters)),
    answerRule: { type: 'volume', requiredUnit: 'm3', valueRule: { type: 'exactDecimal' } },
    inputTools: ['power'],
    correction: presentText(`Comme ${math(String.raw`1\,\mathrm{m}^3=1\,000\,\mathrm{L},`)} on divise par ${math(number(1000) + '.')}<br>${math(`${from}=${measure(result, cubicMeters)}.`)}`),
    sourceData: { litres, result }
  });
}

const durations = ['une heure', 'une heure et demie', 'deux heures', 'deux heures et demie',
  'trois heures', 'trois heures et demie', 'quatre heures'];

export function createMotorwayDistanceQuestion(random, speeds = [60, 80, 100, 120]) {
  const speed = choose(speeds, random);
  const index = integer(0, durations.length - 1, random);
  const duration = 1 + index / 2;
  const { answers, answerRule, possible_answers: choices } = createDistanceQuestion(speed, duration, {
    distractorCandidates: [speed, speed * Math.floor(duration), speed * Math.ceil(duration),
      speed * duration + speed, speed * duration * 2, speed * duration / 2]
  });
  const result = speed * duration;
  const operation = String.raw`${speed}\times${number(duration)}`;
  const calculation = Number.isInteger(duration)
    ? `${operation}=${number(result)}.`
    : String.raw`\begin{gathered}${operation}\\{}=${speed}\times${Math.floor(duration)}+${speed / 2}=${number(result)}.\end{gathered}`;
  return question('q8', random, {
    title: 'Grandeurs et mesures', subtitle: 'Vitesse, distance et durée',
    questionText: presentText(`Un automobiliste roule sur une autoroute à la vitesse moyenne de ${math(String.raw`${number(speed)}~\mathrm{km/h}.`)}<br>Combien de kilomètres parcourra-t-il en ${durations[index]}\u00a0? Donner le résultat avec son unité.`),
    answers, answerRule, choices, formatChoice: formatSpeedTimeAnswer,
    correction: presentText(`On multiplie la vitesse par la durée en heures.<br>${math(calculation)}<br>Il parcourt ${formatSpeedTimeAnswer(result + ' km')}.`),
    sourceData: { speed, duration, result }
  });
}

export function createScratchSquareQuestion(random) {
  const start = integer(1, 5, random);
  const multiplier = integer(2, 5, random);
  const square = start ** 2;
  const result = square * multiplier;
  const source = `quand @greenFlag est cliqué
demander [Choisir un nombre] et attendre
mettre [variable v] à (réponse)
mettre [résultat v] à ((variable) * (variable))
mettre [résultat v] à ((résultat) * (${multiplier}))
dire (regrouper [Le résultat est ] et (résultat))`;
  const blockIds = ['flag', 'ask', 'input', 'square', 'multiply', 'say'];
  const squareCalculation = math(String.raw`${start}\times${start}=${square}`);
  const multiplication = math(String.raw`${square}\times${multiplier}=${result}`);
  const steps = [
    { active: ['ask', 'input'], html: `La réponse ${math(start)} est stockée dans « variable ».` },
    { active: ['square'], html: `« résultat » prend la valeur ${squareCalculation}.` },
    { active: ['multiply'], html: `« résultat » prend la valeur ${multiplication}.` },
    { active: ['say'], html: `Le lutin dit « Le résultat est ${math(result)} ».` }
  ].map(step => ({ ...step, html: presentText(step.html) }));
  const choices = [...new Set([result, square, start * multiplier, square + multiplier, start, result * 2])].slice(0, 4);
  const correction = presentText(`On calcule ${squareCalculation}, puis ${multiplication}.<br>Le résultat affiché est ${math(result + '.')}`);
  return question('q9', random, {
    title: 'Algorithmique et programmation', subtitle: 'Programme Scratch',
    questionText: presentText(`Quelle valeur retourne ce script lorsque le nombre choisi est ${math(start + String.raw`\;?`)}`),
    figure: `<div class="dnb-pro-scratch"><pre class="blocks">${source}</pre></div>`,
    answer: result, answerRule: { type: 'integer', numberOnly: true }, choices,
    formatChoice: value => math(number(value)), correction,
    renderResponseCorrection: () => `<div class="dnb-pro-correction">${correction}</div>`,
    progressiveCorrection: { kind: 'scratch-reasoning', source, blockIds, steps },
    sourceData: { start, multiplier, square, result }
  });
}
