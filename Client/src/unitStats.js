import { units } from "./catalog.js";
import { talentPower } from "./progression.js";

export function unitStats(
  member,
  { ally = true, scale = 1, talents = {}, relics = [] } = {},
) {
  const [, , , , hp, attack, range, interval] = units[member.kind];
  const gear = (modifier) =>
    member.gear.filter((item) => item === modifier).length;
  const relic = (id) => ally && relics.includes(id);
  const rank = (id) => (ally ? talentPower(talents, id) : 0);
  const bonus = (id, base, growth) =>
    rank(id) ? base + growth * (rank(id) - 1) : 0;
  const max = Math.round(
    (hp * scale + 90 * gear("buckler") + 55 * gear("plate")) *
      (relic("reliquary") ? 1.1 : 1) *
      (1 + bonus("vigor", 8, 2) / 100),
  );
  return {
    max,
    hp: max,
    range,
    physical:
      (range === 1 ? 12 : 5) * (member.defenseMultiplier ?? 1) +
      25 * gear("plate") +
      bonus("steel", 10, 4),
    magical:
      8 * (member.defenseMultiplier ?? 1) +
      25 * gear("mirror") +
      bonus("veil", 10, 4),
    criticalChance: 0.1 + bonus("focus", 7, 2) / 100,
    lifesteal: bonus("hunger", 8, 2) / 100 + 0.2 * gear("gem"),
    physicalPenetration: 18 * gear("foil"),
    magicalPenetration: 25 * gear("wax"),
    skillCriticalChance: 0.1 * gear("wax"),
    regeneration: 12 * gear("wraps"),
    energyPerAttack: 27 + 8 * gear("watch"),
    dodge: 0.12 * gear("owl"),
    gearCount: gear,
    attack: Math.round(
      (attack * scale +
        12 * gear("blade") +
        8 * gear("knives") +
        10 * gear("foil")) *
        (relic("drum") ? 1.1 : 1) *
        (1 + bonus("might", 8, 2) / 100),
    ),
    interval:
      interval * 0.83 ** gear("knives") * (1 - bonus("haste", 10, 2) / 100),
    shield:
      65 * gear("buckler") + bonus("ward", 35, 10) + (relic("beacon") ? 40 : 0),
    energy: 45 * gear("oil") + bonus("spark", 25, 5),
  };
}
