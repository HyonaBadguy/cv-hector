// Interactive terminal drawn on the CRT. Every answer repeats facts already published on this page.

const EN = {
  hintKeys: 'type "help" to explore', hintTouch: 'tap here, type "help"',
  unknown: name => [`${name}: command not found`, 'Type "help" to see the commands.'],
  field: 'Terminal: type help to see the commands',
  open: 'Open section',
  commands: {
    help: ['whoami       back to the profile', 'skills       tools I work with', 'projects     selected work', 'experience   where I have worked',
      'education    degrees and certification', 'contact      how to reach me', 'cv           download the PDF', 'theme        amber / green', 'clear        clean the screen'],
    skills: ['cloud     Azure AKS, AWS, HPE GreenLake', 'platform  Kubernetes, Helm, Istio, NGINX, Docker', 'delivery  Terraform, ArgoCD, GitHub Actions, OPA',
      'observe   Prometheus, Grafana', 'data      Python, SQL, Airflow, Spark, Cosmos DB'],
    projects: ['Enterprise GitOps Pipeline', '  ArgoCD, Azure AKS, Prometheus', '  Automatic rollback in under 30 seconds.', 'GreenLake Test-Drive Platform',
      '  HPE GreenLake, Airflow, Spark', '  About 30 environments delivered.'],
    experience: ['2025-now   TechConsulting', '           Cloud Engineer Consultant', '2022-2024  Hewlett Packard Enterprise', '           Cloud Engineer Consultant',
      '           (official title: Technical Support Level 2)', '2015-2018  HP Inc.', '           Technical Support Specialist'],
    education: ["Master's, Quality System Engineering", '  Concordia University, Montreal', 'Graduate, Computer Engineering', '  Universidad de Guadalajara', 'Data Engineer Associate, DataCamp (2025)'],
    contact: ['email     queagusticidad@hotmail.com', 'github    github.com/HyonaBadguy', 'datacamp  datacamp.com/portfolio/HectorMaldonado'],
    cv: ['Downloading cv-hector-maldonado.pdf'],
    theme: ['Phosphor changed.'],
    sudo: ['[sudo] permission granted.', 'Good choice. Here is how to reach me:'],
  },
  aliases: { ls: 'help', about: 'whoami', profile: 'whoami', exit: 'whoami', resume: 'cv', work: 'experience', certifications: 'education' },
};
const ES = {
  hintKeys: 'escribe "ayuda" para explorar', hintTouch: 'toca aquí: "ayuda"',
  unknown: name => [`${name}: comando no encontrado`, 'Escribe "ayuda" para ver los comandos.'],
  field: 'Terminal: escribe ayuda para ver los comandos',
  open: 'Abrir sección',
  commands: {
    help: ['whoami        volver al perfil', 'habilidades   herramientas que uso', 'proyectos     trabajo seleccionado', 'experiencia   dónde he trabajado',
      'educacion     títulos y certificación', 'contacto      cómo localizarme', 'cv            descargar el PDF (en inglés)', 'tema          ámbar / verde', 'limpiar       limpiar la pantalla'],
    skills: ['nube        Azure AKS, AWS, HPE GreenLake', 'plataforma  Kubernetes, Helm, Istio, NGINX, Docker', 'entrega     Terraform, ArgoCD, GitHub Actions, OPA',
      'monitoreo   Prometheus, Grafana', 'datos       Python, SQL, Airflow, Spark, Cosmos DB'],
    projects: ['Pipeline GitOps empresarial', '  ArgoCD, Azure AKS, Prometheus', '  Reversión automática en menos de 30 segundos.', 'Plataforma de Test-Drive en GreenLake',
      '  HPE GreenLake, Airflow, Spark', '  Unos 30 entornos entregados.'],
    experience: ['2025-hoy   TechConsulting', '           Cloud Engineer Consultant', '2022-2024  Hewlett Packard Enterprise', '           Cloud Engineer Consultant',
      '           (título oficial: Technical Support Level 2)', '2015-2018  HP Inc.', '           Especialista de Soporte Técnico'],
    education: ['Maestría, Ingeniería de Sistemas de Calidad', '  Concordia University, Montreal', 'Licenciatura, Ingeniería en Computación', '  Universidad de Guadalajara', 'Data Engineer Associate, DataCamp (2025)'],
    contact: ['correo    queagusticidad@hotmail.com', 'github    github.com/HyonaBadguy', 'datacamp  datacamp.com/portfolio/HectorMaldonado'],
    cv: ['Descargando cv-hector-maldonado.pdf'],
    theme: ['Fósforo cambiado.'],
    sudo: ['[sudo] permiso concedido.', 'Buena decisión. Así me localizas:'],
  },
  aliases: { ayuda: 'help', habilidades: 'skills', proyectos: 'projects', experiencia: 'experience', educacion: 'education', contacto: 'contact', tema: 'theme',
    limpiar: 'clear', ls: 'help', perfil: 'whoami', salir: 'whoami', exit: 'whoami', certificaciones: 'education' },
};
const SECTIONS = { projects: '#projects', experience: '#experience', education: '#education', contact: '#contact', sudo: '#contact', skills: '#experience' };
const PROMPT = 'hector@honeoye:~$ ';
const ROWS = 13;

export function createTerminal({ language, host, isReady, onKey }) {
  const L = language === 'es' ? ES : EN;
  const touch = matchMedia('(hover: none)').matches;
  let active = false;
  let buffer = '';
  let lines = [];      // { text, prompt }
  let pending = [];    // lines still to be printed
  let nextLineAt = 0;

  const bar = document.createElement('div');
  bar.className = 'crt-commands';
  bar.hidden = true;
  const link = document.createElement('a');
  link.hidden = true;
  link.textContent = L.open + ' ↓';
  bar.append(link);
  // The canvas is hidden from assistive technology, so answers are also announced here.
  const live = document.createElement('div');
  live.className = 'crt-live';
  live.setAttribute('aria-live', 'polite');
  host.append(bar, live);

  // Phones have no physical keyboard: an invisible field over the hint line opens the on-screen one.
  let field;
  if (touch) {
    const form = document.createElement('form');
    form.className = 'crt-field';
    form.hidden = true;
    field = document.createElement('input');
    field.type = 'text';
    field.maxLength = 36;
    field.autocomplete = 'off';
    field.autocapitalize = 'none';
    field.spellcheck = false;
    field.enterKeyHint = 'go';
    field.setAttribute('aria-label', L.field);
    field.addEventListener('focus', () => { active = true; });
    field.addEventListener('input', () => { buffer = field.value; active = true; onKey(false); });
    form.addEventListener('submit', event => {
      event.preventDefault();
      const command = field.value;
      field.value = buffer = '';
      if (!command.trim()) return;
      run(command);
      onKey(true);
    });
    form.append(field);
    host.append(form);
  }

  function run(raw) {
    const typed = raw.trim();
    const word = typed.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/)[0];
    const name = Object.hasOwn(L.aliases, word) ? L.aliases[word] : word;
    // Finish whatever was still printing before the new command.
    lines.push(...pending);
    pending = [];
    active = true;
    link.hidden = true;
    if (name === 'whoami' || name === 'clear') {
      lines = [];
      active = name === 'clear';
      return;
    }
    lines.push({ text: PROMPT + typed, prompt: true });
    if (!word) return;
    let output = Object.hasOwn(L.commands, name) ? L.commands[name] : L.unknown(typed.split(/\s+/)[0].slice(0, 24));
    if (name === 'sudo') output = [...output, ...L.commands.contact];
    pending = output.map(text => ({ text }));
    pending.push({ text: '' });
    live.textContent = output.join('. ');
    if (SECTIONS[name]) {
      link.href = SECTIONS[name];
      link.hidden = false;
    }
    if (name === 'cv') document.querySelector('.nav-download')?.click();
    if (name === 'theme') document.getElementById('theme-toggle')?.click();
  }

  document.addEventListener('keydown', event => {
    if (!isReady() || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (type(event.key)) event.preventDefault();
  });

  // Returns true when the terminal used the key. Enter and Space keep working on links and buttons.
  function type(key, silent = false) {
    if (key === 'Escape') {
      if (buffer) buffer = '';
      else if (active) run('whoami');
      return false;
    }
    if (key === 'Enter') {
      if (!buffer) return false;
      const command = buffer;
      buffer = '';
      run(command);
    } else if (key === 'Backspace') {
      if (!buffer) return false;
      buffer = buffer.slice(0, -1);
    } else if (key.length === 1 && (key !== ' ' || buffer)) {
      if (buffer.length < 36) buffer += key;
      active = true;
    } else {
      return false;
    }
    if (!silent) onKey(key === 'Enter');
    return true;
  }

  return {
    hint: touch ? L.hintTouch : L.hintKeys,
    get active() { return active; },
    type,
    // Click of the on-screen arrow: the hint opens the help, and a listed command runs.
    clickAt(x, y) {
      if (!active) {
        if (x < 500 && y > 545 && y < 600) run(language === 'es' ? 'ayuda' : 'help');
        return;
      }
      const line = lines.slice(-(ROWS - 1))[Math.floor((y - 206 + 27) / 35)];
      const word = line && !line.prompt && !line.text.startsWith(' ') ? line.text.split(/\s+/)[0] : '';
      const name = Object.hasOwn(L.aliases, word) ? L.aliases[word] : word;
      if (word && (Object.hasOwn(L.commands, name) || name === 'whoami' || name === 'clear')) {
        buffer = '';
        run(word);
      }
    },
    show(visible) {
      if (bar.hidden === visible) bar.hidden = !visible;
      if (field && field.form.hidden === visible) field.form.hidden = !visible;
    },
    place(top) {
      const limit = window.innerHeight - bar.offsetHeight - 6;
      const next = Math.min(top, limit) + 'px';
      if (bar.style.top !== next) bar.style.top = next;
    },
    // Rows of the glass, in window pixels, where the visitor taps to type.
    placeField(left, top, width, height) {
      if (field) field.form.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
    },
    draw(ctx, palette, time, cursorOn) {
      if (pending.length && time >= nextLineAt) {
        lines.push(pending.shift());
        nextLineAt = time + .045;
      }
      const shown = lines.slice(-(ROWS - 1));
      ctx.font = '30px "Share Tech Mono", monospace';
      let y = 206;
      for (const line of shown) {
        ctx.fillStyle = line.prompt ? palette.text : palette.dim;
        ctx.fillText(line.text, 52, y);
        y += 35;
      }
      if (!pending.length) {
        ctx.fillStyle = palette.text;
        ctx.fillText(PROMPT + buffer, 52, y);
        if (cursorOn) ctx.fillRect(55 + ctx.measureText(PROMPT + buffer).width, y - 25, 14, 27);
      }
    },
  };
}
