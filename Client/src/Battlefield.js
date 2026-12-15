import { columnFor, columns, rowFor, rows } from "./boardLayout.js";
import { items } from "./catalog.js";
import {
  BufferGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from "three";

export const positionFor = (column, row) => {
  const progress = row / rows;
  return [
    (0.5 + (column / columns - 0.5) * (0.65 + 0.23 * progress)) * 100,
    (0.31 + 0.58 * progress) * 100,
  ];
};
export const centerFor = (cell) =>
  positionFor(columnFor(cell) + 0.5, rowFor(cell) + 0.73);
export const artPath = (name) => `${import.meta.env.BASE_URL}art/${name}.webp`;

export class Battlefield {
  constructor(element) {
    this.element = element;
    this.layer = element.querySelector(".board-actors");
    this.effects = element.querySelector(".board-effects");
    this.sprites = new Map();
    const canvas = element.querySelector("canvas");
    try {
      this.renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
      });
      const vertices = [];
      const segment = (c1, r1, c2, r2) => {
        const [x1, y1] = positionFor(c1, r1);
        const [x2, y2] = positionFor(c2, r2);
        vertices.push(x1, 100 - y1, 0, x2, 100 - y2, 0);
      };
      for (let col = 0; col <= columns; col++) segment(col, 0, col, rows);
      for (let row = 0; row <= rows; row++) segment(0, row, columns, row);
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        "position",
        new Float32BufferAttribute(vertices, 3),
      );
      const lines = new LineSegments(
        geometry,
        new LineBasicMaterial({
          color: 0xd9aac3,
          opacity: 0.46,
          transparent: true,
        }),
      );
      const scene = new Scene();
      const camera = new OrthographicCamera(0, 100, 100, 0, 0.1, 10);
      camera.position.z = 1;
      scene.add(lines);
      this.resize = new ResizeObserver(() => {
        this.renderer.setSize(element.clientWidth, element.clientHeight, false);
        this.renderer.render(scene, camera);
      });
      this.resize.observe(element);
      this.cleanup = () => {
        geometry.dispose();
        lines.material.dispose();
      };
    } catch {
      const fallback = element.querySelector(".board-grid");
      const paths = [];
      for (let col = 0; col <= columns; col++)
        paths.push([positionFor(col, 0), positionFor(col, rows)]);
      for (let row = 0; row <= rows; row++)
        paths.push([positionFor(0, row), positionFor(columns, row)]);
      fallback.innerHTML = `<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">${paths.map(([a, b]) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`).join("")}</svg>`;
    }
  }

  render(actors, mergeReady = []) {
    for (const actor of actors) {
      let node = this.sprites.get(actor.id);
      if (!node) {
        node = document.createElement("div");
        const fighting = this.element.closest(".is-fighting");
        if (fighting || !actor.ally)
          node.dataset.action = `inspect-unit:${actor.id}`;
        else if (this.element.closest(".tactical:not(.is-reward)")) {
          node.dataset.action = `slot:${actor.slot}`;
          node.draggable = true;
        }
        node.className = `actor ${actor.ally ? "friendly" : "enemy"}`;
        node.innerHTML = `<div class="bars"><div class="actor-pips">${actor.gear.map((id, index) => (actor.ally ? `<button class="gear-pip" data-action="gear:${actor.id}:${index}" ${!fighting ? 'draggable="true"' : ""} title="${items[id][0]}"><img src="${artPath(items[id][1])}" alt="${items[id][0]}" draggable="false"></button>` : `<img src="${artPath(items[id][1])}" alt="">`)).join("")}</div><i></i><b></b></div><div class="actor-shadow"></div><img class="actor-art" alt="" draggable="false">`;
        node.querySelector(".actor-art").src = artPath(actor.art);
        node.title = actor.name;
        this.sprites.set(actor.id, node);
        this.layer.append(node);
      }
      const [x, y] = centerFor(actor.cell);
      node.style.left = `${x}%`;
      node.style.top = `${y}%`;
      node.style.zIndex = 2 + rowFor(actor.cell);
      node.style.setProperty("--hp", `${(100 * actor.hp) / actor.max}%`);
      node.style.setProperty("--ep", `${Math.min(100, actor.energy)}%`);
      node.classList.toggle("merge-ready", mergeReady.includes(actor.id));
      node.classList.toggle("dead", actor.hp <= 0);
      node.classList.toggle("shielded", actor.shield > 0);
      node.classList.toggle("slowed", actor.slow > 0);
      node.classList.toggle("stunned", actor.stun > 0);
    }
  }

  animate({ type, source, target, value }) {
    const [x, y] = centerFor(target.cell);
    const effect = document.createElement("div");
    effect.className = `effect ${type}`;
    effect.style.left = `${x}%`;
    effect.style.top = `${y - 7}%`;
    effect.innerHTML = "<i></i><strong></strong>";
    effect.querySelector("strong").textContent = value;
    this.effects.append(effect);
    setTimeout(() => effect.remove(), 950);
    if (type === "hit" || type === "crit" || type === "skill") {
      if (
        source.range > 1 &&
        source !== target &&
        !this.element.closest(".reduced")
      )
        this.projectile(source, target, type);
      const sprite = this.sprites.get(source.id)?.querySelector(".actor-art");
      const delta = source.ally ? 12 : -12;
      if (!this.element.closest(".reduced"))
        sprite?.animate(
          [
            { translate: "0" },
            { translate: `${delta}px -8px` },
            { translate: "0" },
          ],
          { duration: 215 },
        );
    }
  }

  projectile(source, target, type) {
    const [fromX, fromY] = centerFor(source.cell);
    const [toX, toY] = centerFor(target.cell);
    const bolt = document.createElement("i");
    bolt.className = `projectile ${type === "skill" ? "magic" : ""}`;
    this.effects.append(bolt);
    const motion = bolt.animate(
      [
        { left: `${fromX}%`, top: `${fromY - 9}%` },
        { left: `${toX}%`, top: `${toY - 8}%` },
      ],
      { duration: 170, easing: "ease-in" },
    );
    motion.onfinish = () => bolt.remove();
  }

  destroy() {
    this.resize?.disconnect();
    this.cleanup?.();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
  }
}
