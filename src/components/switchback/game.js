import tuning from './tuning.mjs';

/* Switchback Rally | original, dependency-free Canvas 2D time trial */
(() => {
  'use strict';
  const { car, steering, spin, rail, timing, highlights, lift, camera: lens } = tuning;
  const PI = Math.PI,
    TAU = 2 * PI,
    { abs, min, max, round, floor, ceil, sin, cos, sqrt, exp } = Math;
  const clamp = (v, a, b) => max(a, min(v, b)),
    lerp = (a, b, t) => a + (b - a) * t;
  const seed = (n) => () => ((n = (Math.imul(1664525, n) + 1013904223) | 0) >>> 0) / 4294967296;
  const pad = (n) => ('0' + n).slice(-2);
  function clock(t) {
    const ticks = round(t * 100);
    return pad(floor(ticks / 6000)) + ':' + pad(floor(ticks / 100) % 60) + '.' + pad(ticks % 100);
  }
  const ink = '#080f20',
    navy = '#15253a',
    white = '#fff8df',
    gold = '#ffca39',
    red = '#ff5433';
  function surface(w, h) {
    let c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').imageSmoothingEnabled = false;
    return c;
  }
  // Small pixel typeface. Rows are hex masks, most characters are five units wide.
  const masks = {
    A: '0e11111f111111',
    B: '1e11111e11111e',
    C: '0f10101010100f',
    D: '1e11111111111e',
    E: '1f10101e10101f',
    F: '1f10101e101010',
    G: '0f10101711110f',
    H: '1111111f111111',
    I: '07020202020207',
    J: '0701010111110e',
    K: '11121418141211',
    L: '1010101010101f',
    M: '111b1515111111',
    N: '11191513111111',
    O: '0e11111111110e',
    P: '1e11111e101010',
    Q: '0e11111115120d',
    R: '1e11111e141211',
    S: '0f10100e01011e',
    T: '1f040404040404',
    U: '1111111111110e',
    V: '11111111110a04',
    W: '1111111515150a',
    X: '11110a040a1111',
    Y: '11110a04040404',
    Z: '1f01020408101f',
    0: '0e11131519110e',
    1: '040c040404040e',
    2: '1e01010e10101f',
    3: '1e01010e01011e',
    4: '02060a121f0202',
    5: '1f10101e01011e',
    6: '0e10101e11110e',
    7: '1f010204080808',
    8: '0e11110e11110e',
    9: '0e11110f01010e',
    '.': '00000000000303',
    ':': '00020200020200',
    '/': '01010204081010',
    '-': '0000001f000000',
    '+': '0004041f040400',
    '!': '01010101010001',
    '?': '0e110102040004',
    '%': '19190204081313',
    "'": '01010000000000',
  };
  const letters = {};
  for (const [k, v] of Object.entries(masks)) {
    const rows = v.match(/../g).map((m) => parseInt(m, 16)),
      width = Math.max(...rows).toString(2).length;
    const dots = [];
    rows.forEach((r, y) => {
      for (let x = 0; x < width; x++) if (r & (1 << (width - 1 - x))) dots.push([x, y]);
    });
    letters[k] = { dots, width };
  }
  function box(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(round(x), round(y), round(x + w) - round(x), round(y + h) - round(y));
  }
  function text(c, s, x, y, k = 2, color = white, align = 'left', thick = 0, tracking = 1) {
    let chars = [...String(s).toUpperCase()].map((l) => letters[l]);
    const w = (chars.reduce((v, l) => v + (l?.width ?? 3) + tracking, 0) - tracking) * k + thick;
    x -= align === 'center' ? w / 2 : align === 'right' ? w : 0;
    c.fillStyle = color;
    for (const l of chars) {
      if (l)
        for (const [i, j] of l.dots) {
          const px = round(x + i * k),
            py = round(y + j * k);
          c.fillRect(px, py, round(x + (i + 1) * k) - px + thick, round(y + (j + 1) * k) - py);
        }
      x += ((l?.width ?? 3) + tracking) * k;
    }
  }
  function poly(c, color, pts) {
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(round(pts[i]), round(pts[i + 1]));
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function line(c, color, w, ...p) {
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(round(p[i]), round(p[i + 1]));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function oval(c, color, x, y, a, b = a) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, abs(a), abs(b), 0, 0, TAU);
    c.fill();
  }
  function plate(c, color, x, y, w, h, d = 3) {
    box(c, color, x + d, y, w - 2 * d, h);
    box(c, color, x, y + d, w, h - 2 * d);
  }
  // A stepped, hand-lettered, oblique arcade wordmark.
  const mark = {
    S: ['0111111', '1111111', '1100000', '1111110', '0111111', '0000011', '1111111', '1111110'],
    W: [
      '110000011',
      '110000011',
      '110010011',
      '110111011',
      '110111011',
      '111111111',
      '111101111',
      '011000110',
    ],
    I: ['111', '111', '111', '111', '111', '111', '111', '111'],
    T: ['11111111', '11111111', '00111000', '00111000', '00111000', '00111000', '00111000', '00111000'],
    C: ['0111111', '1111111', '1100000', '1100000', '1100000', '1100000', '1111111', '0111111'],
    H: ['1100011', '1100011', '1100011', '1111111', '1111111', '1100011', '1100011', '1100011'],
    B: ['1111110', '1111111', '1100011', '1111110', '1111111', '1100011', '1111111', '1111110'],
    A: ['0111110', '1111111', '1100011', '1100011', '1111111', '1111111', '1100011', '1100011'],
    K: ['1100011', '1100011', '1100110', '1111100', '1111100', '1100110', '1100011', '1100011'],
    R: ['1111110', '1111111', '1100011', '1100011', '1111110', '1111100', '1100110', '1100011'],
    L: ['11000', '11000', '11000', '11000', '11000', '11000', '11111', '11111'],
    Y: ['1100011', '1100011', '1100011', '0110110', '0011100', '0011100', '0011100', '0011100'],
  };
  function logo() {
    const canvas = surface(376, 118),
      c = canvas.getContext('2d');
    function word(str, x, y, size, sy, tint) {
      let px = x;
      const bars = [];
      for (let chr of str) {
        for (let j = 0; j < 8 * sy; j++) {
          let row = mark[chr][floor(j / sy)];
          for (const run of row.matchAll(/1+/g)) {
            bars.push([px + run.index * size + floor((sy * 8 - j) / 6) * 2, y + j, run[0].length * size, j]);
          }
        }
        px += (mark[chr][0].length + 1) * size;
      }
      for (let [dy, p, col] of [
        [6, 4, ink],
        [3, 3, '#6c3445'],
        [0, 3, ink],
        [2, 0, '#ae5340'],
        [0, 0, null],
      ]) {
        for (let [x1, y1, w, j] of bars)
          box(c, col || tint(j / (8 * sy)), x1 - p, y1 + dy - p, w + 2 * p, 1 + 2 * p);
      }
    }
    word('SWITCHBACK', 10, 4, 4.5, 6, (t) => (t < 0.54 ? '#fffdf0' : t < 0.93 ? '#ffe6b5' : '#ffbc79'));
    for (let i = 0; i < 3; i++) {
      let x = 3 + i * 11,
        y = 65 + i * 15;
      poly(c, ink, [x, y - 2, 81 - i * 5, y - 2, 76 - i * 5, y + 12, x, y + 12]);
      poly(c, [gold, '#ff8c22', red][i], [x + 3, y, 80 - i * 5, y, 76 - i * 5, y + 9, x + 3, y + 9]);
    }
    // Checkerboard tail.
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 6; i++) {
        const x = 301 + i * 10 - j * 3,
          y = 65 + j * 10;
        poly(c, (i + j) % 2 ? ink : white, [x, y, x + 11, y, x + 8, y + 10, x - 3, y + 10]);
      }
    word('RALLY', 65, 58, 6, 6, (t) =>
      t < 0.08 ? '#fff396' : t < 0.34 ? '#ffce34' : t < 0.54 ? '#ff9922' : t < 0.9 ? '#ff5920' : '#ed3c20'
    );
    return canvas;
  }
  const icons = {
    sound: [
      '0000100000100',
      '0001100010010',
      '0011100001001',
      '1111100100101',
      '1111100100101',
      '1111100100101',
      '0011100001001',
      '0001100010010',
      '0000100000100',
    ],
    mute: [
      '0000100000000',
      '0001100000000',
      '0011100100010',
      '1111100010100',
      '1111100001000',
      '1111100010100',
      '0011100100010',
      '0001100000000',
      '0000100000000',
    ],
    expand: [
      '11110001111',
      '10000000001',
      '10000000001',
      '10000000001',
      '00000000000',
      '00000000000',
      '00000000000',
      '10000000001',
      '10000000001',
      '10000000001',
      '11110001111',
    ],
    shrink: [
      '00010001000',
      '00010001000',
      '00010001000',
      '11110001111',
      '00000000000',
      '00000000000',
      '00000000000',
      '11110001111',
      '00010001000',
      '00010001000',
      '00010001000',
    ],
    pause: [
      '111000111',
      '111000111',
      '111000111',
      '111000111',
      '111000111',
      '111000111',
      '111000111',
      '111000111',
      '111000111',
      '111000111',
    ],
    play: ['11000000', '11110000', '11111100', '11111111', '11111111', '11111100', '11110000', '11000000'],
    flag: [
      '111111111111',
      '111001100111',
      '111001100111',
      '100110011001',
      '100110011001',
      '111001100111',
      '111001100111',
      '111111111111',
      '100000000000',
      '100000000000',
      '100000000000',
      '100000000000',
    ],
    pad: [
      '0011111111111100',
      '0111111111111110',
      '1111011111101111',
      '1111011111111011',
      '1100000110111111',
      '1111011111110111',
      '1111011111111111',
      '1111110000111111',
      '1111100000011111',
      '0111000000001110',
    ],
    pin: [
      '001111100',
      '011111110',
      '111000111',
      '110000011',
      '110000011',
      '111000111',
      '111111111',
      '011111110',
      '001111100',
      '000111000',
      '000010000',
    ],
    trophy: [
      '011111110',
      '111111111',
      '101111101',
      '101111101',
      '011111110',
      '000111000',
      '000010000',
      '000010000',
      '001111100',
    ],
    camera: [
      '111111110000',
      '111111110011',
      '111111110111',
      '111111111111',
      '111111111111',
      '111111110111',
      '111111110011',
      '111111110000',
    ],
    close: [
      '110000011',
      '011000110',
      '001101100',
      '000111000',
      '000010000',
      '000111000',
      '001101100',
      '011000110',
      '110000011',
    ],
  };
  function icon(c, name, x, y, k = 2, color = white) {
    const rows = icons[name];
    x -= (rows[0].length * k) / 2;
    y -= (rows.length * k) / 2;
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < rows[j].length; i++)
        if (rows[j][i] === '1') box(c, color, x + i * k, y + j * k, k, k);
  }

  // Pine Pass. Distances are metres. Signed bend angles are in degrees.
  const length = 2400,
    fps = timing.replayHz;
  const bends = [
    [82, 188, -67],
    [245, 349, 73],
    [406, 488, 38],
    [539, 645, -102],
    [692, 787, 55],
    [860, 949, -46],
    [991, 1108, 111],
    [1172, 1273, -64],
    [1320, 1418, -54],
    [1483, 1595, 96],
    [1647, 1725, -40],
    [1780, 1884, 63],
    [1946, 2068, -120],
    [2120, 2202, 51],
    [2232, 2336, 52],
  ].map(([a, b, angle], id) => ({
    id,
    a,
    b,
    angle,
    side: Math.sign(angle),
    mid: (a + b) / 2,
    speed:
      round(
        (3.6 * sqrt((timing.noteAccelMps2 * (b - a) * timing.noteMarginRatio) / ((abs(angle) * PI) / 180))) /
          timing.noteRoundKmh
      ) * timing.noteRoundKmh,
  }));
  function curve(s, k) {
    if (!k || s < k.a || s > k.b) return 0;
    const u = (s - k.a) / (k.b - k.a);
    return ((k.angle * PI) / 180 / (k.b - k.a) / 0.8) * min(1, u * 5, (1 - u) * 5);
  }
  const road = [];
  for (let i = 0, x = 0, z = 0, h = 0; i < length + 300; i++) {
    const k = bends.find((k) => i >= k.a && i < k.b);
    road.push({ x, y: 2.5 * sin(i * 0.014) + 1.4 * sin(i * 0.025) - 0.009 * i, z, h, k });
    const turn = curve(i + 0.5, k);
    x += sin(h + turn * 0.5);
    z += cos(h + turn * 0.5);
    h += turn;
  }
  function at(s) {
    s = clamp(s, 0, road.length - 2);
    const i = floor(s),
      f = s - i,
      a = road[i],
      b = road[i + 1];
    return {
      s,
      x: lerp(a.x, b.x, f),
      y: lerp(a.y, b.y, f),
      z: lerp(a.z, b.z, f),
      h: lerp(a.h, b.h, f),
      k: a.k,
    };
  }
  function point(p, o = 0, y = 0, d = 0) {
    return [p.x + cos(p.h) * o + sin(p.h) * d, p.y + y, p.z - sin(p.h) * o + cos(p.h) * d];
  }
  // Dynamic bicycle model. Positive angles turn right. Yaw is relative to
  // the road, slip is the body's heading minus the direction of travel.
  // Angular velocity is in the world frame. Distances are in metres.
  const frontArm = car.frontAxleM,
    rearArm = car.rearAxleM,
    wheelbase = frontArm + rearArm;
  const yawInertiaPerKg = car.yawInertiaPerKgM2;
  const stepSeconds = 1 / timing.simulationHz;
  // Stage records are separate from times set using the old centre assist.
  const recordKey = 'pine-physics-2';
  function initial() {
    return {
      s: 0,
      time: 0,
      v: 0,
      o: 0,
      lateral: 0,
      steer: 0,
      wheel: 0,
      slip: 0,
      yaw: 0,
      rate: 0,
      load: 0,
      lock: 0,
      brake: 0,
      impact: 0,
      bumps: 0,
      gear: 1,
      rpm: car.startRpmRatio,
      throttle: 0,
      spin: 0,
      spins: 0,
    };
  }

  // A tyre can only share its available grip between braking/drive and cornering.
  // Return force divided by vehicle mass, in metres per second squared.
  function tyre(alpha, grip, drive, stiffness, falloff) {
    const lateralLimit = sqrt(max(0, grip * grip - drive * drive));
    const sliding = clamp((abs(alpha) - car.tyreBreakRad) / car.tyreFadeRad, 0, 1);
    return lateralLimit * Math.tanh(alpha * stiffness) * (1 - sliding * falloff);
  }

  function forces(p, input, dt, shoulder, options) {
    const v = p.v;
    // Increase ordinary turn-in without changing the countersteer curve.
    // Fade with rear lock and slip so the transition into a slide is continuous.
    const quick = options.quickTurn
      ? (1 - p.lock) *
        clamp(
          (steering.quickFadeEndMps - v) / (steering.quickFadeEndMps - steering.quickFadeStartMps),
          0,
          1
        ) *
        clamp(
          (steering.quickFadeEndRad - abs(p.slip)) / (steering.quickFadeEndRad - steering.quickFadeStartRad),
          0,
          1
        )
      : 0;
    const response =
      input.steer === 0
        ? steering.unwindPerSec
        : input.overlap
          ? steering.overlapPerSec
          : input.steer * p.steer < 0
            ? steering.reversePerSec
            : lerp(steering.turnPerSec, steering.quickTurnPerSec, quick);
    p.steer += (input.steer - p.steer) * (1 - exp(-dt * response));
    const knee = lerp(steering.kneeSpeedMps, steering.quickKneeSpeedMps, quick);
    const range = steering.highSpeedLockRad + steering.extraLockRad / (1 + (v / knee) ** 2);
    const opposite =
      p.steer * p.slip < 0
        ? clamp((abs(p.slip) - steering.counterStartRad) * steering.counterGainPerRad, 0, 1)
        : 0;
    const target =
      p.steer *
      min(steering.limitRad, range + opposite * max(0, abs(p.slip) - range * steering.counterDeadbandRatio));
    p.wheel += clamp(target - p.wheel, -steering.rackRadPerSec * dt, steering.rackRadPerSec * dt);

    // An AWD hatch with front-biased service brakes. The handbrake disengages
    // engine drive and locks the rear wheels. Releasing it lets the tyres bite.
    p.brake += (Number(input.brake) - p.brake) * (1 - exp(-dt * car.brakePerSec));
    p.lock +=
      (Number(input.drift) - p.lock) * (1 - exp(-dt * (input.drift ? car.lockPerSec : car.releasePerSec)));
    const grip = car.gripMps2 * (1 - car.shoulderLossRatio * shoulder);
    const frontLimit = grip * (rearArm / wheelbase - p.load);
    const rearLimit = grip - frontLimit;
    const drive =
      input.gas && !input.brake && !input.drift ? car.driveMps2 * (1 - p.brake) * (1 - p.lock) : 0;
    const fxF = clamp(
      drive * car.frontDriveRatio - p.brake * car.frontBrakeMps2,
      -frontLimit * car.frontBrakeLimitRatio,
      frontLimit
    );
    const fxR = clamp(
      (drive * (1 - car.frontDriveRatio) - p.brake * car.rearBrakeMps2) * (1 - p.lock) - p.lock * rearLimit,
      -rearLimit,
      rearLimit
    );
    const u = v * cos(p.slip),
      w = -v * sin(p.slip);
    const alphaF = p.wheel - Math.atan2(w + frontArm * p.rate, max(car.minAxleSpeedMps, u));
    const alphaR = -Math.atan2(w - rearArm * p.rate, max(car.minAxleSpeedMps, u));
    const fyF = tyre(alphaF, frontLimit, fxF, car.frontStiffnessPerRad, car.frontSlideLossRatio);
    const fyR = tyre(alphaR, rearLimit, fxR, car.rearStiffnessPerRad, car.rearSlideLossRatio) * (1 - p.lock);
    const frontSide = fyF * cos(p.wheel) + fxF * sin(p.wheel);
    const longitudinal = fxF * cos(p.wheel) - fyF * sin(p.wheel) + fxR;
    const side = frontSide + fyR;
    // The axle forces create a yaw moment. Tyre scrub damps rotation.
    const torque = frontArm * frontSide - rearArm * fyR;
    const acceleration = longitudinal * cos(p.slip) - side * sin(p.slip);
    const normal = longitudinal * sin(p.slip) + side * cos(p.slip);
    p.load +=
      (clamp(longitudinal * car.weightTransferGain, car.minLoadRatio, car.maxLoadRatio) *
        min(1, v / car.rollingSpeedMps) -
        p.load) *
      (1 - exp(-dt * car.loadPerSec));
    // Blend out the dynamic equations close to rest, where slip angles
    // become singular. Follow the front wheels at walking pace.
    const dynamic = clamp((v - car.dynamicStartMps) / car.dynamicRangeMps, 0, 1);
    const slowSlip = -Math.atan((Math.tan(p.wheel) * rearArm) / wheelbase) * min(1, v / car.rollingSpeedMps);
    const slowRate = (-sin(slowSlip) * v) / rearArm;
    const oldRate = p.rate;
    p.rate +=
      dt *
      lerp(
        car.slowYawPerSec * (slowRate - p.rate),
        torque / yawInertiaPerKg - car.yawDampingPerSec * p.rate,
        dynamic
      );
    const rate = (oldRate + p.rate) * 0.5;
    p.slip +=
      dt *
      lerp(car.slowSlipPerSec * (slowSlip - p.slip), rate - normal / max(v, car.dynamicStartMps), dynamic);
    p.yaw += dt * rate;
    const resistance =
      car.rollResistanceMps2 +
      car.dragPerM * v * v +
      shoulder * (car.shoulderDragMps2 + v * car.shoulderDragPerSec);
    p.v = clamp(v + (acceleration - resistance) * dt, 0, car.topSpeedMps);
    if (p.v === 0) {
      p.rate = 0;
      p.slip = 0;
    }
    // Lose control at extreme sideslip or when a tight low-speed turn
    // carries momentum past a right angle to this one-way stage.
    const backwards = abs(p.yaw - p.slip) >= PI / 2;
    if (
      (abs(p.slip) > spin.thresholdRad && v > spin.minSpeedMps) ||
      (backwards && v > spin.reverseMinSpeedMps)
    ) {
      p.spin = spin.recoverySec;
      p.spins++;
    }
  }

  // A throttle lift can settle a drift. A powered handbrake entry defers
  // that single release until the handbrake comes off. Coasting never arms it.
  function recoverOnLift(p, input, dt, run) {
    const powered = input.gas && !input.brake && !input.drift;
    const release = !powered && !input.brake && !input.drift && (run.wasGas || run.heldSlide);
    run.heldSlide = input.drift && !input.brake && (run.wasGas || run.heldSlide);
    run.wasGas = powered;
    const slip = abs(p.slip);
    if (
      powered ||
      input.brake ||
      input.drift ||
      p.impact ||
      p.spin ||
      p.v < lift.minimumSpeedMps ||
      slip < lift.startSlipRad ||
      slip > lift.maxSlipRad
    ) {
      run.liftTime = 0;
      return;
    }
    if (release) run.liftTime = lift.durationSec;
    if (run.liftTime <= 0) return;
    const gain =
      (clamp((slip - lift.startSlipRad) / (lift.fullSlipRad - lift.startSlipRad), 0, 1) * run.liftTime) /
      lift.durationSec;
    run.liftTime = max(0, run.liftTime - dt);
    // Respect an intentional continuation of the drift. Never slow a catch.
    if (input.steer * p.slip > 0) return;
    if (p.rate * p.slip > 0) p.rate *= exp(-lift.yawDampingPerSec * gain * dt);
    const side = Math.sign(p.o);
    const off = clamp((abs(p.o) - lift.centreDeadbandM) / (lift.fullOffsetM - lift.centreDeadbandM), 0, 1);
    const returning = max(0, -side * p.v * sin(p.yaw - p.slip));
    const assist = off * max(0, 1 - returning / lift.returnSpeedMps) * gain;
    // Course = yaw - slip. If the nose already points back across the
    // road, align velocity toward it. Otherwise turn both together so
    // the correction cannot increase slip. Never set lateral position.
    const delta = (side * assist * lift.inwardAccelMps2 * dt) / p.v;
    if (side * p.slip < 0) p.slip += delta;
    else p.yaw -= delta;
  }

  function advance(p, input, dt, run) {
    const turn = curve(p.s, road[floor(p.s)].k);
    const shoulder = clamp((abs(p.o) - car.shoulderStartM) / car.shoulderWidthM, 0, 1);
    p.time += dt;
    p.impact = max(0, p.impact - rail.decayPerSec * dt);
    if (p.spin > 0) {
      run.resetInputs();
      // Past recoverable sideslip, scrub speed with the wheels sliding.
      // Keep the direction of momentum even as the body rotates.
      p.spin = max(0, p.spin - dt);
      p.rate *= exp(-spin.yawDecayPerSec * dt);
      p.yaw += p.rate * dt;
      p.slip += p.rate * dt;
      p.v = max(0, p.v - (input.brake ? spin.brakeMps2 : spin.coastMps2) * dt);
      if (!p.spin) {
        // Put the car back on the stage, keeping elapsed time and penalties.
        const { s, time, bumps, spins } = p;
        Object.assign(p, initial(), { s, time, bumps, spins });
        return;
      }
    } else {
      if (run.tapSec && run.options.shortTaps && !input.drift) {
        // A complete press between samples already ended. Account only for
        // the missed rise in rear lock, then let it decay on this very tick.
        p.lock += (1 - p.lock) * (1 - exp(-car.lockPerSec * run.tapSec));
      }
      run.tapSec = 0;
      forces(p, input, dt, shoulder, run.options);
      if (run.options.liftRecovery) recoverOnLift(p, input, dt, run);
    }

    // Convert world velocity to distance and offset along a curved road.
    // Apply the resulting velocity, including any lift correction, in the road frame.
    const course = p.yaw - p.slip;
    const ds = (max(0, p.v * cos(course)) * dt) / (1 - turn * p.o);
    p.lateral = p.v * sin(course);
    p.o += p.lateral * dt;
    p.s += ds;
    p.yaw -= turn * ds;
    if (abs(p.o) > rail.limitM) {
      const wall = Math.sign(p.o);
      p.o = wall * rail.contactReturnM;
      if (!p.impact) {
        p.bumps++;
        p.impact = 1;
        const incidence = abs(sin(course));
        const stock = clamp(
          rail.baseRetentionRatio - incidence * rail.incidenceGain,
          rail.minRetentionRatio,
          rail.maxRetentionRatio
        );
        // Fade to stock loss at the threshold. The bounce, shoulder drag,
        // clean-run penalty and repeat-contact protection stay intact.
        const graze =
          run.options.lightScrapes && cos(course) > 0
            ? clamp(1 - incidence / sin(rail.grazeAngleRad), 0, 1)
            : 0;
        p.v *= p.spin ? rail.spinRetentionRatio : lerp(stock, rail.grazeRetentionRatio, graze);
        run.liftTime = 0;
      }
      // Inelastic contact redirects the velocity along the rail. A locked
      // rear can still rotate around the contact point.
      const rebound = -wall * min(rail.reboundMaxRad, abs(sin(course)) * rail.reboundGainRad);
      if (!p.spin) {
        p.rate *= rail.yawRetentionRatio;
        p.slip *= rail.slipRetentionRatio;
      }
      p.yaw = rebound + p.slip;
      p.lateral = p.v * sin(rebound);
    }
    p.gear = 1 + car.shiftMps.filter((x) => p.v >= x).length;
    p.rpm = clamp(
      (p.v + car.rpmOffsetMps) / car.redlineMps[p.gear - 1] + p.lock * car.lockRpmRatio,
      car.idleRpmRatio,
      1
    );
  }

  // Animate downstream of input. A short tap must be readable even if
  // pressure at the rear axle has already fallen by the next drawing frame.
  const leverConfig = tuning.handbrake;
  const leverRest = () => ({ reach: 0, travel: 0, target: 0, dwell: 0 });
  const easePose = (x) => x * x * (3 - 2 * x);
  function moveLever(state, command, dt, tap = false) {
    const q = leverConfig;
    if (!q.enabled) return;
    const demand = command.drift || tap ? 1 : command.brake ? clamp(q.brakeTravelRatio, 0, 1) : 0;
    if (demand > state.target) {
      state.target = demand;
      state.dwell = q.minGripSec;
    }
    if (state.reach < 1 && state.target > 0) {
      const step = min(dt, (1 - state.reach) * q.reachSec);
      state.reach = min(1, state.reach + step / q.reachSec);
      dt -= step;
    }
    if (state.target > state.travel) {
      const step = min(dt, (state.target - state.travel) * q.pullSec);
      state.travel = min(state.target, state.travel + step / q.pullSec);
      dt -= step;
    }
    if (state.dwell > 0) {
      const step = min(dt, state.dwell);
      state.dwell -= step;
      dt -= step;
    }
    if (state.dwell <= 0) state.target = demand;
    if (state.travel > state.target) {
      const step = min(dt, (state.travel - state.target) * q.releaseSec);
      state.travel = max(state.target, state.travel - step / q.releaseSec);
      dt -= step;
    }
    if (!state.target && !state.travel) state.reach = max(0, state.reach - dt / q.returnSec);
  }

  // Project a long hydraulic lever onto the dash. The bottom pivot stays
  // fixed while the grip moves closer to the camera along its throw.
  function leverPose(state, portrait, halfWidth, touch, floorY) {
    const q = leverConfig;
    const tight = touch && (portrait ? floorY < q.tightFloorPx : halfWidth < q.tightHalfWidthPx);
    const seat = tight
      ? q.tight
      : portrait
        ? q.tall
        : halfWidth < (touch ? q.touchHalfWidthPx : q.compactHalfWidthPx)
          ? q.compact
          : q.wide;
    const pull = easePose(state.travel);
    const theta = q.throwRad * pull;
    const scale = 1 / (1 - sin(theta) * q.depthRatio);
    const x = seat.gripXPx + seat.sweepPx * (q.throwRad ? sin(theta) / sin(q.throwRad) : 0);
    const y =
      q.eyeYPx + (q.hingeYPx - q.eyeYPx - (q.hingeYPx - (seat.gripYPx ?? q.gripYPx)) * cos(theta)) * scale;
    return {
      x,
      y,
      scale,
      inset: seat === q.tall || seat === q.compact,
      reach: easePose(state.reach),
      pull,
      ax: seat.hingeXPx,
      ay: q.hingeYPx,
      roll: seat.armRad,
      tilt: Math.atan2(x - seat.hingeXPx, q.hingeYPx - y),
      length: Math.hypot(x - seat.hingeXPx, q.hingeYPx - y),
    };
  }

  class Run {
    constructor(options = tuning.defaults) {
      this.options = { ...options };
      this.resetInputs();
      this.p = initial();
      this.lever = leverRest();
      this.frames = [{ ...this.p }];
      this.highlights = [];
      this.next = 0;
      this.accumulator = 0;
      this.ticks = 0;
      this.fuel = 1;
      this.splits = [];
      this.announced = 0;
      this.reference = null;
      this.lastCue = -1;
      this.stopAt = length;
    }
    resetInputs() {
      this.liftTime = 0;
      this.wasGas = false;
      this.heldSlide = false;
      this.tapSec = 0;
    }
    step(input, dt) {
      // Identical simulation steps for a 30 Hz phone and a 144 Hz monitor.
      this.accumulator += dt;
      while (
        this.accumulator + 1e-10 >= stepSeconds &&
        this.p.s < this.stopAt &&
        !(this.rehearsal && this.p.spin)
      ) {
        this.accumulator -= stepSeconds;
        this.tick(input);
      }
    }
    tick(input) {
      const p = this.p;
      const previous = p.s;
      moveLever(this.lever, input, stepSeconds, this.tapSec > 0);
      advance(p, input, stepSeconds, this);
      // Crossing times come from simulation ticks. Match the stage clock
      // exactly at the finish, including on the first record for this setup.
      if (!this.rehearsal) {
        while (this.splits.length < splitCount && p.s >= splitDistance(this.splits.length)) {
          const mark = splitDistance(this.splits.length);
          const fraction = p.s > previous ? clamp((mark - previous) / (p.s - previous), 0, 1) : 1;
          this.splits.push(mark === length ? p.time : p.time - (1 - fraction) * stepSeconds);
        }
      }
      p.throttle = Number(input.gas && !input.brake && !input.drift && !p.spin);
      // Stage fuel is telemetry only. Keep it with the run across spin recovery.
      const burn =
        (timing.fuelStageRatio * (p.s - previous)) / length +
        p.throttle * (timing.fuelIdlePerSec + timing.fuelRevPerSec * p.rpm) * stepSeconds;
      this.fuel = max(0, this.fuel - burn);
      if (++this.ticks % (1 / stepSeconds / fps) === 0) this.frames.push({ ...p });
      const k = bends[this.next];
      if (k && p.s >= k.b + highlights.endPadM) {
        const log = this.frames;
        let start = log.length - 1,
          apex = start;
        while (apex > 0 && log[apex].s > k.mid) apex--;
        while (start > 0 && log[start].s > k.a - highlights.startPadM) start--;
        // Evaluate continuous runs only. Never interpolate across a recovery.
        // A caught slide outranks a big slip angle that ended in a spin.
        let a = start,
          b = start,
          bestValue = -Infinity;
        let spun = false;
        for (let i = start; i < log.length; ) {
          if (log[i].spin) {
            spun = true;
            i++;
            continue;
          }
          const first = i;
          let moment = i,
            value = -Infinity;
          while (i < log.length && !log[i].spin) {
            const f = log[i];
            const opposite = f.wheel * f.slip < 0 && abs(f.slip) > highlights.counterRad;
            const merit =
              min(abs(f.slip), highlights.maxSlipRad) * f.v * (opposite ? highlights.counterGain : 1) -
              highlights.apexCostPerM * abs(f.s - k.mid);
            if (merit > value) {
              value = merit;
              moment = i;
            }
            i++;
          }
          const last = i - 1;
          if (last === first) continue;
          value -= max(0, round(highlights.leadSec * fps) - (last - first));
          if (value > bestValue) {
            bestValue = value;
            b = min(
              last,
              max(first + round(highlights.leadSec * fps), moment + round(highlights.tailSec * fps))
            );
            a = max(
              first,
              min(moment - round(highlights.leadSec * fps), b - round(highlights.leadSec * fps))
            );
          }
        }
        const samples = log.slice(a, b + 1);
        let v = 0,
          slide = 0,
          peak = 0,
          wide = 0;
        for (const f of samples) {
          v += f.v;
          slide += abs(f.slip) * f.v;
          peak = max(peak, abs(f.slip));
          if (abs(f.o) > highlights.wideM) wide++;
        }
        const clean = !spun && p.bumps === log[start].bumps;
        const score =
          (v + slide * highlights.slideGain - highlights.wideCost * wide) / samples.length +
          abs(k.angle) * highlights.angleGainPerDeg +
          (clean ? highlights.cleanBonus : 0) -
          (spun ? highlights.spinCost : 0);
        this.highlights.push({
          k,
          a,
          b,
          apex,
          score,
          peak,
          clean,
          spun,
          speed: round((v / samples.length) * 3.6),
        });
        this.next++;
      }
    }
    best() {
      return [...this.highlights].sort((a, b) => b.score - a.score).slice(0, highlights.count);
    }
    sample(n) {
      const i = clamp(floor(n), 0, this.frames.length - 1),
        a = this.frames[i],
        b = this.frames[i + 1] || a;
      const f = clamp(n - i, 0, 1),
        p = {};
      for (let k in a) p[k] = lerp(a[k], b[k], f);
      return p;
    }
  }
  function view(origin, h, pitch, f, x, y) {
    const sh = sin(h),
      ch = cos(h),
      sp = sin(pitch),
      cp = cos(pitch);
    return function (q) {
      const dx = q[0] - origin[0],
        dy = q[1] - origin[1],
        dz = q[2] - origin[2];
      const z = dx * sh + dz * ch,
        depth = z * cp + dy * sp;
      const scale = f / max(0.14, depth);
      return [x + (dx * ch - dz * sh) * scale, y - (dy * cp - z * sp) * scale, depth, scale];
    };
  }
  // The replay lens faces upstream. Close the lead distance as the driver
  // enters the bend, then slow the approach close to the front bumper.
  function camera(p, w, h, replay, reduced = false) {
    const r = at(p.s),
      slope = (at(p.s + lens.slopeProbeM).y - r.y) / lens.slopeProbeM;
    if (!replay) {
      const shake = reduced ? 0 : clamp(lens.shakeRatio, 0, 1);
      const bump = abs(p.o) > lens.shoulderM ? lens.roughBobM : lens.roadBobM;
      const look = reduced
        ? clamp(p.yaw - lens.reducedSlipGain * p.slip, -lens.reducedLimitRad, lens.reducedLimitRad)
        : p.yaw - lens.lookSlipGain * clamp(p.slip, -lens.lookLimitRad, lens.lookLimitRad);
      return {
        pos: point(
          r,
          p.o,
          lens.eyeHeightM + shake * (sin(p.s * lens.bobRadPerM) * bump + p.impact * lens.impactRiseM)
        ),
        h: r.h + look,
        pitch: slope * cos(look) + lens.pitchRad,
        f: max(w * lens.focalWidthRatio, h * lens.focalHeightRatio),
        cy: h * lens.horizonRatio,
        roll:
          shake *
          (-p.steer * lens.rollRad * min(p.v / lens.fullRollMps, 1) +
            p.impact * lens.impactRollRad * sin(p.time * lens.impactRadPerSec)),
      };
    }
    const { k, progress: u, style } = replay,
      shot = tuning.replayCamera;
    const side = style === 1 ? k.side : -k.side;
    const lead = shot.leadM[style] * (1 - u) ** shot.easingPower + shot.finishM[style];
    const up = at(p.s + lead);
    const placement = point(up, lerp(0, p.o, u * shot.lateralGain) + side * shot.sideM[style]);
    const base = point(r, p.o),
      yaw = r.h + p.yaw;
    const bearing = Math.atan2(placement[0] - base[0], placement[2] - base[2]);
    const diff = Math.atan2(sin(bearing - yaw), cos(bearing - yaw));
    // Even at full opposite lock the front stays in view.
    const angle = yaw + clamp(diff, -shot.bearingMaxRad, shot.bearingMaxRad);
    const y = shot.heightM[style] + shot.verticalMoveM[style] * (style === 1 ? u : 1 - u);
    const origin = [base[0] + sin(angle) * lead, up.y + y, base[2] + cos(angle) * lead];
    const target = point(r, p.o, shot.targetHeightM, shot.targetLeadM);
    const dx = target[0] - origin[0],
      dz = target[2] - origin[2];
    const f =
      lerp(shot.longLensRatio[style], shot.shortLensRatio[style], 1 - (1 - u) ** shot.easingPower) *
      min(
        w * (1 + shot.portraitGain * clamp((shot.aspectThreshold - w / h) * shot.aspectGain, 0, 1)),
        h * shot.maxFocalRatio
      );
    return {
      pos: origin,
      h: Math.atan2(dx, dz),
      pitch: Math.atan2(target[1] - origin[1], Math.hypot(dx, dz)),
      f,
      cy: h * (shot.horizonRatio + shot.horizonShiftRatio * (1 - u)),
      roll: 0,
    };
  }

  // A full turn of pixel scenery, with the same light on the pass and in
  // the rear-facing replay lens. The panorama is built once per stage.
  const span = 2048;
  function skyArt() {
    const w = span,
      h = 316,
      horizon = 225,
      canvas = surface(w, h),
      c = canvas.getContext('2d');
    const rnd = seed(2071);
    const dusk = c.createLinearGradient(0, 6, 0, 202);
    for (const [f, col] of [
      [0, '#363267'],
      [0.42, '#854c7f'],
      [0.58, '#d4526b'],
      [0.72, '#ff754c'],
      [0.84, '#ffaf54'],
      [1, '#ee8564'],
    ])
      dusk.addColorStop(f, col);
    box(c, dusk, 0, 0, w, h);
    for (const x of [686, 1707]) {
      const glow = c.createRadialGradient(x, 151, 16, x, 151, 118);
      glow.addColorStop(0, '#ffbc41df');
      glow.addColorStop(0.47, '#ff812374');
      glow.addColorStop(1, '#f8612000');
      box(c, glow, x - 120, 30, 240, 240);
      for (let j = -16; j <= 16; j++) {
        const half = round(sqrt(16.5 ** 2 - j * j));
        box(c, '#fff299', x - half, 152 + j, half * 2, 1);
      }
    }
    // Frayed cloud banks with a lit lower edge and thin horizontal wisps.
    for (let i = 0; i < 150; i++) {
      const x = rnd() * w,
        y = 42 + rnd() * 121,
        n = 4 + floor(rnd() * 14);
      const highlight = y > 130 ? '#ffe090' : y > 97 ? '#ffaa72' : '#ec727b';
      const body = y > 130 ? '#ff9459' : y > 97 ? '#fd7761' : '#de5f74';
      const slope = rnd() * 0.18 + 0.03;
      for (let j = 0; j < n; j++) {
        const t = j / n,
          off = j * 5,
          sy = y - off * slope + (rnd() - 0.5) * 5;
        const a = 2 + floor(sin(PI * t) * (1 + rnd() * 5));
        const width = 3 + rnd() * 16;
        for (const dx of x + off + width > w ? [0, -w] : [0]) {
          c.globalAlpha = 0.75;
          box(c, body, x + dx + off, sy, width, a);
          box(c, highlight, x + dx + off - 2, sy + a - 1, width * (0.25 + rnd()), 1);
          if (j % 3 === 0) box(c, highlight, x + dx + off - 10, sy + a + 2, width * 0.55, 1);
        }
      }
    }
    c.globalAlpha = 1;
    // Periodic octave noise so that the mountains join at north.
    const lattice = Float32Array.from({ length: w * 64 }, () => rnd() - 0.5);
    function noise(x, y, size) {
      x /= size;
      y /= size;
      const u = floor(x),
        v = floor(y),
        m = w / size - 1;
      const a = (v & 63) * w,
        b = ((v + 1) & 63) * w;
      return lerp(
        lerp(lattice[a + (u & m)], lattice[a + ((u + 1) & m)], x - u),
        lerp(lattice[b + (u & m)], lattice[b + ((u + 1) & m)], x - u),
        y - v
      );
    }
    function rough(x, z) {
      return (
        7 * noise(x, z, 16) +
        4.4 * noise(x, z, 8) +
        2.8 * noise(x, z, 4) +
        1.85 * noise(x, z, 2) +
        1.3 * noise(x, z, 1)
      );
    }
    const peaks = [
      [0, 43],
      [35, 57],
      [74, 40],
      [150, 75],
      [173, 63],
      [187, 66],
      [252, 39],
      [293, 55],
      [332, 44],
      [405, 68],
      [421, 60],
      [438, 63],
      [470, 53],
      [541, 85],
      [575, 63],
      [583, 67],
      [628, 48],
      [649, 55],
      [698, 32],
      [764, 67],
      [802, 47],
      [854, 57],
      [887, 50],
      [936, 77],
      [949, 68],
      [967, 71],
      [1026, 37],
      [1082, 57],
      [1124, 47],
      [1186, 76],
      [1211, 61],
      [1236, 68],
      [1318, 40],
      [1376, 66],
      [1420, 54],
      [1498, 87],
      [1520, 72],
      [1536, 75],
      [1575, 53],
      [1611, 62],
      [1671, 39],
      [1695, 41],
      [1719, 34],
      [1802, 74],
      [1828, 55],
      [1877, 65],
      [1946, 34],
      [1985, 59],
      [2019, 41],
      [2033, 48],
      [w, 43],
    ];
    // Sweep successive ridges forward from the summit, letting each spur
    // branch and cast its own shadow. The snow line follows the local slope.
    const ridge = new Float32Array(w);
    for (let j = 1; j < peaks.length; j++) {
      const [x0, y0] = peaks[j - 1],
        [x1, y1] = peaks[j];
      for (let x = x0; x < x1; x++) ridge[x] = lerp(y0, y1, (x - x0) / (x1 - x0));
    }
    for (let x = 0; x < w; x++) {
      const y = horizon - 47 - 8 * sin((TAU * 14 * x) / w) - rough(x, 107);
      box(c, '#bb617c', x, y, 1, 224 - y);
      box(c, '#ee8379', x, y, 1, 1 + max(0, 179 - y) * rnd() * 0.51);
    }
    const row = new Float32Array(w),
      last = new Float32Array(w).fill(230);
    const snow = ['#795e8d', '#a881a5', '#e88895', '#ff9976', '#ffbe83', '#ffdfa5'];
    const granite = ['#453e6a', '#594678', '#775282', '#995880', '#ce6779', '#ee8273'];
    const haze = ['#65507f', '#80537e', '#a55f80', '#c3687b', '#ec7f78', '#f39877'];
    for (let z = 0; z <= 58; z++) {
      for (let x = 0; x < w; x++) {
        const u = x + z * 0.73 + z * 0.74 * noise(x, z * 0.53, 32) + min(z, 17) * 0.2 * noise(x, z * 0.55, 8);
        const i = floor(u),
          r = lerp(ridge[i & (w - 1)], ridge[(i + 1) & (w - 1)], u - i);
        row[x] =
          horizon - r + z * 0.93 + rough(u, z * 0.58) + min(z * 0.32, 8) * noise(x + z * 0.63, z * 0.38, 8);
      }
      for (let x = 0; x < w; x++) {
        const y = row[x],
          lit = (row[(x + 2) & (w - 1)] - row[(x - 2) & (w - 1)]) * 0.32;
        const facet = lit + 0.47 * noise(x + z * 0.6, z * 0.36, 4) + 0.14 * (rnd() - 0.5);
        const level = clamp(floor(2 + 2.2 * facet), 0, 5);
        const frost = y < 166 + noise(x + z * 0.45, z * 0.3, 8) * 14 + 4 * facet - z * 0.19;
        const color = (frost ? snow : y > 185 + 5 * noise(x, z, 8) ? haze : granite)[level];
        const from = min(round(y), round(last[x]));
        box(c, color, x, from, 1, round(y) - from + 2);
        if (z === 0 || y < last[x] - 1.5) box(c, snow[min(5, level + 1)], x, y, 1, 1);
        last[x] = y;
      }
    }
    // Alpine valley. Leave a channel between the staggered ridgelines
    // for the river to pick up small reflections of the sky.
    const slopes = ['#754f76', '#584775', '#3e3e67', '#2a3a5c', '#1b324e'];
    for (let layer = 0; layer < 5; layer++) {
      const ink = slopes[layer];
      for (let x = 0; x < w; x++) {
        const dx = (x + 1024 - 665) % 1024;
        const valley = clamp(1 - min(dx, 1024 - dx) / 140, 0, 1);
        const edge = round(
          183 +
            layer * 7 +
            10 * valley +
            (1 - valley) *
              (9 * sin((TAU * (6 + layer) * x) / w + layer * 2) + 7 * sin((TAU * 11 * x) / w + layer)) +
            rough(x, 173 + layer * 18) * 0.62
        );
        box(c, ink, x, edge, 1, h - edge);
        const ht = floor(1 + rnd() * (0.7 + layer * 0.68));
        box(c, ink, x, edge - ht, 1, ht + 2);
        if (layer > 0) {
          for (let j = 0; j < 3; j++) {
            const y = edge + floor(rnd() * 10);
            if (rnd() < 0.24) box(c, slopes[layer - 1], x, y, 1, 1 + floor(rnd() * 2));
          }
        }
        if (layer > 1 && rnd() < 0.24) box(c, ink, x - 1, edge - ht + 2, 3, 4);
      }
      if (layer === 1) {
        for (const center of [665, 1689]) {
          let prev = center + 15;
          for (let j = 0; j <= 18; j++) {
            const x = round(center + 17 * cos(j * 0.73) - j * 1.4);
            const dx = abs(x - prev),
              y = 192 + j;
            box(c, '#a96278', min(x, prev) - j * 0.25, y, dx + j * 0.5, 2);
            box(c, j % 3 ? '#fe9565' : '#ffc075', min(x, prev), y, dx + 1 + j * 0.23, 1);
            prev = x;
          }
        }
      }
    }
    for (let i = 0; i < 1680; i++) {
      const x = floor(rnd() * w),
        base = 223 + sin((x * TAU * 13) / w) * 3 + rnd() * 9,
        t = 3 + floor(rnd() * 14);
      const col = i % 3 ? '#172c48' : '#132942';
      for (let j = 0; j < t; j += 2)
        box(c, col, x - floor(j * 0.16), base - t + j, 1 + 2 * floor(j * 0.16), 3);
    }
    // The nearest ridgeline falls away on steep descents.
    for (let x = 0; x < w; x++) {
      const y = 235 + 5 * sin((x * TAU * 9) / w) + 6 * cos((x * TAU * 5) / w);
      const height = round(6 + 14 * rnd() ** 2);
      box(c, '#142942', x, y, 1, h - y);
      if (rnd() < 0.36) {
        const col = rnd() > 0.55 ? '#142942' : '#12263e';
        for (let j = 0; j < height; j += 2) {
          const size = floor(j * (0.14 + 0.1 * rnd()));
          box(c, col, x - size, y - height + j, 1 + size * 2, 4);
        }
      }
    }
    for (let x = 0; x < w; x++) {
      const y = 254 + 11 * cos((x * TAU * 7) / w) + sin((x * TAU * 5) / w) * 4;
      const height = round(12 + 22 * rnd() ** 2);
      const col = '#0d1f36';
      box(c, col, x, y, 1, h - y);
      if (rnd() < 0.16) {
        for (let j = 0; j < height; j += 2) {
          const size = floor(j * (0.14 + 0.093 * rnd()));
          box(c, col, x - size, y - height + j, 1 + size * 2, 4);
        }
      }
    }
    return canvas;
  }
  function backdrop(c, w, h, cam, sky, rep, scale) {
    const horizon = cam.cy + clamp(Math.tan(cam.pitch) * cam.f, -h * 0.22, h * 0.23);
    // Keep the panorama at a fixed scale over crests and dips.
    const sy = scale ?? h / (rep?.style === 2 && w >= h ? 404 : 268),
      sx = sy;
    const x0 = w / 2 - ((cam.h / TAU) * span + 564) * sx,
      y = round(horizon - 219 * sy);
    box(c, '#363267', 0, 0, w, h);
    box(c, '#132942', 0, horizon, w, h - horizon + 1);
    for (let x = x0 - ceil(x0 / (span * sx)) * span * sx; x < w; x += span * sx)
      c.drawImage(sky, round(x), y, ceil(span * sx), ceil(316 * sy));
  }

  // Each spruce has a continuous trunk and drooping, broken tiers. A few
  // exposed tips catch the last light on the outer side of each bough.
  function fir(n) {
    const rnd = seed(388 + n * 941),
      v = surface(108, 184),
      c = v.getContext('2d');
    const [deep, base, blue, rim] = [
      ['#071323', '#0c2237', '#173a51', '#2b4e60'],
      ['#071223', '#10263a', '#1b364e', '#a05c54'],
      ['#0d1b33', '#132e46', '#224361', '#3f5266'],
      ['#061221', '#0a1c2e', '#162f43', '#80464b'],
    ][n % 4];
    const reach = 0.81 + rnd() * 0.18,
      lean = rnd() * 5 - 2.5;
    const trunk = (y) => 54 + round(lean * (1 - y / 184));
    for (let y = 1; y < 184; y++) {
      const x = trunk(y),
        r = 1 + floor(y / 55);
      box(c, deep, x - r, y, 2 * r + 1, 1);
      if (y > 137) {
        box(c, '#382639', x, y, r + 1, 1);
        box(c, '#955245', x + r, y, 1, 1);
      }
    }
    for (let j = 19; j >= 0; j--) {
      const a = j / 19,
        y0 = 5 + j * 7.24;
      for (const d of [-1, 1]) {
        if (j > 15 && rnd() < 0.15) continue;
        const len = round(reach * (4 + 45 * a ** 0.81) * (0.61 + rnd() * 0.44));
        const slope = 0.27 + rnd() * 0.42,
          y = y0 + rnd() * 6,
          bend = rnd() * 7;
        const col = rnd() < 0.33 ? base : deep;
        for (let k = 0; k < len; k += 2) {
          const t = k / len,
            x = trunk(y) + d * k,
            dep = (1 - t) * (5 + 7 * a) + 2;
          const yy = y + slope * k + sin(t * 3.12) * bend;
          const w = 2 + floor(rnd() * 3),
            l = 1 + floor(rnd() * dep);
          const u = yy - rnd() * (3 + 2 * a);
          box(c, deep, x - 1, yy, 3, 1 + dep * 0.51);
          box(c, col, x - w / 2, u, w, yy - u + l + 1);
          if (k % 4 === 0) {
            box(c, deep, x + d - 1, yy + 1, 2, dep * 0.55 + l * 0.85);
            if (t > 0.42) box(c, base, x + d * 2, yy + 1, 1, l + 3);
          }
          if (t > 0.16 || rnd() < 0.35) {
            box(c, base, x - 1, u - 1, 3, 2 + rnd() * 3);
            if (rnd() < (d === 1 ? 0.78 : 0.28)) {
              box(c, blue, x, u - 1, 2, 2 + floor(rnd() * 2));
              if (d === 1 && rnd() < 0.16 && t > 0.52) box(c, rim, x + 1, u - 2, 1, 3);
            }
          }
          if (t > 0.56 && rnd() < 0.4) box(c, base, x + 2 * d, u - 3, 2, 5);
        }
      }
    }
    return v;
  }
  function boulder(n) {
    const rnd = seed(3213 + n * 735),
      v = surface(104, 65),
      c = v.getContext('2d');
    const [bottom, rock, facet, lit, edge] =
      n % 3 === 1
        ? ['#211e35', '#3c3047', '#714454', '#ac5c53', '#ff9e64']
        : ['#11172b', '#25213a', '#463451', '#805064', '#e77e5a'];
    function stone(x, y, a, b) {
      const p = x - a * 0.33 + rnd() * a * 0.45,
        u = x + a * 0.67,
        l = x - a,
        r = x + a,
        t = y - b;
      const crack = x + (rnd() - 0.48) * a;
      poly(c, bottom, [l, y, x - a * 0.9, t + b * 0.48, p, t, u, t + b * 0.14, r, t + b * 0.6, r, y]);
      poly(c, rock, [l, y, l + a * 0.1, t + b * 0.48, p, t, crack, t + b * 0.39, x - 0.1 * a, y - b * 0.12]);
      poly(c, facet, [
        l + a * 0.1,
        t + b * 0.48,
        p,
        t,
        u,
        t + b * 0.14,
        x + a * 0.29,
        t + b * 0.32,
        crack,
        t + b * 0.24,
      ]);
      poly(c, lit, [p, t, u, t + b * 0.14, r, t + b * 0.6, u, t + b * 0.29, x + 0.19 * a, t + b * 0.16]);
      line(c, edge, 1, p, t, u, t + b * 0.14, r, t + b * 0.6);
      line(c, rock, 1, x + 0.46 * a, t + b * 0.31, x + a * 0.6, t + b * 0.62, x + 0.63 * a, t + b * 0.9);
      for (let j = 0; j < a * 0.7; j++) {
        const k = rnd(),
          f = rnd(),
          xx = lerp(l + 0.17 * a, r - 0.16 * a, k);
        box(c, [rock, facet, bottom][j % 3], xx, t + b * (0.43 + f * 0.52), 1 + rnd() * 3, 1 + rnd() * 3);
      }
    }
    stone(49, 61, 27 + rnd() * 15, 42 + rnd() * 17);
    stone(25, 62, 19 + rnd() * 5, 21 + rnd() * 18);
    stone(78, 63, 19 + rnd() * 6, 18 + rnd() * 20);
    for (let i = 0; i < 9; i++) stone(9 + rnd() * 85, 64, 2 + rnd() * 6, 2 + rnd() * 8);
    return v;
  }
  function scrub(n) {
    const v = surface(60, 32),
      c = v.getContext('2d'),
      rnd = seed(5117 + n * 47);
    const colors =
      n % 2 === 0
        ? ['#231d33', '#643343', '#aa5434', '#ea862e', '#ffc656']
        : ['#111c2b', '#262939', '#513143', '#924739', '#d8692e'];
    for (let layer = 0; layer < 3; layer++) {
      const x0 = 14 + rnd() * 31;
      for (let i = 0; i < 38; i++) {
        const x = 5 + rnd() * 49,
          y = 31 - floor(rnd() * 4);
        const h = 2 + (1 - min(1, abs(x0 - x) / 25)) * (5 + rnd() * 18);
        const d = (x - x0) * 0.24 + 1;
        line(c, colors[layer], 2, x, y, x + d, y - h);
        box(c, colors[layer + 1], x + d - 1, y - h, 2, rnd() * h * 0.6 + 1);
        if (i % 4 === 0) box(c, colors[layer + 2], x + d, y - h - 1, 2, 3);
      }
    }
    return v;
  }

  // A few grainy, scalloped silhouettes instead of a smooth smoke sprite.
  function dustPuff(n) {
    const img = surface(48, 34),
      c = img.getContext('2d'),
      rnd = seed(7151 + n * 17);
    const colors =
      n % 2
        ? ['#a74e3d', '#d77540', '#ef9551', '#ffb863', '#ffd384']
        : ['#923f38', '#cf663d', '#e98146', '#ffac55', '#ffcf7b'];
    for (let i = 0; i < 14; i++) {
      const x0 = 9 + rnd() * 30,
        r = 4 + rnd() * 6.4;
      const y0 = 21 + rnd() * 4 - sin(((x0 - 7) / 34) * PI) * 12;
      for (let y = -floor(r); y <= r; y++) {
        const w = round(sqrt(r * r - y * y) + rnd() * 1.6),
          left = round(x0 - w);
        const shade = clamp(floor(2 - (y / r) * 1.7 + rnd() * 0.8), 0, 4);
        box(c, colors[shade], left, y0 + y, 2 * w, 1);
        for (let j = 0; j < 3; j++)
          box(
            c,
            colors[clamp(shade + (j % 2 ? -1 : 1), 0, 4)],
            left + rnd() * w * 2 - 1,
            y0 + y,
            1 + rnd() * 1.4,
            1
          );
      }
    }
    return img;
  }
  function sign(d) {
    const v = surface(40, 42),
      c = v.getContext('2d');
    for (let x of [8, 29]) {
      box(c, '#352738', x, 18, 3, 24);
      box(c, '#c08767', x, 18, 1, 24);
    }
    box(c, ink, 0, 0, 40, 23);
    box(c, '#ffc16b', 1, 1, 38, 21);
    box(c, '#10192c', 2, 2, 36, 19);
    for (let y = 0; y < 15; y++)
      for (let a of [6, 20]) box(c, '#ffad21', a + (d > 0 ? 7 - abs(y - 7) : abs(y - 7)), y + 4, 7, 1);
    return v;
  }
  function scenery() {
    const flag = surface(30, 74),
      fc = flag.getContext('2d');
    box(fc, ink, 12, 3, 3, 71);
    box(fc, white, 12, 3, 1, 71);
    poly(fc, red, [9, 52, 9, 8, 14, 0, 26, 0, 26, 46]);
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 3; i++) box(fc, (i + j) % 2 ? ink : white, 10 + 5 * i, 10 + 5 * j, 5, 5);
    const spr = { right: sign(1), left: sign(-1), flag };
    for (let i = 0; i < 12; i++) {
      spr['fir' + i] = fir(i);
      if (i < 6) {
        spr['rock' + i] = boulder(i);
        spr['puff' + i] = dustPuff(i);
        spr['scrub' + i] = scrub(i);
      }
    }
    const rnd = seed(2719),
      rows = [];
    for (let s = 0; s < road.length; s++) {
      const objects = [],
        r = road[s],
        k = r.k;
      const add = (o, type, size) => objects.push({ o, type, size });
      // Lower the downhill treeline at the overlooks and beyond the outside
      // of the corner. Tall groups on the uphill side frame the next apex.
      const overlook =
        (s > 53 && s < 194) ||
        (s > 294 && s < 379) ||
        (s > 718 && s < 913) ||
        (s > 1050 && s < 1165) ||
        (s > 1482 && s < 1660) ||
        (s > 1928 && s < 2128);
      const uphill = sin(s * 0.014 - 0.92) + 0.42 * sin(s * 0.033) > 0 ? 1 : -1;
      for (const d of [-1, 1]) {
        const open = (s < 188 ? d === 1 : d !== uphill) || k?.side === -d;
        const density = overlook ? (open ? 0.015 : 0.23) : open ? 0.2 : 0.76;
        if (s % 600 === 14 || s % 600 === 28 || s % 600 === 42 || s === length - 12)
          add(d * 6.6, 'flag', 4.2);
        if (rnd() < density) {
          const far = rnd() > 0.39;
          const size = (far ? 6 + rnd() * 11 : 4 + rnd() * 9) * (open ? 0.63 : 1);
          add(d * (far ? 13 + rnd() * 10 : 8.2 + rnd() * 4), 'fir' + floor(rnd() * 12), size);
        }
        if (rnd() < (open ? 0.062 : 0.155)) {
          const size = (open ? 0.45 : 1) * (1 + rnd() ** 2 * 3.1);
          add(d * (7.8 + rnd() * 4), 'rock' + floor(rnd() * 6), size);
        }
        if (rnd() < 0.45) add(d * (6.4 + rnd() * 2.8), 'scrub' + floor(rnd() * 6), 0.36 + rnd() * 0.86);
        if (rnd() < 0.45) add(d * (5.34 + rnd() * 0.44), 'scrub' + floor(rnd() * 6), 0.09 + rnd() * 0.33);
        if (rnd() < 0.13) add(d * (5.67 + rnd() * 0.79), 'rock' + floor(rnd() * 6), 0.13 + rnd() * 0.47);
        if (k && d === -k.side && s % 20 === 0 && s < k.b - 7)
          add(d * 6.35, k.side > 0 ? 'right' : 'left', 2.35);
      }
      rows.push({ objects });
    }
    return { spr, rows, sky: skyArt(), gravel: gravel(rows) };
  }

  // Clip each ground panel at the near plane before projecting.
  function panel(c, col, ...ps) {
    let pts = [],
      last = ps[ps.length - 1];
    for (const v of ps) {
      if (v[2] > 0.14 !== last[2] > 0.14) {
        const t = (0.14 - last[2]) / (v[2] - last[2]);
        pts.push(
          camX + lerp((last[0] - camX) * max(0.14, last[2]), (v[0] - camX) * max(0.14, v[2]), t) / 0.14,
          camY + lerp((last[1] - camY) * max(0.14, last[2]), (v[1] - camY) * max(0.14, v[2]), t) / 0.14
        );
      }
      if (v[2] > 0.14) pts.push(v[0], v[1]);
      last = v;
    }
    if (pts.length >= 6) {
      poly(c, col, pts);
      c.lineWidth = 0.69;
      c.strokeStyle = col;
      c.stroke();
    }
  }
  let camX = 0,
    camY = 0;
  // Bake the ruts and the patches of shade once, in metres along the
  // course. Fine aggregate uses a separate, repeating tile in the same
  // coordinate system so it stays put as a replay camera moves past it.
  function gravel(rows) {
    const rnd = seed(1958),
      bed = new Uint8Array(rows.length * 8 * 192);
    const grit = new Int8Array(512 * 512);
    const colors = [
      '251e33',
      '322135',
      '402839',
      '4b293a',
      '552e3c',
      '62333f',
      '6a3640',
      '74393f',
      '803d40',
      '8b4040',
      '954641',
      '9e4a44',
      'a95043',
      'b15747',
      'b95c49',
      'c1624b',
      'c8684c',
      'cf6e4f',
      'd77551',
      'dd7b53',
      'e38254',
      'eb8b5a',
      'ef925c',
      'f49a61',
      'f9a261',
      'fcaa66',
      'ffb46c',
      'ffbe76',
      'ffc981',
      'ffd08a',
      'ffd992',
      'ffe5a6',
    ];
    colors.push('171425', 'fff3ce');
    const bytes = new Uint8Array(colors.length * 4);
    colors.forEach((s, i) =>
      bytes.set(
        [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4), 16), 255],
        i * 4
      )
    );
    for (let i = 0; i < grit.length; i++) grit[i] = round((rnd() + rnd() - 1) * 2.7);
    // Small chips have a shadow one pixel below their sunward lip.
    for (let n = 0; n < 11800; n++) {
      const i = floor(rnd() * grit.length),
        l = 1 + floor(rnd() ** 3 * 4);
      const shade = rnd() > 0.4 ? -3 : 3;
      for (let j = 0; j < l; j++) {
        grit[(i + j) & 262143] = shade + floor(rnd() * 5);
        if (l > 1) grit[(i + j + 511) & 262143] = j === l - 1 ? -3 : -5 - floor(rnd() * 6);
        if (l > 2 && j > 0) grit[(i + j - 512) & 262143] = 4 + floor(rnd() * 6);
      }
    }
    const shadows = new Uint8Array(bed.length);
    for (let i = 0; i < rows.length; i++)
      for (const obj of rows[i].objects) {
        if (obj.size < 4 || !obj.type.startsWith('fir')) continue;
        const side = Math.sign(obj.o);
        const reach = obj.size * (0.95 + rnd() * 0.79);
        const slope = (rnd() * 0.16 + 0.33) * side;
        for (let u = 0; u < 192; u++) {
          const offset = (u - 96) / 16,
            f = (abs(obj.o) - side * offset) / reach;
          if (f < 0 || f >= 1) continue;
          const y = round((i + (offset - obj.o) * slope) * 8);
          const width = round((1 - f) * obj.size * (0.61 + 0.25 * rnd()));
          for (let j = -width; j <= width; j++) {
            const a = (y + j) * 192 + u;
            if (a >= 0 && a < bed.length && rnd() > 0.19 * f)
              shadows[a] = max(shadows[a], round((1 - 0.59 * f) * (7.3 + 2 * rnd())));
          }
        }
      }
    let wiggle = 0;
    for (let y = 0; y < rows.length * 8; y++) {
      const s = y / 8,
        k = road[floor(s)].k;
      const arc = k ? sin((PI * (s - k.a)) / (k.b - k.a)) : 0;
      const apex = k ? arc * 1.49 * k.side : 0;
      wiggle = wiggle * 0.94 + (rnd() - 0.5) * 0.014;
      const path = apex + 0.13 * sin(s * 0.115) + 0.085 * sin(s * 0.32) + wiggle;
      const cut = 1.01 + 0.05 * sin(s * 0.19);
      const tone = 16.75 + 1.6 * sin(s * 0.13) + 0.85 * cos(s * 0.51) + 0.45 * sin(s * 1.33);
      const bank = 4.68 + 0.085 * sin(s * 0.85) + 0.039 * sin(s * 3.7);
      for (let u = 0; u < 192; u++) {
        const idx = y * 192 + u,
          o = (u - 95.5) / 16,
          edge = abs(o);
        const loose = rnd() - 0.5;
        const margin = edge - bank + loose * 0.16;
        const rut = abs(abs(o - path) - cut) + 0.055 * loose;
        const other = abs(abs(o - 0.36 * path + 0.28 * sin(0.083 * s)) - 1.64);
        let light = tone + loose * 1.95 - shadows[idx];
        if (margin > 0.4) light -= 12;
        else if (margin > -0.91) {
          light += loose * 6 + (margin > -0.15 ? -7 : margin > -0.48 ? 3 : -1);
          if (margin > -0.15 && rnd() < 0.08) light += 12;
        } else {
          light -= max(0, 1 - rut * 1.8) * 3.7 + max(0, 1 - other * 3.6) * 2.6;
          if (rut < 0.14) light -= 4 + arc * 1.7;
          else if (rut < 0.21) light += 1.9;
          if (arc > 0.11 && abs(abs(o - path * 0.87 + 0.4 * arc) - 0.85) < 0.095 + loose * 0.06)
            light -= arc * 6;
          if (other < 0.09) light -= 1.85;
        }
        bed[idx] = clamp(round(light), 1, 30);
      }
    }
    return { bed, grit, palette: new Uint32Array(bytes.buffer) };
  }

  // Interpolate the lateral offset and course distance divided by depth,
  // then divide by interpolated inverse depth at each pixel. Adjacent
  // segments share their pixel boundary, even at grazing angles.
  function roadPixels(w, h, scene, section, lo, hi, start, focus) {
    if (scene.floor?.canvas.width !== w || scene.floor.canvas.height !== h) {
      const canvas = surface(w, h),
        ctx = canvas.getContext('2d'),
        data = ctx.createImageData(w, h);
      scene.floor = { canvas, ctx, data, pixels: new Uint32Array(data.data.buffer) };
    }
    const { pixels, canvas, ctx, data } = scene.floor;
    const { bed, grit, palette } = scene.gravel;
    pixels.fill(0);
    function row(i) {
      const a = section(i);
      return [-24, 24].map((o) => {
        const [x, y, z] = a(o),
          d = max(0.14, z);
        return [(x - camX) * d, (y - camY) * d, z, o, i];
      });
    }
    function strip(left, right) {
      const pts = [left[0], left[1], right[1], right[0]],
        poly = [];
      let prev = pts[3],
        top = h,
        bottom = 0;
      function vertex(a, b, t = 0) {
        const q = 1 / lerp(a[2], b[2], t),
          x = camX + lerp(a[0], b[0], t) * q,
          y = camY + lerp(a[1], b[1], t) * q;
        top = min(top, y);
        bottom = max(bottom, y);
        poly.push([x, y, q, lerp(a[3], b[3], t) * q, lerp(a[4], b[4], t) * q]);
      }
      for (const cur of pts) {
        if (prev[2] > 0.14 !== cur[2] > 0.14) vertex(prev, cur, (0.14 - prev[2]) / (cur[2] - prev[2]));
        if (cur[2] > 0.14) vertex(cur, cur);
        prev = cur;
      }
      const end = min(h, ceil(bottom - 0.5));
      for (let y = max(0, ceil(top - 0.5)); y < end; y++) {
        const cy = y + 0.5;
        let x0 = Infinity,
          x1 = -Infinity,
          q0,
          q1,
          u0,
          u1,
          v0,
          v1;
        let a = poly[poly.length - 1];
        for (const b of poly) {
          if (a[1] > cy !== b[1] > cy) {
            const t = (cy - a[1]) / (b[1] - a[1]);
            const x = lerp(a[0], b[0], t),
              q = lerp(a[2], b[2], t),
              u = lerp(a[3], b[3], t),
              v = lerp(a[4], b[4], t);
            if (x < x0) {
              x0 = x;
              q0 = q;
              u0 = u;
              v0 = v;
            }
            if (x > x1) {
              x1 = x;
              q1 = q;
              u1 = u;
              v1 = v;
            }
          }
          a = b;
        }
        const first = max(0, ceil(x0 - 0.5)),
          last = min(w, ceil(x1 - 0.5));
        if (last <= first) continue;
        const dx = 1 / (x1 - x0),
          dq = (q1 - q0) * dx,
          du = (u1 - u0) * dx,
          dv = (v1 - v0) * dx;
        const f = first + 0.5 - x0;
        let q = q0 + f * dq,
          u = u0 + f * du,
          v = v0 + f * dv;
        for (let x = first; x < last; x++, q += dq, u += du, v += dv) {
          const depth = 1 / q,
            o = u * depth,
            s = v * depth,
            edge = abs(o);
          let level;
          if (edge < 5 && (s < 2 || (s >= length && s < length + 2))) {
            level = 32 + ((floor(o) + floor(s)) & 1);
          } else {
            const a = floor(s * 8) * 192 + floor(o * 16 + 96);
            const rough = grit[((floor(s * 16) & 511) << 9) + (floor(o * 32) & 511)];
            let shade = edge < 6 ? bed[a] : edge < 7.4 ? 6 : edge < 10 ? 4 : 2;
            const strength = clamp(1.35 - depth * (300 / focus) * 0.091, 0.05, 1);
            if (edge >= 5) shade += rough * 0.19 * strength;
            level = clamp(round(shade + rough * strength), 0, 31);
          }
          pixels[y * w + x] = palette[level];
        }
      }
    }
    let next = row(hi);
    for (let i = hi - 1; i >= start; i--) {
      const cur = row(i);
      strip(cur, next);
      next = cur;
    }
    next = row(lo);
    for (let i = lo + 1; i <= start; i++) {
      const cur = row(i);
      strip(next, cur);
      next = cur;
    }
    ctx.putImageData(data, 0, 0);
    return canvas;
  }
  function ground(c, w, h, p, cam, project, scene, rep) {
    const hi = min(road.length - 1, ceil(p.s + (rep ? 44 : 154))),
      lo = max(0, floor(p.s) - (rep || p.spin ? 150 : 6));
    const start = rep ? hi : floor(p.s);
    function section(i) {
      const r = road[i];
      return (o, y = 0) => project(point(r, o, y));
    }
    c.drawImage(roadPixels(w, h, scene, section, lo, hi, start, cam.f), 0, 0);
    const eye = rep ? project(point(at(p.s), p.o))[2] : 0;
    // Depth-sort roadside scenery independently of the gravel mesh.
    const objects = [];
    for (let i = lo; i < hi; i++) {
      const r = road[i],
        k = r.k;
      for (const obj of scene.rows[i].objects) {
        const v = project(point(r, obj.o)),
          height = v[3] * obj.size;
        if (v[2] < 0.4 || v[0] + height * 0.5 < 0 || v[0] - height * 0.5 > w) continue;
        if (rep) {
          if (v[2] < eye + 1 && abs(v[0] - w / 2) < w * 0.33 + height * 0.25) continue;
          if (v[2] < 2.8) continue;
        }
        objects.push([v[2], i, v, obj]);
      }
      for (let d of [-1, 1]) {
        const edge = (k && k.side === -d) || i < 50 || abs(i - length) < 30;
        if (!edge && i % 13) continue;
        const v = project(point(r, d * 5.7));
        if (v[2] < 0.32 || v[0] + v[3] * 2 < 0 || v[0] - v[3] * 2 > w) continue;
        if (rep && v[2] < eye + 1 && abs(v[0] - w / 2) < w * 0.33) continue;
        objects.push([v[2], i, v, null, d, edge]);
      }
    }
    objects.sort((a, b) => b[0] - a[0]);
    for (const [, i, v, obj, d, edge] of objects) {
      if (obj) {
        const img = scene.spr[obj.type],
          hh = round(v[3] * obj.size),
          ww = round((hh * img.width) / img.height);
        if (ww < 1 || hh < 1) continue;
        const fade = clamp(((rep ? 150 : 154) - abs(p.s - i)) / 35, 0, 1);
        c.globalAlpha = fade;
        if (v[2] < 62 && obj.type !== 'flag') {
          const radius = round(ww * (obj.type.startsWith('fir') ? 0.22 : 0.42));
          if (radius > 2) box(c, '#25182cb3', v[0] - radius, v[1], 2 * radius, 1 + floor(radius * 0.1));
        }
        c.drawImage(img, round(v[0] - ww / 2), round(v[1] - hh + 1), ww, hh);
        c.globalAlpha = 1;
      } else if (edge) {
        const a = section(i),
          b = section(i + 1),
          t = d * 5.7;
        const col = floor(i / 3) % 2;
        panel(c, col ? '#973041' : '#db9e88', a(t), a(t, 0.67), b(t, 0.67), b(t));
        panel(
          c,
          col ? '#ff5035' : '#fff0c7',
          a(t, 0.67),
          a(t + 0.32 * d, 0.67),
          b(t + 0.32 * d, 0.67),
          b(t, 0.67)
        );
        if (v[2] < 38) {
          panel(c, col ? '#bf3c36' : '#efbea0', a(t, 0.57), a(t, 0.65), b(t, 0.65), b(t, 0.57));
          panel(c, col ? '#692337' : '#a56a67', a(t, 0.18), a(t), b(t), b(t, 0.18));
          panel(c, '#452237', a(t, 0.04), a(t - 0.12 * d), b(t - 0.12 * d), b(t, 0.04));
          if (i % 3 === 0) {
            const seam = (s, y) => project(point(road[i], t, y, s));
            panel(c, '#58283c', a(t), a(t, 0.67), seam(0.04, 0.67), seam(0.04, 0));
            if (v[2] < 23) {
              for (const y of [0.21, 0.53]) {
                const q = seam(0.17, y),
                  size = max(1, round(q[3] * 0.042));
                box(c, '#672d3c', q[0], q[1], size, size);
                box(c, col ? '#f16c4f' : '#ffdfb0', q[0], q[1] - size, size, size);
              }
            }
          }
        }
      } else {
        const a = v[3];
        box(c, '#4f2635', v[0] - 0.07 * a, v[1] - 0.08 * a, 0.35 * a, 0.1 * a);
        box(c, '#c18475', v[0], v[1] - a, 0.18 * a, a);
        box(c, '#ffe1ad', v[0], v[1] - a, 0.13 * a, 0.88 * a);
        box(c, '#ac2c34', v[0], v[1] - a, 0.18 * a, 0.27 * a);
        box(c, '#ff753d', v[0], v[1] - 0.98 * a, 0.12 * a, 0.1 * a);
      }
    }
    if (!rep && abs(p.s - length) < 155) {
      const a = section(length);
      for (let d of [-1, 1]) panel(c, ink, a(5.6 * d), a(5.6 * d, 5), a(5.2 * d, 5), a(5.2 * d));
      const [x, y, z, m] = a(0, 4.48);
      if (z > 1) {
        box(c, ink, x - 5.7 * m, y - 0.7 * m, 11.4 * m, 1.42 * m);
        text(c, 'FINISH', x, y - 0.44 * m, max(1, 0.132 * m), gold, 'center');
      }
    }
  }

  // The car alone uses a small software depth buffer. Test reciprocal depth
  // per pixel so the body can hide part of a rotating wheel, even head-on.
  function carLayer(w, h) {
    const canvas = surface(w * 2, h * 2),
      ctx = canvas.getContext('2d');
    const pixels = ctx.createImageData(canvas.width, canvas.height);
    const depth = new Float32Array(canvas.width * canvas.height);
    return { canvas, ctx, pixels, depth };
  }

  function triangle(layer, color, a, b, c) {
    const width = layer.pixels.width,
      height = layer.pixels.height;
    const ax = a[0] * 2 - 0.5,
      ay = a[1] * 2 - 0.5,
      bx = b[0] * 2 - 0.5,
      by = b[1] * 2 - 0.5,
      cx = c[0] * 2 - 0.5,
      cy = c[1] * 2 - 0.5;
    const left = max(0, ceil(min(ax, bx, cx))),
      right = min(width - 1, floor(max(ax, bx, cx)));
    const top = max(0, ceil(min(ay, by, cy))),
      bottom = min(height - 1, floor(max(ay, by, cy)));
    if (right < left || bottom < top) return;
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (abs(det) < 1e-7) return;
    const da = (by - cy) / det,
      db = (cy - ay) / det,
      sa = (cx - bx) / det,
      sb = (ax - cx) / det;
    const z = 1 / c[2],
      za = 1 / a[2] - z,
      zb = 1 / b[2] - z;
    const data = layer.pixels.data,
      depth = layer.depth;
    for (let y = top; y <= bottom; y++) {
      let u = da * (left - cx) + sa * (y - cy),
        v = db * (left - cx) + sb * (y - cy);
      for (let x = left, i = y * width + x; x <= right; x++, i++, u += da, v += db) {
        if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
        const at = z + u * za + v * zb;
        if (at < depth[i]) continue;
        depth[i] = at;
        data[i * 4] = color >> 16;
        data[i * 4 + 1] = (color >> 8) & 255;
        data[i * 4 + 2] = color & 255;
        data[i * 4 + 3] = 255;
      }
    }
  }

  // Index shared vertices once. Only the steering, spin and chassis pose
  // change each frame, so the same geometry serves all three lenses.
  function mesh(build) {
    const points = [],
      pieces = [],
      ids = new Map();
    function id(p) {
      const name = p.join(',');
      if (!ids.has(name)) {
        ids.set(name, points.length);
        points.push(p);
      }
      return ids.get(name);
    }
    function face(color, ...vertices) {
      const idx = vertices.map(id);
      for (let i = 2; i < idx.length; i++) pieces.push([color, idx[0], idx[i - 1], idx[i]]);
    }
    build(face);
    return function draw(layer, transform) {
      const p = points.map(transform);
      for (const [color, a, b, c] of pieces) triangle(layer, color, p[a], p[b], p[c]);
    };
  }
  function panelOn(face, point) {
    return (color, left, bottom, right, top, offset = 0) =>
      face(
        color,
        point(left, bottom, offset),
        point(right, bottom, offset),
        point(right, top, offset),
        point(left, top, offset)
      );
  }
  function disc(face, color, point, r, n = 20) {
    const center = point(0, 0);
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n,
        b = ((i + 1) * TAU) / n;
      face(color, center, point(r * cos(a), r * sin(a)), point(r * cos(b), r * sin(b)));
    }
  }

  const axles = [-1.26, 1.18];
  const tireRadius = 0.348,
    trackHalf = 0.774;
  const dark = 0x131422,
    rubber = 0x1b1826,
    warmWhite = 0xfff1cf,
    ivory = 0xffdfad,
    shade = 0xc58066,
    vermilion = 0xd1222b,
    orangePaint = 0xfb8d13;
  function hatchback(face) {
    // Slice each painted panel at the three stripe boundaries when the mesh is
    // built. Shared edges let the colours wrap the flares without floating decals.
    function livery(coordinate, width) {
      return (base, ...points) => {
        const colors = [base, vermilion, orangePaint];
        for (let i = 0; i < 3; i++) {
          const line = i * width,
            below = [],
            above = [];
          let a = points[points.length - 1],
            u = coordinate(a) - line;
          for (const b of points) {
            const v = coordinate(b) - line;
            if (u < 0 !== v < 0) {
              const hit = a.map((n, j) => lerp(n, b[j], u / (u - v)));
              below.push(hit);
              above.push(hit);
            }
            (v < 0 ? below : above).push(b);
            a = b;
            u = v;
          }
          if (below.length >= 3) face(colors[i], ...below);
          if (above.length < 3) return;
          points = above;
        }
        face(base, ...points);
      };
    }
    const flank = livery(([, y, z]) => 0.096 - z - 1.06 * (y - 0.34), 0.254);
    const bonnet = livery(([x, , z]) => 0.65 - x - 0.53 * (z - 0.96), 0.224);
    // Pillars lean inward toward a gently crowned roof. The front and rear
    // tapers share these edges with the glass, the bonnet and the wings.
    const belt = (z) => 0.93 + 0.052 * clamp((0.96 - z) / 2.75, 0, 1) - (0.14 * max(0, z - 0.96)) / 0.78;
    const sill = (z) => 0.862 - (0.042 * max(0, -z - 1.3)) / 0.6 + (0.068 * max(0, z - 0.96)) / 0.78;
    const bodyWidth = (z) => 0.925 - (0.05 * max(0, -z - 1.55)) / 0.35;
    const lower = (z) => 0.254 + (0.07 * max(0, -z - 1.55)) / 0.35;
    const strips = [
      [-1.9, -1.76],
      [-0.76, 0.68],
      [1.68, 1.74],
    ];
    for (const d of [-1, 1]) {
      const edge = (z, y, x) => [d * x, y, z];
      function skirt(l, r) {
        const row = (z) => [
          edge(z, lower(z), bodyWidth(z) - 0.04),
          edge(z, 0.337, bodyWidth(z)),
          edge(z, 0.401, bodyWidth(z) + 0.005),
          edge(z, 0.432, bodyWidth(z)),
          edge(z, 0.785, bodyWidth(z)),
          edge(z, belt(z) - 0.047, min(0.93, sill(z) + 0.04)),
          edge(z, belt(z), sill(z)),
        ];
        const a = row(l),
          b = row(r);
        [0x683849, 0xbd7860, 0x693843, 0xf4c799, ivory, warmWhite].forEach((col, i) =>
          (i >= 1 ? flank : face)(col, a[i], b[i], b[i + 1], a[i + 1])
        );
      }
      for (const [l, r] of strips) skirt(l, r);
      // Each arch is an actual opening. Its rolled lip projects beyond the
      // tyre shoulder. Bridge the lip to the raised belt line, leaving the
      // lower opening free for the tread and rim to move independently.
      for (const z of axles) {
        let prev;
        for (let i = 0; i <= 16; i++) {
          const a = (PI * i) / 16,
            offset = -cos(a),
            lift = sin(a);
          const outer = z + 0.5 * offset,
            inner = z + 0.386 * offset;
          const y = 0.32 + 0.407 * lift;
          const row = [
            edge(inner, y, 0.483),
            edge(inner, y, 1.026),
            edge(z + 0.397 * offset, y + 0.014, 1.03),
            edge(z + 0.447 * offset, 0.327 + 0.449 * lift, 1.034),
            edge(outer, 0.4 + 0.398 * lift, 0.981),
            edge(outer, belt(outer) - 0.047, min(0.93, sill(outer) + 0.04)),
            edge(outer, belt(outer), sill(outer)),
          ];
          if (prev) {
            const colors = [
              dark,
              0x633340,
              i <= 5 ? 0xe1a475 : ivory,
              i < 4 ? 0xc87e5c : warmWhite,
              0xf6c799,
              warmWhite,
            ];
            colors.forEach((col, j) =>
              (j >= 4 ? flank : face)(col, prev[j], row[j], row[j + 1], prev[j + 1])
            );
            face(0x16131f, edge(z, 0.25, 0.483), prev[0], row[0]);
          }
          if (i === 0 || i === 16) {
            const x = bodyWidth(outer);
            flank(0xf4c799, row[4], row[5], edge(outer, 0.785, x), edge(outer, 0.4, x));
            face(shade, row[3], row[4], edge(outer, 0.4, x), edge(outer, 0.337, x));
            face(
              0xb46b54,
              edge(outer, lower(outer), x - 0.04),
              edge(outer, 0.337, x),
              row[3],
              edge(inner, 0.259, 0.97)
            );
            face(0x7a3d3a, row[3], row[1], edge(inner, 0.259, 0.97));
            face(0x191725, edge(inner, 0.245, 0.483), edge(inner, 0.248, 0.987), row[1], row[0]);
          }
          prev = row;
        }
        // Mount just behind the tread. Only the bottom edge kicks back.
        const flap = (y, x) => edge(z - 0.397 - 0.16 * (0.34 - y), y, trackHalf + x);
        face(0x7e1a28, flap(0.352, -0.131), flap(0.352, 0.146), flap(0.247, 0.146), flap(0.247, -0.131));
        face(0xbf1b27, flap(0.247, -0.131), flap(0.247, 0.146), flap(0.112, 0.138), flap(0.112, -0.13));
      }
      // Keep the number panel ahead of the diagonals on both doors.
      const side = (z, y, t = 0) => edge(z, y, 0.934 + t);
      const panel = panelOn(face, side);
      panel(0xfff6e7, -0.126, 0.449, 0.541, 0.831, 0.003);
      // Slanted, solid strokes keep the splash car's 07 readable at replay size.
      const number = (x, y, t = 0) => side(0.208 + d * (x + 0.16 * y), 0.64 + y, 0.008 + t);
      const zero = (x, y, t) => [
        number(-0.128 - x + 0.019, -y, t),
        number(-0.128 + x - 0.019, -y, t),
        number(-0.128 + x, -y + 0.023, t),
        number(-0.128 + x, y - 0.023, t),
        number(-0.128 + x - 0.019, y, t),
        number(-0.128 - x + 0.019, y, t),
        number(-0.128 - x, y - 0.023, t),
        number(-0.128 - x, -y + 0.023, t),
      ];
      face(dark, ...zero(0.101, 0.15, 0));
      face(0xfff6e7, ...zero(0.042, 0.093, 0.001));
      face(dark, number(0.019, 0.15), number(0.223, 0.15), number(0.223, 0.091), number(0.019, 0.091));
      face(dark, number(0.223, 0.091), number(0.112, -0.15), number(0.038, -0.15), number(0.148, 0.091));
      panel(0x723b39, -0.32, 0.415, -0.307, 0.875);
      panel(dark, -0.286, 0.793, -0.147, 0.83, 0.006);
    }
    // Cut the floor around both axles to clear the tyres at full steering lock.
    face(0x201829, [-0.483, 0.254, -1.9], [0.483, 0.254, -1.9], [0.483, 0.254, 1.74], [-0.483, 0.254, 1.74]);
    for (const d of [-1, 1])
      for (const [l, r] of strips) {
        const floorEdge = (x, z) => [d * x, lower(z), z];
        face(
          0x201829,
          floorEdge(0.48, l),
          floorEdge(bodyWidth(l) - 0.04, l),
          floorEdge(bodyWidth(r) - 0.04, r),
          floorEdge(0.48, r)
        );
      }
    const tail = livery(([x, y]) => x + 0.033 - (y - 0.315) * 0.67, 0.217);
    tail(0xaf6d62, [-0.876, 0.315, -1.9], [0.876, 0.315, -1.9], [0.82, 0.982, -1.9], [-0.82, 0.982, -1.9]);

    // A rounded hatch profile with slender pillars and inset side glass.
    const canopy = [
      // longitudinal position, height, half-width
      [-1.9, 0.982, 0.82],
      [-1.61, 1.235, 0.744],
      [-1.32, 1.419, 0.672],
      [-1.17, 1.466, 0.651],
      [-0.88, 1.488, 0.646],
      [-0.46, 1.49, 0.649],
      [-0.17, 1.476, 0.653],
      [0.06, 1.442, 0.666],
      [0.165, 1.394, 0.686],
      [0.522, 1.186, 0.765],
      [0.96, 0.93, 0.862],
    ];
    const glassColors = [
      0x634055, 0x252342, 0x251e34, 0x201e38, 0x25233e, 0x282440, 0x282440, 0x31294a, 0x302b4a, 0x242343,
    ];
    for (const d of [-1, 1]) {
      let prev;
      for (let i = 0; i < canopy.length; i++) {
        const [z, y, x] = canopy[i],
          h = belt(z),
          b = sill(z);
        const v = (t, expand = 0) => [d * (lerp(b, x, t) + expand), lerp(h, y, t), z];
        const row = [v(0), v(0.075), v(0.115), v(0.71), v(0.848), v(0.9), v(0.945), v(1)];
        if (prev) {
          const cols = [warmWhite, dark, glassColors[i], 0x674565, 0x995062, dark, ivory];
          for (let j = 0; j < cols.length; j++) {
            let col = i <= 2 ? (j === 0 || j >= 5 ? ivory : j === 4 ? 0xba655b : 0xeaa779) : cols[j];
            face(col, prev[j], row[j], row[j + 1], prev[j + 1]);
          }
        }
        prev = row;
      }
      // Side window split, A pillar and corner mirror.
      const pillar = (z, y, x) => [d * x, y, z];
      face(
        dark,
        pillar(-0.514, 0.982, 0.87),
        pillar(-0.417, 0.982, 0.87),
        pillar(-0.545, 1.462, 0.67),
        pillar(-0.619, 1.462, 0.67)
      );
      // Extend the windscreen surround onto the side glass at each A pillar.
      for (const [col, width] of [
        [dark, 0.118],
        [ivory, 0.061],
      ]) {
        const endPoint = (t) => [
          d * (lerp(0.862, 0.686, t) + (col === ivory ? 0.012 : 0.006)),
          lerp(0.93, 1.394, t),
          lerp(0.96, 0.165, t) - width,
        ];
        face(col, wind(d, 0, 0.007), endPoint(0.052), endPoint(0.99), wind(d, 1, 0.007));
      }
      face(
        dark,
        pillar(0.75, 0.928, 0.796),
        pillar(0.786, 1.053, 0.792),
        pillar(0.728, 1.071, 1.03),
        pillar(0.733, 0.992, 1.024)
      );
      face(
        0x7e252d,
        pillar(0.729, 1.01, 1.135),
        pillar(0.606, 1.057, 1.128),
        pillar(0.671, 1.11, 1.127),
        pillar(0.737, 1.071, 1.14)
      );
      face(
        dark,
        pillar(0.727, 1.015, 0.931),
        pillar(0.724, 1.017, 1.143),
        pillar(0.68, 1.112, 1.121),
        pillar(0.696, 1.115, 0.957)
      );
      face(
        0xb3232b,
        pillar(0.734, 1.064, 0.932),
        pillar(0.736, 1.064, 1.146),
        pillar(0.671, 1.145, 1.102),
        pillar(0.69, 1.145, 0.966)
      );
      face(
        0xff7841,
        pillar(0.736, 1.064, 1.146),
        pillar(0.6, 1.072, 1.136),
        pillar(0.592, 1.14, 1.102),
        pillar(0.671, 1.145, 1.102)
      );
    }
    // Crown and rear spoiler.
    for (let i = 1; i <= 8; i++) {
      const top = (j, t) => {
        const [z, y, x] = canopy[j];
        return [x * t, y + 0.043 * (1 - t * t) * min(1, j / 3, (9 - j) / 2), z];
      };
      const spans = [-1, -0.89, -0.67, -0.345, 0, 0.345, 0.67, 0.89, 1];
      for (let j = 1; j < spans.length; j++) {
        const l = spans[j - 1],
          r = spans[j];
        const col =
          i < 3
            ? 0x43273e
            : i === 3
              ? 0xc67655
              : [ivory, 0xffddae, 0xfff2d4, 0xfff2d4, 0xfff2d4, 0xfff2d4, 0xffe1ae, ivory][j - 1];
        face(col, top(i - 1, l), top(i - 1, r), top(i, r), top(i, l));
      }
    }
    for (const d of [-1, 1]) {
      face(
        dark,
        [d * 0.58, 1.31, -1.37],
        [d * 0.621, 1.58, -1.54],
        [d * 0.621, 1.58, -1.735],
        [d * 0.58, 1.25, -1.493]
      );
      face(
        0x151729,
        [d * 0.884, 1.46, -1.85],
        [d * 0.884, 1.556, -1.435],
        [d * 0.884, 1.602, -1.447],
        [d * 0.884, 1.605, -1.85]
      );
    }
    face(dark, [-0.88, 1.52, -1.443], [0.88, 1.52, -1.443], [0.88, 1.58, -1.457], [-0.88, 1.58, -1.457]);
    face(0xbb5838, [-0.88, 1.58, -1.457], [0.88, 1.58, -1.457], [0.88, 1.6, -1.83], [-0.88, 1.6, -1.83]);
    // The glass bows between the pillars. Reflections follow that curve.
    function wind(x, t, bias = 0) {
      const bulge = 1 - x * x;
      return [
        x * lerp(0.862, 0.686, t),
        lerp(0.93, 1.394, t) + 0.0215 * t * bulge + bias * 0.6,
        lerp(0.96, 0.165, t) + (0.029 * bulge + 0.02 * t * (1 - t)) * (1 - t) + bias,
      ];
    }
    function glassBand(color, l, b, r, t, bias = 0) {
      const n = ceil((r - l) * 6);
      for (let i = 0; i < n; i++) {
        const a = lerp(l, r, i / n),
          z = lerp(l, r, (i + 1) / n);
        face(color, wind(a, b, bias), wind(z, b, bias), wind(z, t, bias), wind(a, t, bias));
      }
    }
    for (const [a, b, col] of [
      [0, 0.063, dark],
      [0.063, 0.379, 0x27243f],
      [0.379, 0.63, 0x413251],
      [0.63, 0.765, 0x764460],
      [0.765, 0.811, 0xf38a64],
      [0.811, 0.942, 0xc42528],
      [0.942, 0.97, dark],
      [0.97, 1, ivory],
    ]) {
      glassBand(col, -1, a, 1, b);
    }
    for (const d of [-1, 1]) {
      glassBand(dark, d < 0 ? -1 : 0.92, 0, d < 0 ? -0.92 : 1, 0.984, 0.004);
      glassBand(ivory, d < 0 ? -1 : 0.957, 0, d < 0 ? -0.957 : 1, 0.995, 0.008);
      const l = d * 0.49;
      glassBand(0x19182c, l - 0.201, 0.084, l + 0.201, 0.519, 0.007);
      glassBand(0x38304a, l - 0.173, 0.357, l + 0.173, 0.601, 0.009);
      glassBand(0x52405b, l - 0.105, 0.546, l + 0.105, 0.677, 0.011);
      glassBand(0x151629, l - 0.153, 0.396, l + 0.153, 0.498, 0.012);
      glassBand(0x995455, l - 0.127, 0.51, l + 0.09, 0.537, 0.014);
    }
    glassBand(dark, -0.141, 0.607, 0.141, 0.73, 0.014);
    glassBand(dark, -0.024, 0.728, 0.024, 0.818, 0.015);

    // A swept nose. The centre of the bumper projects beyond the lamps.
    function nose(x, y, bias = 0) {
      const t = abs(x) / 0.93;
      return [x, y, 1.994 - 0.254 * t ** 3.7 + bias];
    }
    function band(col, l, b, r, t, offset = 0) {
      const n = max(1, ceil(abs(r - l) * 13));
      for (let j = 0; j < n; j++) {
        const x = lerp(l, r, j / n),
          u = lerp(l, r, (j + 1) / n);
        face(col, nose(x, b, offset), nose(u, b, offset), nose(u, t, offset), nose(x, t, offset));
      }
    }
    // Bonnet falls toward the leading edge with a rolled shoulder on each side.
    function hood(t, s, bias = 0) {
      const x = t * lerp(0.862, 0.93, s);
      const z = lerp(0.96 + 0.029 * (1 - t * t), nose(0.93 * t, 0)[2], s);
      const y = lerp(0.93, 0.79, s) + 0.027 * sin(PI * s) * (1 - t * t) + 0.022 * s * (1 - t * t);
      return [x, y + bias, z];
    }
    const breadth = [-1, -0.914, -0.73, -0.55, -0.36, -0.18, 0, 0.18, 0.36, 0.55, 0.73, 0.914, 1];
    for (let j = 1; j < breadth.length; j++) {
      const a = breadth[j - 1],
        b = breadth[j];
      const outer = max(abs(a), abs(b));
      const col = outer > 0.92 ? 0xf7c58f : outer > 0.74 ? ivory : warmWhite;
      for (let i = 0; i < 5; i++) {
        const l = i / 5,
          r = (i + 1) / 5;
        bonnet(col, hood(a, l), hood(b, l), hood(b, r), hood(a, r));
      }
      bonnet(0xf0b377, hood(a, 1), hood(b, 1), nose(0.93 * b, 0.741), nose(0.93 * a, 0.741));
    }
    for (let i = 0; i < 4; i++) {
      const z = 0.176 + i * 0.075;
      face(
        0x322337,
        hood(-0.54, z, 0.008),
        hood(-0.1, z, 0.008),
        hood(-0.1, z + 0.047, 0.008),
        hood(-0.54, z + 0.047, 0.008)
      );
    }
    for (const d of [-1, 1]) {
      face(
        0x813635,
        [d * 0.907, 0.176, 1.73],
        [d * 0.93, 0.25, 1.74],
        [d * 0.883, 0.255, 1.68],
        [d * 0.886, 0.176, 1.715]
      );
      face(
        0x201829,
        [d * 0.92, 0.19, 1.735],
        [d * 0.91, 0.204, 1.746],
        [d * 0.88, 0.256, 1.68],
        [d * 0.727, 0.26, 1.77]
      );
    }
    band(0x753945, -0.911, 0.171, 0.911, 0.271, -0.022);
    band(0x151422, -0.884, 0.158, 0.884, 0.2, 0.026);
    band(0x191727, -0.921, 0.176, 0.921, 0.228, 0.005);
    band(0xda9566, -0.93, 0.225, 0.93, 0.411);
    band(warmWhite, -0.936, 0.406, 0.936, 0.489, 0.028);
    band(0xb97e65, -0.936, 0.385, 0.936, 0.411, 0.028);
    band(0x1e1926, -0.93, 0.487, 0.93, 0.751);
    band(0x503441, -0.51, 0.501, 0.51, 0.744, 0.005);
    for (let i = 0; i < 5; i++) band(dark, -0.502, 0.504 + i * 0.047, 0.502, 0.535 + i * 0.047, 0.008);
    band(0x321e2b, -0.548, 0.232, 0.548, 0.398, 0.011);
    band(dark, -0.484, 0.233, 0.484, 0.374, 0.016);
    for (let i = -4; i <= 4; i++) band(0x573646, 0.102 * i - 0.006, 0.24, 0.102 * i + 0.006, 0.367, 0.019);
    for (const d of [-1, 1]) {
      const wrap = (color, l, b, r, t, off) => band(color, l * d, b, r * d, t, off);
      wrap(0xb43629, 0.565, 0.235, 0.889, 0.361, 0.008);
      wrap(0xff8434, 0.591, 0.262, 0.869, 0.352, 0.013);
      wrap(0x281d2a, 0.616, 0.269, 0.789, 0.337, 0.018);
      wrap(0xdf8735, 0.519, 0.516, 0.901, 0.726, 0.01);
      wrap(0xffcb63, 0.531, 0.537, 0.869, 0.717, 0.014);
      wrap(0xfff6af, 0.54, 0.562, 0.851, 0.706, 0.018);
      wrap(0xfffce1, 0.555, 0.582, 0.816, 0.689, 0.024);
      wrap(0xffb333, 0.872, 0.54, 0.916, 0.689, 0.022);
      wrap(0xe02c25, 0.815, 0.201, 0.924, 0.233, 0.013);
      for (let i = 0; i < 2; i++) {
        const cx = d * (0.122 + i * 0.24);
        const lamp = (col, r, t) => {
          const pt = (x, y) => [cx + x, 0.609 + y, 2.044 + t];
          disc(face, col, pt, r, 16);
        };
        for (let j = 0; j < 16; j++) {
          const point = (a, z) => [cx + 0.12 * sin((a * PI) / 8), 0.609 + 0.12 * cos((a * PI) / 8), z];
          face(
            j < 8 ? dark : 0x40323f,
            point(j, 1.93),
            point(j + 1, 1.93),
            point(j + 1, 2.048),
            point(j, 2.048)
          );
        }
        lamp(dark, 0.12, 0.005);
        lamp(0x6b5353, 0.103, 0.009);
        lamp(0xffcc67, 0.088, 0.014);
        lamp(0xffffe6, 0.074, 0.017);
      }
    }
  }

  // Wheel coordinates are lateral distance from the hub, height and fore/aft.
  // Draw the whole tyre, including its inner wall, for full opposite lock.
  function rallyWheel(face) {
    const rim = (x, r, a) => [x, r * cos(a), r * sin(a)];
    const rings = [
      [-0.124, 0.307],
      [-0.109, tireRadius],
      [0.093, tireRadius],
      [0.126, 0.314],
      [0.127, 0.248],
    ];
    for (let i = 0; i < 24; i++) {
      const a = (i * PI) / 12,
        b = ((i + 1) * PI) / 12;
      const colors = [dark, i % 2 ? 0x211e29 : 0x2c2530, 0x38303b, rubber];
      for (let j = 1; j < rings.length; j++) {
        const lo = rings[j - 1],
          hi = rings[j];
        face(colors[j - 1], rim(...lo, a), rim(...lo, b), rim(...hi, b), rim(...hi, a));
      }
    }
    const circle = (col, x, r) => disc(face, col, (y, z) => [x, y, z], r, 24);
    circle(0x181523, -0.124, 0.31);
    circle(0x684a49, 0.127, 0.255);
    circle(warmWhite, 0.13, 0.237);
    circle(0xb88e71, 0.131, 0.215);
    circle(0x322733, 0.132, 0.189);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      face(
        ivory,
        rim(0.135, 0.044, a - 0.31),
        rim(0.135, 0.205, a - 0.16),
        rim(0.135, 0.205, a + 0.16),
        rim(0.135, 0.044, a + 0.31)
      );
    }
    circle(warmWhite, 0.137, 0.075);
    circle(0x473336, 0.139, 0.044);
  }

  function renderHatch(c, layer, xform, p) {
    const { canvas, ctx, pixels, depth } = layer;
    depth.fill(0);
    pixels.data.fill(0);
    layer.body ??= mesh(hatchback);
    layer.wheel ??= mesh(rallyWheel);
    layer.body(layer, ([x, y, z]) => xform(x, y, z));
    for (const z of axles) {
      const axle = z > 0 ? p.wheel : 0,
        steerCos = cos(axle),
        steerSin = sin(axle);
      const phase = p.s / tireRadius,
        rc = cos(phase),
        rs = sin(phase);
      for (const d of [-1, 1]) {
        layer.wheel(layer, ([x, y, u]) => {
          const fore = y * rs + u * rc;
          return xform(
            d * trackHalf + d * x * steerCos + fore * steerSin,
            tireRadius + y * rc - u * rs,
            z + fore * steerCos - d * x * steerSin,
            false
          );
        });
      }
    }
    ctx.putImageData(pixels, 0, 0);
    c.save();
    c.imageSmoothingEnabled = true;
    c.drawImage(canvas, 0, 0, canvas.width / 2, canvas.height / 2);
    c.restore();
  }

  function tyreTrails(c, project, run, frame, spr, mirrorDust = null) {
    const inMirror = mirrorDust !== null;
    // Twin skid trails follow saved tyre contacts.
    for (let j = max(1, floor(frame) - 26); j < floor(frame); j++) {
      const a = run.frames[j - 1],
        b = run.frames[j];
      if (b.spin || a.spin || (abs(b.slip) < 0.086 && b.lock < 0.5)) continue;
      for (const d of [-1, 1]) {
        const tire = (f, u) => {
          const x = d * trackHalf + u;
          return project(
            point(
              at(f.s),
              f.o + x * cos(f.yaw) + axles[0] * sin(f.yaw),
              0.024,
              axles[0] * cos(f.yaw) - x * sin(f.yaw)
            )
          );
        };
        panel(c, '#763d37', tire(a, -0.08), tire(a, 0.08), tire(b, 0.08), tire(b, -0.08));
      }
    }
    // Spawn from recorded rear tyre contacts. Stable birth frames let
    // the dust hang over the road as the car carries on around the bend.
    for (let j = max(0, floor(frame) - 35); j <= floor(frame); j++) {
      const f = run.frames[j];
      if (!f || f.spin || f.v < 5) continue;
      const time = (frame - j) / fps,
        age = time / 1.2;
      const rnd = seed(Math.imul(7181387, j + 1)),
        k = at(f.s);
      const spray = clamp(abs(f.slip) * 2.1 + f.lock * 0.32 + f.v / 82, 0, 1);
      const sy = sin(f.yaw),
        cy = cos(f.yaw);
      for (const d of [-1, 1]) {
        const o = f.o + d * trackHalf * cy + axles[0] * sy;
        const z = axles[0] * cy - d * trackHalf * sy;
        const drift = d * (0.54 + rnd() * 1.68) - f.slip * 3.7;
        const height = (0.23 + rnd() * 1.2) * (0.39 + spray);
        const v = project(point(k, o + time * drift, 0.12 + age * height, z - time * 1.5));
        if (v[2] > 1) {
          const r = round(v[3] * (0.15 + age * (0.91 + spray)) * (0.83 + rnd() * 0.54));
          c.globalAlpha = 0.76 * (1 - age) ** 1.32 * (0.49 + 0.51 * spray);
          if (inMirror) c.globalAlpha *= mirrorDust * spray;
          if (r > 0)
            c.drawImage(
              spr['puff' + ((2 * j + d + 1 + (j % 2)) % 6)],
              round(v[0]) - r,
              round(v[1] - r * 1.19),
              2 * r,
              round(1.44 * r)
            );
        }
        // Heavier gravel skips out underneath the plume.
        c.globalAlpha = 1;
        for (let i = 0; i < 4; i++) {
          const dx = d * (rnd() * 4.9 + 0.85) - f.slip * 6.1,
            dz = -rnd() * 5.4;
          const h = 0.06 + time * ((1.9 + rnd() * 2.6) * (0.6 + 0.48 * spray) - 4.905 * time);
          if (h < 0 || time > 0.79) continue;
          const chip = project(point(k, o + dx * time, h, z + dz * time));
          if (chip[2] < 2 || (inMirror && (i > 0 || spray < 0.68))) continue;
          const m = max(1, round(chip[3] * (0.022 + 0.014 * i)));
          box(c, i % 2 ? '#602735' : '#8a3931', chip[0], chip[1], m, m);
          if (m > 1) box(c, '#ffac5d', chip[0], chip[1] - 1, m, 1);
        }
      }
    }
    c.globalAlpha = 1;
  }

  // Original short-wheelbase hatchback. Local coordinates run from nose (+z)
  // to tail (-z). The same mesh is used by every replay lens.
  function rallyCar(c, p, project, run, frame, layer, spr) {
    const roadPos = at(p.s),
      base = point(roadPos, p.o),
      yaw = roadPos.h + p.yaw;
    const slope = (at(p.s + 2).y - at(p.s - 2).y) / 4;
    const sy = sin(yaw),
      cy = cos(yaw),
      ss = sin(p.yaw),
      cc = cos(p.yaw);
    const xform = (x, y, z, body = true) =>
      project([
        base[0] + x * cy + z * sy,
        base[1] + y + (z * cc - x * ss) * slope + (body ? x * p.steer * 0.023 : 0),
        base[2] - x * sy + z * cy,
      ]);
    tyreTrails(c, project, run, frame, spr);
    const shadow = (x, z) => xform(x, 0.015, z, false);
    panel(
      c,
      '#532a35',
      shadow(-1.04, -1.79),
      shadow(-0.81, -2.02),
      shadow(0.87, -2.02),
      shadow(1.11, -1.71),
      shadow(1.08, 1.56),
      shadow(0.83, 1.93),
      shadow(-0.84, 1.93),
      shadow(-1.04, 1.56)
    );
    renderHatch(c, layer, xform, p);
    for (const d of [-1, 1]) {
      const v = xform(d * 0.7, 0.628, 1.925),
        r = v[3] * 0.45;
      const shine = c.createRadialGradient(v[0], v[1], 0, v[0], v[1], r);
      shine.addColorStop(0, '#fffdb4ad');
      shine.addColorStop(0.33, '#ffbc4850');
      shine.addColorStop(1, '#ff7c1300');
      box(c, shine, v[0] - r, v[1] - r, r * 2, r * 2);
    }
  }
  // Lay Pine Pass across the long display, start to finish. Exaggerate
  // lateral distance on the strip map so the shorter bends stay legible.
  const routeHeading = Math.atan2(road[length].x, road[length].z);
  const routeStep = 8,
    routeCos = cos(routeHeading),
    routeSin = sin(routeHeading);
  function routePoint(s) {
    const p = at(clamp(s, 0, length));
    return [p.z * routeCos + p.x * routeSin, p.x * routeCos - p.z * routeSin];
  }
  const route = Array.from({ length: length / routeStep + 1 }, (_, i) => routePoint(i * routeStep));
  const routeMin = Math.min(...route.map((v) => v[1])),
    routeMax = Math.max(...route.map((v) => v[1]));
  function routeScale(w, h) {
    const span = route.at(-1)[0];
    const sx = (w - 26) / span,
      sy = min((h - 18) / (routeMax - routeMin), sx * 2.45);
    return ([x, y]) => [10 + x * sx, h / 2 + (y - (routeMax + routeMin) / 2) * sy];
  }

  function mapTile(w, h) {
    const canvas = surface(w, h),
      c = canvas.getContext('2d');
    const place = routeScale(w, h),
      points = route.map(place);
    // Cache the contours, grid, registration crosses and route for this display size.
    box(c, '#0c1d2b', 0, 0, w, h);
    for (let j = 0; j < h; j += 2)
      for (let i = 0; i < w; i += 2) {
        const z =
          sin(i * 0.041 + j * 0.028) +
          0.63 * cos(j * 0.091 - i * 0.013) +
          0.32 * sin((i + j) * 0.088) +
          0.13 * cos(i * 0.21 - j * 0.048);
        const v = abs(z * 3 - round(z * 3));
        if (v < 0.105) box(c, '#1c3943', i, j, 2, 2);
        else if (z > 0.68) box(c, '#122c39', i, j, 2, 2);
      }
    for (let x = 12; x < w; x += 24) box(c, '#28414c99', x, 0, 1, h);
    for (let y = h / 2; y < h + 24; y += 24) {
      for (const row of y === h / 2 ? [y] : [y, h - y]) {
        box(c, '#28414c99', 0, row, w, 1);
        for (let x = 12; x < w; x += 48) {
          box(c, '#38535b', x - 2, row, 5, 1);
          box(c, '#38535b', x, row - 2, 1, 5);
        }
      }
    }
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
    c.lineWidth = 6;
    c.strokeStyle = '#050c19';
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = '#a6d0c4';
    c.stroke();
    const [endX, endY] = points.at(-1);
    box(c, '#091323', endX - 1, endY - 10, 12, 9);
    box(c, white, endX, endY - 9, 1, 11);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) box(c, white, endX + i * 2, endY - 9 + j * 2, 2, 2);
    return { canvas, points, place };
  }
  function stageMap(c, scene, s, x, y, w, h) {
    if (scene.map?.canvas.width !== w || scene.map.canvas.height !== h) scene.map = mapTile(w, h);
    const { canvas, points, place } = scene.map;
    c.save();
    c.translate(x, y);
    c.drawImage(canvas, 0, 0);
    const [cx, cy] = place(routePoint(s));
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i <= min(points.length - 1, floor(s / routeStep)); i++) c.lineTo(...points[i]);
    c.lineTo(cx, cy);
    c.lineWidth = 3;
    c.strokeStyle = '#f8b438';
    c.lineJoin = 'round';
    c.stroke();
    // A high-contrast arrow points along the next few metres of road.
    const a = place(routePoint(s - 13)),
      b = place(routePoint(s + 13));
    c.translate(cx, cy);
    c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    if (w < 125 || h < 45) c.scale(0.8, 0.8);
    poly(c, '#060d1b', [-8, -8, 11, 0, -8, 8, -6, 0]);
    poly(c, '#fff7dc', [-6, -6, 9, 0, -6, 6, -4, 0]);
    poly(c, '#fa4828', [-4, -4, 6, 0, -4, 4, -2, 0]);
    c.restore();
  }

  function fuelGauge(c, x, y, w, fuel) {
    const lit = fuel < 0.18 ? '#ff6241' : fuel < 0.32 ? gold : '#7de0bd';
    // A pump silhouette, hose, and ten individual light bars.
    box(c, white, x, y, 8, 10);
    box(c, white, x - 1, y + 9, 10, 2);
    box(c, ink, x + 2, y + 2, 4, 3);
    line(c, white, 1.5, x + 7, y + 6, x + 10, y + 6, x + 10, y + 9, x + 13, y + 9, x + 13, y + 3, x + 10, y);
    for (let i = 0; i < 10; i++) {
      const dx = (w - 19) / 10;
      box(c, i < ceil(fuel * 10) ? lit : '#333249', x + 19 + i * dx, y + 1, dx - 2, 9);
    }
  }
  function paceNote(c, p, x, y, w, h) {
    const k = bends.find((k) => k.b > p.s);
    const mid = x + w / 2,
      cy = y + h / 2,
      compact = h < 44;
    if (p.spin || !k) {
      const label = p.spin ? 'SPINOUT' : 'FINISH';
      const sub = p.spin ? 'RECOVERING' : max(0, ceil(length - p.s)) + ' M';
      text(c, label, mid, cy - 16, 2, p.spin ? red : white, 'center', 1);
      text(c, sub, mid, cy + 4, min(1.65, (w - 4) / 59), gold, 'center');
      return;
    }
    const warn = p.v * 3.6 > k.speed + timing.warningKmh;
    const dir = k.side > 0 ? 'RIGHT' : 'LEFT',
      dist = ceil((k.a - p.s) / timing.distanceRoundM) * timing.distanceRoundM;
    const arrow = w >= 121;
    const tall = h >= 70 && arrow;
    if (arrow) {
      c.save();
      c.translate(x + (tall ? 25 : 20), cy + (tall ? -10 : 0));
      c.scale(k.side < 0 ? 1 : -1, 1);
      const u = tall ? 1.29 : min(1, (h - 4) / 36);
      c.scale(u, u);
      poly(c, gold, [-15, -6, -2, -18, -2, -10, 7, -10, 13, -4, 13, 15, 5, 15, 5, 0, 3, -2, -2, -2, -2, 6]);
      c.restore();
    }
    const speedColor = warn ? '#ff7653' : gold;
    if (tall) {
      const m = x + (w + 45) / 2;
      text(c, dir, m, cy - (dist > 0 ? 31 : 21), 2.65, white, 'center', 1);
      if (dist > 0) text(c, dist + ' M', m, cy - 8, 2.05, white, 'center');
      box(c, '#363347', x + 7, cy + 14, w - 14, 1);
      text(c, k.speed + ' KM/H', mid, cy + 20, 2.1, speedColor, 'center');
      return;
    }
    const m = mid + (arrow ? 17 : 0);
    const label = dir + (dist > 0 ? ' ' + dist + 'M' : '');
    const size = min(compact ? 1.92 : 2.15, (w - (arrow ? 37 : 6)) / (label.length * 6 - 3));
    text(c, label, m, cy - (compact ? 15 : 18), size, white, 'center', 1);
    text(c, k.speed + ' KM/H', m, cy + 4, min(1.86, (w - (arrow ? 39 : 8)) / 48), speedColor, 'center');
  }

  function consoleLayout(w, h, touch, portrait, desktop) {
    const visor = portrait
      ? round(((portrait.top + (portrait.centre - 60) * portrait.scale) * h) / round(h * 0.65))
      : 0;
    const stacked = !!portrait && visor >= 106;
    const tools = w - (touch ? 153 : 131);
    const right = stacked ? w - 60 : portrait ? tools - 6 : min(tools - 6, round(desktop.note) + 74);
    const x = stacked ? 13 : 10;
    const y = stacked ? 56 : 4;
    const height = stacked ? visor - y - 8 : portrait ? min(68, visor - 17) : 48;
    const mx = stacked ? x + 7 : x + 134;
    const noteWidth = stacked ? min(158, round((right - x) * 0.46)) : min(150, round((right - mx) * 0.47));
    const nx = right - noteWidth - 7;
    return {
      x,
      y,
      right,
      height,
      stacked,
      visor,
      mx,
      nx,
      noteWidth,
      camY: stacked ? round(y + height / 2 - (touch ? 20 : 16)) : 68,
    };
  }

  function tripComputer(c, scene, run, w, layout) {
    const { x, y, right, height, stacked, visor, mx, nx, noteWidth } = layout;
    const p = run.p,
      night = '#080a16';
    if (visor) {
      // Recess the instruments into the headliner, with the sides raking
      // toward the visor. The lip casts a shadow over the mirror bracket.
      box(c, '#191625', 0, 0, w, visor - 1);
      poly(c, '#312337', [0, 0, w, 0, w - 48, visor - 9, 48, visor - 9]);
      poly(c, '#211b2c', [12, 0, w - 12, 0, w - 57, visor - 14, 57, visor - 14]);
      for (const d of [-1, 1]) {
        c.save();
        c.translate(d < 0 ? w : 0, 0);
        c.scale(d, 1);
        poly(c, night, [0, 0, 10, 0, 39, visor - 8, 0, visor - 4]);
        poly(c, '#342539', [0, 15, 30, visor - 18, 46, visor - 6, 0, visor - 6]);
        line(c, '#644054', 2, 8, 0, 34, visor - 15, 48, visor - 8);
        line(c, '#754754', 2, 0, 16, 29, visor - 15);
        box(c, '#1b1726', 0, visor - 15, 20, 2);
        c.restore();
      }
      box(c, night, 0, visor - 7, w, 6);
      box(c, '#57374c', 0, visor - 6, w, 1);
      if (stacked) {
        // Upper bank. Leave an uninterrupted strip on the right for buttons.
        plate(c, night, 7, 3, w - 168, 51, 6);
        plate(c, '#694457', 9, 5, w - 172, 49, 5);
        plate(c, '#34283e', 10, 6, w - 174, 47, 4);
        plate(c, night, 12, 8, w - 178, 44, 4);
        box(c, '#b07668', 18, 5, round(w * 0.24), 1);
        const divider = round(max(140, (w - 152) * 0.52)),
          fuelWidth = min(142, w - 181 - divider);
        const tx = round((12 + divider) / 2);
        text(c, clock(p.time), tx, 15, 2.44, white, 'center', 1);
        box(c, '#344155', tx - 54, 40, 108, 5);
        box(c, gold, tx - 54, 40, 108 * clamp(p.s / length, 0, 1), 5);
        box(c, '#39334a', divider, 14, 2, 32);
        const fmid = round((divider + w - 164) / 2);
        text(c, 'FUEL', fmid, 15, 1.8, white, 'center');
        fuelGauge(c, fmid - round(fuelWidth / 2) + 1, 34, fuelWidth, run.fuel);
        // Recess for the instant replay switch and its fastening screws.
        const cy = y + height / 2;
        plate(c, night, w - 57, cy - 23, 46, 46, 6);
        plate(c, '#392a40', w - 55, cy - 21, 42, 42, 4);
        if (height >= 74)
          for (const row of [y + 6, y + height - 7]) {
            box(c, night, w - 38, row - 4, 9, 9);
            box(c, '#684659', w - 36, row - 2, 5, 5);
            box(c, '#ec986b', w - 36, row - 2, 4, 1);
            box(c, night, w - 35, row, 3, 1);
          }
        for (let r = 0; r < 3; r++) {
          box(c, '#4b354b', w - 49, y + height / 2 - 11 + r * 10, 29, 5);
          box(c, night, w - 49, y + height / 2 - 12 + r * 10, 29, 4);
        }
      }
    }
    // A single bevel around the map and the co-driver's illuminated notes.
    const span = right - x;
    poly(c, night, [
      x - 8,
      y - 2,
      right + 6,
      y - 2,
      right + 6,
      y + height - 6,
      right - 3,
      y + height + 6,
      x + 4,
      y + height + 6,
      x - 5,
      y + height - 4,
    ]);
    plate(c, night, x - 4, y - 3, span + 8, height + 6, 7);
    plate(c, '#664758', x - 2, y - 1, span + 4, height + 2, 6);
    plate(c, '#322639', x - 1, y, span + 2, height, 5);
    box(c, '#a26359', x + 7, y, span - 14, 1);
    box(c, '#edaa74', x + 7, y, round(span * 0.24), 1);
    box(c, '#624454', x + 5, y + height - 1, span - 10, 1);
    plate(c, night, x + 2, y + 2, span - 4, height - 4, 4);
    if (!stacked) {
      text(c, clock(p.time), x + 66, y + (height > 60 ? 9 : 5), 2.28, white, 'center', 1);
      const barY = y + round(height * 0.54);
      box(c, '#344155', x + 13, barY, 106, 3);
      box(c, gold, x + 13, barY, 106 * clamp(p.s / length, 0, 1), 3);
      fuelGauge(c, x + 14, y + height - (height > 60 ? 20 : 15), 105, run.fuel);
      box(c, '#3a3347', mx - 5, y + 6, 1, height - 12);
    }
    stageMap(c, scene, p.s, mx, y + 5, nx - mx - 5, height - 10);
    box(c, '#39415a', nx - 2, y + 6, 1, height - 12);
    paceNote(c, p, nx, y + 3, noteWidth, height - 6);
  }

  // A 219-pixel opening at mid-height over an 84-pixel rise, approximately 2.6:1.
  const lowRoof = { width: 254, gap: 84, shoulder: 99, sill: 120 };
  // Scale uniformly to the container width. Crop the lower cabin on short
  // screens, with enough space to keep the entire instrument cluster visible.
  function portraitLayout(w, h, uiHeight, touch) {
    const scale = w / lowRoof.width;
    const top = round((h * 62) / uiHeight);
    const inset = touch ? round((h * clamp(uiHeight - 477, 110, 168)) / uiHeight) : 0;
    const bottom = clamp(inset, 0, h - top - ceil(scale * 184));
    const height = (h - top - bottom) / scale;
    const centre = min(floor(height - 112), round(clamp(111 + (height - 340) * 0.26, 92, 131)));
    return { scale, top, height, centre, touch, signalY: round(((top + centre * scale) * uiHeight) / h) };
  }
  function phoneFrame(c, h, centre, view, mirrorView) {
    const { width: w, gap, shoulder, sill } = lowRoof;
    const y = centre - floor(gap / 2),
      base = y + gap;
    const night = '#080b17',
      metal = '#423349',
      shadow = '#211c30',
      trim = '#6a4854';
    c.save();
    c.translate(round(w / 2), 0);
    const e = round(w / 2);
    const both = (draw) => {
      for (const d of [-1, 1]) {
        c.save();
        c.scale(d, 1);
        draw();
        c.restore();
      }
    };
    const rivet = (x, v) => {
      box(c, night, x - 2, v - 2, 5, 5);
      box(c, '#685162', x - 1, v - 1, 3, 3);
      box(c, '#e99469', x - 1, v - 1, 2, 1);
    };
    box(c, night, -e - 1, 0, w + 2, h);
    // Keep the horizon centred in the opening on every phone.
    c.drawImage(view, -e, centre - 67);
    box(c, night, -e, base + 8, 2 * e, h - base);
    box(c, night, -e, 0, w, y);
    box(c, '#191728', -e, 0, w, y - 12);
    // The trip computer covers the recessed area above the visor.
    box(c, night, -e, y - 20, w, 3);
    box(c, '#161427', -e, y - 18, w, 16);
    box(c, metal, -e, y - 18, w, 1);
    both(() => {
      for (let i = 0; i < 3; i++) {
        const x = e - 69 + i * 10;
        poly(c, ['#ffbd34', '#fc771e', '#cc252b'][i], [
          x,
          y - 16,
          x + 9,
          y - 16,
          x + 17,
          y - 4,
          x + 8,
          y - 4,
        ]);
      }
      box(c, '#5f4154', 0, y - 3, e, 1);
    });
    box(c, '#48203d35', -e, y, w, 4);
    // Raked A-pillars meet the scuttle.
    both(() => {
      const edge = (v, dx = 0) => lerp(shoulder, sill, (v - y) / gap) + dx;
      function strip(col, a, b, u, v) {
        poly(c, col, [edge(u, a), u, edge(u, b), u, edge(v, b), v, edge(v, a), v]);
      }
      poly(c, night, [shoulder - 1, y - 1, e + 1, y - 1, e + 1, base + 10, sill + 1, base + 10]);
      strip('#302237', 3, 18, y, base);
      strip('#1c1928', 11, 24, y, base);
      strip('#5f4053', 3, 6, y, base);
      strip('#b04a39', 3, 6, y + gap * 0.45, base);
      strip('#ff8c55', 3, 4, y + gap * 0.61, base - 5);
      strip('#ffcf8713', -5, 0, y, base - 4);
      poly(c, night, [
        e - 46,
        y - 2,
        e - 5,
        y - 2,
        e - 2,
        y + 36,
        edge(y + 22, -1),
        y + 22,
        shoulder - 5,
        y + 6,
      ]);
      poly(c, metal, [e - 35, y - 3, e - 10, y - 3, e - 7, y + 23, e - 15, y + 22, e - 23, y + 6]);
      poly(c, shadow, [e - 32, y - 3, e - 10, y - 3, e - 8, y + 20, e - 15, y + 18, e - 22, y + 4]);
      rivet(e - 16, y + 4);
      poly(c, night, [
        e - 23,
        base + 7,
        e - 6,
        base - 10,
        e + 1,
        base - 11,
        e + 1,
        base + 11,
        e - 26,
        base + 11,
      ]);
      line(c, trim, 1, e - 18, base + 6, e - 7, base - 5);
      rivet(e - 6, base + 2);
    });
    // The mirror is on the passenger side of the driver's sight line.
    const x = 20,
      m = y - 16;
    box(c, night, x + 33, m - 11, 6, 14);
    box(c, '#594254', x + 34, m - 10, 1, 12);
    plate(c, night, x - 3, m - 3, 78, 23, 3);
    plate(c, '#58405a', x - 2, m - 2, 76, 20, 2);
    plate(c, '#0b101e', x - 1, m - 1, 74, 19, 1);
    c.drawImage(mirrorView, x, m, 72, 16);
    box(c, '#5450713f', x, m, 72, 16);
    box(c, '#f5b583', x + 4, m - 2, 39, 1);
    box(c, '#43314a', x + 29, m + 18, 11, 2);
    c.restore();
    return base;
  }

  // The approach to the starting line only appears in the mirror.
  // Continue the grade and reuse a straight patch of the gravel texture.
  function startLane(c, scene, cam, project, distance) {
    const { width: w, height: h } = c.canvas;
    const section =
      (i) =>
      (o, y = 0) =>
        project([o, y + (i - 80) * road[1].y, i - 80]);
    c.save();
    c.globalAlpha = clamp((115 - distance) / 32, 0, 1);
    c.drawImage(roadPixels(w, h, scene, section, 4, 80, 80, cam.f), 0, 0);
    for (let i = 5; i < 80; i += 3) {
      const a = section(i),
        b = section(i + 3);
      for (const side of [-1, 1]) {
        const flag = i === 65 || i === 50;
        const tree = scene.spr[flag ? 'flag' : 'fir' + ((i * 7 + side + 1) % 12)];
        const center = a(side * (flag ? 6.6 : 10 + ((i * 7) % 9)));
        if (center[2] > 2) {
          const height = round(center[3] * (flag ? 4.2 : 5 + ((i * 5 + side) % 9))),
            width = round((height * tree.width) / tree.height);
          if (width > 0)
            c.drawImage(tree, round(center[0] - width / 2), round(center[1] - height) + 1, width, height);
        }
        if (i < 38) continue;
        const x = side * 5.7;
        panel(c, i % 2 ? '#b33939' : '#f0c18a', a(x), a(x, 0.67), b(x, 0.67), b(x));
        panel(c, '#ffca9f', a(x, 0.67), a(x + side * 0.36, 0.67), b(x + side * 0.36, 0.67), b(x, 0.67));
      }
    }
    c.restore();
  }

  // Portrait and landscape use the same rear-facing camera. It follows the
  // body of the car during a slide, even when the driver looks into the corner.
  function rearCamera(p, w, h, portrait = false) {
    const r = at(p.s);
    const yaw = portrait ? 0 : p.yaw;
    const m = tuning.mirror,
      slope = (at(p.s + m.gradeProbeM).y - r.y) / m.gradeProbeM;
    return {
      pos: point(r, p.o - sin(yaw) * m.behindM, m.eyeM, -cos(yaw) * m.behindM),
      h: r.h + PI + p.yaw,
      pitch: -slope * cos(yaw) + m.pitchRad,
      f: w * m.focalRatio,
      cy: h * m.horizonRatio,
    };
  }

  function rearView(p, scene, w, h, run, portrait = false) {
    if (scene.mirror?.glass.width !== w || scene.mirror.glass.height !== h) {
      scene.mirror = {
        glass: surface(w, h),
        reverse: { spr: scene.spr, rows: scene.rows, gravel: scene.gravel },
      };
    }
    const { glass, reverse } = scene.mirror;
    const rear = glass.getContext('2d');
    const cam = rearCamera(p, w, h, portrait);
    camX = w / 2;
    camY = cam.cy;
    const project = view(cam.pos, cam.h, cam.pitch, cam.f, camX, camY);
    rear.save();
    rear.translate(w, 0);
    rear.scale(-1, 1);
    backdrop(rear, w, h, cam, scene.sky, null, (0.14 * h) / 16);
    // The start apron continues behind the timing line.
    box(rear, '#322539', 0, cam.cy, w, h);
    if (!portrait && p.s < 115) {
      startLane(rear, reverse, cam, project, p.s);
    } else if (portrait && p.s < 48) {
      // The smaller portrait mirror uses a simple two-post apron.
      const mid = 36 + clamp(sin(p.yaw) * 42, -20, 20);
      poly(rear, '#aa5344', [mid - 4, 9, mid + 4, 9, mid + 32, 16, mid - 32, 16]);
      for (const d of [-1, 1]) {
        line(rear, '#673442', 1, mid + d, 10, mid + d * 9, 16);
        box(rear, '#141a2c', mid + 14 * d, 6, 2, 6);
        box(rear, '#ffae61', mid + 14 * d, 6, 2, 2);
      }
    }
    if (p.s > 2) ground(rear, w, h, p, cam, project, reverse, true);
    // Keep both skid lines legible in the 16-pixel-high portrait mirror.
    tyreTrails(rear, project, run, run.ticks * stepSeconds * fps, scene.spr, portrait ? 0.34 : 0.46);
    rear.restore();
    return glass;
  }

  // Use the space between the pace note and the tools. In a more square
  // window the mirror drops below them, leaving room for touch controls.
  function desktopLayout(w, h, touch, buffer) {
    const top = max(68, round(0.155 * h));
    const tools = w - (touch ? 153 : 131);
    const preferred = min(w * 0.224, h * 0.445);
    const space = tools - 14 - w / 2 - 72;
    const compact = space < w * 0.18;
    const width = round(compact ? preferred : min(preferred, space));
    const height = round(width / 4.36);
    const x = compact ? round(w * 0.58) : min(round(w * 0.62), tools - width - 14);
    const y = compact ? 66 : top - round(0.73 * height);
    // Match the HUD in screen coordinates, then snap the glass to art pixels.
    const sx = buffer.width / w,
      sy = buffer.height / h;
    const note = compact ? w / 2 : min(w / 2, x - 88);
    const stripeLeft = max(155, round(w * 0.216));
    const stripeWidth = min((h * 41) / 328, note - 81 - stripeLeft);
    return {
      note,
      touch,
      stripeLeft: round(stripeLeft * sx),
      stripeWidth: round(stripeWidth * sx),
      x: round(x * sx),
      y: round(y * sy),
      width: round(width * sx),
      height: round(height * sy),
      top: round(top * sy),
    };
  }

  // Thin stepped housing, ball joint, highlight along the lip and flip tab.
  // Paint the glass at native resolution so a single pixel stays crisp.
  function desktopMirror(c, x, y, glass) {
    const { width: w, height: h } = glass;
    const mid = x + round(w / 2),
      end = y + h;
    const night = '#070b17';
    plate(c, night, mid - 10, y - 16, 20, 7, 2);
    box(c, '#49384e', mid - 8, y - 15, 16, 1);
    box(c, night, mid - 4, y - 12, 9, 12);
    box(c, '#544054', mid - 3, y - 11, 2, 9);
    box(c, '#2d263b', mid - 1, y - 11, 4, 9);
    plate(c, night, x - 4, y - 4, w + 8, h + 9, 4);
    plate(c, '#554259', x - 3, y - 3, w + 6, h + 6, 3);
    plate(c, '#211c30', x - 2, y - 2, w + 4, h + 5, 2);
    plate(c, night, x - 1, y - 1, w + 2, h + 3, 2);
    c.drawImage(glass, x, y);
    box(c, '#50547835', x, y, w, h);
    box(c, '#10173344', x, y, w, 1);
    poly(c, '#fff7df15', [x + w - 21, y, x + w - 16, y, x + w - 29, end, x + w - 34, end]);
    box(c, '#e69b73', x + 4, y - 3, round(w * 0.47), 1);
    box(c, '#83566a', x + w - 13, y - 3, 9, 1);
    plate(c, night, mid - 8, end + 3, 16, 4, 1);
    box(c, '#574059', mid - 6, end + 3, 12, 2);
    box(c, '#a26764', mid - 6, end + 3, 5, 1);
    for (const d of [-1, 1]) {
      const u = d < 0 ? x : x + w - 1;
      box(c, night, u, y, 1, 1);
      box(c, night, u, end - 1, 1, 1);
    }
  }

  // The central glass ends at the raked posts. Leave the side glass
  // transparent so the outside of a turn remains visible on wide displays.
  function desktopFrame(c, e, top, layout, both, bolt, scale) {
    const y = top + layout.top / scale;
    const night = '#080b17',
      metal = '#473449',
      rubber = '#211c30';
    const shoulder = min(e * 0.68, 222),
      sill = min(e - 22, 308);
    box(c, night, -e - 2, top - 2, 2 * e + 4, y - top + 2);
    box(c, '#191728', -e - 2, top, 2 * e + 4, y - top - 17);
    both((side) => {
      // Headliner channels run into a shaded visor and the top gusset.
      poly(c, '#292134', [shoulder - 28, top, e + 2, top, e + 2, y - 12, shoulder + 14, y - 14]);
      poly(c, night, [shoulder - 35, top, shoulder - 25, top, shoulder + 14, y - 15, shoulder + 3, y - 15]);
      line(c, metal, 2, shoulder - 25, top, shoulder + 15, y - 16);
      poly(c, '#151326', [e - 32, top, e + 2, top, e + 2, y - 15, e - 8, y - 15]);
      box(c, '#38273c', 0, y - 22, e + 1, 2);
      box(c, '#201a2c', 0, y - 19, e + 1, 17);
      box(c, '#161427', 0, y - 17, shoulder + 38, 14);
      box(c, '#694052', 0, y - 3, e + 1, 1);
      box(c, '#48203d35', 0, y, e + 1, 6);

      if (side < 0) {
        const step = layout.stripeWidth / (41 * scale);
        const lip = min(12, (layout.top - 34) / scale);
        for (let i = 0; i < 3; i++) {
          const x = e - layout.stripeLeft / scale - (41 - i * 11) * step;
          poly(c, ['#ffbd34', '#fc771e', '#cc252b'][i], [
            x,
            y - lip,
            x + 10 * step,
            y - lip,
            x + 17 * step,
            y - 2,
            x + 7 * step,
            y - 2,
          ]);
        }
      }
      const edge = (v, dx = 0) => lerp(shoulder, sill, (v - y) / (223 - y)) + dx;
      function band(col, a, b, u, v) {
        poly(c, col, [edge(u, a), u, edge(u, b), u, edge(v, b), v, edge(v, a), v]);
      }
      // A narrow return on each post catches light from the gravel.
      poly(c, '#24203e33', [shoulder + 16, y, e + 1, y, e + 1, 229, sill + 9, 229]);
      band(night, 0, 27, y - 1, 231);
      band('#35263e', 4, 23, y, 226);
      band(rubber, 13, 23, y, 226);
      band('#5f4053', 4, 7, y, 220);
      band('#a34339', 4, 7, 119, 218);
      band('#ff8952', 4, 5, 142, 210);
      band('#503044', 20, 22, y + 22, 219);
      band('#ffcf8713', -6, 0, y, 211);
      band('#fff7cf20', -5, -4, 142, 186);
      // Triangular pressed-steel brackets with two captive bolts.
      poly(c, night, [
        shoulder - 30,
        y - 2,
        shoulder + 54,
        y - 2,
        edge(y + 33, 26),
        y + 33,
        edge(y + 26, -1),
        y + 26,
        shoulder - 10,
        y + 6,
      ]);
      poly(c, metal, [
        shoulder - 13,
        y - 2,
        shoulder + 44,
        y - 2,
        edge(y + 23, 20),
        y + 23,
        edge(y + 22, 9),
        y + 22,
        shoulder + 3,
        y + 4,
      ]);
      poly(c, rubber, [
        shoulder - 6,
        y - 2,
        shoulder + 39,
        y - 2,
        edge(y + 20, 18),
        y + 20,
        edge(y + 19, 11),
        y + 19,
        shoulder + 5,
        y + 2,
      ]);
      bolt(shoulder + 14, y + 5);
      bolt(shoulder + 30, y + 5);
      poly(c, night, [
        sill - 32,
        224,
        sill - 7,
        200,
        sill + 16,
        199,
        sill + 39,
        217,
        e + 2,
        218,
        e + 2,
        240,
        sill - 32,
        240,
      ]);
      line(c, metal, 2, sill - 28, 226, sill - 5, 204, sill + 12, 204, sill + 28, 218);
      bolt(sill + 2, 212);
      // Window sill and inner door edge on the wider side windows.
      poly(c, night, [sill + 12, 211, e + 2, 201, e + 2, 236, sill + 10, 232]);
      line(c, '#654052', 2, sill + 18, 214, e + 1, 205);
    });
  }

  // One mirrored pose per hand. The fingers stay on the rim, but the
  // heel rolls outward as that hand pulls down. The elbow tucks in with it.
  function gripPose(angle) {
    const g = tuning.grip,
      u = g.wristXPx + g.horizontalPxPerRad * angle,
      v = g.wristYPx - g.verticalPxPerRad * angle;
    const x = u * cos(angle) - v * sin(angle),
      y = u * sin(angle) + v * cos(angle);
    const tilt = Math.atan2(g.elbowXPx - g.elbowShiftPxPerRad * angle - x, g.elbowYPx - y);
    return { u, v, roll: angle + tilt };
  }
  function driverArm(c, pose) {
    const { u, v, roll } = pose;
    const ink = '#090b18';
    c.save();
    c.translate(u, v);
    c.rotate(-roll);

    // The suit tapers into the glove. The wider elbow rolls out of frame.
    poly(
      c,
      ink,
      [
        -19, 15, 20, 15, 23, 37, 21, 45, 26, 58, 26, 68, 33, 94, 36, 120, 36, 154, 44, 223, 94, 420, 6, 420,
        -29, 235, -36, 154, -34, 122, -30, 99, -27, 81, -24, 68, -26, 55, -21, 44,
      ]
    );
    poly(
      c,
      '#332339',
      [
        -15, 20, 15, 20, 19, 37, 18, 46, 23, 58, 23, 69, 30, 97, 33, 120, 33, 154, 41, 223, 90, 420, 10, 420,
        -26, 235, -33, 154, -31, 123, -27, 101, -24, 81, -21, 67, -23, 55, -18, 44,
      ]
    );
    poly(
      c,
      '#6d2037',
      [
        -15, 24, 11, 29, 13, 53, 19, 64, 13, 94, 8, 141, -12, 186, -24, 170, -26, 132, -24, 88, -18, 72, -22,
        57,
      ]
    );
    poly(
      c,
      '#a12a35',
      [-16, 34, 5, 36, 10, 53, 2, 60, 11, 66, 8, 92, -3, 113, -23, 139, -24, 97, -20, 75, -21, 54]
    );
    poly(c, '#db412e', [-16, 35, -9, 38, -14, 50, -17, 57, -16, 75, -22, 94, -20, 71, -22, 55]);
    poly(
      c,
      '#221b2e',
      [
        12, 36, 19, 43, 16, 48, 23, 59, 23, 69, 30, 97, 33, 154, 41, 223, 63, 319, 15, 204, 20, 142, 12, 103,
        18, 76, 11, 82, 17, 68, 9, 56,
      ]
    );
    // Short angular folds at the cuff. Leave the lower arm in shadow.
    poly(c, '#4b1d32', [-22, 56, -14, 49, 5, 49, 15, 44, 11, 51, -9, 52]);
    poly(c, '#581e32', [-20, 64, -10, 60, 6, 66, 15, 62, 9, 71, -7, 66]);
    poly(c, '#c53730', [-17, 82, -6, 69, 5, 72, -4, 73, -14, 87]);
    poly(c, '#521e34', [-25, 114, -13, 101, 8, 91, -9, 103]);
    poly(c, '#421b31', [9, 130, -12, 155, -26, 165, -15, 154]);
    line(c, '#351829', 2, 12, 76, 10, 101, 3, 132, 6, 165);
    line(c, '#932438', 2, -23, 110, -24, 139, -20, 150);
    poly(c, '#52203a', [-26, 138, -24, 160, -4, 171, 10, 171, -5, 178, -24, 171, -17, 193, -28, 177]);
    line(c, '#201526', 2, -19, 177, -7, 183, 12, 181);
    poly(c, '#231a2d', [-27, 194, -14, 209, 12, 207, -8, 217, -21, 231]);

    // Glove gauntlet with a dark fastening strap and contrast piping.
    poly(c, ink, [-20, -14, 19, -13, 20, 7, 23, 31, 21, 37, 8, 40, -15, 39, -23, 35, -21, 16]);
    poly(c, '#851b30', [-17, -6, 15, -7, 20, 33, 9, 37, -12, 36, -20, 33]);
    poly(c, '#d82c27', [-16, 4, 7, 2, 10, 33, -9, 34, -19, 31]);
    poly(c, '#fb532e', [-16, 6, -9, 9, -14, 31, -19, 29]);
    poly(c, '#47172b', [8, 2, 16, 1, 20, 33, 12, 35, 7, 23]);
    poly(c, '#9c1e29', [-16, 14, 5, 16, 9, 14, 10, 22, 3, 25, -12, 23, -16, 20]);
    line(c, '#ff5b2c', 2, -16, 21, -10, 24, 3, 25);
    poly(c, '#ffedc1', [-19, 24, 4, 28, 14, 24, 15, 28, 5, 33, -19, 29]);
    poly(c, '#fb891e', [-19, 30, 5, 34, 15, 30, 15, 33, 6, 36, -19, 33]);
    poly(c, ink, [-20, -6, 19, -8, 20, 10, 7, 14, -20, 12]);
    poly(c, '#483546', [-17, 0, 15, -4, 17, 8, 5, 11, -17, 9]);
    poly(c, '#211628', [-13, 3, 6, 3, 12, -1, 17, -1, 16, 7, 5, 10, -14, 8]);
    line(c, '#845464', 1.5, -14, 1, 3, 2, 10, -1);
    poly(c, '#ee492b', [-15, 3, -9, 4, -10, 8, -15, 7]);
    c.restore();
  }

  // Right hand, mirrored on the other side. The fingers curl around
  // the far edge of the wheel while the wrist can pivot below them.
  function drivingGlove(c, pose) {
    const { u, v, roll } = pose,
      cs = cos(roll),
      sn = sin(roll);
    const wrist = (x, y = 0) => [u + x * cs + y * sn, v - x * sn + y * cs];
    const ink = '#090b18',
      suede = '#271e31',
      seam = '#51243a',
      wine = '#901c32',
      red = '#d52a29',
      bright = '#ff4826',
      sun = '#ff984f';
    // Under-glove, with the soft heel following the cuff.
    poly(c, ink, [
      84,
      -48,
      85,
      -60,
      90,
      -67,
      102,
      -69,
      109,
      -66,
      115,
      -58,
      121,
      -59,
      128,
      -53,
      130,
      -46,
      136,
      -43,
      140,
      -36,
      139,
      -30,
      144,
      -25,
      144,
      -16,
      ...wrist(19, 1),
      ...wrist(6, 4),
      ...wrist(-17, 2),
      97,
      -3,
      88,
      -13,
      90,
      -29,
      94,
      -37,
      85,
      -44,
    ]);
    poly(c, suede, [
      87,
      -49,
      98,
      -61,
      115,
      -50,
      131,
      -37,
      140,
      -22,
      ...wrist(16, -2),
      ...wrist(4, 1),
      ...wrist(-14, -1),
      98,
      -8,
      91,
      -20,
    ]);
    // Four articulated fingers. Pads shorten and roll further into
    // shadow from the index to the little finger.
    poly(c, wine, [87, -55, 89, -61, 94, -65, 103, -66, 109, -61, 113, -56, 99, -42, 92, -41]);
    poly(c, bright, [87, -56, 91, -62, 101, -65, 107, -62, 110, -58, 105, -58, 94, -47]);
    poly(c, sun, [89, -57, 93, -63, 101, -64, 104, -62, 97, -61, 92, -56]);
    line(c, seam, 2.6, 97, -63, 102, -59, 105, -54);
    poly(c, red, [100, -42, 111, -55, 119, -56, 126, -51, 127, -45, 114, -34, 105, -33]);
    poly(c, bright, [101, -44, 112, -54, 118, -54, 124, -48, 116, -49, 106, -38]);
    poly(c, sun, [102, -44, 112, -54, 119, -53, 114, -51, 105, -42]);
    line(c, wine, 2.5, 110, -51, 116, -47, 118, -40);
    poly(c, wine, [113, -34, 126, -43, 133, -41, 137, -35, 136, -30, 126, -24, 119, -23]);
    poly(c, red, [114, -35, 125, -42, 132, -40, 135, -35, 130, -34, 120, -27]);
    poly(c, '#ff6736', [114, -35, 126, -42, 133, -39, 126, -39, 116, -31]);
    line(c, seam, 2.4, 124, -39, 129, -34, 130, -29);
    poly(c, wine, [125, -23, 136, -28, 141, -23, 141, -18, 133, -12, 128, -13]);
    poly(c, '#e43229', [125, -23, 136, -28, 140, -22, 136, -23, 128, -18]);
    line(c, '#fe6a36', 2, 126, -23, 133, -25);
    // Flexible black panels leave the hinge of each finger visible.
    poly(c, wine, [
      96,
      -41,
      104,
      -34,
      115,
      -29,
      121,
      -21,
      133,
      -15,
      140,
      -17,
      ...wrist(13, -3),
      ...wrist(1, 0),
      ...wrist(-13, -2),
      94,
      -12,
      88,
      -34,
    ]);
    poly(c, red, [100, -39, 112, -32, 121, -19, 131, -14, ...wrist(7, -4), ...wrist(-9, -3), 94, -16]);
    poly(
      c,
      suede,
      [
        94, -46, 103, -49, 111, -44, 114, -36, 124, -35, 128, -26, 134, -24, 136, -15, 126, -6, 111, -6, 100,
        -16,
      ]
    );
    poly(
      c,
      '#673347',
      [98, -46, 104, -47, 110, -43, 113, -34, 122, -33, 126, -24, 132, -22, 133, -17, 124, -13, 103, -19]
    );
    poly(c, '#ff6740', [98, -46, 104, -47, 110, -43, 113, -35, 108, -41, 103, -44]);
    line(c, '#e64735', 2, 114, -34, 121, -32, 125, -26);
    poly(
      c,
      '#251b30',
      [97, -43, 107, -40, 109, -32, 119, -30, 122, -23, 131, -21, 130, -16, 123, -10, 107, -10, 98, -22]
    );
    // Diagonal ivory and amber stitching echoes the car's livery.
    poly(c, '#ffeac1', [103, -29, 118, -26, 123, -21, 108, -23]);
    poly(c, '#ff9220', [108, -20, 125, -18, 130, -14, 112, -15]);
    line(c, '#f9512c', 2.4, 102, -13, 110, -7, ...wrist(5, -4));
    // The thumb rests low on the inside of the rim, just above the spoke.
    // Leave a wedge of wheel visible between the tip and the index finger.
    poly(c, '#6f1e34', [96, -17, 114, -11, ...wrist(4, -3), ...wrist(-13, -2), 96, -8]);
    poly(c, ink, [80, -28, 83, -36, 89, -38, 96, -33, 99, -26, 110, -17, 114, -9, 103, -4, 91, -10, 83, -17]);
    poly(c, wine, [
      83,
      -28,
      86,
      -34,
      91,
      -34,
      96,
      -30,
      99,
      -24,
      110,
      -15,
      ...wrist(0, -5),
      ...wrist(-11, -3),
      96,
      -10,
      85,
      -19,
    ]);
    poly(c, red, [83, -28, 86, -34, 91, -33, 96, -29, 98, -23, 110, -14, 103, -12, 93, -15, 85, -21]);
    poly(c, bright, [83, -28, 86, -34, 92, -33, 95, -29, 91, -27, 87, -23, 84, -24]);
    poly(c, '#ffac5b', [83, -28, 86, -34, 91, -33, 92, -31, 87, -31, 85, -26]);
    poly(c, '#722037', [84, -24, 91, -28, 96, -28, 91, -25, 87, -21]);
    poly(c, '#f7512e', [89, -21, 94, -25, 99, -21, 107, -16, 98, -17]);
    line(c, '#982237', 2, 92, -16, 103, -11, 110, -6);
  }

  function drawGrip(c, angle) {
    // Seat the thumb just above the spoke, clear of the shift lights.
    const offset = tuning.grip.gripAngleRad;
    c.rotate(offset);
    const pose = gripPose(angle + offset);
    driverArm(c, pose);
    drivingGlove(c, pose);
  }

  // The tunnel mounting and its pin are fixed to the car. The machined
  // arm, its lightening slots and the grip rotate about that pin together.
  function hydraulicBrake(c, l, bolt) {
    const { ax, ay, x, y, tilt, length, scale } = l;
    const dark = '#080a16',
      iron = '#42374b',
      steel = '#988091',
      light = '#ffdbad';
    c.save();
    c.translate(ax, ay);
    poly(c, dark, [-22, 19, -14, -8, 10, -13, 27, -5, 35, 28, -26, 36]);
    poly(c, '#33263a', [-20, 16, -11, -7, 11, -10, 23, -3, 29, 14, 8, 22]);
    poly(c, '#705167', [-20, 16, 3, 9, 29, 13, 9, 22]);
    poly(c, dark, [-22, 18, 10, 23, 31, 14, 32, 26, 12, 36, -23, 30]);
    line(c, '#a26b65', 2, -16, 17, 9, 21, 29, 13);
    bolt(-13, 12);
    bolt(21, 9);
    c.restore();
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    // Tapered alloy spine with warm left edge and drilled black recesses.
    poly(c, dark, [-8, 30, 8, 30, 12, length - 5, 9, length + 6, -8, length + 7, -11, length - 6]);
    poly(c, iron, [-6, 31, 6, 31, 9, length - 4, -8, length]);
    poly(c, steel, [-6, 31, 3, 31, 6, length - 4, -8, length]);
    poly(c, '#d5aa92', [-6, 31, -1, 31, -1, length - 8, -8, length - 4]);
    line(c, light, 2, -6, 34, -8, length - 13);
    const top = scale * 36,
      spacing = (length - 15 - top) / 3;
    for (let i = 0; i < 3; i++) {
      const sy = top + spacing * i;
      plate(c, '#fbca93', -3, sy + 1, 8, spacing - 4, 3);
      plate(c, dark, -4, sy, 8, spacing - 5, 3);
      line(c, '#523f54', 1, -2, sy + 2, -2, sy + spacing - 9);
    }
    c.scale(scale, scale);
    // Knurled black grip, safety-orange collars and a turned cap.
    plate(c, dark, -12, -37, 24, 72, 4);
    plate(c, '#49364b', -9, -32, 18, 61, 3);
    box(c, '#252032', -6, -31, 13, 60);
    box(c, '#715164', -8, -28, 3, 54);
    box(c, '#181423', 4, -28, 4, 54);
    for (let i = -24; i < 26; i += 6) {
      line(c, '#0c0f1c', 2, -9, i + 2, 7, i);
      line(c, '#8a5c64', 1, -8, i + 3, -3, i + 2);
    }
    for (const sy of [-34, 27]) {
      plate(c, '#070916', -12, sy - 2, 24, 10, 3);
      plate(c, '#ad342b', -10, sy, 20, 6, 2);
      box(c, '#ff7621', -9, sy, 14, 5);
      box(c, '#ffcb51', -8, sy, 5, 5);
      box(c, '#ffecac', -8, sy, 16, 1);
    }
    plate(c, dark, -12, -41, 24, 8, 3);
    plate(c, '#69566a', -10, -39, 20, 4, 2);
    box(c, '#e8b292', -8, -39, 13, 2);
    box(c, '#fff2bf', -7, -39, 5, 2);
    c.restore();

    c.save();
    c.translate(ax, ay);
    poly(c, dark, [-15, 12, -12, -12, -6, -17, 5, -17, 11, -12, 15, 14]);
    poly(c, '#871d30', [-12, 10, -9, -11, -5, -14, 4, -14, 9, -9, 11, 11]);
    poly(c, '#eb4227', [-12, 10, -9, -11, -5, -14, 4, -14, 7, -10, -3, -8, -7, 10]);
    line(c, '#ffac4a', 2, -10, 1, -8, -10, -4, -13, 3, -13);
    for (const [r, col] of [
      [9, dark],
      [7, steel],
      [5, iron],
      [3, dark],
    ])
      oval(c, col, 0, 0, r);
    box(c, light, -4, -6, 6, 2);
    c.restore();
  }

  // Right hand midway through a change of grip. The finger pads move from
  // the diagonal rim to a vertical stack. The thumb opens separately to
  // clear the shaft, then wraps under the index finger.
  function leverGlove(c, wrist, turn, open) {
    const dark = '#090b18',
      seam = '#532037',
      wine = '#8e1e30',
      scarlet = '#da2b25',
      red = '#ff502b',
      lit = '#ffa054',
      suede = '#251e31';
    const { u, v, roll } = wrist;
    const cuff = (dx, dy) => [u + dx * cos(roll) + dy * sin(roll), v - dx * sin(roll) + dy * cos(roll)];
    const L = (from, to) => lerp(from, to, turn);
    // Heel and the palm panel follow the wrist, with a slight opening
    // of the web between index finger and thumb during the reach.
    const outer = L(27, 32);
    poly(c, dark, [
      L(-22, -9),
      -25,
      L(-9, 9),
      -31,
      L(9, 23),
      -26,
      outer,
      -15,
      outer + 4,
      1,
      ...cuff(20, 2),
      ...cuff(8, 6),
      ...cuff(-17, 2),
      L(-18, -4),
      21,
      L(-24, -12),
      3,
    ]);
    poly(c, wine, [
      L(-18, -6),
      -20,
      L(-11, 8),
      -28,
      L(8, 19),
      -24,
      outer - 2,
      -12,
      outer + 1,
      0,
      ...cuff(16, 0),
      ...cuff(7, 3),
      ...cuff(-14, -1),
      L(-14, -2),
      18,
      L(-21, -9),
      1,
    ]);
    poly(c, scarlet, [
      L(-12, -3),
      -21,
      L(6, 16),
      -21,
      outer - 6,
      -7,
      ...cuff(8, -3),
      ...cuff(-11, -2),
      L(-14, 0),
      14,
    ]);
    // Individually stepped fingers. Lower fingers close last.
    for (let i = 3; i >= 0; i--) {
      const x = L([-14, 2, 15, 24][i], [-7, -9, -8, -5][i]) - open * (1 + i / 8);
      const y = L([-25, -15, -4, 8][i], [-19, -7, 5, 16][i]);
      const len = L([23, 21, 17, 13][i], [25, 26, 25, 21][i]);
      c.save();
      c.translate(x, y);
      c.rotate(L(-0.74, -0.12 + i * 0.025) - open * 0.014);
      const wide = L(9, 7) - (i === 3 ? 1 : 0);
      poly(c, dark, [
        -10,
        -1,
        -7,
        -wide,
        0,
        -wide - 2,
        len - 4,
        -wide,
        len + 2,
        -2,
        len,
        wide - 2,
        2,
        wide + 2,
        -6,
        wide,
      ]);
      poly(c, i === 3 ? wine : scarlet, [
        -7,
        -1,
        -4,
        -wide + 2,
        2,
        -wide + 1,
        len - 4,
        -wide + 2,
        len - 1,
        0,
        len - 4,
        wide - 2,
        1,
        wide,
        -5,
        wide - 2,
      ]);
      poly(c, red, [-6, -1, -3, -wide + 2, 4, -wide + 1, len - 5, -wide + 2, len - 9, 0, 1, -1, -4, 3]);
      line(c, i === 0 ? lit : '#ff7842', 2, -5, -1, -2, -wide + 3, 4, -wide + 2, 9, -wide + 2);
      poly(c, wine, [-5, 3, 3, 2, 6, 0, 6, wide - 2, 0, wide - 1, -5, wide - 2]);
      line(c, seam, 2, 5, -wide + 2, 8, -1, 8, wide - 2);
      line(c, '#ff6734', 1, 11, -wide + 2, len - 5, -wide + 3);
      c.restore();
    }
    // The same dark suede guard and ivory / orange stripes as on the rim.
    c.save();
    c.translate(L(-1, 16), L(4, -2));
    c.rotate(L(0.09, 0.54));
    poly(c, dark, [-16, -14, -6, -18, 6, -16, 12, -9, 18, -7, 22, 6, 13, 13, -10, 12, -17, 3]);
    poly(c, '#643145', [-14, -12, -5, -15, 4, -13, 11, -6, 16, -4, 19, 4, 11, 10, -9, 9, -14, 2]);
    poly(c, suede, [-12, -9, -4, -12, 2, -11, 8, -4, 14, -3, 15, 4, 10, 9, -8, 7, -12, 2]);
    line(c, red, 2, -14, -11, -6, -16, 3, -14, 9, -8);
    poly(c, '#ffe9bc', [-10, -3, 7, -2, 12, 3, -5, 2]);
    poly(c, '#ff871d', [-5, 4, 12, 5, 15, 9, 0, 8]);
    c.restore();

    // A bent thumb, never a second set of visible fingertips on the far side.
    c.save();
    c.translate(L(-19, -1) + open, L(8, -12) + open * 0.6);
    c.rotate(L(0.48, 0.42));
    c.scale(L(1, 0.94), L(1, 0.84));
    poly(c, dark, [-13, -3, -9, -10, 0, -11, 7, -8, 16, -3, 23, 5, 21, 11, 12, 12, -1, 7, -10, 5]);
    poly(c, wine, [-10, -3, -7, -8, 0, -8, 7, -5, 17, 0, 21, 6, 18, 9, 10, 8, -4, 4, -9, 2]);
    poly(c, scarlet, [-9, -4, -6, -7, 0, -8, 7, -5, 16, 0, 16, 5, 9, 4, -4, 2, -9, 0]);
    poly(c, red, [-9, -4, -5, -7, 0, -7, 6, -5, 2, -2, -5, 1, -8, 0]);
    line(c, lit, 2, -8, -4, -4, -7, 1, -7);
    line(c, seam, 2, 3, -6, 1, -1, 2, 4);
    line(c, '#ff7d39', 2, 6, -4, 10, -2, 13, 0);
    line(c, '#961d2e', 2, 5, 4, 12, 6, 16, 5);
    c.restore();
  }

  function reachForBrake(c, angle, wheelY, l) {
    const q = leverConfig,
      t = l.reach;
    const a = angle + tuning.grip.gripAngleRad;
    const lead = gripPose(a);
    const handX = q.rimXPx,
      handY = q.rimYPx;
    const startX = handX * cos(a) - handY * sin(a),
      startY = wheelY + handX * sin(a) + handY * cos(a);
    const x = lerp(startX, l.x, t),
      y = lerp(startY, l.y, t) - q.arcPx * 4 * t * (1 - t);
    const turn = easePose(clamp(t / q.contactStart, 0, 1));
    const open = sin(PI * t) * q.openPx;
    const spin = lerp(a, l.tilt, turn);
    c.save();
    c.translate(x, y);
    c.rotate(spin);
    const size = lerp(1, l.scale, t);
    c.scale(size, size);
    const wrist = {
      u: lerp(lead.u - handX, q.wristXPx, turn),
      v: lerp(lead.v - handY, q.wristYPx, turn),
      roll: spin + lerp(lead.roll - a, l.roll, turn),
    };
    driverArm(c, wrist);
    if (t < q.liftOff) {
      c.translate(-handX, -handY);
      drivingGlove(c, lead);
    } else leverGlove(c, wrist, turn, open);
    c.restore();
  }

  function cockpit(c, w, h, p, portraitBonnet = null, desktop = null, lever = leverRest(), touch = false) {
    const portrait = portraitBonnet !== null;
    const f = portrait ? w / 354 : h / 328;
    const e = portrait ? 177 : w / (2 * f),
      top = -12,
      rev = revFraction(p);
    const night = '#080b17',
      leather = '#191726',
      trim = '#514057',
      glint = '#bc7667';
    c.save();
    c.translate(round(w / 2), portrait ? portraitBonnet - 205 * f : -top * f);
    c.scale(f, f);
    const bolt = (x, y) => {
      oval(c, night, x, y, 2.4);
      box(c, '#81717c', x - 1, y - 1, 2, 2);
      box(c, '#ffcb97', x - 1, y - 1, 1, 1);
    };
    const mirror = (draw) => {
      for (const d of [-1, 1]) {
        c.save();
        c.scale(d, 1);
        draw(d);
        c.restore();
      }
    };

    if (!portrait) desktopFrame(c, e, top, desktop, mirror, bolt, f);
    // Canted bonnet stripes, heat vents and the two parked wiper arms.
    const wing = min(e - 13, 171);
    poly(c, '#ad5e50', [-e, 231, -wing, 213, -95, 205, 94, 205, wing, 213, e, 231]);
    poly(c, '#ffce93', [-e, 232, -wing, 214, -94, 206, 94, 206, wing, 214, e, 232]);
    poly(c, '#ffebbe', [-wing, 219, -94, 207, 94, 207, wing, 220, wing, 226, -wing, 226]);
    poly(c, '#e1a175', [-wing, 214, -100, 207, -127, 223, -wing, 225]);
    poly(c, '#df9163', [wing, 214, 100, 207, 125, 221, wing, 226]);
    poly(c, '#fc8d24', [-8, 206, 20, 206, 83, 224, 49, 224]);
    poly(c, '#ce2330', [20, 206, 48, 206, 117, 224, 83, 224]);
    for (let j = 0; j < 3; j++) line(c, '#583140', 1.8, -94 - j * 3, 211 + j * 3, -48 - j * 3, 211 + j * 3);
    mirror(() => {
      line(c, night, 3, 12, 222, 57, 217, 151, 217);
      line(c, '#5f4652', 1, 58, 216, 149, 216);
      line(c, night, 3, 62, 219, 79, 218, 119, 226);
    });

    // Stitched dash pad, recessed centre binnacle and sunlit fascia.
    poly(c, night, [
      -e - 2,
      227,
      -147,
      221,
      -92,
      221,
      -69,
      217,
      69,
      217,
      92,
      221,
      147,
      221,
      e + 2,
      227,
      e + 2,
      302,
      -e - 2,
      302,
    ]);
    poly(c, '#34263c', [
      -e - 2,
      230,
      -146,
      223,
      -88,
      224,
      88,
      224,
      145,
      223,
      e + 2,
      230,
      e + 2,
      246,
      -e - 2,
      246,
    ]);
    box(c, leather, -e - 1, 244, 2 * e + 2, 58);
    box(c, '#241e31', -e - 1, 249, 2 * e + 2, 41);
    box(c, night, -e - 1, 292, 2 * e + 2, 10);
    mirror(() => {
      poly(c, '#513349', [86, 224, 158, 224, e, 231, e, 234, 168, 229, 107, 229]);
      line(c, glint, 1, 100, 225, 154, 225, e, 232);
      line(c, '#7d4f5b', 2, 77, 235, 179, 236, e + 1, 240);
      line(c, night, 3, 79, 238, 179, 239, e + 1, 243);
      for (let x = 115; x < e - 3; x += 7)
        box(c, '#cc886c', x, 235 + clamp(((x - 178) * 4) / 69, 0, 4), 3, 1);
      // Outboard adjustable vents.
      if (e > 224) {
        const x = 193,
          width = min(e - 199, 56);
        plate(c, '#5c4251', x - 1, 252, width + 2, 34);
        plate(c, night, x, 253, width, 34);
        for (let j = 0; j < 5; j++) {
          const y = 256 + j * 5;
          box(c, trim, x + 4, y, width - 8, 2);
          box(c, '#765467', x + 4, y, width - 8, 1);
        }
        box(c, night, x + width / 2 - 4, 262, 8, 10);
        box(c, '#866677', x + width / 2 - 3, 265, 6, 3);
      }
    });
    const floorY = portrait ? ceil(205 + (h - portraitBonnet) / f) + 4 : 320;
    const handle = leverConfig.enabled ? leverPose(lever, portrait, e, touch, floorY) : null;
    if (e > 149) {
      const x = portrait ? e - 28 : min(e - 24, 157),
        y = 266;
      // Driver's analogue rev counter, with a red sector and a moving needle.
      for (const [r, col] of [
        [24, night],
        [22, '#855966'],
        [21, '#3b3247'],
        [19, night],
      ])
        oval(c, col, -x, y, r);
      const tick = (a, b, r, color, t) =>
        line(c, color, t, -x + a * cos(r), y + a * sin(r), -x + b * cos(r), y + b * sin(r));
      for (let i = 0; i <= 32; i++) {
        const theta = PI * (0.764 + (i * 1.48) / 32);
        tick(
          i % 4 === 0 ? 12 : 15,
          17,
          theta,
          i >= 27 ? '#ff5331' : i % 4 === 0 ? '#ffe1b0' : '#816675',
          i % 4 === 0 ? 2 : 1
        );
      }
      tick(-4, 15, PI * (0.764 + rev * 1.48), '#ff4c23', 2);
      oval(c, trim, -x, y, 4);
      oval(c, '#ffb453', -x, y, 2);
      box(c, '#9f554a', -x - 5, y + 10, 10, 2);
      // The number plate carries the same red and orange diagonals as the doors.
      c.save();
      if (handle?.inset) {
        c.translate(leverConfig.insetPlateX, leverConfig.insetPlateY);
        c.scale(leverConfig.insetPlateScale, leverConfig.insetPlateScale);
        c.translate(-x, -y);
      }
      plate(c, night, x - 23, 249, 48, 34);
      box(c, '#ffdbac', x - 21, 251, 44, 29);
      poly(c, '#cc172c', [x + 12, 251, x + 17, 251, x + 9, 280, x + 4, 280]);
      poly(c, '#fc8923', [x + 17, 251, x + 22, 251, x + 14, 280, x + 9, 280]);
      text(c, 'O7', x - 7, 258, 2.15, night, 'center', 1);
      c.restore();
    }
    poly(c, night, [-104, 302, -90, 241, -71, 220, -55, 217, 51, 217, 74, 221, 91, 242, 104, 302]);
    poly(c, '#403249', [-96, 302, -84, 244, -60, 224, 60, 224, 84, 244, 96, 302]);
    plate(c, night, -72, 232, 144, 75, 12);
    plate(c, '#524353', -61, 235, 122, 64, 6);
    plate(c, '#171526', -59, 237, 118, 62, 5);
    plate(c, '#070d18', -55, 240, 110, 56, 4);
    for (const d of [-1, 1]) bolt(d * 57, 287);

    // Shift lights, speed and gear sit inside the clear area of the wheel.
    for (let i = 0; i < 18; i++) {
      const on = i < round(18 * rev);
      const col = i < 11 ? '#6ee8c0' : i < 15 ? '#ffd245' : '#ff4f26';
      box(c, on ? col : '#392b39', -44 + i * 5, 246, 4, 5);
      if (on) box(c, '#fff5bf', -44 + i * 5, 246, 4, 1);
    }
    const speed = String(round(p.v * 3.6));
    // Cut-corner LED digits stay readable at the native pixel resolution.
    const digits = [119, 36, 93, 109, 46, 107, 123, 37, 127, 111];
    for (let i = 0; i < speed.length; i++) {
      const bits = digits[Number(speed[i])],
        x = -14 - speed.length * 9 + i * 18;
      for (let j = 0; j < 7; j++) {
        const horizontal = j % 3 === 0;
        const u = horizontal ? 2 : j % 3 === 1 ? 0 : 11;
        const v = horizontal ? (j / 3) * 11 : j < 3 ? 2 : 13;
        box(
          c,
          bits & (1 << j) ? '#fff5d9' : '#161726',
          x + u,
          256 + v,
          horizontal ? 11 : 4,
          horizontal ? 4 : 9
        );
      }
    }
    text(c, 'KM/H', -15, 284, 1.18, '#ffbd67', 'center');
    plate(c, rev > 0.94 ? '#ff6531' : '#ffb432', 18, 256, 24, 26, 2);
    text(c, p.gear, 30, 260, 2.55, night, 'center', 1);

    // Lower dash, glove recesses and steering column. Extend the interior
    // past the tablet crop so a taller viewport can show the entire rim.
    box(c, '#0a0b15', -e - 3, 300, 2 * e + 6, max(2, floorY - 300));
    mirror(() => {
      poly(c, '#1e192b', [48, 296, e + 1, 296, e + 1, 370, 142, 382, 123, 360, 64, 355]);
      poly(c, '#322239', [94, 294, e + 1, 294, e + 1, 300, 84, 302]);
      line(c, '#674053', 1, 101, 296, e, 296);
      line(c, '#3f3247', 2, 92, 308, e, 306);
      plate(c, '#090c19', 114, 314, 52, 35, 4);
      for (let i = 0; i < 4; i++) {
        box(c, '#392d41', 120, 319 + i * 7, 40, 3);
        box(c, '#5d4353', 120, 319 + i * 7, 40, 1);
      }
      poly(c, '#181625', [10, 322, 44, 330, 63, 385, 75, 445, 96, floorY, 7, floorY]);
      line(c, '#2e2338', 2, 56, 379, 71, 442, 91, floorY);
      poly(c, '#151421', [e - 52, 368, e - 1, 353, e + 3, floorY, e - 80, floorY]);
      line(c, '#492e42', 2, e - 13, 365, e - 48, 436);
    });
    plate(c, '#080b16', -59, 306, 118, 86, 9);
    plate(c, '#1d192d', -47, 314, 94, 77, 8);
    box(c, '#11111e', -31, 328, 62, 70);
    const wheelY = portrait ? 328 : 324;
    if (handle) hydraulicBrake(c, handle, bolt);
    // The left hand follows the rack through every pull. Keep the
    // lever and its gripping hand outside the steering transform.
    c.save();
    c.translate(0, wheelY);
    const wheelAngle = Math.atan(p.wheel * steering.wheelGain) * steering.wheelTravelRad;
    c.rotate(wheelAngle);
    mirror(() => {
      poly(c, night, [0, -10, 98, -13, 98, 11, 0, 22]);
      poly(c, '#655260', [0, -7, 98, -10, 98, 8, 0, 14]);
      line(c, '#c18872', 1.5, 0, -7, 90, -10);
      for (let x = 31; x < 85; x += 16) oval(c, night, x, 1, 5);
    });
    function ring(color, r, t, a = 0, b = TAU) {
      c.strokeStyle = color;
      c.lineWidth = t;
      c.beginPath();
      c.arc(0, 0, r, a, b);
      c.stroke();
    }
    // Lower spoke and the quick-release hub rotate with the rack.
    poly(c, night, [-26, 12, 26, 12, 18, 82, 26, 102, -26, 102, -18, 82]);
    poly(c, '#45384b', [-20, 18, 20, 18, 13, 84, 19, 98, -19, 98, -13, 84]);
    poly(c, '#302939', [-14, 21, 14, 21, 12, 80, -12, 80]);
    line(c, '#835665', 1, -18, 25, -12, 80);
    for (const y of [40, 59, 78]) {
      oval(c, '#7d5158', 0, y + 1, 6);
      oval(c, night, 0, y, 6);
    }
    for (const [rad, col] of [
      [31, night],
      [28, '#7e5c66'],
      [27, '#312a3d'],
      [21, '#171424'],
      [18, '#080b17'],
    ])
      oval(c, col, 0, 0, rad);
    for (let j = 0; j < 6; j++) {
      const a = (TAU * j) / 6;
      bolt(24 * cos(a), 24 * sin(a));
    }
    for (let i = 0; i < 3; i++) {
      const x = -12 + i * 7;
      poly(c, ['#d42c26', '#fc7624', '#ffc63d'][i], [x + 6, -7, x + 11, -7, x + 4, 7, x - 1, 7]);
    }
    ring(night, 105, 23);
    ring('#4a3a50', 106, 18);
    ring('#2a2335', 104, 16);
    ring('#141221', 99, 6);
    ring('#88606a', 114, 1.5, PI * 1.1, PI * 1.89);
    ring('#5b4054', 109, 2, PI * 1.26, PI * 1.73);
    for (let i = -22; i <= 22; i++) {
      const a = 1.5 * PI + 0.059 * i;
      ring('#ad604d', 101, 1.4, a, a + 0.028);
    }
    box(c, night, -7, -117, 14, 24);
    box(c, '#e19822', -5, -116, 10, 22);
    box(c, '#ffd544', -5, -114, 10, 15);
    box(c, '#fff3a5', -5, -114, 10, 3);
    for (const d of [-1, 1]) box(c, '#92523c', d * 4, -111, 1, 13);
    mirror((side) => {
      if (side < 0 || !handle?.reach) drawGrip(c, side * wheelAngle);
    });
    c.restore();
    if (handle?.reach) reachForBrake(c, wheelAngle, wheelY, handle);
    c.restore();
  }

  function stageView(c, w, h, p, scene, rep, run, reduced, skyScale) {
    const cam = camera(p, w, h, rep, reduced);
    camX = w / 2;
    camY = cam.cy;
    const project = view(cam.pos, cam.h, cam.pitch, cam.f, camX, camY);
    c.save();
    if (!reduced && cam.roll) {
      c.translate(w / 2, h / 2);
      c.rotate(cam.roll);
      c.scale(1.045, 1.045);
      c.translate(-w / 2, -h / 2);
    }
    backdrop(c, w, h, cam, scene.sky, rep, skyScale);
    ground(c, w, h, p, cam, project, scene, rep);
    if (rep) {
      if (!scene.layer || scene.layer.canvas.width !== w * 2 || scene.layer.canvas.height !== h * 2)
        scene.layer = carLayer(w, h);
      rallyCar(c, p, project, run, rep.frame, scene.layer, scene.spr);
    }
    c.restore();
  }
  function world(c, w, h, p, scene, rep, run, reduced, portrait = null, desktop = null) {
    if (portrait) {
      const glass = (scene.glass ??= surface(lowRoof.width, 156));
      stageView(glass.getContext('2d'), w, 156, p, scene, null, null, reduced, 0.49);
      const rear = rearView(p, scene, 72, 16, run, true);
      const bonnet = phoneFrame(c, h, portrait.centre, glass, rear);
      cockpit(c, w, h, p, bonnet, null, run.lever, portrait.touch);
    } else if (rep) {
      stageView(c, w, h, p, scene, rep, run, reduced);
    } else {
      stageView(c, w, h, p, scene, null, run, reduced, h / 366);
      const { x, y, width, height } = desktop;
      const rear = rearView(p, scene, width, height, run);
      cockpit(c, w, h, p, null, desktop, run.lever, desktop.touch);
      desktopMirror(c, x, y, rear);
    }
    if (!rep && p.spin && p.spin < 0.32) {
      c.globalAlpha = 1 - p.spin / 0.32;
      box(c, ink, 0, 0, w, h);
      c.globalAlpha = 1;
    }
  }

  // Original effects, rendered in continuous stereo blocks. Keeping
  // synthesis independent of the browser makes the same mix work offline.
  const soundRate = 24000,
    firingStrength = [1.16, 0.52, 1.02, 0.4];
  function revFraction(p, gas = p.throttle) {
    return max(lerp(0.148, p.rpm, min(p.v / 3, 1)), 0.34 * gas);
  }
  function resonance(hz, q) {
    // A constant-peak bandpass. Each cavity has its own two-sample memory.
    const w = (TAU * hz) / soundRate,
      a = sin(w) / (2 * q),
      k = a / (1 + a);
    const u = (2 * cos(w)) / (1 + a),
      v = (1 - a) / (1 + a);
    let prev = 0,
      older = 0,
      y = 0,
      last = 0;
    return (x) => {
      const next = k * (x - older) + u * y - v * last;
      older = prev;
      prev = x;
      last = y;
      y = next;
      return next;
    };
  }
  function stoneBed(rand) {
    const arch = resonance(1390, 1.1),
      rumble = resonance(145, 0.84),
      air = resonance(570, 0.7);
    let chip = 0,
      drop = 0.98,
      surface = 0;
    return (travel, scatter, wind) => {
      const noise = rand() * 2 - 1;
      surface += 0.003 * (noise - surface);
      if (rand() < scatter * 0.007) {
        chip = (0.07 + rand() ** 3 * 0.46) * min(1, scatter * 2);
        drop = 0.97 + 0.027 * rand();
      }
      chip *= drop;
      return (
        rumble(noise) * travel * (0.38 + surface * 2.4) +
        arch(noise) * (chip + 0.072 * scatter) +
        air(noise) * wind * 0.123
      );
    };
  }
  class RallySound {
    constructor() {
      this.rand = seed(817);
      this.stones = [stoneBed(this.rand), stoneBed(this.rand)];
      this.pipe = resonance(109, 1.47);
      this.crank = resonance(76, 1.1);
      this.combust = resonance(350, 1.12);
      this.exhaust = resonance(227, 1.45);
      this.manifold = resonance(463, 1.6);
      this.intake = resonance(890, 1.35);
      this.airbox = resonance(1620, 1.4);
      this.scrape = resonance(865, 1.55);
      this.skid = resonance(415, 2.4);
      this.body = resonance(83, 1.9);
      this.grind = resonance(245, 1);
      this.turboAir = resonance(2670, 1.15);
      this.tone = 37;
      this.phase = this.wobble = this.turbine = this.gears = this.cylinder = 0;
      this.fire = this.hp = this.boost = this.torque = this.dc = this.hum = 0;
      this.shift = this.refractory = this.hit = this.change = this.lift = 0;
      this.gear = 0;
      this.bumps = 0;
      this.output = this.speed = this.skidding = this.travel = this.grit = 0;
      this.pedal = 0;
    }
    update(p, gas, shot = null, rate = 1) {
      const pedal = Number(gas);
      const gear = round(p.gear);
      const replay = !!shot;
      const cut = shot && this.shot !== shot;
      this.shot = shot;
      const lastGear = cut ? 0 : this.gear;
      if (lastGear && !this.refractory && lastGear !== gear && p.impact < 0.1 && !p.spin && p.v > 4) {
        this.shift = round(soundRate * (gear > lastGear ? 0.096 : 0.065));
        this.refractory = round(soundRate * 0.33);
        this.change = gear > lastGear ? 0.83 : 0.55;
        if (pedal && gear > lastGear) this.lift = 0.32;
      }
      if (lastGear && this.pedal > 0.6 && pedal < 0.4 && this.boost > 0.5) this.lift = this.boost * 0.74;
      if (round(p.bumps) > this.bumps && lastGear && p.impact > 0.25) this.hit = 1;
      this.bumps = round(p.bumps);
      this.gear = gear;
      this.pedal = pedal;
      const speed = p.v / car.topSpeedMps;
      const shoulder = clamp((abs(p.o) - car.shoulderStartM) / car.shoulderWidthM, 0, 1);
      const slide =
        clamp((abs(p.slip) - 0.036) * 2.45 + p.lock * 0.68 + 0.14 * p.brake, 0, 1) * min(1, p.v / 6);
      const roll = min(1, p.v / 7);
      this.targetTone = revFraction(p, pedal) * 239 * (replay ? 0.64 + 0.33 * rate : 1);
      if (!lastGear) {
        this.tone = this.targetTone;
        this.torque = pedal;
        this.shift = this.change = this.hit = this.lift = 0;
      }
      this.targetSpeed = speed;
      this.targetTravel = roll * (0.24 + 0.5 * speed + 0.55 * shoulder);
      this.targetSkid = slide;
      this.targetGrit = roll * (0.13 + 0.44 * speed + 0.87 * shoulder + 0.83 * slide);
      this.side = clamp(p.slip * 1.7 + p.o * 0.055, -0.66, 0.66);
      this.outside = replay;
      this.volume = replay ? 0.56 + 0.52 * shot.progress : 1;
    }
    render(left, right) {
      const rnd = this.rand;
      for (let i = 0; i < left.length; i++) {
        if (this.refractory) this.refractory--;
        if (this.shift) this.shift--;
        const off = this.shift > 0;
        this.tone += 0.00135 * (this.targetTone - this.tone);
        this.torque += 0.0018 * ((off ? 0 : this.pedal) - this.torque);
        this.speed += 0.001 * (this.targetSpeed - this.speed);
        this.skidding += 0.0019 * (this.targetSkid - this.skidding);
        this.travel += 0.001 * (this.targetTravel - this.travel);
        this.grit += 0.001 * (this.targetGrit - this.grit);
        this.output += 0.002 * (this.volume - this.output);
        const load = this.torque,
          rev = this.tone / 239;
        this.boost += 0.00019 * (load * rev - this.boost);
        const noise = rnd() * 2 - 1;
        // Four cylinders, two ignition events per revolution. Each firing
        // has a slightly different amplitude and interval, especially at idle.
        this.phase += (this.tone * (1 + this.wobble)) / soundRate;
        if (this.phase >= 1) {
          this.phase -= 1;
          this.cylinder = (this.cylinder + 1) % 4;
          this.wobble = (rnd() - 0.5) * (0.057 + 0.058 * (1 - rev));
          const pulse = firingStrength[this.cylinder];
          this.fire += (0.68 + 0.64 * rnd()) * pulse;
        }
        this.fire *= 0.938;
        this.hp += 0.012 * (this.fire - this.hp);
        const raw = (this.fire - this.hp) * (1 + noise * 0.32);
        const pipe = this.pipe(raw),
          exhaust = this.exhaust(raw);
        const hard = raw * (1 + noise * 0.24) + noise * 0.08;
        const induction = 0.75 * this.manifold(hard) + 0.62 * this.intake(hard) + 0.38 * this.airbox(hard);
        const crank = sin(PI * (this.cylinder + this.phase));
        const chest = this.crank(crank);
        const breath = this.combust(noise * (0.65 + this.fire * 3.8));
        const bark = pipe * 1.28 + exhaust * 0.93 + breath * (0.205 + 0.28 * load);
        const drive = 1.12 + 0.98 * load;
        const mix =
          Math.tanh(drive * (bark + induction * (0.22 + 0.71 * load))) * (0.142 + 0.168 * load + 0.051 * rev);
        this.dc += 0.004 * (mix - this.dc);
        this.hum += 0.245 * (mix - this.dc - this.hum);
        const motor = this.hum + chest * (0.036 + 0.069 * load);
        // Straight-cut transmission and compressor spool follow different speeds.
        this.gears += (TAU * (195 + 1080 * this.speed)) / soundRate;
        this.turbine += (TAU * (690 + 1460 * this.boost)) / soundRate;
        const whine =
          sin(this.gears) * this.speed * (0.014 + 0.017 * load) + sin(this.turbine) * this.boost * 0.009;
        const release = this.turboAir(noise) * (0.016 * this.boost + 0.124 * this.lift);
        this.lift *= 0.99972;
        const gravelL = this.stones[0](this.travel, this.grit, this.speed ** 2);
        const gravelR = this.stones[1](this.travel, this.grit, this.speed ** 2);
        // Loose gravel scrubs broadly at the limit, with a narrower rasp
        // beneath it. Metal-on-rail impacts have their own short body decay.
        const slide = this.skidding * (this.scrape(noise) * 0.23 + this.skid(noise) * 0.48 + noise * 0.019);
        const knock =
          (this.hit + 0.54 * this.change) *
          (this.body(noise) * 2.8 + this.grind(noise) * 0.89 + noise * 0.046);
        this.hit *= 0.99955;
        this.change *= 0.9984;
        const engine = this.outside ? motor * 1.06 + induction * 0.11 : motor + whine;
        const common = engine + knock + release;
        const l = common + slide * (1 + this.side * 0.41) + gravelL * 0.84 + gravelR * 0.16;
        const r = common + slide * (1 - this.side * 0.41) + gravelR * 0.84 + gravelL * 0.16;
        left[i] = this.output * 0.92 * Math.tanh(l);
        right[i] = this.output * 0.92 * Math.tanh(r);
      }
    }
  }

  // Pre-schedule short buffers on the audio clock so uneven frame rates don't
  // detune the engine. No worklet URL, network, codec or cross-origin setup.
  class Motor {
    constructor(muted) {
      this.muted = muted;
    }
    unlock() {
      if (this.muted) return;
      if (this.ctx) {
        if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
        return;
      }
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        // Request the mix rate to avoid per-block resampling. Older devices
        // may require their own hardware rate.
        try {
          this.ctx = new Ctx({ sampleRate: soundRate, latencyHint: 'interactive' });
        } catch {
          this.ctx = new Ctx();
        }
        const a = this.ctx;
        this.out = a.createGain();
        this.out.gain.value = 0.94;
        this.out.connect(a.destination);

        a.resume().catch(() => {});
      } catch {
        this.close();
      }
    }
    toggle() {
      this.muted = !this.muted;
      this.unlock();
      if (this.ctx) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.94, this.ctx.currentTime, 0.009);
      if (this.muted) this.update(null);
    }
    beep(hz, duration = 0.12) {
      if (!this.ctx || this.muted) return;
      const a = this.ctx,
        t = a.currentTime,
        g = a.createGain(),
        o = a.createOscillator();
      o.type = 'triangle';
      o.frequency.value = hz;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.245, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      o.connect(g).connect(this.out);
      o.start(t);
      o.stop(t + duration + 0.005);
    }
    pump() {
      const a = this.ctx;
      if (!a || !this.mix || a.state !== 'running') return;
      const now = a.currentTime;
      if (this.next < now) {
        this.next = now + 0.005;
        this.mix.output = 0;
      }
      while (this.next < now + 0.048) {
        const chunk = a.createBuffer(2, soundRate / 50, soundRate);
        this.mix.render(chunk.getChannelData(0), chunk.getChannelData(1));
        const source = a.createBufferSource();
        source.buffer = chunk;
        source.connect(this.drive);
        source.start(this.next);
        this.next += chunk.duration;
      }
    }
    update(p, gas, shot, rate) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (!p || this.muted) {
        if (this.mix) {
          clearInterval(this.timer);
          this.drive.gain.setTargetAtTime(0, now, 0.006);
          this.mix = this.drive = null;
        }
        return;
      }
      if (!this.mix) {
        this.mix = new RallySound();
        this.drive = this.ctx.createGain();
        this.drive.gain.value = 0;
        this.drive.connect(this.out);
        this.next = now + 0.006;
        this.drive.gain.setTargetAtTime(1, now, 0.009);
        this.timer = setInterval(() => this.pump(), 16);
      }
      this.mix.update(p, gas, shot, rate);
      this.pump();
    }
    close() {
      clearInterval(this.timer);
      this.mix = this.drive = null;
      this.ctx?.close().catch(() => {});
      this.ctx = null;
    }
  }

  const {
    brakeCue: cue,
    practice: practiceConfig,
    controls: padConfig,
    panels: ui,
    sectors,
    replayInputs: meters,
  } = tuning;
  const featuresList = [
    ['brakeCue', 'Brake cue', 'Show and sound a braking warning'],
    ['cornerPractice', 'Turn practice', 'Enable repeatable practice turns'],
    ['replayInputs', 'Replay inputs', 'Show steering and pedal traces in replays'],
    ['customControls', 'Custom controls', 'Use saved keys and touch positions'],
    ['sectorTimes', 'Sector times', 'Show splits against your best run'],
  ];
  const actionNames = {
    left: 'Left',
    right: 'Right',
    gas: 'Gas',
    brake: 'Brake',
    drift: 'Slide',
    replay: 'Replay',
    pause: 'Pause',
    mute: 'Sound',
    fullscreen: 'Full screen',
  };
  const driveActions = ['left', 'right', 'gas', 'brake', 'drift'];
  const bindActions = Object.keys(padConfig.keys);
  const keyName = (code) =>
    code
      .replace(/^(Arrow|Key|Digit)/, '')
      .toUpperCase()
      .slice(0, padConfig.keyCaptionChars);
  function keyMap(keys) {
    return Object.fromEntries(bindActions.flatMap((id) => keys[id].map((k) => [k, id])));
  }
  const controls = keyMap(padConfig.keys);
  const dictCopy = (value) => JSON.parse(JSON.stringify(value));
  function readObject(name) {
    try {
      return JSON.parse(readSetting(name));
    } catch {
      return null;
    }
  }
  function bindable(code) {
    return (
      typeof code === 'string' &&
      /^(Key[A-Z]|Digit[0-9]|Arrow(Up|Down|Left|Right)|Space|Numpad[0-9]|Shift(Left|Right)|Backspace|Home|End|PageUp|PageDown|Insert|Delete|Comma|Period|Slash|Minus|Equal|BracketLeft|BracketRight|Quote|Semicolon|Backslash)$/.test(
        code
      )
    );
  }
  function readKeys() {
    const data = readObject('control-keys');
    if (
      data &&
      bindActions.every(
        (id) =>
          Array.isArray(data[id]) && data[id].length === padConfig.keys[id].length && data[id].every(bindable)
      ) &&
      Object.keys(keyMap(data)).length === Object.keys(controls).length
    )
      return data;
    return dictCopy(padConfig.keys);
  }

  // Predict the remaining distance for service braking. Use the same axle
  // limits, loose shoulder and drag constants as the motion model.
  function brakingDistance(p, targetKmh) {
    const target = targetKmh / 3.6;
    if (p.v <= target) return 0;
    const loose = clamp((abs(p.o) - car.shoulderStartM) / car.shoulderWidthM, 0, 1);
    const grip = car.gripMps2 * (1 - car.shoulderLossRatio * loose);
    // Brake bias shifts load forwards as the pedal builds pressure.
    const brakeLoad = clamp(
      -car.weightTransferGain * (car.frontBrakeMps2 + car.rearBrakeMps2),
      car.minLoadRatio,
      car.maxLoadRatio
    );
    const predictedLoad = lerp(brakeLoad, p.load, exp(-car.loadPerSec * cue.pedalBuildSec));
    const front = grip * (rearArm / wheelbase - predictedLoad),
      rear = grip - front;
    const occupied = clamp(abs(p.slip) / cue.fullSlideRad + p.lock, 0, 1);
    const braking =
      (min(car.frontBrakeMps2, front * car.frontBrakeLimitRatio) + min(car.rearBrakeMps2, rear)) *
      (1 - occupied * cue.lateralReserveRatio);
    // Include the speed gained before the driver lifts and presses the
    // brake. On a powered approach this matters even on the opening bend.
    const accel =
      p.throttle *
      max(
        0,
        min(car.driveMps2, grip) * (1 - p.brake) * (1 - p.lock) -
          car.rollResistanceMps2 -
          car.dragPerM * p.v * p.v
      );
    const atPedal = min(car.topSpeedMps, p.v + accel * cue.reactionSec);
    const coast = ((p.v + atPedal) * cue.reactionSec) / 2 + atPedal * cue.pedalBuildSec;
    const midSpeed = (atPedal + target) / 2;
    const decel = max(
      cue.minDecelMps2,
      braking + car.rollResistanceMps2 + car.dragPerM * midSpeed * midSpeed
    );
    return coast + (atPedal * atPedal - target * target) / (2 * decel);
  }
  function activeCue(p, current, limit) {
    if (p.spin) return null;
    const k = bends.find((k) => k.a > p.s);
    if (!k || (limit && k.id !== limit.id)) return null;
    const held = current === k;
    if (p.v * 3.6 <= k.speed + (held ? cue.clearKmh : cue.headroomKmh)) return null;
    return held || k.a - p.s <= brakingDistance(p, k.speed) ? k : null;
  }

  const splitCount = ceil(length / sectors.intervalM);
  const splitDistance = (i) => min(length, (i + 1) * sectors.intervalM);
  function referenceSplits(options, best) {
    const data = readObject(bestKey(options) + '-splits');
    if (
      !best ||
      data?.time !== best ||
      data.interval !== sectors.intervalM ||
      !Array.isArray(data.times) ||
      data.times.length !== splitCount ||
      data.times.at(-1) !== best ||
      !data.times.every((t, i) => Number.isFinite(t) && t > 0 && t <= best && (!i || t > data.times[i - 1]))
    )
      return null;
    return data.times;
  }
  const signedTime = (seconds) => {
    const n = round(seconds * sectors.timingHz) / sectors.timingHz;
    return (n > 0 ? '+' : n < 0 ? '-' : '') + abs(n).toFixed(ui.splitDecimals);
  };
  function splitInfo(run, i) {
    const elapsed = run.splits[i],
      best = run.reference?.[i];
    if (best == null) return { label: clock(elapsed), colour: white, spoken: 'Time ' + clock(elapsed) };
    const d = round((elapsed - best) * sectors.timingHz) / sectors.timingHz;
    const direction = d < 0 ? 'AHEAD' : d > 0 ? 'BEHIND' : 'EVEN';
    return {
      label: signedTime(d) + ' S',
      colour: d < 0 ? '#80e4c0' : d > 0 ? '#ff9463' : gold,
      spoken: abs(d).toFixed(ui.splitDecimals) + ' seconds ' + direction.toLowerCase(),
      direction,
    };
  }
  function approachSeed(run, k) {
    const speed = (k.speed / 3.6) * practiceConfig.fallbackSpeedRatio;
    const start = max(
      (bends[k.id - 1]?.b ?? 0) + practiceConfig.gapMarginM,
      k.a - speed * practiceConfig.approachSec
    );
    const safe = (f) =>
      abs(f.s - start) <= practiceConfig.maxSeedErrorM &&
      !f.spin &&
      !f.impact &&
      f.v >= practiceConfig.minimumRollingMps &&
      abs(f.o) <= practiceConfig.maxOffsetM &&
      abs(f.slip) <= practiceConfig.maxSlipRad &&
      abs(f.yaw) <= practiceConfig.maxHeadingRad;
    let nearest = null;
    for (const frame of run.frames) {
      if (frame.s > start + practiceConfig.maxSeedErrorM) break;
      if (safe(frame) && (!nearest || abs(frame.s - start) < abs(nearest.s - start))) nearest = frame;
    }
    const p = nearest ? { ...nearest, time: 0, bumps: 0, spins: 0 } : { ...initial(), s: start, v: speed };
    if (!nearest) {
      p.gear = 1 + car.shiftMps.filter((v) => p.v >= v).length;
      p.rpm = clamp((p.v + car.rpmOffsetMps) / car.redlineMps[p.gear - 1], car.idleRpmRatio, 1);
    }
    return { p, recorded: !!nearest };
  }

  // Saved positions are normalized centres in each orientation. Reflow the
  // saved buttons in turn so rotation or resizing never hides an input.
  const padLabel = { left: 'L', right: 'R', gas: 'Gas', brake: 'Brake', drift: 'Slide' };
  function stockPads(w, h, n) {
    const cfg = padConfig,
      a = clamp(w * cfg.widthRatio, cfg.minWidthPx, cfg.maxWidthPx);
    const height = n ? cfg.tallHeightPx : cfg.wideHeightPx;
    const y = h - height - (n ? cfg.tallBottomPx : cfg.wideBottomPx);
    const side = cfg.sidePx,
      dx = a + cfg.gapPx,
      slide = a * cfg.slideWidthRatio;
    return [
      ['left', side, y, a, height],
      ['right', side + dx, y, a, height],
      ['brake', w - side - dx - a, y, a, height],
      ['gas', w - side - a, y, a, height],
      ['drift', w - cfg.slideInsetPx - slide, y - cfg.slideLiftPx, slide, cfg.slideHeightPx],
    ].map(([id, x, y, width, height]) => ({ id, x, y, width, height, scale: 1 }));
  }
  function nearestPad(base, point, others, w, h) {
    const cfg = padConfig,
      gap = cfg.clearancePx,
      edge = cfg.edgePx;
    const scale = clamp(point.scale, cfg.minScale, cfg.maxScale);
    const width = max(cfg.minPadPx, round(base.width * scale));
    const height = max(cfg.minPadPx, round(base.height * scale));
    const tx = round(clamp(point.x, 0, 1) * w - width / 2),
      ty = round(clamp(point.y, 0, 1) * h - height / 2);
    const xs = [tx],
      ys = [ty];
    for (const b of others) {
      xs.push(floor(b.x - gap - width), ceil(b.x + b.width + gap));
      ys.push(floor(b.y - gap - height), ceil(b.y + b.height + gap));
    }
    let best = null,
      cost = Infinity;
    for (const dx of xs)
      for (const dy of ys) {
        const x = clamp(dx, edge, w - width - edge),
          y = clamp(dy, max(cfg.editorTopPx, round(h * cfg.roofRatio)), h - height - edge);
        const distance = (tx - x) ** 2 + (ty - y) ** 2;
        if (
          distance >= cost ||
          others.some(
            (b) =>
              x + width + gap > b.x &&
              b.x + b.width + gap > x &&
              y + height + gap > b.y &&
              b.y + b.height + gap > y
          )
        )
          continue;
        cost = distance;
        best = { id: base.id, x, y, width, height, scale };
      }
    return best;
  }
  function padRects(w, h, n, layout) {
    const stock = stockPads(w, h, n);
    if (!layout || !Object.keys(layout).length) return stock;
    // Resolve all normalized positions before testing collisions. A moved
    // pad can occupy another pad's original location after that pad moves.
    const pads = [];
    for (const a of stock) {
      let entry = layout[a.id];
      if (!entry || ![entry.x, entry.y, entry.scale].every(Number.isFinite)) entry = padCentre(a, w, h);
      const b = nearestPad(a, entry, pads, w, h);
      if (!b) return stock;
      pads.push(b);
    }
    return pads;
  }
  const padCentre = (a, w, h) => ({
    x: (a.x + a.width / 2) / w,
    y: (a.y + a.height / 2) / h,
    scale: a.scale,
  });
  function inputLevels(p) {
    return {
      wheel: clamp(p.wheel / steering.limitRad, -1, 1),
      gas: p.throttle,
      brake: p.brake,
      drift: p.lock,
    };
  }
  const optionsList = [
    ['liftRecovery', 'Lift recovery', 'Lift during a slide to help the car settle'],
    ['newestSteer', 'Last press', 'Follow the last direction pressed'],
    ['touchGlide', 'Slide across', 'Slide a finger across steering or pedals'],
    ['shortTaps', 'Short taps', 'Catch brief handbrake taps between frames'],
    ['lightScrapes', 'Rail scrapes', 'Lose less speed on shallow rail contact'],
    ['quickTurn', 'Quick steering', 'Respond sooner when turning into a bend'],
  ];
  function bestKey(options) {
    if (!Object.values(options).some(Boolean)) return recordKey;
    // Preserve the five-switch personal bests when the previous rack is selected.
    const profile = optionsList.filter(([id]) => id !== 'quickTurn' || options.quickTurn);
    return 'feel-1-' + profile.map(([id]) => Number(options[id])).join('');
  }
  const template =
    '<style>' +
    ':host{display:block;isolation:isolate;position:relative;background:#080f20;color-scheme:dark;contain:layout paint;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}' +
    ':host(:fullscreen){width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important}' +
    '.stage{position:absolute;inset:0;overflow:hidden;outline:none;touch-action:manipulation}' +
    '.stage:focus-visible{outline:3px solid #ffca39;outline-offset:-4px}' +
    '.stage.active{touch-action:none}canvas{width:100%;height:100%;display:block;image-rendering:pixelated}' +
    'button{position:absolute;border:0;background:transparent;color:transparent;cursor:pointer;padding:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
    'button.hold{touch-action:none}button:focus-visible{outline:3px solid #fffadd;outline-offset:3px}' +
    '.sr{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}' +
    '</style><div class="stage" tabindex="-1" role="group" aria-label="Rally time trial" aria-describedby="guide">' +
    '<canvas aria-label="Switchback Rally. First-person gravel stage with third-person replays."></canvas>' +
    '<div class="sr" id="guide">Drive with arrows or W A S D. Space to slide, R to replay a turn, Escape to pause. Race against your personal best.</div>' +
    '<div class="sr" role="status" aria-live="polite"></div></div>';
  const readSetting = (k) => {
    try {
      return localStorage.getItem('switchback.v1.' + k);
    } catch {
      return null;
    }
  };
  function saveSetting(k, v) {
    try {
      localStorage.setItem('switchback.v1.' + k, v);
    } catch {}
  }
  class RallyGame extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' }).innerHTML = template;
      this.root = this.shadowRoot.querySelector('.stage');
      this.canvas = this.root.querySelector('canvas');
      this.status = this.root.querySelector('[role=status]');
      this.c = this.canvas.getContext('2d', { alpha: false });
      this.buttons = new Map();
      this.keys = new Set();
      this.touches = new Map();
      this.mark = logo();
      this.art = new Image();
      this.mode = 'home';
      this.t = 0;
      this.audio = new Motor(readSetting('muted') === '1');
      this.preferences = { ...tuning.defaults };
      this.features = { ...tuning.features };
      for (const [id] of featuresList) {
        const saved = readSetting('feature-' + id);
        if (saved !== null) this.features[id] = saved === '1';
      }
      this.bindings = readKeys();
      this.mapping = keyMap(this.bindings);
      this.updateKeyGuide();
      for (const [id] of optionsList) {
        const stored = readSetting('feel-' + id);
        if (stored !== null) this.preferences[id] = stored === '1';
      }
      this.best = Number(readSetting(bestKey(this.preferences))) || 0;
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.touch = matchMedia('(any-pointer: coarse)').matches;
      this.run = new Run(this.preferences);
      this.onScreen = true;
    }
    connectedCallback() {
      this.art.src = this.getAttribute('cover') || '';
      this.ac = new AbortController();
      const on = (obj, key, fn) => obj.addEventListener(key, fn, { signal: this.ac.signal });
      on(this.root, 'keydown', (e) => this.key(e));
      on(window, 'keyup', (e) => {
        if (this.keys.has(e.code)) this.setSource(e.code, null, e.timeStamp);
      });
      on(window, 'blur', () => this.interrupt());
      on(document, 'visibilitychange', () => {
        if (document.hidden) this.interrupt();
      });
      on(this.root, 'focusout', (e) => {
        if (!this.root.contains(e.relatedTarget) && e.relatedTarget !== this) this.interrupt();
      });
      on(this.root, 'pointerdown', (e) => {
        if (e.pointerType === 'touch') this.touch = true;
        if (e.target === this.canvas) this.root.focus({ preventScroll: true });
      });
      on(this.art, 'load', () => (this.dirty = true));
      this.resize = new ResizeObserver(() => this.fit());
      this.resize.observe(this);
      this.observe = new IntersectionObserver((entries) => {
        this.onScreen = entries[0].isIntersecting;
        if (!this.onScreen) this.interrupt();
        else this.last = 0;
      });
      this.observe.observe(this);
      on(document, 'fullscreenchange', () => this.fit());
      this.fit();
      this.last = 0;
      this.raf = requestAnimationFrame((ms) => this.loop(ms));
    }
    disconnectedCallback() {
      cancelAnimationFrame(this.raf);
      this.ac.abort();
      this.resize.disconnect();
      this.observe.disconnect();
      this.interrupt();
      this.audio.close();
    }
    fit() {
      this.drag = null;
      const dw = max(1, this.clientWidth),
        dh = max(1, this.clientHeight),
        ratio = clamp(dw / dh, 0.36, 3.5);
      this.h = round(clamp(800 / ratio, 376, 450));
      this.w = round(this.h * ratio);
      if (ratio < 1.25) {
        this.w = round(max(390, 540 * ratio));
        this.h = round(this.w / ratio);
      }
      this.narrow = ratio < 1.16;
      this.canvas.width = this.w;
      this.canvas.height = this.h;
      this.c.imageSmoothingEnabled = false;
      this.buffer = surface(round(this.w * 0.65), round(this.h * 0.65));
      this.dirty = true;
    }
    clear() {
      this.keys.clear();
      this.touches.clear();
      this.padGroups?.clear();
      this.order?.clear();
      this.pressMs = null;
      this.missedTap = null;
      this.run?.resetInputs();
    }
    modeTo(mode, tell = '') {
      this.mode = mode;
      this.binding = null;
      this.drag = null;
      this.dirty = true;
      if (mode === 'how') tell = this.keyGuide();
      if (tell) this.status.textContent = tell;
      this.root.classList.toggle('active', ['race', 'ready', 'replay'].includes(mode));
      this.root.focus({ preventScroll: true });
      this.clear();
      this.audio.update(null);
    }
    interrupt() {
      this.clear();
      this.audio.update(null);
      if (['race', 'ready'].includes(this.mode)) this.pause(false);
      if (this.mode === 'replay') this.frozen = true;
      this.dirty = true;
    }
    start() {
      this.scene ??= scenery();
      this.run = new Run(this.preferences);
      this.drill = null;
      this.suspended = null;
      this.warning = null;
      this.run.reference = referenceSplits(this.run.options, this.best);
      this.rec = null;
      this.practice = false;
      this.newBest = false;
      this.hold = false;
      this.count = timing.countdownSec;
      this.flash = 0;
      this.launched = false;
      this.modeTo(
        'ready',
        'Pine Pass. Hold ' + (this.touch ? 'gas' : this.keyText('gas', ' or ')) + ' to accelerate.'
      );
      this.audio.unlock();
      this.audio.beep(425);
    }
    pause(focus = true) {
      this.was = this.mode;
      if (focus) this.modeTo('pause', 'Paused');
      else {
        this.mode = 'pause';
        this.status.textContent = 'Paused';
        this.root.classList.remove('active');
      }
    }
    resume() {
      this.modeTo(this.was, 'Resumed');
      this.audio.unlock();
      if (this.was === 'race') this.hold = true;
    }
    home() {
      this.modeTo('home', 'Switchback Rally');
      this.rec = null;
      this.run = new Run(this.preferences);
    }
    watch(list, returnTo) {
      if (!list.length) return;
      this.list = list;
      this.returnMode = returnTo;
      this.frozen = false;
      this.modeTo('replay', 'Replay. Space pauses playback. Escape skips.');
      this.clip(0);
      this.audio.unlock();
    }
    clip(i) {
      if (i >= this.list.length) {
        this.endReplay();
        return;
      }
      this.idx = i;
      const cut = this.list[i];
      this.rec = { ...cut, style: this.list.length === 1 ? cut.k.id % 3 : i % 3, frame: cut.a, progress: 0 };
    }
    endReplay() {
      this.rec = null;
      if (this.returnMode === 'race') {
        this.was = 'race';
        this.resume();
      } else
        this.modeTo(
          this.returnMode,
          this.returnMode === 'result' ? 'Stage complete. ' + clock(this.run.p.time) : 'Paused'
        );
    }
    instant() {
      if (this.run.highlights.length) this.watch(this.run.highlights.slice(-1), this.mode);
    }
    finish() {
      if (this.drill) return this.finishDrill();
      const t = this.run.p.time;
      this.newBest = !this.practice && (!this.best || t < this.best);
      if (this.newBest) {
        this.best = t;
        const key = bestKey(this.run.options);
        saveSetting(key, t);
        saveSetting(
          key + '-splits',
          JSON.stringify({ time: t, interval: sectors.intervalM, times: this.run.splits })
        );
      }
      this.audio.beep(950, 0.38);
      this.watch(this.run.best(), 'result');
    }
    back() {
      if (['feel', 'keys', 'pads'].includes(this.mode)) this.modeTo('pause', 'Paused');
      else if (this.mode === 'pick') this.modeTo(this.pickerFrom);
      else if (this.mode === 'splits') this.modeTo('result');
      else if (this.mode === 'turnResult') this.leaveDrill();
      else if (this.mode === 'how') this.modeTo(this.prev);
      else if (this.mode === 'pause') this.resume();
      else if (this.mode === 'race' || this.mode === 'ready') this.pause();
      else if (this.mode === 'replay') this.endReplay();
      else if (this.mode === 'result') this.home();
    }
    sound() {
      this.audio.toggle();
      saveSetting('muted', this.audio.muted ? '1' : '0');
      this.dirty = true;
    }
    async fullscreen() {
      try {
        if (document.fullscreenElement === this) await document.exitFullscreen();
        else await this.requestFullscreen();
      } catch {
        this.status.textContent = 'Fullscreen unavailable in this browser.';
      }
    }
    key(e) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.code === 'Tab') return;
      const k = e.code,
        b = e.target.tagName === 'BUTTON',
        play = ['ready', 'race'].includes(this.mode);
      if (this.mode === 'keys' && this.binding) {
        e.preventDefault();
        if (!e.repeat) this.captureKey(k);
        return;
      }
      if (this.mode === 'pads' && k.startsWith('Arrow')) {
        e.preventDefault();
        const step = padConfig.nudgePx;
        this.changePad(
          step * (Number(k === 'ArrowRight') - Number(k === 'ArrowLeft')),
          step * (Number(k === 'ArrowDown') - Number(k === 'ArrowUp'))
        );
        return;
      }
      const action = this.keyActions()[k];
      if (k === 'Escape' || (action === 'pause' && this.mode !== 'replay')) {
        if (!e.repeat) this.back();
        e.preventDefault();
        return;
      }
      if (action === 'mute' || (action === 'fullscreen' && document.fullscreenEnabled)) {
        if (!e.repeat) action === 'mute' ? this.sound() : this.fullscreen();
        e.preventDefault();
        return;
      }
      if (b && (k === 'Enter' || k === 'Space') && !e.target.classList.contains('hold')) return;
      if (play && driveActions.includes(action)) {
        if (!e.repeat) this.setSource(k, action, e.timeStamp);
        e.preventDefault();
        if (!e.repeat) this.audio.unlock();
        return;
      }
      if (e.repeat) return;
      if (action === 'replay' && ['race', 'pause', 'turnResult'].includes(this.mode)) {
        this.instant();
        e.preventDefault();
      } else if (this.mode === 'replay' && (k === 'Space' || action === 'pause')) {
        this.frozen = !this.frozen;
        e.preventDefault();
      } else if (k === 'Enter' || k === 'Space') {
        e.preventDefault();
        if (this.mode === 'home' || this.mode === 'result') this.start();
        else if (this.mode !== 'race' && this.mode !== 'ready') this.back();
      }
    }
    // Keep input sources separate. Two aliases on the keyboard, or two
    // fingers on one button, can be released independently.
    setSource(source, action, atMs, cancelled = false) {
      const keyboard = typeof source === 'string';
      const old = keyboard
        ? this.keys.has(source)
          ? this.keyActions()[source]
          : null
        : this.touches.get(source);
      if (old === action) return;
      if (keyboard) {
        if (action) this.keys.add(source);
        else this.keys.delete(source);
      } else if (action) this.touches.set(source, action);
      else this.touches.delete(source);
      this.order ??= new Map();
      this.order.delete(source);
      if (action) this.order.set(source, action);
      if (
        !this.run.options.shortTaps ||
        this.mode !== 'race' ||
        !this.launched ||
        this.hold ||
        this.run.p.spin
      )
        return;
      if (action === 'drift') {
        // A repeated keydown or a second finger cannot restart a held pull.
        if (![...this.order].some(([key, id]) => key !== source && id === 'drift')) {
          this.pressMs = atMs;
          this.missedTap = null;
        }
      } else if (old === 'drift' && ![...this.order.values()].includes('drift')) {
        const start = this.pressMs;
        this.pressMs = null;
        if (start == null || cancelled || atMs <= start || atMs - start > tuning.tap.captureWindowMs) return;
        this.missedTap = { start, seconds: min(atMs - start, tuning.tap.maxPulseMs) / 1000 };
      }
    }
    moveFinger(e) {
      if (!this.run.options.touchGlide || !this.padGroups?.has(e.pointerId)) return;
      const group = this.padGroups.get(e.pointerId),
        previous = this.touches.get(e.pointerId);
      let next = null;
      for (const id of group) {
        const button = this.buttons.get(id);
        if (!button) continue;
        const b = button.getBoundingClientRect();
        // Actual contact beats the small grace margin over a gap.
        const gap = max(0, b.left - e.clientX, e.clientX - b.right, b.top - e.clientY, e.clientY - b.bottom);
        if (gap === 0) {
          next = id;
          break;
        }
        if (id === previous && gap <= tuning.touch.edgeGraceCssPx) next = id;
      }
      this.setSource(e.pointerId, next, e.timeStamp);
    }
    input() {
      const active = new Set([...this.keys].map((code) => this.keyActions()[code]));
      for (const key of this.touches.values()) active.add(key);
      let steer = Number(active.has('right')) - Number(active.has('left'));
      const overlap = this.run.options.newestSteer && active.has('right') && active.has('left');
      if (overlap)
        for (const id of this.order?.values() ?? []) {
          if (id === 'left' || id === 'right') steer = id === 'left' ? -1 : 1;
        }
      return {
        gas: active.has('gas'),
        brake: active.has('brake'),
        drift: active.has('drift'),
        steer,
        overlap,
      };
    }
    drive(command, dt, nowMs) {
      const run = this.run;
      // The missed press only contributes if the first tick that can see it
      // is still within the window. It never becomes a held command.
      const tap = this.missedTap;
      const valid =
        tap &&
        run.options.shortTaps &&
        !run.p.spin &&
        !command.drift &&
        nowMs - tap.start <= tuning.tap.captureWindowMs;
      run.tapSec = valid ? tap.seconds : 0;
      const before = run.ticks;
      run.step(command, dt);
      if (run.ticks !== before || run.p.spin) {
        this.pressMs = null;
        this.missedTap = null;
      }
    }

    step(dt, nowMs = this.t * 1000) {
      this.t += dt;
      if (this.mode === 'ready') {
        const prev = this.count;
        this.count -= dt;
        if (this.count <= 0) {
          this.mode = 'race';
          this.flash = timing.goLabelSec;
          this.audio.beep(855, 0.24);
          this.status.textContent = 'Go!';
        } else if (ceil(prev) > ceil(this.count)) this.audio.beep(425);
        // Hold launch revs until the starter releases the car.
        const staged = this.input();
        moveLever(this.run.lever, staged, dt);
        this.run.p.throttle = Number(staged.gas && !staged.brake && !staged.drift);
        this.audio.update(this.run.p, this.run.p.throttle);
      } else if (this.mode === 'race') {
        const command = this.input(),
          p = this.run.p;
        if (command.gas || (this.hold && command.brake && (p.v > 0 || p.spin))) {
          this.launched = true;
          this.hold = false;
        }
        if (!this.launched || this.hold) {
          moveLever(this.run.lever, command, dt);
          this.audio.update(p, false);
          return;
        }
        this.flash = max(0, this.flash - dt);
        const spinning = p.spin > 0;
        this.drive(command, dt, nowMs);
        if (spinning !== p.spin > 0)
          this.status.textContent = p.spin ? 'Spinout. Recovering.' : 'Back on track.';
        this.audio.update(p, p.throttle);
        this.updateWarnings();
        if (this.drill) {
          if (p.spin || p.s >= this.run.stopAt) this.finishDrill();
        } else if (p.s >= length) this.finish();
      } else if (this.mode === 'replay') {
        if (this.frozen) {
          this.audio.update(null);
          return;
        }
        const r = this.rec;
        const rate = this.reduced
          ? 1
          : lerp(
              highlights.normalRate,
              highlights.slowRate,
              sin(PI * r.progress * highlights.rampRatio) ** highlights.curvePower
            );
        r.frame = min(r.b, r.frame + dt * rate * fps);
        r.progress = (r.frame - r.a) / max(1, r.b - r.a);
        const shot = this.run.sample(r.frame);
        this.audio.update(shot, shot.throttle, r, rate);
        if (r.frame >= r.b) this.clip(this.idx + 1);
      }
    }
    loop(ms) {
      if (this.onScreen && !document.hidden) {
        const dt = clamp((ms - (this.last || ms)) / 1000, 0, timing.maxFrameSec);
        this.last = ms;
        this.step(dt, ms);
        if (
          this.dirty ||
          ['ready', 'race', 'replay'].includes(this.mode) ||
          (!this.reduced && this.mode === 'home' && ms - (this.drawn || 0) > 45)
        ) {
          this.drawn = ms;
          this.paint();
          this.dirty = false;
        }
      }
      this.raf = requestAnimationFrame((t) => this.loop(t));
    }
    button(id, label, x, y, w, h, action, style = 'dark', ico = null, hold = false) {
      const c = this.c;
      let b = this.buttons.get(id);
      if (!b) {
        b = document.createElement('button');
        this.buttons.set(id, b);
        b.type = 'button';
        if (hold) {
          b.className = 'hold';
          b.onpointerdown = (e) => {
            e.preventDefault();
            this.root.focus({ preventScroll: true });
            this.audio.unlock();
            b.setPointerCapture(e.pointerId);
            this.padGroups ??= new Map();
            this.padGroups.set(
              e.pointerId,
              id === 'left' || id === 'right' ? ['left', 'right'] : ['gas', 'brake', 'drift']
            );
            this.setSource(e.pointerId, id, e.timeStamp);
          };
          b.onpointermove = (e) => this.moveFinger(e);
          const finish = (e, cancelled) => {
            if (!this.padGroups?.delete(e.pointerId)) return;
            this.setSource(e.pointerId, null, e.timeStamp, cancelled);
          };
          b.onpointerup = (e) => finish(e, false);
          b.onpointercancel = b.onlostpointercapture = (e) => finish(e, true);
        } else {
          b.onclick = () => {
            this.dirty = true;
            b.action();
          };
          b.onpointerenter = () => {
            b.over = true;
            this.dirty = true;
          };
          b.onpointerleave = () => {
            b.over = false;
            this.dirty = true;
          };
        }
        b.onfocus = b.onblur = () => {
          this.dirty = true;
        };
        this.root.appendChild(b);
      }
      this.active.add(id);
      b.action = action;
      const accessible =
        optionsList.find(([key]) => key === id)?.[2] ||
        featuresList.find(([key]) => key === id)?.[2] ||
        { left: 'Steer left', right: 'Steer right', drift: 'Handbrake', gas: 'Accelerate' }[id] ||
        label;
      if (b.title !== accessible) {
        b.title = accessible;
        b.setAttribute('aria-label', accessible);
      }
      const pos = [x / this.w, y / this.h, w / this.w, h / this.h].map((v) => v * 100 + '%');
      if (b.loc !== pos.join()) {
        b.loc = pos.join();
        [b.style.left, b.style.top, b.style.width, b.style.height] = pos;
      }
      const primary = style === 'gold',
        compact = style === 'icon',
        hot =
          b.over || b === this.shadowRoot.activeElement || (hold && [...this.touches.values()].includes(id));
      const bg = primary ? (hot ? '#ffe368' : gold) : hot ? '#344c66' : '#102035';
      const fg = primary ? ink : white;
      const cut = h > 32 ? 4 : 3;
      if (hold) c.globalAlpha = hot ? 0.99 : 0.84;
      plate(c, ink, x - 2, y - 2, w + 4, h + 6, cut + 1);
      plate(c, primary ? '#d6651d' : '#40526a', x, y, w, h, cut);
      plate(c, bg, x + 1, y + 1, w - 2, h - (primary ? 5 : 3), cut);
      box(c, primary ? '#fff59c' : '#52667a', x + cut, y, w - cut * 2, primary ? 2 : 1);
      if (ico)
        icon(c, ico, compact ? x + w / 2 : x + 24, y + h * 0.48, compact ? min(1.65, w / 17) : 1.6, fg);
      if (!compact) {
        const sz = hold
          ? min(2, w / (label.length * 6.5 + 3))
          : min(h >= 40 ? 2.8 : 2.12, (w - (ico ? 48 : 12)) / (label.length * 6.7));
        text(
          c,
          label,
          x + w / 2 + (ico ? 14 : 0),
          y + h * 0.47 - sz * 3.5,
          sz,
          fg,
          'center',
          sz >= 1.95 ? 1 : 0,
          1.45
        );
      }
      c.globalAlpha = 1;
    }
    tools(pause = false) {
      const s = this.touch ? 40 : 31,
        margin = this.touch ? 13 : 18;
      let x = this.w - s - margin,
        y = margin;
      if (pause) {
        this.button('pause', 'Pause', x, y, s, s, () => this.pause(), 'icon', 'pause');
        x -= s + 10;
      }
      if (document.fullscreenEnabled && this.requestFullscreen) {
        const full = document.fullscreenElement === this;
        this.button(
          'fs',
          full ? 'Exit fullscreen' : 'Fullscreen',
          x,
          y,
          s,
          s,
          () => this.fullscreen(),
          'icon',
          full ? 'shrink' : 'expand'
        );
        x -= s + 10;
      }
      this.button(
        'audio',
        this.audio.muted ? 'Enable sound' : 'Mute sound',
        x,
        y,
        s,
        s,
        () => this.sound(),
        'icon',
        this.audio.muted ? 'mute' : 'sound'
      );
    }

    cover() {
      const c = this.c,
        w = this.w,
        h = this.h,
        n = this.narrow;
      const img = this.art,
        ratio = w / h;
      box(c, ink, 0, 0, w, h);
      if (img.complete && img.naturalWidth) {
        if (n) {
          const iw = max(w * 1.57, min(w * 1.91, h * 1.23)),
            ih = iw * 0.563,
            left = max(w - iw, w * 0.5 - iw * 0.73),
            top = h * 0.49 - ih * 0.56;
          c.drawImage(img, left, top, iw, ih);
          const shade = c.createLinearGradient(0, 0, 0, h);
          [
            [0, ink],
            [max(0, top / h + 0.005), ink],
            [0.34, '#080f2000'],
            [0.57, '#080f2000'],
            [min(1, (top + ih) / h - 0.01), ink],
            [1, ink],
          ].forEach(([u, col]) => shade.addColorStop(u, col));
          box(c, shade, 0, 0, w, h);
        } else {
          const iw = max(w, h * 1.45),
            ih = max(h, w * 0.49),
            x = w - iw,
            y = (h - ih) * 0.57;
          c.drawImage(img, x, y, iw, ih);
          const shade = c.createLinearGradient(0, 0, w * 0.62, 0);
          shade.addColorStop(0, '#050e224d');
          shade.addColorStop(0.8, ratio < 1.5 ? '#050e222e' : '#050e2207');
          shade.addColorStop(1, '#10162a00');
          box(c, shade, 0, 0, w, h);
        }
      }
      if (!this.reduced) {
        const r = seed(821);
        for (let i = 0; i < 54; i++) {
          const speed = 0.3 + r(),
            x = (r() * w + this.t * speed * 9) % w,
            y = h - ((r() * h * 0.53 + this.t * speed * 5) % (h * 0.53));
          c.globalAlpha = 0.26 + 0.25 * sin(i + this.t * 1.7);
          box(c, i % 2 ? gold : '#fff7cc', x, y, i % 4 ? 1 : 3, i % 4 ? 1 : 2);
        }
        c.globalAlpha = 1;
      }
    }
    menu() {
      const { c, w, h, narrow: n } = this;
      const scale = n ? min((w * 0.91) / 376, (h * 0.17) / 118) : min((w * 0.466) / 376, (h * 0.293) / 118);
      const mid = round(n ? w * 0.5 : max(22 + scale * 188, w * 0.274)),
        y = round(n ? max(63, h * 0.107) : h * 0.196);
      c.drawImage(this.mark, round(mid - 188 * scale), y, round(376 * scale), round(118 * scale));
      const by = round(n ? min(h - 153, h * 0.732) : y + scale * 118 + 55);
      const stageY = round(n ? by - 37 : y + scale * 118 + 15);
      const a = n ? 2 : clamp(scale * 1.88, 1.72, 2);
      if (n && w / h > 0.74) plate(c, '#080f20cc', mid - 164, stageY - 8, 328, 31);
      c.save();
      c.translate(mid, stageY);
      c.scale(a / 2, a / 2);
      c.translate(-19, 0);
      for (let j of [2, 0]) {
        icon(c, 'pin', -124, j + 7, 1.5, j ? ink : gold);
        text(c, 'PINE PASS', -110, j, 2, j ? ink : white);
        text(c, '/', 0, j, 2, j ? ink : gold);
        text(c, '2.4 KM', 18, j, 2, j ? ink : white);
        text(c, '/', 87, j, 2, j ? ink : gold);
        text(c, 'GRAVEL', 105, j, 2, j ? ink : white);
      }
      c.restore();
      const bw = n ? 236 : clamp(234 * scale, 210, 260),
        bh = n ? 46 : 42;
      this.button('start', 'Start stage', mid - bw / 2, by, bw, bh, () => this.start(), 'gold', 'flag');
      this.button(
        'how',
        'How to play',
        mid - bw / 2,
        by + bh + 13,
        bw,
        bh,
        () => {
          this.prev = 'home';
          this.modeTo('how');
        },
        'dark',
        'pad'
      );
      if (this.best) {
        const yy = by + bh * 2 + 35;
        icon(c, 'trophy', mid - 83, yy, 1.52, gold);
        text(c, 'BEST ' + clock(this.best), mid + 11, yy - 6, 1.88, white, 'center');
      }
      this.tools();
    }
    dialog(title, width, height) {
      const { c, w, h } = this;
      box(c, '#050b19b5', 0, 0, w, h);
      const x = round((w - width) * 0.5),
        y = round((h - height) * 0.5);
      plate(c, ink, x - 4, y - 4, width + 8, height + 11, 8);
      plate(c, '#445369', x - 1, y - 1, width + 2, height + 2, 5);
      plate(c, '#101d30', x, y, width, height, 5);
      for (let i = 0; i < 3; i++) box(c, [red, '#ff8c2d', gold][i], x + width * 0.5 - 39 + i * 27, y, 25, 4);
      text(c, title, w / 2, y + 21, 3, gold, 'center', 1, 1.3);
      return y;
    }
    instructions() {
      const { c, w } = this,
        m = w / 2;
      const y = this.dialog('How to play', min(w - 20, 390), 352);
      const touch = this.touch;
      const rows = touch
        ? [
            ['GAS', 'ACCELERATE'],
            ['L / R', 'STEER'],
            ['BRAKE', 'SLOW DOWN'],
            ['SLIDE', 'HANDBRAKE'],
            ['CAMERA', 'LAST TURN'],
            ['PAUSE', 'STAGE MENU'],
          ]
        : [
            [this.keyText('gas'), 'ACCELERATE'],
            [this.keyText('left', ' ') + ' / ' + this.keyText('right', ' '), 'STEER'],
            [this.keyText('brake'), 'BRAKE'],
            [this.keyText('drift'), 'HANDBRAKE'],
            [this.keyText('replay'), 'REPLAY TURN'],
            ['ESC', 'PAUSE'],
          ];
      rows.forEach(([key, desc], i) => {
        const top = y + 62 + i * 26;
        text(c, key, m - 164, top, min(1.76, ui.keyGuideWidthPx / (6 * key.length)), white);
        text(c, desc, m + 164, top, 1.76, '#ffb54f', 'right');
      });
      box(c, '#445369', m - 162, y + 219, 324, 1);
      text(c, 'BRAKE BEFORE THE TURN. TAP THE', m, y + 235, 1.78, white, 'center');
      text(c, 'HANDBRAKE. RELEASE AND STEER', m, y + 253, 1.78, white, 'center');
      text(c, 'INTO THE SLIDE TO CATCH IT.', m, y + 274, 1.7, gold, 'center');
      this.button('back', 'Back', m - 91, y + 303, 182, 34, () => this.back(), 'gold');
    }
    // These preferences are per game instance and do not change a physics profile.
    enabled(id) {
      return this.features?.[id] ?? tuning.features[id];
    }
    toggleFeature(id) {
      this.features ??= { ...tuning.features };
      const value = (this.features[id] = !this.features[id]);
      saveSetting('feature-' + id, value ? '1' : '0');
      if (id === 'customControls') this.updateKeyGuide();
      if (id === 'brakeCue') this.warning = null;
      this.clear();
      this.dirty = true;
      this.status.textContent = featuresList.find(([k]) => k === id)[1] + (value ? ' on' : ' off');
    }
    updateWarnings() {
      const r = this.run,
        p = r.p;
      this.warning = this.enabled('brakeCue') ? activeCue(p, this.warning, this.drill?.k) : null;
      if (this.warning && r.lastCue !== this.warning.id) {
        r.lastCue = this.warning.id;
        if (cue.sound && !this.audio.muted) this.audio.beep(cue.toneHz, cue.toneSec);
        this.status.textContent =
          'Brake for turn ' + (r.lastCue + 1) + '. ' + this.warning.speed + ' kilometres per hour.';
      }
      if (r.splits.length > r.announced) {
        r.announced = r.splits.length;
        const i = r.announced - 1;
        if (this.enabled('sectorTimes') && !this.practice && !this.warning)
          this.status.textContent = splitDistance(i) + ' metres. ' + splitInfo(r, i).spoken;
      }
    }
    setupTools() {
      this.featurePage = false;
      this.modeTo('feel', 'Driving feel. Handling and features.');
    }
    chooseTurn(from) {
      if (!this.enabled('cornerPractice')) return;
      this.pickerFrom = from;
      const current = bends.find((k) => this.run.p.s >= k.a && this.run.p.s < k.b);
      this.pick =
        this.drill?.k.id ??
        current?.id ??
        this.run.highlights.at(-1)?.k.id ??
        clamp(practiceConfig.firstTurn - 1, 0, bends.length - 1);
      this.previewSeed();
      this.modeTo('pick', 'Choose a practice turn.');
    }
    previewSeed() {
      this.seedPreview = approachSeed(this.suspended?.run ?? this.run, bends[this.pick]);
      this.dirty = true;
    }
    pickStep(delta) {
      this.pick = (this.pick + delta + bends.length) % bends.length;
      this.previewSeed();
      this.status.textContent = 'Turn ' + (this.pick + 1);
    }
    startDrill() {
      if (!this.enabled('cornerPractice')) return;
      // Keep the timed run intact. All rehearsal frames and counters go
      // to a separate Run, even when replaying or picking another turn.
      if (!this.suspended)
        this.suspended = {
          run: this.run,
          was: this.was,
          practice: this.practice,
          launched: this.launched,
          hold: this.hold,
          count: this.count,
          flash: this.flash,
          newBest: this.newBest,
          warning: this.warning,
          origin: this.pickerFrom === 'result' ? 'result' : 'pause',
        };
      this.drill = { k: bends[this.pick], seed: { ...this.seedPreview.p } };
      this.retryDrill();
    }
    retryDrill() {
      const { k, seed } = this.drill;
      this.run = new Run(this.suspended.run.options);
      this.run.p = { ...seed };
      this.run.frames = [{ ...seed }];
      this.run.next = k.id;
      this.run.rehearsal = true;
      this.run.stopAt = k.b + highlights.endPadM;
      this.practice = true;
      this.launched = true;
      this.hold = true;
      this.rec = null;
      this.flash = 0;
      this.warning = null;
      this.was = 'race';
      this.modeTo('race', 'Practice turn ' + (k.id + 1) + '. Press gas or brake to roll.');
      this.audio.unlock();
    }
    leaveDrill() {
      if (!this.suspended) return;
      const { origin, ...state } = this.suspended;
      this.drill = null;
      this.suspended = null;
      this.rec = null;
      Object.assign(this, state);
      this.modeTo(origin, origin === 'result' ? 'Stage complete.' : 'Stage paused.');
    }
    finishDrill() {
      this.warning = null;
      this.modeTo(
        'turnResult',
        this.run.p.spin ? 'Practice spin. Retry the turn.' : 'Practice turn complete.'
      );
    }
    featuresMenu() {
      const { c, w, h } = this,
        m = w / 2;
      const height = min(h - ui.marginPx, ui.maxHeightPx);
      const y = this.dialog('Driving feel', min(w - ui.marginPx, ui.widthPx), height);
      const list = this.featurePage ? featuresList : optionsList;
      const half = ui.widthPx / 2 - ui.rowGapPx * 2;
      this.button(
        'handlingTab',
        'Handling',
        m - half,
        y + ui.topPx,
        half - ui.rowGapPx / 2,
        ui.tabHeightPx,
        () => {
          this.featurePage = false;
        },
        this.featurePage ? 'dark' : 'gold'
      );
      this.button(
        'featureTab',
        'Features',
        m + ui.rowGapPx / 2,
        y + ui.topPx,
        half - ui.rowGapPx / 2,
        ui.tabHeightPx,
        () => {
          this.featurePage = true;
        },
        this.featurePage ? 'gold' : 'dark'
      );
      const bottom = y + height - ui.footerPx,
        start = y + ui.topPx + ui.tabHeightPx + ui.rowGapPx;
      const pitch = floor((bottom - start - ui.tabHeightPx + ui.rowGapPx) / list.length);
      const rowHeight = min(pitch - ui.rowGapPx, ui.buttonPx);
      list.forEach(([id, label], i) => {
        const on = this.featurePage ? this.enabled(id) : this.run.options[id];
        const top = start + i * pitch;
        this.button(
          id,
          label,
          m - half,
          top,
          half * 2,
          rowHeight,
          () => (this.featurePage ? this.toggleFeature(id) : this.switchFeel(id)),
          'dark'
        );
        this.buttons.get(id).setAttribute('aria-pressed', String(on));
        const mid = top + round(rowHeight / 2);
        plate(
          c,
          ink,
          m + half - ui.badgeOffsetPx - ui.badgeWidthPx / 2,
          mid - ui.badgeHeightPx / 2,
          ui.badgeWidthPx,
          ui.badgeHeightPx,
          ui.badgeCutPx
        );
        text(
          c,
          on ? 'ON' : 'OFF',
          m + half - ui.badgeOffsetPx,
          mid - (ui.infoTextPx * 7) / 2,
          ui.infoTextPx,
          on ? '#7de0bd' : '#abb4c8',
          'center',
          1
        );
      });
      const msg = this.featurePage
        ? 'CHANGES KEEP YOUR STAGE TIME'
        : this.practice
          ? 'PRACTICE / TIME NOT SAVED'
          : this.launched
            ? 'SWITCHING STARTS PRACTICE'
            : 'BEST TIME SAVED PER SETUP';
      text(c, msg, m, bottom - (ui.tabHeightPx * 2) / 3, ui.infoTextPx, gold, 'center');
      this.button(
        'back',
        'Back',
        m - ui.widthPx / 4,
        bottom,
        ui.widthPx / 2,
        ui.buttonPx,
        () => this.back(),
        'gold'
      );
    }
    actionMenu(title, items) {
      const width = ui.widthPx - ui.marginPx,
        pitch = min(
          ui.buttonPx + ui.rowGapPx * 2,
          floor((this.h - ui.marginPx - ui.topPx - ui.rowGapPx) / items.length)
        );
      const top = this.dialog(title, ui.widthPx, ui.topPx + pitch * items.length + ui.rowGapPx);
      items.forEach((row, i) => {
        const cols = Array.isArray(row[0]) ? row : [row],
          cw = (width - ui.rowGapPx * (cols.length - 1)) / cols.length;
        cols.forEach(([id, label, action, style], j) =>
          this.button(
            id,
            label,
            (this.w - width) / 2 + j * (cw + ui.rowGapPx),
            top + ui.topPx + i * pitch,
            cw,
            min(ui.buttonPx, pitch - ui.rowGapPx),
            action,
            style
          )
        );
      });
    }
    paused() {
      const list = [['resume', 'Resume', () => this.resume(), 'gold']];
      if (this.drill) {
        list.push(
          ['retry', 'Retry turn', () => this.retryDrill()],
          ['pick', 'Choose turn', () => this.chooseTurn('pause')],
          ['leave', 'Exit practice', () => this.leaveDrill()]
        );
        this.actionMenu('Practice', list);
        return;
      }
      if (this.run.highlights.length) list.push(['last', 'Replay turn', () => this.instant()]);
      const tools = [];
      if (this.enabled('cornerPractice'))
        tools.push(['pick', 'Practice turn', () => this.chooseTurn('pause')]);
      if (this.enabled('customControls')) tools.push(['controls', 'Controls', () => this.openControls()]);
      if (tools.length) list.push(tools);
      list.push(
        ['feel', 'Driving feel', () => this.setupTools()],
        ['restart', 'Restart stage', () => this.start()],
        [
          'how',
          'How to play',
          () => {
            this.prev = 'pause';
            this.modeTo('how');
          },
        ],
        ['quit', 'Main menu', () => this.home()]
      );
      this.actionMenu('Paused', list);
    }
    picker() {
      const { w, c } = this,
        m = w / 2,
        y = this.dialog('Practice turn', ui.widthPx, ui.shortHeightPx);
      const k = bends[this.pick],
        seed = this.seedPreview,
        q = tuning.turnPanel;
      this.button('prevTurn', '-', m - q.outerPx, y + q.stepY, q.stepWidthPx, q.stepHeightPx, () =>
        this.pickStep(-1)
      );
      this.button(
        'nextTurn',
        '+',
        m + q.outerPx - q.stepWidthPx,
        y + q.stepY,
        q.stepWidthPx,
        q.stepHeightPx,
        () => this.pickStep(1)
      );
      text(c, 'TURN ' + pad(k.id + 1) + ' / ' + bends.length, m, y + q.titleY, q.titlePx, white, 'center', 1);
      const map = (this.practiceMap ??= {});
      stageMap(c, map, k.mid, m - q.mapWidthPx / 2, y + q.mapY, q.mapWidthPx, q.mapHeightPx);
      text(
        c,
        (k.side < 0 ? 'LEFT' : 'RIGHT') + '  ' + k.speed + ' KM/H',
        m,
        y + q.speedY,
        q.speedPx,
        gold,
        'center',
        1
      );
      text(
        c,
        (seed.recorded ? 'YOUR LINE' : 'ROLLING START') + ' / ' + round(seed.p.v * 3.6) + ' KM/H',
        m,
        y + q.lineY,
        ui.infoTextPx,
        white,
        'center'
      );
      text(c, 'STAGE TIME STAYS FROZEN', m, y + q.infoY, ui.smallPx, '#91afc4', 'center');
      this.button(
        'beginTurn',
        'Start practice',
        m - q.actionWidthPx / 2,
        y + q.beginY,
        q.actionWidthPx,
        ui.buttonPx,
        () => this.startDrill(),
        'gold'
      );
      this.button('back', 'Back', m - q.backWidthPx / 2, y + q.backY, q.backWidthPx, ui.tabHeightPx, () =>
        this.back()
      );
    }
    turnResult() {
      const { w, c, run } = this,
        m = w / 2,
        y = this.dialog('Turn ' + pad(this.drill.k.id + 1), ui.widthPx, ui.shortHeightPx);
      const p = run.p,
        q = tuning.turnPanel;
      text(
        c,
        p.spin ? 'SPINOUT' : p.bumps ? 'RAIL CONTACT' : 'CLEAN TURN',
        m,
        y + q.finishY,
        q.finishPx,
        p.spin || p.bumps ? red : '#7de0bd',
        'center',
        1
      );
      text(c, p.spin ? 'TRY AGAIN' : clock(p.time), m, y + q.timeY, q.timePx, white, 'center', 1);
      this.button(
        'retry',
        'Retry turn',
        m - q.actionWidthPx / 2,
        y + q.firstRowY,
        q.actionWidthPx,
        ui.buttonPx,
        () => this.retryDrill(),
        'gold'
      );
      if (run.highlights.length)
        this.button(
          'last',
          'Replay turn',
          m - q.actionWidthPx / 2,
          y + q.firstRowY + q.rowPitchPx,
          q.actionWidthPx,
          ui.buttonPx,
          () => this.instant()
        );
      this.button(
        'pick',
        'Choose turn',
        m - q.actionWidthPx / 2,
        y + q.firstRowY + 2 * q.rowPitchPx,
        q.actionWidthPx,
        ui.buttonPx,
        () => this.chooseTurn('turnResult')
      );
      this.button(
        'leave',
        'Exit practice',
        m - q.actionWidthPx / 2,
        y + q.firstRowY + 3 * q.rowPitchPx,
        q.actionWidthPx,
        ui.buttonPx,
        () => this.leaveDrill()
      );
    }

    switchFeel(id) {
      const options = this.run.options;
      options[id] = !options[id];
      this.preferences = { ...options };
      saveSetting('feel-' + id, options[id] ? '1' : '0');
      if (this.launched) this.practice = true;
      this.best = Number(readSetting(bestKey(options))) || 0;
      this.run.reference = this.practice ? null : referenceSplits(options, this.best);
      this.clear();
      this.status.textContent = optionsList.find(([key]) => key === id)[1] + (options[id] ? ' on' : ' off');
      this.dirty = true;
    }

    keyActions() {
      return this.enabled('customControls') && this.mapping ? this.mapping : controls;
    }
    keyText(id, join = ' / ') {
      const map = this.enabled('customControls') && this.bindings ? this.bindings : padConfig.keys;
      return map[id].map(keyName).join(join);
    }
    keyGuide() {
      return (
        bindActions.map((id) => actionNames[id] + ' with ' + this.keyText(id, ' or ')).join('. ') +
        '. Escape always pauses or goes back. Tap the handbrake, release and steer into the slide.'
      );
    }
    updateKeyGuide() {
      const guide = this.shadowRoot?.querySelector?.('#guide');
      if (guide) guide.textContent = this.keyGuide();
    }
    openControls(touch = this.touch) {
      if (!this.enabled('customControls')) return;
      this.bindings ??= readKeys();
      this.selectedPad ??= 'gas';
      this.moreKeys = false;
      this.controlHint = '';
      this.modeTo(
        touch ? 'pads' : 'keys',
        touch ? 'Drag a button to move it. Use plus and minus to resize.' : 'Select a key to change it.'
      );
    }
    saveKeys() {
      this.mapping = keyMap(this.bindings);
      saveSetting('control-keys', JSON.stringify(this.bindings));
      this.updateKeyGuide();
      this.clear();
      this.dirty = true;
    }
    captureKey(code) {
      this.dirty = true;
      if (code === 'Escape') {
        this.binding = null;
        this.controlHint = '';
        return;
      }
      if (!bindable(code)) {
        this.status.textContent = this.controlHint = 'USE A LETTER, ARROW OR NUMBER';
        return;
      }
      const { id, index } = this.binding,
        old = this.bindings[id][index];
      const other = keyMap(this.bindings)[code];
      if (other) this.bindings[other][this.bindings[other].indexOf(code)] = old;
      this.bindings[id][index] = code;
      this.binding = null;
      this.status.textContent = this.controlHint =
        other && old !== code ? 'SWAPPED WITH ' + actionNames[other] : 'KEY SAVED';
      this.saveKeys();
    }
    keyEditor() {
      const { c, w } = this,
        m = w / 2,
        q = tuning.keyPanel;
      const y = this.dialog('Controls', ui.widthPx, ui.shortHeightPx);
      const gap = ui.rowGapPx,
        tw = (q.tabsWidth - 2 * gap) / 3;
      ['Drive', 'Other', 'Touch'].forEach((label, i) => {
        this.button(
          'keyTab' + label,
          label,
          m - q.tabsWidth / 2 + i * (tw + gap),
          y + q.tabsY,
          tw,
          ui.tabHeightPx,
          () => {
            if (label === 'Touch') return this.openControls(true);
            this.binding = null;
            this.controlHint = '';
            this.moreKeys = label === 'Other';
          },
          Number(this.moreKeys) === i ? 'gold' : 'dark'
        );
      });
      const list = bindActions.filter((id) => driveActions.includes(id) !== this.moreKeys);
      list.forEach((id, i) => {
        const top = y + q.rowsY + i * q.pitchPx;
        text(
          c,
          actionNames[id],
          m - q.leftPx,
          top + (q.keyHeightPx - q.captionPx * 7) / 2,
          q.captionPx,
          white
        );
        const slots = this.bindings[id],
          sw = (2 * q.slotWidthPx + gap) / slots.length;
        slots.forEach((code, index) => {
          const buttonId = 'key-' + id + index,
            listening = this.binding?.id === id && this.binding.index === index;
          const label = listening ? '...' : keyName(code);
          this.button(
            buttonId,
            label,
            m + q.leftPx - sw * (slots.length - index) + gap,
            top,
            sw - gap,
            q.keyHeightPx,
            () => {
              this.binding = { id, index };
              this.status.textContent = this.controlHint = 'PRESS KEY / ESC TO CANCEL';
              this.root.focus({ preventScroll: true });
            },
            listening ? 'gold' : 'dark'
          );
          this.buttons
            .get(buttonId)
            .setAttribute('aria-label', actionNames[id] + ', change ' + keyName(code));
        });
      });
      text(c, this.controlHint || 'SELECT A KEY TO CHANGE IT', m, y + q.hintY, ui.smallPx, gold, 'center');
      this.button(
        'resetKeys',
        'Reset keys',
        m - q.buttonWidthPx - gap / 2,
        y + q.footerY,
        q.buttonWidthPx,
        ui.tabHeightPx,
        () => {
          this.binding = null;
          this.bindings = dictCopy(padConfig.keys);
          this.saveKeys();
          this.controlHint = 'KEYS RESET';
        }
      );
      this.button(
        'back',
        'Done',
        m + gap / 2,
        y + q.footerY,
        q.buttonWidthPx,
        ui.tabHeightPx,
        () => this.back(),
        'gold'
      );
    }
    padStorageKey() {
      return this.h > this.w ? 'pads-portrait' : 'pads-landscape';
    }
    layoutPads() {
      this.padLayouts ??= {};
      const key = this.padStorageKey();
      this.padLayouts[key] ??= readObject(key) ?? {};
      const layout = this.enabled('customControls') ? this.padLayouts[key] : null;
      const cache = this.padCache;
      if (cache?.layout === layout && cache?.w === this.w && cache?.h === this.h && cache?.n === this.narrow)
        return cache.pads;
      const pads = padRects(this.w, this.h, this.narrow, layout);
      this.padCache = { w: this.w, h: this.h, n: this.narrow, layout, pads };
      return pads;
    }
    storePads(pads) {
      const key = this.padStorageKey();
      const layout = Object.fromEntries(pads.map((b) => [b.id, padCentre(b, this.w, this.h)]));
      this.padLayouts[key] = layout;
      saveSetting(key, JSON.stringify(layout));
    }
    changePad(dx, dy, increment = 0) {
      const { w, h } = this,
        pads = [...this.layoutPads()],
        index = pads.findIndex((b) => b.id === this.selectedPad);
      const a = pads[index],
        point = padCentre(a, w, h);
      point.x += dx / w;
      point.y += dy / h;
      point.scale += increment;
      const next = nearestPad(
        stockPads(w, h, this.narrow)[index],
        point,
        pads.filter((b) => b !== a),
        w,
        h
      );
      if (!next) return;
      pads[index] = next;
      if (this.drag) {
        this.padLayouts[this.padStorageKey()] = Object.fromEntries(
          pads.map((b) => [b.id, padCentre(b, w, h)])
        );
      } else this.storePads(pads);
      this.dirty = true;
    }
    enableDrag(b, a) {
      b.style.touchAction = 'none';
      b.setAttribute('aria-label', 'Move ' + actionNames[a.id] + ' with arrow keys, or drag');
      b.onfocus = () => {
        this.selectedPad = a.id;
        this.dirty = true;
      };
      b.onpointerdown = (e) => {
        if (this.drag) return;
        e.preventDefault();
        this.selectedPad = a.id;
        b.setPointerCapture(e.pointerId);
        const r = this.canvas.getBoundingClientRect();
        this.drag = {
          id: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          x: a.x,
          y: a.y,
          sx: this.w / r.width,
          sy: this.h / r.height,
        };
        this.dirty = true;
      };
      b.onpointermove = (e) => {
        const d = this.drag;
        if (d?.id !== e.pointerId) return;
        const pad = this.layoutPads().find((item) => item.id === a.id);
        this.changePad(
          d.x + (e.clientX - d.startX) * d.sx - pad.x,
          d.y + (e.clientY - d.startY) * d.sy - pad.y
        );
      };
      b.onlostpointercapture =
        b.onpointercancel =
        b.onpointerup =
          (e) => {
            if (this.drag?.id !== e.pointerId) return;
            this.drag = null;
            this.storePads(this.layoutPads());
          };
    }
    drawPads(editing) {
      for (const a of this.layoutPads()) {
        const { id, x, y, width, height } = a,
          buttonId = editing ? 'move-' + id : id;
        const goldPad = editing ? id === this.selectedPad : id === 'gas';
        this.button(
          buttonId,
          padLabel[id],
          x,
          y,
          width,
          height,
          () => {
            this.selectedPad = id;
          },
          goldPad ? 'gold' : 'dark',
          null,
          !editing
        );
        if (editing) this.enableDrag(this.buttons.get(buttonId), a);
      }
    }
    padEditor() {
      const { c, w, h } = this,
        m = w / 2,
        q = tuning.keyPanel,
        widths = q.padToolbarWidths;
      box(c, '#050b1980', 0, 0, w, h);
      box(c, ink, 0, 0, w, q.toolbarHeightPx);
      const a = this.layoutPads().find((b) => b.id === this.selectedPad);
      text(
        c,
        actionNames[a.id] + '  ' + round(a.scale * 100) + '%',
        m,
        ui.editorLabelY,
        ui.textPx,
        gold,
        'center',
        1
      );
      const actions = [
        ['smaller', '-', () => this.changePad(0, 0, -padConfig.sizeStep)],
        ['larger', '+', () => this.changePad(0, 0, padConfig.sizeStep)],
        [
          'resetPads',
          'Reset',
          () => {
            this.storePads([]);
            this.dirty = true;
          },
        ],
        ['keys', 'Keys', () => this.openControls(false)],
        ['back', 'Done', () => this.back(), 'gold'],
      ];
      let x = m - (widths.reduce((a, b) => a + b) + ui.rowGapPx * (widths.length - 1)) / 2;
      actions.forEach(([id, label, cb, style], i) => {
        this.button(id, label, x, ui.editorButtonsY, widths[i], ui.buttonPx, cb, style);
        x += widths[i] + ui.rowGapPx;
      });
      text(c, 'DRAG TO MOVE / + - TO RESIZE', m, ui.editorHintY, ui.smallPx, white, 'center');
      this.drawPads(true);
    }

    raceBadges(layout) {
      const { run, c } = this;
      let y = (layout.visor || ui.wideTopPx) + ui.bannerTopPx;
      const h = ui.bannerHeightPx;
      let x = ui.bannerLeftPx;
      const badge = (label, width, colour, size, bg) => {
        if (x + width > this.w * ui.badgeMaxWidthRatio) {
          x = ui.bannerLeftPx;
          y += h + ui.bannerMarginPx;
        }
        plate(c, bg, x, y, width, h, ui.badgeCutPx);
        text(c, label, x + width / 2, y + (h - size * 7) / 2, size, colour, 'center', 1);
        x += width + ui.bannerMarginPx;
      };
      if (this.warning && this.enabled('brakeCue') && !this.hold)
        badge('BRAKE ' + this.warning.speed, ui.brakeWidthPx, white, ui.brakeTextPx, '#b41f23');
      if (this.drill) {
        badge('PRACTICE ' + pad(this.drill.k.id + 1), ui.drillWidthPx, gold, ui.infoTextPx, ink);
        return;
      }
      const i = run.splits.length - 1;
      if (
        i < 0 ||
        this.practice ||
        !this.enabled('sectorTimes') ||
        run.p.time - run.splits[i] >= sectors.visibleSec
      )
        return;
      const split = splitInfo(run, i);
      badge(splitDistance(i) + 'M  ' + split.label, ui.splitWidthPx, split.colour, ui.infoTextPx, ink);
    }
    replayMeters() {
      const { w, c } = this;
      const input = inputLevels(this.run.sample(this.rec.frame));
      const q = meters,
        inline = w >= q.inlineWidthPx;
      const width = min(q.maxWidthPx, w - 2 * q.marginPx);
      const y = inline ? (q.headerPx - q.bandPx) / 2 : q.headerPx;
      if (!inline) box(c, '#080f20eb', 0, y, w, q.bandPx);
      const x = (w - width) / 2,
        steer = width * q.steeringShare,
        mid = x + steer / 2;
      const top = y + q.railY,
        bar = q.railHeightPx;
      const marker = q.markerWidthPx;
      text(c, 'STEER', mid, y + q.labelY, q.textPx, white, 'center');
      text(c, 'L', x, y + q.labelY, q.signSizePx, gold);
      text(c, 'R', x + steer, y + q.labelY, q.signSizePx, gold, 'right');
      box(c, '#354963', x, top, steer, bar);
      const turn = (input.wheel * (steer - marker)) / 2;
      box(c, gold, min(mid, mid + turn), top, abs(turn), bar);
      box(
        c,
        '#9eaaba',
        mid - q.centreMarkPx / 2,
        top - q.centreMarkPx,
        q.centreMarkPx,
        bar + 2 * q.centreMarkPx
      );
      box(c, white, mid + turn - marker / 2, top - q.centreMarkPx, marker, bar + 2 * q.centreMarkPx);
      const pedals = [
        ['gas', '#7de0bd'],
        ['brake', '#ff7056'],
        ['drift', gold],
      ];
      const dx = (width - steer) / pedals.length,
        rw = dx - q.gapPx;
      pedals.forEach(([id, col], i) => {
        const left = x + steer + i * dx + q.gapPx;
        const lit = round(input[id] * q.barSegments);
        text(c, actionNames[id], left + rw / 2, y + q.labelY, q.textPx, lit ? col : white, 'center');
        const seg = (rw + q.segmentGapPx) / q.barSegments;
        for (let j = 0; j < q.barSegments; j++)
          box(c, j < lit ? col : '#354963', left + seg * j, top, seg - q.segmentGapPx, bar);
      });
    }
    resultsButtons(y) {
      const q = tuning.splitPanel,
        m = this.w / 2,
        w = q.summaryWidthPx;
      const rows = [
        [['again', 'Race again', () => this.start(), 'gold', 'flag']],
        [['watch', 'Highlights', () => this.watch(this.run.best(), 'result')]],
        [['home', 'Main menu', () => this.home()]],
      ];
      if (this.enabled('sectorTimes') && !this.practice)
        rows[1].push([
          'splits',
          'Splits',
          () => {
            this.splitPage = 0;
            this.modeTo('splits', 'Stage splits. Times compared with your previous best.');
          },
        ]);
      if (this.enabled('cornerPractice'))
        rows[2].unshift(['pick', 'Practice turn', () => this.chooseTurn('result')]);
      rows.forEach((row, i) => {
        const bw = (w + ui.rowGapPx) / row.length - ui.rowGapPx;
        row.forEach(([id, label, fn, style, icon], j) =>
          this.button(
            id,
            label,
            m - w / 2 + j * (bw + ui.rowGapPx),
            y + q.summaryY + i * q.summaryPitchPx,
            bw,
            ui.buttonPx,
            fn,
            style,
            icon
          )
        );
      });
    }
    splitPanel() {
      const { c, w, run } = this,
        m = w / 2,
        q = tuning.splitPanel;
      const y = this.dialog('Stage splits', ui.widthPx, ui.shortHeightPx);
      const margin = q.marginPx;
      text(c, 'MARK', m - margin, y + q.headingY, ui.smallPx, gold);
      text(c, 'TIME', m - q.clockOffsetPx, y + q.headingY, ui.smallPx, gold, 'center');
      text(
        c,
        run.reference ? 'VS PRIOR BEST' : 'NO PRIOR DATA',
        m + margin,
        y + q.headingY,
        ui.smallPx,
        gold,
        'right'
      );
      const first = this.splitPage * sectors.rowsPerPage;
      run.splits.slice(first, first + sectors.rowsPerPage).forEach((t, i) => {
        const row = y + q.firstY + i * q.pitchPx,
          d = splitInfo(run, first + i);
        text(c, splitDistance(first + i) + 'M', m - margin, row, ui.textPx, white);
        text(c, clock(t), m - q.clockOffsetPx, row, q.clockPx, white, 'center');
        text(c, run.reference ? d.label : '--', m + margin, row, ui.textPx, d.colour, 'right');
      });
      const pages = ceil(run.splits.length / sectors.rowsPerPage);
      if (pages > 1)
        for (const dir of [-1, 1])
          this.button(
            'page' + dir,
            dir === 1 ? '+' : '-',
            m + (dir === 1 ? margin - q.stepWidthPx : -margin),
            y + q.footerY,
            q.stepWidthPx,
            ui.buttonPx,
            () => {
              this.splitPage = (this.splitPage + dir + pages) % pages;
            }
          );
      this.button(
        'back',
        'Back',
        m - q.backWidthPx / 2,
        y + q.footerY,
        q.backWidthPx,
        ui.buttonPx,
        () => this.back(),
        'gold'
      );
    }
    result() {
      const { c, w, run } = this,
        m = w / 2;
      let y = this.dialog('Stage clear', min(362, w - 20), 339);
      text(c, 'PINE PASS  /  2.4 KM', m, y + 58, 1.8, white, 'center');
      text(c, clock(run.p.time), m, y + 83, 5, white, 'center', 1);
      text(
        c,
        this.practice ? 'PRACTICE RUN' : this.newBest ? 'NEW PERSONAL BEST' : 'BEST  ' + clock(this.best),
        m,
        y + 131,
        2,
        gold,
        'center'
      );
      box(c, '#43536a', m - 140, y + 158, 280, 1);
      this.resultsButtons(y);
    }
    drawRoad() {
      const c = this.buffer.getContext('2d'),
        w = this.buffer.width,
        h = this.buffer.height;
      const p = this.rec ? this.run.sample(this.rec.frame) : this.run.p;
      if (this.narrow && !this.rec) {
        const layout = (this.portrait = portraitLayout(w, h, this.h, this.touch));
        box(c, ink, 0, 0, w, h);
        c.save();
        c.translate(0, layout.top);
        c.scale(layout.scale, layout.scale);
        c.beginPath();
        c.rect(0, 0, lowRoof.width, layout.height);
        c.clip();
        world(c, lowRoof.width, layout.height, p, this.scene, null, this.run, this.reduced, layout);
        c.restore();
      } else {
        const desktop = this.rec ? null : desktopLayout(this.w, this.h, this.touch, this.buffer);
        this.desktop = desktop;
        world(c, w, h, p, this.scene, this.rec, this.run, this.reduced, null, desktop);
      }
      this.c.drawImage(this.buffer, 0, 0, this.w, this.h);
    }
    hud() {
      const { c, w, h, run, narrow: n } = this,
        p = run.p;
      const layout = consoleLayout(w, h, this.touch, n ? this.portrait : null, this.desktop);
      tripComputer(c, this.scene, run, w, layout);
      this.raceBadges(layout);
      this.tools(true);
      if (run.highlights.length) {
        const sz = this.touch ? 40 : 31;
        this.button(
          'instant',
          'Replay last turn',
          w - sz - 17,
          layout.camY,
          sz,
          sz,
          () => this.instant(),
          'icon',
          'camera'
        );
      }
      if (p.impact > lens.flashThresholdRatio && !this.reduced) {
        c.globalAlpha = p.impact * lens.flashAlphaRatio * clamp(lens.flashRatio, 0, 1);
        box(c, red, 0, 0, w, h);
        c.globalAlpha = 1;
      }
      const signal =
        this.mode === 'ready'
          ? ceil(this.count)
          : !this.launched || this.hold
            ? this.drill
              ? 'GAS OR BRAKE'
              : this.touch
                ? 'HOLD GAS'
                : 'HOLD ' + this.keyText('gas', ' OR ')
            : this.flash > 0
              ? 'GO!'
              : '';
      if (signal !== '') {
        const short = String(signal).length < 4,
          yy = n ? this.portrait.signalY : round(h * 0.384);
        const size = short ? 7 : min(2.6, ui.holdWidthPx / (6 * signal.length)),
          ww = short ? 148 : 240;
        plate(c, '#070e21e0', w / 2 - ww / 2, yy - (short ? 36 : 24), ww, short ? 72 : 48, 6);
        text(c, signal, w / 2, yy - size * 3.5, size, gold, 'center', short ? 2 : 1);
      }
      if (this.touch) this.drawPads(false);
    }
    replayUI() {
      const { c, w, h, rec: r, narrow: n } = this;
      box(c, ink, 0, 0, w, meters.headerPx);
      if (this.enabled('replayInputs')) this.replayMeters();
      box(c, ink, 0, h - 56, w, 56);
      box(c, red, 17, 16, 10, 10);
      text(c, 'REPLAY  ' + pad(this.idx + 1) + '/' + pad(this.list.length), 37, 14, 2, white);
      text(c, this.frozen ? 'PAUSED' : 'TURN ' + pad(r.k.id + 1), w - 18, 14, 2, gold, 'right');
      const pct = (this.idx + r.progress) / this.list.length;
      box(c, '#2d3d51', 0, h - 59, w, 4);
      box(c, gold, 0, h - 59, w * pct, 4);
      const desc = r.spun
        ? 'GRAVEL RUN'
        : r.peak > highlights.slideLabelRad
          ? 'POWER SLIDE'
          : r.clean
            ? 'CLEAN LINE'
            : 'GRAVEL RUN';
      text(c, desc, 15, h - 43, n ? 1.68 : 2, white);
      text(c, r.speed + ' KM/H AVG', 15, h - 22, 1.62, gold);
      this.button(
        'freeze',
        this.frozen ? 'Play' : 'Pause',
        w - 204,
        h - 47,
        36,
        36,
        () => (this.frozen = !this.frozen),
        'icon',
        this.frozen ? 'play' : 'pause'
      );
      if (this.list.length > 1)
        this.button('next', 'Next', w - 156, h - 47, 66, 36, () => this.clip(this.idx + 1));
      this.button('skip', 'Skip', w - 79, h - 47, 66, 36, () => this.endReplay(), 'gold');
    }
    paint() {
      this.active = new Set();
      if (this.mode === 'home' || this.mode === 'how' || this.mode === 'result' || this.mode === 'splits')
        this.cover();
      else this.drawRoad();
      if (this.mode === 'home') this.menu();
      else if (this.mode === 'how') this.instructions();
      else if (this.mode === 'pause') this.paused();
      else if (this.mode === 'feel') this.featuresMenu();
      else if (this.mode === 'pick') this.picker();
      else if (this.mode === 'turnResult') this.turnResult();
      else if (this.mode === 'keys') this.keyEditor();
      else if (this.mode === 'pads') this.padEditor();
      else if (this.mode === 'splits') this.splitPanel();
      else if (this.mode === 'replay') this.replayUI();
      else if (this.mode === 'result') this.result();
      else this.hud();
      for (const [id, b] of this.buttons)
        if (!this.active.has(id)) {
          b.remove();
          this.buttons.delete(id);
        }
    }
  }
  if (!customElements.get('switchback-rally')) customElements.define('switchback-rally', RallyGame);
})();
