function drawScene(cv, mode, w, h) {
  const W = (cv.width = Math.min(960, Math.max(420, Math.round(w / 2)))),
    H = (cv.height = Math.round((W * h) / w)),
    c = cv.getContext('2d'),
    L = Math.floor(0.682 * H);
  let seed = 89;
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
    int = (x) => Math.round(x);
  const px = (x, y, a, b, t) => {
    c.fillStyle = t;
    c.fillRect(int(x), int(y), Math.max(1, int(a)), Math.max(1, int(b)));
  };
  const { sky, rock, water, puff, sun } = SOURCE.themes[mode];
  function grad(y1, y2, colors) {
    const a = c.createLinearGradient(0, y1, 0, y2);
    colors.forEach((v, i) => a.addColorStop(i / (colors.length - 1), v));
    c.fillStyle = a;
    c.fillRect(0, y1, W, y2 - y1);
  }
  grad(0, L, sky);
  grad(L, H, water);
  for (let i = 0; i < W * (mode === 2 ? 1.8 : 0.15); i++) {
    let x = rnd() * W,
      y = rnd() * L * 0.72;
    px(x, y, 1, 1, '#fff9');
    if (i % 17 === 0) {
      px(x - 1, y, 3, 1, '#ffffff80');
      px(x, y - 1, 1, 3, '#ffffff80');
    }
  }
  const sx = int(W * 0.178),
    sy = int(L * 0.79),
    radius = int(Math.min(H * 0.1, W * 0.08));
  for (let i = -radius; i <= radius; i++) {
    let rw = Math.sqrt(radius ** 2 - i * i);
    px(sx - rw, sy + i, 2 * rw, 1, sun);
  }
  for (let i = 0; i < 19; i++) {
    const x = rnd() * W,
      y = (0.05 + rnd() * 0.65) * L,
      r = (0.035 + rnd() * 0.115) * W;
    if (Math.abs(y - sy) < radius * 0.75 && Math.abs(x - sx) < r) continue;
    for (let j = 0; j < 13; j++) {
      let dx = r * (rnd() - 0.5),
        rw = (0.09 + rnd() * 0.23) * r,
        ht = rw * (1.3 - Math.abs(dx / r)) * rnd() * 0.85;
      for (let u = -rw; u < rw; u++) {
        let top = ht * Math.sqrt(1 - (u / rw) ** 2);
        px(x + dx + u, y - top, 1, top + 1, puff[0]);
        px(x + dx + u, y - top, 1, top * 0.6, puff[1]);
        px(x + dx + u, y - top, 1, 1, puff[2]);
      }
    }
    for (let j = 0; j < 9; j++) px(x + r * (rnd() - 0.67), y + rnd() * 7, r * rnd() * 0.46, 1, puff[1]);
  }
  function noise(x, f, t) {
    return (
      Math.sin(x / f + t) * 0.48 +
      Math.cos(x / (f * 0.34) + t) * 0.24 +
      Math.sin(x / (f * 0.164) - t) * 0.12 +
      Math.cos(x / (f * 0.061) + t) * 0.066 +
      Math.sin(x / 2.13) * 0.03
    );
  }
  function tree(x, y, r, color) {
    px(x, y - r, 1, r, color);
    for (let j = 1; j < r; j++) {
      let width = j * 0.17 * (0.38 + rnd() * 0.8);
      px(x - width, y - r + j, width * 2, 1, color);
    }
  }
  for (let j = 0; j < 4; j++) {
    for (let x = 0; x < W; x++) {
      let dist = Math.abs(x / W - 0.32),
        s = j * 12 + 0.2;
      let amp = noise(x, W * (0.1 - j * 0.012), s),
        y = L - H * (0.119 - j * 0.039 + amp * 0.095 + (dist - 0.31) * 0.155);
      if (j === 3) y += H * 0.05 * Math.sin((x / W) * 5 - 0.3);
      if (y < L) {
        px(x, y, 1, L - y, rock[j]);
        if (j >= 2 && rnd() > 0.48) tree(x, y + 1, (2 + rnd() * 4) * (j - 1), rock[j]);
        if (j === 3 && rnd() < 0.05) px(x, L - 2, 2, 1, sun);
      }
    }
  }
  for (let y = L; y < H; y++) {
    let k = (y - L) / (H - L);
    for (let j = 0; j < 22; j++)
      px(rnd() * W, y, 1 + rnd() * W * (0.006 + k * 0.05), 1, rnd() > 0.34 ? '#ffffff1f' : '#24255a26');
    for (let j = 0; j < 4; j++) {
      let rw = (0.25 + k) * radius;
      px(sx + (rnd() - 0.62) * rw * 2, y, 1 + rnd() * rw * 0.58, 1, sun + (j === 1 ? 'ae' : '59'));
    }
  }
  for (let layer = 0; layer < 2; layer++)
    for (let x = 0; x < W; x++) {
      const f = x / W;
      let edge =
        0.945 +
        0.17 * Math.sin(3.95 * f - 0.28) +
        0.09 * noise(x, W * 0.078, 3 + layer * 11) -
        0.13 * Math.pow(2 * Math.abs(f - 0.5), 3) +
        layer * 0.095;
      let y = H * edge;
      px(x, y, 1, H - y, rock[4 + layer]);
      if (rnd() > 0.72) tree(x, y + 4, (5 + rnd() * 27) * (1 + layer * 0.6), rock[4 + layer]);
    }
  for (let j = 0; j < 20; j++) {
    let x = rnd() > 0.5 ? rnd() * 0.08 * W : W - rnd() * 0.098 * W;
    tree(x, H, (0.145 + rnd() * 0.316) * H, rock[5]);
  }
  for (let j = 0; j < 8; j++) {
    let x = sx + radius * (0.38 + rnd() * 1.7),
      y = sy - radius * (0.94 + rnd() * 0.78);
    for (let k = -3; k <= 3; k++) px(x + k, y - Math.round(Math.sqrt(Math.abs(k)) * 1.3), 1, 1, rock[4]);
  }
}
