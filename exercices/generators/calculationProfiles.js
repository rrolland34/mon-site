export const calculationProfiles = Object.freeze([
  'mental', 'written-easy', 'written-intermediate', 'written-hard', 'calculator'
]);

export function getCalculationPreset(presets, profile) {
  const preset = presets[profile];
  if (!Object.hasOwn(presets, profile)) throw new RangeError(`Profil de calcul indisponible : ${profile}.`);
  return preset;
}
