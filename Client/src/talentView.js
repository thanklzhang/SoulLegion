import { artPath } from "./Battlefield.js";
import { talents } from "./catalog.js";
import { talentUpgradeCosts } from "./progression.js";

const magnitudes = {
  ward: [35, 10, "全队开局获得 {n} 点护盾。"],
  haste: [10, 2, "全队普攻间隔缩短 {n}%。"],
  mercy: [30, 7, "全队治疗提高 {n}%。"],
  spark: [25, 5, "全队开局获得 {n} 能量。"],
  focus: [7, 2, "全队暴击率提高 {n}%。"],
  steel: [10, 4, "全队物理防御提高 {n}。"],
  veil: [10, 4, "全队魔法防御提高 {n}。"],
  vigor: [8, 2, "全队最大生命提高 {n}%。"],
  hunger: [8, 2, "全队造成伤害时回复伤害值的 {n}%。"],
  might: [8, 2, "全队攻击提高 {n}%。"],
};

export function talentDescription(id, rank) {
  const [base, growth, text] = magnitudes[id];
  return text.replace("{n}", base + growth * (rank - 1));
}

export function talentView(campaign, button, upgrade) {
  const capacity = upgrade ? null : campaign.talentCapacity;
  const status = upgrade
    ? `魂 ${campaign.profile.souls}`
    : `本局已学习 ${campaign.run.talents.length} / ${capacity} · 最多 8 个`;
  return `<p>${status}</p><div class="talent-grid">${Object.entries(talents)
    .map(([id, [name, image]]) => {
      const rank = campaign.talentRank(id);
      const learned = !upgrade && campaign.run.talents.includes(id);
      const cost = talentUpgradeCosts[rank];
      const action = upgrade
        ? button(
            rank >= 5 ? "已满级" : `升级 · ${cost} 魂`,
            `upgrade-talent:${id}`,
            { disabled: rank >= 5 || campaign.profile.souls < cost },
          )
        : button(learned ? "已学习" : "学习", `learn:${id}`, {
            disabled: learned || campaign.run.talents.length >= capacity,
          });
      return `<article class="talent-card"><img src="${artPath(image)}" alt=""><strong>${name} · Lv.${rank}</strong><small>${talentDescription(id, rank)}</small>${upgrade && rank < 5 ? `<small>下一级 · ${talentDescription(id, rank + 1)}</small>` : ""}${action}</article>`;
    })
    .join("")}</div>`;
}
