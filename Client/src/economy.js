import { units } from "./catalog.js";

export const equipmentPrice = 200;
export const unitTier = (kind) =>
  units[kind][11] ? unitTier(units[kind][11]) + 1 : 1;
export const recruitPrice = (kind) =>
  unitTier(kind) === 1 ? 67 : 200 * 3 ** (unitTier(kind) - 2);
export const battlePayout = {
  safe: { gold: 20, experience: 30 },
  risk: { gold: 40, experience: 60 },
  boss: { gold: 80, experience: 120 },
};

export const experienceToNextLevel = (level) => 30 + 60 * (level - 1);
