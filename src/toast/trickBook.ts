export interface TrickBookOptions {
  beforeOpen: () => void;
  reduced: () => boolean;
}

let trigger: HTMLElement | null = null;
let wired = false;

function byId(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Missing #${id}`);
  }
  return element;
}

function focusable(panel: HTMLElement): HTMLElement[] {
  const nodes = panel.querySelectorAll<HTMLElement>(
    "button, a[href], .tb-entry",
  );
  return [...nodes].filter((element) => !element.hidden);
}

function trap(event: KeyboardEvent): void {
  if (event.key !== "Tab") return;
  const panel = byId("defs-panel");
  const items = focusable(panel);
  const first = items[0];
  const last = items[items.length - 1];
  if (!first || !last) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function trickBookOpen(): boolean {
  return !byId("defs-modal").hidden;
}

export function closeTrickBook(): void {
  const modal = byId("defs-modal");
  if (modal.hidden) return;
  modal.hidden = true;
  byId("arcade-shell").inert = false;
  document.documentElement.classList.remove("scroll-lock");
  for (const entry of document.querySelectorAll<HTMLElement>(".tb-entry")) {
    delete entry.dataset.active;
  }
  const restore = trigger;
  trigger = null;
  if (restore && restore.isConnected && restore.getClientRects().length > 0) {
    restore.focus();
    return;
  }
  if (restore?.classList.contains("term-pill")) byId("btn-play").focus();
  else byId("btn-defs").focus();
}

export function openTrickBook(options: { term?: string; trigger: HTMLElement }): void {
  const modal = byId("defs-modal");
  const panel = byId("defs-panel");
  const shell = byId("arcade-shell");
  trigger = options.trigger;
  modal.hidden = false;
  shell.inert = true;
  document.documentElement.classList.add("scroll-lock");
  for (const entry of panel.querySelectorAll<HTMLElement>(".tb-entry")) {
    delete entry.dataset.active;
  }
  if (options.term) {
    const entry = document.getElementById(`tb-${options.term}`);
    if (entry instanceof HTMLElement) {
      entry.dataset.active = "true";
      const top = entry.offsetTop - panel.clientHeight / 2 + entry.clientHeight / 2;
      panel.scrollTo({
        top: Math.max(0, top),
        behavior: document.documentElement.dataset.reduced === "1" ? "auto" : "smooth",
      });
      entry.focus();
      return;
    }
  }
  byId("btn-close-defs").focus();
}

export function initTrickBook(options: TrickBookOptions): void {
  const modal = byId("defs-modal");
  const panel = byId("defs-panel");
  const openFrom = (source: HTMLElement, term?: string): void => {
    options.beforeOpen();
    openTrickBook({ term, trigger: source });
  };
  byId("btn-defs").addEventListener("click", () => {
    openFrom(byId("btn-defs"));
  });
  byId("btn-close-defs").addEventListener("click", () => {
    closeTrickBook();
  });
  modal.addEventListener("pointerdown", (event) => {
    if (event.target !== modal) return;
    event.preventDefault();
    closeTrickBook();
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : byId("btn-defs");
    const guard = (down: MouseEvent): void => {
      document.removeEventListener("mousedown", guard, true);
      down.preventDefault();
      down.stopPropagation();
      back.focus();
    };
    document.addEventListener("mousedown", guard, true);
    window.setTimeout(() => document.removeEventListener("mousedown", guard, true), 0);
  });
  modal.addEventListener("mousedown", (event) => {
    if (event.target !== modal || modal.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    closeTrickBook();
  });
  panel.addEventListener("keydown", trap);
  if (wired) return;
  wired = true;
  byId("vo-text").addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const pill = target.closest(".term-pill");
    if (!(pill instanceof HTMLElement)) return;
    const term = pill.dataset.term;
    if (!term) return;
    openFrom(pill, term);
  });
}

export function renderCaption(
  vo: string,
  pills: readonly { term: string; match: string }[] | undefined,
): string {
  let out = escapeHtml(vo);
  for (const pill of pills ?? []) {
    const match = escapeHtml(pill.match);
    const button = `<button type="button" class="term-pill" data-term="${escapeHtml(pill.term)}" aria-haspopup="dialog">${match}</button>`;
    out = out.replace(match, button);
  }
  return out;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
