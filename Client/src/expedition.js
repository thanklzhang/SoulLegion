import { encounters as opening } from "./catalog.js";

// Order verified from the installed original's level table: encounter families,
// not original names or content. Each ordinary entry may also roll a sideline.
export const roomPattern = [
  "battle",
  "battle",
  "battle",
  "battle",
  "battle",
  "treasure",
  "battle",
  "battle",
  "battle",
  "battle",
  "battle",
  "rest",
  "shop",
  "battle",
  "battle",
  "battle",
  "battle",
  "battle",
  "treasure",
  "battle",
  "battle",
  "battle",
  "battle",
  "battle",
  "rest",
  "shop",
  "boss",
];

const names = [
  "失灯巷口",
  "旧盐运河",
  "沉钟堤坝",
  "钟楼渡口",
  "暗门前哨",
  "潮柜秘藏",
  "残灯集市",
  "酒馆后巷",
  "石像广场",
  "沉钟庭",
  "运盐关口",
  "归烛驿站",
  "渡税夜市",
  "无声码头",
  "雨门",
  "铸铃作坊",
  "雾港外墙",
  "千窗桥",
  "旧盟匣库",
  "北岸雾堤",
  "咒钟坡",
  "鸦羽庭院",
  "暮铃正门",
  "钟塔长街",
  "守钟营地",
  "雾峰商栈",
  "失声钟楼",
];

export const bossFormations = [
  ["bell", "guard", "medic", "scout"],
  ["bell", "hammer", "ranger", "mage", "medic"],
  ["bell", "bastion", "roofblade", "duelmagus", "oracle"],
  ["bell", "timekeeper", "ranger", "duelmagus", "candle", "assassin"],
  ["bell", "bulwark", "nighteye", "frostcaller", "astral", "assassin"],
  ["bell", "timekeeper", "nighteye", "riverghost", "lamplighter", "assassin"],
];

const formations = [
  ["guard", "scout"],
  ["duelist", "medic", "scout"],
  ["guard", "duelist", "mage"],
  ["knight", "guard", "scout"],
  ["hammer", "scout", "mage", "medic"],
  ["bastion", "ranger", "frostcaller", "duelist"],
  ["assassin", "medic", "scout", "guard"],
  ["hammer", "ranger", "duelmagus", "guard"],
  ["timekeeper", "ranger", "mage", "oracle", "duelist"],
  ["bastion", "roofblade", "frostcaller", "medic", "scout"],
  ["bell", "knight", "nighteye", "duelmagus", "medic"],
  ["bell", "timekeeper", "nighteye", "riverghost", "lamplighter", "assassin"],
];

const enemySet = (index) =>
  formations[
    Math.min(
      formations.length - 1,
      Math.floor((index * formations.length) / roomPattern.length),
    )
  ];

export const expeditionRooms = roomPattern.map((type, index) => ({
  type,
  name: names[index],
  art:
    index < 5
      ? "arena"
      : index < 13
        ? "arena-market"
        : index < 26
          ? "arena-bridge"
          : "arena",
  enemies:
    index < 4
      ? opening[index].enemies
      : type === "boss"
        ? formations.at(-1)
        : enemySet(index),
  alt: index < 4 ? opening[index].alt : enemySet(index + 2),
  boss: type === "boss",
}));

export const ascentInfo = Array.from({ length: 7 }, (_, level) =>
  level === 0
    ? "标准规则。通关可解锁下一阶。"
    : `敌方攻击、双防与最大生命额外提高 ${level * 20}%。`,
);
