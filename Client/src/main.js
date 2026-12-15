import { unitStats } from "./unitStats.js";
import { unitSkillList, unitStatList } from "./unitDetailView.js";
import { PieceDrag } from "./PieceDrag.js";
import { routeView } from "./routeView.js";
import { talentView } from "./talentView.js";
import { equipmentLimit } from "./progression.js";
import "./style.css";
import "./tactical.css";
import { creatureIndex, equipmentIndex } from "./indexView.js";
import { tacticalView } from "./tacticalView.js";
import { setupView, series, itemPool, ascentView } from "./setupView.js";
import { Campaign } from "./Campaign.js";
import { Battle } from "./Battle.js";
import { Battlefield, artPath } from "./Battlefield.js";
import { Soundscape } from "./Soundscape.js";
import { achievements, items, relics, units } from "./catalog.js";

const game = document.querySelector("#game");
const campaign = new Campaign();
const sound = new Soundscape();
let screen = "login";
let selected = 1;
let benchSelected = null;
let panel = null;
let battlefield;
let previewActors = [];
let battle;
let speed = 1;
let paused = false;
let frame;
let toastTimer;
let creatures = new Set(series);
let equipment = new Set(itemPool);
let inspectedItem = null;
let inspectedActor = null;
let inspectedStock = false;
let mergeMaterial = null;
let selectedLoot = null;
let numbers = true;
let endless = false;
let ascent = 0;

const button = (title, action, options = {}) =>
  `<button type="button" data-action="${action}" ${options.primary ? 'class="primary"' : ""} ${options.disabled ? "disabled" : ""}>${title}</button>`;
const icon = (art, style = "") =>
  `<img class="${style}" src="${artPath(art)}" alt="">`;
const section = (title, content) =>
  `<section class="panel"><h2>${title}</h2>${content}</section>`;
const playSound = (type) => sound.play(type, campaign.settings.sound);

function toast(message) {
  const node = document.querySelector("#toast");
  node.textContent = message;
  node.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("visible"), 2600);
}

function login() {
  return `<main class="login classic-login"><div class="classic-title"><span class="eyebrow">夜灯之城</span><h1>灵魂军团</h1><div class="title-menu">${button("开始游戏", "new", { primary: true })}${button("继续游戏", "resume", { disabled: !campaign.run })}${button("图鉴", "title-panel:index")}${button("远征记录", "title-panel:records")}${button("天赋升级", "title-panel:talent-upgrades")}${button("新手引导", "title-panel:guide")}${button("设置", "settings")}</div></div>${dialogView()}</main>`;
}

function memberRow(member) {
  const [name, art, , role] = units[member.kind];
  return `<button class="member ${selected === member.id ? "chosen" : ""}" data-action="member:${member.id}">${icon(art)}<span><strong>${name}</strong><small>${role} · ${member.slot === null ? "替补" : "上阵"}</small></span></button>`;
}

function partyPanel() {
  const { members, inventory } = campaign.run;
  const member =
    members.find((candidate) => candidate.id === selected) ?? members[0];
  const [name, art, race, role] = units[member.kind];
  const branches = units[member.kind][10];
  const conditions = {
    talents: campaign.run.talentRanks,
    relics: campaign.run.relics,
  };
  const stats = unitStats(member, conditions);
  const baseline = unitStats({ ...member, gear: [] }, conditions);
  const gear = member.gear
    .map(
      (id, index) => `<div class="loadout-item">
      <button type="button" draggable="true" data-action="gear:${member.id}:${index}" title="${items[id][3]}">${icon(items[id][1])} ${items[id][0]}</button>
      ${button("卸下", `unequip:${member.id}:${index}`)}
      <small>${items[id][3]}</small>
    </div>`,
    )
    .join("");
  const available = inventory
    .map(
      (id, index) =>
        `<button type="button" draggable="true" data-action="equip:${member.id}:${index}" title="${items[id][3]}">${icon(items[id][1])} ${items[id][0]} · 装上</button>`,
    )
    .join("");
  return section(
    "守灯人",
    `<div class="team-layout"><div class="unit-list">${members.map(memberRow).join("")}</div><div class="unit-detail"><div class="portrait">${icon(art)}</div><div><span class="eyebrow">${race} · ${role}</span><h3>${name}</h3>${unitStatList(stats, baseline)}${unitSkillList(member.kind)}${branches.length ? `<p>同形态 ${1 + campaign.copiesFor(member).length} / 3</p>${button("进化", `open-merge:${member.id}`, { disabled: campaign.copiesFor(member).length < 2 })}` : ""}${campaign.shopping ? button("回收", `dismiss:${member.id}`, { disabled: members.length < 2 }) : ""}</div></div></div><div class="loadout"><h3>装备 ${member.gear.length} / ${equipmentLimit}</h3><div class="actions loadout-drop" data-zone="loadout" data-member-id="${member.id}">${gear || "<small>空装备槽</small>"}</div><h3>背包</h3><div class="actions loadout-drop" data-zone="inventory">${available || "<small>背包暂无装备</small>"}</div></div>`,
  );
}

function marketRow(label, art, description, action, price) {
  const inspectAction = `inspect-stock:${action}`;
  return `<article class="shop-card">${button(icon(art), inspectAction)}<strong>${label}</strong><p>${description}</p>${button(`购买 · ${price}G`, action, { disabled: campaign.run.gold < price })}</article>`;
}

function tabContent() {
  const run = campaign.run;
  switch (panel) {
    case "market": {
      if (!campaign.shopping) return "";
      const offers = [
        ...run.stock.map((id, index) =>
          id
            ? marketRow(
                items[id][0],
                items[id][1],
                items[id][3],
                `buy:${index}`,
                campaign.shopPrice(id, false),
              )
            : '<article class="shop-card">已售</article>',
        ),
        ...run.recruits.map((id, index) =>
          id
            ? marketRow(
                units[id][0],
                units[id][1],
                units[id][9],
                `recruit:${index}`,
                campaign.shopPrice(id, true),
              )
            : '<article class="shop-card">已售</article>',
        ),
      ];
      return `<div class="shop-grid">${offers.join("")}</div><div class="setup-actions"><span>金币 ${run.gold}G</span>${button("刷新 · 20G", "refresh", { disabled: run.gold < 20 })}${button("回收", "tab:recycle")}${button("返回整备", "close-panel")}${run.roomOffer?.type === "shop" ? button("离开商店", "leave-room", { primary: true }) : ""}</div>`;
    }
    case "talent":
      return talentView(campaign, button, false);
    case "relic": {
      const owned = run.relics;
      const stats = campaign.profile.stats;
      const unlocked = [
        stats.wins > 0,
        stats.discovered.some((id) => units[id][11]),
        stats.cleared > 0,
        stats.hardClears > 0,
      ];
      return section(
        "遗物与成就",
        `<h3>已持有的遗物</h3><div class="index-grid">${owned.map((id) => `<article>${icon(relics[id][1])}<strong>${relics[id][0]}</strong><p>${relics[id][2]}</p></article>`).join("") || "<p>在旧盐运河获胜后，可以选取一件遗物。</p>"}</div><h3>成就</h3><div class="index-grid">${Object.values(
          achievements,
        )
          .map(
            ([name, description], index) =>
              `<article><strong>${unlocked[index] ? "✓ " : "◇ "}${name}</strong><p>${description}</p></article>`,
          )
          .join("")}</div>`,
      );
    }
    case "route":
      return routeView(campaign);
    default:
      return partyPanel();
  }
}

function dialogView() {
  if (!panel) return "";
  const titles = {
    market: "商店",
    team: "生物详情",
    talent: "天赋",
    "talent-upgrades": "天赋升级",
    merge: "合成进化",
    gamble: "赌一把",
    index: "图鉴",
    creatures: "生物图谱",
    gear: "装备图鉴",
    item: "装备详情",
    rest: "战前休整",
    treasure: "宝物",
    route: "选择关卡",
    stats: "战斗统计",
    menu: "菜单",
    relic: "遗物与成就",
    recycle: "回收",
    statuses: "公共状态",
    records: "远征记录",
    guide: "新手引导",
  };
  const title = titles[panel] ?? "";
  let content;
  if (panel === "menu")
    content = `<div class="modal-menu">${button("生物图谱", "tab:creatures")}${button("装备图鉴", "tab:gear")}${button("公共状态", "tab:statuses")}${button("遗物与成就", "tab:relic")}${button("新手引导", "tab:guide")}${button("设置", "settings")}${screen === "fight" ? button("结束演算", "skip") : button("投降结算", "surrender")}${button("返回标题（保存）", "login")}</div>`;
  else if (panel === "index")
    content = `<div class="modal-menu">${button("生物图谱", "tab:creatures")}${button("装备图鉴", "tab:gear")}${button("公共状态", "tab:statuses")}</div>`;
  else if (panel === "creatures")
    content = creatureIndex(
      screen === "login"
        ? Object.keys(units)
        : campaign.profile.stats.discovered,
    );
  else if (panel === "gear") content = equipmentIndex();
  else if (panel === "talent-upgrades")
    content = talentView(campaign, button, true);
  else if (panel === "merge") {
    const member = campaign.run.members.find((unit) => unit.id === selected);
    content = `<p>消耗 3 个${units[member.kind][0]}，选择合成形态。</p><div class="reward-items">${units[member.kind][10].map((id) => `<article class="evolution-option">${icon(units[id][1])}<strong>${units[id][0]}</strong>${unitSkillList(id)}${button("选择进化", `evolve:${member.id}:${id}`, { disabled: !campaign.canEvolve(member, id) })}</article>`).join("")}</div>`;
  } else if (panel === "gamble")
    content = `<p>金币 ${campaign.run.gold}G</p><div class="actions">${button("赌一把 · 7G", "gamble", { disabled: campaign.run.gold < 7 })}${button("离开", "leave-room", { primary: true })}</div>`;
  else if (panel === "rest")
    content = `<p>休整后恢复 25 点家园生命。</p>${button("休息", "leave-room", { primary: true })}`;
  else if (panel === "treasure")
    content = `<div class="reward-items">${campaign.run.roomOffer.ids.map((id) => button(`${icon(relics[id][1])}<strong>${relics[id][0]}</strong><small>${relics[id][2]}</small>`, `leave-room:${id}`)).join("")}</div>${button("全部拿走", "leave-room:all", { primary: true })}`;
  else if (panel === "item") {
    const item = items[inspectedItem];
    content = item
      ? `<article class="item-inspect">${icon(item[1])}<h3>${item[0]}</h3><p>${item[3]}</p><p>商店价 ${campaign.shopPrice(inspectedItem, false)}G</p></article>`
      : "";
  } else if (panel === "team" && (screen === "fight" || inspectedActor)) {
    const unit =
      inspectedActor ??
      battle?.actors.find((actor) => actor.id === selected) ??
      campaign.run.members.find((member) => member.id === selected);
    const [name, art, race, role] = units[unit.kind];
    const stats = unit.max
      ? unit
      : unitStats({ ...unit, gear: unit.gear ?? [] });
    content = `<article class="item-inspect">${icon(art)}<h3>${name}</h3><p>${race} · ${role}</p>${unitStatList(stats, null, screen === "fight" && !!unit.max)}${unitSkillList(unit.kind)}</article>`;
  } else if (panel === "stats")
    content = `<table class="stat-table"><thead><tr><th>生物</th><th>伤害</th><th>治疗</th><th>护盾吸收</th></tr></thead><tbody>${(battle?.ledger() ?? campaign.run?.result?.ledger ?? []).map((row) => `<tr><td>${row.name}</td><td>${row.dealt}</td><td>${row.healed}</td><td>${row.absorbed}</td></tr>`).join("")}</tbody></table>`;
  else if (panel === "statuses")
    content = `<dl class="status-list"><dt>灼烧</dt><dd>每隔 0.6 秒受到持续伤害。</dd><dt>减速</dt><dd>移动和攻击间隔增加。</dd><dt>流血</dt><dd>每秒受到固定伤害。</dd><dt>中毒</dt><dd>每秒受到最大生命比例伤害。</dd><dt>眩晕</dt><dd>暂时无法行动。</dd><dt>护盾</dt><dd>先吸收伤害，再扣减生命。</dd></dl>`;
  else if (panel === "guide")
    content = `<ol class="guide-list"><li>开局选择本局可招募的生物系列与装备池，再选择进阶等级。</li><li>单击棋子或背包图标查看详情。把生物拖上棋盘或候补栏，拖动装备到生物身上完成穿戴。</li><li>人口决定上阵数量。花金币买经验升级，可扩大人口。</li><li>点击右侧圆形按钮选择关卡或开战。胜利后选择战利品。集齐 3 个同形态生物后可以合成。</li><li>宝物增强全队，休整恢复生命。通过首领可以解锁下一进阶。</li></ol>`;
  else if (panel === "records") {
    const stats = campaign.profile.stats;
    const rows = campaign.profile.records
      .map(
        (record) =>
          `<tr><td>${record.cleared ? "通关" : "结束"}</td><td>${record.endless ? "无尽" : "远征"}</td><td>${record.ascent}</td><td>${record.stage}</td><td>${record.battles}</td><td>${record.health}</td></tr>`,
      )
      .join("");
    content = `<dl class="status-list"><dt>开启远征</dt><dd>${stats.attempts}</dd><dt>战斗胜利</dt><dd>${stats.wins}</dd><dt>通关次数</dt><dd>${stats.cleared}</dd><dt>长夜通关</dt><dd>${stats.hardClears}</dd></dl>${rows ? `<table class="stat-table"><thead><tr><th>结果</th><th>模式</th><th>进阶</th><th>已过节点</th><th>战斗胜利</th><th>剩余生命</th></tr></thead><tbody>${rows}</tbody></table>` : "<p>完成一局后，记录会显示在这里。</p>"}`;
  } else if (panel === "recycle")
    content = `<p>本关还可回收 ${3 - campaign.run.recycled} 次。</p><h3>装备</h3><div class="actions">${campaign.run.inventory.map((id, i) => button(`${icon(items[id][1])} ${items[id][0]}`, `recycle-item:${i}`)).join("")}</div><h3>生物</h3><div class="actions">${campaign.run.members.map((member) => button(`${icon(units[member.kind][1])} ${units[member.kind][0]}`, `dismiss:${member.id}`)).join("")}</div>`;
  else content = tabContent();
  return `<div class="tactical-scrim" data-action="close-panel"></div><section class="game-modal open" role="dialog" aria-labelledby="modal-title"><header><h2 id="modal-title">${title}</h2>${button("×", inspectedStock ? "tab:market" : "close-panel")}</header><div class="modal-content">${content}</div></section>`;
}

function deployment() {
  return tacticalView({
    campaign,
    screen,
    selected: benchSelected,
    speed,
    overlay: dialogView(),
    button,
  });
}

function reward() {
  const result = campaign.run.result;
  const artifact = result.itemPicked && result.relicOptions?.length;
  const title = artifact
    ? "选择一件遗物"
    : result.won
      ? "胜利！选择战利品"
      : "战斗失败";
  const choices = artifact
    ? result.relicOptions.map((id) =>
        button(
          `${icon(relics[id][1])}<strong>${relics[id][0]}</strong><small>${relics[id][2]}</small>`,
          `select-loot:${id}`,
          { primary: selectedLoot === id },
        ),
      )
    : result.options.map((id) => {
        const recruit = id.startsWith("unit-");
        const entry = recruit ? units[id.slice(5)] : items[id];
        const full =
          recruit &&
          campaign.run.members.filter((unit) => unit.slot === null).length >=
            10;
        return button(
          `${icon(entry[1])}<strong>${entry[0]}</strong><small>${full ? "候补已满" : entry[recruit ? 9 : 3]}</small>`,
          `select-loot:${id}`,
          { primary: selectedLoot === id, disabled: full },
        );
      });
  const ledger = result.ledger
    .map(
      ({ name, dealt, healed, absorbed }) =>
        `<tr><td>${name}</td><td>${dealt}</td><td>${healed}</td><td>${absorbed}</td></tr>`,
    )
    .join("");
  const overlay = `<div class="tactical-scrim"></div><section class="game-modal open" role="dialog" aria-labelledby="reward-title"><header><h2 id="reward-title">${title}</h2></header><div class="modal-content">${result.chapterCleared ? `<h3>第 ${result.chapterCleared} 章首领已击败</h3><p>${result.chapterCleared === 6 && !campaign.run.endless ? "确认后进入通关结算。" : `确认后进入第 ${result.chapterCleared === 6 ? 1 : result.chapterCleared + 1} 章，队伍和装备将随远征继续。`}</p>` : ""}<p>${result.seconds.toFixed(1)} 秒 · +${result.gold} 金币${result.won ? ` · 玩家经验 +${result.experience ?? 0}` : ` · 失去 ${result.healthLost ?? 20} 点家园生命`}</p>${choices.length ? `<div class="reward-items">${choices.join("")}</div>` : ""}<details><summary>战斗统计</summary><table class="stat-table"><thead><tr><th>单位</th><th>伤害</th><th>治疗</th><th>护盾吸收</th></tr></thead><tbody>${ledger}</tbody></table></details><div class="setup-actions">${button("确定", artifact ? `artifact:${selectedLoot ?? ""}` : `reward:${selectedLoot ?? ""}`, { primary: true })}</div></div></section>`;
  return tacticalView({
    campaign,
    screen,
    selected: null,
    speed,
    overlay,
    button,
  });
}

function ending() {
  const won = screen === "cleared";
  return `<main class="login"><div class="login-copy"><span class="eyebrow">夜灯之城</span><h1>${won ? "长夜有灯" : "远征结束"}</h1><p>${won ? "钟楼的第一声回响传过运河，终于有人想起了回家的方向。" : "守夜人回到空荡的归灯所。天亮之前，还会有人再次举灯。"}</p><p>累计战斗胜利 ${campaign.profile.stats.wins} · 远征通关 ${campaign.profile.stats.cleared} · 获得 ${campaign.run.earnedSouls ?? 0} 魂</p><div class="actions">${button("再启远征", "new", { primary: true })}${button("返回标题", "login")}</div></div></main>`;
}

function render() {
  const previousDialog = game.querySelector(".game-modal");
  const scroll =
    previousDialog?.getAttribute("aria-labelledby") === "modal-title" &&
    previousDialog.querySelector("#modal-title")?.textContent === "生物详情"
      ? previousDialog.scrollTop
      : null;
  battlefield?.destroy();
  battlefield = null;
  game.classList.toggle("reduced", !campaign.settings.motion);
  const templates = {
    login,
    series: () =>
      setupView({
        screen,
        creatures,
        equipment,
        difficulty: campaign.settings.difficulty,
        button,
      }),
    equipment: () =>
      setupView({
        screen,
        creatures,
        equipment,
        difficulty: campaign.settings.difficulty,
        button,
      }),
    ascent: () =>
      ascentView({
        ascent,
        unlocked: campaign.profile.ascentUnlocked,
        endless,
        button,
      }),
    home: deployment,
    deploy: deployment,
    fight: deployment,
    reward,
    cleared: ending,
    lost: ending,
  };
  game.classList.toggle("hide-numbers", !numbers);
  game.innerHTML = templates[screen]();
  if (
    scroll !== null &&
    game.querySelector("#modal-title")?.textContent === "生物详情"
  ) {
    game.querySelector(".game-modal").scrollTop = scroll;
  }
  game
    .querySelector(".route-row.current")
    ?.scrollIntoView({ block: "center", inline: "nearest" });
  if (["home", "deploy", "fight", "reward"].includes(screen)) {
    battlefield = new Battlefield(game.querySelector(".board"));
    const preview =
      battle ??
      new Battle(
        campaign.lineup,
        screen === "home" ? [] : campaign.enemyTeam(),
        campaign.run.talentRanks,
        campaign.enemyPower(),
        undefined,
        undefined,
        campaign.run.relics,
      );
    previewActors = preview.actors;
    const ready =
      screen === "home" || screen === "deploy"
        ? campaign.lineup
            .filter((member) => campaign.isMergeReady(member))
            .map((member) => member.id)
        : [];
    battlefield.render(previewActors, ready);
  }
}

function settings() {
  const modal = document.createElement("dialog");
  modal.className = "panel settings";
  modal.innerHTML = `<form method="dialog"><h2>设置</h2><label><input id="sound-option" type="checkbox" ${campaign.settings.sound ? "checked" : ""}> 战斗音效</label><label><input id="motion-option" type="checkbox" ${campaign.settings.motion ? "checked" : ""}> 动画与特效</label><button value="ok" class="primary">完成</button>${screen === "fight" ? "" : button("返回标题", "login")}</form>`;
  game.append(modal);
  modal.addEventListener("close", () => modal.remove());
  modal.showModal();
}

function onCombat(event) {
  battlefield?.animate(event);
  if (["cast", "crit", "death", "hit"].includes(event.type))
    playSound(event.type);
  const feed = document.querySelector("#combat-feed");
  if (
    !feed ||
    !["cast", "crit", "death", "heal", "shield"].includes(event.type)
  )
    return;
  const line = document.createElement("p");
  line.textContent = `${event.target.name} · ${event.value}`;
  feed.prepend(line);
  while (feed.childElementCount > 14) feed.lastElementChild.remove();
}

function completeBattle() {
  cancelAnimationFrame(frame);
  campaign.settle(battle.won, battle.time, battle.ledger(), battle.live(false));
  playSound(battle.won ? "win" : "loss");
  battle = null;
  screen = "reward";
  selectedLoot = null;
  panel = null;
  render();
}

function startBattle() {
  if (screen !== "deploy" || !campaign.lineup.length) return;
  battle = new Battle(
    campaign.lineup,
    campaign.enemyTeam(),
    campaign.run.talentRanks,
    campaign.enemyPower(),
    onCombat,
    undefined,
    campaign.run.relics,
  );
  paused = false;
  screen = "fight";
  panel = null;
  playSound("start");
  render();
  let last = performance.now();
  let remainder = 0;
  const loop = (now) => {
    if (!battle) return;
    if (!paused && !panel && !document.querySelector("dialog[open]")) {
      remainder += (Math.min(now - last, 100) * speed) / 1000;
      while (remainder >= 0.05 && !battle.done) {
        battle.step(0.05);
        remainder -= 0.05;
      }
      battlefield.render(battle.actors);
      document.querySelector("#clock").textContent =
        `${battle.time.toFixed(1)} 秒`;
    }
    last = now;
    if (battle.done) completeBattle();
    else frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
}

function goToRun() {
  battle = null;
  selected = campaign.run.members[0].id;
  selectedLoot = null;
  inspectedStock = false;
  inspectedActor = null;
  inspectedItem = null;
  benchSelected = null;
  panel = null;
  screen = campaign.run.phase;
  const pendingRoom = campaign.run.roomOffer?.type;
  if (pendingRoom) panel = pendingRoom === "shop" ? "market" : pendingRoom;
  render();
}

game.addEventListener("change", (event) => {
  if (event.target.id === "endless") endless = event.target.checked;
  if (event.target.id === "difficulty")
    campaign.settings.difficulty = event.target.value;
  if (event.target.id === "sound-option")
    campaign.settings.sound = event.target.checked;
  if (event.target.id === "motion-option")
    campaign.settings.motion = event.target.checked;
  campaign.save();
  game.classList.toggle("reduced", !campaign.settings.motion);
});

const arranging = () => screen === "home" || screen === "deploy";
const occupantAt = (slot) =>
  campaign.lineup.find((member) => member.slot === slot);

const dropSelector =
  '[data-action^="slot:"], [data-action^="bench:"], [data-action^="gear:"], [data-action^="inventory:"], [data-action^="equip:"], [data-zone]';

function readDragSource(source) {
  if (!arranging()) return null;
  let [kind, value, position] = source.dataset.action.split(":");
  if (kind === "equip") [kind, value] = ["inventory", position];
  if (!["inventory", "gear", "bench", "slot"].includes(kind)) return null;
  const member =
    kind === "slot"
      ? occupantAt(Number(value))
      : campaign.run.members.find(
          (candidate) => candidate.id === Number(value),
        );
  const id = kind === "slot" ? member?.id : Number(value);
  const item =
    kind === "gear"
      ? member?.gear[Number(position)]
      : kind === "inventory"
        ? campaign.run.inventory[id]
        : null;
  const art = item
    ? items[item][1]
    : member?.kind && ["slot", "bench"].includes(kind)
      ? units[member.kind][1]
      : null;
  return art
    ? { kind, id, index: Number(position), preview: artPath(art) }
    : null;
}

function findDropTarget(x, y, piece, source) {
  if (!arranging()) return null;
  const front = document.elementFromPoint(x, y);
  if (!front) return null;
  const unit = piece.kind === "bench" || piece.kind === "slot";
  if (unit && front.closest('[data-action^="gear:"]')) {
    return (
      front.closest(".actor") ??
      front.closest(".reserve")?.querySelector(".reserve-piece") ??
      null
    );
  }
  const target = front.closest(dropSelector);
  if (target) return target;
  if (!source.closest(".game-modal") || !front.matches(".tactical-scrim"))
    return null;
  // Equipment in a unit's details can be dragged onto the board behind the dialog.
  const boardTarget = document
    .elementsFromPoint(x, y)
    .find((element) => element.closest(dropSelector));
  return boardTarget?.closest(dropSelector) ?? null;
}

function dropPiece(piece, target) {
  const { kind, id: sourceId, index } = piece;
  const gear = kind === "gear" || kind === "inventory";
  const gearOwner = kind === "gear" ? sourceId : null;
  const sourceIndex = kind === "gear" ? index : sourceId;
  if (target.dataset.zone === "recycle") {
    const recycled = gear
      ? campaign.recycleItem(sourceIndex, gearOwner)
      : campaign.dismiss(sourceId);
    toast(recycled ? "回收完成" : "已达回收上限或无法回收");
    render();
    return;
  }
  let [targetKind, targetValue, targetPosition] = (
    target.dataset.action ?? ""
  ).split(":");
  if (targetKind === "equip")
    [targetKind, targetValue] = ["inventory", targetPosition];
  const slot = targetKind === "slot" ? Number(targetValue) : null;
  const owner =
    targetKind === "bench" ||
    targetKind === "gear" ||
    target.dataset.zone === "loadout"
      ? campaign.run.members.find(
          (member) =>
            member.id === Number(target.dataset.memberId ?? targetValue),
        )
      : slot === null
        ? null
        : occupantAt(slot);
  let ok = false;
  if (
    gear &&
    (owner || targetKind === "inventory" || target.dataset.zone === "inventory")
  ) {
    const targetIndex =
      targetKind === "gear"
        ? Number(targetPosition)
        : targetKind === "inventory"
          ? Number(targetValue)
          : null;
    ok = campaign.moveGear(
      gearOwner,
      sourceIndex,
      owner?.id ?? null,
      targetIndex,
    );
  } else if (
    !gear &&
    (slot !== null || targetKind === "bench" || target.dataset.zone === "bench")
  ) {
    const dragged = campaign.run.members.find(
      (member) => member.id === sourceId,
    );
    if (
      owner &&
      owner.id !== sourceId &&
      owner.kind === dragged?.kind &&
      units[owner.kind][10].length &&
      campaign.copiesFor(owner).length >= 2
    ) {
      selected = owner.id;
      mergeMaterial = sourceId;
      panel = "merge";
      ok = true;
    } else if (targetKind === "bench" && owner && owner.id !== sourceId) {
      ok = campaign.swapMembers(sourceId, owner.id);
    } else {
      ok = campaign.deploy(sourceId, slot);
      if (ok) benchSelected = sourceId;
    }
  }
  if (!ok) toast(gear ? "请拖入背包或可用装备槽" : "没有空余的人口或候补位");
  render();
}

new PieceDrag(game, {
  readSource: readDragSource,
  findTarget: findDropTarget,
  onDrop: dropPiece,
});

game.addEventListener("contextmenu", (event) => {
  if (!arranging()) return;
  const target = event.target.closest('[data-action^="slot:"]');
  if (!target) return;
  event.preventDefault();
  const member = occupantAt(Number(target.dataset.action.split(":")[1]));
  if (member && campaign.deploy(member.id, null)) render();
});

document.addEventListener("keydown", (event) => {
  if (
    event.key === "Escape" &&
    panel &&
    !document.querySelector("dialog[open]")
  ) {
    panel = null;
    inspectedActor = null;
    if (screen === "fight") replaceBattleOverlay();
    else render();
  }
});

function fillPool(current, list, limit) {
  const candidates = list.filter((id) => !current.has(id));
  while (current.size < limit && candidates.length)
    current.add(
      candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0],
    );
}

function replaceBattleOverlay() {
  game.querySelector(".game-modal")?.remove();
  game.querySelector(".tactical-scrim")?.remove();
  game.querySelector(".tactical").insertAdjacentHTML("beforeend", dialogView());
}

game.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  playSound("click");
  const [verb, id, option] = target.dataset.action.split(":");
  const member = Number(id);
  let ok = true;
  switch (verb) {
    case "settings":
      settings();
      return;
    case "login":
      if (screen === "fight") {
        cancelAnimationFrame(frame);
        battle = null;
      }
      panel = null;
      screen = "login";
      break;
    case "resume":
      goToRun();
      return;
    case "new":
      creatures = new Set(series);
      equipment = new Set(itemPool);
      endless = false;
      panel = null;
      screen = "series";
      break;
    case "pick": {
      const current = screen === "series" ? creatures : equipment;
      if (current.has(id)) current.delete(id);
      else current.add(id);
      break;
    }
    case "clear-pool":
      (screen === "series" ? creatures : equipment).clear();
      break;
    case "fill-pool":
      if (screen === "series") fillPool(creatures, series, 5);
      else fillPool(equipment, itemPool, 6);
      break;
    case "save-pool":
      try {
        localStorage.setItem(
          "soul-home-pool",
          JSON.stringify({
            creatures: [...creatures],
            equipment: [...equipment],
          }),
        );
        toast("已保存配置");
      } catch {
        toast("无法保存配置");
      }
      return;
    case "load-pool": {
      try {
        const config = JSON.parse(localStorage.getItem("soul-home-pool"));
        if (
          !Array.isArray(config?.creatures) ||
          !Array.isArray(config?.equipment)
        )
          throw new Error();
        creatures = new Set(
          config.creatures.filter((value) => series.includes(value)),
        );
        equipment = new Set(
          config.equipment.filter((value) => itemPool.includes(value)),
        );
      } catch {
        toast("暂无已保存的配置");
      }
      break;
    }
    case "exit-setup":
      screen = "login";
      break;
    case "ascent-step":
      ascent = Math.max(
        0,
        Math.min(campaign.profile.ascentUnlocked, ascent + member),
      );
      break;
    case "start-run":
      if (
        campaign.run &&
        !["cleared", "lost"].includes(campaign.run.phase) &&
        !confirm("开始新游戏并替换当前远征存档？")
      )
        return;
      campaign.start(null, {
        creatures: [...creatures],
        equipment: [...equipment],
        endless,
        ascent,
      });
      goToRun();
      return;
    case "setup-next":
      if (screen === "series") {
        fillPool(creatures, series, 3);
        screen = "equipment";
        break;
      }
      fillPool(equipment, itemPool, 3);
      ascent = 0;
      screen = "ascent";
      break;
    case "title-panel":
    case "tab":
      if (["market", "recycle"].includes(id) && !campaign.shopping) return;
      inspectedStock = false;
      inspectedActor = null;
      panel =
        id === "route" && campaign.run?.roomOffer
          ? campaign.run.roomOffer.type === "shop"
            ? "market"
            : campaign.run.roomOffer.type
          : id;
      if (screen === "fight") {
        replaceBattleOverlay();
        return;
      }
      break;
    case "close-panel":
      inspectedStock = false;
      inspectedActor = null;
      panel = null;
      if (screen === "fight") {
        replaceBattleOverlay();
        return;
      }
      break;
    case "numbers":
      numbers = !numbers;
      target.setAttribute("aria-pressed", String(numbers));
      game.classList.toggle("hide-numbers", !numbers);
      return;
    case "experience":
      ok = campaign.buyExperience();
      break;
    case "recycle-item":
      ok = campaign.recycleItem(member);
      break;
    case "surrender":
      if (!confirm("结束本次远征并结算？")) return;
      campaign.surrender();
      panel = null;
      screen = "lost";
      break;
    case "inspect-stock": {
      inspectedStock = true;
      if (id === "buy") {
        inspectedItem = campaign.run.stock[Number(option)];
        panel = "item";
      } else {
        inspectedActor = { kind: campaign.run.recruits[Number(option)] };
        panel = "team";
      }
      break;
    }
    case "gear":
      inspectedStock = false;
      inspectedItem = campaign.run.members.find((unit) => unit.id === member)
        ?.gear[Number(option)];
      panel = "item";
      if (screen === "fight") {
        replaceBattleOverlay();
        return;
      }
      break;
    case "inventory":
      inspectedStock = false;
      inspectedItem = campaign.run.inventory[member];
      panel = "item";
      if (screen === "fight") {
        replaceBattleOverlay();
        return;
      }
      break;
    case "inspect-unit": {
      const combatant = (battle?.actors ?? previewActors).find(
        (actor) => actor.id === member,
      );
      if (!combatant) return;
      inspectedActor = combatant;
      selected = member;
      panel = "team";
      if (screen === "fight") {
        replaceBattleOverlay();
        return;
      }
      break;
    }
    case "member":
      selected = member;
      break;
    case "bench":
      inspectedActor = null;
      selected = member;
      benchSelected = member;
      panel = "team";
      if (screen === "fight") {
        replaceBattleOverlay();
        return;
      }
      break;
    case "equip":
      ok = campaign.equip(member, Number(option));
      break;
    case "unequip":
      ok = campaign.unequip(member, Number(option));
      break;
    case "open-merge":
      selected = member;
      mergeMaterial = null;
      panel = "merge";
      break;
    case "evolve":
      ok = campaign.evolve(member, option, mergeMaterial);
      if (ok) {
        panel = null;
        mergeMaterial = null;
      }
      break;
    case "dismiss":
      if (confirm("解散该队员并返还装备？")) ok = campaign.dismiss(member);
      else return;
      break;
    case "buy":
      ok = campaign.buy(member, false);
      break;
    case "recruit":
      ok = campaign.buy(member, true);
      break;
    case "refresh":
      ok = campaign.refresh();
      break;
    case "gamble": {
      const draw = campaign.gamble();
      if (!draw) ok = false;
      else
        toast(
          draw.item
            ? `灯签 · ${items[draw.item][0]}`
            : draw.gold
              ? `灯签 · ${draw.gold} 金币`
              : "灯签 · 1 天赋点",
        );
      break;
    }
    case "upgrade-talent":
      ok = campaign.upgradeTalent(id);
      break;
    case "learn":
      ok = campaign.learn(id);
      break;
    case "enter-room":
      if (campaign.openRoom(id, Number(option)) || campaign.run.roomOffer)
        panel =
          campaign.run.roomOffer.type === "shop"
            ? "market"
            : campaign.run.roomOffer.type;
      break;
    case "leave-room":
      ok = campaign.finishRoom(id);
      panel = null;
      break;
    case "path":
      if (
        campaign.run.phase === "deploy" ||
        campaign.choosePath(id, Number(option))
      ) {
        screen = "deploy";
        panel = null;
      }
      break;
    case "slot": {
      const occupant = occupantAt(member);
      if (!occupant) return;
      inspectedActor = null;
      selected = occupant.id;
      benchSelected = occupant.id;
      panel = "team";
      break;
    }
    case "undeploy":
      ok = campaign.deploy(benchSelected, null);
      break;
    case "fight":
      startBattle();
      return;
    case "pause":
      paused = !paused;
      target.textContent = paused ? "继续" : "暂停";
      return;
    case "speed":
      speed = { 1: 2, 2: 4, 4: 1 }[speed];
      target.textContent = `加速 ×${speed}`;
      return;
    case "skip":
      battle.notify = () => {};
      while (!battle.done) battle.step(0.05);
      completeBattle();
      return;
    case "select-loot":
      selectedLoot = selectedLoot === id ? null : id;
      break;
    case "artifact":
    case "reward":
      selectedLoot = null;
      if (verb === "artifact") campaign.reward(null, id);
      else campaign.reward(id);
      screen = campaign.run.phase;
      panel = null;
      break;
    default:
      return;
  }
  if (!ok) toast("当前无法执行此操作");
  render();
});

render();
