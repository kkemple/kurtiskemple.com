import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import tuning from '../src/components/switchback/tuning.mjs';

// Exercise the shipped controller without a browser or a rendering dependency.
const code = readFileSync(new URL('../src/components/switchback/game.js', import.meta.url), 'utf8').replace(
  "import tuning from './tuning.mjs';",
  ''
);
let Game;
const context = {
  tuning,
  HTMLElement: class {},
  customElements: {
    get() {},
    define(name, component) {
      assert.equal(name, 'switchback-rally');
      Game = component;
    },
  },
};
runInNewContext(
  code.replace(
    /if\s*\(\s*!customElements\.get/,
    'globalThis.track = {leverPose,leverRest,moveLever,reachForBrake,brakingDistance, activeCue, approachSeed, inputLevels, padRects, keyMap, readKeys, referenceSplits, splitInfo, splitCount, featuresList, bestKey,routePoint,routeScale,route,consoleLayout,drawGrip,lowRoof,portraitLayout,desktopLayout,rearCamera,at,point,camera,bends,gravel,roadPixels,setCenter(x,y){camX=x;camY=y},Run,Motor,RallySound,renderHatch,view,mesh,hatchback,warmWhite,ivory,vermilion,orangePaint}; if (!customElements.get'
  ),
  context
);
const { at, point, camera, bends, Run } = context.track;
const dt = 1 / 60;
function race() {
  const g = Object.assign(Object.create(Game.prototype), {
    scene: {},
    mode: 'home',
    t: 0,
    status: {},
    best: 0,
    keys: new Set(),
    touches: new Map(),
    root: { classList: { toggle() {}, remove() {} }, focus() {} },
    audio: { unlock() {}, update() {}, beep() {} },
  });
  g.start();
  for (let i = 0; i < 155; i++) g.step(dt);
  assert.equal(g.mode, 'race');
  assert.equal(g.run.p.time, 0);
  return g;
}
function until(g, done, drive = () => {}, limit = 18000) {
  for (let i = 0; i < limit && !done(); i++) {
    drive(g);
    g.step(dt);
  }
  assert.ok(done(), 'Did not reach the requested game state');
}
// Drive through the public controls, including a short handbrake entry
// and opposite lock on the left-hander at the start of Pine Pass.
function powerslide(g) {
  const p = g.run.p;
  const next = bends.find((k) => p.s < k.b);
  const entry = next ? Math.max(0, next.a - p.s - 6) : 200;
  const target = Math.sqrt((next ? (next.speed * 0.88) / 3.6 : 40) ** 2 + 12 * entry);
  const course = p.yaw - p.slip;
  const ahead = at(p.s + p.v * 0.55).h - at(p.s).h;
  const error = ahead - course - Math.atan2(p.o, 14) - 0.12 * p.rate - 0.07 * p.steer;
  g.keys.clear();
  if (p.s >= 85) g.turnStart ??= p.time;
  const t = p.time - g.turnStart;
  if (t < 1.5) {
    if (t < 0.3 - 1e-5) g.keys.add('KeyW');
    else if (t < 0.55 - 1e-5) g.keys.add('Space');
    if (t < 0.55 - 1e-5) g.keys.add('KeyA');
    else if (t < 1.15 - 1e-5) g.keys.add('KeyD');
    return;
  }
  if (p.v < target - 0.23) g.keys.add('KeyW');
  if (p.v > target + 1.4) g.keys.add('KeyS');
  if (p.s >= 85 && Math.abs(error) > 0.015) g.keys.add(error < 0 ? 'KeyA' : 'KeyD');
}
function checkAngles(g, cut) {
  assert.ok(Number.isInteger(cut.a) && Number.isInteger(cut.b));
  assert.ok(cut.a >= 0 && cut.a < cut.b && cut.b < g.run.frames.length);
  for (let style = 0; style < 3; style++) {
    let last = Infinity,
      scale = 0;
    for (let i = cut.a; i <= cut.b; i++) {
      const p = g.run.sample(i),
        r = at(p.s),
        base = point(r, p.o);
      const progress = (i - cut.a) / (cut.b - cut.a);
      const lens = camera(p, 390, 844, { ...cut, style, progress });
      const dx = lens.pos[0] - base[0],
        dz = lens.pos[2] - base[2];
      const distance = Math.hypot(dx, dz);
      const forward = dx * Math.sin(r.h + p.yaw) + dz * Math.cos(r.h + p.yaw);
      assert.ok(forward > distance * 0.62, 'Keep camera in front of the car even during a slide');
      assert.ok(distance < last, 'Distance to the camera must decrease');
      assert.ok(lens.f / distance > scale, 'The car must get closer in the frame');
      last = distance;
      scale = lens.f / distance;
    }
  }
}

test('a complete run automatically plays the top three, freezes the clock, and can repeat', () => {
  const g = race();
  until(g, () => g.mode === 'replay', powerslide);
  assert.ok(g.run.p.s >= 2400);
  assert.ok(g.run.fuel > 0 && g.run.fuel < 0.54);
  assert.equal(g.run.highlights.length, bends.length);
  assert.equal(g.run.p.bumps, 0);
  assert.equal(g.run.p.spins, 0);
  assert.equal(g.list.length, 3);
  assert.ok(g.list[0].score >= g.list[1].score && g.list[1].score >= g.list[2].score);
  assert.ok(g.list[0].peak > 0.23);
  for (const cut of g.run.highlights) checkAngles(g, cut);
  const time = g.run.p.time;
  const played = new Set();
  until(
    g,
    () => g.mode === 'result',
    () => played.add(g.idx)
  );
  assert.equal(played.size, 3);
  assert.equal(g.run.p.time, time);
  assert.equal(g.best, time);
  g.watch(g.run.best(), 'result');
  g.clip(1);
  assert.equal(g.idx, 1);
  g.endReplay();
  assert.equal(g.mode, 'result');
  g.start();
  assert.equal(g.run.highlights.length, 0);
  assert.equal(g.run.fuel, 1);
  assert.equal(g.best, time);
});

test('instant replay pauses and restores driving at the recorded position', () => {
  const g = race();
  g.instant();
  assert.equal(g.mode, 'race');
  g.keys.add('ArrowUp');
  until(g, () => g.run.highlights.length === 1);
  const old = { ...g.run.p },
    fuel = g.run.fuel;
  g.instant();
  assert.equal(g.mode, 'replay');
  const key = (code) => g.key({ code, target: { tagName: 'DIV' }, preventDefault() {} });
  key('Space');
  const frame = g.rec.frame;
  g.step(dt);
  assert.equal(g.rec.frame, frame);
  key('Space');
  until(g, () => g.mode === 'race');
  g.step(dt);
  assert.deepEqual({ ...g.run.p }, old);
  assert.equal(g.run.fuel, fuel);
  g.touches.set(1, 'gas');
  g.touches.set(2, 'left');
  g.step(dt);
  assert.ok(g.run.p.time > old.time && g.run.p.steer < 0);
  g.interrupt();
  assert.equal(g.mode, 'pause');
  assert.equal(g.touches.size, 0);
  key('KeyR');
  key('Escape');
  assert.equal(g.mode, 'pause');
});

test('low speed corners produce valid cuts even when the approach is very long', () => {
  const g = race();
  until(
    g,
    () => g.run.highlights.length > 0,
    () => {
      if (g.run.p.v < 6) g.keys.add('KeyW');
      else g.keys.delete('KeyW');
    }
  );
  const cut = g.run.highlights[0];
  checkAngles(g, cut);
  assert.ok(cut.b - cut.a <= 90);
  g.instant();
  until(g, () => g.mode === 'race');
});

test('running wide costs time and keeps the replay camera in front', () => {
  const g = race();
  g.keys.add('KeyW');
  until(g, () => g.mode === 'replay');
  assert.ok(g.run.p.bumps > 0);
  const clean = race();
  until(clean, () => clean.mode === 'replay', powerslide);
  assert.ok(g.run.p.time > clean.run.p.time);
  for (const cut of g.run.highlights) checkAngles(g, cut);
});

const coast = { gas: false, steer: 0, brake: false, drift: false };
function drive(run, seconds, command = {}, frequency = 60) {
  const controls = { ...coast, ...command };
  for (let n = 0; n < Math.round(frequency * seconds); n++) run.step(controls, 1 / frequency);
}

// Enter the same left-hander, then vary only the steering input.
function driftEntry() {
  const run = new Run();
  Object.assign(run.p, { s: 85, v: 22 });
  drive(run, 0.3, { steer: -1, gas: true });
  drive(run, 0.25, { steer: -1, drift: true });
  return run;
}
test('opposite lock aligns the front tyres with travel and arrests the slide', () => {
  const caught = driftEntry(),
    held = driftEntry();
  assert.deepEqual(caught.p, held.p);
  assert.ok(caught.p.rate < -0.8 && caught.p.slip < -0.09);
  drive(caught, 0.45, { steer: 1 });
  // The body still points left while the front wheels point toward the exit.
  assert.ok(caught.p.slip > -0.41 && caught.p.slip < -0.35 && caught.p.wheel > 0.35);
  assert.ok(Math.abs(caught.p.wheel + caught.p.slip) < 0.06);
  drive(caught, 0.15, { steer: 1 });
  drive(caught, 0.8);
  drive(held, 1.4, { steer: -1 });
  assert.equal(caught.p.bumps, 0);
  assert.equal(caught.p.spins, 0);
  assert.ok(Math.abs(caught.p.slip) < 0.04 && Math.abs(caught.p.o) < 1.5);
  assert.equal(held.p.spins, 1);
  assert.ok(held.p.spin > 0);
  assert.ok(held.p.v < caught.p.v);
});

test('a spin costs time and speed and the camera clip excludes recovery', () => {
  const run = driftEntry();
  drive(run, 1.4, { steer: -1 });
  const entry = { ...run.p };
  assert.ok(entry.spin > 0);
  drive(run, 0.5, { gas: true });
  assert.ok(run.p.yaw < entry.yaw && run.p.v < entry.v);
  drive(run, 2);
  assert.equal(run.p.spin, 0);
  assert.equal(run.p.spins, 1);
  assert.equal(run.p.v, 0);
  assert.equal(run.p.yaw, 0);
  assert.ok(run.p.time > entry.time + 2.49);
  drive(run, 8, { gas: true });
  const turn = run.highlights[0];
  assert.equal(turn.spun, true);
  assert.equal(turn.clean, false);
  assert.ok(turn.a < turn.b);
  assert.ok(run.frames.slice(turn.a, turn.b + 1).every((f) => f.spin === 0));
});

test('the foot brake takes precedence over throttle, transfers load and stops without reversing', () => {
  const foot = new Run(),
    hand = new Run(),
    free = new Run();
  for (const run of [foot, hand, free]) run.p.v = 25;
  drive(foot, 1, { gas: true, brake: true });
  drive(hand, 1, { drift: true });
  drive(free, 1);
  assert.ok(foot.p.v < hand.p.v && hand.p.v < free.p.v);
  assert.ok(foot.p.load < -0.08 && foot.p.lock === 0);
  assert.ok(hand.p.lock > 0.99 && hand.p.brake === 0);
  drive(foot, 2, { brake: true });
  const stopped = foot.p.s;
  assert.equal(foot.p.v, 0);
  drive(foot, 1, { steer: 1, brake: true });
  assert.equal(foot.p.s, stopped);
  assert.equal(foot.p.rate, 0);
  drive(foot, 1, { gas: true });
  assert.ok(foot.p.v > 0);
});

test('steering builds progressively, with less lock at speed and no pull toward center', () => {
  const fast = new Run(),
    slow = new Run();
  fast.p.v = 30;
  slow.p.v = 12;
  for (const r of [fast, slow]) {
    r.p.o = 2;
    drive(r, 0.5);
    assert.equal(r.p.o, 2);
    drive(r, 0.1, { steer: 1 });
    assert.ok(r.p.steer > 0.35 && r.p.steer < 0.5);
  }
  assert.ok(slow.p.wheel > fast.p.wheel * 1.6);
});

test('a long handbrake pull can spin the car either way, but not from rest', () => {
  for (const steer of [-1, 1]) {
    const run = new Run();
    drive(run, 1.25, { steer, drift: true });
    assert.equal(run.p.spins, 0);
    assert.equal(run.p.s, 0);
    const moving = new Run();
    moving.p.v = 22;
    drive(moving, 1.25, { steer, drift: true });
    assert.equal(moving.p.spins, 1);
    assert.ok(moving.p.yaw * steer > 1);
  }
});

test('braking and sliding at different render rates give identical recorded frames', () => {
  function sample(hz) {
    const run = new Run();
    drive(run, 4, { gas: true }, hz);
    drive(run, 0.5, { brake: true }, hz);
    drive(run, 1 / 3, { steer: -1, drift: true }, hz);
    drive(run, 0.5, { steer: 1 }, hz);
    drive(run, 1, { gas: true }, hz);
    return run.frames;
  }
  assert.deepEqual(sample(30), sample(144));
  assert.deepEqual(sample(60), sample(120));
});

test('front tyres stay inside the arches at either steering limit', () => {
  const { renderHatch, view, mesh, hatchback, warmWhite, ivory, vermilion, orangePaint } = context.track;
  // Render the shell alone, then with the wheels. The wheel wells can fill
  // with tyre pixels, but the painted surfaces must stay in front.
  const width = 400,
    height = 240;
  const layer = {
    pixels: { width, height, data: new Uint8ClampedArray(width * height * 4) },
    depth: new Float32Array(width * height),
    canvas: { width, height },
    ctx: { putImageData() {} },
    body: mesh(hatchback),
  };
  const c = { save() {}, restore() {}, drawImage() {} };
  const paint = new Set([
    warmWhite,
    ivory,
    vermilion,
    orangePaint,
    0xf6c799,
    0xe1a475,
    0xc87e5c,
    0xf4c799,
    0xda9566,
  ]);
  for (const angle of [-44, -17, 0, 17, 44])
    for (const wheel of [-0.56, 0, 0.56]) {
      const yaw = (angle * Math.PI) / 180,
        lean = 0.023 * Math.sign(wheel);
      const project = view(
        [6 * Math.sin(yaw), 1.35, 6 * Math.cos(yaw)],
        Math.PI + yaw,
        Math.atan2(-0.6, 6),
        235,
        100,
        60
      );
      const xform = (x, y, z, body = true) => project([x, y + (body ? x * lean : 0), z]);
      layer.depth.fill(0);
      layer.pixels.data.fill(0);
      layer.body(layer, ([x, y, z]) => xform(x, y, z));
      const shell = layer.pixels.data.slice(),
        depth = layer.depth.slice();
      renderHatch(c, layer, xform, { s: 17, wheel });
      let visible = 0;
      for (let i = 0; i < depth.length; i++) {
        if (layer.depth[i] <= depth[i] + 1e-6) continue;
        const color = (shell[i * 4] << 16) + (shell[i * 4 + 1] << 8) + shell[i * 4 + 2];
        assert.ok(
          !paint.has(color),
          'A tyre crossed the body at camera angle ' + angle + ' with wheel angle ' + wheel
        );
        visible++;
      }
      if (Math.abs(angle) > 40) assert.ok(visible > 250, 'Wheels must still be visible through the arches');
    }
});

test('replay uses recorded throttle and respects both brakes', () => {
  const run = new Run();
  drive(run, 0.5, { gas: true });
  drive(run, 0.5, { gas: true, brake: true });
  drive(run, 0.5, { gas: true, drift: true });
  assert.equal(run.sample(7).throttle, 1);
  assert.equal(run.sample(22).throttle, 0);
  assert.equal(run.sample(38).throttle, 0);
  const g = race();
  until(g, () => g.run.highlights.length > 0, powerslide);
  const seen = [];
  g.audio.update = (p, gas, shot) => {
    if (!shot) return;
    assert.equal(p.throttle, gas);
    seen.push(gas);
  };
  g.instant();
  until(g, () => g.mode === 'race');
  assert.ok(seen.includes(1) && seen.includes(0));
});

test('stereo gravel, gear shifts and impacts respond to the car and stay in range', () => {
  const { RallySound } = context.track,
    engine = new RallySound();
  const p = new Run().p;
  const left = new Float32Array(960),
    right = new Float32Array(960);
  function listen(params, throttle) {
    Object.assign(p, params);
    engine.update(p, throttle);
    engine.render(left, right);
    assert.ok(left.some((x) => Math.abs(x) > 0.005));
    for (const channel of [left, right])
      assert.ok(channel.every((x) => Number.isFinite(x) && Math.abs(x) < 1));
  }
  listen({}, 0);
  const idle = engine.tone;
  listen({ v: 9, rpm: 0.9 }, 1);
  assert.ok(engine.tone > idle);
  assert.notDeepEqual(left, right);
  listen({ v: 11, gear: 2, rpm: 0.66 }, 1);
  assert.ok(engine.shift > 0);
  listen({ v: 16, slip: -0.4, lock: 1 }, 0);
  assert.ok(engine.skidding > 0.5);
  listen({ bumps: 1, impact: 1, o: 5 }, 0);
  const thump = engine.hit;
  listen({ impact: 0.75 }, 0);
  assert.ok(thump > engine.hit && engine.hit > 0, 'An impact rings out without retriggering on every frame');
});

test('audio stays contiguous between ticks and stops on mute, pause and removal', () => {
  const { Motor } = context.track,
    run = new Run();
  const timers = new Set(),
    scheduled = [];
  const gain = () => ({
    gain: {
      setTargetAtTime(v) {
        this.value = v;
      },
    },
    connect() {},
  });
  context.setInterval = (fn) => {
    timers.add(fn);
    return fn;
  };
  context.clearInterval = (fn) => timers.delete(fn);
  context.window = {
    AudioContext: class {
      state = 'running';
      currentTime = 0;
      resume() {
        return Promise.resolve();
      }
      close() {
        this.state = 'closed';
        return Promise.resolve();
      }
      createGain() {
        return gain();
      }
      createBuffer(n, len, hz) {
        assert.equal(n, 2);
        return {
          duration: len / hz,
          getChannelData() {
            return new Float32Array(len);
          },
        };
      }
      createBufferSource() {
        return {
          connect() {},
          start(time) {
            scheduled.push({ time, duration: this.buffer.duration });
          },
        };
      }
    },
  };
  const audio = new Motor(true);
  audio.unlock();
  assert.ok(!audio.ctx);
  audio.toggle();
  const clock = audio.ctx;
  for (let i = 0; i < 12; i++) {
    clock.currentTime = i / 60;
    audio.update(run.p, false);
  }
  assert.equal(timers.size, 1);
  assert.ok(scheduled.length >= 10);
  for (let i = 1; i < scheduled.length; i++) {
    const prev = scheduled[i - 1];
    assert.ok(Math.abs(scheduled[i].time - prev.time - prev.duration) < 1e-8);
  }
  audio.toggle();
  assert.equal(timers.size, 0);
  assert.equal(audio.out.gain.value, 0);
  audio.toggle();
  audio.update(run.p, false);
  const bus = audio.drive;
  audio.update(null);
  assert.equal(timers.size, 0);
  assert.equal(bus.gain.value, 0);
  audio.update(run.p, false);
  audio.close();
  assert.equal(timers.size, 0);
  assert.equal(clock.state, 'closed');
});

test('the gravel and racing line stay fixed to the road through a camera reversal and resize', () => {
  const { gravel, roadPixels, view, setCenter } = context.track;
  const rows = Array.from({ length: 190 }, () => ({ objects: [] }));
  rows[90].objects.push({ o: -8, type: 'fir1', size: 13 });
  const scene = { gravel: gravel(rows) };
  const fakeCtx = {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(4 * w * h) }),
    putImageData() {},
  };
  const previous = context.document;
  context.document = { createElement: () => ({ getContext: () => fakeCtx }) };
  function render(w, h, facing) {
    const r = at(104.3);
    setCenter(w / 2, h / 2);
    const project = view(point(r, 0, 1.36), r.h + facing, 0, w * 0.64, w / 2, h / 2);
    const section = (i) => (o) => project(point(at(i), o));
    const canvas = roadPixels(w, h, scene, section, 5, 187, facing ? 187 : 104, w * 0.64);
    assert.equal(canvas.width, w);
    assert.equal(canvas.height, h);
    const pavement = scene.floor.pixels.slice(Math.ceil(h * 0.72) * w);
    assert.ok(!pavement.includes(0), 'no gaps at segment boundaries');
    assert.ok(new Set(pavement).size >= 12, 'visible gravel detail');
    return pavement;
  }
  try {
    const original = render(160, 90, 0);
    const reverse = render(160, 90, Math.PI);
    assert.notDeepEqual(original, reverse);
    render(112, 165, Math.PI);
    assert.deepEqual(render(160, 90, 0), original);
  } finally {
    context.document = previous;
  }
});

test('the 2.6:1 windscreen and gauges fit narrow screens with or without touch controls', () => {
  const { lowRoof, portraitLayout } = context.track;
  const midWidth = lowRoof.shoulder + lowRoof.sill;
  assert.equal((midWidth / lowRoof.gap).toFixed(1), '2.6');
  const previous = context.document;
  context.document = { createElement: () => ({ getContext: () => ({}) }) };
  try {
    const g = Object.assign(Object.create(Game.prototype), { canvas: {}, c: {} });
    for (const [width, height] of [
      [390, 844],
      [390, 607],
      [320, 568],
      [390, 1083],
      [768, 1024],
      [540, 540],
      [1024, 900],
    ]) {
      g.clientWidth = width;
      g.clientHeight = height;
      g.fit();
      assert.ok(g.narrow);
      const { width: w, height: h } = g.buffer;
      for (const touch of [true, false]) {
        const layout = portraitLayout(w, h, g.h, touch);
        const { scale, centre, top, signalY } = layout;
        assert.equal(scale, w / lowRoof.width);
        const glassTop = centre - lowRoof.gap / 2;
        const bonnet = centre + lowRoof.gap / 2;
        assert.ok(glassTop >= 27, 'room for the mirror and visor');
        assert.ok(
          bonnet + ((291 - 205) * lowRoof.width) / 354 <= layout.height,
          'instruments above the crop'
        );
        assert.ok(((top + glassTop * scale) * g.h) / h <= signalY - 36, 'countdown below the visor');
        assert.ok(((top + bonnet * scale) * g.h) / h >= signalY + 36, 'countdown above the hood');
      }
    }
    g.clientWidth = 844;
    g.clientHeight = 390;
    g.fit();
    assert.equal(g.narrow, false);
  } finally {
    context.document = previous;
  }
});

test('the mirror follows the rear of the car through a slide', () => {
  const { rearCamera, view } = context.track;
  const p = new Run().p;
  p.s = 124;
  p.o = -1.1;
  const r = at(p.s),
    origin = point(r, p.o);
  for (const yaw of [-0.53, 0, 0.41]) {
    p.yaw = yaw;
    p.slip = 0.18;
    const cam = rearCamera(p, 116, 27);
    p.slip = -0.25;
    assert.deepEqual(rearCamera(p, 116, 27), cam);
    const heading = r.h + yaw;
    assert.ok(Math.abs(cam.h - heading - Math.PI) < 1e-10);
    assert.ok(Math.abs(cam.pos[0] - origin[0] + 1.6 * Math.sin(heading)) < 1e-10);
    assert.ok(Math.abs(cam.pos[2] - origin[2] + 1.6 * Math.cos(heading)) < 1e-10);
    const project = view(cam.pos, cam.h, cam.pitch, cam.f, 58, cam.cy);
    const car = { x: origin[0], y: origin[1], z: origin[2], h: heading };
    assert.ok(project(point(car, 0, 0, 12))[2] < 0);
    assert.ok(project(point(car, 0, 0, -12))[2] > 0);
    // Mirror glass flips the projection once. Driver's right stays on the right.
    assert.ok(116 - project(point(car, 2, 0, -12))[0] > 58);
    assert.ok(116 - project(point(car, -2, 0, -12))[0] < 58);
  }
});

test('the desktop glass and visor stay clear of pace notes, tools and replay controls', () => {
  const previous = context.document;
  context.document = { createElement: () => ({ getContext: () => ({}) }) };
  try {
    const g = Object.assign(Object.create(Game.prototype), { canvas: {}, c: {}, clientHeight: 1000 });
    for (let width = 1160; width <= 3500; width += 5) {
      g.clientWidth = width;
      g.fit();
      const { w, h, buffer } = g;
      assert.equal(g.narrow, false);
      for (const touch of [false, true]) {
        const layout = context.track.desktopLayout(w, h, touch, buffer);
        const sx = w / buffer.width,
          sy = h / buffer.height;
        const left = (layout.x - 4) * sx,
          right = (layout.x + layout.width + 4) * sx;
        const top = (layout.y - 4) * sy,
          bottom = (layout.y + layout.height + 7) * sy;
        assert.ok(left > w / 2 && right < w - (touch ? 57 : 48), 'clear of the replay button');
        assert.ok(left >= layout.note + 74 || top >= 58, 'clear of the direction and speed');
        assert.ok(right <= w - (touch ? 153 : 131) || top >= 53, 'clear of the toolbar');
        assert.ok(top > 0 && bottom < h * 0.26, 'above the sight line');
        assert.ok(layout.stripeLeft * sx > 147);
        assert.ok((layout.stripeLeft + layout.stripeWidth) * sx < layout.note - 74);
      }
    }
  } finally {
    context.document = previous;
  }
});

test('the phone mirror draws tyre tracks, drifting dust and gravel from the current run', () => {
  const g = race();
  const rows = Array.from({ length: 320 }, () => ({ objects: [] }));
  const dust = {};
  const spr = Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['puff' + i, dust]));
  g.scene = { rows, spr, gravel: context.track.gravel(rows) };
  const previous = context.document;
  // Record only effects drawn to the mirror's own canvas.
  const effects = new Set();
  function canvas() {
    const surface = { getContext: () => drawing };
    const ctx = {
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      fill() {
        if (surface === g.scene.mirror?.glass && this.fillStyle === '#763d37') effects.add('tracks');
      },
      fillRect(x, y) {
        if (
          surface === g.scene.mirror?.glass &&
          this.fillStyle === '#8a3931' &&
          x >= 0 &&
          x < 72 &&
          y >= 0 &&
          y < 16
        )
          effects.add('gravel');
      },
      drawImage(img, x, y, w, h) {
        if (
          surface === g.scene.mirror?.glass &&
          img === dust &&
          this.globalAlpha > 0 &&
          x + w > 0 &&
          x < 72 &&
          y + h > 0 &&
          y < 16
        )
          effects.add('dust');
      },
    };
    const drawing = new Proxy(ctx, { get: (target, key) => target[key] ?? noop });
    function noop() {}
    return surface;
  }
  try {
    context.document = { createElement: canvas };
    Object.assign(g, {
      canvas: canvas(),
      c: canvas().getContext(),
      clientWidth: 390,
      clientHeight: 844,
      touch: true,
    });
    g.fit();
    g.drawRoad();
    assert.equal(effects.size, 0);
    assert.equal(g.scene.mirror.glass.width, 72);
    const before = g.scene.mirror;
    until(g, () => g.run.p.time >= 6.0, powerslide);
    for (let i = 0; i < 60; i += 4) {
      for (let tick = 0; tick < 4; tick++) {
        powerslide(g);
        g.step(dt);
      }
      g.drawRoad();
    }
    assert.equal(g.scene.mirror, before);
    assert.deepEqual(effects, new Set(['tracks', 'gravel', 'dust']));
  } finally {
    context.document = previous;
  }
});

test('the grip wraps around the rim and clears the instrument panel throughout steering', () => {
  // Sample one side in the same mirrored coordinates used for both hands.
  for (let step = -56; step <= 56; step++) {
    const wheelAngle = Math.atan((step / 100) * 5) * 0.467;
    let angle = wheelAngle,
      x = 0,
      y = 0;
    const vertices = [];
    const stack = [];
    const transform = (u, v) => [
      x + u * Math.cos(angle) - v * Math.sin(angle),
      y + u * Math.sin(angle) + v * Math.cos(angle),
    ];
    const c = {
      rotate(a) {
        angle += a;
      },
      translate(u, v) {
        [x, y] = transform(u, v);
      },
      save() {
        stack.push([x, y, angle]);
      },
      restore() {
        [x, y, angle] = stack.pop();
      },
      lineTo(u, v) {
        vertices.push(transform(u, v));
      },
      beginPath() {},
      closePath() {},
      fill() {},
      stroke() {},
    };
    context.track.drawGrip(c, wheelAngle);
    const radii = vertices.map(([u, v]) => Math.hypot(u, v));
    assert.ok(Math.min(...radii) < 93, 'thumb inside the rim');
    assert.ok(
      vertices.every(([u, v]) => u > 44 || v < -83),
      'speed, gear and shift lights remain visible'
    );
    assert.ok(
      vertices.filter(([, v]) => v > 350).every(([u]) => u > 177),
      'sleeve continues off the side of the phone'
    );
  }
});

test('stage fuel responds to travel and throttle without changing the car', () => {
  const full = new Run();
  assert.equal(full.fuel, 1);
  drive(full, 1);
  assert.equal(full.fuel, 1);
  full.p.v = 10;
  drive(full, 1);
  assert.ok(full.fuel < 1);
  const fuel = full.fuel;
  const empty = new Run();
  Object.assign(empty.p, full.p);
  empty.fuel = 0;
  for (const run of [full, empty]) drive(run, 1, { gas: true });
  assert.ok(fuel - full.fuel > 1 - fuel);
  assert.equal(empty.fuel, 0);
  assert.deepEqual(full.p, empty.p);
  full.p.spin = 0.5;
  const before = full.fuel;
  drive(full, 0.6);
  assert.equal(full.p.spin, 0);
  assert.ok(full.fuel <= before);
});

test('the map follows Pine Pass, including the direction of every bend', () => {
  const { route, routeScale, routePoint } = context.track;
  assert.deepEqual(routePoint(-1), route[0]);
  assert.deepEqual(routePoint(2401), route.at(-1));
  for (const [w, h] of [
    [82, 58],
    [152, 97],
    [101, 38],
    [370, 45],
  ]) {
    const xy = routeScale(w, h);
    assert.equal(xy(routePoint(0))[0], 10);
    assert.ok(Math.abs(xy(routePoint(2400))[0] - (w - 16)) < 1e-6);
    for (const [x, y] of route.map(xy)) assert.ok(x >= 8 && x <= w - 8 && y >= 8 && y <= h - 8);
    for (const k of bends) {
      const [x, y] = xy(routePoint(k.a)),
        [u, v] = xy(routePoint(k.mid)),
        [a, b] = xy(routePoint(k.b));
      assert.equal(Math.sign((u - x) * (b - v) - (v - y) * (a - u)), k.side);
    }
  }
});

test('the trip computer fits the roof with whole-pixel map sizes and room for the controls', () => {
  const { portraitLayout, desktopLayout, consoleLayout } = context.track;
  const previous = context.document;
  context.document = { createElement: () => ({ getContext: () => ({}) }) };
  try {
    const g = Object.assign(Object.create(Game.prototype), { canvas: {}, c: {}, clientHeight: 1000 });
    for (let width = 360; width <= 3500; width += 3) {
      g.clientWidth = width;
      g.fit();
      const { w, h, buffer } = g;
      for (const touch of [false, true]) {
        const portrait = g.narrow ? portraitLayout(buffer.width, buffer.height, h, touch) : null;
        const desktop = g.narrow ? null : desktopLayout(w, h, touch, buffer);
        const row = consoleLayout(w, h, touch, portrait, desktop);
        const mapWidth = row.nx - row.mx - 5;
        assert.ok(Number.isInteger(mapWidth) && mapWidth >= 80);
        assert.ok(Number.isInteger(row.height) && row.height >= 42);
        assert.ok(row.noteWidth >= 80);
        assert.ok(row.camY >= (touch ? 56 : 52));
        if (portrait) assert.ok(row.y + row.height + 6 <= row.visor);
        if (row.stacked) assert.ok(row.right <= w - 60 && row.camY + (touch ? 40 : 31) < row.visor);
        else assert.ok(row.right + 6 <= w - (touch ? 153 : 131));
        if (desktop) {
          const left = ((desktop.x - 4) * w) / buffer.width,
            top = ((desktop.y - 4) * h) / buffer.height;
          assert.ok(row.right + 6 <= left || row.y + row.height + 6 <= top);
        }
      }
    }
  } finally {
    context.document = previous;
  }
});

// Driving-feel comparisons. No browser clock or setTimeout needed.
const setup = (id, value) => new Run({ ...tuning.defaults, [id]: value });
const tick = 1 / tuning.timing.simulationHz;
function entryAssist(enabled, speed = 22) {
  const run = setup('liftRecovery', enabled);
  Object.assign(run.p, { s: 85, v: speed });
  drive(run, 0.3, { steer: -1, gas: true }, 120);
  drive(run, 0.25, { steer: -1, drift: true }, 120);
  return run;
}
test('lift settles the opening slide, leaves the catch to the driver and expires', () => {
  const a = entryAssist(false),
    b = entryAssist(true);
  assert.deepEqual(a.p, b.p);
  for (const r of [a, b]) drive(r, 0.45, { steer: 1 });
  assert.ok(Math.abs(b.p.rate) < Math.abs(a.p.rate));
  assert.ok(Math.abs(b.p.wheel + b.p.slip) < 0.06);
  for (const r of [a, b]) {
    drive(r, 0.15, { steer: 1 });
    drive(r, 0.8);
  }
  assert.ok(Math.abs(b.p.o) < Math.abs(a.p.o));
  assert.equal(b.liftTime, 0);
  const held = entryAssist(true);
  drive(held, 1.4, { steer: -1 });
  assert.equal(held.p.spins, 1);
});
test('lift nudges both shoulders inward only after throttle, for a limited time', () => {
  for (const side of [-1, 1]) {
    for (const yaw of [-1, 1]) {
      const runs = [false, true].map((enabled) => {
        const run = setup('liftRecovery', enabled);
        Object.assign(run.p, {
          s: 10,
          v: 21,
          o: side * 2.45,
          yaw: yaw * 0.22 + side * 0.03,
          slip: yaw * 0.22,
          rate: yaw * 0.36,
        });
        drive(run, 0.025, { gas: true }, 120);
        drive(run, 0.45);
        return run;
      });
      assert.ok(Math.abs(runs[1].p.o) < Math.abs(runs[0].p.o));
      assert.ok(Math.abs(runs[1].p.slip) < Math.abs(runs[0].p.slip));
    }
  }
  for (const action of [{ brake: true }, { gas: true }, { drift: true }]) {
    const r = entryAssist(true);
    r.step({ ...coast, steer: 1 }, tick);
    assert.ok(r.liftTime > 0);
    r.step({ ...coast, ...action }, tick);
    assert.equal(r.liftTime, 0);
  }
  const r = setup('liftRecovery', true);
  Object.assign(r.p, { s: 20, v: 21, o: 1.8, slip: 0.24, yaw: 0.24 });
  r.step(coast, tick);
  assert.equal(r.liftTime, 0);
  r.wasGas = true;
  r.liftTime = tuning.lift.durationSec;
  for (let i = 0; i < Math.ceil(tuning.lift.durationSec / tick); i++) {
    Object.assign(r.p, { v: 21, o: 1.8, slip: 0.24, yaw: 0.24, rate: 0 });
    if (i === Math.ceil(tuning.lift.durationSec / tick) - 1) assert.ok(r.liftTime > 0);
    r.step(coast, tick);
  }
  assert.equal(r.liftTime, 0);
  r.step(coast, tick);
  assert.equal(r.liftTime, 0);
});
test('overlap honours the newest physical press, ignores repeats, and restores held aliases', () => {
  const g = race();
  const press = (code, repeat = false) =>
    g.key({ code, repeat, timeStamp: 100, target: { tagName: 'DIV' }, preventDefault() {} });
  press('KeyA');
  press('ArrowLeft');
  press('KeyD');
  press('KeyA', true);
  assert.equal(g.input().steer, 1);
  g.setSource(9, 'left', 110);
  assert.equal(g.input().steer, -1);
  g.setSource(9, null, 111);
  assert.equal(g.input().steer, 1);
  g.run.options.newestSteer = false;
  assert.equal(g.input().steer, 0);
  g.run.options.newestSteer = true;
  g.setSource('KeyD', null, 112);
  g.setSource('ArrowLeft', null, 113);
  assert.equal(g.input().steer, -1);
  g.pause();
  g.resume();
  assert.equal(g.input().steer, 0);
});
test('two fingers can switch within their own groups, let go outside and cancel cleanly', () => {
  const g = race(),
    saved = context.document;
  const events = [];
  try {
    context.document = {
      createElement: () => ({
        style: {},
        setPointerCapture(id) {
          events.push(id);
        },
        setAttribute() {},
      }),
    };
    const noop = () => {};
    Object.assign(g, {
      canvas: {},
      buttons: new Map(),
      active: new Set(),
      w: 450,
      h: 650,
      root: { ...g.root, appendChild: noop },
      shadowRoot: {},
      c: { fillRect: noop },
    });
    for (const [id, x, y] of [
      ['left', 0, 0],
      ['right', 90, 0],
      ['brake', 240, 0],
      ['gas', 330, 0],
      ['drift', 330, -90],
    ]) {
      g.button(id, id, x, y, 80, 80, noop, 'dark', null, true);
      g.buttons.get(id).getBoundingClientRect = () => ({ left: x, top: y, right: x + 80, bottom: y + 80 });
    }
    const a = g.buttons.get('left'),
      b = g.buttons.get('gas');
    const e = (pointerId, clientX, clientY = 25, timeStamp = 45) => ({
      pointerId,
      clientX,
      clientY,
      timeStamp,
      preventDefault: noop,
    });
    a.onpointerdown(e(1, 25));
    b.onpointerdown(e(2, 360));
    assert.deepEqual(events, [1, 2]);
    assert.equal(g.input().steer, -1);
    assert.ok(g.input().gas);
    a.onpointermove(e(1, 80 + tuning.touch.edgeGraceCssPx - 0.1));
    assert.equal(g.input().steer, -1);
    a.onpointermove(e(1, 80 + tuning.touch.edgeGraceCssPx + 0.1));
    assert.equal(g.input().steer, 0);
    a.onpointermove(e(1, 102));
    assert.equal(g.input().steer, 1);
    b.onpointermove(e(2, 265));
    assert.ok(g.input().brake && !g.input().gas);
    b.onpointermove(e(2, 360, -20));
    assert.ok(g.input().drift);
    a.onpointermove(e(1, 360));
    assert.ok(!g.input().gas);
    assert.equal(g.input().steer, 0);
    b.onpointercancel(e(2, 360));
    b.onlostpointercapture(e(2, 360));
    assert.ok(!g.input().drift);
    a.onpointerup(e(1, 10));
    g.run.options.touchGlide = false;
    a.onpointerdown(e(1, 25));
    a.onpointermove(e(1, 102));
    assert.equal(g.input().steer, -1);
    a.onpointerup(e(1, 102));
    assert.equal(g.input().steer, 0);
  } finally {
    context.document = saved;
  }
});
function tapGame(enabled = true) {
  const g = race();
  g.launched = true;
  g.run.p.v = 20;
  g.run.options.shortTaps = enabled;
  g.setSource('Space', 'drift', 100);
  g.setSource('Space', null, 115);
  assert.equal(g.input().drift, false);
  return g;
}
test('a released tap registers once inside its window and expires just outside', () => {
  const end = 100 + tuning.tap.captureWindowMs;
  for (const [time, enabled, hit] of [
    [end - 0.01, true, true],
    [end, true, true],
    [end + 0.01, true, false],
    [end - 0.01, false, false],
  ]) {
    const g = tapGame(enabled);
    g.step(tick, time);
    const peak = g.run.p.lock;
    assert.equal(peak > 0, hit);
    assert.equal(g.input().drift, false);
    g.step(tick, time + 1000 * tick);
    if (hit) assert.ok(g.run.p.lock < peak);
  }
  const g = tapGame();
  g.step(tick / 2, 119);
  assert.equal(g.run.p.lock, 0);
  g.step(tick / 2, 123);
  assert.ok(g.run.p.lock > 0);
  const held = tapGame();
  held.setSource('Space', 'drift', 116);
  held.step(tick, 125);
  const strength = held.run.p.lock;
  held.setSource('Space', null, 128);
  held.step(tick, 136);
  assert.ok(held.run.p.lock < strength);
});
test('no stale tap or lift after a pause, focus loss, spin, restart or replay', () => {
  for (const transition of ['pause', 'interrupt', 'spin', 'restart', 'replay']) {
    const g = tapGame();
    g.run.liftTime = 0.3;
    g.run.wasGas = true;
    if (transition === 'pause') {
      g.pause();
      g.resume();
    }
    if (transition === 'interrupt') {
      g.interrupt();
      g.resume();
    }
    if (transition === 'spin') {
      g.run.p.spin = tick;
      g.step(tick, 120);
    }
    if (transition === 'restart') {
      g.start();
      g.mode = 'race';
    }
    if (transition === 'replay') {
      g.watch([{ k: bends[0], a: 0, b: 1 }], 'race');
      g.endReplay();
    }
    assert.equal(g.run.liftTime, 0);
    assert.equal(g.run.wasGas, false);
    g.keys.add('KeyW');
    g.step(tick, 123);
    assert.equal(g.run.p.lock, 0, transition);
  }
});
test('a shallow graze still costs speed and a clean turn, steep hits keep the old loss', () => {
  const hit = (angle, enabled) => {
    const run = setup('lightScrapes', enabled);
    Object.assign(run.p, { s: 20, v: 22, o: tuning.rail.limitM - 0.001, yaw: angle });
    run.step(coast, tick);
    assert.equal(run.p.bumps, 1);
    return run;
  };
  for (const angle of [0.035, tuning.rail.grazeAngleRad - 0.0001]) {
    const r = hit(angle, true),
      old = hit(angle, false);
    assert.ok(r.p.v > old.p.v && r.p.v < 22);
    assert.equal(r.p.impact, old.p.impact);
    r.p.o = tuning.rail.limitM;
    r.p.yaw = angle;
    r.step(coast, tick);
    assert.equal(r.p.bumps, 1);
  }
  for (const angle of [tuning.rail.grazeAngleRad + 0.0001, 0.8])
    assert.deepEqual(hit(angle, true).p, hit(angle, false).p);
});
test('same timed slide and lift at 30, 60 and 144 Hz with each preset', () => {
  for (const enabled of [false, true]) {
    const samples = [30, 60, 144].map((hz) => {
      const r = new Run(Object.fromEntries(Object.keys(tuning.defaults).map((k) => [k, enabled])));
      Object.assign(r.p, { s: 85, v: 22 });
      drive(r, 1 / 3, { gas: true, steer: -1 }, hz);
      drive(r, 1 / 6, { steer: -1, drift: true }, hz);
      drive(r, 1 / 2, { steer: 1 }, hz);
      drive(r, 1, {}, hz);
      return r.frames;
    });
    assert.deepEqual(samples[0], samples[1]);
    assert.deepEqual(samples[0], samples[2]);
  }
});
test('a setup change after launch cannot overwrite a best and a restart keeps the preference', () => {
  const g = race();
  g.launched = true;
  g.pause();
  g.switchFeel('liftRecovery');
  assert.ok(g.practice);
  assert.equal(g.run.options.liftRecovery, false);
  g.best = 10;
  g.run.p.time = 5;
  g.run.best = () => [{ a: 0, b: 1, k: bends[0] }];
  g.finish();
  assert.equal(g.best, 10);
  assert.equal(g.newBest, false);
  g.start();
  assert.ok(!g.practice);
  assert.equal(g.run.options.liftRecovery, false);
});

test('input taps resolve on real physics ticks across frame rates with no repeated hold', () => {
  for (const hz of [30, 60, 144]) {
    const g = tapGame();
    const dt = 1 / hz;
    // A three-millisecond tap that falls entirely between two frame samples.
    g.missedTap = null;
    g.setSource(8, 'drift', 200);
    g.setSource(8, null, 203);
    for (let j = 1; j <= Math.ceil(hz * tick); j++) g.step(dt, 200 + j * dt * 1000);
    assert.ok(g.run.p.lock > 0);
    assert.equal(g.input().drift, false);
    const peak = g.run.p.lock;
    for (let j = 0; j < hz; j++) g.step(dt, 220 + j * dt * 1000);
    assert.ok(g.run.p.lock < peak / 100);
  }
});
test('full stage and three replay cuts finish at 30, 60 and 144 Hz', () => {
  for (const hz of [30, 60, 144]) {
    const g = race();
    for (let i = 0; i < 180 * hz && g.mode === 'race'; i++) {
      powerslide(g);
      g.step(1 / hz);
    }
    assert.equal(g.mode, 'replay');
    assert.equal(g.list.length, 3);
    assert.equal(g.run.highlights.length, bends.length);
    assert.equal(g.run.p.spins, 0);
    assert.equal(g.run.splits.length, context.track.splitCount);
    assert.equal(g.run.splits.at(-1), g.run.p.time);
    assert.ok(g.run.splits.every((t, i, a) => !i || t > a[i - 1]));
    const finishTime = g.run.p.time;
    for (let i = 0; i < 25 * hz && g.mode === 'replay'; i++) g.step(1 / hz);
    assert.equal(g.mode, 'result');
    assert.equal(g.run.p.time, finishTime);
  }
});

test('quick steering gives a modest, symmetric turn-in gain on gravel and still needs braking', () => {
  for (const side of [-1, 1]) {
    const previous = setup('quickTurn', false),
      quick = setup('quickTurn', true);
    for (const run of [previous, quick]) {
      run.p.v = 70 / 3.6;
      drive(run, 0.1, { steer: side });
    }
    const angle = side * quick.p.wheel,
      original = side * previous.p.wheel;
    assert.ok(angle > original * 1.1 && angle < original * 1.16);
    for (const run of [previous, quick]) drive(run, 0.3, { steer: side });
    const heading = (r) => side * (r.p.yaw - r.p.slip);
    assert.ok(heading(quick) > heading(previous));
    assert.ok(side * quick.p.o > side * previous.p.o);
    const fast = setup('quickTurn', true);
    fast.p.v = 100 / 3.6;
    drive(fast, 0.4, { steer: side });
    assert.ok(heading(fast) < heading(quick));
  }
});

test('the quick setting leaves high-speed input, opposite lock in a slide and neutral steering unchanged', () => {
  for (const [state, steer] of [
    [{ v: 36 }, 1],
    [{ v: 20, slip: 0.3, yaw: 0.3, rate: 0.5 }, -1],
    [{ v: 20, slip: -0.3, yaw: -0.3, rate: -0.5 }, 1],
    [{ v: 20, o: 1.5 }, 0],
  ]) {
    const runs = [false, true].map((enabled) => {
      const r = setup('quickTurn', enabled);
      Object.assign(r.p, state);
      drive(r, 0.1, { steer });
      return r;
    });
    assert.deepEqual(runs[0].p, runs[1].p);
  }
});

test('turning quick steering off retains every prior best-time key', () => {
  const { bestKey } = context.track;
  const past = ['liftRecovery', 'newestSteer', 'touchGlide', 'shortTaps', 'lightScrapes'];
  const keys = new Set();
  for (let index = 0; index < 2 ** past.length; index++) {
    const bits = index.toString(2).padStart(past.length, '0');
    const original = Object.fromEntries(past.map((id, i) => [id, bits[i] === '1']));
    const key = bestKey({ ...original, quickTurn: false });
    assert.equal(key, index ? 'feel-1-' + bits : 'pine-physics-2');
    keys.add(key);
    keys.add(bestKey({ ...original, quickTurn: true }));
  }
  assert.equal(keys.size, 2 ** (past.length + 1));
});

// Player tools can be tested independently of the selected handling profile.
function withStorage(callback) {
  const before = context.localStorage,
    store = new Map();
  context.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  try {
    callback(store);
  } finally {
    context.localStorage = before;
  }
}
function pressGameKey(g, code) {
  g.key({ code, target: { tagName: 'DIV' }, timeStamp: g.t * 1000, preventDefault() {} });
}
test('five independent persistent switches preserve the stage, handling profile and best', () => {
  withStorage((store) => {
    const g = race(),
      id = context.track.bestKey(g.run.options);
    g.keys.add('KeyW');
    g.step(dt);
    g.pause();
    const time = g.run.p.time;
    g.best = 140;
    assert.equal(context.track.featuresList.length, 5);
    for (const [key] of context.track.featuresList) {
      assert.equal(g.enabled(key), true);
      g.toggleFeature(key);
      assert.equal(g.enabled(key), false);
      assert.equal(store.get('switchback.v1.feature-' + key), '0');
      assert.equal(Object.values(g.features).filter((v) => !v).length, 1);
      g.toggleFeature(key);
      assert.equal(store.get('switchback.v1.feature-' + key), '1');
    }
    assert.equal(g.run.p.time, time);
    assert.equal(g.best, 140);
    assert.equal(context.track.bestKey(g.run.options), id);
    assert.equal(g.practice, false);
  });
});
test('braking distance grows with speed, shoulder and slip, and never applies the pedal', () => {
  const { brakingDistance, activeCue } = context.track;
  const g = race(),
    p = g.run.p,
    k = bends[0];
  Object.assign(p, { v: 30 });
  const d = brakingDistance(p, k.speed);
  assert.ok(d > 0 && d < k.a);
  assert.equal(brakingDistance({ ...p, v: k.speed / 3.6 }, k.speed), 0);
  for (const changes of [{ v: 35 }, { o: tuning.rail.limitM }, { slip: tuning.brakeCue.fullSlideRad }])
    assert.ok(brakingDistance({ ...p, ...changes }, k.speed) > d);
  p.s = k.a - d - 0.1;
  assert.equal(activeCue(p, null), null);
  p.s += 0.2;
  assert.equal(activeCue(p, null), k);
  assert.equal(activeCue({ ...p, spin: 1 }, k), null);
  assert.equal(activeCue(p, null, bends[1]), null);
  assert.equal(activeCue({ ...p, v: (k.speed + 2) / 3.6 }, k), k);
  assert.equal(activeCue({ ...p, v: k.speed / 3.6 }, k), null);
  const before = { ...p },
    tones = [];
  g.audio.beep = (...args) => tones.push(args);
  g.updateWarnings();
  g.updateWarnings();
  assert.deepEqual({ ...p }, before);
  assert.deepEqual(tones, [[tuning.brakeCue.toneHz, tuning.brakeCue.toneSec]]);
  g.toggleFeature('brakeCue');
  g.updateWarnings();
  assert.equal(g.warning, null);
  g.toggleFeature('brakeCue');
  g.updateWarnings();
  assert.equal(tones.length, 1);
  g.audio.muted = true;
  g.run.lastCue = -1;
  g.updateWarnings();
  assert.equal(g.warning, k);
  assert.equal(tones.length, 1);
});
test('all practice turns have a rolling approach, freeze on entry and repeat deterministically', () => {
  const g = race();
  g.pause();
  g.chooseTurn('pause');
  for (const k of bends) {
    assert.equal(g.pick, k.id);
    assert.equal(g.seedPreview.recorded, false);
    const p = g.seedPreview.p;
    assert.ok(p.s < k.a && p.s >= (bends[k.id - 1]?.b ?? 0));
    assert.ok(p.v > 0);
    g.startDrill();
    g.step(dt);
    assert.equal(g.run.p.time, 0);
    const pass = () => {
      g.keys.add('KeyW');
      until(g, () => g.mode === 'turnResult', undefined, 3000);
      assert.equal(g.run.splits.length, 0);
      assert.ok(g.run.p.spin || g.run.p.s >= k.b + tuning.highlights.endPadM);
      if (!g.run.p.spin) assert.equal(g.run.highlights.at(-1).k, k);
      return { ...g.run.p };
    };
    const result = pass();
    g.retryDrill();
    assert.deepEqual({ ...g.run.p }, { ...p });
    assert.deepEqual(pass(), result);
    g.chooseTurn('turnResult');
    g.pickStep(1);
  }
  assert.equal(g.pick, 0);
  g.leaveDrill();
  assert.equal(g.mode, 'pause');
  g.toggleFeature('cornerPractice');
  g.chooseTurn('pause');
  assert.equal(g.mode, 'pause');
});
test('practice, its replay, and a spin keep the paused run and previous record untouched', () => {
  withStorage((store) => {
    const g = race();
    until(g, () => g.run.p.s > 620, powerslide);
    g.pause();
    g.best = 123;
    const run = g.run,
      stage = JSON.stringify(run);
    g.chooseTurn('pause');
    g.pick = 0;
    g.previewSeed();
    assert.equal(g.seedPreview.recorded, true);
    const entry = g.seedPreview.p;
    assert.ok(
      run.frames.some((f) => f.s === entry.s && f.v === entry.v && f.o === entry.o && f.yaw === entry.yaw)
    );
    g.startDrill();
    g.keys.add('KeyS');
    g.step(dt);
    assert.ok(g.run.p.v < entry.v);
    g.keys.clear();
    g.keys.add('KeyW');
    until(g, () => g.mode === 'turnResult');
    g.instant();
    assert.equal(g.mode, 'replay');
    g.endReplay();
    assert.equal(g.mode, 'turnResult');
    g.retryDrill();
    g.run.p.spin = 1;
    g.keys.add('KeyW');
    g.step(dt);
    assert.equal(g.mode, 'turnResult');
    g.back();
    assert.equal(g.mode, 'pause');
    assert.equal(g.run, run);
    assert.equal(JSON.stringify(g.run), stage);
    assert.equal(g.practice, false);
    assert.equal(g.best, 123);
    assert.equal(store.size, 0);
    g.resume();
    g.step(dt);
    assert.equal(JSON.stringify(g.run), stage);
  });
});
test('unsafe approaches fall back to a centred car, with recorded frames left intact', () => {
  const { approachSeed } = context.track,
    r = new Run(),
    k = bends[0],
    p = approachSeed(r, k).p;
  r.frames = [{ ...p, o: 1, v: 25 }];
  assert.ok(approachSeed(r, k).recorded);
  for (const value of [
    { spin: 1 },
    { impact: 1 },
    { o: tuning.rail.limitM },
    { v: 0 },
    { yaw: 1 },
    { slip: 1 },
  ]) {
    r.frames = [{ ...p, ...value }];
    const result = approachSeed(r, k);
    assert.equal(result.recorded, false);
    assert.equal(result.p.o, 0);
  }
});
test('replay steering and pedals follow the interpolated shot, even on pause or with live input', () => {
  const g = race(),
    r = g.run;
  Object.assign(r.frames[0], { wheel: -tuning.steering.limitRad, throttle: 1 });
  r.frames.push({ ...r.frames[0], wheel: tuning.steering.limitRad, throttle: 0, brake: 1, lock: 1 });
  g.watch([{ a: 0, b: 1, k: bends[0] }], 'race');
  g.rec.frame = 0.25;
  g.frozen = true;
  g.keys.add('KeyW');
  g.step(dt);
  const input = context.track.inputLevels(r.sample(g.rec.frame));
  assert.deepEqual({ ...input }, { wheel: -0.5, gas: 0.75, brake: 0.25, drift: 0.25 });
  g.c = { fillRect() {} };
  g.w = 390;
  g.h = 844;
  g.button = () => {};
  let shown = 0;
  g.replayMeters = () => shown++;
  g.replayUI();
  g.toggleFeature('replayInputs');
  g.replayUI();
  assert.equal(shown, 1);
  assert.equal(g.rec.frame, 0.25);
});

test('key capture swaps conflicts, supports cancellation and falls back to stock bindings when disabled', () => {
  withStorage((store) => {
    const g = race();
    g.pause();
    g.openControls(false);
    const change = (id, code) => {
      g.binding = { id, index: 0 };
      pressGameKey(g, code);
    };
    change('gas', 'KeyA');
    assert.equal(g.keyActions().KeyA, 'gas');
    assert.equal(g.keyActions().KeyW, 'left');
    change('brake', 'Escape');
    assert.equal(g.mode, 'keys');
    assert.equal(g.keyActions().KeyS, 'brake');
    change('drift', 'KeyH');
    change('pause', 'KeyQ');
    assert.equal(context.track.readKeys().drift[0], 'KeyH');
    g.back();
    g.resume();
    pressGameKey(g, 'KeyA');
    assert.ok(g.input().gas);
    pressGameKey(g, 'KeyH');
    assert.ok(g.input().drift);
    g.setSource('KeyH', null, g.t * 1000 + 10);
    assert.equal(g.input().drift, false);
    pressGameKey(g, 'KeyQ');
    assert.equal(g.mode, 'pause');
    g.toggleFeature('customControls');
    assert.equal(g.keyActions().KeyA, 'left');
    g.openControls(false);
    assert.equal(g.mode, 'pause');
    g.toggleFeature('customControls');
    assert.equal(g.keyActions().KeyA, 'gas');
    store.set('switchback.v1.control-keys', '{}');
    assert.equal(context.track.readKeys().gas[0], 'KeyW');
  });
});
test('dragged pads use canvas coordinates and persist by orientation, with default positions recoverable', () => {
  withStorage(() => {
    const g = race();
    g.pause();
    g.openControls(true);
    Object.assign(g, {
      w: 390,
      h: 844,
      narrow: true,
      canvas: {
        getBoundingClientRect() {
          return { width: 195, height: 422 };
        },
      },
    });
    const original = g.layoutPads(),
      left = original[0],
      button = { style: {}, setAttribute() {}, setPointerCapture() {} };
    g.enableDrag(button, left);
    button.onpointerdown({ pointerId: 2, clientX: 30, clientY: 380, preventDefault() {} });
    button.onpointermove({ pointerId: 2, clientX: 50, clientY: 295 });
    button.onpointerup({ pointerId: 2 });
    const moved = g.layoutPads()[0];
    assert.equal(moved.x, left.x + 40);
    assert.equal(moved.y, left.y - 170);
    g.changePad(0, 0, tuning.controls.sizeStep);
    const bigger = g.layoutPads()[0];
    assert.ok(bigger.width > left.width);
    g.padLayouts = null;
    assert.deepEqual(g.layoutPads()[0], bigger);
    g.toggleFeature('customControls');
    assert.deepEqual(g.layoutPads(), original);
    g.toggleFeature('customControls');
    Object.assign(g, { w: 812, h: 376, narrow: false });
    assert.equal(g.layoutPads()[0].scale, 1);
    Object.assign(g, { w: 390, h: 844, narrow: true });
    assert.deepEqual(g.layoutPads()[0], bigger);
  });
});
test('all five touch targets remain inside the canvas and separate at size limits and after rotation', () => {
  const g = race();
  g.openControls(true);
  for (const [w, h, narrow] of [
    [390, 844, true],
    [390, 540, true],
    [812, 376, false],
    [560, 450, false],
    [540, 540, true],
    [390, 1083, true],
  ]) {
    Object.assign(g, { w, h, narrow });
    for (const pad of g.layoutPads()) {
      g.selectedPad = pad.id;
      for (const [dx, dy, ds] of [
        [-w, -h, 1],
        [w, h, 1],
        [0, 0, -2],
        [0, -h / 3, 1],
      ]) {
        g.changePad(dx, dy, ds);
        const current = g.layoutPads();
        assert.equal(current.length, 5);
        for (const a of current) {
          assert.ok(
            a.x >= 0 && a.y >= tuning.controls.editorTopPx && a.x + a.width <= w && a.y + a.height <= h
          );
          assert.ok(a.scale >= tuning.controls.minScale && a.scale <= tuning.controls.maxScale);
          assert.ok(Math.min(a.width, a.height) >= tuning.controls.minPadPx);
          for (const b of current)
            if (a !== b) {
              const gap = Math.max(
                a.x - b.x - b.width,
                b.x - a.x - a.width,
                a.y - b.y - b.height,
                b.y - a.y - a.height
              );
              assert.ok(gap >= tuning.controls.clearancePx);
            }
        }
      }
    }
  }
});
test('split crossing interpolates a physics tick and is independent of the display rate', () => {
  const results = [];
  for (const hz of [30, 60, 144]) {
    const r = new Run(),
      mark = tuning.sectors.intervalM;
    Object.assign(r.p, { s: mark - 0.03, v: 20, time: 40 });
    for (let i = 0; i < hz && !r.splits.length; i++) r.step({ ...coast, gas: true }, 1 / hz);
    assert.ok(r.splits[0] > 40 && r.splits[0] < 40 + 1 / tuning.timing.simulationHz);
    results.push(r.splits[0]);
  }
  assert.equal(new Set(results).size, 1);
});
test('only matching best splits are compared, and a new personal best keeps the old deltas on screen', () => {
  withStorage((store) => {
    const { splitInfo, referenceSplits, bestKey } = context.track;
    const g = race(),
      options = g.run.options,
      key = 'switchback.v1.' + bestKey(options);
    assert.equal(g.run.reference, null);
    until(g, () => g.mode === 'replay', powerslide);
    const best = g.best,
      times = [...g.run.splits];
    assert.equal(times.length, 4);
    assert.equal(splitInfo(g.run, 0).direction, undefined);
    assert.equal(Number(store.get(key)), best);
    assert.deepEqual([...referenceSplits(options, best)], times);
    assert.equal(referenceSplits({ ...options, quickTurn: false }, best), null);
    assert.equal(referenceSplits(options, best + 1), null);
    g.endReplay();
    g.chooseTurn('result');
    g.startDrill();
    g.leaveDrill();
    assert.equal(g.mode, 'result');
    g.start();
    assert.deepEqual([...g.run.reference], times);
    g.run.splits = times.map((v, i) => v + [1, 0, -0.123, -0.5][i]);
    g.run.p.time = best - 0.5;
    g.finish();
    assert.equal(splitInfo(g.run, 0).direction, 'BEHIND');
    assert.equal(splitInfo(g.run, 1).direction, 'EVEN');
    assert.equal(splitInfo(g.run, 2).label, '-0.12 S');
    assert.equal(splitInfo(g.run, 3).direction, 'AHEAD');
    const saved = store.get(key + '-splits');
    g.start();
    g.run.p.time = best + 1;
    g.finish();
    assert.equal(store.get(key + '-splits'), saved);
    g.start();
    g.practice = true;
    g.run.p.time = best - 3;
    g.finish();
    assert.equal(store.get(key + '-splits'), saved);
    for (const broken of [
      'undefined',
      JSON.stringify({ time: g.best, times, interval: 1 }),
      JSON.stringify({ time: g.best, times: [1, 2, 3, 4], interval: tuning.sectors.intervalM }),
    ]) {
      store.set(key + '-splits', broken);
      assert.equal(referenceSplits(options, g.best), null);
    }
    store.delete(key + '-splits');
    g.start();
    assert.equal(g.run.reference, null);
    assert.equal(g.best, best - 0.5);
  });
});

test('the opening cue allows for acceleration during reaction time at four display rates', () => {
  for (const hz of [30, 60, 120, 144]) {
    const g = race(),
      p = g.run.p,
      k = bends[0];
    g.keys.add('KeyW');
    let heard = null;
    g.audio.beep = (hz) => {
      if (hz === tuning.brakeCue.toneHz) heard = p.time;
    };
    for (let f = 0; f < hz * 10 && p.s < k.a; f++) {
      if (heard !== null && p.time - heard >= tuning.brakeCue.reactionSec) {
        g.keys.delete('KeyW');
        g.keys.add('KeyS');
      }
      g.step(1 / hz);
    }
    assert.ok(heard !== null && p.s >= k.a);
    assert.ok(Math.abs(p.v * 3.6 - k.speed) < 3);
  }
});

// The cockpit follows the actions after keyboard, touch and tap processing.
// Animation state must never control tyre forces or extend a short input.
test('hand reaches before pulling, keeps contact on release and returns to the steering wheel', () => {
  const q = tuning.handbrake;
  for (const hz of [30, 60, 120, 144]) {
    const r = new Run();
    let contacted = false,
      pulled = false,
      returning = false;
    for (let i = 0; i < hz; i++) {
      r.step({ ...coast, drift: i < hz / 4 }, 1 / hz);
      const { reach, travel } = r.lever;
      assert.ok(reach >= 0 && reach <= 1 && travel >= 0 && travel <= 1);
      if (travel > 0) {
        assert.equal(reach, 1);
        contacted = true;
      }
      if (travel === 1) pulled = true;
      if (pulled && reach < 1 && reach > 0) {
        assert.equal(travel, 0);
        returning = true;
      }
    }
    assert.ok(contacted && pulled && returning);
    assert.deepEqual(r.lever, context.track.leverRest());
    const previousLock = r.p.lock;
    drive(r, 0.5, { brake: true }, hz);
    // Regular Brake keeps both hands on the wheel when brakeTravelRatio is 0.
    assert.equal(q.brakeTravelRatio, 0);
    assert.deepEqual(r.lever, context.track.leverRest());
    assert.ok(r.p.lock <= previousLock);
    drive(r, 0.5, { brake: true, drift: true }, hz);
    assert.equal(r.lever.travel, 1);
    assert.equal(r.lever.reach, 1);
    drive(r, 0.5, { brake: true }, hz);
    assert.deepEqual(r.lever, context.track.leverRest());
    drive(r, 0.5, {}, hz);
    assert.deepEqual(r.lever, context.track.leverRest());
  }
});
test('a caught 15 ms handbrake tap reads on screen without extending wheel lock', () => {
  const g = tapGame();
  g.step(tick, 120);
  let peak = 0;
  for (let i = 1; i <= 120; i++) {
    const previous = g.run.p.lock;
    g.step(tick, 120 + i * 1000 * tick);
    assert.ok(g.run.p.lock < previous);
    peak = Math.max(peak, g.run.lever.travel);
  }
  assert.equal(peak, 1);
  assert.equal(g.run.lever.reach, 0);
  const ignored = tapGame(false);
  ignored.step(tick, 120);
  assert.equal(ignored.run.lever.reach, 0);
});
test('touch and keyboard pulls share the same path, including pre-start, pause, retry and reset', () => {
  const g = race();
  pressGameKey(g, 'KeyS');
  for (let i = 0; i < 24; i++) g.step(dt);
  assert.equal(g.run.p.time, 0);
  // Regular Brake alone never reaches for the hydraulic lever.
  assert.deepEqual(g.run.lever, context.track.leverRest());
  g.setSource('KeyS', null, 500);
  g.setSource(1, 'drift', 520);
  for (let i = 0; i < 24; i++) g.step(dt);
  assert.equal(g.run.lever.travel, 1);
  assert.equal(g.run.lever.reach, 1);
  const stage = g.run;
  g.pause();
  g.step(dt);
  assert.equal(stage.lever.travel, 1);
  g.chooseTurn('pause');
  g.startDrill();
  assert.equal(g.run.lever.reach, 0);
  g.setSource(2, 'brake', 1000);
  for (let i = 0; i < 20; i++) g.step(dt);
  assert.deepEqual(g.run.lever, context.track.leverRest());
  g.setSource(2, null, 1200);
  g.setSource(3, 'drift', 1220);
  for (let i = 0; i < 24; i++) g.step(dt);
  assert.equal(g.run.lever.travel, 1);
  assert.equal(g.run.lever.reach, 1);
  g.retryDrill();
  assert.equal(g.run.lever.reach, 0);
  g.leaveDrill();
  assert.equal(g.run, stage);
  g.resume();
  for (let i = 0; i < 36; i++) g.step(dt);
  assert.equal(g.run.lever.reach, 0);
  g.start();
  assert.deepEqual(g.run.lever, context.track.leverRest());
});
test('a pull has a fixed pivot and stays clear of speed and gear through countersteering', () => {
  const { leverPose, reachForBrake } = context.track;
  for (const layout of [
    [true, 177, true, 530],
    [false, 291, false, 320],
    [true, 177, true, 310],
    [false, 355, true, 320],
    [false, 215, true, 320],
  ]) {
    const rest = leverPose({ reach: 0, travel: 0 }, ...layout);
    for (let i = 0; i <= 20; i++) {
      const l = leverPose({ reach: 1, travel: i / 20 }, ...layout);
      assert.ok(Math.abs(l.x - Math.sin(l.tilt) * l.length - rest.ax) < 1e-6);
      assert.ok(Math.abs(l.y + Math.cos(l.tilt) * l.length - rest.ay) < 1e-6);
      assert.ok(l.y >= rest.y && l.scale >= 1);
      assert.ok(l.x + 12 * l.scale < layout[1]);
    }
    const limit =
      Math.atan(tuning.steering.limitRad * tuning.steering.wheelGain) * tuning.steering.wheelTravelRad;
    for (const a of [-limit, -limit / 2, 0, limit / 2, limit]) {
      for (let i = 0; i <= 20; i++) {
        let x = 0,
          y = 0,
          angle = 0,
          scale = 1;
        const stack = [];
        const transform = (u, v) => [
          x + scale * (u * Math.cos(angle) - v * Math.sin(angle)),
          y + scale * (u * Math.sin(angle) + v * Math.cos(angle)),
        ];
        const c = {
          rotate(r) {
            angle += r;
          },
          translate(u, v) {
            [x, y] = transform(u, v);
          },
          scale(f) {
            scale *= f;
          },
          save() {
            stack.push([x, y, angle, scale]);
          },
          restore() {
            [x, y, angle, scale] = stack.pop();
          },
          lineTo(u, v) {
            const [xx, yy] = transform(u, v);
            assert.ok(Number.isFinite(xx + yy));
            assert.ok(xx > 44 || yy < 244 || yy > 298);
          },
          beginPath() {},
          closePath() {},
          fill() {},
          stroke() {},
        };
        const l = leverPose({ reach: Math.min(1, i / 10), travel: Math.max(0, i / 10 - 1) }, ...layout);
        reachForBrake(c, a, layout[0] ? 328 : 324, l);
        assert.equal(stack.length, 0);
      }
    }
  }
});
test('the animation switch leaves physics, the clock and replay samples identical', () => {
  const run = () => {
    const r = new Run();
    Object.assign(r.p, { v: 24, s: 64 });
    drive(r, 0.3, { brake: true });
    drive(r, 0.5, { gas: true, steer: -1 });
    drive(r, 0.25, { drift: true, steer: -1 });
    // End on Slide so the lever is still held; regular Brake alone would rest.
    drive(r, 0.25, { steer: 1, brake: true, drift: true });
    return r;
  };
  const q = tuning.handbrake,
    old = q.enabled;
  try {
    const on = run();
    q.enabled = false;
    const off = run();
    assert.ok(on.lever.reach > 0);
    assert.equal(off.lever.reach, 0);
    assert.deepEqual(on.p, off.p);
    assert.deepEqual(on.frames, off.frames);
    assert.deepEqual(on.splits, off.splits);
  } finally {
    q.enabled = old;
  }
});
