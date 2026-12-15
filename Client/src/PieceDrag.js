const sourceSelector = '[draggable="true"][data-action]';
const dragThreshold = 6;

export class PieceDrag {
  #gesture = null;
  #suppressClick = false;
  #root;

  constructor(root, { readSource, findTarget, onDrop }) {
    this.#root = root;
    root.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      this.#suppressClick = false;
      const source = event.target.closest(sourceSelector);
      if (!source) return;
      const piece = readSource(source);
      if (!piece) return;
      this.#gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        source,
        piece,
        active: false,
      };
    });

    root.addEventListener("dragstart", (event) => {
      if (event.target.closest(sourceSelector)) event.preventDefault();
    });

    window.addEventListener(
      "pointermove",
      (event) => {
        const gesture = this.#gesture;
        if (!gesture || event.pointerId !== gesture.id) return;
        if ((event.buttons & 1) === 0 || !root.contains(gesture.source)) {
          this.#finish();
          return;
        }
        if (!gesture.active) {
          const distance = Math.hypot(
            event.clientX - gesture.x,
            event.clientY - gesture.y,
          );
          if (distance < dragThreshold) return;
          gesture.active = true;
          gesture.source.setPointerCapture(gesture.id);
          gesture.source.classList.add("drag-source");
          root.classList.add("piece-dragging");
          if (gesture.piece.preview) {
            const image = document.createElement("img");
            image.className = "drag-preview";
            image.classList.toggle(
              "drag-preview-unit",
              ["slot", "bench"].includes(gesture.piece.kind),
            );
            image.src = gesture.piece.preview;
            image.alt = "";
            image.draggable = false;
            image.setAttribute("aria-hidden", "true");
            document.body.append(image);
            gesture.preview = image;
          }
        }
        event.preventDefault();
        if (gesture.preview) {
          gesture.preview.style.left = `${event.clientX}px`;
          gesture.preview.style.top = `${event.clientY}px`;
        }
        const target = findTarget(
          event.clientX,
          event.clientY,
          gesture.piece,
          gesture.source,
        );
        if (target !== gesture.target) {
          gesture.target?.classList.remove("drag-target");
          target?.classList.add("drag-target");
          gesture.target = target;
        }
      },
      { passive: false },
    );

    window.addEventListener("pointerup", (event) => {
      const gesture = this.#gesture;
      if (!gesture || event.pointerId !== gesture.id) return;
      const { active, piece, source } = gesture;
      const target =
        active && root.contains(source)
          ? findTarget(event.clientX, event.clientY, piece, source)
          : null;
      this.#finish();
      if (!active) {
        if (event.pointerType !== "mouse" && root.contains(source)) {
          this.#suppressClick = true;
          source.click();
        }
        return;
      }
      this.#suppressClick = true;
      if (target) onDrop(piece, target);
    });

    root.addEventListener(
      "click",
      (event) => {
        if (!this.#suppressClick || !event.detail) return;
        this.#suppressClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      true,
    );

    const cancel = () => this.#finish();
    root.addEventListener("lostpointercapture", (event) => {
      if (
        this.#gesture?.id === event.pointerId &&
        this.#gesture.source === event.target
      )
        cancel();
    });
    window.addEventListener("pointercancel", (event) => {
      if (this.#gesture?.id === event.pointerId) cancel();
    });
    window.addEventListener("blur", cancel);
  }

  #finish() {
    const gesture = this.#gesture;
    if (!gesture) return;
    this.#gesture = null;
    this.#root.classList.remove("piece-dragging");
    gesture.preview?.remove();
    gesture.source.classList.remove("drag-source");
    gesture.target?.classList.remove("drag-target");
    if (gesture.source.hasPointerCapture(gesture.id)) {
      gesture.source.releasePointerCapture(gesture.id);
    }
  }
}
