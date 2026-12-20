import { memo } from "react";
import type { VinylRecord } from "../data";

interface Props {
  r: VinylRecord;
  i: number;
  /** How the image loads: lazy below the fold, eager where it shows at once. */
  loading?: "lazy" | "eager";
  priority?: "high" | "low" | "auto";
}

/** A record's sleeve: its cover, or a plain printed one when there's no picture. */
export const Jacket = memo(function Jacket({ r, i, loading = "lazy", priority = "auto" }: Props) {
  if (r.cover) return <img src={r.cover} alt="" width={600} height={600} loading={loading} fetchPriority={priority} decoding="async" draggable={false} />;
  return (
    <span className="vnlPlain" style={{ "--paper": r.pal.base } as React.CSSProperties}>
      <b>{r.title}</b>
      <small>{r.artist}</small>
      <i data-n={i % 5} />
    </span>
  );
});
