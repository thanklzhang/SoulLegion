import { ascentInfo } from "./expedition.js";
import { artPath } from "./Battlefield.js";
import { difficulties, items, units } from "./catalog.js";

export const series = ["duelist", "guard", "medic", "scout", "mage"];
export const itemPool = Object.keys(items);

export function setupView({
  screen,
  creatures,
  equipment,
  difficulty,
  button,
}) {
  const first = screen === "series";
  const list = first ? series : itemPool;
  const chosen = first ? creatures : equipment;
  return `<main class="login classic-login"><div class="game-modal open setup-modal" role="dialog" aria-labelledby="setup-title">
    <header><h2 id="setup-title">${first ? "选择本局出现的生物系列" : "选择本局出现的道具"}</h2>${button("×", "exit-setup")}</header>
    <div class="modal-content">
      <div class="setup-grid">${list
        .map((id) => {
          const data = first ? units[id] : items[id];
          return `<button class="setup-card ${chosen.has(id) ? "chosen" : ""}" data-action="pick:${id}" aria-pressed="${chosen.has(id)}"><img src="${artPath(data[1])}" alt=""><strong>${data[0]}</strong><small>${first ? data[9] : data[3]}</small></button>`;
        })
        .join("")}</div>
      <div class="setup-actions">
        ${button("全部取消", "clear-pool")}${button("余下随机", "fill-pool")}${button("保存配置", "save-pool")}${button("读取配置", "load-pool")}
        ${
          first
            ? ""
            : `<label>难度 <select id="difficulty">${Object.entries(
                difficulties,
              )
                .map(
                  ([id, [name]]) =>
                    `<option value="${id}" ${difficulty === id ? "selected" : ""}>${name}</option>`,
                )
                .join("")}</select></label>`
        }
        ${button("继续", "setup-next", { primary: true })}
      </div>
    </div>
  </div></main>`;
}

export function ascentView({ ascent, unlocked, endless, button }) {
  return `<main class="login classic-login"><section class="game-modal open setup-modal" role="dialog" aria-labelledby="ascent-title"><header><h2 id="ascent-title">进阶</h2>${button("×", "exit-setup")}</header><div class="modal-content"><div class="ascent-choice">${button("◀", "ascent-step:-1", { disabled: ascent === 0 })}<h3>等级 ${ascent} / ${ascentInfo.length - 1}</h3>${button("▶", "ascent-step:1", { disabled: ascent >= unlocked })}</div><p>${ascentInfo[ascent]}</p><p>当前已解锁至等级 ${unlocked}</p><div class="setup-actions"><label><input id="endless" type="checkbox" ${endless ? "checked" : ""}> 无尽模式</label>${button("开始", "start-run", { primary: true })}</div></div></section></main>`;
}
