// Estat centralitzat de la interfície
const state = {
  mode: 'select', // 'select' | 'draw'
  selectedItem: null,
  contextItem: null,
  isDraggingItem: false,
  dragOffset: { x: 0, y: 0 },
  isDrawing: false,
  drawStart: { x: 0, y: 0 },
  cursorCoords: { x: 0, y: 0 },
  zoom: 1,
  topZIndex: 10
};

// Referències al DOM
const boardViewport = document.querySelector('.board-viewport');
const board = document.getElementById('planogram-board');
const canvas = document.getElementById('zones-canvas');
const ctx = canvas.getContext('2d');
const statusBar = document.getElementById('status-bar');
const contextMenu = document.getElementById('context-menu');

const btnSelect = document.getElementById('btn-mode-select');
const btnDraw = document.getElementById('btn-mode-draw');
const btnClear = document.getElementById('btn-clear-canvas');
const btnSave = document.getElementById('btn-save');
const btnExport = document.getElementById('btn-export');

// Ajust inicial de resolució del canvas
function resizeCanvas() {
  canvas.width = board.clientWidth;
  canvas.height = board.clientHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// --- PAS 1: Coordenades relatives (ajustades al zoom) i monitoratge ---
board.addEventListener('pointermove', (e) => {
  state.cursorCoords = getBoardCoords(e);
  console.log(`Cursor coords: x= ${state.cursorCoords.x}, y= ${state.cursorCoords.y}`);
});

  // TODO: Retornar { x, y } arrodonits relatius a #planogram-board tenint en compte state.zoom
 function getBoardCoords(e) {
  const boardRect = board.getBoundingClientRect();

  const x = Math.round((e.clientX - boardRect.left) / state.zoom);
  const y = Math.round((e.clientY - boardRect.top) / state.zoom);

  return { x, y };
}



// TODO: Actualitzar state.cursorCoords en moure el punter pel tauler

// --- PAS 2: Drag & Drop des del catàleg ---
// TODO: Configurar dragstart a .catalog-item, dragover / drop a board i createPlacedItem(data, x, y)
// 1. سحب العنصر
document.querySelectorAll('.catalog-item').forEach(item => {
  item.addEventListener('dragstart', e => {
    e.dataTransfer.setData('text/plain', JSON.stringify({
      name: item.textContent,
      type: item.dataset.type,
      color: item.dataset.color
    }));
  });
});

// 2. السماح بالإسقاط
board.addEventListener('dragover', e => {
  e.preventDefault();
});

// 3. إسقاط العنصر
board.addEventListener('drop', e => {
  e.preventDefault();

  const data = JSON.parse(e.dataTransfer.getData('text/plain'));
  const coords = getBoardCoords(e);

  const div = document.createElement('div');
  div.className = 'placed-item';
  div.textContent = data.name;
  div.dataset.type = data.type;
  div.style.backgroundColor = data.color;

  div.style.left = coords.x + 'px';
  div.style.top = coords.y + 'px';
  div.style.transform = 'translate(-50%, -50%)';

  board.appendChild(div);
   observer.observe(div); // Observar el nou element per a canvis de mida
});
// --- PAS 3: Selecció i moviment lliure (Pointer Events) ---
// TODO: Gestionar pointerdown, pointermove i pointerup per moure .placed-item
let startX, startY;

board.addEventListener('pointerdown', e => {
  if (state.mode !== 'select') return;

  const item = e.target.closest('.placed-item');

  document.querySelectorAll('.placed-item')
    .forEach(el => el.classList.remove('selected'));

  if (!item) {
    state.selectedItem = null;
    return;
  }

  item.classList.add('selected');
  state.selectedItem = item;

  const coords = getBoardCoords(e);
  startX = coords.x - item.offsetLeft;
  startY = coords.y - item.offsetTop;
});

board.addEventListener('pointermove', e => {
  const item = state.selectedItem;
  if (!item || !e.buttons) return;

  const coords = getBoardCoords(e);

  item.style.left = Math.max(0, Math.min(
    coords.x - startX, board.clientWidth - item.offsetWidth
  )) + 'px';

  item.style.top = Math.max(0, Math.min(
    coords.y - startY, board.clientHeight - item.offsetHeight
  )) + 'px';
});


// --- PAS 4: Control per teclat (Keyboard Events) ---
// TODO: Moure amb fletxes (+ Shift per salts de 10px) i esborrar amb Delete/Backspace
document.addEventListener('keydown', e => {
  const item = state.selectedItem;
  if (!item) return;

  const step = e.shiftKey ? 100 : 1;

  if (e.key === 'ArrowRight') {
    e.preventDefault();
    item.style.left = item.offsetLeft + step + 'px';
  }

  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    item.style.left = item.offsetLeft - step + 'px';
  }

  if (e.key === 'ArrowUp') {
    e.preventDefault();
    item.style.top = item.offsetTop - step + 'px';
  }

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    item.style.top = item.offsetTop + step + 'px';
  }

  if (e.key === 'Delete' || e.key === 'Backspace') {
    item.remove();
    state.selectedItem = null;
  }
});

// --- PAS 5: Dibuix en Canvas i requestAnimationFrame ---
document.querySelector('#btn-mode-select').onclick = () => {
  state.mode = 'select';
  state.isDrawing = false;
  canvas.style.pointerEvents = 'none';
};

document.querySelector('#btn-mode-draw').onclick = () => {
  state.mode = 'draw';
    state.isDrawing = true;

  canvas.style.pointerEvents = 'auto';
};

document.querySelector('#btn-clear-canvas').onclick = () => {
  state.isDrawing = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
};

canvas.addEventListener('pointerdown', e => {
  if (state.mode !== 'draw' || e.button !== 0) return;

  state.isDrawing = true;
  state.drawStart = { x: e.offsetX, y: e.offsetY };
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointerup', e => {
  if (!state.isDrawing) return;
  state.isDrawing = false;

  const end = { x: e.offsetX, y: e.offsetY };
  const x = Math.min(state.drawStart.x, end.x);
  const y = Math.min(state.drawStart.y, end.y);
  const width = Math.abs(end.x - state.drawStart.x);
  const height = Math.abs(end.y - state.drawStart.y);
  if (width === 0 || height === 0) return;

  const name = prompt('Nom de la zona:');
  if (!name) return;

  ctx.strokeRect(x, y, width, height);
  ctx.fillText(name, x, y + 15);
});

canvas.addEventListener('pointercancel', () => {
  state.isDrawing = false;
});


// 3. تحديث شريط الحالة
function updateStatusLoop() {
  document.querySelector('#status-bar').textContent =
    `Cursor: ${state.cursorCoords.x}, ${state.cursorCoords.y} | Selected: ${state.selectedItem?.textContent || 'None'}`;

  requestAnimationFrame(updateStatusLoop);
}

updateStatusLoop();

// --- PAS 6: ResizeObserver (facings) i WheelEvent (Zoom) ---
// TODO: Observar amplada de .placed-item i implementar Ctrl + Roda del ratolí
const observer = new ResizeObserver(entries => {
  entries.forEach(entry => {
    console.log("New width:", entry.contentRect.width);
  });
});


// --- PAS 7: Menú contextual personalitzat (contextmenu) ---
// TODO: Mostrar #context-menu amb clic dret i implementar duplicar, portar al davant i eliminar
board.addEventListener('contextmenu', e => {
  e.preventDefault();

  const item = e.target.closest('.placed-item');
  if (!item) return;

  state.contextItem = item;

  contextMenu.hidden = false;
  contextMenu.style.left = e.clientX + 'px';
  contextMenu.style.top = e.clientY + 'px';
});
contextMenu.addEventListener('click', e => {
  const item = state.contextItem;
  if (!item) return;

  if (e.target.dataset.action === 'front') {
    item.style.zIndex = 100;
  }

  if (e.target.dataset.action === 'duplicate') {
    const copy = item.cloneNode(true);
    board.appendChild(copy);
  }

  if (e.target.dataset.action === 'delete') {
    item.remove();
    state.contextItem = null;
  }

  contextMenu.hidden = true;
});

// --- PAS 8: Importació d'imatges locals (dataTransfer.files + ObjectURL) ---
// TODO: Suportar arrossegar fitxers d'imatge des de l'escriptori al drop del board
board.addEventListener('dragover', e => {
  e.preventDefault();
});

board.addEventListener('drop', e => {
  e.preventDefault();

  const file = e.dataTransfer.files[0];
  if (!file || !file.type.startsWith('image/')) return;

  const div = document.createElement('div');
  const img = document.createElement('img');

  img.src = URL.createObjectURL(file);
  img.style.width = '100%';

  div.appendChild(img);
  div.style.width = '100px';
  div.style.position = 'absolute';

  const coords = getBoardCoords(e);
  div.style.left = coords.x + 'px';
  div.style.top = coords.y + 'px';

  board.appendChild(div);
});
// --- PAS 9: Persistència (localStorage), beforeunload i Exportació PNG ---
// TODO: Avís de sortida, desar/carregar estat i exportar composició a PNG
// 1. حفظ البورد
function saveBoard() {
  localStorage.setItem('board', board.innerHTML);
}

// 2. تحميل البورد
window.addEventListener('load', () => {
  board.innerHTML = localStorage.getItem('board') || '';
});

// 3. تحذير قبل الخروج
window.addEventListener('beforeunload', e => {
  saveBoard();
  e.preventDefault();
  e.returnValue = '';
});

// 4. تصدير PNG
document.querySelector('#btn-export').addEventListener('click', () => {
  html2canvas(board).then(canvas => {
    const link = document.createElement('a');
    link.download = 'planogram.png';
    link.href = canvas.toDataURL();
    link.click();
  });
});