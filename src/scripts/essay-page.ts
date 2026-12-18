/** Wallpaper, type size, reading progress and Copy post on /blog/<slug>/. */
declare function drawScene(cv: HTMLCanvasElement, mode: number, w: number, h: number): void;

function recall<T>(name: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem("kk-" + name) ?? "null") as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function remember(name: string, value: unknown) {
  try {
    localStorage.setItem("kk-" + name, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

export function mountEssayPage() {
  const canvas = document.getElementById("mountains") as HTMLCanvasElement | null;
  const mode = recall("sky", 0);
  const paint = () => {
    if (canvas && typeof drawScene === "function") drawScene(canvas, mode, innerWidth, innerHeight);
  };
  paint();
  let resizeTimer = 0;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(paint, 120);
  });

  const words = document.querySelector<HTMLElement>(".essayBody");
  let size = recall("text", 20);
  const applySize = () => {
    if (words) words.style.fontSize = size + "px";
  };
  applySize();
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-size]")) {
    button.addEventListener("click", () => {
      size = Math.max(16, Math.min(30, size + Number(button.dataset.size)));
      remember("text", size);
      applySize();
    });
  }

  const progress = document.querySelector<HTMLElement>(".readingProgress");
  const track = () => {
    if (!progress) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.width = 100 * Math.min(1, Math.max(0, scrollY / Math.max(1, max))) + "%";
  };
  addEventListener("scroll", track, { passive: true });
  track();

  const copy = document.getElementById("copy-markdown-btn") as HTMLButtonElement | null;
  copy?.addEventListener("click", async () => {
    const path = copy.dataset.markdownPath;
    if (!path) return;
    const original = copy.textContent;
    try {
      const response = await fetch(path);
      if (!response.ok) throw new Error("request failed");
      await navigator.clipboard.writeText(await response.text());
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Couldn’t copy";
    }
    setTimeout(() => {
      copy.textContent = original ?? "Copy post";
    }, 2000);
  });
}
