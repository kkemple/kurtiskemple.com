function repeat(count: number, render: (index: number) => string): string {
  const parts: string[] = [];
  for (let index = 0; index < count; index += 1) {
    parts.push(render(index));
  }
  return parts.join('');
}

function svgThreeNodeLoop({ centerText = '', showLabels = true, sizeClass = 'w-56 h-56 sm:w-72 sm:h-72', compact = false } = {}) {
  return `
    <svg viewBox="0 0 340 300" class="${sizeClass} overflow-visible">
      <defs>
        <marker id="arr-v" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#a855f7" />
        </marker>
        <marker id="arr-o" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#ff6b1a" />
        </marker>
        <marker id="arr-t" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#14f1d9" />
        </marker>
      </defs>

      <path id="arc-vo" d="M 205 68 A 92 92 0 0 1 258 175" fill="none" stroke="#a855f7" stroke-width="3" class="flow-dash" marker-end="url(#arr-v)" />
      <path id="arc-ot" d="M 228 228 A 92 92 0 0 1 112 228" fill="none" stroke="#ff6b1a" stroke-width="3" class="flow-dash" marker-end="url(#arr-o)" />
      <path id="arc-tv" d="M 82 175 A 92 92 0 0 1 135 68" fill="none" stroke="#14f1d9" stroke-width="3" class="flow-dash" marker-end="url(#arr-t)" />

      <circle r="4.5" fill="#a855f7">
        <animateMotion dur="2.2s" repeatCount="indefinite" path="M 205 68 A 92 92 0 0 1 258 175" />
      </circle>
      <circle r="4.5" fill="#ff6b1a">
        <animateMotion dur="2.2s" repeatCount="indefinite" begin="0.7s" path="M 228 228 A 92 92 0 0 1 112 228" />
      </circle>
      <circle r="4.5" fill="#14f1d9">
        <animateMotion dur="2.2s" repeatCount="indefinite" begin="1.4s" path="M 82 175 A 92 92 0 0 1 135 68" />
      </circle>

      <g transform="translate(170, 58)">
        <circle r="28" fill="#1c152e" stroke="#a855f7" stroke-width="3" />
        <rect x="-10" y="-12" width="20" height="24" rx="2" fill="none" stroke="#a855f7" stroke-width="2" />
        <line x1="-5" y1="-5" x2="5" y2="-5" stroke="#a855f7" stroke-width="2" />
        <line x1="-5" y1="0" x2="5" y2="0" stroke="#a855f7" stroke-width="2" />
        <line x1="-5" y1="5" x2="2" y2="5" stroke="#a855f7" stroke-width="2" />
        ${showLabels ? `<text y="-38" text-anchor="middle" fill="#a855f7" font-family="Press Start 2P" font-size="${compact ? 8 : 9}">SPECIFICATIONS</text>` : ''}
      </g>

      <g transform="translate(254, 206)">
        <circle r="28" fill="#2b180e" stroke="#ff6b1a" stroke-width="3" />
        <path d="M -11 -7 L -4 0 L -11 7 M -2 -7 L 5 0 L -2 7 M 7 -7 L 14 0 L 7 7" fill="none" stroke="#ff6b1a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        ${showLabels ? `<text x="36" y="4" text-anchor="start" fill="#ff6b1a" font-family="Press Start 2P" font-size="${compact ? 7.5 : 8.5}">AUTONOMOUS</text><text x="36" y="18" text-anchor="start" fill="#ff6b1a" font-family="Press Start 2P" font-size="${compact ? 7.5 : 8.5}">PIPELINES</text>` : ''}
      </g>

      <g transform="translate(86, 206)">
        <circle r="28" fill="#0d2626" stroke="#14f1d9" stroke-width="3" />
        <path d="M 0 -13 L 11 -8 V 2 C 11 9 6 13 0 16 C -6 13 -11 9 -11 2 V -8 Z" fill="none" stroke="#14f1d9" stroke-width="2" />
        <path d="M -5 1 L -1 5 L 6 -3" fill="none" stroke="#14f1d9" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        ${showLabels ? `<text x="-36" y="8" text-anchor="end" fill="#14f1d9" font-family="Press Start 2P" font-size="${compact ? 7.5 : 8.5}">VERIFICATION</text>` : ''}
      </g>

      ${centerText ? `<text x="170" y="165" text-anchor="middle" fill="#ffffff" font-family="Press Start 2P" font-size="18" class="pulse-glow" style="color:#ff6b1a">${centerText}</text>` : ''}
    </svg>
  `;
}

function svgPerson(color = '#a855f7', size = 'w-6 h-6') {
  return `<svg class="${size} inline-block" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.2">
    <circle cx="12" cy="7" r="4" />
    <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" stroke-linecap="round" />
  </svg>`;
}

function svgRobot(happy = false) {
  return `
    <svg class="w-20 h-24 sm:w-24 sm:h-28" viewBox="0 0 100 120" fill="none">
      <line x1="50" y1="16" x2="50" y2="30" stroke="#9ca3af" stroke-width="3" />
      <circle cx="50" cy="12" r="5" fill="${happy ? '#14f1d9' : '#ff6b1a'}" />
      <rect x="16" y="30" width="68" height="46" rx="12" fill="#181b26" stroke="#d4d4d8" stroke-width="3" />
      ${happy
        ? `<path d="M 32 49 Q 37 43 42 49" stroke="#14f1d9" stroke-width="3" stroke-linecap="round" />
           <path d="M 58 49 Q 63 43 68 49" stroke="#14f1d9" stroke-width="3" stroke-linecap="round" />
           <path d="M 38 61 Q 50 70 62 61" stroke="#14f1d9" stroke-width="3" stroke-linecap="round" />`
        : `<circle cx="37" cy="49" r="5" fill="#e4e4e7" />
           <circle cx="63" cy="49" r="5" fill="#e4e4e7" />
           <line x1="36" y1="63" x2="64" y2="61" stroke="#e4e4e7" stroke-width="3" stroke-linecap="round" />`
      }
      <rect x="28" y="82" width="44" height="30" rx="8" fill="#181b26" stroke="#d4d4d8" stroke-width="3" />
    </svg>
  `;
}

function svgToaster({ state = 'frozen', time = '2:00' } = {}) {
  const isFire = state === 'fire';
  return `
    <div class="flex flex-col items-center">
      <div class="relative w-32 h-24 sm:w-40 sm:h-28 flex items-end justify-center">
        ${isFire ? `
          <div class="absolute top-0 flex gap-1.5 flame-flicker">
            <svg class="w-24 h-12" viewBox="0 0 100 50">
              <path d="M12 48 Q20 10 30 48 Q42 0 54 48 Q66 8 78 48 Q86 22 92 48 Z" fill="#ff2e4c" opacity="0.85"/>
              <path d="M22 48 Q30 18 40 48 Q52 12 62 48 Q72 22 80 48 Z" fill="#ff6b1a"/>
            </svg>
          </div>
        ` : `
          <div class="absolute top-2 flex gap-2">
            <div class="w-9 h-10 rounded-t-lg bg-sky-200/80 border-2 border-sky-400 flex items-center justify-center text-sky-700 text-xs font-bold">❄</div>
            <div class="w-9 h-10 rounded-t-lg bg-sky-200/80 border-2 border-sky-400 flex items-center justify-center text-sky-700 text-xs font-bold">❄</div>
          </div>
        `}
        <div class="relative z-10 w-28 sm:w-36 h-16 sm:h-20 rounded-2xl bg-[#1a1d28] border-3 border-zinc-400 flex items-center justify-center shadow-lg">
          <div class="w-16 h-1.5 bg-zinc-700 rounded-full"></div>
          <div class="absolute -right-3 top-6 w-3 h-4 bg-zinc-400 rounded-r"></div>
        </div>
      </div>
      ${time ? `<div class="mt-2 font-arcade text-base sm:text-xl ${isFire ? 'text-[#ff6b1a]' : 'text-zinc-300'}">${time}</div>` : ''}
    </div>
  `;
}

export function renderBeat(id: number): string {
  switch (id) {
    case 1:
      return `
        <div class="beat-enter text-center flex flex-col items-center gap-3">
          <span class="px-3 py-1 rounded border border-[#14f1d9] text-[#14f1d9] font-arcade text-[9px] sm:text-[10px] tracking-widest">AN EXPLAINER</span>
          <div class="font-zine text-4xl sm:text-6xl md:text-7xl text-white tracking-wider drop-shadow-[4px_4px_0_#a855f7]">
            SOFTWARE FACTORY
          </div>
          <div class="font-mono-tech text-sm sm:text-xl text-zinc-200">
            What a Software Factory Actually Is.
          </div>
          <div class="mt-2 px-3 py-1 rounded-full bg-[#ff6b1a]/20 border border-[#ff6b1a] text-[#ff6b1a] font-arcade text-[8px] sm:text-[10px]">
            YOUR DELIVERY PIPELINE IS A TOASTER
          </div>
        </div>
      `;

    case 2: {
      const stickers = [
        { t: 'MAGIC', c: '#ff6b1a', x: '8%', y: '14%', r: '-8deg', d: '0.05s' },
        { t: 'GAME-CHANGER', c: '#a855f7', x: '42%', y: '6%', r: '3deg', d: '0.12s' },
        { t: 'TRENDING', c: '#71717a', x: '44%', y: '24%', r: '-2deg', d: '0.18s' },
        { t: 'PODCAST', c: '#71717a', x: '16%', y: '34%', r: '4deg', d: '0.24s' },
        { t: 'SELF-DRIVING', c: '#d4d4d8', x: '40%', y: '31%', r: '-7deg', d: '0.30s' },
        { t: 'DISRUPTIVE', c: '#ff6b1a', x: '62%', y: '25%', r: '-4deg', d: '0.36s' },
        { t: 'AI-NATIVE', c: '#a1a1aa', x: '74%', y: '41%', r: '5deg', d: '0.42s' },
        { t: 'ZERO-TOUCH', c: '#14f1d9', x: '10%', y: '50%', r: '4deg', d: '0.48s' },
        { t: 'PARADIGM SHIFT', c: '#a855f7', x: '26%', y: '48%', r: '8deg', d: '0.54s' },
        { t: 'NEXT-GEN', c: '#a855f7', x: '52%', y: '54%', r: '-5deg', d: '0.60s' },
        { t: '10x', c: '#ff6b1a', x: '12%', y: '66%', r: '-10deg', d: '0.66s' },
        { t: 'HYPERSCALE', c: '#e879f9', x: '27%', y: '64%', r: '-4deg', d: '0.72s' },
        { t: 'WHITEPAPER', c: '#71717a', x: '17%', y: '80%', r: '2deg', d: '0.78s' },
        { t: 'THREAD', c: '#71717a', x: '46%', y: '84%', r: '-3deg', d: '0.84s' },
        { t: 'HOT TAKE', c: '#71717a', x: '74%', y: '78%', r: '4deg', d: '0.90s' },
        { t: 'AGENTIC', c: '#a855f7', x: '78%', y: '62%', r: '-6deg', d: '0.96s' }
      ];
      return `
        <div class="beat-enter relative w-full h-full flex items-center justify-center">
          <div class="font-zine text-4xl sm:text-6xl md:text-7xl text-zinc-600/70 tracking-wider select-none">
            "software factory"
          </div>
          ${stickers.map(s => `
            <div class="zine-sticker absolute text-[9px] sm:text-xs md:text-sm whitespace-nowrap"
                 style="color:${s.c}; left:${s.x}; top:${s.y}; --rot:${s.r}; animation-delay:${s.d};">
              ${s.t}
            </div>
          `).join('')}
        </div>
      `;
    }

    case 3:
      return `
        <div class="beat-enter flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-12">
          <div class="flex flex-col items-center gap-2 p-4 rounded-xl bg-[#161926] border-2 border-zinc-700">
            <div class="flex gap-1.5">${repeat(5, () => svgPerson('#ff6b1a', 'w-7 h-7 sm:w-8 sm:h-8'))}</div>
            <div class="flex gap-1.5">${repeat(5, () => svgPerson('#a855f7', 'w-7 h-7 sm:w-8 sm:h-8'))}</div>
            <span class="font-arcade text-[10px] text-zinc-300 mt-1">10 PEOPLE</span>
          </div>
          <div class="font-arcade text-2xl text-[#14f1d9]">→</div>
          <div class="px-5 py-4 rounded-xl bg-[#161926] border-2 border-[#14f1d9] text-center">
            <div class="font-zine text-3xl sm:text-4xl text-white">2 PREDICTABLE ANSWERS</div>
          </div>
        </div>
      `;

    case 4:
      return `
        <div class="beat-enter w-full max-w-3xl flex flex-col items-center gap-4">
          <div class="flex items-center gap-2">
            ${repeat(5, () => svgPerson('#ff6b1a', 'w-6 h-6'))}
            <span class="font-mono-tech text-xs sm:text-sm text-zinc-300 ml-2">"a glorified CI/CD pipeline"</span>
          </div>
          <div class="w-full p-4 rounded-xl bg-[#151824] border-2 border-[#ff6b1a]/70">
            <div class="flex items-center justify-around gap-2 mb-3">
              <div class="px-3 sm:px-5 py-2 rounded-lg bg-[#251812] border-2 border-[#ff6b1a] font-arcade text-[10px] sm:text-xs text-[#ff6b1a]">BUILD</div>
              <span class="text-[#ff6b1a] font-bold">→</span>
              <div class="px-3 sm:px-5 py-2 rounded-lg bg-[#251812] border-2 border-[#ff6b1a] font-arcade text-[10px] sm:text-xs text-[#ff6b1a]">TEST</div>
              <span class="text-[#ff6b1a] font-bold">→</span>
              <div class="px-3 sm:px-5 py-2 rounded-lg bg-[#251812] border-2 border-[#ff6b1a] font-arcade text-[10px] sm:text-xs text-[#ff6b1a]">DEPLOY</div>
            </div>
            <div class="w-full h-3 rounded-full conveyor-track border border-[#ff6b1a]/40"></div>
          </div>
          <div class="flex flex-wrap justify-center gap-2">
            <span class="px-3 py-1 rounded-full bg-[#ff6b1a]/15 border border-[#ff6b1a] text-[#ff6b1a] text-[10px] sm:text-xs">faster builds</span>
            <span class="px-3 py-1 rounded-full bg-[#ff6b1a]/15 border border-[#ff6b1a] text-[#ff6b1a] text-[10px] sm:text-xs">more scripts</span>
            <span class="px-3 py-1 rounded-full bg-[#ff6b1a]/15 border border-[#ff6b1a] text-[#ff6b1a] text-[10px] sm:text-xs">tighter deployment automation</span>
          </div>
        </div>
      `;

    case 5:
      return `
        <div class="beat-enter w-full max-w-4xl grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div class="p-3 rounded-xl bg-[#141722]/60 border border-zinc-700/70 opacity-60 flex flex-col items-center gap-2">
            <span class="text-[10px] text-zinc-400">"a glorified CI/CD pipeline"</span>
            <div class="flex gap-1.5 text-[9px] font-arcade text-[#ff6b1a]">
              <span class="px-2 py-1 border border-[#ff6b1a]/50 rounded">BUILD</span>
              <span class="px-2 py-1 border border-[#ff6b1a]/50 rounded">TEST</span>
              <span class="px-2 py-1 border border-[#ff6b1a]/50 rounded">DEPLOY</span>
            </div>
          </div>
          <div class="p-4 rounded-xl bg-[#181428] border-2 border-[#a855f7] flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-[#a855f7]">"a swarm of AI coding agents"</span>
              <span class="text-xs text-zinc-300">☕ humans</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <div class="grid grid-cols-3 gap-1.5 float-bob">
                ${repeat(6, () => '<div class="w-6 h-6 rounded bg-[#a855f7]/25 border border-[#a855f7] rotate-45"></div>')}
              </div>
              <div class="flex-1 flex flex-col gap-1">
                ${['PR #4212', 'PR #4219', 'PR #4198', 'PR #4191'].map(pr => `
                  <div class="flex items-center justify-between px-2.5 py-1 rounded bg-[#0f111a] border border-[#a855f7]/70 text-[10px] sm:text-xs">
                    <span class="text-violet-200 font-bold">${pr}</span>
                    <span class="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      `;

    case 6:
      return `
        <div class="beat-enter text-center">
          <div class="font-zine text-4xl sm:text-6xl text-white tracking-wider drop-shadow-[4px_4px_0_#ff2e4c]">
            Both answers miss the point.
          </div>
        </div>
      `;

    case 7:
      return `
        <div class="beat-enter flex flex-col items-center gap-5 text-center">
          <div class="font-zine text-3xl sm:text-5xl text-zinc-200">Both answers miss the point.</div>
          <div class="flex items-center gap-3 sm:gap-5 px-5 py-3 rounded-xl bg-[#161926] border-2 border-[#ff6b1a]">
            <span class="font-arcade text-[10px] sm:text-sm text-zinc-300">Conveyor belt</span>
            <span class="font-arcade text-lg sm:text-2xl text-[#ff2e4c]">≠</span>
            <span class="font-arcade text-[10px] sm:text-sm text-[#14f1d9]">Factory</span>
          </div>
        </div>
      `;

    case 8:
      return `
        <div class="beat-enter flex flex-col items-center gap-4 text-center">
          <div class="font-zine text-3xl sm:text-5xl text-zinc-200">Both answers miss the point.</div>
          <div class="flex flex-col gap-2.5 w-full max-w-lg">
            <div class="flex items-center justify-center gap-4 px-4 py-2.5 rounded-xl bg-[#161926] border border-zinc-700 opacity-75">
              <span class="font-arcade text-[9px] sm:text-xs text-zinc-300">Conveyor belt</span>
              <span class="font-arcade text-base text-[#ff2e4c]">≠</span>
              <span class="font-arcade text-[9px] sm:text-xs text-[#14f1d9]">Factory</span>
            </div>
            <div class="flex items-center justify-center gap-4 px-4 py-3 rounded-xl bg-[#1a152a] border-2 border-[#a855f7]">
              <span class="font-arcade text-[9px] sm:text-xs text-zinc-200">Implementation choice</span>
              <span class="font-arcade text-lg text-[#ff2e4c]">≠</span>
              <span class="font-arcade text-[9px] sm:text-xs text-[#a855f7]">Architecture</span>
            </div>
          </div>
        </div>
      `;

    case 9:
      return `
        <div class="beat-enter relative px-8 py-6 sm:px-14 sm:py-10">
          <div class="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-[#14f1d9]"></div>
          <div class="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-[#14f1d9]"></div>
          <div class="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-[#14f1d9]"></div>
          <div class="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-[#14f1d9]"></div>
          <div class="font-arcade text-xl sm:text-3xl md:text-4xl text-white tracking-widest text-center">
            FIRST PRINCIPLES
          </div>
        </div>
      `;

    case 10:
    case 11:
    case 12: {
      const broken = id === 12;
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-3 sm:gap-4">
          <div class="text-[10px] sm:text-xs font-arcade ${broken ? 'text-[#ff2e4c]' : 'text-[#14f1d9]'} tracking-widest">
            CLOSED-LOOP SYSTEM
          </div>
          <div class="relative w-full p-4 sm:p-6 rounded-full border-2 ${broken ? 'border-[#ff2e4c] bg-[#ff2e4c]/5' : 'border-[#14f1d9] bg-[#14f1d9]/5'} flex flex-wrap items-center justify-center gap-2 sm:gap-3 shadow-lg">
            <div class="px-3 sm:px-4 py-2 rounded-full bg-[#a855f7]/20 border-2 border-[#a855f7] font-arcade text-[9px] sm:text-xs text-[#d8b4fe]">
              SPECIFICATIONS
            </div>
            <span class="text-zinc-400 font-bold">+</span>
            <div class="px-3 sm:px-4 py-2 rounded-full bg-[#ff6b1a]/20 border-2 border-[#ff6b1a] font-arcade text-[9px] sm:text-xs text-[#fdba74]">
              AUTONOMOUS PIPELINES
            </div>
            <span class="text-zinc-400 font-bold">+</span>
            <div class="px-3 sm:px-4 py-2 rounded-full border-2 font-arcade text-[9px] sm:text-xs transition-all ${broken ? 'border-dashed border-[#14f1d9]/40 text-[#14f1d9]/40 translate-y-8 opacity-40' : 'bg-[#14f1d9]/20 border-[#14f1d9] text-[#5eead4]'}">
              VERIFICATION
            </div>
          </div>

          <div class="flex items-center gap-2 sm:gap-4 text-xs sm:text-base font-arcade mt-1">
            <span class="text-zinc-200">INTENT</span>
            <span class="px-2 py-0.5 rounded-full border border-[#14f1d9]/60 text-[#14f1d9] text-[9px] font-mono-tech">reliably →</span>
            <span class="text-white">SHIPPABLE SOFTWARE</span>
            <span class="hidden sm:inline px-2 py-0.5 rounded border border-[#ff6b1a] text-[#ff6b1a] text-[9px]">AT SCALE</span>
          </div>

          ${id === 11 ? `<div class="px-4 py-1 rounded-full bg-white/10 border border-white text-white font-arcade text-[10px]">EVERY WORD MATTERS</div>` : ''}
          ${broken ? `<div class="stamp-slam px-5 py-2 rounded-lg border-4 border-[#ff2e4c] bg-[#ff2e4c]/20 text-[#ff2e4c] font-arcade text-sm sm:text-xl tracking-wider">NOT A FACTORY</div>` : ''}
        </div>
      `;
    }

    case 13:
      return `
        <div class="beat-enter flex flex-col items-center gap-4">
          <div class="font-zine text-4xl sm:text-6xl text-white">Closed-loop system</div>
          <div class="flex items-center gap-3 px-6 py-3 rounded-full border-2 border-[#14f1d9] bg-[#14f1d9]/10 pulse-glow text-[#14f1d9]">
            <span class="font-arcade text-xs sm:text-sm">↻ FEEDBACK</span>
          </div>
        </div>
      `;

    case 14:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-3">
          <svg viewBox="0 0 720 220" class="w-full h-auto max-h-56">

            <rect x="20" y="30" width="110" height="46" rx="8" fill="#151824" stroke="#e4e4e7" stroke-width="2.5" />
            <text x="75" y="58" text-anchor="middle" fill="#fff" font-family="Space Mono" font-size="14" font-weight="bold">TARGET</text>
            <line x1="130" y1="53" x2="168" y2="53" stroke="#e4e4e7" stroke-width="2.5" />

            <circle cx="185" cy="53" r="17" fill="#151824" stroke="#e4e4e7" stroke-width="2.5" />
            <text x="185" y="59" text-anchor="middle" fill="#fff" font-family="Space Mono" font-size="18" font-weight="bold">Σ</text>
            <line x1="202" y1="53" x2="240" y2="53" stroke="#e4e4e7" stroke-width="2.5" />

            <rect x="240" y="30" width="130" height="46" rx="8" fill="#151824" stroke="#e4e4e7" stroke-width="2.5" />
            <text x="305" y="58" text-anchor="middle" fill="#fff" font-family="Space Mono" font-size="14" font-weight="bold">CONTROLLER</text>
            <line x1="370" y1="53" x2="420" y2="53" stroke="#e4e4e7" stroke-width="2.5" />

            <rect x="420" y="30" width="130" height="46" rx="8" fill="#2b180e" stroke="#ff6b1a" stroke-width="3" />
            <text x="485" y="58" text-anchor="middle" fill="#ff6b1a" font-family="Space Mono" font-size="14" font-weight="bold">PROCESS</text>
            <line x1="550" y1="53" x2="640" y2="53" stroke="#e4e4e7" stroke-width="2.5" />
            <text x="680" y="58" text-anchor="middle" fill="#fff" font-family="Space Mono" font-size="14" font-weight="bold">OUTPUT</text>

            <path d="M 605 53 V 155 H 445" fill="none" stroke="#14f1d9" stroke-width="3" class="flow-dash" />
            <rect x="335" y="132" width="110" height="44" rx="8" fill="#0d2626" stroke="#14f1d9" stroke-width="2.5" />
            <text x="390" y="159" text-anchor="middle" fill="#14f1d9" font-family="Space Mono" font-size="14" font-weight="bold">SENSOR</text>
            <path d="M 335 155 H 185 V 75" fill="none" stroke="#14f1d9" stroke-width="3" class="flow-dash" />
            <polygon points="185,70 179,82 191,82" fill="#14f1d9" />
          </svg>
          <div class="font-mono-tech text-sm sm:text-lg text-[#14f1d9] font-bold">a process regulated by feedback</div>
        </div>
      `;

    case 15:
    case 16:
    case 17:
    case 18: {
      const showFire = id >= 16;
      const showThermostat = id >= 17;
      const temp = id === 18 ? '20.9°' : '20.4°';
      const timer = id === 16 ? '0:12' : (id >= 17 ? '0:00' : '');
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-3">
          <div class="w-full grid grid-cols-2 gap-4 items-center">

            <div class="flex flex-col items-center gap-1.5 border-r border-zinc-700/70 pr-3">
              ${showFire ? `<span class="px-3 py-0.5 rounded-full border border-[#ff6b1a] text-[#ff6b1a] font-arcade text-[8px] sm:text-[9px]">OPEN LOOP</span>` : ''}
              ${svgToaster({ state: showFire ? 'fire' : 'frozen', time: timer })}
              ${showFire ? `
                <div class="text-[10px] sm:text-xs text-zinc-400">runs 2:00 — no matter what</div>
                <div class="text-xs sm:text-sm font-bold text-[#ff2e4c] uppercase">on fire</div>
              ` : ''}
            </div>

            <div class="flex flex-col items-center gap-2 pl-3 ${showThermostat ? 'opacity-100' : 'opacity-15'}">
              <span class="px-3 py-0.5 rounded-full border border-[#14f1d9] text-[#14f1d9] font-arcade text-[8px] sm:text-[9px]">CLOSED LOOP</span>
              <div class="w-24 h-24 sm:w-32 sm:h-32 rounded-full border-4 border-[#14f1d9] bg-[#0d2626]/60 flex flex-col items-center justify-center shadow-[0_0_20px_rgba(20,241,217,0.25)]">
                <div class="font-arcade text-base sm:text-xl text-white">${temp}</div>
                <div class="text-[9px] sm:text-[10px] text-zinc-300 mt-1">target 21.0°</div>
              </div>
              <div class="flex items-center gap-1 text-[8px] sm:text-[10px] font-mono-tech text-[#14f1d9]">
                <span class="px-1.5 py-0.5 rounded border border-[#14f1d9]">MEASURE</span>→
                <span class="px-1.5 py-0.5 rounded border border-[#14f1d9]">COMPARE</span>→
                <span class="px-1.5 py-0.5 rounded border border-[#14f1d9]">ADJUST</span>
              </div>
            </div>
          </div>
          ${id === 18 ? `<div class="mt-1 px-4 py-1.5 rounded-lg bg-[#ff6b1a]/20 border-2 border-[#ff6b1a] font-arcade text-[9px] sm:text-xs text-white text-center">Most modern software delivery is still a toaster.</div>` : ''}
        </div>
      `;
    }

    case 19:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-4">
          <div class="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            ${['WRITE', 'TEST', 'PUSH'].map(s => `<div class="px-3 sm:px-4 py-2 rounded-lg bg-[#161926] border-2 border-zinc-500 font-arcade text-[9px] sm:text-xs">${s}</div><span class="text-zinc-500">→</span>`).join('')}
            <div class="px-3 sm:px-4 py-2 rounded-lg bg-[#ff2e4c]/20 border-2 border-[#ff2e4c] font-arcade text-[9px] sm:text-xs text-[#ff2e4c] animate-pulse">PROD 💥</div>
          </div>
          <div class="flex flex-wrap justify-center gap-2">
            ${['NullPointer', 'OOM', '500', 'timeout'].map(e => `<span class="px-2.5 py-1 rounded bg-[#ff2e4c]/20 border border-[#ff2e4c] text-[#ff2e4c] text-[10px] sm:text-xs font-bold">! ${e}</span>`).join('')}
          </div>
          <div class="flex items-center gap-3 px-4 py-2 rounded-xl bg-[#181a26] border border-zinc-600">
            <div class="flex gap-1">${repeat(4, () => svgPerson('#ff2e4c', 'w-5 h-5'))}</div>
            <span class="text-xs sm:text-sm text-zinc-200 font-bold">?! humans scramble → <span class="text-[#ff6b1a] underline">manual patch</span></span>
          </div>
        </div>
      `;

    case 20:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-2">
          <div class="font-arcade text-[10px] sm:text-xs text-[#14f1d9] mb-1">A true software factory regulates itself.</div>
          <svg viewBox="0 0 700 200" class="w-full h-auto max-h-52">
            <rect x="20" y="25" width="120" height="48" rx="8" fill="#151824" stroke="#e4e4e7" stroke-width="2" />
            <text x="80" y="54" text-anchor="middle" fill="#fff" font-family="Space Mono" font-size="14" font-weight="bold">WRITE</text>
            <line x1="140" y1="49" x2="195" y2="49" stroke="#71717a" stroke-width="2.5" />

            <rect x="195" y="25" width="120" height="48" rx="8" fill="#151824" stroke="#e4e4e7" stroke-width="2" />
            <text x="255" y="54" text-anchor="middle" fill="#fff" font-family="Space Mono" font-size="14" font-weight="bold">TEST</text>
            <line x1="315" y1="49" x2="370" y2="49" stroke="#71717a" stroke-width="2.5" />

            <rect x="370" y="25" width="120" height="48" rx="8" fill="#151824" stroke="#e4e4e7" stroke-width="2" />
            <text x="430" y="54" text-anchor="middle" fill="#fff" font-family="Space Mono" font-size="14" font-weight="bold">PUSH</text>
            <line x1="490" y1="49" x2="545" y2="49" stroke="#71717a" stroke-width="2.5" />

            <rect x="545" y="25" width="135" height="48" rx="8" fill="#0d2626" stroke="#14f1d9" stroke-width="2.5" />
            <text x="612" y="54" text-anchor="middle" fill="#14f1d9" font-family="Space Mono" font-size="14" font-weight="bold">PRODUCTION</text>

            <path d="M 612 73 C 612 185, 80 185, 80 78" fill="none" stroke="#14f1d9" stroke-width="3.5" class="flow-dash" />
            <polygon points="80,73 74,85 86,85" fill="#14f1d9" />
            <text x="346" y="138" text-anchor="middle" fill="#14f1d9" font-family="Press Start 2P" font-size="11">CONTINUOUS FEEDBACK</text>
          </svg>
        </div>
      `;

    case 21:
      return `
        <div class="beat-enter text-center flex flex-col items-center gap-3">
          <div class="font-zine text-5xl sm:text-7xl text-[#a855f7] drop-shadow-[4px_4px_0_#000]">INTENT</div>
          <div class="text-xs sm:text-lg text-zinc-200 max-w-xl">
            the purpose or result held in mind before work begins
          </div>
        </div>
      `;

    case 22:
      return `
        <div class="beat-enter flex flex-col items-center gap-3 text-center">
          ${svgPerson('#a855f7', 'w-16 h-16 sm:w-20 sm:h-20')}
          <span class="px-4 py-1 rounded-full border-2 border-[#a855f7] bg-[#a855f7]/15 text-[#d8b4fe] font-arcade text-[10px]">HUMAN TERRITORY</span>
          <ul class="text-xs sm:text-sm text-zinc-200 space-y-1 mt-1">
            <li>• business problem to solve</li>
            <li>• user need to meet</li>
            <li>• outcome that matters</li>
          </ul>
        </div>
      `;

    case 23:
      return `
        <div class="beat-enter w-full max-w-3xl flex items-center justify-around gap-4">
          <div class="flex flex-col items-center gap-2">
            ${svgPerson('#a855f7', 'w-14 h-14 sm:w-16 sm:h-16')}
            <span class="px-2.5 py-0.5 rounded-full border border-[#a855f7] text-[#a855f7] font-arcade text-[8px]">INTENT</span>
          </div>
          <div class="text-zinc-500 font-arcade text-sm">? ? ? →</div>
          <div class="flex flex-col items-center gap-1">
            <div class="font-arcade text-base sm:text-xl text-[#ff6b1a] animate-bounce">? ? ?</div>
            ${svgRobot(false)}
            <span class="text-[10px] sm:text-xs text-[#ff6b1a]">too ambiguous to act on reliably</span>
          </div>
        </div>
      `;

    case 24:
      return `
        <div class="beat-enter w-full max-w-4xl flex items-center justify-between gap-2 sm:gap-4">
          <div class="hidden sm:flex flex-col items-center gap-1 shrink-0">
            ${svgPerson('#a855f7', 'w-12 h-12')}
            <span class="text-[9px] font-arcade text-[#a855f7]">INTENT</span>
          </div>
          <span class="hidden sm:inline text-[#a855f7] font-bold">→</span>
          <div class="flex-1 p-3 sm:p-4 rounded-xl bg-[#161326] border-2 border-[#a855f7] shadow-[0_0_25px_rgba(168,85,247,0.3)] text-left text-[10px] sm:text-xs font-mono-tech">
            <div class="text-[#c084fc] font-bold border-b border-[#a855f7]/40 pb-1.5 mb-2">SPEC-042 · checkout retries</div>
            <div class="text-zinc-400 text-[9px] uppercase">WHAT</div>
            <div class="text-white mb-2">Retry failed payments safely.</div>
            <div class="text-zinc-400 text-[9px] uppercase">CONSTRAINTS</div>
            <div class="text-zinc-200 mb-2">– p95 latency &lt; 200 ms<br/>– no PII in logs<br/>– idempotent by order id</div>
            <div class="text-zinc-400 text-[9px] uppercase">ACCEPTANCE CRITERIA</div>
            <div class="text-[#14f1d9]">☑ ≤ 3 retries with backoff &nbsp; ☑ duplicate charges = 0</div>
          </div>
          <span class="hidden sm:inline text-[#14f1d9] font-bold">→</span>
          <div class="hidden sm:flex flex-col items-center shrink-0">
            ${svgRobot(true)}
          </div>
        </div>
      `;

    case 25:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-3">
          <div class="text-xs sm:text-sm text-zinc-400">Without clear specifications...</div>
          <div class="w-full flex items-center justify-between px-4 sm:px-10">
            <div class="px-3 sm:px-4 py-2 rounded-full border-2 border-[#ff6b1a] bg-[#ff6b1a]/15 font-arcade text-[9px] sm:text-xs text-[#ff6b1a]">
              SHIP FASTER
            </div>
            <div class="flex-1 mx-3 sm:mx-6 flex items-center justify-end arrow-shoot">
              <div class="w-full h-1.5 bg-gradient-to-r from-transparent via-[#ff6b1a] to-[#ff6b1a] rounded-full translate-y-8 rotate-6"></div>
            </div>
            <div class="flex flex-col gap-4 items-center">
              <div class="flex flex-col items-center">
                <span class="text-[9px] font-arcade text-emerald-400 mb-1">WHAT WAS NEEDED</span>
                <div class="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-4 border-emerald-400 flex items-center justify-center">
                  <div class="w-6 h-6 sm:w-8 sm:h-8 rounded-full border-4 border-emerald-400"></div>
                </div>
              </div>
              <div class="flex flex-col items-center">
                <div class="w-12 h-12 sm:w-16 sm:h-16 rounded-full border-4 border-[#ff2e4c] flex items-center justify-center bg-[#ff2e4c]/15">
                  <div class="w-6 h-6 sm:w-8 sm:h-8 rounded-full border-4 border-[#ff2e4c] flex items-center justify-center text-[#ff6b1a] font-bold">✕</div>
                </div>
                <span class="text-[9px] font-arcade text-[#ff2e4c] mt-1">THE WRONG THING</span>
              </div>
            </div>
          </div>
          <div class="font-mono-tech text-xs sm:text-base text-[#ff2e4c] font-bold">a faster way to ship the wrong thing.</div>
        </div>
      `;

    case 26: {
      const stages = ['SPEC', 'PLAN', 'BUILD', 'TEST', 'SCAN', 'RELEASE'];
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-4">
          <div class="font-zine text-3xl sm:text-4xl text-[#ff6b1a]">Autonomous Pipelines</div>
          <div class="w-full grid grid-cols-3 sm:grid-cols-6 gap-2">
            ${stages.map(s => `
              <div class="py-3 px-2 rounded-xl bg-[#26160e] border-2 border-[#ff6b1a] text-center font-arcade text-[9px] sm:text-[10px] text-[#ff6b1a] shadow">
                ${s}
              </div>
            `).join('')}
          </div>
          <div class="text-xs sm:text-sm text-zinc-300 tracking-widest">structured · repeatable · spec → release</div>
        </div>
      `;
    }

    case 27: {
      const stages = ['SPEC', 'PLAN', 'BUILD', 'TEST', 'SCAN', 'RELEASE'];
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-3">
          <div class="w-full grid grid-cols-6 gap-1.5 sm:gap-2">
            ${stages.map(s => `<div class="py-2 rounded-lg bg-[#26160e] border-2 border-[#ff6b1a] text-center font-arcade text-[7px] sm:text-[9px] text-[#ff6b1a]">${s}</div>`).join('')}
          </div>
          <div class="font-arcade text-[8px] sm:text-[10px] text-[#ff6b1a] tracking-widest">AUTONOMOUS · CONTINUOUS · ADAPTIVE</div>
          <div class="w-full border-t border-zinc-700/70 my-0.5"></div>
          <div class="w-full grid grid-cols-6 gap-1.5 sm:gap-2 opacity-60">
            ${stages.map(s => `
              <div class="flex flex-col items-center gap-1">
                <div class="w-full py-2 rounded-lg bg-zinc-900 border border-zinc-600 text-center font-arcade text-[7px] sm:text-[9px] text-zinc-400">${s}</div>
                ${svgPerson('#71717a', 'w-5 h-5')}
              </div>
            `).join('')}
          </div>
          <div class="font-arcade text-[8px] sm:text-[10px] text-zinc-500 tracking-widest">MANUAL ASSEMBLY LINE</div>
        </div>
      `;
    }

    case 28:
      return `
        <div class="beat-enter flex flex-col items-center gap-3 text-center">
          <div class="text-xs sm:text-base text-zinc-300">Notice what is deliberately missing:</div>
          <div class="relative font-arcade text-2xl sm:text-4xl text-zinc-500 px-6 py-2">
            AI AGENTS
            <div class="absolute inset-x-0 top-1/2 h-1.5 bg-[#ff2e4c] -rotate-3"></div>
          </div>
          <span class="px-3 py-1 rounded-full border border-[#ff2e4c] text-[#ff2e4c] text-xs font-bold">not part of the definition</span>
        </div>
      `;

    case 29:
      return `
        <div class="beat-enter w-full max-w-3xl flex flex-col items-center gap-4">
          <div class="font-arcade text-xs sm:text-sm text-[#ff6b1a]">STAGE: BUILD</div>
          <div class="flex items-center gap-3 sm:gap-5">
            <span class="text-xs text-zinc-400">input →</span>
            <div class="p-4 rounded-xl bg-[#181b28] border-2 border-[#14f1d9] flex flex-wrap justify-center gap-2 max-w-md">
              <span class="px-2.5 py-1 rounded bg-[#a855f7]/20 border border-[#a855f7] text-[#d8b4fe] text-[10px] sm:text-xs">LLM agent</span>
              <span class="px-2.5 py-1 rounded bg-[#ff6b1a]/20 border border-[#ff6b1a] text-[#fdba74] text-[10px] sm:text-xs">deterministic compiler</span>
              <span class="px-2.5 py-1 rounded bg-[#14f1d9]/20 border border-[#14f1d9] text-[#5eead4] text-[10px] sm:text-xs">static analyzer</span>
              <span class="px-2.5 py-1 rounded bg-white/10 border border-white text-white text-[10px] sm:text-xs">workflow engine</span>
            </div>
            <span class="text-xs text-zinc-400">→ output</span>
          </div>
          <span class="px-3 py-1 rounded border border-zinc-500 text-zinc-300 font-arcade text-[9px]">IMPLEMENTATION DETAIL</span>
        </div>
      `;

    case 30:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-4">
          <div class="text-xs sm:text-sm text-zinc-300">Tools change every six months.</div>
          <div class="w-full flex items-center justify-between text-[9px] sm:text-xs font-mono-tech border-b-2 border-zinc-600 pb-2 px-2">
            <div class="flex flex-col items-center gap-1"><span class="px-2 py-0.5 rounded-full border border-[#a855f7]/60 text-[#a855f7]">TOOL A v1</span><span class="text-zinc-500">0 mo</span></div>
            <div class="flex flex-col items-center gap-1"><span class="px-2 py-0.5 rounded-full border border-[#ff6b1a]/60 text-[#ff6b1a]">TOOL B</span><span class="text-zinc-500">6 mo</span></div>
            <div class="flex flex-col items-center gap-1"><span class="px-2 py-0.5 rounded-full border border-[#14f1d9]/60 text-[#14f1d9]">TOOL A v2</span><span class="text-zinc-500">12 mo</span></div>
            <div class="flex flex-col items-center gap-1 hidden sm:flex"><span class="px-2 py-0.5 rounded-full border border-[#a855f7]/60 text-[#a855f7]">TOOL C</span><span class="text-zinc-500">18 mo</span></div>
            <div class="flex flex-col items-center gap-1 hidden sm:flex"><span class="px-2 py-0.5 rounded-full border border-zinc-500 text-zinc-400">TOOL D</span><span class="text-zinc-500">24 mo</span></div>
            <div class="flex flex-col items-center gap-1"><span class="px-2 py-0.5 rounded-full border-2 border-[#ff6b1a] text-[#ff6b1a] font-bold">TOOL E</span><span class="text-zinc-300">36 mo</span></div>
          </div>
          <div class="w-full py-3 rounded-full bg-[#14f1d9]/15 border-2 border-[#14f1d9] text-center font-arcade text-xs sm:text-base text-[#14f1d9] tracking-widest">
            SYSTEM PROPERTIES
          </div>
          <div class="text-xs text-zinc-400">not the current vendor stack</div>
        </div>
      `;

    case 31:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-4">
          <div class="flex items-center gap-2 text-xs text-zinc-500 line-through">
            a single model <span class="text-[#ff2e4c] font-bold no-underline">✕</span>
          </div>
          <div class="w-full p-3 sm:p-4 rounded-2xl border-2 border-dashed border-[#ff6b1a] bg-[#ff6b1a]/5 grid grid-cols-6 gap-1.5 sm:gap-2">
            ${['SPEC', 'PLAN', 'BUILD', 'TEST', 'SCAN', 'RELEASE'].map(s => `
              <div class="py-2.5 rounded-lg bg-[#26160e] border border-[#ff6b1a] text-center font-arcade text-[7px] sm:text-[9px] text-[#ff6b1a]">${s}</div>
            `).join('')}
          </div>
          <div class="font-arcade text-xs sm:text-sm text-white">Autonomy belongs to the pipeline.</div>
        </div>
      `;

    case 32:
      return `
        <div class="beat-enter flex flex-col items-center gap-1">
          <div class="text-xs sm:text-sm text-[#14f1d9] font-bold">The third pillar closes the loop.</div>
          ${svgThreeNodeLoop({ sizeClass: 'w-56 h-48 sm:w-72 sm:h-60', compact: true })}
        </div>
      `;

    case 33:
    case 34:
      return `
        <div class="beat-enter w-full max-w-4xl grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div class="p-4 rounded-xl bg-[#151824] border border-zinc-700 flex flex-col gap-2">
            <div class="text-[9px] font-arcade text-zinc-400">PRE-SHIP HURDLE</div>
            <div class="font-bold text-white text-sm">Pull Request #2187</div>
            <div class="flex justify-between text-xs"><span class="text-zinc-300">✓ unit tests</span><span class="text-emerald-400">passed</span></div>
            <div class="flex justify-between text-xs"><span class="text-zinc-300">✓ integration suites</span><span class="text-emerald-400">passed</span></div>
            <div class="flex justify-between text-xs"><span class="text-zinc-300">✓ security scans</span><span class="text-emerald-400">passed</span></div>
            <div class="mt-1 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 text-center text-xs font-bold">✓ All checks passed</div>
          </div>
          <div class="p-6 rounded-xl border-2 border-dashed ${id === 34 ? 'border-[#ff2e4c] bg-[#ff2e4c]/10 opacity-100' : 'border-zinc-700 opacity-20'} flex flex-col items-center justify-center gap-2 min-h-[150px]">
            <div class="font-arcade text-4xl text-[#ff2e4c]">?</div>
            <div class="font-arcade text-xs text-[#ff2e4c]">only half the job</div>
          </div>
        </div>
      `;

    case 35:
      return `
        <div class="beat-enter text-center flex flex-col items-center gap-3 max-w-2xl">
          <div class="font-zine text-5xl sm:text-6xl text-[#14f1d9]">VERIFICATION</div>
          <div class="text-sm sm:text-xl text-white leading-relaxed">
            Confirming, through <span class="text-[#14f1d9] font-bold">objective evidence</span>, that specified requirements have been fulfilled.
          </div>
        </div>
      `;

    case 36:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-2">
          <span class="px-3 py-0.5 rounded-full border border-[#ff6b1a] text-[#ff6b1a] font-arcade text-[9px]">RELEASE</span>
          <div class="w-full grid grid-cols-2 gap-4">
            <div class="p-4 sm:p-6 rounded-xl bg-[#0d2626]/50 border-2 border-[#14f1d9] flex flex-col items-center gap-3">
              <div class="font-arcade text-[10px] sm:text-xs text-[#14f1d9]">PRE-RELEASE</div>
              <div class="text-xs text-zinc-200">risk mitigation</div>
              <div class="flex gap-3 text-emerald-400 text-xl font-bold">✓ ✓ ✓ ✓</div>
            </div>
            <div class="p-4 sm:p-6 rounded-xl bg-[#0d2626]/50 border-2 border-[#14f1d9] flex flex-col items-center gap-3">
              <div class="font-arcade text-[10px] sm:text-xs text-[#14f1d9]">POST-RELEASE</div>
              <div class="text-xs text-zinc-200">production monitoring</div>
              <svg class="w-32 h-10" viewBox="0 0 140 40">
                <polyline points="0,20 20,20 28,5 36,35 44,20 65,20 73,5 81,35 89,20 110,20 118,5 126,35 134,20 140,20" fill="none" stroke="#14f1d9" stroke-width="2.5" />
              </svg>
            </div>
          </div>
        </div>
      `;

    case 37:
    case 38: {
      const feedsBack = id === 38;
      return `
        <div class="beat-enter w-full max-w-4xl grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div class="p-3.5 rounded-xl bg-[#151824] border-2 border-[#ff2e4c]/70 text-left space-y-2 text-[10px] sm:text-xs">
            <div class="flex items-center justify-between border-b border-zinc-700 pb-1">
              <span class="font-bold text-white">production checkout-service</span>
              <span class="text-[#ff2e4c] font-arcade text-[8px]">SLO BREACH</span>
            </div>
            <div class="flex gap-1.5 text-[9px] text-[#14f1d9]">
              <span>observability</span>·<span>error tracking</span>·<span>telemetry</span>
            </div>
            <div class="space-y-1 font-mono-tech">
              <div class="flex justify-between text-[#ff2e4c]"><span>TypeError: undefined "id"</span><span class="font-bold">${feedsBack ? 'x686' : 'x456'}</span></div>
              <div class="flex justify-between text-[#ff6b1a]"><span>Timeout: payments-api</span><span class="font-bold">${feedsBack ? 'x1230' : 'x770'}</span></div>
              <div class="flex justify-between text-[#ff2e4c]"><span>RetryStorm: order 77f3</span><span class="font-bold">${feedsBack ? 'x1752' : 'x1062'}</span></div>
            </div>
          </div>

          ${feedsBack ? `
            <div class="p-4 rounded-xl bg-[#0d2626]/60 border-2 border-[#14f1d9] flex flex-col gap-2">
              <div class="font-arcade text-[10px] text-[#14f1d9]">↻ EVIDENCE FEEDS BACK</div>
              <div class="px-3 py-1.5 rounded bg-black/40 border-l-4 border-[#ff6b1a] text-xs text-white">→ trigger corrections</div>
              <div class="px-3 py-1.5 rounded bg-black/40 border-l-4 border-[#a855f7] text-xs text-white">→ tighten specifications</div>
              <div class="px-3 py-1.5 rounded bg-black/40 border-l-4 border-[#14f1d9] text-xs text-white">→ harden future output</div>
            </div>
          ` : `
            <div class="flex flex-col items-center justify-center gap-2 p-4 rounded-xl bg-[#151824]/60 border border-zinc-700">
              <div class="text-2xl animate-pulse">💤</div>
              ${svgPerson('#71717a', 'w-12 h-12')}
              <span class="font-arcade text-[9px] text-zinc-400">ON-CALL WAITING...</span>
            </div>
          `}
        </div>
      `;
    }

    case 39:
      return `
        <div class="beat-enter flex items-center justify-center">
          ${svgThreeNodeLoop({ centerText: 'SCALE', sizeClass: 'w-60 h-52 sm:w-80 sm:h-64', compact: true })}
        </div>
      `;

    case 40:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-3">
          <div class="flex items-center gap-2 text-xs sm:text-sm">
            <span class="line-through text-zinc-500 decoration-[#ff2e4c] decoration-2 font-mono-tech">16,847,649 lines of code</span>
            <span class="px-2 py-0.5 rounded border border-[#ff2e4c] text-[#ff2e4c] text-[9px] font-arcade">SHALLOW</span>
          </div>
          <div class="w-full max-w-2xl p-3 rounded-xl bg-[#141722] border border-zinc-700">
            <svg viewBox="0 0 460 155" class="w-full h-auto max-h-40">
              <line x1="30" y1="130" x2="440" y2="130" stroke="#52525b" stroke-width="2" />
              <line x1="30" y1="15" x2="30" y2="130" stroke="#52525b" stroke-width="2" />

              <path d="M 35 35 Q 150 28 260 36 T 430 32" fill="none" stroke="#14f1d9" stroke-width="3" />

              <path d="M 35 120 Q 190 95 430 22" fill="none" stroke="#ff6b1a" stroke-width="3.5" />

              <line x1="35" y1="108" x2="430" y2="104" stroke="#a855f7" stroke-width="3" />

              <text x="45" y="18" fill="#ff6b1a" font-family="Space Mono" font-size="11" font-weight="bold">— throughput</text>
              <text x="160" y="18" fill="#a855f7" font-family="Space Mono" font-size="11" font-weight="bold">— manual effort</text>
              <text x="295" y="18" fill="#14f1d9" font-family="Space Mono" font-size="11" font-weight="bold">— reliability</text>
              <text x="415" y="148" fill="#a1a1aa" font-family="Space Mono" font-size="10">time →</text>
            </svg>
          </div>
        </div>
      `;

    case 41:
    case 42:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-3">
          <div class="px-4 py-1 rounded border border-zinc-500 text-zinc-300 font-arcade text-[10px] -rotate-2">"SOFTWARE FACTORY"</div>
          <div class="w-full flex items-center justify-center gap-1.5 sm:gap-2">
            <div class="px-3 sm:px-4 py-3 rounded-r-lg bg-[#ff6b1a]/25 border-2 border-[#ff6b1a] font-arcade text-[10px] sm:text-xs text-[#ff6b1a]">
              GEN AI ⫸
            </div>
            <div class="px-2.5 sm:px-4 py-2.5 rounded-lg border-2 border-dashed border-zinc-500 text-zinc-400 font-arcade text-[8px] sm:text-[10px]">SPEC?</div>
            <div class="px-2.5 sm:px-4 py-2.5 rounded-lg border-2 border-zinc-600 bg-zinc-900 text-zinc-400 font-arcade text-[8px] sm:text-[10px] relative">
              BUILD<span class="absolute inset-x-0 top-1/2 h-0.5 bg-[#ff2e4c] rotate-12"></span>
            </div>
            <div class="px-2.5 sm:px-4 py-2.5 rounded-lg border-2 border-zinc-600 bg-zinc-900 text-zinc-400 font-arcade text-[8px] sm:text-[10px] relative">
              TEST<span class="absolute inset-x-0 top-1/2 h-0.5 bg-[#ff2e4c] -rotate-12"></span>
            </div>
            <div class="px-2.5 sm:px-4 py-2.5 rounded-lg border-2 border-zinc-600 bg-zinc-900 text-zinc-400 font-arcade text-[8px] sm:text-[10px]">SHIP</div>
          </div>
          ${id === 42 ? `
            <div class="flex flex-wrap justify-center gap-2 mt-1">
              <span class="px-2.5 py-0.5 rounded-full border border-[#ff2e4c] text-[#ff2e4c] text-[10px]">vague specifications</span>
              <span class="px-2.5 py-0.5 rounded-full border border-[#ff2e4c] text-[#ff2e4c] text-[10px]">brittle pipelines</span>
              <span class="px-2.5 py-0.5 rounded-full border border-[#ff2e4c] text-[#ff2e4c] text-[10px]">weak verification</span>
            </div>
            <div class="relative font-arcade text-xl sm:text-2xl text-zinc-300 mt-1">
              leverage
              <div class="absolute inset-x-0 top-1/2 h-1 bg-[#ff2e4c]"></div>
            </div>
          ` : ''}
        </div>
      `;

    case 43:
      return `
        <div class="beat-enter relative w-full h-full flex flex-col items-center justify-between py-2 overflow-hidden">
          <div class="relative z-20 flex items-center justify-around w-full max-w-2xl">
            ${['babysit', 'debug', 'clean up'].map(label => `
              <div class="flex flex-col items-center gap-1 bg-black/80 px-3 py-1.5 rounded-xl border border-[#ff2e4c]">
                <span class="text-[9px] sm:text-[10px] font-arcade text-[#ff2e4c]">${label}</span>
                ${svgPerson('#ffffff', 'w-7 h-7')}
              </div>
            `).join('')}
          </div>
          <div class="relative z-10 w-full flex flex-wrap justify-center gap-1.5 px-2">
            ${repeat(18, (i) => `
              <div class="flood-card px-2 py-1 rounded bg-[#181520] border border-[#ff2e4c] text-[#ff2e4c] text-[8px] sm:text-[9px] font-mono-tech"
                   style="--rot:${((i % 5) - 2) * 5}deg; animation-delay:${i * 0.04}s;">
                UNVERIFIED #${4200 + i}
              </div>
            `)}
          </div>
          <div class="relative z-20 px-4 py-1 rounded bg-black/85 border border-[#ff2e4c] text-[#ff2e4c] font-arcade text-[9px] sm:text-xs">
            AN UNMANAGEABLE FLOOD OF UNVERIFIED SOFTWARE
          </div>
        </div>
      `;

    case 44:
      return `
        <div class="beat-enter flex flex-col items-center gap-4 text-center">
          <div class="font-arcade text-xs sm:text-sm text-zinc-300">A software factory is not...</div>
          <div class="flex flex-col gap-3">
            <div class="px-5 py-2.5 rounded-xl bg-[#161926] border border-zinc-700 text-zinc-400 line-through decoration-[#ff2e4c] decoration-2 text-sm sm:text-lg">
              a magic box that replaces engineers
            </div>
            <div class="px-5 py-2.5 rounded-xl bg-[#161926] border border-zinc-700 text-zinc-400 line-through decoration-[#ff2e4c] decoration-2 text-sm sm:text-lg">
              a rebrand of DevOps
            </div>
          </div>
        </div>
      `;

    case 45:
    case 46:
      return `
        <div class="beat-enter w-full max-w-4xl flex flex-col items-center gap-3">
          <div class="font-arcade text-[9px] sm:text-xs text-[#14f1d9] tracking-widest">DISCIPLINED · SELF-CORRECTING</div>
          <div class="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div class="p-3 rounded-xl bg-[#a855f7]/15 border-2 border-[#a855f7] text-center">
              <div class="font-arcade text-[9px] text-[#a855f7] mb-1">HUMANS OWN</div>
              <div class="text-xs text-white">intent + specifications</div>
            </div>
            <div class="p-3 rounded-xl bg-[#ff6b1a]/15 border-2 border-[#ff6b1a] text-center">
              <div class="font-arcade text-[9px] text-[#ff6b1a] mb-1">PIPELINES HANDLE</div>
              <div class="text-xs text-white">the work of delivery</div>
            </div>
            <div class="p-3 rounded-xl bg-[#14f1d9]/15 border-2 border-[#14f1d9] text-center">
              <div class="font-arcade text-[9px] text-[#14f1d9] mb-1">VERIFICATION KEEPS</div>
              <div class="text-xs text-white">the machine honest</div>
            </div>
          </div>
          ${id === 46 ? `
            <div class="px-4 py-1.5 rounded-full bg-white/10 border border-[#14f1d9] text-[#14f1d9] font-arcade text-[9px] sm:text-[10px]">
              PLUG IN ANY TOOL — THE LOOP KEEPS RUNNING
            </div>
          ` : ''}
        </div>
      `;

    case 47:
      return `
        <div class="beat-enter flex flex-col items-center gap-3 text-center">
          ${svgThreeNodeLoop({ sizeClass: 'w-44 h-36 sm:w-52 sm:h-44', showLabels: false })}
          <div class="font-zine text-4xl sm:text-6xl text-white tracking-wider drop-shadow-[4px_4px_0_#14f1d9]">
            The factory will actually work.
          </div>
          <div class="flex gap-2 mt-1">
            <button type="button" data-toast-action="defs" class="arcade-btn active-violet px-3 py-1.5 rounded-lg font-arcade text-[9px]">
              OPEN TRICK BOOK
            </button>
            <button type="button" data-toast-action="replay" class="arcade-btn active-orange px-3 py-1.5 rounded-lg font-arcade text-[9px]">
              ↻ REPLAY
            </button>
          </div>
        </div>
      `;

    default:
      return '';
  }
}
