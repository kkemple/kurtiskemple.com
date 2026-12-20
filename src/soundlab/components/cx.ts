/** Join class names, skipping the ones that are off. No names, no class attribute. */
export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ") || undefined;
