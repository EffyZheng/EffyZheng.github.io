const VARIABLES = new Set(['rain', 'sprinkler', 'wet']);

export function jointProbability(state) {
  for (const variable of VARIABLES) {
    if (typeof state?.[variable] !== 'boolean') throw new TypeError(`State must provide boolean ${variable}.`);
  }
  const rain = state.rain;
  const sprinkler = state.sprinkler;
  const wet = state.wet;
  const pRain = rain ? 0.2 : 0.8;
  const pSprinkler = sprinkler ? (rain ? 0.01 : 0.4) : (rain ? 0.99 : 0.6);
  const pWet = wet
    ? (rain && sprinkler ? 0.99 : rain ? 0.8 : sprinkler ? 0.9 : 0.01)
    : (rain && sprinkler ? 0.01 : rain ? 0.2 : sprinkler ? 0.1 : 0.99);
  return pRain * pSprinkler * pWet;
}

export function infer(query, evidence = {}) {
  if (!VARIABLES.has(query)) throw new RangeError('Unknown query variable.');
  if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence)) throw new TypeError('Evidence must be an object.');
  for (const [variable, value] of Object.entries(evidence)) {
    if (!VARIABLES.has(variable)) throw new RangeError(`Unknown evidence variable: ${variable}.`);
    if (typeof value !== 'boolean') throw new TypeError(`Evidence for ${variable} must be boolean.`);
  }
  let matchingMass = 0;
  let evidenceMass = 0;
  for (const rain of [false, true]) {
    for (const sprinkler of [false, true]) {
      for (const wet of [false, true]) {
        const state = { rain, sprinkler, wet };
        if (Object.entries(evidence).some(([variable, value]) => state[variable] !== value)) continue;
        const mass = jointProbability(state);
        evidenceMass += mass;
        if (state[query]) matchingMass += mass;
      }
    }
  }
  return {
    query,
    evidence: { ...evidence },
    probability: evidenceMass === 0 ? null : matchingMass / evidenceMass,
    matchingMass,
    evidenceMass,
    assignmentsChecked: 8
  };
}
