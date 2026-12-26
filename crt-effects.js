// Optional effects for the 3D computer. No dependencies.

// Deterministic noise, so the network looks the same on every visit.
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// Cluster of nodes that links up behind the portrait, with packets moving along the links.
export function createNetwork({ x, y, width, height, columns = 6, rows = 6, seed = 41 }) {
  const random = seeded(seed);
  const nodes = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      nodes.push({
        baseX: x + (column + .2 + random() * .6) * width / columns,
        baseY: y + (row + .2 + random() * .6) * height / rows,
        phase: random() * Math.PI * 2,
        size: random() > .75 ? 10 : 6,
        x: 0, y: 0,
      });
    }
  }
  const links = [];
  const known = new Set();
  nodes.forEach((node, a) => {
    nodes
      .map((other, b) => ({ b, distance: Math.hypot(node.baseX - other.baseX, node.baseY - other.baseY) }))
      .filter(({ b }) => b !== a)
      .sort((p, q) => p.distance - q.distance)
      .slice(0, 3)
      .forEach(({ b }) => {
        const id = Math.min(a, b) + '-' + Math.max(a, b);
        if (known.has(id)) return;
        known.add(id);
        links.push({ a, b, offset: random(), speed: .16 + random() * .2, packet: random() > .5 });
      });
  });
  // Links appear from the centre outwards.
  const centreX = x + width / 2, centreY = y + height / 2;
  const reach = Math.hypot(width, height) / 2;
  for (const link of links) {
    const middleX = (nodes[link.a].baseX + nodes[link.b].baseX) / 2;
    const middleY = (nodes[link.a].baseY + nodes[link.b].baseY) / 2;
    link.delay = Math.hypot(middleX - centreX, middleY - centreY) / reach * 1.4;
  }

  return function draw(ctx, color, age, time) {
    if (age <= 0) return;
    for (const node of nodes) {
      node.x = node.baseX + Math.sin(time * .5 + node.phase) * 7;
      node.y = node.baseY + Math.cos(time * .4 + node.phase) * 7;
    }
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 2;
    for (const link of links) {
      const grown = Math.max(0, Math.min(1, (age - link.delay) / .6));
      if (!grown) continue;
      const a = nodes[link.a], b = nodes[link.b];
      ctx.globalAlpha = .3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(a.x + (b.x - a.x) * grown, a.y + (b.y - a.y) * grown);
      ctx.stroke();
      if (link.packet && grown === 1) {
        const at = (time * link.speed + link.offset) % 1;
        ctx.globalAlpha = .95 * Math.sin(at * Math.PI);
        ctx.fillRect(a.x + (b.x - a.x) * at - 3, a.y + (b.y - a.y) * at - 3, 6, 6);
      }
    }
    ctx.globalAlpha = .65 * Math.min(1, age / .5);
    for (const node of nodes) ctx.fillRect(node.x - node.size / 2, node.y - node.size / 2, node.size, node.size);
    ctx.restore();
  };
}

// Solid outline of the portrait: its dark areas are transparent and would let the links show through.
export function createSilhouette({ data, width, height }) {
  const output = document.createElement('canvas');
  output.width = width;
  output.height = height;
  const target = output.getContext('2d');
  const run = 4; // ignore isolated specks
  const solid = (x, y) => {
    for (let i = 0; i < run; i++) if (data[(y * width + x + i) * 4 + 3] < 128) return false;
    return true;
  };
  for (let y = 0; y < height; y++) {
    let left = 0, right = width - run;
    while (left < right && !solid(left, y)) left++;
    while (right > left && !solid(right, y)) right--;
    if (right > left) target.fillRect(left - 2, y, right - left + run + 4, 1);
  }
  return output;
}

// Old-monitor degauss: the picture shakes sideways in bands and settles.
export function createDegauss(source, duration = .75) {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  const copyCtx = copy.getContext('2d');
  let age = Infinity;
  return {
    start() { age = 0; },
    draw(ctx, delta) {
      if (age >= duration) return;
      const strength = (1 - age / duration) ** 2;
      copyCtx.drawImage(source, 0, 0);
      ctx.fillStyle = '#050503';
      ctx.fillRect(0, 0, source.width, source.height);
      for (let y = 0; y < source.height; y += 4) {
        const shift = Math.sin(y * .018 + age * 38) * 46 * strength;
        ctx.drawImage(copy, 0, y, source.width, 4, shift, y, source.width, 4);
      }
      age += delta;
    },
  };
}

const ROWS = [
  ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'Backspace'],
  ['Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash'],
  ['CapsLock', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Enter', 'Enter'],
  ['ShiftLeft', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'ShiftRight', 'ArrowUp', 'ShiftRight'],
  ['ControlLeft', 'MetaRight', 'AltLeft', 'AltRight', 'MetaLeft', 'ControlRight', 'Space'],
  ['NumLock', 'NumpadEqual', 'NumpadDivide', 'NumpadMultiply'],
  ['Numpad7', 'Numpad8', 'Numpad9', 'NumpadSubtract'],
  ['Numpad4', 'Numpad5', 'Numpad6', 'NumpadAdd'],
  ['Numpad1', 'Numpad2', 'Numpad3', 'NumpadEnter'],
  ['Numpad0', 'Numpad0', 'NumpadDecimal', 'NumpadEnter'],
].flat();

// 3D keys: a ripple when the keyboard comes into view, and they follow the visitor's real keys.
export function createKeyboard(meshes, getColor) {
  const travel = .055;
  const shortest = .15;   // seconds a key stays down, so a quick tap is still visible
  const middle = meshes.reduce((sum, mesh) => sum + mesh.position.x, 0) / meshes.length;
  const depth = meshes.reduce((sum, mesh) => sum + mesh.position.z, 0) / meshes.length;
  // Each key needs its own material to light up on its own.
  for (const mesh of meshes) mesh.material = mesh.material.clone();
  const keys = meshes.map((mesh, i) => ({
    mesh,
    code: ROWS[i],
    top: mesh.position.y,
    base: mesh.material.color.clone(),
    distance: Math.hypot(mesh.position.x - middle, mesh.position.z - depth),
    pressed: 0,
    clicked: false,
    downFor: Infinity,
  }));
  const held = new Set();
  let wave = Infinity;
  let armed = true;
  document.addEventListener('keydown', event => held.add(event.code));
  document.addEventListener('keyup', event => {
    // macOS does not report keyup for other keys while Command is down.
    if (event.key === 'Meta') held.clear();
    else held.delete(event.code);
  });
  window.addEventListener('blur', () => held.clear());

  function shade(mesh, color) { keys.find(key => key.mesh === mesh).base.setHex(color); }
  function update(progress, delta) {
    if (progress < .1) armed = true;
    if (armed && progress > .3) {
      armed = false;
      wave = 0;
    }
    wave += delta;
    const color = getColor();
    for (const key of keys) {
      const local = (wave - key.distance * .42) / .34;
      const ripple = local > 0 && local < 1 ? Math.sin(local * Math.PI) : 0;
      key.downFor += delta;
      const target = Math.max(held.has(key.code) || key.clicked || key.downFor < shortest ? 1 : 0, ripple);
      key.pressed += (target - key.pressed) * Math.min(1, delta * (target > key.pressed ? 45 : 18));
      key.mesh.position.y = key.top - travel * key.pressed;
      // Darken the platinum so the phosphor colour reads instead of washing out to white.
      key.mesh.material.color.copy(key.base).multiplyScalar(1 - .75 * key.pressed);
      key.mesh.material.emissive.setHex(color);
      key.mesh.material.emissiveIntensity = .85 * key.pressed;
    }
  }
  // Keys pressed with the pointer on the 3D model.
  function press(mesh) {
    const { code } = keys.find(key => key.mesh === mesh);
    // Enter and the keypad zero are drawn as two pieces: both go down together.
    for (const key of keys) {
      if (key.code !== code) continue;
      key.clicked = true;
      key.downFor = 0;
    }
    return code;
  }
  function release() { for (const key of keys) key.clicked = false; }
  return { update, shade, press, release };
}

// Curved tube: the glass bulges and the picture bows with it. The rim stays flat against the bezel.
export function curveScreen(geometry, bulge = .07) {
  const { position, uv } = geometry.attributes;
  const { width, height } = geometry.parameters;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / width * 2, y = position.getY(i) / height * 2;
    position.setZ(i, bulge * (1 - x * x) * (1 - y * y));
    uv.setXY(i, .5 + x / 2 * (1 + .035 * y * y), .5 + y / 2 * (1 + .05 * x * x));
  }
  return geometry;
}

// Darkened rim and rounded corners of the tube, drawn once and laid over every frame.
export function createVignette(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const shade = ctx.createRadialGradient(width / 2, height / 2, height * .5, width / 2, height / 2, width * .64);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,.6)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.roundRect(4, 4, width - 8, height - 8, 46);
  ctx.fillStyle = '#050503';
  ctx.fill('evenodd');
  return canvas;
}

const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// Boot disk: floats in from the front, lines up with the slot and slides inside.
export function createFloppy(THREE, group, seeks) {
  const disk = new THREE.Group();
  const part = (w, h, d, color, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: .6 }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    disk.add(mesh);
  };
  part(.9, .036, .92, 0x2f5fa8, 0, 0, 0);
  part(.42, .040, .26, 0xc9ccd0, .04, 0, -.33);
  part(.1, .042, .18, 0x2f5fa8, .13, 0, -.33);
  part(.7, .040, .46, 0xf3ead2, 0, 0, .21);
  for (let i = 0; i < 6; i++) part(.7, .042, .016, ['#61BB46', '#FDB827', '#F5821F', '#E03A3E', '#963D97', '#009DDC'][i], 0, 0, .02 + i * .016);
  disk.visible = false;
  group.add(disk);

  const lamp = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .012), new THREE.MeshBasicMaterial({ color: 0x1a1408 }));
  lamp.position.set(1.6, -.02, 1.787);
  group.add(lamp);

  return function update(elapsed) {
    const entering = elapsed < 1300;
    disk.visible = entering;
    if (entering) {
      const align = smooth((elapsed - 60) / 760);
      const insert = smooth((elapsed - 820) / 420);
      disk.position.set(mix(1.5, 1, align), mix(1.15, .04, align), mix(mix(4.6, 2.55, align), 1.22, insert));
      disk.rotation.set(mix(.95, 0, align), mix(-.5, 0, align), mix(.25, 0, align));
    }
    const reading = seeks.some(at => elapsed >= at && elapsed < at + 85);
    lamp.material.color.setHex(reading ? 0xffb02e : 0x1a1408);
  };
}

// Monitor switch: the picture collapses to a line and a dot, and opens again the same way.
export function createPower(source) {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  const copyCtx = copy.getContext('2d');
  let on = true;
  let level = 1;   // 0 = dark, 1 = full picture
  return {
    get on() { return on; },
    get level() { return level; },
    set(value) { on = value; },
    draw(ctx, color, delta) {
      level = Math.max(0, Math.min(1, level + (on ? delta / .55 : -delta / .45)));
      if (level === 1) return;
      const { width, height } = source;
      copyCtx.drawImage(source, 0, 0);
      ctx.fillStyle = '#050503';
      ctx.fillRect(0, 0, width, height);
      if (level === 0) return;
      const tall = Math.max(4, height * smooth((level - .4) / .6));
      const wide = Math.max(6, width * smooth(level / .4));
      ctx.drawImage(copy, (width - wide) / 2, (height - tall) / 2, wide, tall);
      ctx.save();
      ctx.globalAlpha = 1 - smooth((level - .4) / .6);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.fillRect((width - wide) / 2, (height - tall) / 2, wide, tall);
      ctx.restore();
    },
  };
}

// Arrow in the spirit of early 90s desktops: black with a white outline.
const ARROW = [
  'w', 'ww', 'wbw', 'wbbw', 'wbbbw', 'wbbbbw', 'wbbbbbw', 'wbbbbbbw', 'wbbbbbbbw', 'wbbbbbbbbw',
  'wbbbbbwwwww', 'wbbwbbw', 'wbw wbbw', 'ww  wbbw', 'w    wbbw', '     wbbw', '      ww',
];
export function drawArrow(ctx, x, y, cell = 3) {
  ARROW.forEach((line, row) => [...line].forEach((pixel, column) => {
    if (pixel === ' ') return;
    ctx.fillStyle = pixel === 'w' ? '#fff' : '#000';
    ctx.fillRect(Math.round(x) + column * cell, Math.round(y) + row * cell, cell, cell);
  }));
}
