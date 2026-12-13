import { createQuestion } from '../../core/questionFactory.js';
import { formatAnswer } from '../../core/answerFormatting.js';
import { createExactRationalAnswerRule as exactRule } from '../../core/exactRationalAnswerRule.js';
import { melangerTableau } from '../../core/tableaux.js';
import { readProofRational, sameProofRational } from '../../core/proofRational.js';
import { validateIntegerPlusDecimalFraction } from '../../core/validators/decompositionValidator.js';
import { validateFractionFormat } from '../../core/validators/fractionValidator.js';
import { median } from '../generators/median.js';
import { remediationMathPresentation as present } from '../remediationMathPresentation.js';
import {
  cylinderFigure, evaluationPrintStyles, poolFigure, trainingStyles, translationFigure, translationPoints
} from '../figures/entrainement01Figures.js';

const math = tex => `\\(${tex}\\)`;
const number = value => formatAnswer(value, 'math');
const frac = (n, d) => `\\dfrac{${n}}{${d}}`;
const numericOptions = values => values.map(value => ({ value, tex: number(value) }));
const scaleSteps = [10, 20, 25, 50, 100];
const scratchStarts = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5];
const cylinderDimensions = [
  [2, 3], [2, 4], [2, 5], [2, 6], [2, 7], [2, 8], [2, 9], [2, 10],
  [3, 2], [3, 3], [3, 4], [3, 5], [3, 6], [3, 7], [3, 8], [3, 9], [3, 10],
  [4, 2], [4, 3], [4, 4], [4, 5], [4, 10],
  [5, 2], [5, 3], [5, 4], [5, 6], [5, 8], [5, 10]
];

function choose(values, random) {
  return values[Math.floor(random() * values.length)];
}

function integer(min, max, random) {
  return min + Math.floor(random() * (max - min + 1));
}

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return Math.abs(a);
}

const exactDecimal = {
  type: 'custom',
  validate({ userInput, validAnswers }) {
    const value = readProofRational(String(userInput).trim(), { acceptExpression: false });
    return { valid: validAnswers.some(answer => sameProofRational(value, readProofRational(answer))) };
  }
};

function question(random, {
  id, title, subtitle, prompt, figure, answer, answerRule, correction, choices, sourceData, ...properties
}) {
  const options = choices.map(({ value, tex }, index) => ({ id: `choix-${index + 1}`, value, text: math(tex) }));
  const questionText = typeof prompt === 'string' ? present(prompt)
    : { direct: present(prompt.direct), qcm: present(prompt.qcm) };
  return createQuestion({
    id: `q${id}`, title, subtitle, questionText, figure, answer: String(answer), answerRule,
    qcm: { options: melangerTableau(options, random), correctId: options[0].id },
    displayAnswer: { direct: correction, qcm: correction },
    ...(figure && { renderResponseCorrection: () => `<div class="dnb-training-explanation">${correction}</div>` }),
    sourceData, ...properties
  });
}

function decomposition(random) {
  const denominator = choose([10, 100, 1000], random);
  const whole = integer(1, 9, random);
  let remainder;
  do remainder = integer(1, denominator - 1, random); while (remainder % 10 === 0);
  const numerator = whole * denominator + remainder;
  const fraction = frac(number(numerator), number(denominator));
  const sum = (a, n, d) => `${a}+${frac(number(n), number(d))}`;
  const correct = sum(whole, remainder, denominator);
  return question(random, {
    id: 1, title: 'Calcul numérique', subtitle: 'Décomposition d’une fraction décimale',
    prompt: `Écrire la fraction ${math(fraction)} sous forme d’une somme d’un nombre entier et d’une fraction inférieure\u00a0à\u00a0${math('1.')}`,
    answer: `${whole}+${remainder}/${denominator}`,
    answerRule: exactRule(input => validateIntegerPlusDecimalFraction(input, { decimalDenominator: false }).valid,
      'Une somme égale à la fraction, formée d’un entier et d’une fraction inférieure à 1, est attendue.'),
    correction: math(`${fraction}=${correct}`),
    choices: [correct, sum(whole, remainder + 1, denominator), sum(whole + 1, remainder, denominator),
      sum(whole - 1, remainder, denominator)].map(tex => ({ tex, value: tex })),
    sourceData: { denominator, whole, remainder, numerator }
  });
}

function medianQuestion(random) {
  const drawn = Array.from({ length: 6 }, () => integer(0, 20, random));
  const notes = melangerTableau(drawn, random);
  const sorted = [...notes].sort((a, b) => a - b);
  const result = median(sorted);
  const list = values => values.map(number).join(String.raw`\,;\,`);
  const mean = drawn.reduce((total, n) => total + n, 0) / drawn.length;
  const distractors = [sorted[2], sorted[3], (notes[2] + notes[3]) / 2, Math.round(mean * 2) / 2,
    sorted[0], sorted.at(-1), result + 1, result - 1, result + 2, result - 2, result + 3, result - 3];
  const values = [...new Set([result, ...distractors.filter(n => n >= 0 && n <= 20)])].slice(0, 4);
  return question(random, {
    id: 2, title: 'Statistiques', subtitle: 'Médiane',
    prompt: `Quelle est la médiane des six notes suivantes ?<br>${math(list(notes) + '.')}`,
    answer: result, answerRule: exactDecimal,
    correction: present(`Dans l’ordre croissant, on obtient ${math(list(sorted) + '.')} La médiane est ${math(frac(`${sorted[2]}+${sorted[3]}`, 2) + '=' + number(result) + '.')}`),
    choices: numericOptions(values), sourceData: { notes, result }
  });
}

function pool(random) {
  const xStep = choose(scaleSteps, random);
  const yStep = choose(scaleSteps, random);
  const duration = 26 * xStep / 5;
  const minutes = value => `${number(value)}\\,\\mathrm{min}`;
  return question(random, {
    id: 3, title: 'Organisation et gestion de données', subtitle: 'Lecture graphique',
    prompt: 'On a représenté le volume d’eau d’une piscine qui se vide, en fonction du temps.<br>Au bout de combien de temps n’y a-t-il plus d’eau dans la piscine ?',
    figure: poolFigure(xStep, yStep),
    answer: `${duration} min`, answerRule: { type: 'duration' },
    correction: poolFigure(xStep, yStep, true) + present(`La droite coupe l’axe du temps à ${math(minutes(duration) + '.')}`),
    choices: [duration, 5 * xStep, 6 * xStep, 24 * xStep / 5].map(value => ({ value, tex: minutes(value) })),
    sourceData: { xStep, yStep, duration }
  });
}

function fractionAddition(random) {
  const a = integer(2, 9, random);
  let b;
  do b = integer(2, 9, random); while (b === a);
  const numerator = a + b;
  const denominator = a * b;
  const divisor = gcd(numerator, denominator);
  const sum = `${frac(1, a)}+${frac(1, b)}`;
  const productTex = `${a}\\times${b}`;
  const sumTex = `${a}+${b}`;
  const options = [
    { value: `${numerator}/${denominator}`, tex: frac(sumTex, productTex) },
    { value: `2/${numerator}`, tex: frac('1+1', sumTex) },
    { value: `${denominator}/${numerator}`, tex: frac(productTex, sumTex) },
    { value: `2/${denominator}`, tex: frac('1+1', productTex) }
  ];
  const simplified = divisor === 1 ? '' : `=${frac(numerator / divisor, denominator / divisor)}`;
  return question(random, {
    id: 4, title: 'Calcul numérique', subtitle: 'Addition de fractions',
    prompt: {
      direct: `Calculer ${math(sum)} et donner le résultat sous forme d’une fraction.`,
      qcm: `Le nombre ${math(sum)} est égal à quelle expression ?`
    },
    answer: `${numerator}/${denominator}`,
    answerRule: exactRule(input => validateFractionFormat(input).valid, 'Une fraction égale au résultat est attendue.'),
    correction: `<span class="training-fraction-steps"><span>${math(`${sum}=${options[0].tex}.`)}</span>
      <span>${present(`On obtient ${math(`${frac(numerator, denominator)}${simplified}.`)}`)}</span></span>`,
    choices: options, sourceData: { a, b }
  });
}

function signed(coefficient, suffix = '') {
  return `${coefficient > 0 ? '+' : '-'}${Math.abs(coefficient)}${suffix}`;
}

function factorization(random) {
  let a, b;
  do {
    a = integer(2, 9, random) * choose([-1, 1], random);
    b = integer(2, 9, random) * choose([-1, 1], random);
  } while (gcd(a, b) !== 1);
  const expression = `${a}x^2${signed(b, 'x')}`;
  const factored = `x(${a}x${signed(b)})`;
  const choices = [factored, `x(${a}x${signed(-b)})`, `${a}x(x${signed(b)})`, `x(${b}x${signed(a)})`];
  return question(random, {
    id: 5, title: 'Calcul littéral', subtitle: 'Factorisation',
    prompt: `Factoriser l’expression ${math(expression + '.')}`,
    answer: factored, answerRule: { type: 'algebra', form: 'factorized' },
    correction: present(`On met ${math('x')} en facteur ${math(`${expression}=${factored}.`)}`),
    choices: choices.map(value => ({ value, tex: value })), sourceData: { a, b }
  });
}

function translation(random) {
  const pointAt = (x, y) => translationPoints.find(point => point[1] === x && point[2] === y);
  let from, to, object, image, dx, dy;
  do {
    from = choose(translationPoints, random);
    to = choose(translationPoints, random);
    object = choose(translationPoints, random);
    dx = to[1] - from[1];
    dy = to[2] - from[2];
    image = pointAt(object[1] + dx, object[2] + dy);
  } while (!image || from === to || object === from || object === to);
  const [, x, y] = object;
  const candidates = new Set([image, pointAt(x - dx, y - dy), pointAt(x + dx, y), pointAt(x, y + dy)]);
  candidates.delete(undefined);
  while (candidates.size < 4) candidates.add(choose(translationPoints, random));
  const label = value => `\\mathrm{${value}}`;
  return question(random, {
    id: 6, title: 'Géométrie', subtitle: 'Translation',
    prompt: `Quelle est l’image du point ${math(label(object[0]))} par la translation qui transforme ${math(label(from[0]))} en ${math(label(to[0]))} ?`,
    figure: translationFigure(),
    answer: image[0], answerRule: { type: 'symbolicExact' },
    correction: translationFigure([[from, to], [object, image]]) +
      present(`Le déplacement de ${math(label(from[0]))} vers ${math(label(to[0]))} envoie ${math(label(object[0]))} sur ${math(label(image[0]) + '.')}`),
    choices: [...candidates].map(([value]) => ({ value, tex: label(value) })),
    sourceData: { from: from[0], to: to[0], object: object[0], image: image[0], dx, dy }
  });
}

function exactDecimalString(n, places) {
  const digits = String(n).padStart(places + 1, '0');
  const fraction = digits.slice(-places).replace(/0+$/, '');
  return digits.slice(0, -places) + (fraction ? `.${fraction}` : '');
}

function volumeConversion(random) {
  const original = integer(1, 999, random) * 1000;
  const result = exactDecimalString(original, 6);
  const m3 = value => `${number(value)}\\,\\mathrm{m}^3`;
  const cm3 = `${number(original)}\\,\\mathrm{cm}^3`;
  return question(random, {
    id: 7, title: 'Grandeurs et mesures', subtitle: 'Conversion de volumes',
    prompt: `Convertir ${math(cm3)} en ${math(String.raw`\mathrm{m}^3`)}. Donner le résultat avec son unité.`,
    answer: `${result} m3`, answerRule: { type: 'volume', requiredUnit: 'm3', valueRule: { type: 'exactDecimal' } },
    inputTools: ['power'],
    correction: present(`Comme ${math(String.raw`1\,\mathrm{m}^3=10^6\,\mathrm{cm}^3,`)} on obtient ${math(`${cm3}=${m3(result)}.`)}`),
    choices: [result, exactDecimalString(original, 3), exactDecimalString(original, 5), exactDecimalString(original, 7)]
      .map(value => ({ value, tex: m3(value) })),
    sourceData: { original, result }
  });
}

function cylinder(random) {
  const [radius, height] = choose(cylinderDimensions, random);
  const result = radius ** 2 * height;
  const volume = coefficient => `${number(coefficient)}\\pi\\,\\mathrm{cm}^3`;
  return question(random, {
    id: 8, title: 'Grandeurs et mesures', subtitle: 'Volume exact du cylindre',
    prompt: `Quelle est la valeur exacte du volume de ce cylindre en ${math(String.raw`\mathrm{cm}^3`)} ?
      Donner le résultat sous la forme ${math(String.raw`k\pi`)} avec son unité.`,
    figure: cylinderFigure(radius, height),
    answer: `${result}pi cm3`, answerRule: { type: 'volume', requiredUnit: 'cm3', valueRule: { type: 'piMultiple' } },
    inputTools: ['pi', 'power'],
    correction: present(`La formule est ${math(String.raw`V=\pi r^2h.`)} ${math(`V=\\pi\\times${radius}^2\\times${height}.`)}
      On obtient ${math(volume(result) + '.')}`),
    choices: [result, radius * height, (2 * radius) ** 2 * height, radius ** 2]
      .filter((value, index, values) => values.indexOf(value) === index)
      .concat([result * 2]).slice(0, 4).map(value => ({ value, tex: volume(value) })),
    sourceData: { radius, height, result }
  });
}

const scratchSource = `quand @greenFlag est cliqué
demander [Choisir un nombre] et attendre
mettre [variable v] à (réponse)
mettre [résultat v] à ((4) * (variable))
mettre [résultat v] à ((résultat) * (résultat))
mettre [résultat v] à ((résultat) - (150))
dire (regrouper [J'obtiens comme résultat] et (résultat))`;
const scratchBlockIds = ['flag', 'ask', 'input', 'multiply', 'square', 'subtract', 'say'];

function scratch(random) {
  const start = choose(scratchStarts, random);
  const product = 4 * start;
  const squared = product ** 2;
  const result = squared - 150;
  const times = `4\\times(${start})=${product}`;
  const square = `(${product})^2=${squared}`;
  const final = `${squared}-150=${result}`;
  const steps = [
    { active: ['ask', 'input'], html: `La réponse ${math(number(start))} est stockée dans « variable ».` },
    { active: ['multiply'], html: `« résultat » prend la valeur ${math(times + '.')}` },
    { active: ['square'], html: `« résultat » prend la valeur ${math(square + '.')}` },
    { active: ['subtract'], html: `« résultat » prend la valeur ${math(final + '.')}` },
    { active: ['say'], html: `Le lutin dit « J’obtiens comme résultat ${math(number(result))} ».` }
  ].map(step => ({ ...step, html: present(step.html) }));
  const values = [...new Set([result, product - 150, squared, 4 * start ** 2 - 150, squared + 150, product])].slice(0, 4);
  return question(random, {
    id: 9, title: 'Algorithmique et programmation', subtitle: 'Programme Scratch',
    prompt: `On considère le programme suivant. Quel résultat obtient-on si l’on choisit ${math(number(start))} comme nombre de départ ?`,
    figure: `<div class="training-scratch"><pre class="blocks">${scratchSource}</pre></div>`,
    answer: result, answerRule: { type: 'integer', numberOnly: true },
    correction: present(`« variable » vaut ${math(number(start) + '.')} « résultat » prend les valeurs ${math(number(product) + ',')} ${math(number(squared) + ',')} puis ${math(final + '.')}`),
    choices: numericOptions(values), sourceData: { start, product, squared, result },
    progressiveCorrection: { kind: 'scratch-reasoning', source: scratchSource, blockIds: scratchBlockIds, steps }
  });
}

function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function drawSession(seed) {
  const random = createRandom(seed ?? globalThis.crypto.getRandomValues(new Uint32Array(1))[0]);
  const [q1, q2, q3, q4, q5, q6, q7, q8, q9] = [
    decomposition, medianQuestion, pool, fractionAddition, factorization, translation, volumeConversion, cylinder, scratch
  ].map(build => build(random));
  const short = melangerTableau([q1, q2, q4, q5, q7], random);
  const first = melangerTableau([q3, ...short.slice(0, 4)], random);
  const second = melangerTableau([q6, q8, q9, short[4]], random);
  const questions = [...first, ...second].map((item, index) => {
    const wrap = html => `${trainingStyles}<div class="dnb-training-question${index === 5 ? ' dnb-training-page-two' : ''}">${html}</div>`;
    const question = typeof item.question === 'string' ? wrap(item.question)
      : Object.fromEntries(Object.entries(item.question).map(([mode, html]) => [mode, wrap(html)]));
    return { ...item, question };
  });
  return { questions, mixedRandom: random };
}

export default {
  title: 'Entraînement n° 1',
  series: 'Générale',
  training: true,
  questionCapacity: 9,
  shuffle: false,
  preserveQcmOrder: true,
  correctionMode: 'progressive',
  evaluationPrintStyles,
  drawSession
};
