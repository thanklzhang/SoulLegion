import test from "node:test";
import assert from "node:assert/strict";
import { Battle } from "../src/Battle.js";
import { Campaign } from "../src/Campaign.js";
import { units } from "../src/catalog.js";

function store() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
  };
}

test("load preserves deployment, swaps preserve occupied tiles and rewards settle once", () => {
  const storage = store();
  const campaign = new Campaign(storage, () => 0.6);
  campaign.start();
  assert.equal(campaign.choosePath("safe"), true);
  assert.equal(campaign.choosePath("safe"), false);
  assert.equal(campaign.deploy(1, 23), true);
  assert.equal(campaign.deploy(2, 25), false);
  const loaded = new Campaign(storage, () => 0.6);
  assert.deepEqual(
    loaded.lineup.map((unit) => unit.slot),
    [23, 22, 32],
  );
  loaded.settle(true, 5, []);
  const gold = loaded.run.gold;
  loaded.settle(true, 5, []);
  assert.equal(loaded.run.gold, gold);
  loaded.reward(loaded.run.result.options[0]);
  assert.equal(loaded.run.stage, 1);
});

test("evolution consumes two same-form copies and returns their gear", () => {
  const campaign = new Campaign(store(), () => 0.5);
  campaign.start();
  const member = campaign.run.members[0];
  campaign.equip(member.id, 0);
  assert.equal(campaign.evolve(member.id, "knight"), false);
  campaign.run.members.push(
    { id: 4, kind: "duelist", slot: null, gear: ["buckler"] },
    { id: 5, kind: "duelist", slot: null, gear: [] },
  );
  assert.equal(campaign.evolve(member.id, "knight"), true);
  assert.deepEqual(member.gear, ["blade"]);
  assert.ok(campaign.run.inventory.includes("buckler"));
  assert.deepEqual(
    campaign.run.members.map((unit) => unit.id),
    [1, 2, 3],
  );
});

test("all ally slots and stage formations stay inside the board and cannot overlap", () => {
  const campaign = new Campaign(store(), () => 0.5);
  campaign.start();
  for (const stage of [0, 1, 2, 3, 4]) {
    campaign.run.stage = stage;
    for (const path of ["safe", "risk", "event"]) {
      campaign.run.path = path;
      const actors = new Battle(
        campaign.deployedSlots.map((slot, index) => ({
          id: index,
          slot,
          kind: "guard",
          gear: [],
        })),
        campaign.enemyTeam(),
        [],
        1,
      ).actors;
      assert.equal(
        new Set(actors.map((unit) => unit.cell)).size,
        actors.length,
      );
      assert.ok(actors.every((unit) => unit.cell >= 0 && unit.cell < 60));
    }
  }
});

test("evolved shield ability retains the self shield and adds its inherited effects", () => {
  const actors = [
    { id: 1, kind: "timekeeper", gear: [], slot: 23 },
    { id: 2, kind: "duelist", gear: [], slot: 21 },
  ];
  const foes = [{ id: 10, kind: "scout", gear: [], slot: 2 }];
  const sim = new Battle(actors, foes, [], 1);
  sim.skill(sim.actors[0], sim.actors[2]);
  assert.equal(sim.actors[0].shield, 100);
  assert.equal(sim.actors[1].shield, 70);
});

test("all character branches point to a valid unit that inherits them", () => {
  for (const [id, unit] of Object.entries(units)) {
    for (const branch of unit[10]) assert.equal(units[branch][11], id);
  }
});

test("the setup pools constrain the starting crew, shop, and reward choices", () => {
  const campaign = new Campaign(store(), () => 0.5);
  const creatures = ["scout", "guard", "mage"];
  const equipment = ["blade", "oil", "gem"];
  campaign.start(null, { creatures, equipment });
  assert.deepEqual(
    campaign.lineup.map((member) => member.kind),
    creatures,
  );
  assert.equal(campaign.buy(0, true), false);
  campaign.run.stage = 12;
  assert.ok(campaign.openRoom("shop"));
  const allowed = creatures.flatMap((id) => [id, ...units[id][10]]);
  assert.ok(campaign.run.recruits.every((id) => allowed.includes(id)));
  campaign.run.gold = 200;
  assert.ok(campaign.run.stock.every((id) => equipment.includes(id)));
  assert.equal(campaign.buy(0, true), true);
  assert.equal(campaign.run.members.at(-1).slot, null);
  campaign.finishRoom();
  campaign.choosePath("safe");
  campaign.settle(true, 3, []);
  assert.ok(
    campaign.run.result.options.every((id) =>
      id.startsWith("unit-")
        ? creatures.includes(id.slice(5))
        : equipment.includes(id),
    ),
  );
});

test("buying experience unlocks population, and a defeat consumes health without advancing", () => {
  const campaign = new Campaign(store(), () => 0.5);
  campaign.start();
  assert.equal(campaign.cap, 3);
  campaign.run.gold = 100;
  for (let i = 0; i < 5; i++) assert.ok(campaign.buyExperience());
  assert.equal(campaign.cap, 4);
  campaign.choosePath("safe");
  campaign.settle(false, 7, [], [{ kind: "scout" }, { kind: "knight" }]);
  assert.equal(campaign.health, 93);
  campaign.reward();
  assert.equal(campaign.run.stage, 0);
  assert.equal(campaign.run.phase, "home");
});

test("special rooms survive a reload, advance once, and the final boss unlocks the next ascent", () => {
  const storage = store();
  const campaign = new Campaign(storage, () => 0.5);
  campaign.start(null, {
    creatures: ["duelist", "guard", "medic"],
    equipment: ["blade", "oil", "plate"],
  });
  assert.equal(campaign.roomCount, 162);
  campaign.run.stage = 5;
  assert.equal(campaign.encounter.type, "treasure");
  assert.equal(campaign.choosePath("safe"), false);
  assert.equal(campaign.openRoom(), true);
  const loaded = new Campaign(storage, () => 0.5);
  const relic = loaded.run.roomOffer.ids[0];
  assert.ok(loaded.finishRoom(relic));
  assert.equal(loaded.finishRoom(relic), false);
  assert.deepEqual(loaded.run.relics, [relic]);
  assert.equal(loaded.run.stage, 6);
  loaded.run.stage = 161;
  assert.equal(loaded.encounter.boss, true);
  loaded.choosePath("boss");
  loaded.settle(true, 10, []);
  loaded.reward(null);
  assert.equal(loaded.run.phase, "cleared");
  assert.equal(loaded.profile.ascentUnlocked, 1);
});

test("three equipment slots support direct transfer, swap and restricted resale", () => {
  const campaign = new Campaign(store(), () => 0.5);
  campaign.start(null, {
    creatures: ["duelist", "guard", "medic"],
    equipment: ["blade", "oil", "plate"],
  });
  campaign.run.inventory.push("oil", "plate", "foil");
  assert.ok(campaign.equip(1, 0));
  assert.ok(campaign.equip(1, 0));
  assert.ok(campaign.equip(1, 0));
  assert.equal(campaign.equip(1, 0), false);
  assert.ok(campaign.moveGear(null, 0, 1, 1));
  assert.deepEqual(campaign.run.members[0].gear, ["blade", "foil", "plate"]);
  assert.ok(campaign.moveGear(1, 1, 2));
  assert.ok(campaign.moveGear(2, 0, null));
  assert.equal(campaign.recycleItem(0), false);
  campaign.run.stage = 12;
  assert.ok(campaign.openRoom("shop"));
  assert.ok(campaign.recycleItem(0));
  assert.ok(campaign.finishRoom());
  assert.equal(campaign.recycleItem(0), false);
});

test("account talent ranks cost souls and a run has eight level-gated choices", () => {
  const storage = store();
  const campaign = new Campaign(storage, () => 0.5);
  campaign.start();
  assert.equal(campaign.upgradeTalent("ward"), false);
  campaign.profile.souls = 600;
  assert.ok(campaign.upgradeTalent("ward"));
  assert.equal(campaign.profile.souls, 400);
  assert.ok(campaign.learn("ward"));
  assert.ok(campaign.learn("might"));
  assert.ok(campaign.learn("steel"));
  assert.equal(campaign.learn("veil"), false);
  campaign.run.level = 10;
  for (const id of ["veil", "focus", "vigor", "mercy", "hunger"])
    assert.ok(campaign.learn(id));
  assert.equal(campaign.learn("spark"), false);
  const loaded = new Campaign(storage);
  assert.equal(loaded.talentRank("ward"), 2);
  const battle = new Battle(loaded.lineup, [], loaded.run.talentRanks, 1);
  assert.equal(battle.actors[0].shield, 45);
});

test("each playable family has exactly two second-tier and four third-tier forms", () => {
  for (const kind of ["duelist", "guard", "medic", "scout", "mage"]) {
    const secondTier = units[kind][10];
    assert.equal(secondTier.length, 2);
    for (const parent of secondTier) assert.equal(units[parent][10].length, 2);
    const thirdTier = secondTier.flatMap((parent) => units[parent][10]);
    assert.equal(new Set(thirdTier).size, 4);
    for (const child of thirdTier) assert.deepEqual(units[child][10], []);
  }
});

test("a chapter boss advances the expedition without resetting its roster or inventory", () => {
  const campaign = new Campaign(store(), () => 0.5);
  campaign.start(null, {
    creatures: ["duelist", "guard", "medic"],
    equipment: ["blade", "oil", "plate"],
  });
  campaign.run.stage = 26;
  assert.ok(campaign.choosePath("boss"));
  const lineup = structuredClone(campaign.lineup);
  const inventory = [...campaign.run.inventory];
  campaign.settle(true, 18, []);
  assert.equal(campaign.run.result.chapterCleared, 1);
  assert.equal(campaign.run.result.gold, 80);
  assert.equal(campaign.run.result.experience, 120);
  campaign.reward();
  assert.equal(campaign.run.stage, 27);
  assert.equal(campaign.chapter, 2);
  assert.equal(campaign.floor, 1);
  assert.deepEqual(campaign.lineup, lineup);
  assert.deepEqual(campaign.run.inventory, inventory);
});
