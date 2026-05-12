const aliveCells = new Set();
const cellBirthGeneration = new Map();
let clockId = null;
let isPlaying = false;
let generations = 0;
let viewportRowOffset = 0;
let viewportColOffset = 0;
let viewportRows = 0;
let viewportCols = 0;
let suppressNextClick = false;
let containerElement = null;

const CELL_SIZE = 30;
const TICK_MS = 1000;
const DEAD_CELL_COLOR = "azure";
const NEIGHBOR_OFFSETS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

const toKey = (row, col) => `${row},${col}`;

const getColorForGeneration = (generation) => {
  const hue = (generation * 47) % 360;
  const saturation = 85;
  const lightness = 45;
  return `hsl(${hue} ${saturation}% ${lightness}%)`;
};

const countLiveNeighbors = (row, col) => {
  let count = 0;

  for (const [dRow, dCol] of NEIGHBOR_OFFSETS) {
    if (aliveCells.has(toKey(row + dRow, col + dCol))) {
      count += 1;
    }
  }

  return count;
};

const renderViewport = () => {
  if (!containerElement) {
    return;
  }

  for (let r = 0; r < viewportRows; r += 1) {
    for (let c = 0; c < viewportCols; c += 1) {
      const cell = document.getElementById(`v-${r}-${c}`);
      if (!cell) {
        continue;
      }

      const worldRow = viewportRowOffset + r;
      const worldCol = viewportColOffset + c;
      const key = toKey(worldRow, worldCol);

      cell.dataset.worldRow = String(worldRow);
      cell.dataset.worldCol = String(worldCol);
      if (!aliveCells.has(key)) {
        cell.style.backgroundColor = DEAD_CELL_COLOR;
        continue;
      }

      const birthGeneration = cellBirthGeneration.get(key) ?? 0;
      cell.style.backgroundColor = getColorForGeneration(birthGeneration);
    }
  }
};

const buildViewportGrid = () => {
  if (!containerElement) {
    return;
  }

  containerElement.innerHTML = "";
  const gridHeight = Math.floor(window.innerHeight * 0.8);
  viewportRows = Math.floor(gridHeight / CELL_SIZE);
  viewportCols = Math.floor(window.innerWidth / CELL_SIZE);

  for (let r = 0; r < viewportRows; r += 1) {
    const row = document.createElement("div");
    row.className = "row";

    for (let c = 0; c < viewportCols; c += 1) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.id = `v-${r}-${c}`;
      row.appendChild(cell);
    }

    containerElement.appendChild(row);
  }

  renderViewport();
};

const updateStats = () => {
  const populationText = document.getElementById("population-text");
  const generationText = document.getElementById("generation-text");

  if (!populationText || !generationText) {
    return;
  }

  populationText.textContent = `Population: ${aliveCells.size}`;
  generationText.textContent = `Generations: ${generations}`;
};

const createControlButton = () => {
  if (document.getElementById("play-pause-button")) {
    return;
  }

  const controlButton = document.createElement("button");
  controlButton.id = "play-pause-button";
  controlButton.className = "play-pause-button";
  controlButton.textContent = "Play";
  controlButton.addEventListener("click", start);
  document.body.appendChild(controlButton);
};

const createStatsPanel = () => {
  if (document.getElementById("stats-panel")) {
    return;
  }

  const statsPanel = document.createElement("div");
  statsPanel.id = "stats-panel";
  statsPanel.className = "stats-panel";
  statsPanel.innerHTML = `
    <p id="population-text">Population: 0</p>
    <p id="generation-text">Generations: 0</p>
  `;
  document.body.appendChild(statsPanel);
};

const handleChange = (event) => {
  if (suppressNextClick) {
    suppressNextClick = false;
    return;
  }

  if (!event.target.classList.contains("cell")) {
    return;
  }

  const worldRow = Number(event.target.dataset.worldRow);
  const worldCol = Number(event.target.dataset.worldCol);
  const key = toKey(worldRow, worldCol);
  if (aliveCells.has(key)) {
    aliveCells.delete(key);
    cellBirthGeneration.delete(key);
    event.target.style.backgroundColor = DEAD_CELL_COLOR;
    updateStats();
    return;
  }

  aliveCells.add(key);
  cellBirthGeneration.set(key, generations);
  event.target.style.backgroundColor = getColorForGeneration(generations);
  updateStats();
};

const setupPanHandlers = () => {
  if (!containerElement) {
    return;
  }

  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let startColOffset = 0;
  let startRowOffset = 0;

  containerElement.addEventListener("mousedown", (event) => {
    isDragging = true;
    startX = event.clientX;
    startY = event.clientY;
    startColOffset = viewportColOffset;
    startRowOffset = viewportRowOffset;
    containerElement.classList.add("dragging");
  });

  window.addEventListener("mousemove", (event) => {
    if (!isDragging) {
      return;
    }

    const deltaX = event.clientX - startX;
    const deltaY = event.clientY - startY;
    const colShift = Math.trunc(deltaX / CELL_SIZE);
    const rowShift = Math.trunc(deltaY / CELL_SIZE);
    const nextColOffset = startColOffset - colShift;
    const nextRowOffset = startRowOffset - rowShift;

    if (
      nextColOffset === viewportColOffset &&
      nextRowOffset === viewportRowOffset
    ) {
      return;
    }

    viewportColOffset = nextColOffset;
    viewportRowOffset = nextRowOffset;
    suppressNextClick = true;
    renderViewport();
  });

  window.addEventListener("mouseup", () => {
    if (!isDragging) {
      return;
    }

    isDragging = false;
    containerElement.classList.remove("dragging");
  });
};

const scheduleNextEvolution = () => {
  if (!isPlaying) {
    return;
  }

  clockId = setTimeout(() => {
    lifeEvolution();
    scheduleNextEvolution();
  }, TICK_MS);
};

const start = () => {
  const controlButton = document.getElementById("play-pause-button");
  if (!controlButton) {
    return;
  }

  if (isPlaying) {
    clearTimeout(clockId);
    clockId = null;
    isPlaying = false;
    controlButton.textContent = "Play";
    return;
  }

  // Timer-level iteration: schedule each tick only after the previous one finishes.
  isPlaying = true;
  controlButton.textContent = "Pause";
  scheduleNextEvolution();
};

const getAliveCoordinates = () =>
  Array.from(aliveCells, (coordinate) => coordinate.split(",").map(Number));

const lifeEvolution = () => {
  const nextGeneration = generations + 1;
  const candidates = new Set();

  // Iterative core: scan live cells and nearby candidates to compute next generation.
  for (const coordinate of aliveCells) {
    const [row, col] = coordinate.split(",").map(Number);
    candidates.add(coordinate);

    for (const [dRow, dCol] of NEIGHBOR_OFFSETS) {
      candidates.add(toKey(row + dRow, col + dCol));
    }
  }

  const nextAliveCells = new Set();

  for (const coordinate of candidates) {
    const [row, col] = coordinate.split(",").map(Number);
    const liveNeighbors = countLiveNeighbors(row, col);
    const isLiveCell = aliveCells.has(coordinate);

    if (isLiveCell && (liveNeighbors === 2 || liveNeighbors === 3)) {
      nextAliveCells.add(coordinate);
    } else if (!isLiveCell && liveNeighbors === 3) {
      nextAliveCells.add(coordinate);
    }
  }

  const nextBirthGeneration = new Map();
  for (const coordinate of nextAliveCells) {
    if (cellBirthGeneration.has(coordinate)) {
      nextBirthGeneration.set(coordinate, cellBirthGeneration.get(coordinate));
      continue;
    }

    nextBirthGeneration.set(coordinate, nextGeneration);
  }

  aliveCells.clear();
  for (const coordinate of nextAliveCells) {
    aliveCells.add(coordinate);
  }
  cellBirthGeneration.clear();
  for (const [coordinate, birthGeneration] of nextBirthGeneration) {
    cellBirthGeneration.set(coordinate, birthGeneration);
  }

  generations = nextGeneration;
  renderViewport();
  updateStats();
};

const init = () => {
  generations = 0;
  aliveCells.clear();
  cellBirthGeneration.clear();
  viewportRowOffset = 0;
  viewportColOffset = 0;

  createStatsPanel();
  createControlButton();

  containerElement = document.createElement("div");
  containerElement.className = "container";
  containerElement.addEventListener("click", handleChange);
  document.body.appendChild(containerElement);

  buildViewportGrid();
  setupPanHandlers();
  updateStats();

  window.addEventListener("resize", buildViewportGrid);

  if (clockId) {
    clearTimeout(clockId);
    clockId = null;
  }
};

init();

