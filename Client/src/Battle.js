import { skillLineage } from "./unitSkills.js";
import { unitStats } from "./unitStats.js";
import { talentPower } from "./progression.js";
import {
  cellForSlot,
  columnFor,
  columns,
  rowFor,
  rows,
} from "./boardLayout.js";
import { units } from "./catalog.js";

const distance = (a, b) =>
  Math.abs(columnFor(a.cell) - columnFor(b.cell)) +
  Math.abs(rowFor(a.cell) - rowFor(b.cell));
const neighbors = (cell) =>
  [
    columnFor(cell) > 0 ? cell - 1 : -1,
    columnFor(cell) < columns - 1 ? cell + 1 : -1,
    cell - columns,
    cell + columns,
  ].filter((next) => next >= 0 && next < columns * rows);

export class Battle {
  constructor(
    friends,
    enemies,
    talents,
    power,
    notify = () => {},
    random = Math.random,
    relics = [],
  ) {
    this.talents = talents;
    this.relics = relics;
    this.notify = notify;
    this.random = random;
    this.time = 0;
    this.done = false;
    this.actors = [
      ...friends.map((member) => this.actor(member, true, 1)),
      ...enemies.map((member) => this.actor(member, false, power)),
    ];
  }

  actor(member, ally, scale) {
    const [name, art] = units[member.kind];
    return {
      ...member,
      name,
      art,
      ally,
      cell: cellForSlot(member.slot, ally),
      ...unitStats(member, {
        ally,
        scale,
        talents: this.talents,
        relics: this.relics,
      }),
      poison: 0,
      bleed: 0,
      statusClock: 1,
      cd: 0.36 + this.random() * 0.4,
      move: 0,
      stun: 0,
      slow: 0,
      burn: 0,
      burnTick: 0,
      hits: 0,
      dealt: 0,
      healed: 0,
      absorbed: 0,
    };
  }

  live(ally) {
    return this.actors.filter((actor) => actor.ally === ally && actor.hp > 0);
  }

  step(dt) {
    if (this.done) return;
    this.time += dt;
    for (const actor of this.actors) if (actor.hp > 0) this.act(actor, dt);
    if (
      !this.live(false).length ||
      !this.live(true).length ||
      this.time >= 75
    ) {
      this.done = true;
      this.won = !this.live(false).length && this.live(true).length > 0;
    }
  }

  act(actor, dt) {
    actor.cd -= dt;
    actor.move -= dt;
    actor.stun -= dt;
    actor.slow -= dt;
    actor.burn -= dt;
    actor.burnTick -= dt;
    actor.statusClock -= dt;
    if (actor.statusClock <= 0) {
      actor.statusClock += 1;
      if (actor.regeneration) this.heal(actor, actor, actor.regeneration);
      if (actor.poison > 0)
        this.hit(
          actor.poisonSource,
          actor,
          actor.max * 0.02,
          "poison",
          false,
          "true",
        );
      if (actor.bleed > 0)
        this.hit(actor.bleedSource, actor, 15, "bleed", false, "true");
    }
    actor.poison -= dt;
    actor.bleed -= dt;
    if (actor.burn > 0 && actor.burnTick <= 0) {
      const source = this.actors.find(
        (candidate) => candidate.id === actor.burnSource,
      );
      if (source) this.hit(source, actor, 12, "burn", false, "true");
      actor.burnTick = 0.6;
    }
    if (actor.hp <= 0 || actor.stun > 0) return;
    const enemies = this.live(!actor.ally).sort(
      (a, b) => distance(actor, a) - distance(actor, b) || a.hp - b.hp,
    );
    const target = enemies[0];
    if (!target) return;
    if (
      actor.energy >= 100 &&
      actor.cd <= 0 &&
      (actor.range > 1 ||
        distance(actor, target) <=
          actor.range + (actor.kind === "bell" ? 1 : 0))
    ) {
      actor.energy -= 100;
      actor.cd = actor.interval * 0.75;
      this.skill(actor, target);
      return;
    }
    if (distance(actor, target) <= actor.range) {
      if (actor.cd > 0) return;
      actor.cd = actor.interval * (actor.slow > 0 ? 1.45 : 1);
      actor.hits++;
      actor.energy += actor.energyPerAttack;
      const crit = this.random() < actor.criticalChance;
      const landed = this.hit(
        actor,
        target,
        actor.attack * (crit ? 1.5 : 1),
        crit ? "crit" : "hit",
      );
      if (!landed) return;
      if (actor.gearCount("venom")) {
        target.poison = 3;
        target.poisonSource = actor;
      }
      if (actor.gearCount("serrated") && actor.hits % 3 === 0) {
        target.bleed = 3;
        target.bleedSource = actor;
      }
      if (actor.gearCount("blade") && this.random() < 0.25)
        this.ignite(actor, target);
      if (actor.gearCount("frost") && actor.hits % 3 === 0) target.slow = 2;
      return;
    }
    if (actor.move > 0) return;
    const next = this.findStep(actor, enemies);
    if (next !== null) actor.cell = next;
    actor.move = actor.slow > 0 ? 0.44 : 0.25;
  }

  findStep(actor, enemies) {
    const occupied = new Set(
      this.actors.filter((other) => other.hp > 0).map((other) => other.cell),
    );
    const queue = neighbors(actor.cell)
      .filter((cell) => !occupied.has(cell))
      .map((cell) => [cell, cell]);
    const visited = new Set([actor.cell, ...queue.map(([cell]) => cell)]);
    for (let index = 0; index < queue.length; index++) {
      const [cell, first] = queue[index];
      if (enemies.some((enemy) => distance({ cell }, enemy) <= actor.range))
        return first;
      for (const next of neighbors(cell)) {
        if (visited.has(next) || occupied.has(next)) continue;
        visited.add(next);
        queue.push([next, first]);
      }
    }
    return null;
  }

  hit(source, target, amount, type, gain = true, damageType = "physical") {
    if (target.hp <= 0) return false;
    if (
      gain &&
      damageType === "physical" &&
      ["hit", "crit"].includes(type) &&
      target.dodge > 0 &&
      this.random() < target.dodge
    ) {
      this.notify({ type: "miss", source, target, value: "闪避" });
      return false;
    }
    const magical = damageType === "magical";
    const penetration = magical
      ? source.magicalPenetration
      : source.physicalPenetration;
    const effectiveDefense =
      damageType === "true"
        ? 0
        : Math.max(
            0,
            (magical ? target.magical : target.physical) - penetration,
          );
    const skillCrit =
      type === "skill" &&
      source.skillCriticalChance > 0 &&
      this.random() < source.skillCriticalChance;
    const damage = Math.max(
      1,
      Math.round(
        (amount * (skillCrit ? 1.5 : 1) * 100) / (100 + effectiveDefense),
      ),
    );
    const blocked = Math.min(target.shield, damage);
    target.shield -= blocked;
    target.absorbed += blocked;
    const lost = Math.min(target.hp, damage - blocked);
    target.hp -= lost;
    source.dealt += lost;
    if (gain)
      target.energy = Math.min(
        120,
        target.energy + 9 + (magical ? 5 * target.gearCount("mirror") : 0),
      );
    const healing = source.lifesteal;
    if (healing && lost && source.hp > 0)
      this.heal(source, source, lost * healing);
    this.notify({
      type: skillCrit ? "crit" : type,
      source,
      target,
      value: lost || `挡 ${blocked}`,
    });
    if (target.hp === 0)
      this.notify({ type: "death", source, target, value: "倒下" });
    return true;
  }

  heal(source, target, amount) {
    const rank = source.ally ? talentPower(this.talents, "mercy") : 0;
    const power = rank ? 1 + (30 + (rank - 1) * 7) / 100 : 1;
    const healed = Math.round(Math.min(target.max - target.hp, amount * power));
    if (!healed || target.hp <= 0) return;
    target.hp += healed;
    source.healed += healed;
    this.notify({ type: "heal", source, target, value: `+${healed}` });
  }

  shield(source, target, amount) {
    target.shield += amount;
    this.notify({ type: "shield", source, target, value: `盾 ${amount}` });
  }

  ignite(source, target) {
    target.burn = 2.4;
    target.burnSource = source.id;
  }

  skill(actor, target) {
    this.notify({
      type: "cast",
      source: actor,
      target: actor,
      value: units[actor.kind][8],
    });
    const friends = this.live(actor.ally).sort(
      (a, b) => a.hp / a.max - b.hp / b.max,
    );
    const enemies = this.live(!actor.ally);
    const stages = skillLineage(actor.kind);
    const root = stages[0].kind;
    const lineage = new Set(stages.map((stage) => stage.kind));
    if (root === "duelist") {
      this.hit(actor, target, actor.attack * 1.7, "skill");
      if (lineage.has("knight")) this.ignite(actor, target);
      if (lineage.has("oathkeeper"))
        enemies
          .filter((enemy) => enemy !== target && distance(target, enemy) <= 1)
          .forEach((enemy) => this.ignite(actor, enemy));
      if (lineage.has("assassin") && target.hp < target.max / 2)
        this.hit(actor, target, actor.attack * 0.9, "skill");
    } else if (root === "guard") {
      this.shield(actor, actor, 100);
      if (lineage.has("bastion"))
        friends
          .filter(
            (friend) =>
              friend !== actor &&
              distance(actor, friend) <= (lineage.has("timekeeper") ? 2 : 1),
          )
          .forEach((friend) => this.shield(actor, friend, 70));
      if (lineage.has("hammer"))
        enemies
          .filter((enemy) => distance(actor, enemy) <= 2)
          .forEach((enemy) => this.hit(actor, enemy, actor.attack, "skill"));
    } else if (root === "medic") {
      this.heal(actor, friends[0], 95);
      if (lineage.has("candle") && friends[1]) this.heal(actor, friends[1], 70);
      if (lineage.has("oracle")) this.shield(actor, friends[0], 85);
      if (lineage.has("lamplighter"))
        friends.slice(1).forEach((friend) => this.heal(actor, friend, 55));
    } else if (root === "scout") {
      this.hit(
        actor,
        target,
        actor.attack * 0.95,
        "skill",
        true,
        lineage.has("nighteye") ? "true" : "physical",
      );
      this.hit(actor, target, actor.attack * 0.95, "hit");
      if (lineage.has("ranger")) {
        const alternate = enemies.find(
          (enemy) => enemy !== target && distance(actor, enemy) <= actor.range,
        );
        if (alternate) this.hit(actor, alternate, actor.attack * 0.85, "skill");
      }
      if (lineage.has("roofblade")) target.stun = 1.1;
    } else if (root === "mage") {
      enemies
        .filter(
          (enemy) =>
            distance(target, enemy) <= (lineage.has("duelmagus") ? 2 : 1),
        )
        .forEach((enemy) => {
          enemy.slow = 2.5;
          this.hit(actor, enemy, actor.attack * 1.45, "skill", true, "magical");
          if (lineage.has("frostcaller") && enemy === target) enemy.stun = 1;
          if (lineage.has("riverghost")) {
            enemy.poison = 3;
            enemy.poisonSource = actor;
          }
        });
    } else if (root === "bell") {
      enemies
        .filter((enemy) => distance(actor, enemy) <= 2)
        .forEach((enemy) => {
          enemy.stun = 1.15;
          this.hit(actor, enemy, actor.attack * 1.5, "skill");
        });
    }
    this.applyEvolutionBonus(actor, target, friends, enemies);
    if (actor.gearCount("lantern"))
      this.heal(actor, friends[0], 35 * actor.gearCount("lantern"));
  }

  applyEvolutionBonus(actor, target, friends, enemies) {
    const healer = ["pilgrim", "incense", "astral"].includes(actor.kind);
    const ally =
      (healer ? friends[0] : friends.find((friend) => friend !== actor)) ??
      actor;
    switch (units[actor.kind][12]) {
      case "shield":
        this.shield(actor, actor, 120);
        break;
      case "bleed":
        target.bleed = 3;
        target.bleedSource = actor;
        break;
      case "heal-self":
        this.heal(actor, actor, 75);
        break;
      case "shield-ally":
        this.shield(actor, ally, 120);
        break;
      case "stun-near":
        for (const enemy of enemies)
          if (distance(actor, enemy) <= 1)
            enemy.stun = Math.max(enemy.stun, 0.8);
        break;
      case "strike":
        this.hit(actor, target, actor.attack * 1.15, "skill");
        break;
      case "cleanse":
        ally.slow = 0;
        ally.burn = 0;
        ally.poison = 0;
        ally.bleed = 0;
        break;
      case "energy":
        ally.energy = Math.min(120, ally.energy + 30);
        break;
      case "split": {
        const alternate = enemies.find(
          (enemy) => enemy !== target && enemy.hp > 0,
        );
        if (alternate) this.hit(actor, alternate, actor.attack, "skill");
        break;
      }
      case "stun":
        target.stun = Math.max(target.stun, 0.8);
        break;
    }
  }

  ledger() {
    return this.actors
      .filter((actor) => actor.ally)
      .map(({ name, dealt, healed, absorbed }) => ({
        name,
        dealt,
        healed,
        absorbed,
      }));
  }
}
