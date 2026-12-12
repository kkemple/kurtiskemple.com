export type LayoutMode = "rail" | "stacked" | "desktop";

export interface LayoutSnapshot {
  layout: LayoutMode;
  compact: boolean;
  short: boolean;
}

function byId(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Missing #${id}`);
  }
  return element;
}

function mount(parent: HTMLElement, child: HTMLElement): void {
  if (child.parentElement !== parent) parent.append(child);
}

export function readLayout(): LayoutMode {
  if (window.matchMedia("(max-height: 500px) and (orientation: landscape)").matches) {
    return "rail";
  }
  if (window.matchMedia("(max-width: 767px), (orientation: portrait)").matches) {
    return "stacked";
  }
  return "desktop";
}

export function applyLayout(): LayoutSnapshot {
  const layout = readLayout();
  const compact = layout !== "desktop" || window.innerWidth < 1200;
  const short =
    layout === "stacked" && window.matchMedia("(max-height: 700px)").matches;
  const root = document.documentElement;
  root.dataset.layout = layout;
  if (compact) root.dataset.compact = "1";
  else delete root.dataset.compact;
  if (short) root.dataset.short = "1";
  else delete root.dataset.short;

  const topbar = byId("topbar");
  const essay = byId("link-essay");
  const toggles = byId("toggle-group");
  const settingsWrap = byId("settings-wrap");
  const defs = byId("btn-defs");
  const settingsToggles = byId("settings-toggles");
  const settingsSpeed = byId("settings-speed");
  const settingsMode = byId("settings-mode");
  const speed = byId("speed-group");
  const mode = byId("mode-group");
  const caption = byId("caption-panel");
  const captionIn = byId("caption-slot");
  const captionOut = byId("caption-slot-out");
  const timeline = byId("timeline-row");
  const transport = byId("transport");
  const chapters = byId("chapter-bar");
  const mountTimeline = byId("mount-timeline");
  const mountTransport = byId("mount-transport");
  const mountMode = byId("mount-mode");
  const mountSpeed = byId("mount-speed");
  const mountChapters = byId("mount-chapters");

  if (compact) mount(settingsToggles, toggles);
  else topbar.insertBefore(toggles, settingsWrap);

  if (compact) mount(settingsSpeed, speed);
  else mount(mountSpeed, speed);

  if (short) mount(settingsMode, mode);
  else if (layout === "rail") mount(topbar, mode);
  else mount(mountMode, mode);

  mount(layout === "desktop" ? captionIn : captionOut, caption);

  if (layout === "rail") {
    mount(topbar, settingsWrap);
    mount(topbar, defs);
    mount(topbar, transport);
    mount(topbar, timeline);
    mount(topbar, mode);
    mount(topbar, chapters);
  } else {
    if (!compact) topbar.insertBefore(toggles, settingsWrap);
    topbar.append(settingsWrap);
    topbar.append(defs);
    mount(mountTimeline, timeline);
    mount(mountTransport, transport);
    if (!short) mount(mountMode, mode);
    mount(mountChapters, chapters);
  }

  if (!topbar.contains(essay)) topbar.insertBefore(essay, topbar.firstChild);
  return { layout, compact, short };
}

export function watchLayout(onChange: () => void): void {
  let frame = 0;
  const schedule = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      applyLayout();
      onChange();
    });
  };
  window.addEventListener("resize", schedule);
  window.addEventListener("orientationchange", schedule);
  const queries = [
    "(max-height: 500px) and (orientation: landscape)",
    "(max-width: 767px), (orientation: portrait)",
    "(max-height: 700px)",
    "(max-width: 1199px)",
  ];
  for (const query of queries) {
    window.matchMedia(query).addEventListener("change", schedule);
  }
}
