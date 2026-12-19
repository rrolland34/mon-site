import { distinctRationals, multiplyRational, rational, reduceRational } from './rationalArithmetic.js';
import { negateRational, solveLinearEquation } from './linearEquationArithmetic.js';

export function affineFactorFromRoot(slope, root) {
  if (!slope.numerator) throw new RangeError("Le coefficient d’un facteur affine doit être non nul.");
  return { slope, constant: negateRational(reduceRational(multiplyRational(slope, root))) };
}

export function affineFactorSide({ slope, constant }, reversed = false) {
  const terms = [{ degree: 1, value: slope }];
  if (constant.numerator) terms.push({ degree: 0, value: constant });
  return reversed ? terms.reverse() : terms;
}

export function solveAffineProduct(factors) {
  if (!factors.length) throw new RangeError('Un produit de facteurs affines est attendu.');
  const zero = [{ degree: 0, value: rational(0n) }];
  const roots = factors.map(factor => {
    const { solution } = solveLinearEquation(affineFactorSide(factor), zero);
    if (!solution) throw new RangeError("Le coefficient d’un facteur affine doit être non nul.");
    return solution;
  });
  return { roots, solutions: distinctRationals(roots) };
}
