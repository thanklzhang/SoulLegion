import { routeChoices, chapterLength } from "./route.js";

export function routeView(campaign) {
  const { run } = campaign;
  const row = run.full ? run.stage % campaign.roomCount : run.stage;
  const chapter = Math.floor(row / chapterLength);
  const chapterStart = chapter * chapterLength;
  const entries = run.full
    ? run.route.slice(chapterStart, chapterStart + chapterLength)
    : campaign.rooms.map((room) => (room.boss ? ["boss"] : ["safe", "risk"]));
  const offset = run.full && run.endless ? run.stage - row : 0;
  return `<p>第 ${chapter + 1} 章 · 第 ${row - chapterStart + 1} / ${entries.length} 层${run.full ? ` · 远征第 ${row + 1} / ${campaign.roomCount} 层` : ""}</p><div class="route-list">${entries
    .map((choices, index) => {
      const level = chapterStart + index;
      const current = level === row;
      const recorded = run.routeTaken?.[offset + level];
      return `<section class="route-row ${current ? "current" : ""}" ${current ? 'aria-current="step"' : ""}><strong>${index + 1}</strong><div>${choices
        .map((choice, option) => {
          const [name, glyph] = routeChoices[choice];
          const label =
            choices.filter((entry) => entry === choice).length > 1
              ? `${name} ${String.fromCharCode(65 + option)}`
              : name;
          const action = ["safe", "risk", "boss"].includes(choice)
            ? `path:${choice}:${option}`
            : `enter-room:${choice}:${option}`;
          return `<button type="button" data-action="${action}" ${current ? "" : "disabled"} class="${recorded === option ? "chosen" : ""}"><span aria-hidden="true">${glyph}</span> ${label}</button>`;
        })
        .join("")}</div></section>`;
    })
    .join("")}</div>`;
}
