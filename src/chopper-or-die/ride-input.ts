import type { Session } from "./game";
import type { ControlKey } from "./types";
import { tuning } from "./feel-tuning";

type Direction = Exclude<ControlKey, "whip" | "space">;

export function createRideInput() {
  return {
    /** Each key or finger holding a direction, oldest press first. */
    held: new Map<string, Direction>(),
    /** Game time a tapped wheelie lasts until, and a whip press stays good. */
    wheelieUntilS: -Infinity,
    whipUntilS: -Infinity,
  };
}

/** Drop every held control and pending press. `actionsOnly` keeps the
 * directions, so you can steer as soon as a hit wears off. */
export function clearRideInput(s: Session, actionsOnly = false): void {
  if (!actionsOnly) {
    s.rideInput.held.clear();
    s.keys.up = s.keys.down = s.keys.left = s.keys.right = false;
  }
  s.rideInput.wheelieUntilS = s.rideInput.whipUntilS = -Infinity;
  s.spacePressed = s.keys.space = s.keys.whip = false;
}

export function control(
  s: Session,
  key: ControlKey,
  source: string,
  down: boolean,
  repeat = false,
): void {
  const { keys, game, player, rideInput } = s;
  const live = game.mode === "playing" && game.health > 0;
  if (key !== "space" && key !== "whip") {
    const held = rideInput.held;
    if (down) {
      if (!live || repeat || held.get(source) === key) return;
      held.delete(source);
      held.set(source, key);
    } else if (held.get(source) === key) held.delete(source);
    else return;

    // Map insertion order resolves both axes. Releasing an alias cannot
    // clear another key or another finger that is still physically down.
    keys.up = keys.down = keys.left = keys.right = false;
    for (const dir of held.values()) {
      if (dir === "up" || dir === "down") {
        keys.up = dir === "up";
        keys.down = dir === "down";
      } else {
        keys.left = dir === "left";
        keys.right = dir === "right";
      }
    }
    return;
  }

  if (down && (!live || repeat || player.wipeoutTimer > 0 || game.outOfGasPending))
    return;
  if (down && !keys[key]) {
    if (key === "space") {
      s.spacePressed = true;
      if (player.z === 0) rideInput.wheelieUntilS = game.time + tuning.wheelieMinS;
    } else {
      rideInput.whipUntilS = game.time + tuning.whipBufferS;
    }
  }
  keys[key] = down;
}

export function keyboardControl(s: Session, code: string, down: boolean, repeat = false): void {
  const key = bindings.get(code);
  if (key) control(s, key, code, down, repeat);
}

const bindings = new Map<string, ControlKey>([
  ["ArrowUp", "up"],
  ["KeyW", "up"],
  ["ArrowDown", "down"],
  ["KeyS", "down"],
  ["ArrowLeft", "left"],
  ["KeyA", "left"],
  ["ArrowRight", "right"],
  ["KeyD", "right"],
  ["Space", "space"],
  ["KeyX", "whip"],
  ["ShiftLeft", "whip"],
  ["ShiftRight", "whip"],
]);

// Check the instant recovery ends, even if this tick straddles the deadline.
// Release keeps a tap. Holding the button never schedules another swing.
export function consumeWhip(s: Session): boolean {
  const { player, rideInput, game } = s;
  if (rideInput.whipUntilS === -Infinity) return false;
  const readyAtS = game.time + player.whipCooldown;
  if (readyAtS > rideInput.whipUntilS + tuning.clockToleranceS) {
    rideInput.whipUntilS = -Infinity;
    return false;
  }
  if (player.whipTimer > tuning.clockToleranceS || player.whipCooldown > tuning.clockToleranceS)
    return false;
  rideInput.whipUntilS = -Infinity;
  return true;
}
