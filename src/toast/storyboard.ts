export interface Pill {
  term: string;
  match: string;
}

export interface Chapter {
  id: number;
  code: string;
  short: string;
  slug: string;
  name: string;
  phrase: string;
  startBeat: number;
}

export interface Beat {
  id: number;
  ch: number;
  dur: number;
  slug: string;
  scene: string;
  vo: string | null;
  alt: string;
  pills?: readonly Pill[];
  start: number;
  end: number;
}

export const CHAPTER_SLUGS = [
  "title",
  "hype",
  "principles",
  "closed-loop",
  "intent-spec",
  "pipelines",
  "verification",
  "scale",
  "why-now",
  "factory",
] as const;

export const CHAPTERS: readonly Chapter[] = [
  { id: 0, code: "TITLE", short: "TITLE", slug: "title", name: "Title", phrase: "Title", startBeat: 0 },
  { id: 1, code: "01 · THE HYPE", short: "HYPE", slug: "hype", name: "The Hype", phrase: "The hype", startBeat: 1 },
  { id: 2, code: "02 · FIRST PRINCIPLES", short: "PRINCIPLES", slug: "principles", name: "First Principles", phrase: "First principles", startBeat: 7 },
  { id: 3, code: "03 · THE CLOSED LOOP", short: "CLOSED LOOP", slug: "closed-loop", name: "The Closed Loop", phrase: "Closed loop", startBeat: 10 },
  { id: 4, code: "04 · INTENT → SPECIFICATION", short: "INTENT+SPEC", slug: "intent-spec", name: "Intent to Specification", phrase: "Intent to specification", startBeat: 19 },
  { id: 5, code: "05 · AUTONOMOUS PIPELINES", short: "PIPELINES", slug: "pipelines", name: "Autonomous Pipelines", phrase: "Pipelines", startBeat: 24 },
  { id: 6, code: "06 · VERIFICATION", short: "VERIFY", slug: "verification", name: "Verification", phrase: "Verification", startBeat: 30 },
  { id: 7, code: "07 · SCALE", short: "SCALE", slug: "scale", name: "Scale", phrase: "Scale", startBeat: 36 },
  { id: 8, code: "08 · WHY IT MATTERS NOW", short: "WHY NOW", slug: "why-now", name: "Why It Matters Now", phrase: "Why now", startBeat: 38 },
  { id: 9, code: "09 · THE FACTORY", short: "FACTORY", slug: "factory", name: "The Factory", phrase: "The factory", startBeat: 41 },
];

const SCRIPT: readonly Omit<Beat, "start" | "end">[] = [
  { id: 1, ch: 0, dur: 4.0, slug: "title", scene: "title", vo: null, alt: "Title card: Software Factory. Your Delivery Pipeline Is a Toaster." },
  { id: 2, ch: 1, dur: 11.0, slug: "hook", scene: "stickers", vo: "The phrase \"software factory\" is having a moment, and like most good engineering concepts that hit the mainstream, it is already being buried under hype.", alt: "The words software factory buried under hype stickers such as magic, game-changer and disruptive." },
  { id: 3, ch: 1, dur: 7.5, slug: "ten-people", scene: "ten-people", vo: "Ask ten people in tech to define it today and you will get two predictable answers.", alt: "Ten people icons lead to the label two predictable answers." },
  { id: 4, ch: 1, dur: 6.5, slug: "half-cicd", scene: "half-cicd", vo: "Half will describe a glorified CI/CD pipeline: faster builds, more scripts, tighter deployment automation.", alt: "Five people point to a build, test, deploy conveyor labelled glorified CI/CD pipeline." },
  { id: 5, ch: 1, dur: 8.5, slug: "half-agents", scene: "half-agents", vo: "The other half will describe a swarm of AI coding agents churning out pull requests while humans sip coffee.", alt: "A swarm of AI coding agents opens pull requests while humans sip coffee." },
  { id: 6, ch: 1, dur: 6.5, slug: "miss-point", scene: "miss-point", vo: "Both answers miss the point. The first confuses a conveyor belt with a factory.", alt: "Both answers miss the point. Conveyor belt is not a factory." },
  { id: 7, ch: 1, dur: 4.5, slug: "impl-arch", scene: "miss-point", vo: "The second confuses an implementation choice with an architecture.", alt: "Implementation choice is not an architecture." },
  { id: 8, ch: 2, dur: 10.5, slug: "first-principles", scene: "first-principles", vo: "If we want to build systems that actually hold up, we need to strip away the buzzwords and build the definition from first principles.", alt: "Card reading first principles." },
  { id: 9, ch: 2, dur: 9.5, slug: "thesis", scene: "thesis", vo: "A software factory is a closed-loop system (specifications + autonomous pipelines + verification) that reliably turns intent into shippable software at scale.", alt: "A closed-loop system made of specifications, autonomous pipelines and verification, turning intent into shippable software at scale." },
  { id: 10, ch: 2, dur: 7.0, slug: "remove-one", scene: "thesis", vo: "Remove any one of the three, and what you have left stops being a factory.", alt: "One pillar is removed and a NOT A FACTORY stamp lands." },
  { id: 11, ch: 3, dur: 4.0, slug: "foundation", scene: "foundation", vo: "Start with the foundation: a closed-loop system.", alt: "Title card: closed-loop system, feedback.", pills: [{ term: "closed-loop", match: "closed-loop system" }] },
  { id: 12, ch: 3, dur: 9.5, slug: "block-diagram", scene: "block-diagram", vo: "In control theory and engineering, a closed-loop system is an automatic control system in which a process is regulated by feedback.", alt: "Control block diagram with a sensor feeding back to the comparison node." },
  { id: 13, ch: 3, dur: 5.5, slug: "toaster-intro", scene: "toaster-thermo", vo: "Think of the difference between a timed toaster and a thermostat.", alt: "A timed toaster beside a thermostat." },
  { id: 14, ch: 3, dur: 9.0, slug: "toaster", scene: "toaster-thermo", vo: "A toaster is open-loop. It runs for two minutes whether the bread is frozen or already on fire.", alt: "Open-loop toaster: the timer counts down to zero while the bread goes from frozen to on fire. There is no sensor." },
  { id: 15, ch: 3, dur: 9.0, slug: "thermostat", scene: "toaster-thermo", vo: "A thermostat measures the room, compares it against the target, and adjusts.", alt: "Closed-loop thermostat: temperature climbs from 18.5 to 21.0 degrees, the heater turns on then off, and the needle holds at the target." },
  { id: 16, ch: 3, dur: 4.5, slug: "still-a-toaster", scene: "toaster-thermo", vo: "Most modern software delivery is still a toaster.", alt: "Toaster on fire beside a calm thermostat; software delivery is the toaster." },
  { id: 17, ch: 3, dur: 4.5, slug: "ships-it", scene: "delivery-breaks", vo: "Code gets written, tested, and pushed out the door,", alt: "Code moves from write to test to push to production." },
  { id: 18, ch: 3, dur: 8.0, slug: "breaks-prod", scene: "delivery-breaks", vo: "and when it breaks in production, humans scramble to figure out what happened and manually patch the mess.", alt: "Production breaks and four people scramble to patch it by hand." },
  { id: 19, ch: 3, dur: 8.0, slug: "regulates", scene: "feedback-loop", vo: "A software factory regulates itself through continuous feedback.", alt: "A failure in production travels back along a return arc to specifications and the pipeline, and the loop closes." },
  { id: 20, ch: 4, dur: 7.0, slug: "intent", scene: "intent", vo: "That loop begins with intent, the purpose or result held in mind before work begins.", alt: "Word card: intent.", pills: [{ term: "intent", match: "intent" }] },
  { id: 21, ch: 4, dur: 9.0, slug: "human-territory", scene: "human-territory", vo: "Intent is human territory. It is the business problem to solve, the user need to meet, the outcome that matters.", alt: "A person labelled human territory with three bullets: business problem, user need, outcome." },
  { id: 22, ch: 4, dur: 7.0, slug: "too-ambiguous", scene: "too-ambiguous", vo: "But intent on its own is too ambiguous for a machine to act on reliably.", alt: "A person and a confused robot separated by question marks." },
  { id: 23, ch: 4, dur: 11.0, slug: "specifications", scene: "spec-card", vo: "That is where specifications come in. A specification is a detailed, precise presentation of what is to be built, including its constraints and acceptance criteria.", alt: "A specification card with what, constraints and acceptance criteria turns intent into something the robot can build.", pills: [{ term: "specification", match: "specifications" }] },
  { id: 24, ch: 4, dur: 6.5, slug: "wrong-thing", scene: "wrong-thing", vo: "Without clear specifications, faster delivery is a faster way to ship the wrong thing.", alt: "A fast conveyor ships the wrong thing." },
  { id: 25, ch: 5, dur: 9.0, slug: "autonomous-pipelines", scene: "pipeline-stages", vo: "Next are autonomous pipelines. A pipeline is a structured, repeatable sequence of stages that moves work from specification to release.", alt: "Six pipeline stages from specification to release.", pills: [{ term: "autonomous", match: "autonomous" }, { term: "pipeline", match: "pipelines" }] },
  { id: 26, ch: 5, dur: 12.0, slug: "manual-vs-auto", scene: "pipeline-stages", vo: "Making those pipelines autonomous, able to carry out tasks and adapt to new information without direct human guidance, is what separates a factory from a manual assembly line.", alt: "A manual assembly line compared with an autonomous continuous pipeline." },
  { id: 27, ch: 5, dur: 5.0, slug: "no-agents", scene: "no-agents", vo: "Notice what is deliberately missing from this definition: AI agents.", alt: "The definition with AI agents crossed out." },
  { id: 28, ch: 5, dur: 11.0, slug: "any-stage-any-tool", scene: "any-tool", vo: "Whether a stage in your pipeline is executed by an LLM agent, a deterministic compiler, a static analyzer, or a workflow engine is an implementation detail.", alt: "A pipeline stage that can be an LLM agent, compiler, static analyzer or workflow engine." },
  { id: 29, ch: 5, dur: 6.0, slug: "tools-change", scene: "tools-change", vo: "Tools will change every six months. A durable definition describes the system's properties.", alt: "Tool logos churn while system properties stay fixed." },
  { id: 30, ch: 5, dur: 4.0, slug: "autonomy", scene: "autonomy", vo: "Autonomy belongs to the pipeline.", alt: "Autonomy badge on the pipeline." },
  { id: 31, ch: 6, dur: 4.5, slug: "third-pillar", scene: "three-node-loop", vo: "The third pillar, verification, is what closes the loop.", alt: "Three-node loop of specifications, autonomous pipelines and verification closing back on itself.", pills: [{ term: "verification", match: "verification" }] },
  { id: 32, ch: 6, dur: 13.0, slug: "half-the-job", scene: "verify-half", vo: "Most engineering teams treat verification as a pre-ship hurdle: unit tests, integration suites, security scans, and a green checkmark on a pull request. That is only half the job.", alt: "A pull request with all checks passed, then a red panel: only half the job." },
  { id: 33, ch: 6, dur: 7.0, slug: "verification-def", scene: "verification-def", vo: "Verification is the act of confirming, through objective evidence, that specified requirements have been fulfilled.", alt: "Word card: verification, confirming through objective evidence." },
  { id: 34, ch: 6, dur: 8.0, slug: "both-sides", scene: "both-sides", vo: "In a software factory, that spans both sides of release: pre-release risk mitigation and post-release production monitoring.", alt: "Pre-release and post-release verification either side of the release marker." },
  { id: 35, ch: 6, dur: 7.0, slug: "detect", scene: "detect", vo: "When observability tools, error trackers, or performance telemetry detect a failure or drift in production,", alt: "A production panel with error counters climbing and an SLO breach." },
  { id: 36, ch: 6, dur: 7.5, slug: "feeds-back", scene: "feedback-loop", vo: "that evidence feeds back into the system to trigger corrections, tighten specifications, and harden future output.", alt: "Evidence from production feeds back to trigger corrections, tighten specifications and harden future output." },
  { id: 37, ch: 7, dur: 6.0, slug: "you-get-scale", scene: "three-node-loop", vo: "Put those three pieces together inside a closed loop, and you get scale:", alt: "The three-node loop with the word scale at its center.", pills: [{ term: "scale", match: "scale" }] },
  { id: 38, ch: 7, dur: 8.0, slug: "throughput", scene: "scale-chart", vo: "throughput that increases without a proportional rise in manual effort or a collapse in reliability.", alt: "Chart: throughput rises while manual effort stays flat and reliability holds." },
  { id: 39, ch: 8, dur: 9.5, slug: "right-now", scene: "bolt-on", vo: "Right now, teams are rushing to bolt generative AI onto broken, open-loop delivery processes and calling the result a software factory.", alt: "Generative AI bolted onto a broken open-loop pipeline labelled software factory." },
  { id: 40, ch: 8, dur: 8.0, slug: "drop-in", scene: "bolt-on", vo: "When you drop high-speed code generation into a system with vague specifications, brittle pipelines, and weak verification,", alt: "High-speed code generation dropped into a chain with weak links: vague specifications, brittle pipelines, weak verification." },
  { id: 41, ch: 8, dur: 8.0, slug: "flood", scene: "flood", vo: "you get an unmanageable flood of unverified software that humans still have to babysit, debug, and clean up.", alt: "A flood of unverified pull requests while three people babysit, debug and clean up." },
  { id: 42, ch: 9, dur: 12.5, slug: "closing-definition", scene: "factory-cards", vo: "A software factory is a disciplined, self-correcting system where humans own intent and specifications, autonomous pipelines handle the work of delivery, and continuous verification keeps the whole machine honest.", alt: "Three cards: humans own intent and specifications; autonomous pipelines handle delivery; continuous verification keeps the machine honest." },
  { id: 43, ch: 9, dur: 6.0, slug: "any-tools", scene: "plug-in", vo: "Build that, and the factory works with whatever tools you plug into it.", alt: "Tools plug into the closed loop and it keeps running." },
  { id: 44, ch: 9, dur: 6.0, slug: "finale", scene: "finale", vo: null, alt: "End card with actions: read the essay, replay, open Trick Book, share." },
];

export const SKIM_BEAT_IDS = [1, 9, 14, 15, 19, 23, 25, 31, 42, 44] as const;

export function buildTimeline(ids: readonly number[]): Beat[] {
  const byId = new Map(SCRIPT.map((beat) => [beat.id, beat]));
  let cursor = 0;
  return ids.map((id) => {
    const beat = byId.get(id);
    if (beat === undefined) {
      throw new Error(`Missing beat ${id}`);
    }
    const start = cursor;
    cursor += beat.dur;
    return { ...beat, start, end: cursor };
  });
}

export const BEATS: readonly Beat[] = buildTimeline(SCRIPT.map((beat) => beat.id));

export function formatTime(sec: number): string {
  const seconds = Math.max(0, Math.floor(sec));
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder < 10 ? "0" : ""}${remainder}`;
}

export function at<T>(items: readonly T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`Missing item at index ${index}`);
  }
  return item;
}

export const TOTAL_DURATION = at(BEATS, BEATS.length - 1).end;

export function beatById(id: number): Beat {
  const beat = BEATS.find((item) => item.id === id);
  if (beat === undefined) {
    throw new Error(`Missing beat ${id}`);
  }
  return beat;
}
