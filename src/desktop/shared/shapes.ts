/**
 * A drawing is a list of SVG shapes. Astro renders a list as elements in the
 * page; the desktop redraws by updating those same elements in place.
 */
export interface Shape {
  el: "path" | "circle" | "text" | "rect";
  a: Record<string, string | number>;
  text?: string;
}

/** Bring the children of `group` in line with `shapes`, reusing what is there. */
export function drawShapes(group: Element, shapes: Shape[]) {
  const ns = "http://www.w3.org/2000/svg";
  shapes.forEach((shape, i) => {
    let node = group.children[i];
    if (!node || node.localName !== shape.el) {
      const fresh = group.ownerDocument.createElementNS(ns, shape.el);
      if (node) node.replaceWith(fresh);
      else group.append(fresh);
      node = fresh;
    }
    for (const name of node.getAttributeNames()) if (!(name in shape.a)) node.removeAttribute(name);
    for (const [name, value] of Object.entries(shape.a)) {
      const text = String(value);
      if (node.getAttribute(name) !== text) node.setAttribute(name, text);
    }
    if (shape.el === "text" && node.textContent !== (shape.text ?? "")) node.textContent = shape.text ?? "";
  });
  while (group.children.length > shapes.length) group.lastElementChild!.remove();
}
