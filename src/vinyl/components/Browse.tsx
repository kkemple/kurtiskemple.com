/**
 * The collection: search and format, three ways to look through it, and a
 * way back when nothing matches.
 */
import { memo, useDeferredValue, useMemo, useRef } from "react";
import type { VinylRecord } from "../data";
import { FORMATS, SORTS, filed, metaLine, type Sort, type View } from "../lib";
import { dig, pull } from "../state/actions";
import { store, useVinyl } from "../state/store";
import { Crate } from "./Crate";
import { Jacket } from "./Jacket";

export function Browse() {
  const view = useVinyl((s) => s.view);
  const empty = useVinyl((s) => s.ids.length === 0);
  const search = useRef<HTMLInputElement>(null);
  return (
    <section className="vnlBrowse" aria-label="The collection">
      <Toolbar search={search} />
      <ViewTabs view={view} />
      <Count />
      {view === "crate" && !empty && <Crate />}
      <ColourWall hidden={view !== "wall" || empty} />
      <RecordList hidden={view !== "list" || empty} />
      <p className="vnlNone" hidden={!empty}>
        No records match.{" "}
        <button
          type="button"
          className="vnlBtn"
          onClick={() => {
            store.dispatch({ type: "clear" });
            search.current?.focus();
          }}
        >
          Clear the search
        </button>
      </p>
    </section>
  );
}

function Toolbar({ search }: { search: React.RefObject<HTMLInputElement | null> }) {
  const q = useVinyl((s) => s.q);
  const fmt = useVinyl((s) => s.fmt);
  const sort = useVinyl((s) => s.sort);
  return (
    <div className="vnlTools">
      <label className="vnlFind">
        <span className="vnlHide">Search records</span>
        <input ref={search} type="search" placeholder="Artist or album" autoComplete="off" value={q} onChange={(e) => store.dispatch({ type: "search", q: e.target.value })} />
      </label>
      <select aria-label="Format" value={fmt} onChange={(e) => store.dispatch({ type: "format", fmt: e.target.value })}>
        {FORMATS.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      <select aria-label="Sort" value={sort} onChange={(e) => store.dispatch({ type: "sort", sort: e.target.value as Sort })}>
        {SORTS.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      <button type="button" className="vnlBtn vnlDig" title="Pull a record at random" onClick={dig}>
        Dig
      </button>
    </div>
  );
}

const VIEWS: [View, string][] = [
  ["crate", "Crate"],
  ["wall", "Colour wall"],
  ["list", "List"],
];

function ViewTabs({ view }: { view: View }) {
  return (
    <div className="vnlTabs" role="group" aria-label="Browse as">
      {VIEWS.map(([v, t]) => (
        <button key={v} type="button" data-view={v} aria-pressed={view === v} onClick={() => store.dispatch({ type: "view", view: v })}>
          {t}
        </button>
      ))}
    </div>
  );
}

function Count() {
  const n = useVinyl((s) => s.ids.length);
  const all = useVinyl((s) => s.R.length);
  return (
    <p className="vnlCount" role="status">
      {n === all ? `${n} records` : `${n} of ${all} records`}
    </p>
  );
}

/** The records that match, as a set, a step behind typing so the wall and list don't hold up the search box. */
function useShown() {
  const ids = useDeferredValue(useVinyl((s) => s.ids));
  return useMemo(() => new Set(ids), [ids]);
}

/** Every sleeve, sorted by colour. */
function ColourWall({ hidden }: { hidden: boolean }) {
  const R = useVinyl((s) => s.R);
  const current = useVinyl((s) => s.current);
  const shown = useShown();
  const order = useMemo(() => R.map((_, i) => i).sort((a, b) => R[a].wall - R[b].wall), [R]);
  return (
    <div className="vnlWall" hidden={hidden}>
      {order.map((i) => (
        <Tile key={i} r={R[i]} i={i} hidden={!shown.has(i)} on={i === current} />
      ))}
    </div>
  );
}

const Tile = memo(function Tile({ r, i, hidden, on }: { r: VinylRecord; i: number; hidden: boolean; on: boolean }) {
  return (
    <button
      type="button"
      className={on ? "vnlTile on" : "vnlTile"}
      hidden={hidden}
      style={{ "--c": r.pal.accent } as React.CSSProperties}
      title={`${r.title} — ${r.artist}`}
      onClick={() => pull(i, true)}
    >
      <Jacket r={r} i={i} />
      <span className="vnlHide">{`${r.title}, ${r.artist}`}</span>
    </button>
  );
});

/** Every record, in filing order. */
function RecordList({ hidden }: { hidden: boolean }) {
  const R = useVinyl((s) => s.R);
  const sort = useVinyl((s) => s.sort);
  const current = useVinyl((s) => s.current);
  const shown = useShown();
  const order = useMemo(() => filed(R, sort), [R, sort]);
  return (
    <ol className="vnlList" hidden={hidden}>
      {order.map((i) => (
        <Row key={i} r={R[i]} i={i} hidden={!shown.has(i)} on={i === current} />
      ))}
    </ol>
  );
}

const Row = memo(function Row({ r, i, hidden, on }: { r: VinylRecord; i: number; hidden: boolean; on: boolean }) {
  return (
    <li className={on ? "on" : undefined} hidden={hidden}>
      <button type="button" onClick={() => pull(i, true)}>
        <span className="vnlListArt">
          <Jacket r={r} i={i} />
        </span>
        <b>{r.title}</b>
        <span>{r.artist}</span>
        <small>{metaLine(r)}</small>
      </button>
    </li>
  );
});
