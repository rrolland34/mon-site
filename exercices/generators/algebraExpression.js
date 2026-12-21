import { transformAlgebra, signedAlgebraTerms } from '../../core/algebraTransformations.js';
import { parseAlgebraExpression as parse, astToExactPolynomial as polynomial,
  serializeExactPolynomial as serialize, inspectAlgebraAstForm, validateAlgebra } from '../../core/validators/algebraValidator.js';
import { gcd, rational, toExactDecimal, readExactDecimal } from '../../core/rationalArithmetic.js';
import { algebraPresentation, algebraChoice } from '../algebraPresentation.js';
import { createGeneratedQuestion, math, pick } from './generatedQuestion.js';
import { melangerTableau } from '../../core/tableaux.js';

// coefficient, constante, dénominateur initial, produit ou somme, dénominateur final, décimales
const limits = {
  mental: [5,10,4,50,16,1],
  'written-easy': [9,15,6,225,36,1],
  'written-intermediate': [12,25,12,625,144,2],
  'written-hard': [20,50,20,2500,400,2],
  calculator: [50,100,50,10000,2500,3]
};
const instructions = {
  simplify: "Simplifier l’écriture de l’expression.",
  reduce: "Réduire l’expression.",
  expand: "Développer l’expression.",
  expandAndReduce: "Développer et réduire l’expression."
};
export const simplificationTypes = Object.freeze(['multiplication-notation','unit-coefficient','zero-coefficient',
  'neutral-element','literal-product','repeated-factor','like-terms','sign-simplification',
  'power-product','monomial-product','power-one','power-zero']);
export const expressionTypes = Object.freeze(['simplification','sum','product','parentheses','numeric-distributivity',
  'literal-distributivity','two-distributions','double-expansion','sum-square','difference-square','conjugate-product','composite']);

const fail = message => { throw new RangeError('Calcul littéral — ' + message); };
const list = x => Array.isArray(x) ? x : [x];
const degree = key => key ? key.split('*').reduce((n,k) => n + Number(k.slice(2)),0) : 0;
const power = (x,k) => k === 1 ? x : x + '^' + k;
const mono = (a,x) => (a === '1' ? '' : a) + x;
const sum = terms => terms.join('+').replaceAll('+-','-');
const product = (a,b) => a + '*' + (b.startsWith('-') || b.includes('/') ? '(' + b + ')' : b);
const asText = ([key,n,d]) => {
  const x = key.split('*').map(k => k.replace(/\^1$/,'')).join('');
  const coefficient=n.replace('-','')+(d==='1'?'':'/'+d);
  return (n.startsWith('-')?'-':'')+(x?mono(coefficient,x):coefficient);
};
const polynomialText = entries => sum([...entries].sort(([a],[b])=>degree(b)-degree(a)).map(asText))||'0';
const signature = ast => JSON.stringify(serialize(polynomial(ast)));

function magnitudes([min,max], cap, o, [,,den,,,places]) {
  const values = [];
  for (let d=1; d<=den; d++) {
    if (d>1 && !o.allowDecimalCoefficients && !o.allowFractionalCoefficients) break;
    for (let n=Math.max(1,min*d); n<=Math.min(max,cap)*d; n++) {
      if (gcd(BigInt(n),BigInt(d)) !== 1n) continue;
      if (d===1) values.push(String(n));
      else {
        if (o.allowFractionalCoefficients) values.push(n+'/'+d);
        const decimal = o.allowDecimalCoefficients && toExactDecimal(rational(BigInt(n),BigInt(d)),places);
        if (decimal) values.push(decimal.replace('.',','));
      }
    }
  }
  return values;
}

// Une partition de lettres par monôme. Les lettres sont déjà permutées sans remise.
// Les tailles sont déterminées avant le tirage pour éliminer les degrés impossibles.
function multivariatePatterns(type, rule, o, add, C, signs, reverse, swap) {
  const n = o.variableCount;
  const nonUnit = C.filter(a => a !== '1');
  const group = (letters, i, count) => letters.filter((_,j) => j % count === i).join('');
  const width = (i,count) => Math.ceil((n-i)/count);
  const pair = (a,b) => '(' + sum([a,b]) + ')';
  const powerGroup = (x,k) => power(x[0],k) + x.slice(1);
  function register(slots, build, initial, intermediate, count, extra={}) {
    add(slots, build, {variables:n,initial,intermediate,count,...extra});
  }

  if (type === 'simplification' && ['literal-product','multiplication-notation'].includes(rule)) {
    if (rule==='literal-product') register([], v => v.join('*'),1,n,n);
    register([nonUnit,nonUnit], (v,a,b) => [a,...v.slice(0,-1),b,v.at(-1)].join('*'),1,n,n+2);
  }
  if (type === 'product' || type === 'simplification' && rule==='monomial-product') {
    for (const overlap of [0,1]) {
      const left = width(0,2), right = width(1,2)+overlap;
      for(let k=1;left+k-1<=o.maxDegree && n+overlap+k-1<=o.maxIntermediateDegree;k++) {
        register([C,C,signs,reverse], (v,a,b,s,r) => {
          const u = mono(a,powerGroup(group(v,0,2),k));
          const w = s+mono(b,(overlap?v[0]:'')+group(v,1,2));
          return r ? product(w,u) : product(u,w);
        },Math.max(left+k-1,right),n+overlap+k-1,2);
      }
    }
  }
  if (type==='sum' || type==='simplification' && rule==='like-terms') {
    for (let count=3;count<=6;count++) {
      const groups = Math.min(count-1,n);
      for(const linked of n===3 && count===4 ? [false,true] : [false]) {
        const d = linked ? 2 : width(0,groups);
        for(const cancel of [true,false]) {
          register([C,...(cancel?[]:[C]),...Array(count-2).fill(C),signs,signs,swap],(v,a,...args)=>{
            const flip=args.pop(), t=args.pop(), s=args.pop();
            const keys=linked ? [v[0]+v[1],v[0]+v[2],v[1]+v[2]]
              : Array.from({length:groups},(_,i)=>group(v,i,groups));
            const u=mono(a,keys[0]);
            const w=cancel?'-'+u:t+mono(args.shift(),keys[0]);
            const tail=args.map((b,i)=>(i===0?s:'')+mono(b,keys[1+i%(groups-1)]));
            const parts=[u,tail[0],w,...tail.slice(1)];
            return sum(flip?parts.reverse():parts);
          },d,d,count,{cancellation:cancel,negative:cancel,result:cancel&&!linked?width(1,groups):d});
        }
      }
    }
  }
  const d=width(0,2), e=width(1,2);
  if (type==='parentheses') {
    for (const cancel of [false,true]) register([C,...(cancel?[]:[C]),C,signs],(v,a,...args)=>{
      const sign=args.pop(), b=args.pop(), x=group(v,0,2), y=group(v,1,2);
      return mono(a,x)+(cancel||o.taskType==='expand'?'-':sign||'+')+pair(mono(cancel?a:args[0],x),mono(b,y));
    },d,d,3,{cancellation:cancel,negative:cancel,result:cancel?e:d});
  }
  if (['numeric-distributivity','literal-distributivity'].includes(type)) {
    const literal=Number(type==='literal-distributivity');
    for(let count=2;count<=4;count++) {
      const groups=Math.min(n-literal,count);
      const degree=Math.ceil((n-literal)/groups);
      register([literal?C:nonUnit,...Array(count).fill(C),signs,reverse],(v,a,...args)=>{
        const r=args.pop(), s=args.pop(), factor=literal?mono(a,v[0]):a;
        const terms=args.map((b,i)=>(i===1?s:'')+mono(b,group(v.slice(literal),i%groups,groups)));
        const inner='('+sum(terms)+')';
        return r?product(inner,factor):factor+inner;
      },degree,degree+literal,count);
    }
  }
  if(type==='two-distributions' || type==='composite') {
    const m=width(0,3);
    for(const cancel of [false,true]) register([nonUnit,C,...(cancel?[]:[nonUnit]),C],(v,a,b,...rest)=>{
      const x=group(v,0,3), y=group(v,1,3), z=group(v,2,3);
      return a+pair(x,mono(b,y))+(cancel?'-':'+')+(cancel?a:rest[0])+pair(x,mono(rest.at(-1),z));
    },m,m,4,{cancellation:cancel,negative:cancel,result:cancel?width(1,3):m});
  }
  if(type==='double-expansion' || type==='composite') {
    const m=width(0,4);
    register([C,C,C,C,signs,signs,reverse],(v,a,b,c,h,s,t,r)=>{
      const [x,y,z,w]=[0,1,2,3].map(i=>group(v,i,4)||v[0]);
      const first=pair(mono(a,x),s+mono(b,y)), second=pair(mono(c,z),t+mono(h,w));
      if(type==='composite') return first+second+'-'+product(mono(a,x),mono(c,z));
      return r?second+first:first+second;
    },m,m+width(2,4),type==='composite'?5:4,
    {cancellation:type==='composite',negative:type==='composite',result:type==='composite'? [m+width(2,4),m+Math.max(1,width(3,4))]:m+width(2,4)});
  }
  if (['sum-square','difference-square','conjugate-product','composite'].includes(type)) {
    register([C,C,reverse],(v,a,b,r)=>{
      const x=mono(a,group(v,0,2)), y=mono(b,group(v,1,2));
      const u=pair(x,y), w=pair(x,'-'+y);
      if(type==='composite') return u+'^2-('+x+')^2';
      return type==='conjugate-product'?(r?w+u:u+w):(type==='sum-square'?u:w)+'^2';
    },d,2*d,type==='composite'?3:2,{cancellation:type==='composite',negative:type==='composite',
      result:type==='composite'?n:2*d});
  }
}

// Index par dénominateur réduit, partagé par tous les emplacements du domaine.
const denominators = new WeakMap();
function denominator(value) {
  if (value.includes('/')) return value.split('/')[1];
  return value.includes(',') ? String(readExactDecimal(value.replace(',','.')).denominator) : '1';
}
function byDenominator(slot) {
  if (!denominators.has(slot)) {
    const groups = new Map();
    for (const value of slot) {
      const d = denominator(value);
      if (!groups.has(d)) groups.set(d,[]);
      groups.get(d).push(value);
    }
    denominators.set(slot,groups);
  }
  return denominators.get(slot);
}
function squareFits(value,maximum) {
  const [a,b] = value.split('/');
  const {numerator:n,denominator:d} = b ? rational(BigInt(a),BigInt(b)) : readExactDecimal(a.replace(',','.'));
  return n*n<=BigInt(maximum)*d*d;
}

// Les patrons désignent des produits cartésiens, sans stocker les expressions.
function patterns(type,o,profile,rule) {
  const bounds = limits[profile];
  const [cap,constant,,maximum] = bounds;
  const C = magnitudes(o.coefficientRange,cap,o,bounds);
  const K = magnitudes(o.constantRange,constant,o,bounds);
  const signs = o.allowNegativeCoefficients ? ['','-'] : [''];
  const reverse = o.shuffleFactors ? [false,true] : [false];
  const swap = o.shuffleTerms ? [false,true] : [false];
  const multi = o.variableCount===2;
  const grids = [];
  function add(slots, build, {count=2, variables=1, intermediate=1, initial=1, result=intermediate,
    cancellation=false, trivial=false, negative=false}={}) {
    if (variables!==o.variableCount || (o.termCount && !list(o.termCount).includes(count)) ||
        intermediate>o.maxIntermediateDegree || initial>o.maxDegree || slots.some(s=>!s.length) ||
        (negative && !o.allowNegativeCoefficients) || (trivial && !o.allowTrivialTerms) ||
        (o.requireTermCancellation && !cancellation) || (cancellation && !o.allowTermCancellation)) return;
    if (!list(result).some(k => k===null ? o.allowZeroResult :
      (k || o.allowConstantResult) && k>=o.resultDegreeRange[0] && k<=o.resultDegreeRange[1])) return;
    const size=slots.reduce((p,s)=>p*BigInt(s.length),1n);
    grids.push({slots,build,size,wide:o.allowFractionalCoefficients || o.allowDecimalCoefficients ||
      size>BigInt(Number.MAX_SAFE_INTEGER)});
  }
  const nonUnit = C.filter(a=>a!=='1');
  if (o.variableCount>2) {
    multivariatePatterns(type,rule,o,add,C,signs,reverse,swap);
    return grids;
  }
  const secondVariable = (x,y) => multi ? y : x;
  if (type==='simplification') {
    switch(rule) {
      case 'multiplication-notation':
        add([nonUnit],(x,y,a)=>a+'*'+x);
        add([nonUnit],(x,y,a)=>x+'*'+a+'*'+x,{count:3,intermediate:2}); break;
      case 'unit-coefficient': add([],x=>'1'+x,{trivial:true}); break;
      case 'zero-coefficient': add([],x=>'0'+x,{trivial:true,result:null}); break;
      case 'neutral-element': add([['+0','*1']],(x,y,s)=>x+s,{trivial:true}); break;
      case 'literal-product': add([],(x,y)=>x+'*'+y,{variables:2,intermediate:2}); break;
      case 'repeated-factor':
        add([],x=>x+'*'+x,{intermediate:2});
        add([],x=>'(-'+x+')*(-'+x+')',{intermediate:2,negative:true}); break;
      case 'like-terms':
        add([],x=>x+'+'+x);
        add([],x=>x+'^2+'+x+'^2',{initial:2,intermediate:2});
        add([C,C],(x,y,a,b)=>mono(a,x)+'+'+mono(b,x));
        add([C],(x,y,a)=>mono(a,x)+'-'+mono(a,x),{negative:true,cancellation:true,result:null}); break;
      case 'sign-simplification':
        add([],x=>'-(-'+x+')',{negative:true});
        add([],x=>'(-1)*'+x,{negative:true,trivial:true}); break;
      case 'power-product':
        for(const j of [2,3]) add([],x=>x+'^2*'+x+'^'+j,{initial:j,intermediate:2+j}); break;
      case 'monomial-product':
        add([C,C,signs],(x,y,a,b,s)=>product(mono(a,x),s+mono(b,secondVariable(x,y))),{variables:o.variableCount,intermediate:2}); break;
      case 'power-one': add([],x=>x+'^1',{trivial:true}); break;
      case 'power-zero': add([],x=>x+'^0',{trivial:true,result:0}); break;
    }
    return grids;
  }
  const variables=o.variableCount;
  for(let k=1;k<=Math.min(o.maxDegree,o.maxIntermediateDegree);k++) {
    const base={initial:k,intermediate:k,variables};
    const bin=(x,y,a,b,s,flip)=>{
      const u=mono(a,power(x,k)), v=multi?mono(b,y):b;
      return sum(flip?[s+v,u]:[u,s+v]);
    };
    const B=multi?C:K;
    const par=t=>'('+t+')';
    const distribute=(a,t,r)=>r ? product(par(t),a) : a+par(t);
    const order=(arr,flip)=>sum(flip?arr.reverse():arr);
    switch(type) {
      case 'sum':
        for(const count of [2,3,4,5,6]) {
          if(multi && count<3) continue;
          for(const cancel of [true,false]) {
            const result=cancel ? count===2 ? null : multi?1:0 : k;
            add([C,...(cancel?[]:[C]),...(multi && count===4 ? [K,C] : Array(count-2).fill(B)),signs,signs,swap],(x,y,a,...rest)=>{
              const flip=rest.pop(), t=rest.pop(), s=rest.pop(), u=mono(a,power(x,k));
              const v=cancel?'-'+u:t+mono(rest.shift(),power(x,k));
              const tail=rest.map((b,i)=>(i%2?'':s)+(multi && (count!==4 || i!==0)?mono(b,y):b));
              return order([u,...tail.slice(0,1),v,...tail.slice(1)],flip);
            },{...base,count,cancellation:cancel,negative:cancel,result:cancel && count>3 && !(multi && count===4)?[result,null]:result});
          }
        }
        break;
      case 'product':
        for(let j=1;j<=o.maxDegree;j++) add([C,C,signs,reverse],(x,y,a,b,s,r)=>{
          const u=mono(a,power(x,k)),v=s+mono(b,power(secondVariable(x,y),j));
          return r?product(v,u):product(u,v);
        },{...base,initial:Math.max(j,k),intermediate:j+k});
        break;
      case 'parentheses':
        for(const cancel of [false,true]) add([C,...(cancel?[]:[C]),B,o.taskType==='expand'?['-']:signs,swap],(x,y,a,...args)=>{
          const flip=args.pop(),s=args.pop(),b=args.pop();
          return mono(a,power(x,k))+(cancel?'-':s||'+')+par(bin(x,y,cancel?a:args[0],b,o.allowNegativeCoefficients && (cancel || !s)?'-':'',flip));
        },{...base,count:3,cancellation:cancel,negative:cancel,result:cancel?(multi?1:0):k});
        break;
      case 'numeric-distributivity':
      case 'literal-distributivity': {
        const literal=type==='literal-distributivity';
        for(const count of [2,3,4]) add([literal?C:nonUnit,C,B,...Array(count-2).fill(B),signs,signs,reverse,swap],(x,y,a,b,c,...args)=>{
          const flip=args.pop(),r=args.pop(),s=args.pop(),sign=args.pop();
          const t=bin(x,y,b,c,s,flip)+args.map(d=>'+'+(multi?mono(d,y):d)).join('');
          return distribute(sign+(literal?mono(a,x):a),t,r);
        },{...base,count,intermediate:k+Number(literal)});
        break;
      }
      case 'two-distributions':
        for(const cancel of [false,true]) add([nonUnit,B,...(cancel?[]:[C.filter(i=>i!=='1')]),B,signs,reverse],(x,y,a,b,...args)=>{
          const r=args.pop(),s=args.pop(),d=args.pop();
          return distribute(a,bin(x,y,'1',b,s),r)+(cancel?'-':'+')+distribute(cancel?a:args[0],bin(x,y,'1',d,''),!r && o.shuffleFactors);
        },{...base,count:4,cancellation:cancel,negative:cancel,result:cancel?[multi?1:0,null]:k});
        break;
      case 'double-expansion':
        if (o.requireTermCancellation && !o.allowDecimalCoefficients && !o.allowFractionalCoefficients) {
          // ad = bc. La seconde pente peut différer de la première.
          const bSet=new Set(B);
          add([C,B,C,signs],(x,y,a,b,c,s)=>{
            const numerator=BigInt(b)*BigInt(c), divisor=BigInt(a);
            if(numerator%divisor) return;
            const d=String(numerator/divisor);
            if(!bSet.has(d)) return;
            return par(bin(x,y,a,b,s))+par(bin(x,y,c,d,s?'':'-'));
          },{...base,count:4,intermediate:2*k,cancellation:true,negative:true});
        } else {
          add([C,B],(x,y,a,b)=>par(bin(x,y,a,b,''))+par(bin(x,y,a,b,'-')),
            {...base,count:4,intermediate:2*k,cancellation:true,negative:true});
        }
        add([C,B,C,B,signs,signs,reverse,swap],(x,y,a,b,c,d,s,t,r,f)=>{
          const u=par(bin(x,y,a,b,s,f)),v=par(bin(x,y,c,d,t));
          return r?v+u:u+v;
        },{...base,count:4,intermediate:2*k,cancellation:false});
        break;
      case 'sum-square': case 'difference-square': case 'conjugate-product':
        add([C,B.filter(b=>squareFits(b,maximum)),reverse],(x,y,a,b,r)=>{
          const u=par(bin(x,y,a,b,'')),v=par(bin(x,y,a,b,'-'));
          return type==='conjugate-product'?(r?v+u:u+v):(type==='sum-square'?u:v)+'^2';
        },{...base,intermediate:2*k});
        break;
      case 'composite': {
        const diff={...base,cancellation:true,negative:true};
        add([C,B],(x,y,a,b)=>par(bin(x,y,a,b,''))+'^2-'+par(mono(a,power(x,k)))+'^2',
          {...diff,count:3,intermediate:2*k,result:k+Number(multi)});
        add([nonUnit,B],(x,y,a,b)=>a+par(bin(x,y,'1',b,''))+'-'+mono(a,power(x,k)),
          {...diff,count:3,result:multi?1:0});
        add([nonUnit,B],(x,y,a,b)=>a+par(bin(x,y,'1',b,''))+'-'+mono(a,power(x,k))+'-'+a+'*'+(multi?mono(b,y):b),
          {...diff,count:4,result:null});
        add([B,B],(x,y,a,b)=>{
          const u=par(bin(x,y,'1',a,''));
          return u+par(bin(x,y,'1',b,''))+'-'+u+power(x,k);
        },{...diff,count:5,intermediate:2*k,result:k+Number(multi)});
        add([nonUnit,B,C,B,B],(x,y,a,b,c,d,e)=>a+par(bin(x,y,'1',b,''))+'-'+par(bin(x,y,c,d,'-'))+par(bin(x,y,'1',e,'')),
          {...base,count:6,negative:true,intermediate:2*k});
        break;
      }
    }
  }
  return grids;
}

// Après distribution et propagation des signes, avant regroupement.
const beforeReduction = steps => steps.findLast(s=>['initial','products','unbracket'].includes(s.kind));

export function algebraFacts(steps) {
  const result=polynomial(steps.at(-1).ast);
  const expanded=beforeReduction(steps);
  const terms=signedAlgebraTerms(expanded.ast).map(polynomial);
  const keys=new Set(terms.flatMap(p=>[...p.keys()]));
  const cancelled=[...keys].filter(k=>!result.has(k));
  const resultDegree=result.size?Math.max(...Array.from(result.keys(),degree)):null;
  const intermediateDegree=keys.size?Math.max(...Array.from(keys,degree)):null;
  const letters=keys=>new Set([...keys].flatMap(k=>k.match(/[a-z]/g)??[]));
  const remaining=letters(result.keys());
  return {cancelled,intermediateDegree,resultDegree,zero:!result.size,constant:resultDegree===0,
    lostVariables:[...letters(keys)].filter(v=>!remaining.has(v)),polynomial:serialize(result)};
}

// L'éligibilité dépend de la tâche, jamais du style de la correction.
function evaluate(expression,type,profile,rule,o) {
  const ast=parse(expression);
  const form=inspectAlgebraAstForm(ast);
  if (o.taskType==='expand' ? form.developed : o.taskType==='expandAndReduce' ?
    form.developed && form.reduced : form.reduced) return;
  const steps=transformAlgebra(ast,{method:type==='double-expansion'?'distribute':'auto'});
  const facts=algebraFacts(steps);
  const {resultDegree:d,intermediateDegree:m,cancelled,zero,constant}=facts;
  if ((m!==null && m>o.maxIntermediateDegree) || (zero?!o.allowZeroResult:
      d<o.resultDegreeRange[0] || d>o.resultDegreeRange[1] || constant && !o.allowConstantResult) ||
      (cancelled.length?!o.allowTermCancellation:o.requireTermCancellation)) return;
  const [,,,max,den]=limits[profile];
  for(const step of steps.filter(s=>['products','reduce','unbracket'].includes(s.kind))) {
    for(const term of signedAlgebraTerms(step.ast)) {
      for(const {numerator:n,denominator:d} of polynomial(term).values())
        if(d>den || (n<0n?-n:n)>BigInt(max)*d) return;
    }
  }
  const answer=polynomialText(facts.polynomial);
  return {steps,data:{expression,expressionType:type,calculationProfile:profile,simplificationType:rule,answer,...facts}};
}

// Fisher-Yates paresseux sur les rangs du produit. Même une source constante termine.
function* ranks(size,random) {
  if(!random) {
    for(let i=0;i<size;i++) yield i;
    return;
  }
  const moved=new Map();
  while(size) {
    const i=Math.floor(random()*size);
    yield moved.get(i)??i;
    size--;
    if(i!==size) moved.set(i,moved.get(size)??size);
    moved.delete(size);
  }
}
// Les rangs larges sont assemblés chiffre par chiffre, sans conversion en Number.
// Après une proposition indépendante, essayer aussi un dénominateur commun
// avant de poursuivre le parcours sans remise.
function* tuples(grid,random) {
  const {slots,size,wide}=grid;
  if (!wide) {
    for(let i of ranks(Number(size),random)) yield slots.map(slot=>{
      const value=slot[i%slot.length];
      i=Math.floor(i/slot.length);
      return value;
    });
    return;
  }
  const moved=new Map();
  for(let remaining=size;remaining>0n;remaining--) {
    let i=0n;
    if(random) {
      for(const slot of slots) i=i*BigInt(slot.length)+BigInt(Math.floor(random()*slot.length));
      i=i*remaining/size;
    } else i=size-remaining;
    let rank=moved.get(i)??i;
    const values=slots.map(slot=>{
      const radix=BigInt(slot.length);
      const value=slot[Number(rank%radix)];
      rank/=radix;
      return value;
    });
    yield values;
    if(!random) continue;
    const last=remaining-1n;
    if(i!==last) moved.set(i,moved.get(last)??last);
    moved.delete(last);
    const numeric=slots.filter(slot=>/^\d/.test(slot[0]));
    if(numeric.length>1) {
      const d=denominator(values[slots.indexOf(numeric[0])]);
      yield slots.map((slot,j)=>numeric.includes(slot)?pick(byDenominator(slot).get(d)??slot,random):values[j]);
    }
  }
}

function search(grids,random,letters,type,profile,rule,o) {
  for(const grid of random?melangerTableau(grids,random):grids) {
    for(const args of tuples(grid,random)) {
      const expression=o.variableCount>2 ? grid.build(letters.slice(0,o.variableCount),...args)
        : grid.build(letters[0],letters[1],...args);
      if (!expression) continue;
      const result=evaluate(expression,type,profile,rule,o);
      if(result) return result;
    }
  }
}

// Les clés portent sur les polynômes, indépendamment de l'ordre et de la
// notation. L'ordre d'affichage est mélangé ensuite par createGeneratedQuestion.
function choices(data,steps) {
  const {answer,expression,polynomial:p}=data;
  const found=new Map([[JSON.stringify(p),answer]]);
  function propose(text) {
    if(found.size===4) return;
    const ast=parse(text), key=signature(ast);
    if(found.has(key)) return;
    found.set(key,polynomialText(serialize(polynomial(ast))));
  }
  const x=expression.match(/[a-z]/)[0];
  if(data.simplificationType?.startsWith('power')) {
    propose(x);
    propose(x+'^2');
    propose(x+'^'+(data.resultDegree+1));
  }
  if(p.length===3) {
    const ordered=[...p].sort(([a],[b])=>degree(b)-degree(a));
    propose(sum([asText(ordered[0]),asText(ordered[2])]));
    propose(answer+'-2('+asText(ordered[1])+')');
  }
  if(expression.includes('*')) propose(expression.replace('*','+'));
  else if(data.expressionType==='parentheses') propose(expression.replace(/[()]/g,''));
  else if(data.expressionType==='conjugate-product') propose(sum(p.map(t=>asText(t).replace(/^-/,''))));
  else if(data.simplificationType==='like-terms') propose(expression.replace('+','*'));
  const expanded=beforeReduction(steps);
  for(const term of signedAlgebraTerms(expanded.ast)) {
    if(found.size===4) break;
    const t=polynomialText(serialize(polynomial(term)));
    propose(answer+'-('+t+')');
    propose(answer+'-2('+t+')');
  }
  for(const t of ['-('+answer+')',x,'2'+x,x+'^2','0','1']) propose(t);
  return [...found.values()];
}

const questionStyles = `<style>
.algebra-choice, .algebra-instruction { display:inline-block; max-width:100%; white-space:normal; }
:is(.algebra-choice,.algebra-instruction) :is(mjx-container,mjx-math) { max-width:100%; }
:is(.algebra-choice,.algebra-instruction) mjx-mrow.algebra-step-chain {
  display:inline-flex; flex-wrap:wrap; align-items:baseline; justify-content:center; max-width:100%; row-gap:.2em;
}
.algebra-instruction mjx-mrow.algebra-step-chain { column-gap:.27em; }
@media screen {
  :is(.algebra-choice,.algebra-instruction) mjx-assistive-mml {
    width:1px !important; height:1px !important; overflow:hidden !important;
  }
}
.flash-reader #question > div:has(.algebra-instruction) { width:100%; min-width:0; }
@media screen and (max-width:650px) {
  .flash-reader #question > div:has(.algebra-instruction) { font-size:clamp(1.15rem,5.5vw,1.45rem); }
  .flash-reader:has(.algebra-instruction) :is(#qcm-buttons,#feedback) { font-size:clamp(1rem,5vw,1.4rem); }
}
</style>`;

function words(prompt) {
  const parts=prompt.split(' ').map(w=>String.raw`\class{algebra-step-term}{\text{${w}}}`);
  return '<span class="algebra-instruction">'+math(String.raw`\class{algebra-step-chain}{${parts.join('')}}`)+'</span>';
}

function question(random,{steps,data},o,answerRule) {
  if(!answerRule.requireReduced) {
    const end=steps.findLastIndex(s=>['products','unbracket'].includes(s.kind));
    if(end>0 && inspectAlgebraAstForm(steps[end].ast).developed) steps=steps.slice(0,end+1);
  }
  const finalForm=inspectAlgebraAstForm(steps.at(-1).ast);
  if ((answerRule.requireDeveloped && !finalForm.developed) ||
      (answerRule.requireReduced && !finalForm.reduced) ||
      (answerRule.requireIrreducibleCoefficients && !finalForm.irreducible)) fail('correction incompatible');
  const {styles,correction,...progression}=algebraPresentation(steps,o);
  const subtitle=o.subtitle??instructions[o.taskType];
  let prompt=instructions[o.taskType];
  if(answerRule.requireDeveloped && answerRule.requireReduced) prompt=instructions.expandAndReduce;
  if(data.expressionType==='parentheses' && o.taskType==='reduce') prompt='Supprimer les parenthèses et réduire l’expression.';
  if(answerRule.requireIrreducibleCoefficients) prompt+=' Écrire les fractions sous forme irréductible.';
  if(data.simplificationType==='power-zero') prompt+=' On suppose '+data.expression[0]+' non nul.';
  const values=choices(data,steps);
  if(!validateAlgebra({userInput:values[0],validAnswers:[data.expression],...answerRule}).valid) fail(data.expression);
  return createGeneratedQuestion(random,{
    title:'Calcul littéral',subtitle,sourceData:data,answer:data.answer,answerRule,
    choices:values,formatChoice:s=>algebraChoice(parse(s)),
    questionText:styles+questionStyles+words(prompt)+progression.progressiveCorrection.steps.find(row=>row.kind==='initial').html,
    correction,...progression
  });
}

export function createAlgebraExpressionGenerator(options={}) {
  const o={expressionTypes:['sum'],expressionWeights:{},allowedVariables:['x'],variableCount:1,
    maxDegree:2,maxIntermediateDegree:5,resultDegreeRange:[0,128],shuffleTerms:false,shuffleFactors:false,
    allowTrivialTerms:true,allowTermCancellation:true,requireTermCancellation:false,
    allowConstantResult:true,allowZeroResult:true,coefficientRange:[0,50],constantRange:[0,100],
    allowNegativeCoefficients:true,allowDecimalCoefficients:false,allowFractionalCoefficients:false,
    calculationProfile:'mental',correctionStyle:'detailed',highlightTransformations:true,showIdentityFormula:true,...options};
  if (o.cancellationProbability!==undefined) {
    const p=o.cancellationProbability;
    if (!Number.isFinite(p) || p<0 || p>1 || o.requireTermCancellation || !o.allowTermCancellation)
      fail('probabilité d’annulation incompatible');
    const branch=cancel=>createAlgebraExpressionGenerator({...options,cancellationProbability:undefined,
      requireTermCancellation:cancel,allowTermCancellation:cancel});
    const yes=p>0 && branch(true), no=p<1 && branch(false);
    const select=random=>random()<p?yes:no;
    return Object.assign(random=>select(random)(random),{drawData:random=>select(random).drawData(random)});
  }
  const types=list(o.expressionTypes);
  o.taskType??=types.every(t=>t==='simplification')?'simplify':types.every(t=>expressionTypes.indexOf(t)<4)?'reduce':'expandAndReduce';
  const needD=['expand','expandAndReduce'].includes(o.taskType),needR=o.taskType!=='expand';
  const answerRule={type:'algebra',form:'equivalent',requireDeveloped:o.requireDeveloped??needD,
    requireReduced:o.requireReduced??needR,requireIrreducibleCoefficients:o.requireIrreducibleCoefficients??false};
  for(const [key,val] of Object.entries({...o,...answerRule}))
    if(/^(allow(?!ed)|require|shuffle|show|highlight)/.test(key) && typeof val!=='boolean') fail(key);
  if(!Object.hasOwn(instructions,o.taskType) || needD&&!answerRule.requireDeveloped || needR&&!answerRule.requireReduced ||
      !['concise','detailed'].includes(o.correctionStyle)) fail('consigne ou présentation incompatible');
  for(const key of ['coefficientRange','constantRange','resultDegreeRange']) {
    const r=o[key];
    if(!Array.isArray(r)||r.length!==2||!r.every(Number.isSafeInteger)||r[0]<0||r[0]>r[1]) fail(key);
  }
  if(!Array.isArray(o.allowedVariables)) fail('allowedVariables');
  const letters=[...new Set(o.allowedVariables)];
  if(!Number.isInteger(o.variableCount)||o.variableCount<1||letters.length<o.variableCount||letters.some(x=>typeof x!=='string' || !(/^[a-z]$/).test(x))) fail('variables');
  if(o.requireTermCancellation && !o.allowTermCancellation) fail('annulation interdite et imposée');
  if(![o.maxDegree,o.maxIntermediateDegree].every(n=>Number.isInteger(n)&&n>=1&&n<=128) ||
    o.termCount!==undefined && (!list(o.termCount).length||!list(o.termCount).every(n=>Number.isInteger(n)&&n>=2&&n<=28))) fail('degré ou nombre de termes');
  const profiles=list(o.calculationProfile);
  if(new Set(profiles).size!==profiles.length) fail('profil répété');
  if(!types.length||!profiles.length||new Set(types).size!==types.length||Object.keys(o.expressionWeights).some(t=>!types.includes(t))) fail('sélection');
  let total=0;
  const families=types.map(type=>{
    const weight=o.expressionWeights[type]??1;
    if(!expressionTypes.includes(type)||!(weight>0)||!Number.isFinite(weight)) fail(type);
    if(!Number.isFinite(total+weight) || total+weight===total) fail('pondération hors limites');
    total+=weight;
    if(o.taskType==='expand' && (expressionTypes.indexOf(type)<3 || type==='parentheses' && !o.allowNegativeCoefficients) ||
       !needD && expressionTypes.indexOf(type)>=4) fail(type+' incompatible avec '+o.taskType);
    const branches=profiles.map(profile=>{
      if(!Object.hasOwn(limits,profile)) fail(profile);
      const rules=type==='simplification'?list(o.simplificationTypes??simplificationTypes):[null];
      const available=[];
      for(const rule of rules) {
        const grids=patterns(type,o,profile,rule);
        const draw=(random,vars)=>search(grids,random,vars,type,profile,rule,o);
        if(draw(null,letters)) available.push(draw);
        else if(o.simplificationTypes!==undefined) fail([type,profile,rule].join(' / '));
      }
      if(!available.length) fail(type+' impossible en '+profile);
      return available;
    });
    return {threshold:total,branches};
  });
  function draw(random) {
    if(typeof random!=='function') fail('source aléatoire manquante');
    const target=random()*total;
    const family=families.find(f=>target<f.threshold);
    const generate=pick(pick(family.branches,random),random);
    return generate(random,melangerTableau(letters,random));
  }
  return Object.assign(random=>question(random,draw(random),o,answerRule),{drawData:random=>draw(random).data});
}

export const calculationLimits = Object.freeze(Object.fromEntries(
  Object.entries(limits).map(([name, values]) => [name, Object.freeze([...values])])));
export { magnitudes, polynomialText, questionStyles, words };
