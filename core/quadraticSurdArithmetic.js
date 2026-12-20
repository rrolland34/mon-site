import { rational as q, reduceRational as reduce, addRational as plus, multiplyRational,
  invertRational, compareRational as cmp, gcd } from './rationalArithmetic.js';
import { negateRational as neg, linearValueKey, divideRational, subtractRational } from './linearEquationArithmetic.js';

const zero = q(0n);
const mul = (a,b) => reduce(multiplyRational(a,b));
const sign = a => cmp(a,zero);

// d est déjà sans facteur carré à toutes les entrées internes.
function make(u, v = zero, d = 1n) {
  return !v.numerator || d === 1n
    ? { u: plus(u,v), v: zero, d: 1n }
    : { u: reduce(u), v: reduce(v), d };
}
export const fromRational = value => make(value);
export function sqrtRational(value) {
  const { numerator: n, denominator: m } = reduce(value);
  let d = n*m;
  if (d < 0n || d > 100000000n) throw new RangeError('Radicande hors domaine.');
  if (!d) return make(zero);
  let factor = 1n;
  for (let i = 2n; i*i <= d; i++) {
    while (d % (i*i) === 0n) {
      factor *= i;
      d /= i*i;
    }
  }
  return make(zero,q(factor,m),d);
}
// b x + c = r, sans conjugaison lorsque le diviseur est rationnel.
export function solveAffine(b,c,r) {
  return make(divideRational(subtractRational(r.u,c),b),divideRational(r.v,b),r.d);
}
export const negate = x => make(neg(x.u),neg(x.v),x.d);
const different = (x,y) => x.v.numerator && y.v.numerator && x.d !== y.d;
function unsupported() { throw Object.assign(new RangeError('Plusieurs radicaux indépendants.'), { code: 'SURD_DOMAIN_LIMIT' }); }

export function add(x,y) {
  if (different(x,y)) unsupported();
  return make(plus(x.u,y.u),plus(x.v,y.v),x.v.numerator ? x.d : y.d);
}
export const subtract = (x,y) => add(x,negate(y));
export function multiply(x,y) {
  if (different(x,y)) {
    if (x.u.numerator || y.u.numerator) unsupported();
    const g = gcd(x.d,y.d);
    return make(zero,mul(mul(x.v,y.v),q(g)),x.d*y.d/(g*g));
  }
  const d = x.v.numerator ? x.d : y.d;
  return make(plus(mul(x.u,y.u),mul(mul(x.v,y.v),q(d))),plus(mul(x.u,y.v),mul(x.v,y.u)),d);
}
export const square = x => multiply(x,x);
export function divide(x,y) {
  const conjugate = make(y.u,neg(y.v),y.d);
  const inverseNorm = invertRational(multiply(y,conjugate).u);
  return multiply(x,make(mul(conjugate.u,inverseNorm),mul(conjugate.v,inverseNorm),y.d));
}
export function surdSign({u,v,d}) {
  if (!u.numerator || sign(u) === sign(v)) return sign(v);
  return sign(u)*cmp(mul(u,u),mul(mul(v,v),q(d)));
}
export function compare(x,y) {
  if (!different(x,y)) return surdSign(subtract(x,y));
  // Comparer (x - y.u) et y.v√d après contrôle des signes.
  const a = subtract(x,make(y.u));
  const s = surdSign(a);
  return s !== sign(y.v) ? Math.sign(s-sign(y.v))
    : s*surdSign(subtract(square(a),make(mul(mul(y.v,y.v),q(y.d)))));
}
export const equal = (x,y) => compare(x,y) === 0;
export function components({u,v,d}) {
  const m = u.denominator*v.denominator/gcd(u.denominator,v.denominator);
  return { a:u.numerator*(m/u.denominator), b:v.numerator*(m/v.denominator), m, d };
}
export function serialize(x) {
  if (!x.v.numerator) return linearValueKey(x.u);
  const {a,b,m,d} = components(x);
  const body = (a ? String(a) : '') + (b < 0n ? '-' : a ? '+' : '') +
    (b === 1n || b === -1n ? '' : String(b < 0n ? -b : b)) + 'sqrt(' + d + ')';
  return m === 1n ? body : '(' + body + ')/' + m;
}
