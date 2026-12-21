import { gcd, rational, toExactDecimal } from '../../core/rationalArithmetic.js';
import { planAlgebra } from '../../core/algebraStrategies.js';
import { additive, verifyAlgebraSteps, signedAlgebraTerms, transformAlgebra } from '../../core/algebraTransformations.js';
import { polynomialContent, factorRules } from '../../core/algebraFactorization.js';
import { parseAlgebraExpression as parse, astToExactPolynomial as poly,
  serializeExactPolynomial as serialize, validateAlgebra } from '../../core/validators/algebraValidator.js';
import { melangerTableau } from '../../core/tableaux.js';
import { algebraPresentation, algebraChoice } from '../algebraPresentation.js';
import { createGeneratedQuestion, pick, integer } from './generatedQuestion.js';
import { calculationLimits, magnitudes, polynomialText, questionStyles, words, algebraFacts } from './algebraExpression.js';

const list = x => Array.isArray(x) ? x : [x];
const fail = reason => { throw RangeError('Factorisation — '+reason); };
const expand = s => polynomialText(serialize(poly(parse(s))));
const sum = terms => terms.join('+').replaceAll('+-','-');
const group = s => '('+s+')';
const mono = (a,x) => a==='1' && x ? x : a+x;
const power = (x,k) => k===1 ? x : x+'^'+k;
const common='common-expression', difference='difference-of-squares';
const plus='square-of-sum', minus='square-of-difference';

// Les constructeurs ne fournissent aucune étape de correction.
function content(c, numeric, literal) {
  const {vars, o, count, coef, constant, sign, int, terms, nonUnit}=c;
  const n=literal ? vars.length : 0;
  const max=Math.min(o.maxDegree,o.maxIntermediateDegree);
  const k=int(1,max-Math.max(0,n-1)-(count-1)+Number(!literal));
  const base=literal ? power(vars[0],k)+vars.slice(1).join('') : '';
  const factor=mono(numeric ? nonUnit() : '1',base);
  let divisor=0n;
  const xs=Array.from({length:count},(_,i)=>{
    const j=count-1-i;
    const letter=vars[i%vars.length];
    const x=j ? power(letter,j+(literal?0:k-1)) : '';
    const a=j ? coef() : numeric ? constant() : c.primitive(divisor);
    if(!numeric && j) divisor=gcd(divisor,BigInt(a));
    return sign(i)+mono(a,x);
  });
  if(!numeric && gcd(divisor,BigInt(xs.at(-1)))!==1n) return;
  return terms(xs.map(t=>expand(group(factor)+group(t))));
}

function identity(c, rule, reveal=false) {
  const {a,b,terms,sign,product,other}=c;
  const square=rule!==difference;
  const base=group(a+(rule===plus?'+':'-')+b);
  const structured=a.startsWith('(');
  const parts=[structured?a+'^2':expand(group(a)+'^2')];
  if(square) parts.push((rule===plus?'':'-')+(structured?'2'+a+group(b):expand('2'+group(a)+group(b))));
  parts.push((square?'':'-')+expand(group(b)+'^2'));
  const expr=terms(parts);
  return reveal ? expr+sign(1,'+')+product(base,other()) : expr;
}

function successive(c) {
  const {o,x,nonUnit,int,terms,vars,fourth}=c;
  if(vars.length===1 && o.maxDegree>=4 && o.maxIntermediateDegree>=4 && fourth && (c.onlyFourth || int(0,2)===0))
    return terms([expand(group(mono(fourth.coef(),x))+'^4'),'-'+expand(group(fourth.constant())+'^4')]);
  const literal=Math.min(o.maxDegree,o.maxIntermediateDegree)>=3 && int(0,1);
  const inside=identity(c,pick([plus,minus,difference],c.random));
  return expand(nonUnit()+(literal?x:'')+group(inside));
}

const families={
  F1:['content',c=>content(c,true,false)],
  F2:['content',c=>content(c,false,true)],
  F3:['content',c=>content(c,true,true)],
  F4:[common,c=>c.terms([c.int(0,1)?c.base+'^2':c.product(c.base,c.other()),
    c.sign(1)+c.product(c.base,c.other())])],
  F5:[common,c=>c.terms([c.product(c.base,c.other()),
    c.sign(1)+c.product(group(expand('-'+c.base)),c.other())])],
  F6:[common,c=>{
    const term=c.product(c.multiplier(),c.base);
    const bare=expand(c.sign(1)+c.base);
    return c.o.shuffleTerms && c.int(0,1)?bare+'+'+term:sum([term,bare]);
  }],
  F7:['content',c=>{
    const {x,coef,constant,nonUnit,sign,terms,o,int}=c;
    const target=nonUnit()+x+group(x+sign(1,'+')+constant());
    const first=coef();
    const cancel=o.requireTermCancellation || o.allowTermCancellation && o.maxIntermediateDegree>2 && int(0,2)===0;
    const split=mono(first,power(x,cancel?int(3,o.maxIntermediateDegree):2))+'+'+mono(coef(),x);
    const rest=expand(target+'-'+group(split));
    if(rest==='0' || !o.allowNegativeCoefficients && rest.includes('-')) return;
    return terms([...split.split('+'),...rest.match(/-?[^+-]+/g)]);
  }],
  F8:[plus,c=>identity(c,plus)],
  F9:[minus,c=>identity(c,minus)],
  F10:[difference,c=>identity(c,difference)],
  F11:[difference,c=>identity(c,difference,true),common],
  F12:[plus,c=>identity(c,plus,true),common],
  F13:[minus,c=>identity(c,minus,true),common],
  F14:[null,successive,'successive'],
  F15:[common,c=>{
    const {base,x,coef,nonUnit,product,terms,sign,other,int}=c;
    if(int(0,1)) {
      const n=nonUnit();
      return terms([product(expand(n+group(coef())+x),base),
        sign(1)+product(expand(n+group(coef())+x+'^2'),base)]);
    }
    return terms([product(other(),base),'-'+product(other(),base)]);
  },'successive'],
  F16:[common,c=>{
    const partner=c.other();
    const scale=c.scale(partner);
    if(!scale) return;
    return c.terms([c.product(group(expand(c.sign(1)+scale+c.base)),partner),
      c.sign(1)+c.product(c.base,c.other())]);
  }]
};
export const factorizationTypes=Object.freeze(Object.keys(families));

function context(o,type,random,pools) {
  const choose=values=>pick(values,random);
  const int=(a,b)=>a>b?fail(type+' : degré insuffisant'):integer(a,b,random);
  const vars=melangerTableau(o.allowedVariables,random).slice(0,o.variableCount);
  const [x,y='']=vars;
  // Mélanger les tirages libres avec des produits à bases entières pour
  // éviter l'explosion des dénominateurs sans exclure les rapports rationnels.
  let {C,K,N,fourth}=pools;
  if(pools.integral && int(0,3)!==0) {
    C=pools.integral.C;
    K=pools.integral.K;
    if(!['F1','F3','F7','F14','F15','F16'].includes(type)) K=pools.K;
  }
  const coef=()=>choose(C), constant=()=>choose(K);
  const nonUnit=()=>choose(N)??fail(type+' : facteur non unité nécessaire');
  const primitive=d=>choose(pools.K.filter(k=>gcd(d,BigInt(k))===1n))??constant();
  const multiplier=()=>choose(pools.M)??fail('F6 : multiplicateur entier ≥ 2 nécessaire');
  const sign=(i,positive='')=>o.allowNegativeCoefficients && i && int(0,1)?'-':positive;
  const product=(a,b)=>o.shuffleFactors && int(0,1)?b+(/^\d/.test(a)?'*':'')+a:a+b;
  const terms=ts=>sum(o.shuffleTerms?melangerTableau(ts,random):ts);
  const high=['F8','F9','F10'].includes(type)?Math.floor(Math.min(o.maxDegree,o.maxIntermediateDegree)/2):1;
  const a=mono(coef(),power(x,int(1,high))), b=mono(constant(),y?power(y,int(1,high)):'');
  const other=()=>group(mono(coef(),x)+sign(1,'+')+mono(constant(),y));
  const base=group(a+sign(1,'+')+b);
  // Le premier produit est multiplié par le rapport. Sa borne est nécessaire
  // avant toute compensation avec l'autre produit.
  function scale(partner) {
    if(o.allowDecimalCoefficients||o.allowFractionalCoefficients) return nonUnit();
    const coefficients=[...poly(parse(base+partner)).values()];
    const viable=N.filter(k=>coefficients.every(({numerator:n})=>
      (n<0n?-n:n)*BigInt(k)<=BigInt(calculationLimits[pools.profile][3])));
    return choose(viable);
  }
  return {o,random,vars,x,primitive,scale,onlyFourth:pools.onlyFourth,fourth:fourth && {coef:()=>choose(fourth.C),constant:()=>choose(fourth.K)},int,coef,constant,nonUnit,multiplier,sign,product,terms,a,b,other,base,
    count:choose(pools.counts)};
}

// Échantillonnage de Floyd sur les positions 1 à degree-1.
// Chaque sous-ensemble de size-1 coupures code une composition unique.
export function positiveExponents(degree,size,random) {
  if(!Number.isSafeInteger(size)||!Number.isSafeInteger(degree)||size<1||degree<size)
    fail('composition impossible');
  if(size===1) return [degree];
  if(size===degree) return Array(size).fill(1);
  const cuts=new Set();
  for(let end=degree-size+1;end<degree;end++) {
    const candidate=integer(1,end,random);
    cuts.add(cuts.has(candidate)?end:candidate);
  }
  const ends=[...cuts].sort((a,b)=>a-b);
  ends.push(degree);
  return ends.map((end,i)=>end-(ends[i-1]??0));
}

// Une case par monôme. Les lettres sont déjà permutées sans remise.
// La capacité restante garantit que chaque lettre sera placée.
function literals(c, capacities) {
  const {vars,int}=c;
  let left=capacities.reduce((a,b)=>a+b,0), offset=0;
  return capacities.map((cap,i)=>{
    left-=cap;
    const available=vars.length-offset;
    const min=Math.max(0,available-left,Number(!i && cap>0));
    const size=int(min,Math.min(cap,available));
    const letters=vars.slice(offset,offset+size);
    offset+=size;
    if(!size) return '';
    const exponents=positiveExponents(int(size,cap),size,c.random);
    return letters.map((letter,j)=>power(letter,exponents[j])).join('');
  });
}

// d est le degré commun aux plafonds avant et après réduction.
function layouts(type,d,n,count) {
  const patterns=[];
  const add=(...caps)=>{
    if(caps.reduce((a,b)=>a+b,0)>=n) patterns.push(caps);
  };
  if(['F1','F2','F3','F7'].includes(type)) {
    for(let k=type==='F1'?0:1;k<d;k++) {
      if(count<=n*(d-k)+1) add(k,...Array(count).fill(d-k));
      if(!k) break;
    }
  } else if(type==='F6') add(d,d);
  else if(['F8','F9','F10','F14'].includes(type)) {
    const h=Math.floor(d/2);
    if(h) add(h,h);
  } else {
    const reveal=['F11','F12','F13'].includes(type);
    for(let k=1;k<d && (!reveal || k*2<=d);k++)
      add(k,k,...Array(reveal?2:4).fill(d-k));
  }
  return patterns;
}

function extendedContent(c,type,caps) {
  const {vars,coef,constant,nonUnit,terms,int,sign,o}=c;
  const [factor,...parts]=literals(c,caps);
  const used=new Set(parts.filter(Boolean));
  if(!factor && type!=='F1') return;
  const missing=parts.filter(x=>!x).length;
  // En une lettre seule une constante empêche un facteur littéral commun.
  const constantRequired=type==='F1' && vars.length===1;
  // Compléter par des puissances distinctes ou par la constante.
  if(missing) {
    const free=[''];
    for(let k=1;k<=caps[1];k++) for(const v of vars) {
      const term=power(v,k);
      if(!used.has(term)) free.push(term);
    }
    for(let i=0;i<parts.length;i++) if(!parts[i]) {
      const j=constantRequired && free[0]===''?0:int(0,free.length-1);
      parts[i]=free[j];
      free[j]=free.at(-1);
      free.pop();
    }
  }
  if(type==='F1' && Object.keys(polynomialContent(poly(parse(sum(parts.map(x=>x||'1'))))).powers).length)
    return;
  const scale=type==='F2'?'1':nonUnit();
  const commonFactor=mono(scale,factor);
  const targets=parts.map((x,i)=>expand(group(commonFactor)+group(sign(i)+mono(x?coef():constant(),x))));
  if(type!=='F7') return terms(targets);
  // Scinder des monômes non nuls. Une annulation exige une autre clé.
  const pieces=[],remainders=[];
  for(const t of targets) {
    const [[key,num]]=serialize(poly(parse(t)));
    const x=key.replaceAll('*','').replace(/\^1(?!\d)/g,'');
    const a=(num.startsWith('-')?'-':'')+mono(coef(),x);
    const b=expand(t+'-'+group(a));
    if(b==='0'||(!o.allowNegativeCoefficients && b.startsWith('-'))) pieces.push(t);
    else {pieces.push(a);remainders.push(b);}
  }
  if(!remainders.length) return;
  if(o.requireTermCancellation || o.allowTermCancellation && o.allowNegativeCoefficients && int(0,2)===0) {
    const keys=poly(parse(sum(targets)));
    const choices=['',...vars.map(v=>power(v,int(1,o.maxIntermediateDegree)))];
    const x=choices.findLast(v=>!keys.has([...poly(parse(v||'1')).keys()][0]));
    if(x===undefined) return;
    const term=mono(x?coef():constant(),x);
    pieces.push(term);
    remainders.push('-'+term);
  }
  return terms([...pieces,...remainders]);
}

function extendedExpression(c,type,pool) {
  const caps=pick(pool.patterns,c.random);
  if(['F1','F2','F3','F7'].includes(type)) return extendedContent(c,type,caps);
  const [u,v,w='',z='',r='',s='']=literals(c,caps);
  const {sign,product,terms,int,random}=c;
  // Réserver une branche sans pondération supplémentaire. Les produits
  // de trois scalaires profitent plus souvent de petites amplitudes.
  const small=['F15','F16'].includes(type) && int(0,3)!==0;
  const {coef,constant}=small ? {
    coef:()=>pick(pool.smallC,random),constant:()=>pick(pool.smallK,random)
  }:c;
  let a=mono(coef(),u), b=mono(constant(),v);
  if(['F8','F9','F10','F11','F12','F13'].includes(type) && int(0,7)===0)
    a=group(a+sign(1,'+')+constant());
  const base=group(a+sign(1,'+')+b);
  const pair=(x,y)=>group(mono(coef(),x||c.x)+sign(1,'+')+mono(constant(),y));
  let index=0;
  const other=()=>index++?pair(r,s):pair(w,z);
  const ctx={...c,a,b,base,other};
  if(type==='F6') {
    const k=pick(pool.N,random);
    return families.F6[1]({...ctx,multiplier:()=>k.includes('/')?group(k):k});
  }
  if(type==='F14') {
    const inside=identity(ctx,pick([plus,minus,difference],random));
    return expand(c.nonUnit()+group(inside));
  }
  if(type==='F15') {
    const shared=small || int(0,1)?group(expand(c.nonUnit()+base)):base;
    return terms([product(shared,other()),'-'+product(shared,other())]);
  }
  if(type==='F16') {
    // Construire deux multiples d'une même base. Une branche conserve
    // le facteur unitaire, l'autre autorise deux échelles indépendantes.
    const k=pick(pool.N,random);
    const l=int(0,1)?'1':pick(pool.C,random);
    if(expand(k)===expand(l)) return;
    const left=group(expand(sign(1)+k+base)),right=group(expand(l+base));
    return terms([product(left,other()),sign(1)+product(right,other())]);
  }
  if(type==='F4' && (w||z||r||s || 2*caps[0]>pool.degree))
    return terms([product(base,other()),sign(1)+product(base,other())]);
  return families[type][1](ctx);
}

// Sérialisation de la réponse du plan, avec vérification par relecture exacte.
function notation(n) {
  switch(n.type) {
    case 'number': return n.lexeme;
    case 'variable': return n.name;
    case 'parentheses': return group(notation(n.expression));
    case 'unaryMinus': return '-'+notation(n.operand);
    case 'unaryPlus': return '+'+notation(n.operand);
    case 'power': return notation(n.base)+'^'+notation(n.exponent);
    case 'multiply': {
      const right=notation(n.right);
      if(right.startsWith('-')) return notation(n.left)+group(right);
      return notation(n.left)+(n.implicit && n.right.type!=='number'?'':'*')+right;
    }
    case 'divide': return notation(n.left)+'/'+notation(n.right);
    case 'add': return notation(n.left)+'+'+notation(n.right);
    case 'subtract': return notation(n.left)+'-'+notation(n.right);
    default: fail(n.type);
  }
}

function alternatives(ast) {
  const choices=new Map();
  function add(candidate) {
    const value=notation(candidate);
    const key=JSON.stringify(serialize(poly(parse(value))));
    if (!choices.has(key)) choices.set(key,value);
  }
  add(ast);
  function* mutations(n) {
    if(n.type==='add'||n.type==='subtract') yield {...n,type:n.type==='add'?'subtract':'add'};
    if(n.type==='power') yield n.base;
    if(n.type==='multiply') yield n.right;
    for(const key of ['expression','operand','left','right','base']) {
      if(!n[key] || n.type==='divide') continue;
      for(const child of mutations(n[key])) yield {...n,[key]:child};
    }
    if(n.type==='multiply') yield n.left;
    if(n.type==='number') yield parse(expand(n.lexeme+'+1'));
  }
  for(const candidate of mutations(ast)) {
    add(candidate);
    if(choices.size===4) break;
  }
  if(choices.size<4) add(parse('-'+group(notation(ast))));
  return [...choices.values()];
}

const prompts={
  requireNonTrivialFactorization:'Donner une factorisation non triviale.',
  requireMaximalNumericFactor:'Extraire le facteur numérique maximal.',
  requireMaximalLiteralFactor:'Extraire le facteur littéral maximal.',
  requireLinearFactors:'Les facteurs non constants doivent être de degré un.',
  requirePositiveNumericFactor:'Le facteur numérique doit être positif.'
};
const techniques={'content':'facteurs numériques et littéraux','common-expression':'facteurs composés',
  [difference]:'différence de carrés',[plus]:'carré d’une somme',[minus]:'carré d’une différence'};

function instruction(r) {
  const product=r.requireFactorized || r.requiredCommonFactor || Object.keys(prompts).some(k=>r[k]);
  let text=product?'Factoriser l’expression.':'Donner une expression équivalente.';
  if(r.requireFullyFactorized) {
    const names=(r.factorSearch?.rules??factorRules).map(rule=>techniques[rule.id]??fail(rule.id));
    text='Factoriser complètement avec les techniques suivantes. '+names.join(', ')+'.';
  }
  for(const [key,prompt] of Object.entries(prompts)) if(r[key]) text+=' '+prompt;
  if(r.minNonConstantFactors!=null) text+=' Donner au moins '+r.minNonConstantFactors+' facteurs non constants.';
  if(r.maxNonConstantFactors!=null) text+=' Donner au plus '+r.maxNonConstantFactors+' facteurs non constants.';
  if(!r.requiredCommonFactor) return words(text);
  return words(text+' Extraire le facteur suivant.')+algebraChoice(parse(r.requiredCommonFactor));
}

function within(steps,[,,,max,den]) {
  function* operands(ast) {
    yield* signedAlgebraTerms(ast);
    if(ast.type==='parentheses') yield* operands(ast.expression);
    if(ast.type==='multiply') {
      yield* operands(ast.left);
      yield* operands(ast.right);
    }
    if(ast.type==='power') yield* operands(ast.base);
  }
  for(const {ast} of steps) for(const term of operands(ast))
    for(const {numerator:n,denominator:d} of poly(term).values())
      if(d>den || (n<0n?-n:n)>BigInt(max)*d) return false;
  return true;
}

// Seules les lignes de présentation étendues changent. Les produits
// marqués gardent leurs références et la chaîne est revérifiée.
export function factorPresentationSteps(steps) {
  const result=steps.map(step=>{
    const {ast,kind}=step;
    if(kind==='recognize-identity' && additive(ast) && ast.left.type==='parentheses' &&
       additive(ast.left.expression)) return {...step,ast:{...ast,left:ast.left.expression}};
    if(kind!=='extract' || ast.type!=='multiply' || ast.right.type!=='parentheses') return step;
    const inside=ast.right.expression;
    if(inside.type!=='add' || inside.right.type!=='multiply' || inside.right.left.type!=='unaryMinus')
      return step;
    const right={...inside.right,left:inside.right.left.operand,implicit:inside.right.right.type==='parentheses'};
    const next={...ast,right:{...ast.right,expression:{...inside,type:'subtract',right}}};
    return {...step,ast:next,products:step.products?.map(p=>p===ast?next:p),distribution:'-'};
  });
  verifyAlgebraSteps(result,{developed:false,reduced:false,irreducible:false});
  return result;
}

function qualify(expression,type,profile,o,requirements,reject,extended) {
  if(!expression) return reject('construction');
  if(extended && new Set(expression.match(/[a-z]/g)).size!==o.variableCount) return reject('variables');
  const [first,,next]=families[type];
  const expanded=transformAlgebra(expression);
  const facts=algebraFacts(expanded);
  if(facts.intermediateDegree>o.maxIntermediateDegree || facts.resultDegree>o.maxDegree ||
    (facts.zero?!o.allowZeroResult:facts.constant&&!o.allowConstantResult) ||
    (facts.cancelled.length?!o.allowTermCancellation:o.requireTermCancellation) ||
    !within(expanded,calculationLimits[profile])) return reject('bounds');
  if(facts.zero || facts.constant || facts.polynomial.length<2 && !o.allowTrivialTerms) return reject('degenerate');
  if(type==='F1'||type==='F3') {
    const {numerator,denominator}=polynomialContent(poly(parse(expression))).numeric;
    if(numerator===denominator) return reject('content');
  }
  const plan=planAlgebra(expression,{preferred:extended && type==='F2'?(requirements.requireMaximalNumericFactor?'combined':'literal'):['F3','F7'].includes(type)?'combined':first===common?undefined:first,required:first,...o.strategy,
    ...requirements.factorSearch,goal:'factor',requirements:next==='successive'?
      {...requirements,requireFullyFactorized:true}:requirements});
  if(plan.status!=='found') return reject(plan.reason??plan.status);
  const {route}=plan;
  const steps=extended?factorPresentationSteps(plan.steps):plan.steps;
  if(first && route[0]!==first || next && (next==='successive'?route.length<2:route[1]!==next) ||
    type==='F7' && steps[1].kind!=='reduce' || type==='F6' && !steps.some(s=>s.kind==='regroup'))
    return reject('route');
  if(type==='F5'||type==='F16') {
    const ratios=steps.find(s=>s.changes?.[0]?.match?.ratios)?.changes[0].match.ratios;
    if(!ratios?.some(({numerator:n,denominator:d})=>type==='F5'?n===-d:n!==0n&&n!==d&&n!==-d))
      return reject('ratio');
  }
  if(type==='F14' && !route.some(id=>[plus,minus,difference].includes(id))) return reject('identity');
  if(!within(steps,calculationLimits[profile])) return reject('intermediate');
  const answer=notation(steps.at(-1).ast);
  const verdict=validateAlgebra({userInput:answer,validAnswers:[expression],...requirements});
  if(!verdict.valid) return reject(verdict.errorCode);
  const choices=alternatives(steps.at(-1).ast);
  if(choices.length!==4) return reject('choices');
  return {steps,choices,data:{factorizationType:type,calculationProfile:profile,expression,answer,route,...facts}};
}

export function createAlgebraFactorizationGenerator(options={}) {
  if(options.construction!==undefined && !['classic','extended'].includes(options.construction)) fail('construction');
  const o={factorizationTypes:'F1',factorizationWeights:{},allowedVariables:['x'],variableCount:1,
    maxDegree:4,maxIntermediateDegree:5,coefficientRange:[0,50],constantRange:[0,100],
    allowNegativeCoefficients:true,allowTermCancellation:true,calculationProfile:'mental',
    correctionStyle:'detailed',requireFactorized:true,...options};
  for(const [key,value] of Object.entries(o))
    if(/^(allow(?!ed)|require(?!d)|shuffle|show|highlight)/.test(key) && typeof value!=='boolean') fail(key);
  if(o.factorHighlightMode!==undefined && !['factor-only','factor-and-operator'].includes(o.factorHighlightMode))
    fail('factorHighlightMode');
  if(o.requireIrreducibleFactors!==undefined || !['detailed','concise'].includes(o.correctionStyle)) fail('option inconnue');
  const requirements={};
  for(const k of ['requireFactorized',...Object.keys(prompts),'requireFullyFactorized','requiredCommonFactor',
    'minNonConstantFactors','maxNonConstantFactors','factorSearch']) if(o[k]!==undefined) requirements[k]=o[k];
  const probe=validateAlgebra({userInput:'2(x+1)',validAnswers:['2x+2'],...requirements});
  if(probe.diagnostic?.kind==='configuration'||probe.errorCode==='INVALID_FACTORIZATION_REQUIREMENTS') fail('exigences incompatibles');
  const prompt=instruction(requirements);
  const answerRule={type:'algebra',form:'equivalent',...requirements};
  const types=list(o.factorizationTypes), profiles=list(o.calculationProfile);
  if(o.minNonConstantFactors>o.maxDegree) fail('nombre de facteurs supérieur au degré');
  if(!types.length || !profiles.length || new Set(types).size!==types.length ||
    !Array.isArray(o.allowedVariables) || new Set(o.allowedVariables).size!==o.allowedVariables.length ||
    o.allowedVariables.some(x=>typeof x!=='string'||!/^[a-z]$/.test(x)) || o.variableCount>o.allowedVariables.length ||
    [o.variableCount,o.maxDegree,o.maxIntermediateDegree].some(n=>!Number.isInteger(n)||n<1||n>128) ||
    o.requireTermCancellation && !o.allowTermCancellation) fail('configuration incompatible');
  for(const range of [o.coefficientRange,o.constantRange])
    if(!Array.isArray(range)||range.length!==2||range.some(n=>!Number.isInteger(n)||n<0)||range[0]>range[1]) fail('intervalle');
  let total=0;
  const branches=types.map(type=>{
    const weight=o.factorizationWeights[type]??1;
    if(!Object.hasOwn(families,type)||!Number.isFinite(weight)||weight<=0) fail(type);
    total+=weight;
    if(!Number.isFinite(total)) fail('somme des poids');

    const basic=['F1','F2','F3'].includes(type);
    const degree=Math.min(o.maxDegree,o.maxIntermediateDegree);
    const classicCount=n=>type==='F1'?n<=degree+1 && n>o.variableCount:n<=degree+1-o.variableCount;
    const historical=type==='F7'?o.variableCount===1 && (!o.requireTermCancellation||o.maxIntermediateDegree>=3):
      basic?list(o.termCount??2).some(classicCount):
      o.variableCount<=2;
    const extended=o.construction==='extended' || (!historical && o.construction===undefined);
    if((!historical&&!extended) || (type==='F7' && o.requireTermCancellation && !o.allowNegativeCoefficients))
      fail(type+' : configuration incompatible');
    if(o.requireTermCancellation && ['F1','F2','F3','F6','F8','F9','F10','F14'].includes(type))
      fail(type+' : pas de suppression de monôme');
    if(type==='F7' && degree<2) fail('F7 : degré minimal 2');
    const counts=list(o.termCount??2).filter(n=>Number.isInteger(n)&&n>=2&&n<=12 &&
      (extended || !basic || classicCount(n)));
    if(!counts.length) fail(type+' : nombre de termes');
    const patterns=extended?counts.flatMap(n=>layouts(type,degree,o.variableCount,n)):[];
    if(extended && !patterns.length) fail(type+' : variables ou degré incompatibles');
    const pools=profiles.map(profile=>{
      if(!Object.hasOwn(calculationLimits,profile)) fail(profile);
      const limits=calculationLimits[profile];
      const domain=type==='F2'&&!extended?{}:o;
      const C=magnitudes(o.coefficientRange,limits[0],domain,limits);
      const K=magnitudes(o.constantRange,limits[1],domain,limits);
      if(!C.length||!K.length) fail(profile+' : intervalle vide');
      const N=C.filter(a=>a!=='1');
      const pool={profile,counts,C,K,N,patterns,degree,M:C.filter(a=>Number(a)>=2)};
      if(extended && ['F1','F3','F6','F7','F14','F15','F16'].includes(type)&&!N.length)
        fail(type+' : multiplicateur non unité nécessaire');
      if(extended && ['F15','F16'].includes(type)) {
        const small=values=>{
          const subset=values.filter(a=>Number(a)<=Math.floor(Math.cbrt(limits[3])));
          return subset.length?subset:values;
        };
        pool.smallC=small(C);
        pool.smallK=small(K);
      }
      if(type!=='F2' && (o.allowDecimalCoefficients||o.allowFractionalCoefficients)) {
        const integral={C:C.filter(a=>/^\d+$/.test(a)),K:K.filter(a=>/^\d+$/.test(a))};
        if(integral.C.length && integral.K.length) pool.integral=integral;
      }
      if(type==='F14') pool.fourth={C,K};
      if(type==='F14' && !o.allowDecimalCoefficients && !o.allowFractionalCoefficients) {
        const bounded=(values,power,scale)=>values.filter(a=>Number(a)**power*scale<=limits[3]);
        const fourth={C:bounded(C,4,1),K:bounded(K,4,1)};
        pool.fourth=fourth.C.length && fourth.K.length ? fourth : null;
        pool.C=bounded(C,2,Number(N[0]));
        pool.K=bounded(K,2,Number(N[0]));
        if(!pool.C.length||!pool.K.length) {
          if(!pool.fourth || degree<4 || o.variableCount!==1) fail('F14 : carrés hors profil');
          pool.onlyFourth=true;
          pool.C=C;
          pool.K=K;
        }
      }
      return pool;
    });
    return {type,pools,extended,threshold:total};
  });
  function draw(random) {
    if(typeof random!=='function') fail('source aléatoire manquante');
    const target=random()*total;
    if(!(target>=0 && target<total)) fail('tirage hors de [0,1[');
    const {type,pools,extended}=branches.find(b=>target<b.threshold);
    const pool=pick(pools,random);
    const rejected={};
    function reject(reason) { rejected[reason]=(rejected[reason]??0)+1; }
    for(let i=0;i<96;i++) {
      const c=context(o,type,random,pool);
      let expression=extended?extendedExpression(c,type,pool):families[type][1](c);
      if(expression && o.allowDecimalCoefficients && !o.allowFractionalCoefficients)
        expression=expression.replace(/(\d+)\/(\d+)/g,(s,n,d)=>toExactDecimal(rational(BigInt(n),BigInt(d)))?.replace('.',',')??s);
      const result=qualify(expression,type,pool.profile,o,requirements,reject,extended);
      if(result) {
        o.onDraw?.({type,profile:pool.profile,attempts:i+1,rejected});
        o.onPlan?.(result.steps);
        return result;
      }
    }
    fail(type+' / '+pool.profile+' : recherche interrompue '+JSON.stringify(rejected));
  }
  function question(random) {
    const {steps,data,choices}=draw(random);
    const {styles,correction,...progression}=algebraPresentation(steps,o);
    return createGeneratedQuestion(random,{title:'Calcul littéral',subtitle:o.subtitle??'Factoriser',
      sourceData:data,answer:data.answer,answerRule,choices,formatChoice:s=>algebraChoice(parse(s)),
      questionText:styles+questionStyles+prompt+progression.progressiveCorrection.steps.find(s=>s.kind==='initial').html,
      correction,...progression});
  }
  return Object.assign(question,{drawData:random=>draw(random).data});
}
