import { skillLineage } from "./unitSkills.js";

export function unitSkillList(kind) {
  const entries = skillLineage(kind).map(
    ({ kind: stage, source, name, description }) => {
      const label = stage === kind ? "本阶" : `继承自 ${source}`;
      return `<li><strong>${name}</strong> <span class="skill-source">${label}</span><span class="skill-description">${description}</span></li>`;
    },
  );
  return `<ul class="unit-skills">${entries.join("")}</ul>`;
}

const percent = (value) => `${Math.round(value * 100)}%`;
const seconds = (value) => `${value.toFixed(2)} 秒`;
const number = (value) => Number(value.toFixed(1));

export function unitStatList(stats, baseline = null, inBattle = false) {
  const entries = [
    ["max", "最大生命"],
    ["attack", "攻击"],
    ["physical", "物理防御"],
    ["magical", "魔法防御"],
    ["range", "射程"],
    ["interval", "攻击间隔", seconds],
    ["shield", inBattle ? "当前护盾" : "开战护盾"],
    ["energy", inBattle ? "当前能量" : "开战能量"],
    ["criticalChance", "普攻暴击", percent],
    ["dodge", "闪避", percent],
    ["physicalPenetration", "物理穿透", number, true],
    ["magicalPenetration", "魔法穿透", number, true],
    ["skillCriticalChance", "技能暴击", percent, true],
    ["lifesteal", "吸血", percent, true],
    ["regeneration", "每秒回复", number, true],
    ["energyPerAttack", "普攻回能", number, true],
  ];
  if (inBattle) entries.unshift(["hp", "当前生命"]);
  return `<dl class="unit-stats">${entries
    .map(([key, label, format = number, secondary]) => {
      const value = stats[key];
      const base = baseline?.[key] ?? value;
      const changed = format(value) !== format(base);
      if (secondary && !changed && (!value || key === "energyPerAttack"))
        return "";
      return `<div data-stat="${key}"><dt>${label}</dt><dd>${format(value)}${changed ? ` <small class="gear-bonus" title="装备前 ${format(base)}">${value > base ? "+" : "−"}${format(Math.abs(value - base))}</small>` : ""}</dd></div>`;
    })
    .join("")}</dl>`;
}
