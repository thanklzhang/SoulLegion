import { talentLimit } from "./progression.js";
import { cellForSlot } from "./boardLayout.js";
import { centerFor, artPath } from "./Battlefield.js";
import { items, talents, units } from "./catalog.js";

const image = (art) => `<img src="${artPath(art)}" alt="" draggable="false">`;

export function tacticalView({
  campaign,
  screen,
  selected,
  speed,
  overlay,
  button,
}) {
  const run = campaign.run;
  const fighting = screen === "fight";
  const picking = screen === "home";
  const arranging = picking || screen === "deploy";
  const slots = arranging
    ? campaign.deployedSlots
        .map((slot) => {
          const cell = cellForSlot(slot);
          const [x, y] = centerFor(cell);
          const occupant = campaign.lineup.find((unit) => unit.slot === slot);
          return `<button style="left:${x}%;top:${y}%" class="${occupant?.id === selected ? "marked" : ""}" data-action="slot:${slot}" ${occupant ? 'draggable="true"' : ""} aria-label="${occupant ? units[occupant.kind][0] : "部署空位"}" title="${occupant ? units[occupant.kind][0] + " · 点击详情" : "部署空位"}"></button>`;
        })
        .join("")
    : "";
  const canRecycle = arranging && campaign.shopping;
  const equipment = run.inventory
    .map(
      (id, index) =>
        `<button class="grid-slot gear-chip" data-action="inventory:${index}" ${arranging ? 'draggable="true"' : ""} title="${items[id][0]} · ${items[id][3]}" aria-label="${items[id][0]}">${image(items[id][1])}</button>`,
    )
    .join("");
  const emptyGear = '<span class="grid-slot empty"></span>'.repeat(
    Math.max(0, 20 - run.inventory.length),
  );
  const bench = run.members.filter((member) => member.slot === null);
  const benchCards = bench
    .map(
      (member) =>
        `<div class="reserve ${member.id === selected ? "chosen" : ""} ${arranging && campaign.isMergeReady(member) ? "merge-ready" : ""}"><button class="reserve-piece" data-action="bench:${member.id}" ${arranging ? 'draggable="true"' : ""} title="${units[member.kind][0]} · 点击详情${arranging && campaign.isMergeReady(member) ? " · 可合成" : ""}">${image(units[member.kind][1])}<span>${units[member.kind][0]}</span></button><div class="reserve-gear">${member.gear.map((id, index) => `<button data-action="gear:${member.id}:${index}" ${arranging ? 'draggable="true"' : ""} title="${items[id][0]}">${image(items[id][1])}</button>`).join("")}</div></div>`,
    )
    .join("");
  const emptyBench = '<span class="reserve empty"></span>'.repeat(
    Math.max(0, 10 - bench.length),
  );
  const centralAction = picking
    ? ["选择关卡", "tab:route"]
    : screen === "deploy"
      ? ["开始战斗", "fight"]
      : screen === "reward"
        ? ["结算", "tab:stats"]
        : ["战斗统计", "tab:stats"];
  const health = campaign.health ?? run.lives;
  return `<main class="tactical ${fighting ? "is-fighting" : screen === "reward" ? "is-reward" : ""}">
    <aside class="tactical-frame inventory-panel">
      <h2>背包</h2>
      <div class="gear-grid" data-zone="inventory">${equipment}${emptyGear}</div>
      ${fighting ? '<div class="battle-feed" id="combat-feed"></div>' : ""}
      <div class="inventory-foot" ${canRecycle ? 'data-zone="recycle" title="拖入生物或装备即可回收"' : ""}>${fighting ? button("总伤害", "tab:stats") : canRecycle ? button(`回收 ${3 - run.recycled}/3`, "tab:recycle") : ""}</div>
    </aside>
    <section class="tactical-frame tactical-center">
      <header class="arena-heading"><span>${run.full ? `第 ${campaign.chapter} 章 · 第 ${campaign.floor} 层` : "灵魂军团"}</span><strong>${picking ? "归灯所" : (campaign.encounter?.name ?? "远征结算")}</strong><span id="clock">${fighting ? "0.0 秒" : picking ? "整备" : screen === "reward" ? "结算" : "备战"}</span></header>
      <div class="board classic-board" style="background-image:url('${artPath(campaign.encounter?.art ?? "arena")}')"><canvas></canvas><div class="board-grid"></div><div class="board-actors"></div><div class="board-effects"></div><div class="board-actions">${slots}</div></div>
      <footer class="arena-tools">${arranging ? "<span>单击查看详情 · 拖动布阵或穿戴</span>" : "<span>夜灯之城</span>"}${fighting ? button("数字", "numbers") + button("加速 ×" + speed, "speed") + button("暂停", "pause") : button("队伍", "tab:team") + (campaign.shopping ? button("商店", "tab:market") : "")}</footer>
    </section>
    <aside class="tactical-frame player-panel">
      <div class="player-menu">${button("菜单", "tab:menu")}</div>
      <div class="round-action"><button data-action="${centralAction[1]}" aria-label="${centralAction[0]}" title="${centralAction[0]}" ${(screen === "deploy" && !campaign.lineup.length) || screen === "reward" ? "disabled" : ""}><span>${fighting ? "✦" : screen === "deploy" ? "⚔" : "◇"}</span></button><strong>${centralAction[0]}</strong></div>
      <div class="player-status"><strong>等级 ${run.level} <small>${run.level < 10 ? `(${run.experience}/${campaign.nextLevelXp})` : "满级"}</small></strong><strong>金币 ${run.gold}G</strong><strong>人口 ${campaign.lineup.length}/${campaign.cap}</strong><strong class="health">生命 ${health}/100</strong>
        <div class="talent-slots">${Array.from(
          { length: talentLimit },
          (_, index) => {
            const id = run.talents[index];
            const unlocked = index < campaign.talentCapacity;
            return `<button data-action="tab:talent" class="${unlocked ? "unlocked" : ""}" ${unlocked ? "" : "disabled"} title="${id ? talents[id][0] : unlocked ? "学习天赋" : `等级 ${index + 1} 开启`}">${id ? image(talents[id][1]) : unlocked ? "+" : "·"}</button>`;
          },
        ).join("")}</div>
        <div class="status-actions">${button("经验 +30 · 20G", "experience", { disabled: !arranging || run.gold < 20 || run.level >= 10 })}</div>
      </div>
    </aside>
    <footer class="tactical-frame roster-tray"><div class="reserve-strip" data-zone="bench">${benchCards}${emptyBench}</div></footer>
    ${overlay}
  </main>`;
}
