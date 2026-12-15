export const columns = 10;
export const rows = 6;
export const homeColumns = columns / 2;

export const rowFor = (cell) => Math.floor(cell / columns);
export const columnFor = (cell) => cell % columns;

export function cellForSlot(slot, friendly = true) {
  return (
    rowFor(slot) * columns + columnFor(slot) + (friendly ? 0 : homeColumns)
  );
}

export function deploymentSlots() {
  return Array.from({ length: homeColumns * rows }, (_, index) => {
    const row = Math.floor(index / homeColumns);
    return row * columns + (index % homeColumns);
  });
}
