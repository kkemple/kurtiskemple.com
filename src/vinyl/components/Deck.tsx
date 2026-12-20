/**
 * The turntable: the platter and its record, the tonearm, the sleeve, and the
 * controls under them.
 */
import { memo, useCallback, useMemo, useRef } from "react";
import type { VinylRecord } from "../data";
import { usePaint, useSpin } from "../hooks";
import { ARM, PIVOT, PLAY_LABEL, armAt, clockText, discFace, discRadius, labelRadius, metaLine, rpmText } from "../lib";
import { lift, skip, toggle } from "../state/actions";
import { places } from "../state/places";
import { progress, store, useVinyl } from "../state/store";
import { NextIcon, PrevIcon, StopIcon } from "./Icons";
import { Jacket } from "./Jacket";

export function Deck() {
  const R = useVinyl((s) => s.R);
  const current = useVinyl((s) => s.current);
  const r = R[current];
  return (
    <section className="vnlDeck" aria-label="Turntable">
      <Turntable r={r} i={current} />
      <FlipButton />
      <Info r={r} />
      <Transport />
      <ProgressBar />
      <Status />
      <SpotifySlot r={r} />
    </section>
  );
}

function Turntable({ r, i }: { r: VinylRecord; i: number }) {
  const R0 = discRadius(r);
  const stage = useCallback((el: HTMLDivElement | null) => {
    places.stage = el;
  }, []);
  const style = { "--r": R0, "--lab": labelRadius(r) / R0, "--accent": r.pal.accent } as React.CSSProperties;
  return (
    <div className="vnlStage" ref={stage} style={style}>
      <div className="vnlPlinth" />
      <div className="vnlMat" />
      <Platter r={r} i={i} />
      <div className="vnlSheen" />
      <Sleeve r={r} i={i} />
      <Tonearm r={r} />
    </div>
  );
}

const Platter = memo(function Platter({ r, i }: { r: VinylRecord; i: number }) {
  const phase = useVinyl((s) => s.phase);
  const disc = useRef<HTMLDivElement>(null);
  useSpin(disc, phase === "dropping" || phase === "playing" || phase === "runout", r.press.rpm === 45 ? 1333 : 1800, i);
  const face = useMemo(() => discFace(r), [r]);
  const cls = ["vnlDisc", r.press.picture && r.cover ? "picture" : "", r.press.finish === "clear" ? "clear" : ""].filter(Boolean).join(" ");
  return (
    <div className={cls} ref={disc}>
      <div className="vnlFace" style={{ background: face }} />
      <div className="vnlGrooves" />
      <div className="vnlLabel" style={{ "--label": r.pal.label, "--labelInk": r.pal.labelInk } as React.CSSProperties}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <defs>
            <path id="vnlRing" d="M50,50 m-35,0 a35,35 0 1,1 70,0 a35,35 0 1,1 -70,0" />
          </defs>
          <text className="vnlRingText">
            <textPath href="#vnlRing">{`${r.artist} · ${r.title} · `.toUpperCase().slice(0, 64)}</textPath>
          </text>
          <text className="vnlSpeed" x="50" y="72" textAnchor="middle">
            {rpmText(r)}
          </text>
        </svg>
        <i />
      </div>
    </div>
  );
});

const Sleeve = memo(function Sleeve({ r, i }: { r: VinylRecord; i: number }) {
  const flipped = useVinyl((s) => s.flipped);
  const onClick = (e: React.MouseEvent) => {
    if (!(e.target as Element).closest("a")) store.dispatch({ type: "flip" });
  };
  return (
    <div className={flipped ? "vnlSleeve flipped" : "vnlSleeve"} onClick={onClick}>
      <div className="vnlSide vnlFront">
        <Jacket r={r} i={i} loading="eager" priority="high" />
      </div>
      <div className="vnlSide vnlBack">
        <div className="vnlBackIn" style={{ "--c": r.pal.accent } as React.CSSProperties}>
          <b>{r.title}</b>
          <span>{r.artist}</span>
          <dl>
            <dt>Pressing</dt>
            <dd>{r.detail || r.format}</dd>
            {r.year ? (
              <>
                <dt>Year</dt>
                <dd>{r.year}</dd>
              </>
            ) : null}
          </dl>
          <p className="vnlRefs">
            {r.discogs && (
              <a href={r.discogs} target="_blank" rel="noopener">
                Discogs ↗
              </a>
            )}
            {r.spotify && (
              <a href={`https://open.spotify.com/album/${r.spotify}`} target="_blank" rel="noopener">
                Spotify ↗
              </a>
            )}
          </p>
        </div>
      </div>
    </div>
  );
});

/** The arm rests off the record while idle, and follows the preview from the lead-in to the run-out. */
function Tonearm({ r }: { r: VinylRecord }) {
  const phase = useVinyl((s) => s.phase);
  const arm = useRef<SVGGElement>(null);
  const idle = phase === "idle";
  usePaint(
    progress,
    (p) => {
      if (arm.current) arm.current.style.transform = `rotate(${(idle ? 0 : armAt(r, p)).toFixed(2)}deg)`;
    },
    [idle, r],
  );
  return (
    <svg className="vnlArm" viewBox="0 0 100 62.5" aria-hidden="true">
      <circle className="vnlArmBase" cx={PIVOT[0]} cy={PIVOT[1]} r="4.6" />
      <circle className="vnlArmRest" cx={PIVOT[0]} cy={PIVOT[1] + ARM - 1} r="1.4" />
      <g className={phase === "playing" || phase === "paused" ? "vnlArmG tracking" : "vnlArmG"} ref={arm}>
        <rect className="vnlWeight" x={PIVOT[0] - 2.4} y={PIVOT[1] - 6.5} width="4.8" height="5" rx="1" />
        <line className="vnlTube" x1={PIVOT[0]} y1={PIVOT[1]} x2={PIVOT[0]} y2={PIVOT[1] + ARM - 5} />
        <rect className="vnlHead" x={PIVOT[0] - 1.9} y={PIVOT[1] + ARM - 5.5} width="3.8" height="6" rx=".7" />
        <circle className="vnlPivotCap" cx={PIVOT[0]} cy={PIVOT[1]} r="1.8" />
      </g>
    </svg>
  );
}

function FlipButton() {
  const flipped = useVinyl((s) => s.flipped);
  return (
    <button type="button" className="vnlFlip" aria-pressed={flipped} onClick={() => store.dispatch({ type: "flip" })}>
      Flip the sleeve
    </button>
  );
}

const Info = memo(function Info({ r }: { r: VinylRecord }) {
  const tags = [r.press.rpm === 45 ? "45 RPM" : "", ...r.tags.filter((t) => t !== "45 RPM")].filter(Boolean);
  return (
    <div className="vnlInfo">
      <p className="vnlArtist">{r.artist}</p>
      <h3 className="vnlTitle">{r.title}</h3>
      <p className="vnlMeta">{metaLine(r)}</p>
      <ul className="vnlTags">
        {tags.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  );
});

function Transport() {
  const phase = useVinyl((s) => s.phase);
  return (
    <div className="vnlTransport">
      <button type="button" className="vnlKey vnlPrev" aria-label="Previous record" title="Previous record" onClick={() => skip(-1)}>
        <PrevIcon />
      </button>
      <button type="button" className="vnlBtn vnlPlay" data-state={phase} aria-busy={phase === "dropping"} onClick={toggle}>
        <span className="vnlPlayIcon" aria-hidden="true" />
        <span className="vnlPlayText">{PLAY_LABEL[phase]}</span>
      </button>
      <button type="button" className="vnlKey vnlNext" aria-label="Next record" title="Next record" onClick={() => skip(1)}>
        <NextIcon />
      </button>
      <button type="button" className="vnlKey vnlLift" aria-label="Lift the needle" title="Lift the needle" disabled={phase === "idle"} onClick={() => lift()}>
        <StopIcon />
      </button>
      <Clock className="vnlTime" />
    </div>
  );
}

/** The preview's time: its length while idle, else how far in and how long. */
export function Clock({ className, always = false }: { className: string; always?: boolean }) {
  const idle = useVinyl((s) => s.phase === "idle");
  const duration = useVinyl((s) => s.duration);
  const el = useRef<HTMLSpanElement>(null);
  usePaint(
    progress,
    (p) => {
      if (!el.current) return;
      const at = clockText(Math.min(1, p) * duration),
        all = clockText(duration);
      el.current.textContent = idle && !always ? all : `${at} / ${all}`;
    },
    [idle, duration, always],
  );
  return <span className={className} aria-hidden="true" ref={el} />;
}

/** A bar that fills with the preview. */
export function Bar({ className }: { className: string }) {
  const el = useRef<HTMLElement>(null);
  usePaint(
    progress,
    (p) => {
      if (el.current) el.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p)).toFixed(4)})`;
    },
    [],
  );
  return (
    <div className={className} aria-hidden="true">
      <i ref={el} />
    </div>
  );
}

const ProgressBar = () => <Bar className="vnlBar" />;

function Status() {
  const status = useVinyl((s) => s.status);
  return (
    <p className="vnlStatus" role="status">
      {status}
    </p>
  );
}

function SpotifySlot({ r }: { r: VinylRecord }) {
  const failed = useVinyl((s) => s.failed);
  const surface = useVinyl((s) => s.stream === "surface");
  const ref = useCallback((el: HTMLDivElement | null) => {
    places.deckSlot = el;
  }, []);
  const note = !r.spotify
    ? "This record isn’t on Spotify. Play gives you the surface noise; the sleeve’s back links to Discogs."
    : failed || surface
      ? "Spotify’s player didn’t load. Play gives you the surface noise; the sleeve’s back links to the album."
      : "Loading Spotify’s player…";
  return (
    <div className={!r.spotify || failed || surface ? "vnlSlot empty" : "vnlSlot"} ref={ref}>
      <p>{note}</p>
    </div>
  );
}
