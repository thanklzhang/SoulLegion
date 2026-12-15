import { relics, starters } from "./catalog.js";

export class NightMarket {
  static relicOffers(random) {
    const bag = Object.keys(relics);
    const offers = [];
    while (offers.length < 2)
      offers.push(bag.splice(Math.floor(random() * bag.length), 1)[0]);
    return offers;
  }

  static starter(id) {
    return starters[id] ?? starters.watch;
  }

  static draw(random, bags) {
    const index = Math.floor(random() * 10);
    if (index < 5)
      return { kind: "equipment", item: bags[index % bags.length] };
    if (index < 8) return { kind: "gold", gold: 11 };
    return { kind: "points", points: 1 };
  }
}
