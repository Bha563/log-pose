// ---------- saved data (lives in this browser only) ----------
function getBoard() {
  try { return JSON.parse(localStorage.getItem('logpose-board')) || []; }
  catch { return []; }
}

function saveBoard(ids) {
  try { localStorage.setItem('logpose-board', JSON.stringify(ids)); } catch {}
}

function getHistory() {
  try { return JSON.parse(localStorage.getItem('logpose-history')) || []; }
  catch { return []; }
}

function addToHistory(tool) {
  // remove an older entry of the same tool, then put it at the top
  const history = getHistory().filter(item => item.id !== tool.id);
  history.unshift({
    id: tool.id,
    name: tool.name,
    category: tool.category,
    url: tool.url,
    time: Date.now()
  });
  // keep only the latest 50
  try { localStorage.setItem('logpose-history', JSON.stringify(history.slice(0, 50))); } catch {}
}

// ---------- where each island sits on the map (% from left / top) ----------
const ISLANDS = {
  'Username':     { x: 16.9, y: 24.5 },
  'Email':        { x: 77.2, y: 20.5 },
  'Domain & IP':  { x: 36.4, y: 57.8 },
  'Geolocation':  { x: 68.1, y: 55.0 },
  'Archives':     { x: 47.8, y: 84.0 },
  'Threat Intel': { x: 85.9, y: 82.5 },
  'Crypto':       { x: 50.0, y: 37.0 }
};

let allTools = [];

function onSearch(event) {
  const typed = event.target.value.trim();
  const query = typed.toLowerCase();

  if (query.length < 2) {
    showMap();
    return;
  }

  const results = allTools.filter(tool =>
    [tool.name, tool.category, tool.type, tool.description]
      .join(' ')
      .toLowerCase()
      .includes(query)
  );

  document.getElementById('category-title').textContent =
    `${results.length} result${results.length === 1 ? '' : 's'} for “${typed}”`;
  renderTools(results);
  showOnly('tool-view');
}

async function init() {
  const response = await fetch('data/tools.json');
  allTools = await response.json();
  buildMap();

  const search = document.getElementById('search-input');
  search.addEventListener('input', onSearch);

  document.getElementById('back-btn').addEventListener('click', () => {
    search.value = '';
    showMap();
  });
  document.getElementById('log-btn').addEventListener('click', showLog);
  document.getElementById('board-btn').addEventListener('click', showBoard);
  document.getElementById('log-back-btn').addEventListener('click', showMap);
  document.getElementById('clear-log-btn').addEventListener('click', clearLog);
}

function buildMap() {
  const stage = document.getElementById('map-view');

  Object.entries(ISLANDS).forEach(([category, pos]) => {
    const count = allTools.filter(tool => tool.category === category).length;

    const btn = document.createElement('button');
    btn.className = 'island';
    btn.style.left = pos.x + '%';
    btn.style.top = pos.y + '%';
    btn.setAttribute('aria-label', `${category}, ${count} tools`);
    btn.innerHTML = `<span class="island-name">${category}</span><span class="island-badge">${count}</span>`;
    btn.addEventListener('click', () => showCategory(category));

    stage.appendChild(btn);
  });
}

// ---------- switching between the 3 screens ----------
function showOnly(viewId) {
  ['map-view', 'tool-view', 'log-view'].forEach(id => {
    document.getElementById(id).classList.toggle('hidden', id !== viewId);
  });
  window.scrollTo(0, 0);
}

function showOnly(viewId) {
  ['map-view', 'tool-view', 'log-view'].forEach(id => {
    document.getElementById(id).classList.toggle('hidden', id !== viewId);
  });
  document.body.classList.toggle('dim', viewId !== 'map-view');
  window.scrollTo(0, 0);
}

function showMap() {
  showOnly('map-view');
}

function showCategory(category) {
  const tools = allTools.filter(tool => tool.category === category);
  document.getElementById('category-title').textContent = category;
  renderTools(tools);
  showOnly('tool-view');
}

function showBoard() {
  const pinned = allTools.filter(tool => getBoard().includes(tool.id));
  document.getElementById('category-title').textContent = 'Wanted Board';
  renderTools(pinned);

  if (pinned.length === 0) {
    document.getElementById('tool-grid').innerHTML =
      '<p class="board-empty">Nothing pinned yet. Click a ☆ on any poster.</p>';
  }

  showOnly('tool-view');
}

function showLog() {
  const list = document.getElementById('log-list');
  const history = getHistory();
  list.innerHTML = '';

  if (history.length === 0) {
    list.innerHTML = '<li class="log-empty">Nothing logged yet. Track a tool and it will show up here.</li>';
  } else {
    history.forEach(item => {
      const when = new Date(item.time).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
      const li = document.createElement('li');
      li.innerHTML = `
        <div>
          <span class="log-name">${item.name}</span>
          <span class="log-meta">${item.category} · ${when}</span>
        </div>
        <a href="${item.url}" target="_blank" rel="noopener">Visit again ↗</a>
      `;
      list.appendChild(li);
    });
  }

  showOnly('log-view');
}

function clearLog() {
  if (!confirm('Clear the whole Captain\'s Log?')) return;
  try { localStorage.removeItem('logpose-history'); } catch {}
  showLog();
}

// ---------- the wanted posters ----------
function renderTools(tools) {
  const grid = document.getElementById('tool-grid');
  grid.innerHTML = '';

  tools.forEach(tool => {
    const card = document.createElement('article');
    card.className = 'tool-card';
    card.innerHTML = `
      <div class="poster">
        <div class="poster-inner">
          <button class="pin-btn" aria-label="Pin ${tool.name} to your board">☆</button>
          <h2>${tool.name}</h2>
          <p class="tool-desc">${tool.description}</p>
          <div class="tool-footer">
            <span class="tool-type">${tool.type}</span>
            <a href="${tool.url}" target="_blank" rel="noopener">${tool.type === 'CLI' ? 'Get the tool ↗' : 'Track it ↗'}</a>
          </div>
          <p class="wanted">Wanted</p>
        </div>
      </div>
    `;

    // pin star
    const pin = card.querySelector('.pin-btn');
    const refresh = () => {
      const pinned = getBoard().includes(tool.id);
      pin.textContent = pinned ? '★' : '☆';
      pin.classList.toggle('pinned', pinned);
    };
    pin.addEventListener('click', () => {
      const board = getBoard();
      const next = board.includes(tool.id)
        ? board.filter(id => id !== tool.id)
        : [...board, tool.id];
      saveBoard(next);
      refresh();
    });
    refresh();

    // log it when the link is opened (normal click or middle click)
    const trackLink = card.querySelector('.tool-footer a');
    trackLink.addEventListener('click', () => addToHistory(tool));
    trackLink.addEventListener('auxclick', () => addToHistory(tool));

    grid.appendChild(card);
  });
}

init();