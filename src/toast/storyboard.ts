export interface Chapter {
  id: number;
  code: string;
  label: string;
  startBeat: number;
}

export interface Beat {
  id: number;
  ch: number;
  dur: number;
  vo: string;
  start: number;
  end: number;
}

export const CHAPTERS: readonly Chapter[] = [
  { id: 0, code: 'TITLE', label: 'TITLE', startBeat: 0 },
  { id: 1, code: '01 · THE HYPE', label: '01 HYPE', startBeat: 1 },
  { id: 2, code: '02 · FIRST PRINCIPLES', label: '02 FIRST PRINCIPLES', startBeat: 8 },
  { id: 3, code: '03 · THE CLOSED LOOP', label: '03 CLOSED LOOP', startBeat: 12 },
  { id: 4, code: '04 · INTENT → SPECIFICATION', label: '04 INTENT & SPEC', startBeat: 20 },
  { id: 5, code: '05 · AUTONOMOUS PIPELINES', label: '05 PIPELINES', startBeat: 25 },
  { id: 6, code: '06 · VERIFICATION', label: '06 VERIFICATION', startBeat: 31 },
  { id: 7, code: '07 · SCALE', label: '07 SCALE', startBeat: 38 },
  { id: 8, code: '08 · WHY IT MATTERS NOW', label: '08 WHY NOW', startBeat: 40 },
  { id: 9, code: '09 · THE FACTORY', label: '09 THE FACTORY', startBeat: 43 }
];

const SCRIPT: readonly Omit<Beat, "start" | "end">[] = [
  { id: 1, ch: 0, dur: 4.0, vo: "What a software factory actually is." },
  { id: 2, ch: 1, dur: 10.0, vo: "The phrase 'software factory' is having a moment, and like most good engineering concepts that hit the mainstream, it is already being buried under hype." },
  { id: 3, ch: 1, dur: 5.0, vo: "Ask ten people in tech to define it today and you will get two predictable answers." },
  { id: 4, ch: 1, dur: 9.0, vo: "Half will describe a glorified CI/CD pipeline: faster builds, more scripts, tighter deployment automation." },
  { id: 5, ch: 1, dur: 8.0, vo: "The other half will describe a swarm of AI coding agents churning out pull requests while humans sip coffee." },
  { id: 6, ch: 1, dur: 3.5, vo: "Both answers miss the point." },
  { id: 7, ch: 1, dur: 4.5, vo: "The first confuses a conveyor belt with a factory." },
  { id: 8, ch: 1, dur: 5.0, vo: "The second confuses an implementation choice with an architecture." },
  { id: 9, ch: 2, dur: 8.0, vo: "If we want to build systems that actually hold up, we need to strip away the buzzwords and build the definition from first principles." },
  { id: 10, ch: 2, dur: 11.0, vo: "At its core, a software factory is a closed-loop system: specifications, plus autonomous pipelines, plus verification, that reliably turns intent into shippable software at scale." },
  { id: 11, ch: 2, dur: 4.0, vo: "Every word in that sentence matters." },
  { id: 12, ch: 2, dur: 5.5, vo: "Remove any one of the three, and what you have left stops being a factory." },
  { id: 13, ch: 3, dur: 4.5, vo: "Start with the foundation: a closed-loop system." },
  { id: 14, ch: 3, dur: 10.0, vo: "In control theory and engineering, a closed-loop system is an automatic control system in which a process is regulated by feedback." },
  { id: 15, ch: 3, dur: 4.5, vo: "Think of the difference between a timed toaster and a thermostat." },
  { id: 16, ch: 3, dur: 7.0, vo: "A toaster is open-loop. It runs for two minutes whether the bread is frozen or already on fire." },
  { id: 17, ch: 3, dur: 7.0, vo: "A thermostat measures the room, compares it against the target, and adjusts." },
  { id: 18, ch: 3, dur: 4.5, vo: "Most modern software delivery is still a toaster." },
  { id: 19, ch: 3, dur: 10.0, vo: "Code gets written, tested, and pushed out the door, and when it breaks in production, humans scramble to figure out what happened and manually patch the mess." },
  { id: 20, ch: 3, dur: 8.0, vo: "A true software factory does not just push code forward. It regulates itself through continuous feedback." },
  { id: 21, ch: 4, dur: 6.0, vo: "That loop begins with intent, the purpose or result held in mind before work begins." },
  { id: 22, ch: 4, dur: 8.0, vo: "Intent is human territory. It is the business problem to solve, the user need to meet, the outcome that matters." },
  { id: 23, ch: 4, dur: 5.5, vo: "But intent on its own is too ambiguous for a machine to act on reliably." },
  { id: 24, ch: 4, dur: 12.0, vo: "That is where specifications come in. A specification is a detailed, precise presentation of what is to be built, including its constraints and acceptance criteria." },
  { id: 25, ch: 4, dur: 9.0, vo: "Without clear specifications, speeding up delivery does not create a factory. It just creates a faster way to ship the wrong thing." },
  { id: 26, ch: 5, dur: 9.0, vo: "Next are autonomous pipelines. A pipeline is a structured, repeatable sequence of stages that moves work from specification to release." },
  { id: 27, ch: 5, dur: 11.0, vo: "Making those pipelines autonomous, able to carry out tasks and adapt to new information without direct human guidance, is what separates a factory from a manual assembly line." },
  { id: 28, ch: 5, dur: 5.0, vo: "Notice what is deliberately missing from this definition: AI agents." },
  { id: 29, ch: 5, dur: 10.5, vo: "Whether a stage in your pipeline is executed by an LLM agent, a deterministic compiler, a static analyzer, or a workflow engine is an implementation detail." },
  { id: 30, ch: 5, dur: 8.5, vo: "Tools will change every six months. A durable definition has to describe the system's properties, not its current vendor stack." },
  { id: 31, ch: 5, dur: 5.5, vo: "Autonomy belongs to the pipeline, not to any single model." },
  { id: 32, ch: 6, dur: 4.5, vo: "The third pillar, verification, is what closes the loop." },
  { id: 33, ch: 6, dur: 10.0, vo: "Most engineering teams treat verification as a pre-ship hurdle: unit tests, integration suites, security scans, and a green checkmark on a pull request." },
  { id: 34, ch: 6, dur: 4.0, vo: "That is only half the job." },
  { id: 35, ch: 6, dur: 7.5, vo: "Verification is the act of confirming, through objective evidence, that specified requirements have been fulfilled." },
  { id: 36, ch: 6, dur: 8.5, vo: "In a software factory, that spans both sides of release: pre-release risk mitigation and post-release production monitoring." },
  { id: 37, ch: 6, dur: 11.5, vo: "When observability tools, error trackers, or performance telemetry detect a failure or drift in production, that evidence does not just sit in a dashboard waiting for an on-call engineer." },
  { id: 38, ch: 6, dur: 8.5, vo: "It feeds back into the system to trigger corrections, tighten specifications, and harden future output." },
  { id: 39, ch: 7, dur: 5.5, vo: "Put those three pieces together inside a closed loop, and you finally get scale." },
  { id: 40, ch: 7, dur: 11.5, vo: "Not in the shallow sense of generating more lines of code, but in the engineering sense of increasing throughput without a proportional rise in manual effort or a collapse in reliability." },
  { id: 41, ch: 8, dur: 10.0, vo: "This distinction matters right now because teams are rushing to bolt generative AI onto broken, open-loop delivery processes and calling the result a software factory." },
  { id: 42, ch: 8, dur: 9.5, vo: "When you drop high-speed code generation into a system with vague specifications, brittle pipelines, and weak verification, you do not get leverage." },
  { id: 43, ch: 8, dur: 9.0, vo: "You get an unmanageable flood of unverified software that humans still have to babysit, debug, and clean up." },
  { id: 44, ch: 9, dur: 7.0, vo: "A software factory is not a magic box that replaces engineers, nor is it a rebrand of DevOps." },
  { id: 45, ch: 9, dur: 11.5, vo: "It is a disciplined, self-correcting system where humans own intent and specifications, autonomous pipelines handle the work of delivery, and continuous verification keeps the whole machine honest." },
  { id: 46, ch: 9, dur: 5.5, vo: "Build that, and it barely matters which tools you plug into it." },
  { id: 47, ch: 9, dur: 6.0, vo: "The factory will actually work." }
];

function withTimeline(
  script: readonly Omit<Beat, "start" | "end">[],
): Beat[] {
  let cursor = 0;
  return script.map((beat) => {
    const start = cursor;
    cursor += beat.dur;
    return { ...beat, start, end: cursor };
  });
}

export const BEATS: readonly Beat[] = withTimeline(SCRIPT);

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
