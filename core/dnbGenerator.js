import { melangerTableau } from "./tableaux.js";

export function createDnbBank(sources, generators = []) {
  const bank = new Map();
  for (const { sourceId, exercise } of sources) {
    for (const question of exercise.questions) {
      if (![question.id, question.title, question.subtitle].every(value => typeof value === "string" && value.trim())) {
        throw new Error(`Indexation DNB incomplète : ${sourceId}/${question.id ?? "sans id"}`);
      }
      const generatorId = JSON.stringify([sourceId, question.id]);
      if (bank.has(generatorId)) throw new Error(`Identité DNB répétée : ${generatorId}`);
      bank.set(generatorId, {
        generatorId, source: exercise.series, profiles: [exercise.series], nature: "fixed",
        title: question.title, subtitle: question.subtitle, question
      });
    }
  }
  for (const { id, title, subtitle, profiles, generate, calculationProfile, calculationProfiles } of generators) {
    if (![id, title, subtitle].every(value => typeof value === "string" && value.trim()) ||
        !Array.isArray(profiles) || !profiles.length || typeof generate !== "function") {
      throw new Error(`Métadonnées de générateur DNB incomplètes : ${id ?? "sans id"}`);
    }
    if (bank.has(id)) throw new Error(`Identité DNB répétée : ${id}`);
    bank.set(id, {
      generatorId: id, title, subtitle, profiles, nature: "random", generate,
      ...(calculationProfiles ? { calculationProfile, calculationProfiles } : {})
    });
  }
  return [...bank.values()];
}

export function getDnbDomains(bank, sources, nature = "all") {
  const domains = new Map();
  for (const entry of bank) {
    if (!entry.profiles.some(profile => sources.has(profile)) ||
        (nature !== "all" && nature !== entry.nature)) continue;
    const { title, subtitle } = entry;
    if (!domains.has(title)) domains.set(title, { entries: [], subtitles: new Map() });
    const domain = domains.get(title);
    domain.entries.push(entry);
    domain.subtitles.set(subtitle, (domain.subtitles.get(subtitle) ?? 0) + 1);
  }
  return domains;
}

export function getDnbPools(bank, criteria) {
  const available = getDnbDomains(bank, criteria.sources, criteria.nature);
  return new Map([...criteria.domains].map(([title, subtitles]) => [title,
    (available.get(title)?.entries ?? []).filter(({ subtitle }) =>
      subtitles.size === 0 || subtitles.has(subtitle))
  ]));
}

function randomForGenerator(seed, id) {
  // Hachage de l’identité, puis même récurrence 32 bits que les entraînements.
  let state = 2166136261 ^ seed;
  for (const character of id) state = Math.imul(state ^ character.codePointAt(0), 16777619);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function generateDnbSeries(bank, criteria, random = Math.random) {
  const pools = new Map([...getDnbPools(bank, criteria)].filter(([, pool]) => pool.length));
  const count = criteria.count;
  const capacity = [...pools.values()].reduce((sum, pool) => sum + pool.length, 0);
  if (!criteria.sources.size || !pools.size || !Number.isInteger(count) ||
      count < 1 || count > capacity || (criteria.nature === undefined && pools.size !== criteria.domains.size)) {
    throw new Error("Sélectionnez des domaines disponibles et un nombre de questions valide.");
  }
  const quotas = new Map([...pools.keys()].map(title => [title, 0]));
  // Remplissage par niveaux : équilibre maximal sous contrainte de capacité.
  // À chaque niveau, les places restantes vont à des domaines distincts au hasard.
  let remaining = count;
  while (remaining > 0) {
    const candidates = [...pools.keys()].filter(title => quotas.get(title) < pools.get(title).length);
    const minimum = Math.min(...candidates.map(title => quotas.get(title)));
    for (const title of melangerTableau(candidates.filter(title => quotas.get(title) === minimum), random)) {
      quotas.set(title, quotas.get(title) + 1);
      if (--remaining === 0) break;
    }
  }
  const selected = [];
  for (const [title, pool] of pools) {
    const quota = quotas.get(title);
    const chosen = new Set();
    const requested = criteria.domains.get(title);
    for (const subtitle of melangerTableau([...requested], random)) {
      if (chosen.size === quota) break;
      const candidates = pool.filter(entry => entry.subtitle === subtitle);
      if (candidates.length) chosen.add(melangerTableau(candidates, random)[0]);
    }
    for (const entry of melangerTableau(pool, random)) {
      if (chosen.size === quota) break;
      chosen.add(entry);
    }
    selected.push(...chosen);
  }
  const ordered = melangerTableau(selected, random);
  const series = {
    title: "Automatismes DNB — Série personnalisée",
    series: "Personnalisée",
    shuffle: false
  };
  if (ordered.every(entry => entry.nature === "fixed")) {
    return { ...series, questions: ordered.map(entry => entry.question) };
  }
  // Le lecteur appelle ce crochet lors d’un redémarrage. La sélection reste acquise.
  function generateQuestions() {
    const seed = Math.floor(random() * 2 ** 32);
    return ordered.map(entry => entry.nature === "fixed" ? entry.question : {
      ...entry.generate(randomForGenerator(seed, entry.generatorId)),
      id: entry.generatorId,
      dataNature: entry.nature
    });
  }
  return { ...series, questions: generateQuestions(), generateQuestions };
}
