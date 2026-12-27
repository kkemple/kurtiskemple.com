/** The three ways to look at the photographs. Each has an address (src/desktop/routes.ts). */
export type PhotoMode = "grid" | "table" | "map";

export const photoViews: readonly { mode: PhotoMode; code: string; name: string }[] = [
  { mode: "grid", code: "gallery", name: "Grid" },
  { mode: "table", code: "photoTable", name: "Table" },
  { mode: "map", code: "photoMap", name: "Map" },
];

export const photoMode = (code: string): PhotoMode | undefined => photoViews.find((view) => view.code === code)?.mode;
