import { unitSkillList } from "./unitDetailView.js";
import { artPath } from "./Battlefield.js";
import { items, units } from "./catalog.js";

export function equipmentIndex() {
  return `<div class="equipment-index">${Object.values(items)
    .map(
      ([name, art, , description]) =>
        `<article><img src="${artPath(art)}" alt=""><strong>${name}</strong><small>${description}</small></article>`,
    )
    .join("")}</div>`;
}

export function creatureIndex(known) {
  const renderBranch = (id, depth = 1) => {
    const [name, art, , role, , , , , , , branches, parent] = units[id];
    const revealed = known.includes(id);
    return `<article class="creature-entry"><img src="${artPath(art)}" alt=""><strong>${name}</strong><small>第 ${depth} 阶 · ${role}${parent ? ` · 由${units[parent][0]}进化` : ""}</small>${revealed ? unitSkillList(id) : ""}</article>${branches.map((branch) => renderBranch(branch, depth + 1)).join("")}`;
  };
  const roots = Object.keys(units).filter((id) => !units[id][11]);
  return `<div class="creature-catalog">${roots.map((id) => `<section><h3>${units[id][0]}系列</h3><div class="creature-entries">${renderBranch(id)}</div></section>`).join("")}</div>`;
}
