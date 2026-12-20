/** The computer keys that play the pads and hold the effects, by KeyboardEvent.code. */
export const PAD_KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyA", "KeyS", "KeyD", "KeyF", "KeyZ", "KeyX", "KeyC", "KeyV"];
export const FX_KEYS = ["Digit7", "Digit8", "Digit9", "Digit0", "KeyU", "KeyI", "KeyO", "KeyP"];
/** The key as printed on the keycap. */
export const keyLabel = (code: string) => code.replace(/^(Key|Digit)/, "");

/** Join class names, skipping the ones that are off. */
export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");
