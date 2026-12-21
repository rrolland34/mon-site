import {factorizationTypes} from '../../exercices/generators/algebraFactorization.js';

const decimal={allowDecimalCoefficients:true};
const fractions={allowFractionalCoefficients:true};
const higher={maxDegree:6,maxIntermediateDegree:6};
export const extensions=[
  ...factorizationTypes.map(type=>[type,4,{}]),
  ['F2',1,fractions],['F2',2,decimal],['F2',3,{...fractions,requireMaximalNumericFactor:true}],
  ['F6',1,fractions],['F6',2,decimal],
  ['F7',2,{...fractions,allowTermCancellation:false}],['F7',3,{...decimal,requireTermCancellation:true}],
  ['F7',5,{...higher,termCount:3}],
  ...['F8','F9','F10','F11','F12','F13'].map(type=>[type,6,higher]),
  ...['F11','F12','F13'].flatMap(type=>[[type,1,higher],[type,2,{...higher,...decimal}]]),
  ['F4',7,higher],['F16',1,{}],['F16',2,decimal],['F16',3,fractions],
  ['F16',6,higher]
];
export function config([factorizationTypes,variableCount,extra]) {
  return {construction:'extended',factorizationTypes,variableCount,
    allowedVariables:[...'xyztuvabcdefghijklmnopqrsw'].slice(0,variableCount),
    shuffleTerms:true,shuffleFactors:true,...extra};
}
