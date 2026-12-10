import { SoundEngine } from "./audio";
import {
  at,
  BASE_SPEED,
  formatCombo,
  formatDistance,
  formatFinalScore,
  formatScore,
  formatSpeed,
  healthPipClass,
  HI_SCORE_KEY,
  INITIAL_COMBO,
  INITIAL_DISTANCE,
  INITIAL_HEALTH,
  INITIAL_HI_SCORE,
  INITIAL_SCORE,
  INITIAL_SPAWN_TIMER,
  INITIAL_SPEED,
  INITIAL_TRAFFIC_TIMER,
  INITIAL_ZONE_INDEX,
  LANE_COUNT,
  laneCenterY,
  MAX_HEALTH,
  MAX_SPEED,
  MIN_SPEED,
  pick,
  PLAYER_START_X,
  PLAYER_START_Y,
  rand,
  ROAD_BOTTOM,
  ROAD_TOP,
  RUN_SPAWN_TIMER,
  RUN_TRAFFIC_TIMER,
  TRICKS,
  VIEW_H,
  VIEW_W,
  ZONES,
} from "./constants";
import type {
  Entity,
  GameState,
  HudNodes,
  InputKeys,
  Particle,
  PassingEntity,
  PlayerState,
  Popup,
  RoadType,
  Warning,
} from "./types";

export interface Session {
  game: GameState;
  player: PlayerState;
  entities: Entity[];
  warnings: Warning[];
  particles: Particle[];
  popups: Popup[];
  hiScore: number;
  audio: SoundEngine;
  hud: HudNodes;
  keys: InputKeys;
  spacePressed: boolean;
  whipPressed: boolean;
  dirPressedInAir: boolean;
}

function readHiScore(): number {
  const saved = localStorage.getItem(HI_SCORE_KEY);
  if (saved == null) return INITIAL_HI_SCORE;
  if (!/^\d+$/.test(saved)) {
    throw new Error("Stored high score is not a whole number");
  }
  const value = Number(saved);
  if (!Number.isSafeInteger(value)) {
    throw new Error("Stored high score is not a safe integer");
  }
  return value;
}

function saveHiScore(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("High score is not a whole number");
  }
  localStorage.setItem(HI_SCORE_KEY, String(value));
}

function createGameState(): GameState {
  return {
    mode: "title",
    score: INITIAL_SCORE,
    distance: INITIAL_DISTANCE,
    speed: INITIAL_SPEED,
    baseSpeed: BASE_SPEED,
    minSpeed: MIN_SPEED,
    maxSpeed: MAX_SPEED,
    health: INITIAL_HEALTH,
    maxHealth: MAX_HEALTH,
    combo: INITIAL_COMBO,
    bestCombo: INITIAL_COMBO,
    comboTimer: 0,
    zoneIndex: INITIAL_ZONE_INDEX,
    scrollX: 0,
    time: 0,
    shakeTime: 0,
    shakeMag: 0,
    spawnTimer: INITIAL_SPAWN_TIMER,
    trafficTimer: INITIAL_TRAFFIC_TIMER,
  };
}

function createPlayerState(): PlayerState {
  return {
    x: PLAYER_START_X,
    y: PLAYER_START_Y,
    z: 0,
    vz: 0,
    wheelie: false,
    wheelieAngle: 0,
    whipTimer: 0,
    trickTimer: 0,
    trickPose: "none",
    airTricks: 0,
    invulnTimer: 0,
    wipeoutTimer: 0,
    wobbleTimer: 0,
    boostTimer: 0,
    wheelSpin: 0,
  };
}

export function createSession(audio: SoundEngine, hud: HudNodes): Session {
  return {
    game: createGameState(),
    player: createPlayerState(),
    entities: [],
    warnings: [],
    particles: [],
    popups: [],
    hiScore: readHiScore(),
    audio,
    hud,
    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
      space: false,
      whip: false,
    },
    spacePressed: false,
    whipPressed: false,
    dirPressedInAir: false,
  };
}

export function renderHealthBar(session: Session): void {
  const host = session.hud.health;
  host.replaceChildren();
  for (let index = 0; index < session.game.maxHealth; index += 1) {
    const pip = document.createElement("span");
    pip.className = healthPipClass(index, session.game.health);
    host.appendChild(pip);
  }
}

export function updateHud(session: Session): void {
  session.hud.score.textContent = formatScore(session.game.score);
  session.hud.hiScore.textContent = formatScore(session.hiScore);
  session.hud.speed.textContent = formatSpeed(session.game.speed);
  session.hud.combo.textContent = formatCombo(session.game.combo);
  session.hud.zone.textContent = at(ZONES, session.game.zoneIndex).name;
}

export function startGame(session: Session): void {
  session.audio.unlock();
  session.game.mode = "playing";
  session.game.score = INITIAL_SCORE;
  session.game.distance = INITIAL_DISTANCE;
  session.game.speed = session.game.baseSpeed;
  session.game.health = INITIAL_HEALTH;
  session.game.combo = INITIAL_COMBO;
  session.game.bestCombo = INITIAL_COMBO;
  session.game.comboTimer = 0;
  session.game.zoneIndex = INITIAL_ZONE_INDEX;
  session.game.shakeTime = 0;
  session.game.spawnTimer = RUN_SPAWN_TIMER;
  session.game.trafficTimer = RUN_TRAFFIC_TIMER;

  session.player.x = PLAYER_START_X;
  session.player.y = PLAYER_START_Y;
  session.player.z = 0;
  session.player.vz = 0;
  session.player.wheelie = false;
  session.player.wheelieAngle = 0;
  session.player.whipTimer = 0;
  session.player.trickTimer = 0;
  session.player.trickPose = "none";
  session.player.airTricks = 0;
  session.player.invulnTimer = 0;
  session.player.wipeoutTimer = 0;
  session.player.wobbleTimer = 0;
  session.player.boostTimer = 0;

  session.entities = [];
  session.warnings = [];
  session.particles = [];
  session.popups = [];

  session.hud.titleOverlay.classList.add("hidden");
  session.hud.pauseOverlay.classList.add("hidden");
  session.hud.gameOverOverlay.classList.add("hidden");
  session.hud.newHiBadge.classList.add("hidden");

  renderHealthBar(session);
  updateHud(session);
}

export function togglePause(session: Session): void {
  if (session.game.mode === "playing") {
    session.game.mode = "paused";
    session.audio.updateEngine(0, false, false);
    session.hud.pauseOverlay.classList.remove("hidden");
    return;
  }
  if (session.game.mode === "paused") {
    session.game.mode = "playing";
    session.hud.pauseOverlay.classList.add("hidden");
  }
}

function endGame(session: Session): void {
  session.game.mode = "gameover";
  session.audio.updateEngine(0, false, false);
  if (session.game.score > session.hiScore) {
    session.hiScore = session.game.score;
    saveHiScore(session.hiScore);
    session.hud.newHiBadge.classList.remove("hidden");
  }
  session.hud.goScore.textContent = formatFinalScore(session.game.score);
  session.hud.goDist.textContent = formatDistance(session.game.distance);
  session.hud.goCombo.textContent = formatCombo(session.game.bestCombo);
  updateHud(session);
  session.hud.gameOverOverlay.classList.remove("hidden");
}

function addPopup(
  session: Session,
  x: number,
  y: number,
  text: string,
  color = "#ffd400",
  size = 14,
): void {
  const popup: Popup = { x, y, text, color, size, life: 1, vy: -1.4 };
  session.popups.push(popup);
}

function spawnSparks(
  session: Session,
  x: number,
  y: number,
  count: number,
  color = "#ffd400",
): void {
  for (let index = 0; index < count; index += 1) {
    const spark: Particle = {
      x,
      y,
      vx: rand(-5, -1),
      vy: rand(-4, 1.5),
      size: rand(3, 6),
      color: Math.random() < 0.35 ? "#ffffff" : color,
      life: rand(0.22, 0.48),
      gravity: 0.2,
    };
    session.particles.push(spark);
  }
}

function spawnExhaust(session: Session, x: number, y: number): void {
  const puff: Particle = {
    x,
    y,
    vx: -session.game.speed * 0.55 - rand(1, 2.2),
    vy: rand(-1, 0.2),
    size: rand(5, 9),
    color:
      session.player.boostTimer > 0 ? "#ffd400" : "rgba(245, 248, 255, 0.82)",
    life: rand(0.22, 0.42),
    gravity: -0.05,
  };
  session.particles.push(puff);
}

function shake(session: Session, mag: number, dur: number): void {
  session.game.shakeMag = Math.max(session.game.shakeMag, mag);
  session.game.shakeTime = Math.max(session.game.shakeTime, dur);
}

function addPoints(
  session: Session,
  pts: number,
  label = "",
  color = "#ffd400",
): void {
  const gained = Math.round(pts * session.game.combo);
  session.game.score += gained;
  if (label !== "") {
    addPopup(
      session,
      session.player.x + 18,
      session.player.y - session.player.z - 74,
      `${label} +${gained}`,
      color,
      14,
    );
  }
}

function bumpCombo(session: Session): void {
  session.game.combo = Math.min(10, session.game.combo + 1);
  session.game.bestCombo = Math.max(session.game.bestCombo, session.game.combo);
  session.game.comboTimer = 4.2;
}

function damagePlayer(session: Session, reason = "WIPEOUT!"): void {
  if (
    session.player.invulnTimer > 0 ||
    session.player.wipeoutTimer > 0 ||
    session.player.boostTimer > 0
  ) {
    return;
  }
  session.audio.sfxCrash();
  shake(session, 12, 0.35);
  spawnSparks(session, session.player.x, session.player.y, 22, "#ff2a85");
  addPopup(
    session,
    session.player.x,
    session.player.y - 76,
    reason,
    "#ff2a85",
    16,
  );
  session.game.health = Math.max(0, session.game.health - 1);
  renderHealthBar(session);
  session.game.combo = INITIAL_COMBO;
  session.game.comboTimer = 0;
  session.player.wipeoutTimer = 0.85;
  session.player.invulnTimer = 2.2;
  session.player.z = 0;
  session.player.vz = 0;
  session.player.wheelie = false;
  session.game.speed = Math.max(
    session.game.minSpeed,
    session.game.speed * 0.52,
  );
  if (session.game.health <= 0) {
    window.setTimeout(() => {
      if (session.game.mode === "playing") endGame(session);
    }, 620);
  }
}

function randomLane(): number {
  const lane = Math.floor(Math.random() * LANE_COUNT);
  if (!Number.isInteger(lane) || lane < 0 || lane >= LANE_COUNT) {
    throw new Error(`Lane ${lane} is out of range`);
  }
  return lane;
}

function nextRoadType(): RoadType {
  const roll = Math.random();
  if (roll < 0.16) return "ramp";
  if (roll < 0.3) return "pothole";
  if (roll < 0.41) return "oil";
  if (roll < 0.54) return "trash";
  if (roll < 0.69) return "rival";
  if (roll < 0.82) return "pick";
  if (roll < 0.92) return "soda";
  return "wrench";
}

function spawnAheadEntity(session: Session): void {
  const y = laneCenterY(randomLane());
  const type = nextRoadType();
  const crowded = session.entities.some(
    (entity) =>
      Math.abs(entity.x - (VIEW_W + 85)) < 110 && Math.abs(entity.y - y) < 34,
  );
  if (crowded) return;
  session.entities.push({
    type,
    x: VIEW_W + 90,
    y,
    vx: type === "rival" ? -rand(1.2, 2.4) : 0,
    vy: 0,
    z: 0,
    vz: 0,
    rot: 0,
    passing: false,
    bashed: false,
    hit: false,
  });
}

function spawnPassingVehicle(session: Session, warning: Warning): void {
  const vehicle: PassingEntity = warning.isMoto
    ? {
        type: "pass_moto",
        passing: true,
        variant: warning.variant,
        color: warning.color,
        whooshed: false,
        x: -135,
        y: warning.y,
        vx: rand(9, 12.2),
        vy: 0,
        z: 0,
        vz: 0,
        rot: 0,
        bashed: false,
        hit: false,
      }
    : {
        type: "pass_car",
        passing: true,
        variant: warning.variant,
        color: warning.color,
        whooshed: false,
        x: -135,
        y: warning.y,
        vx: rand(7, 9.8),
        vy: 0,
        z: 0,
        vz: 0,
        rot: 0,
        bashed: false,
        hit: false,
      };
  session.entities.push(vehicle);
}

function spawnTrafficWarning(session: Session): void {
  const lane = randomLane();
  if (session.warnings.some((warning) => warning.lane === lane)) return;
  const isMoto = Math.random() < 0.44;
  const variants: readonly string[] = isMoto
    ? ["sport", "cruiser"]
    : ["muscle", "van", "convertible"];
  const colors: readonly string[] = [
    "#ff2a85",
    "#0088ff",
    "#ffd400",
    "#00c4b4",
    "#e62325",
  ];
  session.warnings.push({
    lane,
    y: laneCenterY(lane),
    isMoto,
    variant: pick(variants),
    color: pick(colors),
    timer: rand(0.95, 1.2),
  });
  if (isMoto) session.audio.sfxRev();
  else session.audio.sfxHorn();
}

function updateParticles(session: Session, dt: number): void {
  for (let index = session.particles.length - 1; index >= 0; index -= 1) {
    const particle = at(session.particles, index);
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += particle.gravity;
    particle.life -= dt;
    if (particle.life <= 0) session.particles.splice(index, 1);
  }
}

function updatePopups(session: Session, dt: number): void {
  for (let index = session.popups.length - 1; index >= 0; index -= 1) {
    const popup = at(session.popups, index);
    popup.y += popup.vy;
    popup.life -= dt * 0.9;
    if (popup.life <= 0) session.popups.splice(index, 1);
  }
}

export function update(session: Session, dt: number): void {
  const { game, player, keys } = session;
  game.time += dt;

  if (game.mode === "title") {
    game.scrollX += 4.5;
    player.wheelSpin += 0.22;
    if (Math.random() < 0.3) spawnExhaust(session, player.x - 48, player.y - 8);
    updateParticles(session, dt);
    return;
  }

  if (game.mode !== "playing") return;

  const nextZone = Math.floor(game.distance / 1350) % ZONES.length;
  if (nextZone !== game.zoneIndex) {
    game.zoneIndex = nextZone;
    addPopup(
      session,
      VIEW_W / 2,
      165,
      `ENTERING: ${at(ZONES, nextZone).full}!`,
      "#ffd400",
      16,
    );
  }

  if (game.combo > 1) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) game.combo = 1;
  }

  if (game.shakeTime > 0) {
    game.shakeTime -= dt;
    if (game.shakeTime <= 0) game.shakeMag = 0;
  }

  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (player.wipeoutTimer > 0) player.wipeoutTimer -= dt;
  if (player.wobbleTimer > 0) player.wobbleTimer -= dt;
  if (player.whipTimer > 0) player.whipTimer -= dt;
  if (player.boostTimer > 0) player.boostTimer -= dt;
  if (player.trickTimer > 0) {
    player.trickTimer -= dt;
    if (player.trickTimer <= 0) player.trickPose = "none";
  }

  const boostAdd = player.boostTimer > 0 ? 4.2 : 0;
  const targetSpeed = keys.right
    ? game.maxSpeed + boostAdd
    : keys.left
      ? game.minSpeed
      : game.baseSpeed + Math.min(3.4, game.distance / 2200) + boostAdd;

  if (player.wipeoutTimer > 0) {
    game.speed += (3 - game.speed) * 0.08;
  } else {
    game.speed += (targetSpeed - game.speed) * 0.08;
  }

  game.scrollX += game.speed;
  game.distance += game.speed * 0.35;
  game.score += Math.floor(game.speed * 0.25 * game.combo);
  player.wheelSpin += game.speed * 0.055;

  const speedSpan = game.maxSpeed - game.minSpeed;
  if (speedSpan <= 0) {
    throw new Error("Max speed must be greater than min speed");
  }
  const speedRatio = Math.max(
    0,
    Math.min(1, (game.speed - game.minSpeed) / speedSpan),
  );
  session.audio.updateEngine(
    speedRatio,
    player.wipeoutTimer <= 0,
    player.wheelie || player.z > 0,
  );

  if (player.wipeoutTimer <= 0) {
    const steerY = 250;
    if (keys.up) player.y -= steerY * dt;
    if (keys.down) player.y += steerY * dt;
    if (keys.right) player.x += 120 * dt;
    else if (keys.left) player.x -= 130 * dt;
    else player.x += (PLAYER_START_X - player.x) * 0.04;

    if (player.wobbleTimer > 0) {
      player.y += Math.sin(game.time * 28) * 145 * dt;
    }

    player.x = Math.max(145, Math.min(330, player.x));
    player.y = Math.max(ROAD_TOP + 20, Math.min(ROAD_BOTTOM - 16, player.y));
  }

  if (player.wipeoutTimer <= 0) {
    if (player.z === 0) {
      if (keys.space) {
        if (!player.wheelie) {
          player.wheelie = true;
          session.audio.sfxJump();
          spawnSparks(session, player.x - 42, player.y + 4, 6, "#ffd400");
        }
        player.wheelieAngle += (-0.38 - player.wheelieAngle) * 0.22;
        if (Math.random() < 0.35) {
          spawnSparks(session, player.x - 44, player.y + 6, 2, "#ff8800");
        }
      } else {
        player.wheelie = false;
        player.wheelieAngle += (0 - player.wheelieAngle) * 0.22;
      }
    } else {
      player.wheelie = false;
      player.wheelieAngle += (-0.16 - player.wheelieAngle) * 0.1;
      if (
        (session.spacePressed || session.dirPressedInAir) &&
        player.trickTimer <= 0.05
      ) {
        const trick = at(TRICKS, player.airTricks % TRICKS.length);
        player.airTricks += 1;
        player.trickPose = trick.pose;
        player.trickTimer = 0.45;
        bumpCombo(session);
        addPoints(session, trick.pts, trick.call, "#ffd400");
        addPopup(
          session,
          player.x + 12,
          player.y - player.z - 96,
          trick.name,
          "#ffffff",
          12,
        );
        session.audio.sfxTrick();
        spawnSparks(session, player.x, player.y - player.z, 12, "#ffd400");
      }
    }

    if (session.whipPressed && player.whipTimer <= 0) {
      player.whipTimer = 0.28;
      session.audio.sfxWhip();
    }
  }

  if (player.z > 0 || player.vz > 0) {
    player.z += player.vz * dt;
    player.vz -= 780 * dt;
    if (player.z <= 0) {
      player.z = 0;
      const impact = Math.abs(player.vz);
      player.vz = 0;
      player.trickPose = "none";
      player.airTricks = 0;
      if (impact > 180) {
        shake(session, Math.min(10, impact / 50), 0.18);
        spawnSparks(session, player.x - 36, player.y + 6, 12, "#ffd400");
        session.audio.sfxLand();
      }
    }
  }

  if (Math.random() < (player.boostTimer > 0 ? 0.85 : 0.35)) {
    spawnExhaust(session, player.x - 48, player.y - player.z - 8);
  }

  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0) {
    spawnAheadEntity(session);
    const pace = Math.max(0.48, 1.15 - game.distance / 8000);
    game.spawnTimer = rand(pace * 0.72, pace * 1.28);
  }

  game.trafficTimer -= dt;
  if (game.trafficTimer <= 0) {
    spawnTrafficWarning(session);
    const trafficPace = Math.max(2.1, 4.1 - game.distance / 6000);
    game.trafficTimer = rand(trafficPace * 0.75, trafficPace * 1.25);
  }

  for (let index = session.warnings.length - 1; index >= 0; index -= 1) {
    const warning = at(session.warnings, index);
    warning.timer -= dt;
    if (warning.timer <= 0) {
      spawnPassingVehicle(session, warning);
      session.warnings.splice(index, 1);
    }
  }

  for (let index = session.entities.length - 1; index >= 0; index -= 1) {
    const entity = at(session.entities, index);

    if (entity.bashed) {
      entity.x += entity.vx;
      entity.y += entity.vy;
      entity.z += entity.vz * dt;
      entity.vz -= 520 * dt;
      entity.rot += 0.28;
      if (
        entity.x > VIEW_W + 200 ||
        entity.x < -200 ||
        entity.y < -120 ||
        entity.y > VIEW_H + 150
      ) {
        session.entities.splice(index, 1);
      }
      continue;
    }

    if (entity.passing) {
      entity.x += entity.vx;
      if (!entity.whooshed && entity.x > player.x - 40) {
        entity.whooshed = true;
        session.audio.sfxWhoosh();
      }
      if (Math.random() < 0.3) {
        const exhaust: Particle = {
          x: entity.x - (entity.type === "pass_car" ? 54 : 32),
          y: entity.y - 6,
          vx: -rand(2, 4),
          vy: rand(-0.7, 0.2),
          size: rand(4, 8),
          color: "rgba(240, 244, 250, 0.75)",
          life: rand(0.18, 0.34),
          gravity: -0.04,
        };
        session.particles.push(exhaust);
      }
      if (entity.x > VIEW_W + 170) {
        session.entities.splice(index, 1);
        continue;
      }
    } else {
      entity.x -= game.speed - entity.vx;
      if (entity.x < -120) {
        session.entities.splice(index, 1);
        continue;
      }
    }

    const dx = Math.abs(entity.x - player.x);
    const dy = Math.abs(entity.y - player.y);

    if (
      player.whipTimer > 0 &&
      !entity.bashed &&
      dx < 92 &&
      dy < 44 &&
      player.z < 45 &&
      (entity.type === "rival" ||
        entity.type === "trash" ||
        entity.type === "pass_moto")
    ) {
      entity.bashed = true;
      entity.vx = rand(11, 16);
      entity.vy = rand(-6, 6);
      entity.vz = rand(220, 320);
      bumpCombo(session);
      const pts =
        entity.type === "pass_moto" ? 550 : entity.type === "rival" ? 500 : 250;
      const label = entity.type === "trash" ? "SMASHED!" : "KO BASH!";
      addPoints(session, pts, label, "#ff2a85");
      spawnSparks(session, entity.x, entity.y - 16, 16, "#ffd400");
      shake(session, 6, 0.14);
      session.audio.sfxWhip();
      continue;
    }

    const hitW = entity.type === "pass_car" ? 68 : 44;
    const hitH = entity.type === "pass_car" ? 25 : 23;
    if (dx < hitW && dy < hitH && !entity.hit) {
      if (entity.type === "ramp") {
        if (player.z < 20) {
          entity.hit = true;
          player.vz = 335 + game.speed * 18;
          player.z = 4;
          session.audio.sfxJump();
          spawnSparks(session, player.x - 30, player.y, 10, "#ffd400");
          addPopup(session, player.x, player.y - 62, "BIG AIR!", "#0088ff", 15);
        }
      } else if (entity.type === "pick") {
        entity.hit = true;
        session.entities.splice(index, 1);
        bumpCombo(session);
        addPoints(session, 250, "GUITAR PICK!", "#ffd400");
        session.audio.sfxPickup();
      } else if (entity.type === "soda") {
        entity.hit = true;
        session.entities.splice(index, 1);
        player.boostTimer = 4.2;
        bumpCombo(session);
        addPoints(session, 300, "SODA BOOST!", "#00c4b4");
        session.audio.sfxPickup();
      } else if (entity.type === "wrench") {
        entity.hit = true;
        session.entities.splice(index, 1);
        if (game.health < game.maxHealth) {
          game.health += 1;
          renderHealthBar(session);
        }
        addPoints(session, 200, "+1 HEALTH!", "#00c4b4");
        session.audio.sfxPickup();
      } else if (entity.type === "pothole") {
        if (player.z < 12 && !player.wheelie) {
          entity.hit = true;
          damagePlayer(session, "POTHOLE!");
        } else if (player.wheelie && player.z === 0) {
          entity.hit = true;
          bumpCombo(session);
          addPoints(session, 120, "WHEELIE HOP!", "#ffd400");
        }
      } else if (entity.type === "oil") {
        if (player.z < 12 && !player.wheelie && player.boostTimer <= 0) {
          entity.hit = true;
          player.wobbleTimer = 1.1;
          session.audio.sfxLand();
          addPopup(session, player.x, player.y - 68, "OIL SLICK!", "#ff2a85", 14);
        } else if (player.wheelie && player.z === 0) {
          entity.hit = true;
          bumpCombo(session);
          addPoints(session, 120, "CLEAN HOP!", "#ffd400");
        }
      } else if (
        entity.type === "trash" ||
        entity.type === "rival" ||
        entity.type === "pass_car" ||
        entity.type === "pass_moto"
      ) {
        if (player.z < 36) {
          if (player.boostTimer > 0 && entity.type !== "pass_car") {
            entity.bashed = true;
            entity.vx = 16;
            entity.vy = rand(-5, 5);
            entity.vz = 260;
            addPoints(session, 300, "BOOST SMASH!", "#00c4b4");
            spawnSparks(session, entity.x, entity.y - 16, 14, "#ffd400");
          } else {
            entity.hit = true;
            const message =
              entity.type === "pass_car"
                ? "SIDESWIPED!"
                : entity.type === "pass_moto"
                  ? "BIKER CLIP!"
                  : "WIPEOUT!";
            damagePlayer(session, message);
          }
        }
      }
    }
  }

  updateParticles(session, dt);
  updatePopups(session, dt);
  updateHud(session);

  session.spacePressed = false;
  session.whipPressed = false;
  session.dirPressedInAir = false;
}
