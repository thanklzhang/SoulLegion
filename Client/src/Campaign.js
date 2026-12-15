import {
  battlePayout,
  equipmentPrice,
  experienceToNextLevel,
  recruitPrice,
  unitTier,
} from "./economy.js";
import { chapterCount, chapterLength, createRoute } from "./route.js";
import {
  equipmentLimit,
  talentSlotsAtLevel,
  talentUpgradeCosts,
} from "./progression.js";
import { deploymentSlots } from "./boardLayout.js";
import { bossFormations, expeditionRooms } from "./expedition.js";
import { NightMarket } from "./NightMarket.js";
import { difficulties, encounters, items, talents, units } from "./catalog.js";

const SAVE = "soul-home-night-city-v1";
const newMember = (id, kind, slot = null) => ({
  id,
  kind,
  slot,
  gear: [],
});
const keys = Object.keys(items);

export class Campaign {
  constructor(storage = globalThis.localStorage, random = Math.random) {
    this.storage = storage;
    this.random = random;
    try {
      this.profile = JSON.parse(storage.getItem(SAVE)) ?? {};
    } catch {
      this.profile = {};
    }
    this.profile.settings ??= {
      sound: true,
      motion: true,
      difficulty: "normal",
    };
    this.profile.stats ??= { wins: 0, attempts: 0, cleared: 0, discovered: [] };
    this.profile.stats.hardClears ??= 0;
    this.profile.ascentUnlocked ??= 0;
    this.profile.records ??= [];
    this.profile.souls ??= 0;
    this.profile.talentRanks ??= {};
    if (this.run) {
      this.run.relics ??= [];
      this.run.stockOffset ??= 0;
      this.run.level ??= Math.min(10, this.run.stage + 3);
      this.run.experience ??= 0;
      this.run.health ??= Math.ceil((this.run.lives * 100) / 3);
      this.run.creaturePool ??= ["duelist", "guard", "medic", "scout", "mage"];
      this.run.itemPool ??= keys;
      this.run.recycled ??= 0;
      this.run.ascent ??= 0;
      this.run.roomOffer ??= null;
      this.run.routeTaken ??= {};
      this.run.recruits ??= [];
      this.run.visited ??= [];
      this.run.talents ??= [];
      this.run.talentRanks ??= Object.fromEntries(
        this.run.talents.map((id) => [id, 1]),
      );
      if (this.run.full && !this.run.route)
        this.run.route = createRoute(this.random);
      if (this.run.full && this.run.path === "event") this.run.path = "safe";
    }
  }

  get run() {
    return this.profile.run;
  }
  get settings() {
    return this.profile.settings;
  }
  get cap() {
    return this.run.level;
  }
  get nextLevelXp() {
    return experienceToNextLevel(this.run.level);
  }
  get health() {
    return this.run.health;
  }
  get lineup() {
    return this.run.members.filter((member) => member.slot !== null);
  }
  get roomCount() {
    return this.run.full ? chapterCount * chapterLength : encounters.length;
  }
  get rooms() {
    return this.run.full ? expeditionRooms : encounters;
  }
  get encounter() {
    return this.rooms[this.run.stage % this.rooms.length];
  }
  get currentChoices() {
    if (this.run.full)
      return this.run.route[this.run.stage % this.roomCount] ?? [];
    const room = this.encounter;
    return room.boss ? ["boss"] : ["safe", "risk"];
  }

  get chapter() {
    return (Math.floor(this.run.stage / chapterLength) % chapterCount) + 1;
  }
  get floor() {
    return (this.run.stage % chapterLength) + 1;
  }

  get shopping() {
    return this.run?.phase === "home" && this.run.roomOffer?.type === "shop";
  }

  get talentCapacity() {
    return talentSlotsAtLevel(this.run.level);
  }

  get deployedSlots() {
    return deploymentSlots();
  }

  save() {
    try {
      this.storage.setItem(SAVE, JSON.stringify(this.profile));
      return true;
    } catch {
      return false;
    }
  }

  start(starterId, pools) {
    const [, , , ...defaultCrew] = NightMarket.starter(starterId);
    const crew = pools ? pools.creatures.slice(0, 3) : defaultCrew;
    const itemPool = pools?.equipment ?? keys;
    this.profile.run = {
      gold: 50,
      lives: 3,
      stage: 0,
      phase: "home",
      path: null,
      stock: [],
      difficulty: this.settings.difficulty,
      talents: [],
      talentRanks: {},
      inventory: pools ? itemPool.slice(0, 1) : ["blade", "oil"],
      creaturePool: pools?.creatures ?? [
        "duelist",
        "guard",
        "medic",
        "scout",
        "mage",
      ],
      itemPool,
      level: 3,
      experience: 0,
      health: 100,
      endless: Boolean(pools?.endless),
      full: Boolean(pools),
      route: pools ? createRoute(this.random) : null,
      routeTaken: {},
      recruits: [],
      ascent: Math.min(
        this.profile.ascentUnlocked,
        Math.max(0, pools?.ascent ?? 0),
      ),
      roomOffer: null,
      recycled: 0,
      uid: 3,
      members: crew.map((kind, index) =>
        newMember(index + 1, kind, [22, 23, 32][index]),
      ),
      relics: [],
      stockOffset: Math.floor(this.random() * keys.length),
      result: null,
      battlesWon: 0,
      visited: [],
    };
    this.profile.stats.attempts++;
    this.discover();
  }

  discover() {
    this.profile.stats.discovered = [
      ...new Set([
        ...this.profile.stats.discovered,
        ...this.run.members.map((member) => member.kind),
      ]),
    ];
    this.save();
  }

  openRoom(
    choice = this.currentChoices[0],
    option = this.currentChoices.indexOf(choice),
  ) {
    if (
      this.run.phase !== "home" ||
      this.run.path ||
      this.run.roomOffer ||
      this.currentChoices[option] !== choice
    )
      return false;
    const type = choice === "grand" ? "treasure" : choice;
    if (!["shop", "treasure", "rest", "gamble"].includes(type)) return false;
    this.run.roomOffer = {
      type,
      ids:
        type === "treasure"
          ? NightMarket.relicOffers(this.random)
              .filter((id) => !this.run.relics.includes(id))
              .slice(0, choice === "grand" ? 2 : 1)
          : [],
    };
    this.run.visited.push(choice);
    this.run.routeTaken[this.run.stage] = option;
    if (type === "shop") {
      this.run.recycled = 0;
      this.restock();
    }
    this.save();
    return true;
  }

  finishRoom(relic) {
    const offer = this.run.roomOffer;
    if (!offer) return false;
    if (offer.type === "treasure") {
      const taken =
        relic === "all" ? offer.ids : offer.ids.filter((id) => id === relic);
      this.run.relics.push(
        ...taken.filter((id) => !this.run.relics.includes(id)),
      );
      if (relic === "all") this.run.gold += 10;
    }
    if (offer.type === "rest") {
      this.run.health = Math.min(100, this.run.health + 25);
      this.run.lives = Math.ceil(this.run.health / 20);
    }
    this.advance();
    return true;
  }

  advance() {
    this.run.stage++;
    this.run.phase = "home";
    this.run.path = null;
    this.run.roomOffer = null;
    this.run.recycled = 0;
    this.run.stock = [];
    this.run.recruits = [];
    this.save();
  }

  choosePath(path, option = this.currentChoices.indexOf(path)) {
    if (
      this.run.phase !== "home" ||
      this.run.path ||
      this.run.roomOffer ||
      this.currentChoices[option] !== path
    )
      return false;
    if (!["safe", "risk", "boss"].includes(path)) return false;
    this.run.path = path;
    this.run.visited.push(path);
    this.run.routeTaken[this.run.stage] = option;
    this.run.phase = "deploy";
    this.save();
    return true;
  }

  deploy(id, slot) {
    if (!this.deployedSlots.includes(slot) && slot !== null) return false;
    const member = this.run.members.find((candidate) => candidate.id === id);
    if (!member) return false;
    const swapped =
      slot === null
        ? null
        : this.lineup.find((candidate) => candidate.slot === slot);
    if (
      slot !== null &&
      member.slot === null &&
      !swapped &&
      this.lineup.length >= this.cap
    )
      return false;
    const fullBench =
      this.run.members.filter((candidate) => candidate.slot === null).length >=
      10;
    if (slot === null && member.slot !== null && fullBench) return false;
    if (swapped) swapped.slot = member.slot;
    member.slot = slot;
    this.save();
    return true;
  }

  swapMembers(firstId, secondId) {
    const first = this.run.members.find((unit) => unit.id === firstId);
    const second = this.run.members.find((unit) => unit.id === secondId);
    if (!first || !second || first === second) return false;
    [first.slot, second.slot] = [second.slot, first.slot];
    if (first.slot === null && second.slot === null) {
      const a = this.run.members.indexOf(first);
      const b = this.run.members.indexOf(second);
      [this.run.members[a], this.run.members[b]] = [second, first];
    }
    this.save();
    return true;
  }

  equip(id, index) {
    return this.moveGear(null, index, id);
  }

  unequip(id, index) {
    return this.moveGear(id, index, null);
  }

  moveGear(ownerId, index, targetId, targetIndex = null) {
    const listFor = (id) =>
      id === null
        ? this.run.inventory
        : this.run.members.find((member) => member.id === id)?.gear;
    const source = listFor(ownerId);
    const destination = listFor(targetId);
    if (!source?.[index] || !destination) return false;
    if (targetIndex !== null && destination[targetIndex]) {
      [source[index], destination[targetIndex]] = [
        destination[targetIndex],
        source[index],
      ];
    } else {
      if (
        source === destination ||
        (targetId !== null && destination.length >= equipmentLimit)
      )
        return false;
      destination.push(...source.splice(index, 1));
    }
    this.save();
    return true;
  }

  learn(id) {
    if (
      !talents[id] ||
      this.run.talents.includes(id) ||
      this.run.talents.length >= this.talentCapacity
    )
      return false;
    this.run.talents.push(id);
    this.run.talentRanks[id] = this.talentRank(id);
    this.save();
    return true;
  }

  talentRank(id) {
    return this.profile.talentRanks[id] ?? 1;
  }

  upgradeTalent(id) {
    if (!talents[id]) return false;
    const rank = this.talentRank(id);
    const cost = talentUpgradeCosts[rank];
    if (rank >= 5 || this.profile.souls < cost) return false;
    this.profile.souls -= cost;
    this.profile.talentRanks[id] = rank + 1;
    this.save();
    return true;
  }

  copiesFor(member) {
    if (!member) return [];
    return this.run.members.filter(
      (copy) => copy.kind === member.kind && copy.id !== member.id,
    );
  }

  isMergeReady(member) {
    return Boolean(
      member &&
        units[member.kind][10].length &&
        this.copiesFor(member).length >= 2,
    );
  }

  canEvolve(member, kind) {
    return Boolean(
      this.isMergeReady(member) && units[member.kind][10].includes(kind),
    );
  }

  evolve(id, kind, preferredCopy = null) {
    const member = this.run.members.find((candidate) => candidate.id === id);
    if (!this.canEvolve(member, kind)) return false;
    const copies = this.copiesFor(member).sort(
      (a, b) =>
        Number(b.id === preferredCopy) - Number(a.id === preferredCopy) ||
        Number(a.slot !== null) - Number(b.slot !== null) ||
        a.id - b.id,
    );
    const materials = copies.slice(0, 2);
    const occupied = [member, ...materials].find((copy) => copy.slot !== null);
    if (occupied) member.slot = occupied.slot;
    this.run.inventory.push(...materials.flatMap((copy) => copy.gear));
    this.run.members = this.run.members.filter(
      (copy) => !materials.includes(copy),
    );
    member.kind = kind;
    this.discover();
    return true;
  }

  gainExperience(value) {
    if (this.run.level >= 10) return;
    this.run.experience += value;
    while (this.run.level < 10 && this.run.experience >= this.nextLevelXp) {
      this.run.experience -= this.nextLevelXp;
      this.run.level++;
    }
  }

  buyExperience() {
    if (this.run.gold < 20 || this.run.level >= 10) return false;
    this.run.gold -= 20;
    this.gainExperience(30);
    this.save();
    return true;
  }

  recycleItem(index, ownerId = null) {
    if (!this.shopping) return false;
    const gear =
      ownerId === null
        ? this.run.inventory
        : this.run.members.find((member) => member.id === ownerId)?.gear;
    const item = gear?.[index];
    if (!item || this.run.recycled >= 3) return false;
    gear.splice(index, 1);
    this.run.gold += equipmentPrice;
    this.run.recycled++;
    this.save();
    return true;
  }

  restock() {
    const itemsForRun = this.run.itemPool;
    const creaturesForRun = this.run.creaturePool;
    const offset =
      this.run.stage * 2 + this.run.stockOffset + (this.run.refreshes ?? 0);
    this.run.stock = Array.from(
      { length: 3 },
      (_, index) => itemsForRun[(offset + index) % itemsForRun.length],
    );
    const evolved = creaturesForRun.flatMap((kind) => units[kind][10]);
    const roster = (pool, count) =>
      Array.from(
        { length: count },
        (_, index) => pool[(offset + index) % pool.length],
      );
    this.run.recruits = [...roster(creaturesForRun, 3), ...roster(evolved, 3)];
  }

  shopPrice(kind, recruit) {
    return recruit ? recruitPrice(kind) : equipmentPrice;
  }

  refresh() {
    if (!this.shopping || this.run.gold < 20) return false;
    this.run.gold -= 20;
    this.run.refreshes = (this.run.refreshes ?? 0) + 1;
    this.restock();
    this.save();
    return true;
  }

  buy(index, recruit) {
    if (!this.shopping) return false;
    const list = recruit ? this.run.recruits : this.run.stock;
    const item = list[index];
    if (!item) return false;
    const price = this.shopPrice(item, recruit);
    if (
      this.run.gold < price ||
      (recruit &&
        this.run.members.filter((member) => member.slot === null).length >= 10)
    )
      return false;
    this.run.gold -= price;
    if (recruit) {
      this.run.members.push(newMember(++this.run.uid, item));
      this.discover();
    } else this.run.inventory.push(item);
    list[index] = null;
    this.save();
    return true;
  }

  gamble() {
    if (this.run.roomOffer?.type !== "gamble" || this.run.gold < 7) return null;
    this.run.gold -= 7;
    const draw = NightMarket.draw(this.random, this.run.itemPool);
    if (draw.item) this.run.inventory.push(draw.item);
    if (draw.gold) this.run.gold += draw.gold;
    if (draw.points) this.gainExperience(4);
    this.save();
    return draw;
  }

  dismiss(id) {
    if (!this.shopping) return false;
    const index = this.run.members.findIndex((member) => member.id === id);
    if (index < 0 || this.run.members.length <= 1 || this.run.recycled >= 3)
      return false;
    this.run.recycled++;
    const [member] = this.run.members.splice(index, 1);
    this.run.inventory.push(...member.gear);
    this.run.gold += 67 * 3 ** (unitTier(member.kind) - 1);
    this.save();
    return true;
  }

  surrender() {
    this.run.health = 0;
    this.closeRun(false);
    this.save();
  }

  closeRun(cleared) {
    this.run.phase = cleared ? "cleared" : "lost";
    const bosses = Math.floor(this.run.stage / chapterLength);
    const resourceScore = Math.min(
      250 * (bosses + 1),
      this.run.gold +
        this.run.members.length * 12 +
        this.run.inventory.length * 8,
    );
    const souls = Math.floor(
      (resourceScore +
        this.run.stage * 10 +
        this.run.health * 2 +
        bosses * 100) *
        (1 + this.run.ascent * 0.3),
    );
    this.profile.souls += this.run.stage > 0 ? souls : 0;
    this.run.earnedSouls = this.run.stage > 0 ? souls : 0;
    this.profile.records.unshift({
      cleared,
      stage: this.run.stage,
      health: this.run.health,
      battles: this.run.battlesWon ?? 0,
      ascent: this.run.ascent,
      endless: this.run.endless,
    });
    this.profile.records.length = Math.min(20, this.profile.records.length);
  }

  enemyTeam() {
    const option = this.run.routeTaken[this.run.stage] ?? 0;
    const isElite = this.run.path === "risk";
    const isBoss = this.run.path === "boss";
    const chapter = this.run.full
      ? Math.floor(this.run.stage / chapterLength)
      : 0;
    const floor = this.floor;
    const formation =
      isBoss && this.run.full
        ? bossFormations[this.chapter - 1]
        : isElite || (!isBoss && option === 1)
          ? this.encounter.alt
          : this.encounter.enemies;
    const reserve = ["guard", "medic", "duelist", "mage", "scout"];
    const extras =
      isBoss || (chapter === 0 && floor < 4)
        ? 0
        : Math.floor(chapter / 3) +
          Number(isElite) +
          Number(chapter > 0 && floor >= 18);
    const kinds = [...formation];
    for (let index = 0; index < extras && kinds.length < 10; index++) {
      let id = reserve[(floor + chapter + index) % reserve.length];
      if (chapter >= 1 || floor >= 18) id = units[id][10][(index + option) % 2];
      if (chapter >= 4) id = units[id][10][(floor + index) % 2];
      kinds.push(id);
    }
    const positions = [
      [11, 22, 30, 42, 3, 51, 33, 2, 40, 53],
      [21, 12, 40, 32, 3, 51, 23, 2, 30, 53],
      [31, 22, 40, 12, 3, 51, 43, 2, 30, 53],
    ];
    return kinds.map((kind, index) => ({
      id: 100 + index,
      kind,
      gear:
        chapter >= 3 && (isElite || isBoss)
          ? [["plate"], ["blade"], ["oil"], ["frost"]][index % 4]
          : [],
      slot: positions[option % positions.length][index],
      defenseMultiplier: 1 + this.run.ascent * 0.2,
    }));
  }

  enemyPower() {
    const encounterType =
      this.run.path === "risk" ? 1.3 : this.run.path === "boss" ? 1.7 : 1;
    const chapter = Math.floor(this.run.stage / chapterLength);
    const base = this.run.full
      ? 0.85 + (this.floor - 1) * 0.01 + chapter * 0.1
      : 0.9 + this.run.stage * 0.06;
    const ascent = [0.6, 0.65, 0.7, 0.8, 0.9, 1.05, 1.2][this.run.ascent] / 0.6;
    return (
      difficulties[this.run.difficulty][1] *
      base *
      ascent *
      (1 + (encounterType - 1) * (chapter >= 4 ? 0.17 : 0.55))
    );
  }

  settle(won, seconds, ledger, survivingEnemies = []) {
    if (this.run.phase !== "deploy") return;
    const payout = battlePayout[this.run.path] ?? battlePayout.safe;
    const gold = won
      ? payout.gold + (this.run.relics.includes("scales") ? 4 : 0)
      : 0;
    const experience = won ? payout.experience : 0;
    const chapterCleared =
      won && this.run.full && this.run.path === "boss" ? this.chapter : null;
    this.run.gold += gold;
    const enemyDamage = survivingEnemies.reduce(
      (damage, enemy) =>
        damage +
        [2, 5, 10, 15][enemy.kind === "bell" ? 3 : unitTier(enemy.kind) - 1],
      0,
    );
    const healthLost = won ? 0 : Math.min(this.run.health, enemyDamage || 2);
    if (won) {
      this.profile.stats.wins++;
      this.run.battlesWon = (this.run.battlesWon ?? 0) + 1;
      this.gainExperience(experience);
    } else {
      this.run.health = this.run.health - healthLost;
      this.run.lives = Math.ceil(this.run.health / 20);
    }
    const pool = this.run.itemPool;
    const offset = (this.run.stage + this.run.stockOffset) % pool.length;
    let recruits = this.run.creaturePool;
    if (this.run.path === "risk" || this.run.path === "boss")
      recruits = recruits.flatMap((kind) => units[kind][10]);
    if (this.run.path === "boss")
      recruits = recruits.flatMap((kind) => units[kind][10]);
    const recruitOffset = this.run.stage % recruits.length;
    const options = [
      pool[offset],
      `unit-${recruits[recruitOffset]}`,
      `unit-${recruits[(recruitOffset + 1) % recruits.length]}`,
    ];
    const relicOptions =
      won && !this.run.full && this.run.stage % this.roomCount === 1
        ? NightMarket.relicOffers(this.random)
        : [];
    this.run.result = {
      won,
      experience,
      chapterCleared,
      healthLost,
      seconds,
      ledger,
      gold,
      options: won ? options : [],
      relicOptions,
      itemPicked: false,
    };
    this.run.phase = "reward";
    this.save();
  }

  reward(item, artifact) {
    if (this.run.phase !== "reward") return;
    const { won, options } = this.run.result;
    if (!this.run.result.itemPicked) {
      if (item && options.includes(item)) {
        if (item.startsWith("unit-")) {
          if (
            this.run.members.filter((unit) => unit.slot === null).length >= 10
          )
            return false;
          this.run.members.push(newMember(++this.run.uid, item.slice(5)));
          this.discover();
        } else this.run.inventory.push(item);
      }
      this.run.result.itemPicked = true;
      if (this.run.result.relicOptions?.length) {
        this.save();
        return;
      }
    }
    if (artifact && this.run.result.relicOptions?.includes(artifact))
      this.run.relics.push(artifact);
    if (won && !this.run.endless && this.run.stage + 1 >= this.roomCount) {
      this.run.stage++;
      this.profile.ascentUnlocked = Math.min(
        6,
        Math.max(this.profile.ascentUnlocked, this.run.ascent + 1),
      );
      this.profile.stats.cleared++;
      if (this.run.difficulty === "hard") this.profile.stats.hardClears++;
      this.closeRun(true);
    } else if (
      this.run.health === 0 ||
      (!won &&
        this.run.full &&
        this.run.stage + 1 >= this.roomCount &&
        !this.run.endless)
    )
      this.closeRun(false);
    else if (won || this.run.full) {
      this.advance();
      return;
    } else {
      this.run.phase = "home";
      this.run.path = null;
      this.run.recycled = 0;
    }
    this.save();
  }
}
