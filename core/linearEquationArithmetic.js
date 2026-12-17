import { addRational, compareRational, invertRational, multiplyRational, rational, reduceRational } from './rationalArithmetic.js';

export const negateRational = value => rational(-value.numerator, value.denominator);
export const subtractRational = (left, right) => addRational(left, negateRational(right));
export const divideRational = (left, right) => reduceRational(multiplyRational(left, invertRational(right)));
export const linearValueKey = ({ numerator, denominator }) => denominator === 1n ? String(numerator) : `${numerator}/${denominator}`;

export function expandLinearSide(side) {
  return side.flatMap(term => term.terms ? expandLinearSide(term.terms).map(({ degree, value }) => ({
    degree, value: reduceRational(multiplyRational(term.factor, value)), product: [term.factor, value]
  })) : [term]);
}

export function reduceLinearSide(side) {
  const coefficients = [rational(0n), rational(0n)];
  for (const { degree, value } of expandLinearSide(side)) {
    coefficients[degree] = addRational(coefficients[degree], value);
  }
  const [constant, slope] = coefficients;
  return { slope, constant };
}

export function evaluateLinearSide({ slope, constant }, value) {
  return addRational(multiplyRational(slope, value), constant);
}

export function solveLinearEquation(left, right) {
  const members = [reduceLinearSide(left), reduceLinearSide(right)];
  const coefficient = subtractRational(members[0].slope, members[1].slope);
  const constant = subtractRational(members[1].constant, members[0].constant);
  return { members, coefficient, constant,
    solution: coefficient.numerator === 0n ? null : divideRational(constant, coefficient) };
}

export function linearEquationSteps(left, right, { detailed = false, swapped = false } = {}) {
  const { members: [l, r], coefficient, constant, solution } = solveLinearEquation(left, right);
  if (!solution) throw new RangeError('Une solution unique est requise.');
  const x = value => ({ degree: 1, value });
  const number = value => ({ degree: 0, value });
  const nonzero = terms => terms.filter(({ value }) => value.numerator !== 0n);
  const rows = [];
  const row = (a, b, divisor) => rows.push({ left: swapped ? b : a, right: swapped ? a : b, divisor });
  row(left, right);
  if ([...left, ...right].some(term => term.terms)) row(expandLinearSide(left), expandLinearSide(right));
  const reducedLeft = nonzero([x(l.slope), number(l.constant)]);
  const reducedRight = nonzero([x(r.slope), number(r.constant)]);
  row(reducedLeft, reducedRight);

  const moves = nonzero([x(negateRational(r.slope)), number(negateRational(l.constant))]);
  if (moves.length) {
    if (detailed) row([...reducedLeft, ...moves], [...reducedRight, ...moves]);
    else row(nonzero([x(l.slope), x(negateRational(r.slope))]), [number(r.constant), ...nonzero([number(negateRational(l.constant))])]);
  }
  row([x(coefficient)], [number(constant)]);
  if (compareRational(coefficient, rational(1n)) !== 0) {
    if (detailed) row([x(coefficient)], [number(constant)], coefficient);
    // L'écriture du quotient avant réduction sert de témoin de la simplification.
    const raw = rational(constant.numerator * coefficient.denominator, constant.denominator * coefficient.numerator);
    if (raw.denominator !== 1n && (raw.numerator !== solution.numerator || raw.denominator !== solution.denominator)) {
      rows.push({ left: [x(rational(1n))], right: [{ ...number(solution), raw }] });
    }
  }
  rows.push({ left: [x(rational(1n))], right: [number(solution)], final: true });
  return rows;
}
