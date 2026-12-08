import { createGeneratedQuestion, integer, math } from './generatedQuestion.js';

export function createSupplementaryAngleQuestion(random) {
  const draw = integer(20, 159, random);
  const angle = draw < 90 ? draw : draw + 1;
  const result = 180 - angle;
  const degrees = value => String.raw`${value}^\circ`;
  const choices = [...new Set([result, angle, Math.abs(90 - angle), 360 - angle, 180])].slice(0, 4);
  return createGeneratedQuestion(random, {
    title: 'Géométrie', subtitle: 'Angle supplémentaire',
    questionText: `Donner la mesure de l’angle supplémentaire à un angle de ${math(degrees(angle))}.`,
    answer: result, answerRule: { type: 'valueWithUnit', requiredUnit: '°', valueRule: { type: 'integer' } },
    choices, formatChoice: value => math(degrees(value)),
    correction: `Deux angles supplémentaires ont une somme de ${math(degrees(180))}.<br>${math(`${degrees(180)}-${degrees(angle)}=${degrees(result)}.`)}`,
    sourceData: { angle, result }
  });
}
