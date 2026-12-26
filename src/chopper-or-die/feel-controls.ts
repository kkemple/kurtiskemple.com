import type { Session } from "./game";
import type { ControlKey } from "./types";
import { switches, tuning } from "./feel-tuning";

type Direction = Exclude<ControlKey, "whip" | "space">;

export function createRideInput() {
  return {
    held: new Map<string, Direction>(),
    wheelieUntilS: -Infinity,
    whipUntilS: -Infinity,
  };
}

function clearDirections(s: Session): void {
  s.rideInput.held.clear();
  s.keys.up = s.keys.down = s.keys.left = s.keys.right = false;
}

// Clear only the experimental inputs. The original paths still own their keys
// when a switch is off. Losing focus clears all keys in releaseAllInput().
export function clearRideInput(s: Session, actionsOnly = false): void {
  if (!actionsOnly && switches.newestDirection) clearDirections(s);
  s.rideInput.wheelieUntilS = s.rideInput.whipUntilS = -Infinity;
  if (switches.wheelieTap) s.spacePressed = s.keys.space = false;
  if (switches.whipBuffer) s.whipPressed = s.keys.whip = false;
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
    if (!switches.newestDirection) {
      keys[key] = down;
      return;
    }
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

  const enabled = key === "space" ? switches.wheelieTap : switches.whipBuffer;
  if (enabled && down && (!live || repeat || player.wipeoutTimer > 0 || game.outOfGasPending))
    return;
  if (down && !keys[key]) {
    if (key === "space") {
      s.spacePressed = true;
      if (enabled && player.z === 0) rideInput.wheelieUntilS = game.time + tuning.wheelieMinS;
    } else {
      s.whipPressed = true;
      if (enabled) rideInput.whipUntilS = game.time + tuning.whipBufferS;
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
  if (!switches.whipBuffer)
    return s.whipPressed && player.whipTimer <= 0 && player.whipCooldown <= 0;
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

// Only mounted by the explicit development URL. Controls live outside the canvas.
export function mountFeelControls(s: Session): void {
  const panel = document.createElement("fieldset");
  const title = document.createElement("legend");
  title.textContent = "Ride tests · changes last until reload";
  panel.append(title);
  const names = {
    newestDirection: "Newest direction",
    wheelieTap: "Wheelie tap",
    whipBuffer: "Whip buffer",
    steadyRamp: "Steady ramp",
    quickRecovery: "Quick recovery",
  };
  for (const key of Object.keys(names) as (keyof typeof switches)[]) {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.name = key;
    box.checked = switches[key];
    box.addEventListener("click", (event) => {
      if (event.detail > 0) box.blur();
    });
    box.addEventListener("change", () => {
      if (key === "newestDirection") clearDirections(s);
      if (key === "whipBuffer") {
        s.keys.whip = s.whipPressed = false;
        s.rideInput.whipUntilS = -Infinity;
      }
      if (key === "wheelieTap") {
        s.keys.space = s.spacePressed = false;
        s.rideInput.wheelieUntilS = -Infinity;
      }
      switches[key] = box.checked;
    });
    label.append(box, names[key] + " ");
    panel.append(label);
  }
  panel.addEventListener("keydown", (event) => {
    if (event.code === "Space" || event.code === "Enter") event.stopPropagation();
  });
  document.body.append(panel);
}
