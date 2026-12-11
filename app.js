const $ = id => document.getElementById(id);
const code = $('code'), out = $('out'), runBtn = $('run'), stopBtn = $('stop'), canvas = $('canvas'),
      prevBtn = $('prev'), nextBtn = $('next'), exNum = $('exNum'), mazeCv = $('maze'), tlayer = $('tlayer'), drawLabel = $('drawLabel');
const BLOCK = 50;
const MAX_EXERCISES = 4;
const MAZES = {
  3: ['#########',
      '#S......#',
      '#######.#',
      '#.......#',
      '#.#######',
      '#......G#',
      '#########'],
  4: ['###########',
      '#S..#.....#',
      '#.###.###.#',
      '#.#.....#.#',
      '#.#.#####.#',
      '#.......#G#',
      '###########']
};
const keyFor = k => 'turtle-clase-ej-' + k;
let n = 1;
let board = { W: 600, H: 400 };

function mazeInfo(k) {
  const grid = MAZES[k];
  if (!grid) return null;
  const rows = grid.length, cols = grid[0].length;
  const find = ch => {
    for (let r = 0; r < rows; r++) {
      const c = grid[r].indexOf(ch);
      if (c >= 0) return { c, r, x: (c - (cols - 1) / 2) * BLOCK, y: ((rows - 1) / 2 - r) * BLOCK };
    }
  };
  return { grid, rows, cols, w: cols * BLOCK, h: rows * BLOCK, start: find('S'), goal: find('G') };
}

function starterFor(k) {
  const m = mazeInfo(k);
  let s = 'import turtle\n\nt = turtle.Turtle()\n';
  if (m) s += '\n# Ir al inicio del laberinto sin dibujar\nt.penup()\nt.goto(' + m.start.x + ', ' + m.start.y + ')\nt.pendown()\n';
  return s + '\n';
}

function drawMaze() {
  const m = mazeInfo(n);
  const W = Math.max(300, Math.floor(canvas.clientWidth)), H = Math.floor(canvas.clientHeight);
  board = { W, H };
  const dpr = window.devicePixelRatio || 1;
  mazeCv.width = W * dpr; mazeCv.height = H * dpr;
  mazeCv.style.width = W + 'px'; mazeCv.style.height = H + 'px';
  tlayer.style.width = W + 'px'; tlayer.style.height = H + 'px';
  const ctx = mazeCv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  if (!m) return;
  const ox = Math.round(W / 2 - m.w / 2), oy = Math.round(H / 2 - m.h / 2);
  ctx.fillStyle = '#2c4a40';
  m.grid.forEach((row, r) => {
    for (let c = 0; c < m.cols; c++) if (row[c] === '#') ctx.fillRect(ox + c * BLOCK, oy + r * BLOCK, BLOCK, BLOCK);
  });
  [[m.start, 'rgba(31,122,92,0.28)', 'Inicio'], [m.goal, 'rgba(230,160,30,0.45)', 'Meta']].forEach(([p, color, text]) => {
    ctx.fillStyle = color;
    ctx.fillRect(ox + p.c * BLOCK, oy + p.r * BLOCK, BLOCK, BLOCK);
    ctx.fillStyle = '#17231f';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, ox + p.c * BLOCK + BLOCK / 2, oy + p.r * BLOCK + BLOCK - 9);
  });
}

function loadExercise(k) {
  n = Math.min(MAX_EXERCISES, Math.max(1, k));
  const m = mazeInfo(n);
  let saved = null;
  try { saved = localStorage.getItem(keyFor(n)); } catch (e) {}
  code.value = saved !== null ? saved : starterFor(n);
  exNum.textContent = 'Ejercicio ' + n;
  prevBtn.disabled = n === 1;
  nextBtn.disabled = n === MAX_EXERCISES;
  out.className = ''; out.textContent = '';
  tlayer.innerHTML = '';
  canvas.classList.toggle('maze', !!m);
  canvas.style.height = (m ? Math.max(360, m.h + 20) : 320) + 'px';
  canvas.style.minWidth = m ? (m.w + 20) + 'px' : '';
  drawLabel.textContent = m
    ? 'Dibujo. Cada bloque mide ' + BLOCK + '. Inicio en (' + m.start.x + ', ' + m.start.y + '), meta en (' + m.goal.x + ', ' + m.goal.y + ').'
    : 'Dibujo';
  drawMaze();
  try { localStorage.setItem('turtle-clase-actual', String(n)); } catch (e) {}
}

let startN = 1;
try { startN = parseInt(localStorage.getItem('turtle-clase-actual'), 10) || 1; } catch (e) {}
loadExercise(startN);
code.addEventListener('input', () => { try { localStorage.setItem(keyFor(n), code.value); } catch (e) {} });

code.addEventListener('keydown', e => {
  if (e.key === 'Tab') {
    e.preventDefault();
    code.setRangeText('    ', code.selectionStart, code.selectionEnd, 'end');
  } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    run();
  } else if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const pos = code.selectionStart;
    const before = code.value.slice(0, pos);
    const line = before.slice(before.lastIndexOf('\n') + 1);
    let indent = line.match(/^ */)[0];
    if (/:\s*$/.test(line)) indent += '    ';
    code.setRangeText('\n' + indent, pos, code.selectionEnd, 'end');
    code.dispatchEvent(new Event('input'));
  }
});

function builtinRead(x) {
  if (Sk.builtinFiles === undefined || Sk.builtinFiles['files'][x] === undefined) {
    throw 'No se encontró el módulo: ' + x;
  }
  return Sk.builtinFiles['files'][x];
}

let running = false, stopped = false;
function setRunning(v) {
  running = v;
  runBtn.disabled = v;
  stopBtn.disabled = !v;
  nextBtn.disabled = v || n === MAX_EXERCISES;
  prevBtn.disabled = v || n === 1;
}

async function run() {
  if (running) return;
  out.className = '';
  out.textContent = '';
  if (typeof Sk === 'undefined') {
    out.className = 'err';
    out.textContent = 'No se pudo cargar el intérprete de Python. Revisa tu conexión y recarga la página.';
    return;
  }
  tlayer.innerHTML = '';
  drawMaze();
  stopped = false;
  setRunning(true);
  Sk.configure({
    output: t => { out.textContent += t; },
    read: builtinRead,
    __future__: Sk.python3,
    execLimit: 120000,
    yieldLimit: 100
  });
  (Sk.TurtleGraphics || (Sk.TurtleGraphics = {})).target = 'tlayer';
  Sk.TurtleGraphics.width = board.W;
  Sk.TurtleGraphics.height = board.H;
  try {
    await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody('<stdin>', false, code.value, true));
  } catch (e) {
    out.className = stopped ? '' : 'err';
    out.textContent += stopped ? '\nEjecución detenida.' : '\n' + e.toString();
  }
  setRunning(false);
}

runBtn.addEventListener('click', run);
prevBtn.addEventListener('click', () => { if (!running) loadExercise(n - 1); });
nextBtn.addEventListener('click', () => { if (!running) loadExercise(n + 1); });
window.addEventListener('resize', () => { if (!running) drawMaze(); });
stopBtn.addEventListener('click', () => {
  stopped = true;
  Sk.execLimit = 1;
});
