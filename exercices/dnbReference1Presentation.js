import { decimalFractionText } from './decimalFractionPresentation.js';

// Présentation locale du seul sujet de référence n° 1 : les valeurs de
// validation, les calculs, les choix canoniques et les SVG restent intacts.
const math = tex => String.raw`\(${tex}\)`;
function expression(tex) {
  const value=tex.trim().replace(/(\d),(?=\d)/g,'$1{,}');
  if(!value)return '';
  // La liste de nombres n'est pas un calcul : chaque nombre reste entier.
  if(value.includes(String.raw`\qquad`))return '<span class="dnb-reference1-number-list">'+value.split(String.raw`\qquad`).map(part=>'<span>'+expression(part)+'</span>').join('')+'</span>';
  if(value.includes(String.raw`,\quad`))return value.split(/(?<=,)\\quad/).map(expression).join(' ');
  const ordered=value.split('<');
  if(ordered.length===4)return math(String.raw`\begin{gathered}${ordered.slice(0,2).join('<')}\\{}<${ordered.slice(2).join('<')}\end{gathered}`);
  // Couper entre les termes, jamais dans une puissance ni un nombre décimal.
  if(value===String.raw`\mathrm{B}=3{,}1\times10^2-5\times10+2{,}1\times10^{-1}`)
    return math(String.raw`\begin{gathered}\mathrm{B}=3{,}1\times10^2\\{}-5\times10+2{,}1\times10^{-1}\end{gathered}`);
  const parts=value.split('=');
  const ratios=parts.every(part=>part.startsWith(String.raw`\dfrac{\mathrm{`));
  if(parts.length>1 && !ratios && (parts.length>2 && value.length>20 || value.length>32)) {
    const shortLeft=/^(?:\\mathrm\{[A-Z]+\}|[A-Za-z])$/.test(parts[0]);
    const rows=shortLeft?[parts.slice(0,2).join('='),...parts.slice(2).map(p=>'{}='+p)]
      :[parts[0],...parts.slice(1).map(p=>'{}='+p)];
    return math(String.raw`\begin{gathered}${rows.join(String.raw`\\`)}\end{gathered}`);
  }
  return math(value);
}
function presentTex(tex) {
  // Une valeur monétaire et son symbole restent dans la même expression.
  return tex.split(/(\\text\{(?!€\})[^{}]*\})/g).map(part=>{
    const prose=/^\\text\{([^{}]*)\}$/.exec(part);
    return prose ? (prose[1].trim()?decimalFractionText(prose[1].trim()):'') : expression(part);
  }).filter(Boolean).join(' ');
}
export function presentReference1HTML(html) {
  return html.split(/(<svg\b[\s\S]*?<\/svg>|<style\b[\s\S]*?<\/style>|<[^>]+>|\\\([\s\S]*?\\\))/g)
    .map(part=>part.startsWith('<')?part:part.startsWith(String.raw`\(`)?presentTex(part.slice(2,-2))
      :part.trim()?decimalFractionText(part.trim()):part).join(' ').trim();
}
const styles=`<style>
.dnb-reference1-number-list { display:inline-flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:.5em 1em; max-width:100%; }
.flash-reader #question > .dnb-reference1-question { width:100%; max-width:100%; min-width:0; }
.flash-reader:has(.dnb-reference1-question) .main-content .question-container { min-width:0; }
@media (max-width:600px) {
  .flash-reader .dnb-reference1-question,
  .flash-reader:has(.dnb-reference1-question) #feedback,
  .flash-reader:has(.dnb-reference1-question) #qcm-buttons button { font-size:20px; }
  .flash-reader:has(.dnb-reference1-question) #mode-control,
  .flash-reader:has(.dnb-reference1-question) #mode-control > div { flex-wrap:wrap; justify-content:center; max-width:100%; }
  .flash-reader:has(.dnb-reference1-question) #mixed-qcm-control { flex-basis:100%; justify-content:center; margin-left:0 !important; }
}
</style>`;
const reductionStyles = `<style>
.answer-feedback-label:has(+ .dnb-reference1-reduction) { display:inline; color:#FF8A80; }
.dnb-reference1-reduction,
#feedback .correction-text:has(.dnb-reference1-reduction) { color:#FF8A80; }
.evaluation-answer:has(.dnb-reference1-reduction) { --correction-red:#FF8A80; }
@media screen and (max-width:900px) {
  .flash-reader .dnb-reference1-reduction {
    display:block; container-type:inline-size; width:100%;
  }
  .dnb-reference1-reduction mjx-mrow.dnb-reference1-chain {
    display:flex; flex-wrap:wrap; justify-content:center; gap:.2em 0; max-width:100cqi;
  }
  .dnb-reference1-chain .dnb-reference1-term { flex:none; }
  .dnb-reference1-reduction mjx-assistive-mml {
    width:1px !important; height:1px !important; overflow:hidden !important;
  }
}
</style>`;

function presentReduction(question) {
  const terms = question.display_answer.slice(2, -2).split('=');
  const chain = terms.map((term, index) =>
    String.raw`\class{dnb-reference1-term}{${index ? '{}=' : ''}${term}}`).join('');
  const correction = `<span class="dnb-reference1-reduction">${math(String.raw`\class{dnb-reference1-chain}{${chain}}`)}</span>`;
  return {
    display_answer: { direct: correction, qcm: correction },
    correctionLabel: 'Réponse :',
    renderResponseCorrection: () => correction
  };
}

export function presentReference1Question(question) {
  const reduction = question.id === 'q6';
  return {
    ...question,
    question:`<div class="dnb-reference1-question">${styles}${reduction ? reductionStyles : ''}${presentReference1HTML(question.question)}</div>`,
    ...(reduction ? presentReduction(question) : {display_answer:presentReference1HTML(question.display_answer)}),
    qcmRenderAnswer:presentReference1HTML,
    ...(question.progressiveCorrection?{progressiveCorrection:{...question.progressiveCorrection,
      steps:question.progressiveCorrection.steps.map(step=>({...step,html:presentReference1HTML(step.html)}))}}:{})
  };
}
