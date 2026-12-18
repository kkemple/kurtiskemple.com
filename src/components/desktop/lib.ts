/** Formatting shared by the desktop's components. */
export const pad = (n: number) => String(n).padStart(2, "0");

/** A post's date as the desktop shows it ("Mar 4, 2025"). */
export const postDate = (iso: string, month: "short" | "long" = "short") =>
  new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month, day: "numeric", year: "numeric" });
