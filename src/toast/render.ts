import { beatById, type Beat } from "./storyboard";

export interface RenderOpts {
  layout: "wide" | "tall";
  reduced: boolean;
}

function esc(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wrap(beat: Beat, opts: RenderOpts, inner: string): string {
  const finale = beat.slug === "finale";
  const label = finale ? "End of explainer: choose what to do next" : beat.alt;
  const body = finale
    ? `<div class="finale-wrap beat-enter">${inner}</div>`
    : `<div class="scene-art beat-enter" aria-hidden="true">${inner}</div>`;
  return `<div class="scene" data-scene="${beat.scene}" data-slug="${beat.slug}" data-variant="${opts.layout}" role="${finale ? "group" : "img"}" aria-label="${esc(label)}">${body}</div>`;
}

function person(): string {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 20c.4-3.6 3.2-6 7-6s6.6 2.4 7 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function robot(confused: boolean): string {
  const mouth = confused
    ? `<path d="M34 62 H66" stroke="#ff8fa0" stroke-width="3" stroke-linecap="round"/>`
    : `<path d="M36 60 Q50 72 64 60" fill="none" stroke="#14f1d9" stroke-width="3" stroke-linecap="round"/>`;
  return `<svg class="robot" viewBox="0 0 100 120" aria-hidden="true"><line x1="50" y1="8" x2="50" y2="22" stroke="#b4b4bd" stroke-width="3"/><circle cx="50" cy="8" r="4" fill="${confused ? "#ff8fa0" : "#14f1d9"}"/><rect x="18" y="22" width="64" height="52" rx="12" fill="#181b26" stroke="#d4d4d8" stroke-width="3"/><circle cx="38" cy="46" r="5" fill="#f4f4f5"/><circle cx="62" cy="46" r="5" fill="#f4f4f5"/>${mouth}<rect x="30" y="80" width="40" height="28" rx="8" fill="#181b26" stroke="#d4d4d8" stroke-width="3"/></svg>`;
}

function chip(text: string, tone = ""): string {
  return `<span class="chip ${tone}">${esc(text)}</span>`;
}

function board(inner: string, extra = ""): string {
  return `<div class="board ${extra}">${inner}</div>`;
}

function wordCard(inner: string): string {
  return `<div class="card word-card">${inner}</div>`;
}

function renderTitle(): string {
  return board(wordCard(`
    <span class="chip chip-teal">AN EXPLAINER</span>
    <div class="t-display">SOFTWARE FACTORY</div>
    <span class="essay-pill">Your Delivery Pipeline Is a Toaster</span>
  `), "center");
}

function renderHook(): string {
  const stickers = ["MAGIC", "GAME-CHANGER", "DISRUPTIVE", "10x", "AGENTIC", "NEXT-GEN", "HYPERSCALE", "ZERO-TOUCH"];
  return board(wordCard(`
    <div class="t-display dim-word">software factory</div>
    <div class="sticker-grid">
      ${stickers.map((label, index) => `<span class="zine-sticker t-label" style="--rot:${(index % 2 === 0 ? -4 : 3)}deg">${esc(label)}</span>`).join("")}
    </div>
  `), "stack center");
}

function renderTen(): string {
  return board(wordCard(`
    <div class="people-grid">${Array.from({ length: 10 }, () => `<span class="person-tile">${person()}</span>`).join("")}</div>
    <div class="t-display">2 PREDICTABLE ANSWERS</div>
  `), "center");
}

function renderCicd(): string {
  return board(`
    <div class="people-row">${Array.from({ length: 5 }, () => person()).join("")}<span class="t-body">a glorified CI/CD pipeline</span></div>
    <div class="chain">${["BUILD", "TEST", "DEPLOY"].map((label) => chip(label, "chip-orange")).join(`<span class="arrow">→</span>`)}</div>
    <div class="conveyor-track"></div>
    <div class="chip-row">${["faster builds", "more scripts", "tighter deployment automation"].map((label) => chip(label, "chip-orange")).join("")}</div>
  `);
}

function renderAgents(): string {
  return board(`
    <div class="cols-2 fill-art">
      <div class="card is-dim">
        <p class="t-body">a glorified CI/CD pipeline</p>
        <div class="chip-row">${["BUILD", "TEST", "DEPLOY"].map((label) => chip(label, "chip-orange")).join("")}</div>
      </div>
      <div class="card card-violet">
        <p class="t-body">a swarm of AI coding agents</p>
        <div class="agent-row">
          <div class="agent-swarm">${Array.from({ length: 6 }, () => `<span class="agent-dot"></span>`).join("")}</div>
          <div class="pr-list">${["PR 4212", "PR 4219", "PR 4198", "PR 4191"].map((label) => `<div class="t-label pr-row">${esc(label)}</div>`).join("")}</div>
        </div>
        <p class="t-body">humans sip coffee</p>
      </div>
    </div>
  `);
}

function renderMiss(): string {
  return board(wordCard(`
    <div data-el="row-headline" class="t-display">Both answers miss the point.</div>
    <div data-el="row-1" class="compare">${chip("Conveyor belt")}<span class="neq">≠</span>${chip("Factory", "chip-teal")}</div>
    <div data-el="row-2" class="compare">${chip("Implementation choice")}<span class="neq">≠</span>${chip("Architecture", "chip-violet")}</div>
  `), "center");
}

function renderPrinciples(): string {
  return board(`<div class="bracket-card"><div class="t-display">FIRST PRINCIPLES</div></div>`, "center");
}

function renderThesis(remove: boolean): string {
  return board(`
    <div class="t-label">CLOSED-LOOP SYSTEM</div>
    <div class="formula">
      ${chip("SPECIFICATIONS", "chip-violet")}
      <span class="plus">+</span>
      ${chip("AUTONOMOUS PIPELINES", "chip-orange")}
      <span class="plus">+</span>
      <span data-el="pillar-verify">${chip("VERIFICATION", "chip-teal")}</span>
    </div>
    <div class="flow-line">
      ${chip("INTENT")}<span class="arrow">→</span>${chip("SHIPPABLE SOFTWARE", "chip-teal")}<span class="arrow">→</span>${chip("AT SCALE", "chip-orange")}
    </div>
    <div data-el="stamp" class="stamp-slam" ${remove ? "" : "hidden"}>NOT A FACTORY</div>
  `, "center");
}

function renderFoundation(): string {
  return board(wordCard(`
    <div class="t-display">Closed-loop system</div>
    ${chip("FEEDBACK", "chip-teal")}
  `), "center");
}

function renderBlock(layout: RenderOpts["layout"]): string {
  const wide = layout === "wide";
  const nodes = [
    ["TARGET", "12%", "18%"],
    ["SUM", "32%", "18%"],
    ["CONTROLLER", "52%", "18%"],
    ["PROCESS", "74%", "18%"],
    ["OUTPUT", "90%", "18%"],
    ["SENSOR", "42%", "68%"],
  ];
  const tallNodes = [
    ["TARGET", "28%", "8%"],
    ["SUM", "72%", "8%"],
    ["CONTROLLER", "28%", "32%"],
    ["PROCESS", "72%", "32%"],
    ["SENSOR", "28%", "62%"],
    ["OUTPUT", "72%", "62%"],
  ];
  const placed = wide ? nodes : tallNodes;
  const d = wide
    ? "M 80 70 H 560 M 250 150 H 160 V 90"
    : "M 70 40 H 250 M 70 150 H 250 M 250 200 V 280 H 90";
  return board(`
    <div class="diagram-frame">
      <svg viewBox="${wide ? "0 0 640 260" : "0 0 320 360"}" class="fill-svg" preserveAspectRatio="xMidYMid meet">
        <path d="${d}" fill="none" stroke="#14f1d9" stroke-width="3"/>
      </svg>
      ${placed.map(([label, x, y]) => `<div class="html-node t-label" style="left:${x};top:${y}">${label}</div>`).join("")}
    </div>
    <p class="t-body">a process regulated by feedback</p>
  `);
}

function renderThermo(slug: string): string {
  const note14 = slug === "toaster" ? `<p data-rm-only class="t-label rm-note">TIMER 2:00 TO 0:00 · INPUT FROZEN BREAD · NO SENSOR</p>` : "";
  const note15 = slug === "thermostat" ? `<p data-rm-only class="t-label rm-note">18.5° TO 21.0° · HEATER ON, THEN OFF · ERROR 2.5° TO 0.0°</p>` : "";
  const note19 = "";
  return board(`
    <div class="thermo-board">
      <article data-el="toaster-card" class="machine">
        <div data-el="emphasis" class="emphasis" hidden></div>
        <div data-el="heat" class="toaster-body">
          <div data-el="smoke" class="smoke" hidden>
            <span data-puff class="puff"></span>
            <span data-puff class="puff"></span>
            <span data-puff class="puff"></span>
          </div>
          <div data-el="flame" class="flame" hidden></div>
          <div class="slot"></div>
          <div class="slot"></div>
        </div>
        <div data-el="timer" class="timer-readout">2:00</div>
        <div data-el="input" class="t-label">INPUT: FROZEN BREAD</div>
        <div data-el="meter" class="meter" data-zone="teal">
          <div class="meter-track"><div data-el="meter-fill"></div></div>
          <div class="tick-row t-label"><span class="tick-done">DONE</span><span class="tick-char">CHAR</span></div>
          <div data-el="meter-label" class="t-label" data-zone="teal">TOASTING</div>
        </div>
        <div data-el="badge" class="chip chip-orange" hidden></div>
        <div data-el="loop-toaster" class="t-label"></div>
        ${note14}
      </article>
      <article data-el="thermo-card" class="machine">
        <svg class="dial" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="50" fill="#10141c" stroke="#6b7094" stroke-width="4"/>
          <line x1="60" y1="16" x2="60" y2="26" stroke="#14f1d9" stroke-width="3"/>
          <g data-el="ghost-needle" data-rm-only>
            <line x1="60" y1="60" x2="60" y2="22" stroke="#d4d4d8" stroke-width="2" stroke-dasharray="4 3" opacity="0.4"/>
          </g>
          <g data-el="needle">
            <line x1="60" y1="60" x2="60" y2="18" stroke="#f4f4f5" stroke-width="3" stroke-linecap="round"/>
          </g>
          <circle cx="60" cy="60" r="4" fill="#14f1d9"/>
        </svg>
        <div data-el="ambient" class="timer-readout">18.5°</div>
        <div data-el="target" class="t-label">TARGET 21.0°</div>
        <div data-el="error" class="t-label">ERROR 2.5°</div>
        <div data-el="heater" class="chip" data-state="on">HEATER ON</div>
        <div class="step-row">
          <span data-el="step-measure" class="chip">MEASURE</span>
          <span data-el="step-compare" class="chip">COMPARE</span>
          <span data-el="step-adjust" class="chip">ADJUST</span>
        </div>
        <div data-el="holding" class="t-label" hidden>HOLDING AT TARGET</div>
        <div data-el="step-readout" class="sr-only">MEASURE</div>
        <svg class="wire" viewBox="0 0 220 24" aria-hidden="true">
          <path id="p-wire" d="M 12 12 H 208" fill="none" stroke="#14f1d9" stroke-width="3"/>
          <circle data-el="wire-dot" r="4" fill="#14f1d9" cx="12" cy="12"/>
        </svg>
        <div data-el="loop-thermo" class="t-label"></div>
        ${note15}
      </article>
    </div>
    ${note19}
  `);
}

function renderDelivery(): string {
  return board(`
    <div class="delivery-layout">
    <div class="delivery-rail chain-track">
      <span data-el="token" class="token"></span>
    </div>
    <div class="delivery-grid">
      ${["write", "test", "push", "production"].map((name) => `<div data-el="stop-${name}" class="chip stop">${name === "production" ? "PRODUCTION" : name.toUpperCase()}</div>`).join("")}
    </div>
    <div class="chip-row">
      ${["NullPointer", "OOM", "500", "timeout"].map((label, index) => `<span data-el="err-${index}" class="chip chip-red" hidden>${esc(label)}</span>`).join("")}
    </div>
    <div data-el="scramble" class="people-row" hidden>
      ${Array.from({ length: 4 }, () => person()).join("")}
      <span class="t-body">humans scramble</span>
    </div>
    <div data-el="patch" class="chip chip-orange" hidden>MANUAL PATCH</div>
    </div>
  `, "center");
}

function renderLoop(kind: "regulates" | "evidence", layout: RenderOpts["layout"]): string {
  const wide = layout === "wide";
  const view = wide ? "0 0 1128 558" : "0 0 370 380";
  const arrows: Array<[string, string, string, string]> = wide
    ? [
        ["p-forward-a", "M 272 80", "node-pipe", "left"],
        ["p-forward-b", "M 656 80", "node-prod", "left"],
        ["p-return-a", "M 1000 118 V 470", "node-ver", "right"],
        ["p-return-b", "M 470 470 H 180", "node-spec", "bottom"],
        ["p-return-c", "M 564 434", "node-pipe", "bottom"],
      ]
    : [
        ["p-forward-a", "M 100 74", "node-pipe", "top"],
        ["p-forward-b", "M 100 184", "node-prod", "top"],
        ["p-return-a", "M 192 284 H 300", "node-ver", "top"],
        ["p-return-b", "M 340 330 H 368 V 18", "node-spec", "right"],
        ["p-return-c", "M 250 360 V 376 H 4 V 150", "node-pipe", "left"],
      ];
  const nodes = wide
    ? [
        ["node-spec", "SPECIFICATIONS", "15.96%", "14.34%"],
        ["node-pipe", "PIPELINE", "50%", "14.34%"],
        ["node-prod", "PRODUCTION", "84.04%", "14.34%"],
        ["node-ver", "VERIFICATION", "50%", "84.23%"],
      ]
    : [
        ["node-spec", "SPECIFICATIONS", "27.03%", "10.53%"],
        ["node-pipe", "PIPELINE", "27.03%", "39.47%"],
        ["node-prod", "PRODUCTION", "27.03%", "68.42%"],
        ["node-ver", "VERIFICATION", "74.32%", "89.47%"],
      ];
  const beside = wide
    ? { tighten: ["26.6%", "27%"], trigger: ["78%", "27%"], harden: ["59.9%", "27%"] }
    : { tighten: ["73%", "18%"], trigger: ["calc(27.03% + 152px)", "calc(68.42% - 32px)"], harden: ["73%", "39.47%"] };
  const markers = kind === "regulates"
    ? `<div data-rm-only class="rm-row"><span class="t-label">1 FAILURE</span><span class="t-label">2 EVIDENCE TO SPEC AND PIPELINE</span><span class="t-label">3 RETRY OK</span></div>`
    : "";
  return board(`
    <div class="diagram-frame">
      <div class="loop-fit">
      <svg viewBox="${view}" class="fill-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          <marker id="mk" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#14f1d9"/>
          </marker>
        </defs>
        ${arrows.map(([id, route, target, edge]) => `<path id="${id}" d="${route}" data-route="${route}" data-target="${target}" data-edge="${edge}" fill="none" stroke="#6b7094" stroke-width="3" marker-end="url(#mk)"/>`).join("")}
        <circle data-el="token" r="${wide ? "8" : "5"}" fill="#14f1d9" cx="0" cy="0"/>
        <circle data-el="pulse" r="${wide ? "8" : "5"}" fill="#ff8fa0" cx="0" cy="0" hidden/>
        <circle data-el="pulse-c" r="${wide ? "8" : "5"}" fill="#ff8fa0" cx="0" cy="0" hidden/>
      </svg>
      ${nodes.map(([id, label, x, y]) => `<div data-el="${id}" class="html-node t-label" style="left:${x};top:${y}">${id === "node-prod" ? `<span data-el="prod-label">PRODUCTION</span>` : label}</div>`).join("")}
      <div data-el="badge-tighten" class="float-chip t-label" style="left:${beside.tighten[0]};top:${beside.tighten[1]}" hidden>TIGHTEN SPEC</div>
      <div data-el="badge-harden" class="float-chip t-label" style="left:${beside.harden[0]};top:${beside.harden[1]}" hidden>HARDEN OUTPUT</div>
      <div data-el="chip-trigger" class="float-chip t-label" style="left:${beside.trigger[0]};top:${beside.trigger[1]}" hidden>TRIGGER CORRECTIONS</div>
      <div data-el="chip-tighten" class="float-chip t-label" style="left:${beside.tighten[0]};top:${beside.tighten[1]}" hidden>TIGHTEN SPECIFICATIONS</div>
      <div data-el="chip-harden" class="float-chip t-label" style="left:${beside.harden[0]};top:${beside.harden[1]}" hidden>HARDEN FUTURE OUTPUT</div>
      </div>
    </div>
    ${markers}
  `);
}

function renderIntent(): string {
  return board(wordCard(`
    <div class="t-display tone-violet">INTENT</div>
    <p class="t-body gloss">the purpose or result held in mind before work begins</p>
  `), "center");
}

function renderHuman(): string {
  return board(`
    <div class="territory">
      <div class="person-lg">${person()}</div>
      ${chip("HUMAN TERRITORY", "chip-violet")}
      <ul class="plain card territory-list">
        <li class="t-body">business problem to solve</li>
        <li class="t-body">user need to meet</li>
        <li class="t-body">outcome that matters</li>
      </ul>
    </div>
  `, "center");
}

function renderAmbiguous(): string {
  return board(`
    <div class="ambiguous">
      <div class="card center">
        <div class="person-lg">${person()}</div>
        ${chip("INTENT", "chip-violet")}
      </div>
      <div class="card center">
        <p class="t-body bubble">too ambiguous to act on</p>
        ${robot(true)}
      </div>
    </div>
  `, "center");
}

function renderSpec(layout: RenderOpts["layout"]): string {
  return board(`
    <div class="${layout === "wide" ? "cols-3" : "stack"} spec-row">
      <div class="center">${person()}${chip("INTENT", "chip-violet")}</div>
      <div class="card card-violet spec-card">
        <div class="t-label">WHAT</div>
        <p class="t-body">what is to be built</p>
        <div class="t-label">CONSTRAINTS</div>
        <p class="t-body">including its constraints</p>
        <div class="t-label">ACCEPTANCE CRITERIA</div>
        <p class="t-body">acceptance criteria</p>
      </div>
      <div class="center">${robot(false)}</div>
    </div>
  `);
}

function renderWrong(): string {
  return board(wordCard(`
    ${chip("SHIP FASTER", "chip-orange")}
    <div class="conveyor-track"></div>
    <div class="cols-2">
      <div class="card center"><div class="t-label">WHAT WAS NEEDED</div><div class="target-ring"></div></div>
      <div class="card center"><div class="miss-ring"></div><div class="t-label">THE WRONG THING</div></div>
    </div>
  `), "center");
}

function renderStages(layout: RenderOpts["layout"]): string {
  const stages = ["SPEC", "PLAN", "BUILD", "TEST", "SCAN", "RELEASE"];
  return board(`
    <div class="t-display tone-orange">Autonomous Pipelines</div>
    <div class="${layout === "wide" ? "stage-row" : "stage-grid"}">
      ${stages.map((label) => chip(label, "chip-orange")).join("")}
    </div>
    <p class="t-body">structured, repeatable, specification to release</p>
  `, "center");
}

function renderLanes(layout: RenderOpts["layout"]): string {
  const stages = layout === "wide"
    ? ["SPEC", "PLAN", "BUILD", "TEST", "SCAN", "RELEASE"]
    : ["SPEC", "BUILD", "RELEASE"];
  return board(`
    <div class="t-label">AUTONOMOUS · CONTINUOUS</div>
    <div class="stage-row">${stages.map((label) => chip(label, "chip-orange")).join("")}</div>
    <div class="t-label">MANUAL ASSEMBLY LINE</div>
    <div class="stage-row is-dim">${stages.map((label) => `<span class="lane">${chip(label)}${person()}</span>`).join("")}</div>
  `);
}

function renderNoAgents(): string {
  return board(wordCard(`
    <div class="banner t-body">Notice what is deliberately missing</div>
    <div class="strike t-display">AI AGENTS</div>
    ${chip("not part of the definition", "chip-red")}
  `), "center");
}

function renderAnyTool(): string {
  const tools = [
    ["tool-llm", "LLM AGENT"],
    ["tool-compiler", "COMPILER"],
    ["tool-analyzer", "STATIC ANALYZER"],
    ["tool-workflow", "WORKFLOW ENGINE"],
  ];
  return board(wordCard(`
    <div class="t-label">STAGE: BUILD</div>
    <div class="chip-row">${tools.map(([id, label]) => `<span data-el="${id}" class="chip">${esc(label)}</span>`).join("")}</div>
    ${chip("IMPLEMENTATION DETAIL")}
  `), "center");
}

function renderToolsChange(): string {
  return board(wordCard(`
    <div class="chip-row">${["TOOLS CHANGE", "EVERY SIX MONTHS"].map((label) => chip(label, "chip-orange")).join("")}</div>
    <div class="banner t-label">SYSTEM PROPERTIES</div>
  `), "center");
}

function renderAutonomy(): string {
  return board(wordCard(`
    <div class="stage-row">${["SPEC", "PLAN", "BUILD", "TEST", "SCAN", "RELEASE"].map((label) => chip(label, "chip-orange")).join("")}</div>
    ${chip("AUTONOMY", "chip-orange")}
    <p class="t-body">Autonomy belongs to the pipeline.</p>
  `), "center");
}

function renderThree(center: string, display: boolean): string {
  const word = display
    ? `<div class="scale-word">${esc(center)}</div>`
    : `<div class="t-body loop-center">${esc(center)}</div>`;
  return board(`
    <div class="loop-square">
      <svg viewBox="0 0 300 300" class="fill-svg" preserveAspectRatio="xMidYMid meet">
        <circle cx="150" cy="150" r="78" fill="none" stroke="#6b7094" stroke-width="3"/>
        <path class="flow-dash" d="M 150 48 A 102 102 0 0 1 242 196" fill="none" stroke="#d8b4fe" stroke-width="3"/>
        <path class="flow-dash" d="M 230 210 A 102 102 0 0 1 70 210" fill="none" stroke="#ff9a5c" stroke-width="3"/>
        <path class="flow-dash" d="M 58 196 A 102 102 0 0 1 150 48" fill="none" stroke="#14f1d9" stroke-width="3"/>
        <circle class="flow-dot" cx="196" cy="78" r="5" fill="#d8b4fe"/>
        <circle class="flow-dot" cx="150" cy="246" r="5" fill="#ff9a5c"/>
        <circle class="flow-dot" cx="104" cy="78" r="5" fill="#14f1d9"/>
      </svg>
      <div class="loop-label t-body" style="left:50%;top:8%">SPECIFICATIONS</div>
      <div class="loop-label t-body" style="left:82%;top:82%">AUTONOMOUS PIPELINES</div>
      <div class="loop-label t-body" style="left:18%;top:82%">VERIFICATION</div>
      <div class="loop-mid">${word}</div>
    </div>
  `, "center");
}

function renderHalf(): string {
  return board(`
    <div class="cols-2">
      <div class="card">
        <div class="t-label">PRE-SHIP HURDLE</div>
        <p class="t-body">Pull request</p>
        <p class="t-body">unit tests passed</p>
        <p class="t-body">integration suites passed</p>
        <p class="t-body">security scans passed</p>
        <div class="chip chip-teal">green checkmark</div>
      </div>
      <div class="card">
        <div data-el="question" class="t-display">?</div>
        <div data-el="half-panel" class="half-copy" hidden>
          <div class="t-label">ONLY HALF THE JOB</div>
        </div>
      </div>
    </div>
  `);
}

function renderVerifyDef(): string {
  return board(wordCard(`
    <div class="t-display tone-teal">VERIFICATION</div>
    <p class="t-body">Confirming, through <span class="teal-word">objective evidence</span>, that specified requirements have been fulfilled.</p>
  `), "center");
}

function renderBoth(): string {
  return board(`
    ${chip("RELEASE", "chip-orange")}
    <div class="cols-2">
      <div class="card center"><div class="t-label">PRE-RELEASE</div><p class="t-body">risk mitigation</p></div>
      <div class="card center"><div class="t-label">POST-RELEASE</div><p class="t-body">production monitoring</p></div>
    </div>
  `, "center");
}

function renderDetect(): string {
  return board(`
    <div class="chain">${chip("PRODUCTION")}<span class="arrow">→</span><span data-el="breach" class="chip chip-red slo-breach">SLO BREACH</span><span class="arrow">→</span>${chip("DETECTED", "chip-teal")}</div>
    <div class="chip-row">
      <span class="chip">LATENCY <span data-el="count-latency">80</span></span>
      <span class="chip">ERROR RATE <span data-el="count-errors">0</span></span>
      <span class="chip">COST <span data-el="count-cost">0</span></span>
    </div>
  `, "center");
}

function renderChart(): string {
  return board(`
    <div class="diagram-frame chart-frame">
      <svg viewBox="0 0 640 300" class="fill-svg" preserveAspectRatio="xMidYMid meet">
        <line x1="40" y1="250" x2="620" y2="250" stroke="#6b7094" stroke-width="3"/>
        <line x1="40" y1="20" x2="40" y2="250" stroke="#6b7094" stroke-width="3"/>
        <path d="M 48 90 H 600" fill="none" stroke="#14f1d9" stroke-width="3"/>
        <path d="M 48 200 H 600" fill="none" stroke="#d8b4fe" stroke-width="3"/>
        <path id="p-throughput" d="M 48 230 C 200 220 320 140 600 40" fill="none" stroke="#ff9a5c" stroke-width="3"/>
      </svg>
    </div>
    <div class="legend">
      <span class="t-body swatch-orange">THROUGHPUT</span>
      <span class="t-body swatch-violet">MANUAL EFFORT</span>
      <span class="t-body swatch-teal">RELIABILITY</span>
      <span class="t-label">TIME</span>
    </div>
  `);
}

function renderBolt(weak: boolean): string {
  return board(`
    <div class="chip">SOFTWARE FACTORY</div>
    <div class="chain">
      ${chip("GEN AI", "chip-orange")}
      <span class="arrow">→</span>
      ${chip(weak ? "VAGUE SPECIFICATIONS" : "SPEC", weak ? "chip-red" : "")}
      <span class="arrow">→</span>
      ${chip(weak ? "BRITTLE PIPELINES" : "BUILD", weak ? "chip-red" : "")}
      <span class="arrow">→</span>
      ${chip(weak ? "WEAK VERIFICATION" : "SHIP", weak ? "chip-red" : "")}
    </div>
  `, "center");
}

function renderFlood(layout: RenderOpts["layout"]): string {
  const count = layout === "tall" ? 8 : 12;
  return board(`
    <div class="people-row">
      ${["babysit", "debug", "clean up"].map((label) => `<div class="card center"><span class="t-label">${esc(label)}</span>${person()}</div>`).join("")}
    </div>
    <div class="flood-grid">
      ${Array.from({ length: count }, (_, index) => `<div class="flood-card t-label">UNVERIFIED ${4200 + index}</div>`).join("")}
    </div>
  `);
}

function renderFactoryCards(): string {
  const cards = [
    ["card-humans", "HUMANS OWN", "intent and specifications", "chip-violet"],
    ["card-pipes", "PIPELINES HANDLE", "the work of delivery", "chip-orange"],
    ["card-verify", "VERIFICATION KEEPS", "the machine honest", "chip-teal"],
  ];
  return board(`
    <div class="t-label">DISCIPLINED · SELF-CORRECTING</div>
    <div class="cols-3">
      ${cards.map(([id, title, body, tone]) => `<div data-el="${id}" class="card ${tone}"><div class="t-label">${title}</div><p class="t-body">${body}</p></div>`).join("")}
    </div>
  `, "center");
}

function renderPlug(): string {
  return board(wordCard(`
    <div class="chip-row">${["LLM AGENT", "COMPILER", "STATIC ANALYZER", "WORKFLOW ENGINE"].map((label) => chip(label)).join("")}</div>
    <div class="t-display">CLOSED LOOP</div>
    <p class="t-body">the factory works with whatever tools you plug into it</p>
  `), "center");
}

function renderFinale(): string {
  return `
    <div class="finale card word-card">
      <div class="t-display">SOFTWARE FACTORY</div>
      <p class="finale-essay">Essay: Your Delivery Pipeline Is a Toaster</p>
      <a class="cta-primary" href="/blog/your-delivery-pipeline-is-a-toaster/">READ THE ESSAY</a>
      <div class="finale-row">
        <button type="button" data-toast-action="replay">REPLAY</button>
        <button type="button" data-toast-action="defs">OPEN TRICK BOOK</button>
        <div class="share-line">
          <button type="button" id="btn-share">SHARE</button>
          <span id="share-status" role="status" aria-live="polite"></span>
        </div>
      </div>
      <input id="share-url" hidden readonly aria-label="Copy this link"/>
    </div>
  `;
}

const RENDERERS: Record<string, (opts: RenderOpts) => string> = {
  title: () => renderTitle(),
  hook: () => renderHook(),
  "ten-people": () => renderTen(),
  "half-cicd": () => renderCicd(),
  "half-agents": () => renderAgents(),
  "miss-point": () => renderMiss(),
  "impl-arch": () => renderMiss(),
  "first-principles": () => renderPrinciples(),
  thesis: () => renderThesis(false),
  "remove-one": () => renderThesis(true),
  foundation: () => renderFoundation(),
  "block-diagram": (opts) => renderBlock(opts.layout),
  "toaster-intro": () => renderThermo("toaster-intro"),
  toaster: () => renderThermo("toaster"),
  thermostat: () => renderThermo("thermostat"),
  "still-a-toaster": () => renderThermo("still-a-toaster"),
  "ships-it": () => renderDelivery(),
  "breaks-prod": () => renderDelivery(),
  regulates: (opts) => renderLoop("regulates", opts.layout),
  "feeds-back": (opts) => renderLoop("evidence", opts.layout),
  intent: () => renderIntent(),
  "human-territory": () => renderHuman(),
  "too-ambiguous": () => renderAmbiguous(),
  specifications: (opts) => renderSpec(opts.layout),
  "wrong-thing": () => renderWrong(),
  "autonomous-pipelines": (opts) => renderStages(opts.layout),
  "manual-vs-auto": (opts) => renderLanes(opts.layout),
  "no-agents": () => renderNoAgents(),
  "any-stage-any-tool": () => renderAnyTool(),
  "tools-change": () => renderToolsChange(),
  autonomy: () => renderAutonomy(),
  "third-pillar": () => renderThree("CLOSED LOOP", false),
  "half-the-job": () => renderHalf(),
  "verification-def": () => renderVerifyDef(),
  "both-sides": () => renderBoth(),
  detect: () => renderDetect(),
  "you-get-scale": () => renderThree("SCALE", true),
  throughput: () => renderChart(),
  "right-now": () => renderBolt(false),
  "drop-in": () => renderBolt(true),
  flood: (opts) => renderFlood(opts.layout),
  "closing-definition": () => renderFactoryCards(),
  "any-tools": () => renderPlug(),
  finale: () => renderFinale(),
};

export function renderBeat(id: number, opts: RenderOpts): string {
  const beat = beatById(id);
  const render = RENDERERS[beat.slug];
  if (!render) {
    throw new Error(`Missing scene ${beat.slug}`);
  }
  return wrap(beat, opts, render(opts));
}
