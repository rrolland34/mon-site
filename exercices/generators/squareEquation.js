import { linearValueKey } from '../../core/linearEquationArithmetic.js';
import { serialize } from '../../core/quadraticSurdArithmetic.js';
import { linearCalculationPresets } from './linearEquationDomains.js';
import { getCalculationPreset } from './calculationProfiles.js';
import { pick } from './generatedQuestion.js';
import { prepareSquares } from './squareEquationIndex.js';
import { renderSquareQuestion } from './squareEquationPresentation.js';

const defaults = {
  equationTypes:'simple-square', radicandTypes:'all', calculationProfile:'written-easy',
  allowedVariables:['x'], requiredSolutionKinds:[], correctionStyle:'detailed',
  allowNegativeCoefficients:false, allowDecimalCoefficients:false, allowFractionalCoefficients:false,
  allowIntegerSolutions:true, allowDecimalSolutions:false, allowNonTerminatingFractionSolutions:false,
  allowIrrationalSolutions:true, allowSingleSolution:false, allowNoSolution:false, allowTrivialTerms:false,
  shuffleMembers:false, shuffleTerms:false, simplifyRadicals:true, requireSimplifiedRadicals:false, requireIrreducible:false
};

export function createSquareEquationGenerator(options = {}) {
  const o = {...defaults,...options};
  for (const [key,value] of Object.entries(defaults)) {
    if (typeof value === 'boolean' && typeof o[key] !== 'boolean') throw new RangeError(key+' doit être booléen.');
  }
  if (!Array.isArray(o.allowedVariables) || !o.allowedVariables.length ||
    o.allowedVariables.some(x => typeof x !== 'string' || !/^[a-z]$/.test(x)) ||
    !['detailed','concise'].includes(o.correctionStyle)) throw new RangeError('Variable ou style invalide.');
  const p = getCalculationPreset(linearCalculationPresets,o.calculationProfile);
  const generate = prepareSquares(o,p);
  const draw = random => ({...generate(random),variable:pick(o.allowedVariables,random),calculationProfile:o.calculationProfile});
  function data({a,b,c,d,e,k,solutions,root,...rest}) {
    return {...rest,...Object.fromEntries(Object.entries({a,b,c,d,e,k}).map(([key,value]) => [key,linearValueKey(value)])),
      solutions:solutions.map(serialize)};
  }
  return Object.assign(random => {
    const x = draw(random);
    return renderSquareQuestion(random,x,{...o,decimals:o.allowDecimalCoefficients ? p.decimals : 0},data(x));
  },{drawData:random => data(draw(random))});
}
