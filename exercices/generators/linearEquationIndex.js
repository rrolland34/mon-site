import { addRational, compareRational, multiplyRational, rational, reduceRational } from '../../core/rationalArithmetic.js';
import { linearValueKey, negateRational, subtractRational } from '../../core/linearEquationArithmetic.js';

const zero = rational(0n);
const one = rational(1n);
const abs = value => value < 0n ? -value : value;

export const withinMagnitude = (value, cap, denominator) =>
  abs(value.numerator) <= BigInt(cap) * value.denominator && value.denominator <= BigInt(denominator);

const multiply = (a, b) => reduceRational(multiplyRational(a, b));

function residue({ numerator, denominator }) {
  return rational(((numerator % denominator) + denominator) % denominator, denominator);
}

function lowerBound(length, precedes) {
  let low = 0, high = length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (precedes(middle)) low = middle + 1;
    else high = middle;
  }
  return low;
}

function buildOffsetGroups(factor, inside, outside, preset) {
  const values = new Map();
  for (const [i, offset] of inside.entries()) {
    const product = multiply(factor, offset);
    if (!withinMagnitude(product, preset.product, preset.denominator)) continue;
    for (const [j, extra] of outside.entries()) {
      const value = addRational(product, extra);
      if (!withinMagnitude(value, preset.reduced, preset.denominator)) continue;
      const key = linearValueKey(value);
      if (!values.has(key)) values.set(key, { value, positions: [] });
      values.get(key).positions.push(i * outside.length + j);
    }
  }
  const groups = new Map();
  for (const { value, positions } of values.values()) {
    const part = residue(value);
    const key = linearValueKey(part);
    if (!groups.has(key)) groups.set(key, { part, entries: [] });
    groups.get(key).entries.push({ value, positions: Uint32Array.from(positions) });
  }
  return [...groups.values()];
}

function buildSlopeGroups(factor, left, right, preset) {
  const groups = new Map();
  for (const [i, coefficient] of left.entries()) {
    const reduced = multiply(factor, coefficient);
    if (!withinMagnitude(reduced, preset.product, preset.denominator)) continue;
    for (const [j, other] of right.entries()) {
      const difference = subtractRational(reduced, other);
      if (!difference.numerator || !withinMagnitude(difference, preset.reduced, preset.denominator)) continue;
      const key = linearValueKey(difference);
      if (!groups.has(key)) groups.set(key, { difference, pairs: [] });
      groups.get(key).pairs.push(i * right.length + j);
    }
  }
  return [...groups.values()].map(({ difference, pairs }) => ({ difference, pairs: Uint32Array.from(pairs) }));
}

function offsetRanges(groups, intervals, allowsDenominator, preset) {
  const byResidue = new Map();
  const views = new Map();
  const all = groups.flatMap(({ entries }, group) => entries.map(entry => ({ ...entry, group,
    numerator: Number(entry.value.numerator), denominator: Number(entry.value.denominator) })))
    .sort((a, b) => compareRational(a.value, b.value));
  const residues = groups.map(({ part }) => part);
  const grouped = residues.map(() => []);
  for (const entry of all) grouped[entry.group].push(entry);
  function withCounts(entries) {
    const cumulative = new Uint32Array(entries.length + 1);
    for (const [i, entry] of entries.entries()) cumulative[i + 1] = cumulative[i] + entry.positions.length;
    return { entries, cumulative };
  }
  const viewsByGroup = grouped.map(withCounts);
  const complete = withCounts(all);
  const numeratorLimit = preset.reduced * preset.denominator;
  let retained = 0;

  function view(frac) {
    const key = linearValueKey(frac);
    let plan = byResidue.get(key);
    if (!plan) {
      const mask = residues.flatMap((part, i) => allowsDenominator(addRational(part, frac).denominator) ? [i] : []);
      plan = { mask, signature: mask.join(',') };
      if (byResidue.size >= 128) byResidue.delete(byResidue.keys().next().value);
      byResidue.set(key, plan);
    }
    const { mask, signature } = plan;
    if (!mask.length) return null;
    if (mask.length === residues.length) return complete;
    if (mask.length === 1) return viewsByGroup[mask[0]];
    let result = views.get(signature);
    if (result) views.delete(signature);
    else {
      const selected = new Set(mask);
      result = withCounts(all.filter(entry => selected.has(entry.group)));
      retained += result.entries.length;
      // Borner les copies de références triées. Une vue évincée sera reconstruite.
      while (retained > all.length * 6) {
        const oldest = views.keys().next().value;
        retained -= views.get(oldest).entries.length;
        views.delete(oldest);
      }
    }
    views.set(signature, result);
    return result;
  }

  return function* chunks(shift) {
    const selected = view(residue(shift));
    if (!selected) return;
    const { entries, cumulative } = selected;
    const chunk = (start, end) => ({ entries, cumulative, start, end, count: cumulative[end] - cumulative[start] });
    const bound = (value, include) => {
      const n = Number(value.numerator), d = Number(value.denominator);
      // Les produits croisés restent des entiers exacts. Des bornes utilisateur à
      // grand dénominateur empruntent la comparaison BigInt sans approximation.
      if (Number.isSafeInteger(n * preset.denominator) && Number.isSafeInteger(d * numeratorLimit)) {
        return lowerBound(entries.length, i => {
          const entry = entries[i];
          return include ? entry.numerator * d <= n * entry.denominator : entry.numerator * d < n * entry.denominator;
        });
      }
      return lowerBound(entries.length, i => compareRational(entries[i].value, value) <= (include ? 0 : -1));
    };
    for (const { min, max, openMin, excludeZero } of intervals) {
      const start = bound(subtractRational(min, shift), openMin);
      const end = bound(subtractRational(max, shift), true);
      if (end <= start) continue;
      if (excludeZero) {
        const point = negateRational(shift);
        const before = bound(point, false);
        if (before >= start && before < end && compareRational(entries[before].value, point) === 0) {
          if (before > start) yield chunk(start, before);
          const after = bound(point, true);
          if (end > after) yield chunk(after, end);
          continue;
        }
      }
      yield chunk(start, end);
    }
  };
}

function* admissibleBands(factors, solution, preset) {
  const division = BigInt(preset.division);
  for (const descriptor of factors) {
    const box = descriptor.prepare();
    const offsetCounts = new Map();
    for (const { difference, pairs } of box.slopes) {
      const shift = multiply(difference, solution);
      if (!withinMagnitude(shift, preset.reduced, preset.denominator) ||
          abs(shift.numerator * difference.denominator) > division ||
          abs(difference.numerator * shift.denominator) > division) continue;
      const key = linearValueKey(shift);
      if (!offsetCounts.has(key)) {
        let count = 0;
        for (const chunk of box.offsets(shift)) count += chunk.count;
        offsetCounts.set(key, count);
      }
      const offsets = offsetCounts.get(key);
      if (offsets) yield { box, pairs, shift, offsets, count: offsets * pairs.length };
    }
  }
}

/** Index de (facteur, coefficient gauche, coefficient droit, constante interne, constante externe). */
export function prepareLinearFamily(family, solutions, domains, { intervals, allowsDenominator }, preset) {
  const left = family.slope ? domains[family.slope] : [one];
  const right = family.rightSlope ? domains.coefficient : [zero];
  const inside = family.inside ? domains.offset : [zero];
  const outside = family.outside ? domains.offset : [zero];
  if (!left.length || !right.length || !inside.length || !outside.length || !intervals.length) return [];

  const factors = (family.factored ? domains.factor : [one]).map(factor => {
    let box;
    return { prepare() {
      return box ??= { factor, slopes: buildSlopeGroups(factor, left, right, preset),
        offsets: offsetRanges(buildOffsetGroups(factor, inside, outside, preset), intervals, allowsDenominator, preset) };
    } };
  });

  // Les grands index sont reconstruits à l'identique si évincés de ce cache de consultation.
  // La recherche d'un premier témoin valide toutes les solutions avant tout tirage.
  const indexes = new Map();
  return solutions.filter(solution => !admissibleBands(factors, solution, preset).next().done).map(solution => {
    function index() {
      if (indexes.has(solution)) {
        const saved = indexes.get(solution);
        indexes.delete(solution);
        indexes.set(solution, saved);
        return saved;
      }
      let total = 0;
      const bands = [];
      for (const band of admissibleBands(factors, solution, preset)) {
        bands.push({ ...band, end: total += band.count });
      }
      const result = { bands, total };
      if (indexes.size >= (family.factored && family.outside ? 4 : 32)) indexes.delete(indexes.keys().next().value);
      indexes.set(solution, result);
      return result;
    }
    return { solution, count: () => index().total, draw(random) {
      const { bands, total } = index();
      const rank = Math.floor(random() * total);
      const { box, pairs, shift, offsets, count, end } = bands[lowerBound(bands.length, i => bands[i].end <= rank)];
      const local = rank - (end - count);
      const pair = pairs[Math.floor(local / offsets)];
      let remaining = local % offsets;
      for (const { entries, cumulative, start, end, count } of box.offsets(shift)) {
        if (remaining < count) {
          const target = cumulative[start] + remaining;
          const offsetIndex = start + lowerBound(end - start, i => cumulative[start + i + 1] <= target);
          const { value, positions } = entries[offsetIndex];
          const position = positions[target - cumulative[offsetIndex]];
          return { factor: box.factor, leftSlope: left[Math.floor(pair / right.length)], rightSlope: right[pair % right.length],
            inside: inside[Math.floor(position / outside.length)], outside: outside[position % outside.length],
            rightConstant: addRational(value, shift), solution };
        }
        remaining -= count;
      }
      throw new Error('Rang hors de l’index des équations.');
    } };
  });
}
