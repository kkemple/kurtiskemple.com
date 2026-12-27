/**
 * Photographs in windows of their own, inside Photography. Any number can be
 * open, each whole and in its own proportions; they move by the bar, the
 * picture or the arrow keys, and resize from the corner.
 */
export interface PhotoWindows {
  open(link: HTMLAnchorElement, title: string, src: string): void;
  closeFront(): boolean;
  closeAll(): void;
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));
const month = (taken: string) => new Date(`${taken}-15T12:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric" });
const arrows: Record<string, [number, number]> = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] };

export function createWindows(root: HTMLElement): PhotoWindows {
  const desk = root.querySelector<HTMLElement>(".photoDesk")!;
  const template = root.querySelector("template")!;
  const mapPath = root.querySelector<HTMLAnchorElement>('.photoViews [data-action="photoMap"]')!.pathname;
  /** Open windows by the photograph they show, back to front. */
  const windows = new Map<HTMLAnchorElement, HTMLElement>();
  /** The part of the app that shows, whatever it is scrolled to. */
  const bounds = () => root.parentElement!;

  function place(el: HTMLElement, x: number, y: number) {
    const { clientWidth, clientHeight } = bounds();
    // Enough of a window always stays in reach to drag it back.
    el.style.left = clamp(x, 80 - el.offsetWidth, clientWidth - 80) + "px";
    el.style.top = clamp(y, 0, clientHeight - 40) + "px";
  }

  function raise(link: HTMLAnchorElement) {
    const el = windows.get(link)!;
    windows.delete(link);
    windows.set(link, el);
    let z = 0;
    for (const other of windows.values()) {
      other.style.zIndex = String(++z);
      other.classList.toggle("front", other === el);
    }
  }

  function close(link: HTMLAnchorElement) {
    const el = windows.get(link);
    if (!el) return;
    const focused = el.contains(document.activeElement);
    windows.delete(link);
    el.remove();
    link.classList.remove("out");
    const next = [...windows.keys()].at(-1);
    if (next) raise(next);
    if (focused) (next ? windows.get(next)! : link).focus({ preventScroll: true });
  }

  function drag(el: HTMLElement, handle: HTMLElement) {
    handle.addEventListener("pointerdown", (down) => {
      if (down.button || !down.isPrimary || (down.target as Element).closest("button")) return;
      const dx = down.clientX - el.offsetLeft;
      const dy = down.clientY - el.offsetTop;
      const release = new AbortController();
      const { signal } = release;
      let moved = false;
      handle.addEventListener(
        "pointermove",
        (e) => {
          if (e.pointerId !== down.pointerId) return;
          if (!moved && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 4) return;
          if (!moved) {
            moved = true;
            handle.setPointerCapture(e.pointerId);
          }
          place(el, e.clientX - dx, e.clientY - dy);
        },
        { signal },
      );
      const end = (e: PointerEvent) => {
        if (e.pointerId !== down.pointerId) return;
        release.abort();
        if (moved) ignoreClick(handle);
      };
      addEventListener("pointerup", end, { signal });
      addEventListener("pointercancel", end, { signal });
    });
  }

  function open(link: HTMLAnchorElement, title: string, src: string) {
    const already = windows.get(link);
    if (already) {
      raise(link);
      already.focus({ preventScroll: true });
      return;
    }
    const el = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
    const thumb = link.querySelector("img")!;
    const ratio = thumb.width && Number(thumb.getAttribute("width")) / Number(thumb.getAttribute("height"));
    const { place: where = "", pin = "", taken } = link.dataset;

    el.setAttribute("aria-label", title);
    const closeKey = el.querySelector("button")!;
    closeKey.setAttribute("aria-label", `Close ${title}`);
    closeKey.addEventListener("click", () => close(link));
    const [name, city] = el.querySelectorAll("a");
    name.textContent = title;
    name.href = link.href;
    name.dataset.action = link.dataset.action;
    name.title = "Open full size";
    city.textContent = where;
    city.href = mapPath;
    city.dataset.action = `place:${pin}`;
    city.setAttribute("aria-label", `${where}: show on the map`);
    const time = el.querySelector("time")!;
    if (taken) {
      time.dateTime = taken;
      time.textContent = month(taken);
    }
    const picture = el.querySelector("img")!;
    picture.alt = thumb.alt;
    picture.style.aspectRatio = String(ratio);
    // The small copy is already here; it stands in until the large one is.
    picture.style.backgroundImage = `url("${thumb.currentSrc}")`;
    picture.src = src;

    const { clientWidth, clientHeight } = bounds();
    el.style.width = Math.min(clientWidth * 0.6, (clientHeight * 0.75 - 90) * ratio, 1000) + "px";
    desk.append(el);
    windows.set(link, el);
    link.classList.add("out");

    const from = link.querySelector(".negative")!.getBoundingClientRect();
    const view = bounds().getBoundingClientRect();
    // Clear of the toolbar, so the views stay in reach.
    const below = root.querySelector<HTMLElement>(".photoTools")!.offsetHeight + 8;
    const step = ((windows.size - 1) % 4) * 14;
    const x = from.x + from.width / 2 - view.x - el.offsetWidth / 2 + step;
    const y = from.y + from.height / 2 - view.y - el.offsetHeight / 2 + step;
    place(el, clamp(x, 8, Math.max(8, clientWidth - el.offsetWidth - 14)), clamp(y, below, Math.max(below, clientHeight - el.offsetHeight - 14)));
    raise(link);

    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const to = el.getBoundingClientRect();
      el.animate(
        {
          transformOrigin: ["0 0", "0 0"],
          transform: [`translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width}, ${from.height / to.height})`, "none"],
          opacity: [0.4, 1],
        },
        { duration: 220, easing: "cubic-bezier(.3, 0, .1, 1)" },
      );
    }
    el.addEventListener("pointerdown", () => raise(link), true);
    el.addEventListener("focusin", () => {
      if (!el.classList.contains("front")) raise(link);
    });
    el.addEventListener("keydown", (e) => {
      const by = arrows[e.key];
      if (!by || e.target !== el) return;
      e.preventDefault();
      e.stopPropagation();
      place(el, el.offsetLeft + by[0], el.offsetTop + by[1]);
    });
    drag(el, el.querySelector(".photoWindowBar")!);
    drag(el, picture);
    el.focus({ preventScroll: true });
  }

  // Keep every window in reach when the app changes size.
  new ResizeObserver(() => {
    if (root.isConnected) for (const el of windows.values()) place(el, el.offsetLeft, el.offsetTop);
  }).observe(desk);

  return {
    open,
    closeFront() {
      const front = [...windows.keys()].at(-1);
      if (front) close(front);
      return !!front;
    },
    closeAll() {
      for (const link of [...windows.keys()]) close(link);
    },
  };
}

/** The click that ends a drag isn't a click on what was dragged. */
export function ignoreClick(target: HTMLElement) {
  const ignore = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  target.addEventListener("click", ignore, { once: true, capture: true });
  setTimeout(() => target.removeEventListener("click", ignore, { capture: true }), 60);
}
