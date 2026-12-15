export const equipmentLimit = 3;
export const talentLimit = 8;
export const talentUpgradeCosts = [0, 200, 400, 700, 1300, 2000];

export const talentSlotsAtLevel = (level) =>
  Math.min(talentLimit, Math.max(0, level));

export const talentPower = (talents, id) =>
  Array.isArray(talents) ? Number(talents.includes(id)) : (talents[id] ?? 0);
