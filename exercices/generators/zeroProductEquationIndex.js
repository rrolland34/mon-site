// Une partition associe les positions qui doivent partager une racine.
const partitions = {
  2: [[[0], [1]], [[0, 1]]],
  3: [[[0], [1], [2]], [[0, 1], [2]], [[0, 2], [1]], [[0], [1, 2]], [[0, 1, 2]]]
};

function chooseWeighted(entries, total, random) {
  let rank = Math.floor(random() * total);
  for (const entry of entries) {
    if (rank < entry.count) return entry;
    rank -= entry.count;
  }
  throw new RangeError('Tirage hors du domaine admissible.');
}

function completions(first, second, third) {
  const overlap = third ? [...second].filter(root => third.has(root)).length : 0;
  return [...first].map(root => {
    if (!second) return { root, count: 1 };
    const inSecond = Number(second.has(root));
    const remaining = second.size - inSecond;
    if (!third) return { root, count: remaining };
    const inThird = Number(third.has(root));
    // Retirer la diagonale où les deux groupes restants recevraient la même racine.
    return { root, count: remaining * (third.size - inThird) - (overlap - inSecond * inThird) };
  }).filter(entry => entry.count);
}

function prepareAssignment(domains) {
  const [first, second, third] = domains;
  const firstChoices = completions(first, second, third);
  const count = firstChoices.reduce((sum, entry) => sum + entry.count, 0);
  if (!count) return null;
  const used = [firstChoices, second ? completions(second, first, third) : [], third ? completions(third, first, second) : []]
    .flatMap(entries => entries.map(({ root }) => root));
  return { count, used, draw(random) {
    const opening = chooseWeighted(firstChoices, count, random);
    if (!second) return [opening.root];
    const remaining = new Set([...second].filter(root => root !== opening.root));
    const tail = third && new Set([...third].filter(root => root !== opening.root));
    const middle = chooseWeighted(completions(remaining, tail), opening.count, random);
    if (!third) return [opening.root, middle.root];
    const last = [...tail].filter(root => root !== middle.root);
    return [opening.root, middle.root, last[Math.floor(random() * last.length)]];
  } };
}

function* domainVariants(domains, requiredKinds, kinds, seen = new Set()) {
  if (!domains.length) {
    if (requiredKinds.every(kind => seen.has(kind))) yield [];
    return;
  }
  const [domain, ...rest] = domains;
  for (const kind of kinds) {
    const subset = new Set([...domain].filter(root => root.kind === kind));
    if (!subset.size) continue;
    for (const tail of domainVariants(rest, requiredKinds, kinds, new Set([...seen, kind]))) yield [subset, ...tail];
  }
}

export function prepareZeroProductFamily({ count, common, distinct, square, roles }, roots, solutionCount, allowRepeatedRoot, requiredKinds) {
  const byCount = new Map();
  const kinds = [...new Set(roots.map(root => root.kind))];
  for (const groups of partitions[count]) {
    if (solutionCount !== undefined && groups.length !== solutionCount) continue;
    if (!allowRepeatedRoot && groups.length !== count) continue;
    if (common && !groups[0].includes(1)) continue;
    const domains = groups.map(group => new Set(roots.filter(({ factors }) =>
      group.every(index => factors[roles[index]].length) &&
      (!distinct || !group.includes(0) || factors[roles[0]].length >= 2))));
    const variants = requiredKinds.length ? domainVariants(domains, requiredKinds, kinds) : [domains];
    for (const variant of variants) {
      const assignment = prepareAssignment(variant);
      if (!assignment) continue;
      if (!byCount.has(groups.length)) byCount.set(groups.length, []);
      byCount.get(groups.length).push({ ...assignment, groups });
    }
  }
  return [...byCount.values()].map(entries => {
    const total = entries.reduce((sum, entry) => sum + entry.count, 0);
    return {
      used: new Set(entries.flatMap(entry => entry.used)),
      draw(random, pick) {
        const { groups, draw } = chooseWeighted(entries, total, random);
        const chosenRoots = draw(random);
        const factors = new Array(count);
        for (const [i, group] of groups.entries()) {
          const options = chosenRoots[i].factors;
          if (square) {
            factors[0] = factors[1] = pick(options[roles[0]], random);
          } else {
            for (const index of group) {
              const domain = options[roles[index]];
              factors[index] = pick(distinct && index === 1 ? domain.filter(factor => factor !== factors[0]) : domain, random);
            }
          }
        }
        return factors;
      }
    };
  });
}
