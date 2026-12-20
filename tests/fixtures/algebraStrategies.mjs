import { planAlgebra } from '../../core/algebraStrategies.js';
import { algebraPresentation } from '../../exercices/algebraPresentation.js';
import { createQuestion } from '../../core/questionFactory.js';
export const full={requirements:{requireFullyFactorized:true}};
export const via={goal:'develop',required:'factor'};
export const examples=[
 ['2x+3x²','x(3x+2)'],['4x²-20x','4x(x-5)'],
 ['(x-1)²+(x-1)(2x-1)','(x-1)(3x-2)'],
 ['(4x-3)(2x+1)-(4x-3)²','(4x-3)(-2x+4)'],
 ['(4x-3)(2x+1)-(4x-3)²','-2(4x-3)(x-2)',full],
 ['4(2x+3)+2x+3','5(2x+3)'],['4(2x+3)-2x-3','3(2x+3)'],
 ['(2x+1)(x-3)+(3-x)(x+4)','(x-3)²'],
 ['(2x+6)(4x-1)+(x+3)(2x+5)','(x+3)(10x+3)'],
 ['9x^4-25y²','(3x²-5y)(3x²+5y)'],['4x²+12xy+9y²','(2x+3y)²'],
 ['x^4-6x²+9','(x²-3)²'],['(x+2)²-(2x-1)²','(-x+3)(3x+1)'],
 ['x²/4-1/9','(x/2-1/3)(x/2+1/3)'],
 ['x²-9+(x-3)(2x+5)','(x-3)(3x+8)'],['x²-9-(x-3)(2x+5)','-(x-3)(x+2)'],
 ['4x²+12x+9+(2x+3)(x-1)','(2x+3)(3x+2)'],
 ['x^4-16','(x-2)(x+2)(x²+4)',full],['12x²-27','3(2x-3)(2x+3)',full],
 ['2x^3+12x²+18x','2x(x+3)²',full],
 ['(x+3)²-x²','6x+9',via],['(x+1)(x+2)-(x+1)x','2x+2',via],
 ['(2x+5)²-(2x-5)²','40x',via],['(3x-7)(5x+12)-(3x-7)(5x+10)','6x-14',via],
 ['2x+4(2x+3)+3','5(2x+3)'],['-3+4(2x+3)-2x','3(2x+3)']
];
export const settings=['detailed','concise'].flatMap(correctionStyle =>
 ['factor-and-operator','factor-only'].flatMap(factorHighlightMode =>
 [true,false].map(highlightTransformations=>({correctionStyle,factorHighlightMode,highlightTransformations,
 showIdentityFormula:highlightTransformations,showDistributivityFormula:factorHighlightMode==='factor-only'}))));
export const browserExamples = [...examples.slice(0,14), examples[14],examples[17],examples[22]];
export function witnesses(options) {
 const title='Calcul littéral';
 const questions=browserExamples.map(([input,answer,config],i)=>{
   const {styles,correction,...progression}=algebraPresentation(planAlgebra(input,config).steps,
     {...options,label:String.fromCharCode(65+i-(i>=4?1:0))});
   return createQuestion({title,subtitle:config?.goal ? 'Développer et réduire' : 'Factoriser',id:'strategy-'+i,
     questionText:styles+progression.progressiveCorrection.steps.find(s=>s.kind==='initial').html,
     answer,answerRule:{type:'algebra',...(config?.goal ? {requireDeveloped:true,requireReduced:true} : {requireFactorized:true,...config?.requirements})},displayAnswer:correction,...progression,
     renderResponseCorrection:()=>'<div class="explanation correction-text">'+correction+'</div>'});
 });
 return {title,name:title,questions};
}
