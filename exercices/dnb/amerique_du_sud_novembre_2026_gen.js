import { formatAnswer } from '../../core/answerFormatting.js';
import { createExactRationalAnswerRule } from '../../core/exactRationalAnswerRule.js';
import { createNumberAnswerRule } from '../../core/numberAnswerRule.js';
import { validateFractionFormat } from '../../core/validators/fractionValidator.js';
import { equalityWrapStyles, formatEqualityChain } from '../equalityChainPresentation.js';
import { createCartesianPlaneSVG } from '../figures/cartesianPlaneFigure.js';
import { createRightTriangleSVG } from '../figures/rightTriangle.js';
import { median } from '../generators/median.js';
import { remediationMathPresentation } from '../remediationMathPresentation.js';
import { formatSpeedTimeAnswer } from '../speedTimePresentation.js';

const math = tex => String.raw`\(${tex}\)`;
const number = value => formatAnswer(value, 'math');
const equality = (...terms) => `<span class="dnb-sud-formula">${formatEqualityChain(terms, 'dnb-sud')}</span>`;
const numbers = (values, highlights = []) => `<div class="dnb-sud-list">${values.map((value, index) =>
  `<span${highlights.includes(index) ? ' class="dnb-sud-highlight"' : ''}>${math(number(value) + (index < values.length - 1 ? String.raw`\,;` : ''))}</span>`
).join('')}</div>`;

const styles = `<style>
.dnb-sud-question { width:100%; min-width:0; max-width:100%; }
.dnb-sud-question p, .dnb-sud-answer p { margin:.25em 0; }
.dnb-sud-list { display:flex; flex-wrap:wrap; justify-content:center; gap:.1em .45em; }
.dnb-sud-figure { margin:.4em auto; width:100%; break-inside:avoid; }
.dnb-sud-figure svg { display:block; width:100%; height:auto; }
.dnb-sud-area-prompt { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:.3em 1em; }
.dnb-sud-area-figure { max-width:270px; }
.dnb-sud-area-prompt .dnb-sud-area-figure { margin-inline:0; }
.dnb-sud-symmetry-figure { max-width:660px; }
.dnb-sud-answer, .answer-feedback-label:has(+ .dnb-sud-answer),
#feedback .correction-text:has(.dnb-sud-answer),
.progressive-correction:has(.dnb-sud-answer) { color:var(--correction-red); }
.answer-feedback-label:has(+ .dnb-sud-answer) { display:inline; }
.dnb-sud-highlight-list .dnb-sud-list { color:#eee; }
.dnb-sud-highlight-list .dnb-sud-highlight { color:var(--correction-red); }
.evaluation-answer:has(.dnb-sud-answer) { --correction-red:#FF8A80; }
.evaluation-answer .dnb-sud-highlight-list .dnb-sud-list { color:#111; }
.evaluation-question:has(.evaluation-answer .dnb-sud-figure) .dnb-sud-question .dnb-sud-figure { display:none; }
.evaluation-question:has(.dnb-sud-question) { break-inside:avoid; }
.evaluation-answer .dnb-sud-area-figure [data-triangle-side="leg1"],
.evaluation-answer .dnb-sud-area-figure [data-triangle-side="leg2"],
.flash-reader:has(#feedback .dnb-sud-area-reveal) #question [data-triangle-side="leg1"],
.flash-reader:has(#feedback .dnb-sud-area-reveal) #question [data-triangle-side="leg2"] {
  stroke:var(--correction-red); stroke-width:6;
}
.dnb-sud-symmetry-figure polyline:nth-child(n+3),
.dnb-sud-symmetry-figure .dnb-sud-origin { visibility:hidden; }
.evaluation-answer .dnb-sud-symmetry-figure polyline:nth-child(n+3),
.evaluation-answer .dnb-sud-symmetry-figure .dnb-sud-origin,
.flash-reader:has(#feedback .dnb-sud-symmetry-reveal) #question .dnb-sud-symmetry-figure polyline:nth-child(n+3),
.flash-reader:has(#feedback .dnb-sud-symmetry-reveal) #question .dnb-sud-origin {
  visibility:visible; color:var(--correction-red); fill:var(--correction-red);
}
.evaluation-answer .dnb-sud-symmetry-figure polyline:nth-child(n+3),
.flash-reader:has(#feedback .dnb-sud-symmetry-reveal) #question .dnb-sud-symmetry-figure polyline:nth-child(n+3) {
  stroke:var(--correction-red); fill:none;
}
.progressive-correction:has(.dnb-sud-median-highlight) .dnb-sud-median-ordered { display:none; }
@media screen and (max-width:600px) {
  .flash-reader:has(.dnb-sud-question) .question-container { min-width:0; }
  .flash-reader .dnb-sud-question, .flash-reader:has(.dnb-sud-question) #feedback,
  .flash-reader:has(.dnb-sud-question) #qcm-buttons button { font-size:20px; }
  .flash-reader:has(.dnb-sud-question) #mode-control,
  .flash-reader:has(.dnb-sud-question) #mode-control > div { flex-wrap:wrap; justify-content:center; max-width:100%; }
  .flash-reader:has(.dnb-sud-question) #mixed-qcm-control { flex-basis:100%; justify-content:center; margin-left:0 !important; }
}
${equalityWrapStyles('dnb-sud')}
</style>`;

const areaSide = (label, labelOffset) => ({
  label, labelOffset, labelRotation:0, fontSize:22, strokeWidth:3, color:'currentColor',
  labelColor:'currentColor', annotation:{text:''}
});
const areaFigure = `<div class="dnb-sud-figure dnb-sud-area-figure">${createRightTriangleSVG({
  vertices:['D','E','F'], rotation:-20, markSides:true,
  dimensions:{leg1:320,leg2:240},
  rightAngle:{visible:true,size:32},
  sides:{leg1:areaSide('4 cm',22),leg2:areaSide('3 cm',43),hypotenuse:areaSide('5 cm',22)}
})}</div>`;

const vertices = {
  A:[-4.6,-0.2], B:[-3,1], C:[-0.4,0.2], D:[4.6,0.2], E:[0.4,-0.2], F:[3,-1]
};
const path = names => ({points:names.map(name => vertices[name])});
const labelOffsets = { A:[-9,19], B:[0,-10], C:[0,-10], D:[13,4], E:[0,19], F:[0,21] };
const symmetryFigure = `<div class="dnb-sud-figure dnb-sud-symmetry-figure">${createCartesianPlaneSVG({
  width:700,height:215,padding:{left:38,right:38,top:29.5,bottom:29.5},
  range:{xMin:-4.8,xMax:4.8,yMin:-1.2,yMax:1.2},
  axes:{},grid:{},
  polylines:['ACBA','DEFD','AD','BF','CE'].map(names => path([...names])),
  texts:[
    ...Object.entries(vertices).map(([text,[x,y]]) => ({
      text,x,y,dx:labelOffsets[text][0],dy:labelOffsets[text][1],fontSize:24
    })),
    {text:'+',x:0,y:0,dy:7,fontSize:23,className:'dnb-sud-origin'},
    {text:'O',x:0,y:0,dx:10,dy:-13,fontSize:24,className:'dnb-sud-origin'}
  ]
}).replace('aria-label="Repère cartésien"', 'aria-label="Triangles ABC et EDF"')}</div>`;

function composeProse(html) {
  // Garder les paragraphes, les SVG et les chaînes TeX déjà composées.
  return html.split(/(<svg\b[\s\S]*?<\/svg>|\\\([\s\S]*?\\\)|<[^>]+>)/g)
    .map(part => part.startsWith('<') || part.startsWith(String.raw`\(`) ? part : remediationMathPresentation(part))
    .join('');
}

function present({question, correction, figure = '', reveal = '', stages, ...definition}) {
  const wrap = (html, state = '') => `<div class="dnb-sud-answer ${state}">${html}</div>`;
  const showFigure = figure && reveal;
  const correctionContent = composeProse(correction);
  const staticCorrection = wrap((showFigure ? figure : '') + correctionContent, reveal);
  return {
    ...definition,
    question:`<div class="dnb-sud-question">${styles}${composeProse(question)}</div>`,
    correctionLabel:'Réponse :',
    display_answer:{direct:staticCorrection,qcm:staticCorrection},
    renderResponseCorrection:() => wrap(correctionContent,reveal),
    ...(stages && {
      correctionMode:'progressive',
      progressiveCorrection:{kind:'steps',steps:stages.map(({html,state}) => ({html:wrap(composeProse(html),state)}))}
    })
  };
}

const urn = [2,7,9,12,17,19,22,25,27,729];
const notes = [13,12,11,13,15,14,17,9];
const ordered = [...notes].sort((a,b) => a-b);
const medianWork = equality(String.raw`\dfrac{${ordered[3]}+${ordered[4]}}{2}`,number(median(ordered)));
const sortedNotes = `<p>On range les valeurs dans l’ordre croissant.</p>${numbers(ordered,[3,4])}`;
const areaWork = equality(String.raw`\text{Aire}`,String.raw`\dfrac{4\times3}{2}`,String.raw`6~\mathrm{cm}^{2}`);
const symmetryWork = `<p>${math('[AD]')}, ${math('[BF]')} et ${math('[CE]')} ont pour milieu commun ${math('O')}.</p>`;
const symmetryConclusion = `La transformation est une symétrie centrale de centre ${math('O')}.`;
const speedOptions = ['48 km/h','0,8 km/h','24 km/h','144 km/h'].map(formatSpeedTimeAnswer);

export default {
  title:'Amérique du Sud — 25 novembre 2026',
  series:'Générale',
  shuffle:false,
  questions:[
    {
      id:'q1',title:'Probabilités',subtitle:"Calcul d'une probabilité",
      question:`<p>Une urne opaque contient ${math('10')} boules indiscernables au toucher.</p>
        <p>Sur chaque boule est inscrit un nombre différent parmi les ${math('10')} nombres suivants :</p>
        ${numbers(urn)}
        <p>On réalise l’expérience aléatoire suivante : on tire une boule et on regarde son numéro.</p>
        <p>Donner la probabilité de tirer une boule portant un nombre pair.</p>`,
      answers:['3/10'],answerRule:{type:'probability'},
      possible_answers:['3/10','7/10','3/7','1/10'],
      correction:`<div class="dnb-sud-highlight-list">${numbers(urn,[0,3,6])}</div><p>Il y a ${math('3')} numéros pairs parmi ${math('10')} numéros. La probabilité est ${math(String.raw`\dfrac{3}{10}`)}.</p>`
    },
    {
      id:'q2',title:'Calcul numérique',subtitle:'Soustraction de fractions',
      question:`Calculer : ${math(String.raw`\dfrac{2}{5}-\dfrac{1}{7}`)}`,
      answers:['9/35'],
      answerRule:createExactRationalAnswerRule(input => validateFractionFormat(input).valid, 'Une fraction égale au résultat est attendue.'),
      possible_answers:['9/35','1/2','19/35','1/35'],
      correction:equality(String.raw`\dfrac{2}{5}-\dfrac{1}{7}`,String.raw`\dfrac{14}{35}-\dfrac{5}{35}`,String.raw`\dfrac{9}{35}`)
    },
    {
      id:'q3',title:'Grandeurs et mesures',subtitle:"Aire d'un triangle",
      question:`<div class="dnb-sud-area-prompt"><span>Quelle est l’aire de la figure représentée ci-contre ?</span>${areaFigure}</div>`,
      answers:['6 cm2'],answerRule:{type:'area'},inputTools:['power'],
      possible_answers:[6,12,10,5].map(value => math(String.raw`${value}~\mathrm{cm}^{2}`)),
      figure:areaFigure,reveal:'dnb-sud-area-reveal',correction:areaWork,
      stages:[
        {html:`<p>Les côtés ${math('[DE]')} et ${math('[DF]')} sont perpendiculaires.</p>`,state:'dnb-sud-area-reveal'},
        {html:`Réponse : ${areaWork}`,state:'dnb-sud-area-reveal'}
      ]
    },
    {
      id:'q4',title:'Transformations',subtitle:'Symétrie centrale',answerMode:'qcm',
      question:`<p>Les triangles ${math('\\mathrm{ABC}')} et ${math('\\mathrm{EDF}')} sont égaux.</p>${symmetryFigure}
        <p>Quelle transformation permet de passer du triangle ${math('\\mathrm{ABC}')} au triangle ${math('\\mathrm{EDF}')} ?</p>
        <p>Sur la copie, recopier la réponse correcte parmi les propositions suivantes :</p>`,
      answers:['Une symétrie centrale.'],answerRule:{type:'symbolicExact'},
      possible_answers:['Une symétrie centrale.','Une symétrie axiale.','Une translation.'],
      qcmRenderAnswer:value => math(String.raw`\text{${value}}`),
      figure:symmetryFigure,reveal:'dnb-sud-symmetry-reveal',correction:symmetryWork+`<p>${symmetryConclusion}</p>`,
      stages:[
        {html:symmetryWork,state:'dnb-sud-symmetry-reveal'},
        {html:`Réponse : ${symmetryConclusion}`,state:'dnb-sud-symmetry-reveal'}
      ]
    },
    {
      id:'q5',title:'Arithmétique',subtitle:"Diviseurs d'un entier",
      question:`Donner un diviseur de ${math('297')} autre que ${math('1')} et lui-même.`,
      answers:['3','9','11','27','33','99'],answerRule:{type:'integer'},qcmAnswer:'3',
      possible_answers:['3','1','297','7'],qcmNumberFormat:'math',
      correction:equality('297',String.raw`3\times99`,String.raw`9\times33`,String.raw`11\times27`)+
        '<p>Les six réponses possibles sont les suivantes.</p>'+numbers([3,9,11,27,33,99])
    },
    {
      id:'q6',title:'Calcul littéral',subtitle:"Valeur d'une expression",
      question:`<p>On considère l’expression ${math('A=-3x+5')}.</p><p>Calculer la valeur de ${math('A')} pour ${math('x=4')}.</p>`,
      answers:['-7'],answerRule:createNumberAnswerRule(-7),possible_answers:['-7','7','-17','17'],qcmNumberFormat:'math',
      correction:equality('A',String.raw`-3\times4+5`,'-12+5','-7')
    },
    {
      id:'q7',title:'Proportionnalité',subtitle:'Pourcentage',
      question:`<p>Dans une association de ${math('250')} adhérents, il y a ${math('130')} femmes.</p>
        <p>Calculer le pourcentage de femmes dans cette association.</p>`,
      answers:['52%'],answerRule:{type:'percentage',expectedValue:.52},
      possible_answers:['52','48','0{,}52','13'].map(value => math(String.raw`${value}\,\%`)),
      correction:equality(String.raw`\dfrac{130}{250}`,String.raw`\dfrac{52}{100}`,String.raw`52\,\%`)
    },
    {
      id:'q8',title:'Grandeurs et mesures',subtitle:'Vitesse moyenne',
      question:`<p>Une cycliste a parcouru ${math(String.raw`2{,}4~\mathrm{km}`)} en ${math('3')} minutes.</p>
        <p>Calculer la vitesse moyenne en kilomètres par heure.</p>`,
      answers:['48 km/h'],answerRule:{type:'speed',requiredUnit:'km/h'},possible_answers:speedOptions,
      correction:`<p>${equality(String.raw`60~\mathrm{min}`,String.raw`20\times3~\mathrm{min}`)}</p>
        <p>En ${math('60')} minutes, la cycliste parcourrait ${equality(String.raw`2{,}4\times20`,String.raw`48~\mathrm{km}`)}.</p>
        <p>Sa vitesse moyenne est donc de ${formatSpeedTimeAnswer('48 km/h')}.</p>`
    },
    {
      id:'q9',title:'Statistiques',subtitle:'Médiane',
      question:`<p>Quelle est la médiane de cette série de nombres ?</p>${numbers(notes)}`,
      answers:['13'],answerRule:createNumberAnswerRule(13),
      possible_answers:[13,12.5,14,15].map(value => math(number(value))),
      correction:`<div class="dnb-sud-highlight-list">${sortedNotes}</div>${medianWork}`,
      stages:[
        {html:`<p>On range les valeurs dans l’ordre croissant.</p>${numbers(ordered)}`,state:'dnb-sud-median-ordered'},
        {html:`<div class="dnb-sud-highlight-list"><p>Les deux valeurs centrales sont aux rangs ${math('4')} et ${math('5')}.</p>${numbers(ordered,[3,4])}</div>`,state:'dnb-sud-median-highlight'},
        {html:`Réponse : ${medianWork}`}
      ]
    }
  ].map(present)
};
