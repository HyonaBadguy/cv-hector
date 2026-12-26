import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.159.0/build/three.module.js';
import { createCrtAudio } from './crt-audio.js?v=9';
import { createDegauss, createDials, createFloppy, createKeyboard, createLegends, createNetwork, createPower, createSilhouette, createVignette, curveScreen, drawArrow, drawDialIcon, fitCap, keyLayout } from './crt-effects.js?v=7';
import { loadModel } from './crt-model.js?v=2';
import { createTerminal } from './crt-terminal.js?v=3';

// Mac LC III 3D hero scene.
// Text on the CRT screen is localized from <html lang>.
const T = document.documentElement.lang === 'es'
  ? { starting: 'Iniciando JB-Linux', ready: 'Sistema listo', scroll: 'Desliza para explorar', soundTap: 'Toca la pantalla para oír la intro', role: ['Ingeniero Cloud', 'y de Plataformas de Datos'] }
  : { starting: 'Starting JB-Linux', ready: 'System ready', scroll: 'Scroll to explore', soundTap: 'Tap the screen to hear the intro', role: ['Cloud & Data', 'Platform Engineer'] };

// ═══════════════════════════════════════════
// THREE.JS — MAC LC3 3D COMPUTER
// ═══════════════════════════════════════════
(function() {
  const canvas = document.getElementById('hero-canvas');
  const W = window.innerWidth, H = window.innerHeight;

  // Keep the r128 look under newer three.js (legacy colour + light handling)
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.useLegacyLights = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0A0800);

  const camera = new THREE.PerspectiveCamera(28, W / H, 0.1, 100);
  // Start zoomed in on the screen — fills viewport
  camera.position.set(0, 0.3, 6);
  camera.lookAt(0, 0.3, 0);

  // LIGHTS
  const ambient = new THREE.AmbientLight(0xf4f6ff, 0.68);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  sun.position.set(6, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.left = -8; sun.shadow.camera.right = 8; sun.shadow.camera.top = 8; sun.shadow.camera.bottom = -8;
  sun.shadow.radius = 4; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffeedd, 0.3);
  fill.position.set(-5, 3, 3);
  scene.add(fill);
  const rimLight = new THREE.DirectionalLight(0xffffff, 0.2);
  rimLight.position.set(0, -3, -5);
  scene.add(rimLight);

  // MATERIALS
  const platinum = new THREE.MeshStandardMaterial({ color: 0xC9C6BC, roughness: 0.78, metalness: 0.04 });
  const platinumDark = new THREE.MeshStandardMaterial({ color: 0xB4B1A8, roughness: 0.85 });
  const darkBezel = new THREE.MeshStandardMaterial({ color: 0x111008, roughness: 0.6 });
  // ── CANVAS TEXTURE — draws CRT text directly on the 3D screen ──
  const scrCanvas = document.createElement('canvas');
  scrCanvas.width = 1024; scrCanvas.height = 694;
  const ctx = scrCanvas.getContext('2d');
  const scrTex = new THREE.CanvasTexture(scrCanvas);
  const skip = document.getElementById('crt-skip');
  const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  let seen = false;
  try { seen = sessionStorage.getItem('crt-boot-seen') === '1'; } catch {}
  const playIntro = (!location.hash || location.hash === '#home') && (reloaded || !seen);
  if (playIntro) {
    try { sessionStorage.setItem('crt-boot-seen', '1'); } catch {}
  }
  const command = 'whoami';
  const bootDuration = 3150;
  const typingDelay = 370;
  const charDelay = 105;
  const revealAt = typingDelay + command.length * charDelay + 240;
  const drawDuration = 1550;
  const soundButton = document.getElementById('crt-sound');
  const soundLabels = document.documentElement.lang === 'es'
    ? ['Activar sonido', 'Silenciar']
    : ['Enable sound', 'Mute'];
  const soundPreferenceKey = 'honeoye-intro-sound';
  let soundWanted = true;
  try { soundWanted = localStorage.getItem(soundPreferenceKey) !== 'off'; } catch {}
  const audio = createCrtAudio({ bootDuration, typingDelay, charDelay, keyCount: command.length, revealAt, drawDuration });
  let introStart = null;
  let elapsed = playIntro ? 0 : Infinity;

  function endIntro() {
    audio.stop();
    elapsed = Infinity;
    const returnFocus = document.activeElement === skip;
    skip.hidden = true;
    if (returnFocus) document.getElementById('home').focus({ preventScroll: true });
  }
  skip.addEventListener('click', endIntro);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !skip.hidden) endIntro();
  });

  function updateSoundIcon(needsGesture = false) {
    soundButton.setAttribute('aria-pressed', String(soundWanted));
    soundButton.toggleAttribute('data-resume', needsGesture);
    soundButton.title = needsGesture ? T.soundTap : soundLabels[Number(soundWanted)];
  }

  function replayIntro() {
    if (scrollProg > .025) return;
    power.set(true);
    introStart = null;
    elapsed = 0;
    skip.hidden = false;
  }

  if (audio.supported) {
    soundButton.hidden = false;
    updateSoundIcon();
    soundButton.addEventListener('click', async () => {
      soundWanted = !soundWanted;
      try { localStorage.setItem(soundPreferenceKey, soundWanted ? 'on' : 'off'); } catch {}
      updateSoundIcon();
      soundButton.disabled = true;
      try {
        const enabled = await audio.setEnabled(soundWanted);
        updateSoundIcon(soundWanted && !enabled);
        if (enabled) replayIntro();
      } catch (error) {
        console.warn('Intro audio unavailable:', error);
      } finally {
        soundButton.disabled = false;
      }
    });
    canvas.addEventListener('click', async () => {
      if (!soundWanted || !soundButton.hasAttribute('data-resume') || scrollProg > .025) return;
      try {
        const enabled = await audio.setEnabled(true);
        if (!soundWanted) return;
        updateSoundIcon(!enabled);
        if (enabled) replayIntro();
      } catch (error) {
        console.warn('Intro audio unavailable:', error);
      }
    });
  }

  const terminal = createTerminal({
    language: document.documentElement.lang,
    host: document.getElementById('hero-sticky'),
    isReady: () => {
      if (scrollProg > .6 || Number.isFinite(elapsed)) return false;
      if (!power.on) switchMonitor(true);   // any key wakes the monitor
      return true;
    },
    onKey: enter => { arrow.shownAt = -Infinity; withSound(() => audio.key(enter)); },
  });
  const vignette = createVignette(scrCanvas.width, scrCanvas.height);
  let cursorOn = true;
  let scanClock = 0;
  let scanY = 0;
  let networkAge = 0;
  let textureDelta = 0;
  const drawNetwork = createNetwork({ x: 505, y: 165, width: 505, height: 490 });
  const networkCanvas = document.createElement('canvas');
  networkCanvas.width = scrCanvas.width; networkCanvas.height = scrCanvas.height;
  const networkCtx = networkCanvas.getContext('2d');
  let silhouette;
  const degauss = createDegauss(scrCanvas);
  const power = createPower(scrCanvas);
  const arrow = { x: 0, y: 0, shownAt: -Infinity };   // hides when idle or while typing

  // Pointer actions on the model count as the gesture browsers require before playing sound.
  let waitingSound = null;
  async function withSound(play) {
    if (!soundWanted || !audio.supported) return;
    if (audio.running) return play();
    // The page may have opened below the intro, where sound was never started. On touch screens the
    // browser only allows it when the finger lifts, so the sound waits for that moment.
    waitingSound = { play, at: performance.now() };
    unlockSound();
  }
  async function unlockSound() {
    if (!waitingSound || !soundWanted) return;
    try {
      const enabled = await audio.setEnabled(true);
      updateSoundIcon(!enabled);
      const waiting = waitingSound;
      if (!enabled || !waiting) return;
      waitingSound = null;
      if (performance.now() - waiting.at < 1200) waiting.play();
    } catch (error) {
      console.warn('Sound unavailable:', error);
    }
  }
  for (const type of ['pointerup', 'touchend', 'click']) document.addEventListener(type, unlockSound);
  function switchMonitor(on) {
    if (power.on === on) return;
    power.set(on);
    if (on) degauss.start();
    withSound(() => audio.power(on));
  }
  const avatar = document.createElement('canvas');
  avatar.width = avatar.height = 320;
  const avatarCtx = avatar.getContext('2d');
  const original = new Image();
  const sleeve = new Image();
  let portraitVariants;

  function clearPortraitBackground(image) {
    // Flood from the frame edges so dark details enclosed by the portrait survive.
    const { data, width, height } = image;
    const queue = new Int32Array(width * height);
    let size = 0;
    function visit(pixel) {
      const i = pixel * 4;
      if (!data[i + 3] || Math.max(data[i], data[i + 1], data[i + 2]) > 24) return;
      data[i + 3] = 0;
      queue[size++] = pixel;
    }

    for (let x = 0; x < width; x++) {
      visit(x);
      visit((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
      visit(y * width);
      visit(y * width + width - 1);
    }
    for (let head = 0; head < size; head++) {
      const pixel = queue[head];
      const x = pixel % width;
      if (x > 0) visit(pixel - 1);
      if (x < width - 1) visit(pixel + 1);
      if (pixel >= width) visit(pixel - width);
      if (pixel < width * (height - 1)) visit(pixel + width);
    }
  }

  function makePhosphorPortrait(image, phosphor, mix) {
    const { width, height, data } = image;
    const output = document.createElement('canvas');
    output.width = width;
    output.height = height;
    const target = output.getContext('2d');
    const tinted = target.createImageData(width, height);
    tinted.data.set(data);

    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      const light = Math.min(1, (data[i] * .25 + data[i + 1] * .58 + data[i + 2] * .17) / 224);
      for (let channel = 0; channel < 3; channel++) {
        tinted.data[i + channel] = data[i + channel] * (1 - mix) + phosphor[channel] * light * mix;
      }
    }
    target.putImageData(tinted, 0, 0);
    return output;
  }

  function composePortrait() {
    if (!original.naturalWidth) return;
    avatarCtx.clearRect(0, 0, avatar.width, avatar.height);
    avatarCtx.drawImage(original, 0, 0, 320, 320);
    if (sleeve.naturalWidth) {
      // Paint just the revised sleeve over the source. The face stays from the original.
      const contour = [[111,749],[126,711],[154,679],[196,669],[237,687],[262,711],
        [292,738],[330,767],[350,803],[315,830],[261,853],[217,864],[162,862],
        [125,835],[106,797]];
      const scale = 320 / 1024;
      avatarCtx.save();
      avatarCtx.scale(scale, scale);
      avatarCtx.beginPath();
      for (const [x, y] of contour) avatarCtx.lineTo(x, y);
      avatarCtx.closePath();
      avatarCtx.clip();
      avatarCtx.drawImage(sleeve, 80, 650, 274, 229);
      avatarCtx.restore();
    }
    const image = avatarCtx.getImageData(0, 0, avatar.width, avatar.height);
    clearPortraitBackground(image);
    silhouette = createSilhouette(image);
    portraitVariants = {
      amber: makePhosphorPortrait(image, [255, 184, 72], .22),
      green: makePhosphorPortrait(image, [93, 255, 137], .82),
    };
  }
  original.onload = sleeve.onload = composePortrait;
  original.src = new URL('./crt-avatar-reference.jpg', import.meta.url).href;
  sleeve.src = new URL('./crt-sleeve.webp', import.meta.url).href;

  const berryColors = ['#61BB46', '#FDB827', '#F5821F', '#E03A3E', '#963D97', '#009DDC'];
  // A rounded shoulder, broad calyx and staggered seeds read at icon size.
  const berryCells = [
    [7,  'gg'],
    [8,  'gg'],
    [9,  'gg'],
    [4,  'gggggGGggggggg'],
    [3,  'ggggGGGGGGggggg'],
    [5,  'ggGGGGGGGGgg'],
    [3,  '111gGGGGGGg111111'],
    [2,  '22222gGGGg222222222'],
    [1,  '2222222g2222222222222'],
    [1,  '333333333333333333333'],
    [1,  '333333333333333333333'],
    [1,  '333333333333333333333'],
    [2,  '3333333333333333333'],
    [2,  '3333333333333333333'],
    [3,  '33333333333333333'],
    [4,  '444444444444444'],
    [5,  '4444444444444'],
    [6,  '44444444444'],
    [7,  '555555555'],
    [8,  '5555555'],
    [10, '555'],
  ];
  const berrySeeds = [
    [4, 8], [16, 8], [19, 9], [8, 9], [12, 9],
    [3, 11], [6, 11], [10, 11], [14, 11], [17, 11],
    [5, 13], [8, 13], [12, 13], [16, 13], [19, 13],
    [6, 15], [10, 15], [14, 15], [17, 15],
    [8, 17], [12, 17], [15, 17], [11, 19],
  ];

  function drawBerry(target, centerX, top, cell) {
    const left = Math.round(centerX - 23 * cell / 2);
    for (const [row, [start, line]] of berryCells.entries()) {
      for (const [column, color] of [...line].entries()) {
        target.fillStyle = color === 'g' ? berryColors[0] : color === 'G' ? '#2d7637' : berryColors[Number(color)];
        target.fillRect(left + (start + column) * cell, top + row * cell, cell, cell);
      }
    }

    const seedWidth = Math.max(2, Math.round(cell * .48));
    const seedHeight = Math.max(3, Math.round(cell * .78));
    for (const [column, row] of berrySeeds) {
      const x = left + column * cell + Math.floor((cell - seedWidth) / 2);
      const y = top + row * cell + Math.floor((cell - seedHeight) / 2);
      target.fillStyle = '#55263c';
      target.fillRect(x + 1, y + 1, seedWidth, seedHeight);
      target.fillStyle = '#fff1b8';
      target.fillRect(x, y, seedWidth, seedHeight);
    }
  }

  // Screen palette: amber (light theme) or green phosphor (dark theme)
  const PAL = {
    light: { bg:'#0A0800', fade0:'#0A0800', fade1:'rgba(10,8,0,0)', text:'#FFB300', dim:'rgba(255,179,0,0.72)', tint:'rgba(255, 160, 20, 0.22)', glow:'rgba(255,155,0,0.1)', nameFill:'rgba(255,140,0,0.28)', nameStroke:'#FF8C00', beam0:'rgba(255,180,0,0)', beam1:'rgba(255,200,80,0.11)', light:0xffa726, bgStart:'#0A0800' },
    dark:  { bg:'#000A00', fade0:'#000A00', fade1:'rgba(0,10,0,0)', text:'#39FF6A', dim:'rgba(57,255,106,0.78)', tint:'rgba(40, 255, 90, 0.6)', glow:'rgba(40,255,90,0.14)', nameFill:'rgba(57,255,106,0.22)', nameStroke:'#39FF6A', beam0:'rgba(57,255,106,0)', beam1:'rgba(150,255,170,0.13)', light:0x39ff6a, bgStart:'#000A00' }
  };
  const pal = () => document.documentElement.getAttribute('data-theme') === 'dark' ? PAL.dark : PAL.light;

  function drawCRTContent() {
    const W = scrCanvas.width, H = scrCanvas.height;
    const P = pal();
    const terminalElapsed = elapsed - bootDuration;
    const outputVisible = terminalElapsed >= revealAt;
    const settled = !Number.isFinite(elapsed);
    const inTerminal = settled && terminal.active;

    ctx.fillStyle = '#050503';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (elapsed < 1000) {
      const rasterHeight = H * Math.max(0, (elapsed - 620) / 380);
      ctx.beginPath();
      ctx.rect(0, (H - rasterHeight) / 2, W, rasterHeight);
      ctx.clip();
    }
    ctx.fillStyle = P.bg;
    ctx.fillRect(0, 0, W, H);
    const phosphor = ctx.createRadialGradient(W * .38, H * .45, 0, W * .38, H * .45, W * .7);
    phosphor.addColorStop(0, P.glow);
    phosphor.addColorStop(1, 'transparent');
    ctx.fillStyle = phosphor;
    ctx.fillRect(0, 0, W, H);

    if (elapsed < bootDuration) {
      drawBerry(ctx, W / 2, 85, 9);
      ctx.textAlign = 'center';
      ctx.fillStyle = P.text;
      ctx.font = '36px "Press Start 2P", monospace';
      ctx.fillText('Honeoye', W / 2, 322);
      ctx.font = '32px "Share Tech Mono", monospace';
      ctx.fillText(T.starting, W / 2, 402);
      ctx.strokeStyle = P.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(280, 442, 464, 34);
      const completed = Math.max(0, Math.min(12, Math.floor((elapsed - 1050) / 140)));
      for (let i = 0; i < completed; i++) ctx.fillRect(286 + i * 38, 448, 31, 22);
      ctx.textAlign = 'left';
    } else {
      // The network starts once the portrait has finished drawing.
      networkAge = Number.isFinite(elapsed) ? 0 : networkAge + textureDelta;
      if (silhouette && networkAge > 0 && !inTerminal) {
        networkCtx.clearRect(0, 0, W, H);
        drawNetwork(networkCtx, P.text, networkAge, scanClock);
        networkCtx.globalCompositeOperation = 'destination-out';
        networkCtx.drawImage(silhouette, 523, 170, 480, 480);
        networkCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(networkCanvas, 0, 0);
      }
      if (portraitVariants && outputVisible && !inTerminal) {
        ctx.save();
        const drawn = Math.min(480, Math.floor((terminalElapsed - revealAt) / drawDuration * 120) * 4);
        ctx.beginPath();
        ctx.rect(523, 170, 480, drawn);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        const portrait = P === PAL.dark ? portraitVariants.green : portraitVariants.amber;
        ctx.drawImage(portrait, 523, 170, 480, 480);
        ctx.restore();
        if (drawn > 0 && drawn < 480) {
          ctx.fillStyle = P.beam1;
          ctx.fillRect(523, 170 + drawn - 3, 480, 3);
        }
      }

      drawBerry(ctx, 103, 51, 5);
      ctx.font = '25px "Press Start 2P", monospace';
      ctx.fillStyle = P.text;
      ctx.fillText('Honeoye', 175, 100);
      const wordmarkWidth = ctx.measureText('Honeoye').width;
      ctx.font = '34px "Share Tech Mono", monospace';
      ctx.fillText('/ JB-Linux 1.0 LTS', 192 + wordmarkWidth, 100);
      ctx.fillStyle = P.dim;
      ctx.fillText('[ OK ] ' + T.ready, 175, 147);

      if (inTerminal) terminal.draw(ctx, P, scanClock, cursorOn);
      const typed = Math.max(0, Math.floor((terminalElapsed - typingDelay) / charDelay));
      const prompt = 'hector@honeoye:~$ ' + command.slice(0, typed);
      ctx.fillStyle = P.text;
      if (!inTerminal) ctx.fillText(prompt, 52, 231);
      if (!outputVisible && cursorOn) ctx.fillRect(55 + ctx.measureText(prompt).width, 202, 15, 28);
      if (outputVisible && !inTerminal) {
        ctx.font = '25px "Press Start 2P", monospace';
        ctx.fillText('Hector Maldonado', 52, 322);
        ctx.font = '34px "Share Tech Mono", monospace';
        T.role.forEach((line, i) => ctx.fillText(line, 52, 378 + i * 43));
        ctx.font = '29px "Share Tech Mono", monospace';
        ctx.fillStyle = P.dim;
        ctx.fillText('DevOps · Kubernetes · GitOps', 52, 490);
        ctx.fillText('AWS · Azure · GreenLake', 52, 530);
        if (settled) {
          ctx.fillStyle = P.text;
          ctx.fillText('$ ' + terminal.hint, 52, 582);
          if (cursorOn) ctx.fillRect(56 + ctx.measureText('$ ' + terminal.hint).width, 558, 13, 26);
          ctx.fillStyle = P.dim;
        }
        ctx.save();
        ctx.fillStyle = P.text;
        ctx.globalAlpha = .32 + .68 * (1 + Math.cos(scanClock * Math.PI * 2 / 1.45)) / 2;
        const labelX = 84;
        ctx.fillText(T.scroll, labelX, 632);
        const rightArrowX = labelX + ctx.measureText(T.scroll).width + 16;
        for (const x of [52, rightArrowX]) {
          ctx.fillRect(x + 7, 609, 5, 15);
          ctx.fillRect(x + 2, 620, 15, 4);
          ctx.fillRect(x + 5, 624, 9, 4);
          ctx.fillRect(x + 7, 628, 5, 4);
        }
        ctx.restore();
      }
    }

    ctx.fillStyle = 'rgba(0,0,0,.15)';
    for (let y = 4; y < H; y += 8) ctx.fillRect(0, y, W, 4);
    const beam = ctx.createLinearGradient(0, scanY - 28, 0, scanY + 28);
    beam.addColorStop(0, P.beam0);
    beam.addColorStop(.5, P.beam1);
    beam.addColorStop(1, P.beam0);
    ctx.fillStyle = beam;
    ctx.fillRect(0, scanY - 28, W, 56);
    ctx.restore();

    if (elapsed >= 300 && elapsed < 1000) {
      const line = Math.min(1, (elapsed - 300) / 360) * W;
      ctx.save();
      ctx.fillStyle = P.text;
      ctx.globalAlpha = elapsed > 670 ? 1 - (elapsed - 670) / 330 : 1;
      ctx.shadowColor = P.text;
      ctx.shadowBlur = 16;
      ctx.fillRect((W - line) / 2, H / 2, line, 3);
      ctx.restore();
    }
    if (elapsed >= 1000 && soundButton.hasAttribute('data-resume')) {
      ctx.fillStyle = P.text;
      ctx.font = '23px "Share Tech Mono", monospace';
      ctx.fillText(T.soundTap, 52, 674);
    }
    const arrowAlpha = settled ? Math.max(0, Math.min(1, (arrow.shownAt + 2.4 - time) / .4)) : 0;
    if (arrowAlpha) {
      ctx.globalAlpha = arrowAlpha;
      drawArrow(ctx, arrow.x, arrow.y, 2);
      ctx.globalAlpha = 1;
    }
    degauss.draw(ctx, textureDelta);
    power.draw(ctx, P.text, textureDelta);
    ctx.drawImage(vignette, 0, 0);
    scrTex.needsUpdate = true;
  }

  // Replace screenMesh material with the canvas texture
  const scrMat = new THREE.MeshBasicMaterial({ map: scrTex });
  const darkSlot = new THREE.MeshStandardMaterial({ color: 0x888078, roughness: 0.95 });
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xC4C1B7, roughness: 0.9 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x555154, roughness: 0.75 });

  const group = new THREE.Group();
  scene.add(group);

  // Built-in boxes: used only if the detailed model cannot be loaded.
  const simpleBody = [];
  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    simpleBody.push(m);
    return m;
  }

  // Rounded, bevelled box (cross-section rounded in XY, extruded along Z)
  function rbox(w, h, d, r, mat, x, y, z) {
    const b = Math.min(0.035, w / 8, h / 8, d / 8);
    const iw = w - 2 * b, ih = h - 2 * b;
    const rr = Math.max(0.001, Math.min(r, iw / 2 - 0.001, ih / 2 - 0.001));
    const sh = new THREE.Shape();
    sh.moveTo(-iw / 2 + rr, -ih / 2);
    sh.lineTo(iw / 2 - rr, -ih / 2);   sh.quadraticCurveTo(iw / 2, -ih / 2, iw / 2, -ih / 2 + rr);
    sh.lineTo(iw / 2, ih / 2 - rr);    sh.quadraticCurveTo(iw / 2, ih / 2, iw / 2 - rr, ih / 2);
    sh.lineTo(-iw / 2 + rr, ih / 2);   sh.quadraticCurveTo(-iw / 2, ih / 2, -iw / 2, ih / 2 - rr);
    sh.lineTo(-iw / 2, -ih / 2 + rr);  sh.quadraticCurveTo(-iw / 2, -ih / 2, -iw / 2 + rr, -ih / 2);
    const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -(d - 2 * b) / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    simpleBody.push(m);
    return m;
  }

  // MONITOR — CRT with thick front bezel, tapering toward the back (per reference photos)
  const MY = 1.85;                                   // monitor centre height
  rbox(4.0, 3.2, 1.1, 0.24, platinum, 0, MY, 0);     // front shell
  rbox(3.1, 2.55, 1.0, 0.35, platinum, 0, MY, -1.0);  // rear step 1
  rbox(2.2, 1.85, 0.7, 0.3, platinumDark, 0, MY, -1.75); // rear step 2
  rbox(3.2, 2.3, 0.15, 0.1, darkBezel, 0, MY, 0.48);  // dark bezel around the glass
  const screenGeometry = curveScreen(new THREE.PlaneGeometry(2.85, 1.93, 32, 24));
  const screenMesh = new THREE.Mesh(screenGeometry, scrMat);
  screenMesh.position.set(0, MY, 0.565);
  group.add(screenMesh);

  // Glass: diagonal soft highlight over the CRT (additive, never blocks the screen)
  const glassCv = document.createElement('canvas'); glassCv.width = glassCv.height = 256;
  const gx = glassCv.getContext('2d');
  const gg = gx.createLinearGradient(0, 0, 256, 256);
  gg.addColorStop(0.00, 'rgba(255,255,255,0.00)');
  gg.addColorStop(0.28, 'rgba(255,255,255,0.16)');
  gg.addColorStop(0.42, 'rgba(255,255,255,0.03)');
  gg.addColorStop(1.00, 'rgba(255,255,255,0.00)');
  gx.fillStyle = gg; gx.fillRect(0, 0, 256, 256);
  const glassTex = new THREE.CanvasTexture(glassCv);
  const glass = new THREE.Mesh(
    screenGeometry,
    new THREE.MeshBasicMaterial({ map: glassTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  glass.position.set(0, MY, 0.575);
  group.add(glass);

  // Amber phosphor glow spilling from the screen onto the base, keyboard and desk
  const glow = new THREE.PointLight(pal().light, 0.6, 7, 1.6);
  glow.position.set(0, MY - 0.3, 1.6);
  group.add(glow);
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x00CC44, emissive: new THREE.Color(0x00CC44), emissiveIntensity: 1.2 });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), ledMat);
  led.position.set(-1.7, MY - 1.38, 0.58);           // power light, lower-left of bezel
  group.add(led);

  // BASE (desktop "pizza box" — about as wide as the monitor)
  rbox(4.1, 0.5, 2.8, 0.1, platinum, 0, 0, 0.35);
  rbox(1.3, 0.14, 0.06, 0.05, platinumDark, 1.0, 0.04, 1.755);   // floppy bezel (right side)
  box(1.0, 0.04, 0.08, darkSlot, 1.0, 0.04, 1.76);                // floppy slot
  for (let i = 0; i < 5; i++) box(1.6, 0.02, 0.07, darkSlot, -1.15, 0.255, 0.75 + i * 0.2);

  // FLAT LOGO DECAL — parody of the 80s/90s rainbow badge: rainbow-striped strawberry + serif wordmark
  const logoCv = document.createElement('canvas'); logoCv.width = 1024; logoCv.height = 205;
  const logoTex = new THREE.CanvasTexture(logoCv);
  logoTex.anisotropy = 4;
  function drawLogo() {
    const c = logoCv.getContext('2d');
    c.clearRect(0, 0, 1024, 205);
    drawBerry(c, 115, 22, 8);
    c.fillStyle = '#4b4a47';                               // wordmark in a Garamond-style serif
    c.font = '150px "EB Garamond", Garamond, "Times New Roman", serif';
    c.textBaseline = 'alphabetic';
    c.fillText('Honeoye', 229, 148);
    logoTex.needsUpdate = true;
  }
  drawLogo();
  if (document.fonts && document.fonts.load) document.fonts.load('150px "EB Garamond"').then(drawLogo);
  const logo = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 0.29),
    new THREE.MeshStandardMaterial({ map: logoTex, transparent: true, roughness: 0.9, depthWrite: false })
  );
  logo.position.set(-1.2, 0.0, 1.792);
  // Everything fixed to the front of the computer moves with it.
  const front = new THREE.Group();
  group.add(front);
  front.add(logo);


  // DESK LEVEL: keyboard and mouse rest on the same surface as the base (base bottom = -0.25)
  const DESK = -0.25;

  // EXTENDED KEYBOARD — keys laid out on a grid that fits the body exactly
  const KB_W = 5.0, KB_D = 1.7, KB_H = 0.22;
  const kbX = 0.4, kbZ = 2.9, kbY = DESK + KB_H / 2;       // body centre
  rbox(KB_W, KB_H, KB_D, 0.08, platinum, kbX, kbY, kbZ);
  const left = kbX - KB_W / 2 + 0.125;                      // inner left edge (margin 0.125)
  const keyTopY = kbY + KB_H / 2 + 0.03;
  const rowZ = r => kbZ - 0.54 + r * 0.27;                  // 5 rows, evenly spaced, centred in the depth
  const keyMeshes = [];
  const layout = keyLayout(3.5, 1, .27);
  keyMat.map = keyMat.emissiveMap = createLegends(THREE, layout);
  for (const spec of layout) {
    const km = new THREE.Mesh(fitCap(THREE, new THREE.BoxGeometry(spec.w, 0.06, spec.d), spec), keyMat);
    km.position.set(left + (spec.pad ? 3.75 : 0) + spec.x, keyTopY, rowZ(0) + spec.z);
    km.castShadow = true;
    km.userData.key = spec;
    group.add(km);
    keyMeshes.push(km);
  }

  const { update: updateKeyboard, shade: shadeKey, press: pressKey, release: releaseKeys } = createKeyboard(keyMeshes, () => pal().light);

  // MOUSE (single button) — on the desk, just right of the keypad
  const mouseMat = new THREE.MeshStandardMaterial({ color: 0xC9C6BC, roughness: 0.82 });
  const mX = kbX + KB_W / 2 + 0.55, mY = DESK + 0.07;
  rbox(0.5, 0.14, 0.72, 0.07, mouseMat, mX, mY, kbZ);
  const mouseLine = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.01), darkSlot);
  mouseLine.position.set(mX, mY + 0.075, kbZ - 0.15);
  group.add(mouseLine);
  simpleBody.push(mouseLine);
  const cableGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(mX, mY, kbZ - 0.36),
      new THREE.Vector3(mX - 0.2, DESK + 0.03, kbZ - 0.9),
      new THREE.Vector3(2.0, DESK + 0.03, 1.6)
    ]), 16, 0.02, 6, false
  );
  const cable = new THREE.Mesh(cableGeo, darkSlot);
  group.add(cable);
  simpleBody.push(cable);

  const updateFloppy = createFloppy(THREE, front, [1390, 1460, 1565, 1810, 1920, 1980, 2280, 2360, 2660, 2735]);

  // Monitor switch, over the modelled one so it can sink when pressed.
  const powerButton = new THREE.Mesh(new THREE.BoxGeometry(.175, .135, .06), new THREE.MeshStandardMaterial({ color: 0xA6A298, roughness: .8 }));
  powerButton.position.set(1.72, MY - 1.38, .56);
  powerButton.userData.rest = .56;
  group.add(powerButton);
  const powerArea = new THREE.Mesh(new THREE.BoxGeometry(.36, .3, .2), new THREE.MeshBasicMaterial({ visible: false }));
  powerArea.position.set(1.72, MY - 1.38, .62);
  group.add(powerArea);

  // Contrast and brightness: they come with the detailed model.
  const dials = createDials(THREE, scrMat);
  dials.group.visible = false;
  group.add(dials.group);

  // The 3D mouse slides on the desk and steers the arrow on the screen.
  const mouse = new THREE.Group();
  const mouseHome = new THREE.Vector3(3.45, 0, kbZ);
  const mouseCable = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x8F8B80, roughness: .85 }));
  mouseCable.castShadow = true;
  function drawCable() {
    const x = mouseHome.x + mouse.position.x, z = mouseHome.z + mouse.position.z;
    mouseCable.geometry.dispose();
    mouseCable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, -.19, z - .38), new THREE.Vector3(x - .02, -.225, z - .62),
      new THREE.Vector3(lerp(x, 3.0, .35), -.23, lerp(z - .62, 1.4, .6)),
      new THREE.Vector3(2.75, -.23, 1.45), new THREE.Vector3(2.45, -.2, 1.62), new THREE.Vector3(2.4, -.16, 1.84),
    ]), 28, .02, 7, false);
  }

  // Detailed computer modelled in GeoMeshy. ?mac=simple keeps the original boxes for comparison.
  // Nothing is shown until the body is there, or loose parts would float in the dark.
  let bodyReady = false;
  group.visible = false;
  function useSimpleBody() {
    for (const mesh of simpleBody) mesh.visible = true;
    group.visible = bodyReady = true;
  }
  if (new URLSearchParams(location.search).get('mac') === 'simple') {
    useSimpleBody();
  } else {
    for (const mesh of simpleBody) mesh.visible = false;
    loadModel(THREE, new URL('./honeoye.glb?v=3', import.meta.url), {
      platinum: 0xA9A598, shade: 0x8F8B80, bezel: 0x15140e, slot: 0x45423b, key: 0xA9A598,
    }).then(parts => {
      for (const name of ['monitor', 'base', 'keyboard']) group.add(...parts[name]);
      mouse.add(...parts.mouse);
      group.add(mouse);
      drawCable();
      group.add(mouseCable);
      // The monitor stands on its tilt plate; its switch sits in the lip under the screen.
      const lift = .35;
      for (const part of [screenMesh, glass, glow, led]) part.position.y += lift;
      powerButton.position.set(1.62, .54, powerButton.userData.rest = .575);
      powerButton.scale.set(1.25, .7, 1);
      powerArea.position.set(1.62, .54, .6);
      powerButton.material.color.setHex(0x9A968A);
      const symbol = document.createElement('canvas');
      symbol.width = symbol.height = 64;
      drawDialIcon(symbol.getContext('2d'), 'power');
      const label = new THREE.Mesh(new THREE.PlaneGeometry(.075 / 1.25, .075 / .7),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(symbol), transparent: true, depthWrite: false }));
      label.position.z = .032;
      powerButton.add(label);
      const gap = new THREE.Mesh(new THREE.PlaneGeometry(.236, .111), new THREE.MeshBasicMaterial({ color: 0x35332c }));
      gap.position.set(1.62, .54, .574);
      group.add(gap);
      for (const mesh of keyMeshes) {
        mesh.geometry = fitCap(THREE, parts.cap[0].geometry, mesh.userData.key, { w: .2, d: .21 });
        shadeKey(mesh, 0x9E9A8E);
      }
      screenMesh.position.z = .53;
      glass.position.z = .54;
      led.position.set(1.62, led.position.y, .62);
      led.scale.set(1.5, .45, .3);
      dials.group.visible = true;
      // Front of the computer: bowed, so the badge is bent to follow it.
      front.position.set(0, .07, -1);
      updateFloppy.lamp.position.set(1.68, .04, 1.735);
      const badge = new THREE.PlaneGeometry(1.45 * .72, .29 * .72, 16, 1).translate(-1.36, -.125, 0);
      const spot = badge.attributes.position;
      for (let i = 0; i < spot.count; i++) spot.setZ(i, 1.746 + .09 * (1 - (spot.getX(i) / 2.05) ** 2));
      logo.geometry = badge;
      logo.position.set(0, 0, 0);
      // Small berries on the monitor and on the keyboard bar.
      const berry = new THREE.PlaneGeometry(.18, .172);
      const corner = berry.attributes.uv;
      for (let i = 0; i < corner.count; i++) corner.setX(i, corner.getX(i) * 215 / 1024);
      const onMonitor = new THREE.Mesh(berry, logo.material);
      onMonitor.position.set(-1.62, led.position.y, .625);
      const onKeyboard = new THREE.Mesh(berry, logo.material);
      onKeyboard.position.set(-1.75, .0365, kbZ - .92);
      onKeyboard.rotation.x = -Math.PI / 2;
      group.add(onMonitor, onKeyboard);
      group.visible = bodyReady = true;
    }).catch(error => {
      console.warn('Detailed model unavailable:', error);
      useSimpleBody();
    });
  }

  group.position.set(0, -1.55, 0);

  // GROUND
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.18 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.55 + DESK;   // desk = bottom of the base
  ground.receiveShadow = true;
  scene.add(ground);

  // SCROLL + MOUSE ANIMATION
  const heroContainer = document.getElementById('hero-container');
  const scrollHint    = document.getElementById('scroll-hint');

  let pull = playIntro ? 1 : 0;   // 1 = camera pulled back to show the boot disk
  let scrollProg = 0, mouseX = 0, mouseY = 0, lerpMX = 0, lerpMY = 0, time = 0;
  let frame = null;
  let lastFrame = null;
  let lastTexture = -Infinity;

  function updateScroll() {
    const heroH = Math.max(1, heroContainer.offsetHeight - window.innerHeight);
    scrollProg = Math.max(0, Math.min(1, window.scrollY / heroH));
  }
  window.addEventListener('scroll', updateScroll, { passive: true });

  document.addEventListener('mousemove', e => {
    mouseX = (e.clientX / window.innerWidth  - 0.5) * 2;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  function smoothstep(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  // Keep the command buttons just below the glass, inside the window.
  function placeCommands() {
    const distance = Math.max(1.93 / .84, 2.85 / (camera.aspect * .96));
    const below = window.innerHeight * (.5 + (.965 + .06) / distance);
    terminal.place(Math.round(below + 10));
    const glassHeight = window.innerHeight * 1.93 / distance;
    const glassWidth = glassHeight * 2.85 / 1.93;
    const row = below - glassHeight + glassHeight * 568 / 694;
    // The terminal fills the glass once it is open, so the whole picture accepts the tap.
    const tall = terminal.active ? glassHeight * .8 : 44;
    terminal.placeField(Math.round((window.innerWidth - glassWidth) / 2), Math.round(terminal.active ? below - tall : row - 22),
      Math.round(glassWidth * (terminal.active ? 1 : .5)), Math.round(tall));
  }
  function lerp(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }
  let bgEnd = '#F0C8A8';
  function readBg(){ const v = getComputedStyle(document.documentElement).getPropertyValue('--peach').trim(); if (/^#[0-9a-fA-F]{6}$/.test(v)) bgEnd = v; }
  readBg(); window.addEventListener('themechange', () => { readBg(); glow.color.setHex(pal().light); degauss.start(); });
  function lerpColor(c1, c2, t) {
    const h = s => [parseInt(s.slice(1,3),16), parseInt(s.slice(3,5),16), parseInt(s.slice(5,7),16)];
    const [r1,g1,b1]=h(c1), [r2,g2,b2]=h(c2);
    return new THREE.Color(lerp(r1,r2,t)/255, lerp(g1,g2,t)/255, lerp(b1,b2,t)/255);
  }

  // ── POINTER ON THE MODEL: keys, monitor switch and mouse ──
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const desk = new THREE.Plane();
  const deskPoint = new THREE.Vector3();
  let drag = null;
  const KEY_TEXT = { Space: ' ', Enter: 'Enter', NumpadEnter: 'Enter', Backspace: 'Backspace', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/',
    Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', NumpadDecimal: '.', NumpadAdd: '+',
    NumpadSubtract: '-', NumpadMultiply: '*', NumpadDivide: '/', NumpadEqual: '=' };
  const keyText = code => KEY_TEXT[code] || code.match(/^(?:Key|Digit|Numpad)([A-Z0-9])$/)?.[1].toLowerCase() || '';

  function aim(event) {
    const box = canvas.getBoundingClientRect();
    pointer.set((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2);
    ray.setFromCamera(pointer, camera);
  }
  function pick(event) {
    if (Number.isFinite(elapsed) || scrollProg > .95) return null;
    aim(event);
    const hit = ray.intersectObjects([powerArea, ...(dials.group.visible ? dials.areas : []), screenMesh, ...keyMeshes, ...mouse.children], false)[0]?.object;
    if (!hit) return null;
    if (hit === powerArea) return { kind: 'power' };
    if (hit.userData.dial) return { kind: 'dial', dial: hit.userData.dial };
    if (hit === screenMesh) return power.on ? null : { kind: 'wake' };
    return hit.parent === mouse ? { kind: 'mouse' } : { kind: 'key', mesh: hit };
  }
  function pointOnDesk(event) {
    aim(event);
    desk.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, group.position.y - .16, 0));
    return ray.ray.intersectPlane(desk, deskPoint) ? group.worldToLocal(deskPoint.clone()) : null;
  }
  function moveMouse(x, z) {
    const range = { left: 3.24, right: camera.aspect < .8 ? 3.75 : 4.2, far: kbZ - .6, near: kbZ + .3 };
    x = Math.max(range.left, Math.min(range.right, x));
    z = Math.max(range.far, Math.min(range.near, z));
    mouse.position.set(x - mouseHome.x, 0, z - mouseHome.z);
    arrow.x = 24 + (x - range.left) / (range.right - range.left) * (scrCanvas.width - 75);
    arrow.y = 24 + (z - range.far) / (range.near - range.far) * (scrCanvas.height - 90);
    arrow.shownAt = time;
    drawCable();
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button) return;
    const target = pick(event);
    if (!target) return;
    if (target.kind === 'key') {
      const text = keyText(pressKey(target.mesh));
      if (!power.on) switchMonitor(true);
      else if (text) terminal.type(text, true);
      arrow.shownAt = -Infinity;
      withSound(() => audio.key(text === 'Enter'));
    } else if (target.kind === 'dial') {
      drag = { id: event.pointerId, dial: target.dial, from: dials.values[target.dial], x: event.clientX, y: event.clientY };
      canvas.style.cursor = 'ew-resize';
    } else if (target.kind === 'mouse') {
      const start = pointOnDesk(event);
      if (!start) return;
      drag = { id: event.pointerId, dx: mouseHome.x + mouse.position.x - start.x, dz: mouseHome.z + mouse.position.z - start.z,
        x: event.clientX, y: event.clientY, moved: false };
      canvas.style.cursor = 'none';   // the arrow on the screen takes over
      if (Number.isFinite(arrow.shownAt)) arrow.shownAt = time;
    } else {
      if (target.kind === 'power') {
        powerButton.position.z = powerButton.userData.rest - .03;
        powerButton.userData.pressedAt = performance.now();
      }
      switchMonitor(target.kind === 'wake' || !power.on);
    }
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag) {
      if (event.pointerId !== drag.id) return;
      if (drag.dial) {
        if (dials.set(drag.dial, drag.from + (event.clientX - drag.x) / 110)) withSound(audio.notch);
        return;
      }
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 4) drag.moved = true;
      const point = drag.moved && pointOnDesk(event);
      if (point) moveMouse(point.x + drag.dx, point.z + drag.dz);
    } else if (event.pointerType === 'mouse') {
      const kind = pick(event)?.kind;
      canvas.style.cursor = kind === 'mouse' ? 'grab' : kind === 'dial' ? 'ew-resize' : kind ? 'pointer' : '';
    }
  });
  function endPointer(event) {
    releaseKeys();
    const held = performance.now() - (powerButton.userData.pressedAt || 0);
    setTimeout(() => { powerButton.position.z = powerButton.userData.rest; }, Math.max(0, 150 - held));
    if (!drag || event.pointerId !== drag.id) return;
    if (drag.dial) {
      drag = null;
      canvas.style.cursor = '';
      return;
    }
    if (!drag.moved && event.type === 'pointerup') {
      withSound(audio.click);
      if (Number.isFinite(arrow.shownAt) && power.on) terminal.clickAt(arrow.x, arrow.y);
    }
    drag = null;
    canvas.style.cursor = event.pointerType === 'mouse' ? 'grab' : '';
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  // Double click puts a wheel back to its factory setting.
  canvas.addEventListener('dblclick', event => {
    const target = pick(event);
    if (target?.kind === 'dial') dials.set(target.dial, 0);
  });
  // On touch screens the page must not scroll while the mouse or a wheel is being dragged.
  canvas.addEventListener('touchstart', event => {
    if (event.touches.length === 1 && ['mouse', 'dial'].includes(pick(event.touches[0])?.kind)) event.preventDefault();
  }, { passive: false });

  function animate(now) {
    frame = requestAnimationFrame(animate);
    const delta = lastFrame === null ? 0 : Math.min(now - lastFrame, 50) / 1000;
    time += delta;
    lastFrame = now;
    if (Number.isFinite(elapsed) && bodyReady) {
      if (introStart === null) {
        introStart = now;
        if (scrollProg <= .025) audio.start();
      }
      elapsed = now - introStart;
      if (scrollProg > .025) {
        endIntro();
      } else {
        if (elapsed >= bootDuration + revealAt + drawDuration) endIntro();
      }
    }
    if (now - lastTexture >= 1000 / 30) {
      textureDelta = time - scanClock;
      scanClock = time;
      scanY = (time * 360) % (scrCanvas.height + 56);
      cursorOn = Math.floor(time / .6) % 2 === 0;
      drawCRTContent();
      lastTexture = now;
      const usable = scrollProg <= .025 && !Number.isFinite(elapsed);
      terminal.show(usable);
      if (usable) placeCommands();
    }

    const pA = Math.min(1, scrollProg / 0.45);
    const pB = Math.max(0, (scrollProg - 0.45) / 0.55);

    lerpMX = lerp(lerpMX, mouseX, 0.05);
    lerpMY = lerp(lerpMY, mouseY, 0.05);

    const p1 = Math.min(1, scrollProg / 0.4);   // fase 1: primeros 60% scroll
    const p2 = Math.max(0, (scrollProg - 0.) / 0.3); // fase 2: últimos 40%
    // Aspect-aware framing: on tall (phone/tablet) screens pull the camera back so the CRT
    // fills the width at the start and the whole Mac (keyboard + mouse) fits at the end.
    const asp = camera.aspect;
    const visibleSpan = Math.max(1.93 / .84, 2.85 / (asp * .96));
    const zStart = .565 + visibleSpan / (2 * Math.tan(THREE.MathUtils.degToRad(14)));
    const zEnd   = Math.max(11.5, 8.0 / (2 * Math.tan(THREE.MathUtils.degToRad(21)) * asp));
    const portrait = Math.max(0, Math.min(1, (1.3 - asp) / 0.5));   // 0 on desktop → 1 on phones
    camera.position.z = lerp(zStart, zEnd, p1);
    const startY = screenMesh.position.y + group.position.y + .06;
    camera.position.y = lerp(startY, 2.6, p1);   // ends above the desk, so the key legends can be read
    camera.position.x = lerp(0, -0.5 * portrait, p1);              // the rotated keyboard swings left: re-centre
    let lookY = lerp(startY, 0, p1);
    // Intro: start further back while the disk goes in, then move up to the glass.
    const pullTarget = Number.isFinite(elapsed) ? 1 - smoothstep((elapsed - 1200) / 1000) : 0;
    pull += (pullTarget - pull) * Math.min(1, delta * 14);
    const back = pull * (1 - p1);
    camera.position.z += (zStart - .565) * .95 * back;
    camera.position.y += .35 * back;
    lookY -= .75 * back;
    updateFloppy(elapsed);
    camera.lookAt(camera.position.x, lookY, 0);
    camera.fov = lerp(28, 42, p1);
    camera.updateProjectionMatrix();
    glassTex.offset.set(-lerpMX * .1, lerpMY * .07);
    group.rotation.y = lerp(0, -0.48, p2) - .3 * back + lerpMX * .08 * p1; // tilt solo en fase 2

    updateKeyboard(scrollProg, delta);

    group.position.y = -1.55 + Math.sin(time * 1.1) * lerp(0.06, 0.02, pA);

    ledMat.emissiveIntensity = power.on ? 0.9 + Math.sin(time * 2.5) * 0.3 : 0;
    ledMat.color.setHex(power.on ? 0x00CC44 : 0x1c2a1f);
    glow.intensity = (0.55 + Math.sin(time * 7.3) * 0.04 + Math.sin(time * 2.1) * 0.05) * (1 - pA * 0.55) * power.level * (1 + dials.values.brightness * .6);
    dials.follow(power.level);

    scene.background = lerpColor(pal().bgStart, bgEnd, pA);

    canvas.style.opacity     = Math.max(0, 1 - pB);
    scrollHint.style.opacity = Math.max(0, 1 - scrollProg * 6);
    scrollHint.style.visibility = 'hidden'; // The terminal supplies the scroll hint.

    soundButton.hidden = !audio.supported || scrollProg > .95;   // reachable while the computer can be used
    renderer.render(scene, camera);
  }
  skip.hidden = !playIntro;
  drawCRTContent();
  document.fonts.ready.then(drawCRTContent);
  document.documentElement.classList.add('has-3d');
  document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  updateScroll();
  frame = requestAnimationFrame(animate);
  if (audio.supported && soundWanted && scrollProg <= .025) {
    audio.setEnabled(true, { automatic: true }).then(enabled => {
      if (!soundWanted || soundButton.disabled) return;
      updateSoundIcon(!enabled);
      if (enabled && Number.isFinite(elapsed)) replayIntro();
    }).catch(error => {
      if (soundWanted && !soundButton.disabled) updateSoundIcon(true);
      console.warn('Intro audio unavailable:', error);
    });
  }

  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      if (frame === null) frame = requestAnimationFrame(animate);
    } else if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
      lastFrame = null;
    }
  });
  observer.observe(heroContainer);

  window.addEventListener('resize', () => {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    updateScroll();
  });
})();
