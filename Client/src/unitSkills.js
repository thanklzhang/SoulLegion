import { units } from "./catalog.js";

export function skillLineage(kind) {
  const stages = [];
  for (let stage = kind; stage; stage = units[stage][11]) {
    const [source, , , , , , , , name, description] = units[stage];
    stages.unshift({ kind: stage, source, name, description });
  }
  return stages;
}
