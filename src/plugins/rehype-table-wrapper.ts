import type { Element, Root } from "hast";

function isElement(node: { type: string }): node is Element {
  return node.type === "element";
}

function wrapTables(parent: Root | Element) {
  for (let index = 0; index < parent.children.length; index++) {
    const child = parent.children[index];
    if (!child || !isElement(child)) continue;

    if (child.tagName === "table") {
      const wrapper: Element = {
        type: "element",
        tagName: "div",
        properties: {
          className: ["overflow-x-auto", "mb-6"],
        },
        children: [child],
      };
      parent.children[index] = wrapper;
      continue;
    }

    wrapTables(child);
  }
}

export function rehypeTableWrapper() {
  return (tree: Root) => {
    wrapTables(tree);
  };
}
