import type { Element, Root } from "hast";

const OWN_SITE = /^https?:\/\/(www\.)?kurtiskemple\.com(\/|$)/;

function visit(parent: Root | Element) {
  for (const child of parent.children) {
    if (child.type !== "element") continue;
    const href = child.properties?.href;
    if (child.tagName === "a" && typeof href === "string" && /^https?:/.test(href) && !OWN_SITE.test(href)) {
      child.properties.target = "_blank";
      child.properties.rel = ["noopener"];
    }
    visit(child);
  }
}

/** Links out of the site open in a new tab, so the desktop stays where it is. */
export function rehypeExternalLinks() {
  return (tree: Root) => visit(tree);
}
