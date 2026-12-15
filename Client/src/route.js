import { expeditionRooms } from "./expedition.js";

export const chapterCount = 6;
export const chapterLength = expeditionRooms.length;
export const routeChoices = {
  safe: ["战斗", "⚔"],
  risk: ["精英战斗", "♜"],
  boss: ["首领战", "♛"],
  treasure: ["小宝藏", "✦"],
  grand: ["大宝藏", "✦"],
  shop: ["商店", "◆"],
  rest: ["休息", "◈"],
  gamble: ["赌一把", "◇"],
};

export function createRoute(random) {
  const sections = [];
  for (let chapter = 0; chapter < chapterCount; chapter++) {
    for (const room of expeditionRooms) {
      if (room.type !== "battle") {
        sections.push([room.type === "treasure" ? "grand" : room.type]);
        continue;
      }
      const count = 1 + Math.floor(random() * 3);
      const choices = ["safe"];
      if (count > 1) choices.push(random() < 0.2 ? "risk" : "safe");
      if (count > 2)
        choices.push(
          random() < 0.3
            ? sections.length >= 5 && random() < 0.5
              ? "gamble"
              : "treasure"
            : "safe",
        );
      sections.push(choices);
    }
  }
  return sections;
}
