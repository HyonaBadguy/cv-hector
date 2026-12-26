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

// Apple Keyboard II style layout: [code, width in key units, legend, upper legend].
const MAIN = [
  [['Backquote', 1, '`', '~'], ['Digit1', 1, '1', '!'], ['Digit2', 1, '2', '@'], ['Digit3', 1, '3', '#'], ['Digit4', 1, '4', '$'], ['Digit5', 1, '5', '%'],
    ['Digit6', 1, '6', '^'], ['Digit7', 1, '7', '&'], ['Digit8', 1, '8', '*'], ['Digit9', 1, '9', '('], ['Digit0', 1, '0', ')'], ['Minus', 1, '-', '_'],
    ['Equal', 1, '=', '+'], ['Backspace', 1.5, 'delete']],
  [['Tab', 1.5, 'tab'], ...[...'QWERTYUIOP'].map(c => ['Key' + c, 1, c]), ['BracketLeft', 1, '[', '{'], ['BracketRight', 1, ']', '}'], ['Backslash', 1, '\\', '|']],
  [['ControlLeft', 1.75, 'control'], ...[...'ASDFGHJKL'].map(c => ['Key' + c, 1, c]), ['Semicolon', 1, ';', ':'], ['Quote', 1, "'", '"'], ['Enter', 1.75, 'return']],
  [['ShiftLeft', 2.25, 'shift'], ...[...'ZXCVBNM'].map(c => ['Key' + c, 1, c]), ['Comma', 1, ',', '<'], ['Period', 1, '.', '>'], ['Slash', 1, '/', '?'], ['ShiftRight', 2.25, 'shift']],
  [['CapsLock', 1, 'caps'], ['AltLeft', 1.25, 'option'], ['MetaLeft', 1.5, '⌘'], ['Space', 5.75, ''], ['Escape', 1, 'esc'],
    ['ArrowLeft', 1, '←'], ['ArrowRight', 1, '→'], ['ArrowDown', 1, '↓'], ['ArrowUp', 1, '↑']],
];
const PAD = [
  [['NumLock', 1, 'clear'], ['NumpadEqual', 1, '='], ['NumpadDivide', 1, '/'], ['NumpadMultiply', 1, '*']],
  [['Numpad7', 1, '7'], ['Numpad8', 1, '8'], ['Numpad9', 1, '9'], ['NumpadSubtract', 1, '-']],
  [['Numpad4', 1, '4'], ['Numpad5', 1, '5'], ['Numpad6', 1, '6'], ['NumpadAdd', 1, '+']],
  [['Numpad1', 1, '1'], ['Numpad2', 1, '2'], ['Numpad3', 1, '3'], ['NumpadEnter', 1, 'enter']],
  [['Numpad0', 2, '0'], ['NumpadDecimal', 1, '.']],
];

// Position and size of every key. Both blocks start at x = 0; the page moves them into place.
export function keyLayout(mainWidth, padWidth, rowPitch) {
  const keys = [];
  for (const [rows, span, units, pad] of [[MAIN, mainWidth, 14.5, false], [PAD, padWidth, 4, true]]) {
    const unit = span / units;
    rows.forEach((row, line) => {
      let at = 0;
      for (const [code, size, label, upper] of row) {
        const rowsTall = code === 'NumpadEnter' ? 2 : 1;
        keys.push({ code, label, upper, pad, x: (at + size / 2) * unit, z: (line + (rowsTall - 1) / 2) * rowPitch, w: size * unit - .034, d: rowsTall * rowPitch - .055 });
        at += size;
      }
    });
  }
  return keys;
}

// All the legends share one texture; each key remembers its rectangle in it.
export function createLegends(THREE, keys) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 1024, 1024);
  c.fillStyle = '#35332e';
  c.textBaseline = 'alphabetic';
  const scale = 400;   // pixels per scene unit
  let x = 0, y = 0, tallest = 0;
  for (const key of keys) {
    const w = Math.ceil(key.w * scale), h = Math.ceil(key.d * scale);
    if (x + w > 1024) { x = 0; y += tallest + 2; tallest = 0; }
    key.uv = [x / 1024, y / 1024, w / 1024, h / 1024];
    const word = key.label.length > 1;
    c.font = `italic ${word ? 17 : key.upper ? 25 : 30}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
    c.fillText(key.label, x + 20, y + h - (word ? 22 : 19));
    if (key.upper) c.fillText(key.upper, x + 20, y + 36);
    x += w + 2;
    tallest = Math.max(tallest, h);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

// Projects the legend straight down on a cap; stretch first widens a one-unit cap without distorting its edges.
export function fitCap(THREE, source, key, stretch) {
  const geometry = source.clone();
  const position = geometry.attributes.position;
  const uv = new Float32Array(position.count * 2);
  const [left, top, width, height] = key.uv;
  for (let i = 0; i < position.count; i++) {
    let x = position.getX(i), z = position.getZ(i);
    if (stretch) {
      x += Math.sign(x) * (key.w - stretch.w) / 2;
      z += Math.sign(z) * (key.d - stretch.d) / 2;
      position.setXYZ(i, x, position.getY(i), z);
    }
    uv[i * 2] = left + (x / key.w + .5) * width;
    uv[i * 2 + 1] = 1 - top - (z / key.d + .5) * height;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

// 3D keys: a ripple when the keyboard comes into view, and they follow the visitor's real keys.
export function createKeyboard(meshes, getColor) {
  const travel = .055;
  const shortest = .15;   // seconds a key stays down, so a quick tap is still visible
  const middle = meshes.reduce((sum, mesh) => sum + mesh.position.x, 0) / meshes.length;
  const depth = meshes.reduce((sum, mesh) => sum + mesh.position.z, 0) / meshes.length;
  // Each key needs its own material to light up on its own.
  for (const mesh of meshes) mesh.material = mesh.material.clone();
  const keys = meshes.map(mesh => ({
    mesh,
    code: mesh.userData.key.code,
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

  update.lamp = lamp;
  return update;
  function update(elapsed) {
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
  }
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

// Contrast and brightness wheels under the screen. Values go from -1 to 1; 0 is the factory setting.
export function createDials(THREE, material) {
  const group = new THREE.Group();
  const values = { contrast: 0, brightness: 0 };
  const uniforms = { gain: { value: 1 }, lift: { value: 0 } };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = 'uniform float gain;\nuniform float lift;\n' + shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\ndiffuseColor.rgb = clamp(diffuseColor.rgb * gain + lift * vec3(1., .9, .72), 0., 1.);');
  };

  // As on the real display: each wheel faces the visitor and only its lower arc shows below the screen
  // housing, with a finely scalloped edge and the dark opening visible beside it.
  const radius = .175, hidden = .69;   // wheel centre, up inside the housing
  const outline = new THREE.Shape();
  const waves = 42, steps = waves * 5;
  for (let i = 0; i <= steps; i++) {
    const angle = i / steps * Math.PI * 2;
    const r = radius - .0065 * (1 - Math.abs(Math.sin(angle * waves / 2)));
    outline[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r);
  }
  const disc = new THREE.ExtrudeGeometry(outline, { depth: .018, bevelEnabled: true, bevelSize: .003, bevelThickness: .004, bevelSegments: 1 });
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0xB3AFA2, roughness: .8 });
  const holeMaterial = new THREE.MeshBasicMaterial({ color: 0x14130f });
  const markMaterial = new THREE.MeshStandardMaterial({ color: 0x7d796d, roughness: .9 });
  const areas = [];
  const wheels = {};
  for (const [kind, x] of [['contrast', -1.34], ['brightness', -.80]]) {
    const wheel = new THREE.Mesh(disc, wheelMaterial);
    wheel.position.set(x, hidden, .579);
    // A faint notch near the edge shows how far the wheel has been turned.
    const mark = new THREE.Mesh(new THREE.BoxGeometry(.007, .034, .002), markMaterial);
    mark.position.set(0, -radius + .030, .023);
    wheel.add(mark);
    wheels[kind] = wheel;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(radius + .006, 48), holeMaterial);
    hole.position.set(x + .013, hidden - .001, .574);

    const c = document.createElement('canvas');
    c.width = c.height = 64;
    drawDialIcon(c.getContext('2d'), kind);
    const icon = new THREE.Mesh(new THREE.PlaneGeometry(.09, .09),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    icon.position.set(x - .205, .527, .574);

    // Larger than the wheel, so it can be caught with a finger.
    const area = new THREE.Mesh(new THREE.BoxGeometry(.5, .2, .24), new THREE.MeshBasicMaterial({ visible: false }));
    area.position.set(x - .04, .55, .6);
    area.userData.dial = kind;
    areas.push(area);
    group.add(hole, wheel, icon, area);
  }

  return {
    group, areas, values,
    // Returns true when the wheel passes a notch.
    set(kind, value) {
      const before = Math.round(values[kind] * 12);
      values[kind] = Math.max(-1, Math.min(1, value));
      wheels[kind].rotation.z = values[kind] * .95;
      const { contrast, brightness } = values;
      uniforms.gain.value = contrast < 0 ? 1 + contrast * .72 : 1 + contrast * 1.1;
      uniforms.lift.value = brightness < 0 ? brightness * .3 : brightness * .34;
      return Math.round(values[kind] * 12) !== before;
    },
    // A dark monitor has no beam to adjust.
    follow(level) { uniforms.lift.value = (values.brightness < 0 ? .3 : .34) * values.brightness * level; },
  };
}

export function drawDialIcon(c, kind) {
  c.strokeStyle = c.fillStyle = '#5b574d';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(32, 32, kind === 'brightness' ? 9 : 20, 0, Math.PI * 2);
  c.stroke();
  if (kind === 'power') {
    c.fillRect(30, 22, 4, 20);
    return;
  }
  if (kind === 'contrast') {
    c.beginPath();
    c.arc(32, 32, 20, -Math.PI / 2, Math.PI / 2);
    c.fill();
    return;
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    c.beginPath();
    c.moveTo(32 + Math.cos(a) * 17, 32 + Math.sin(a) * 17);
    c.lineTo(32 + Math.cos(a) * 26, 32 + Math.sin(a) * 26);
    c.stroke();
  }
}
