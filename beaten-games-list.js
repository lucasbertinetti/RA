"use strict";
const tbody = document.querySelector('#beatenListBody');
const count = document.querySelector('#gamesCount');
const notice = document.querySelector('#beatenNotice');
const headers = [...document.querySelectorAll('.beaten-log-table th[data-sort]')];
const collator = new Intl.Collator('en', {numeric:true, sensitivity:'base'});
let games = [];
let sortKey = 'beatenDate';
let sortDirection = 'desc';


// Palette is independent of games-log.json. Exact names and aliases take priority.
const normalizeColorKey = value => String(value ?? '').normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’‘]/g, "'")
  .replace(/[–—-]/g, ' ').replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
let palette = {missing:'#68717D', fallbackColors:['#485569','#805B3B','#007D85','#7953A8','#B85C13','#2053A0','#577F28','#922459','#287443','#1976C8','#C62828','#94734B']};
const colorMaps = {console:new Map(),genre:new Map()};
const familyMaps = {console:new Map(),genre:new Map()};
function installPalette(data) {
  palette = {...palette,...data};
  for (const [type, groups, aliases] of [['console',data.consoles,data.consoleAliases],['genre',data.genres,data.genreAliases]]) {
    for (const [family, entries] of Object.entries(groups || {})) {
      const colors = Object.entries(entries);
      for (const [name,color] of colors) colorMaps[type].set(normalizeColorKey(name),color);
      familyMaps[type].set(normalizeColorKey(family),colors[0]?.[1]);
    }
    for (const [alias,name] of Object.entries(aliases || {})) {
      const color = colorMaps[type].get(normalizeColorKey(name));
      if (color) colorMaps[type].set(normalizeColorKey(alias),color);
    }
  }
}
function resolveColor(type,value) {
  const key = normalizeColorKey(value);
  if (!key || key === '—' || key === 'unknown' || key === 'n/a') return palette.missing;
  const exact = colorMaps[type].get(key);
  if (exact) return exact;
  // Match whole words/phrases, preferring more specific categories.
  const candidates = [...colorMaps[type],...familyMaps[type]].filter(([name,color]) => color && name.length >= 3)
    .sort((a,b) => b[0].length-a[0].length);
  const words = ' '+key.replace(/[^a-z0-9]+/g,' ').trim()+' ';
  for (const [name,color] of candidates) {
    const phrase = name.replace(/[^a-z0-9]+/g,' ').trim();
    if (phrase && words.includes(' '+phrase+' ')) return color;
  }
  // Stable fallback for new systems and genres, even when offline.
  let hash = 2166136261;
  for (const ch of key) hash = Math.imul(hash ^ ch.codePointAt(0),16777619);
  return palette.fallbackColors[(hash >>> 0) % palette.fallbackColors.length];
}
function contrastingText(hex) {
  const rgb = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255)
    .map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  const luminance = .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
  return luminance > .1791288 ? '#000000' : '#FFFFFF';
}
function colorCell(td,type,value) {
  const bg = resolveColor(type,value);
  td.classList.add('palette-cell',`${type}-cell`);
  td.style.setProperty('--cell-bg',bg);
  td.style.setProperty('--cell-fg',contrastingText(bg));
}

function cell(row, value, className = '') {
  const td = document.createElement('td');
  if (className) td.className = className;
  td.textContent = value == null || value === '' ? '—' : String(value);
  row.append(td);
  return td;
}
function formatDate(input) {
  if (!input) return '—';
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return String(input);
  return new Intl.DateTimeFormat('en-US', {year:'numeric', month:'short', day:'2-digit', timeZone:'UTC'}).format(date);
}
function timeMinutes(value) {
  if (value == null || String(value).trim() === '') return null;
  const text = String(value).trim().toLowerCase();
  const hours = /([\d.,]+)\s*(?:h|hours?)/.exec(text);
  const minutes = /([\d.,]+)\s*(?:m|min|minutes?)/.exec(text);
  const seconds = /([\d.,]+)\s*(?:s|sec|seconds?)/.exec(text);
  const numeric = s => Number(s.replace(',', '.'));
  if (hours || minutes || seconds) return (hours ? numeric(hours[1])*60 : 0) + (minutes ? numeric(minutes[1]) : 0) + (seconds ? numeric(seconds[1])/60 : 0);
  if (/^\d+(?:[.,]\d+)?$/.test(text)) return numeric(text);
  return null;
}
function sortValue(game, key) {
  if (key === 'number') return game._originalNumber;
  if (key === 'timeToBeat') return timeMinutes(game.timeToBeat);
  if (key === 'beatenDate') {
    const date = game.beatenDate ? Date.parse(game.beatenDate) : NaN;
    return Number.isFinite(date) ? date : null;
  }
  return game[key] == null || String(game[key]).trim() === '' ? null : String(game[key]).trim();
}
function sortedGames() {
  const direction = sortDirection === 'asc' ? 1 : -1;
  return [...games].sort((a,b) => {
    const x = sortValue(a, sortKey);
    const y = sortValue(b, sortKey);
    // Unknown values are always at the end, in both directions.
    if (x == null && y != null) return 1;
    if (y == null && x != null) return -1;
    let difference = 0;
    if (x != null && y != null) difference = typeof x === 'number' && typeof y === 'number' ? x-y : collator.compare(x,y);
    return difference * direction || collator.compare(a.name || '', b.name || '') || a._originalNumber-b._originalNumber;
  });
}
function render() {
  const ordered = sortedGames();
  const fragment = document.createDocumentFragment();
  ordered.forEach((game,index) => {
    const tr = document.createElement('tr');
    cell(tr, ordered.length-index, 'game-number');
    const title = document.createElement('td');
    title.className = 'game-title-cell';
    tr.append(title);
    const a = document.createElement('a');
    a.href = `https://retroachievements.org/game/${encodeURIComponent(game.id)}`;
    a.target = '_blank'; a.rel='noopener noreferrer';
    a.textContent = game.name || `Game ${game.id}`;
    title.append(a);
    for (const field of ['Serie','Subserie','console','genre','developer','publisher','timeToBeat']) {
      const td = cell(tr,game[field]);
      if (field === 'console' || field === 'genre') colorCell(td,field,game[field]);
    }
    cell(tr,formatDate(game.beatenDate),'game-date-cell');
    fragment.append(tr);
  });
  tbody.replaceChildren(fragment);
  headers.forEach(header => {
    const active = header.dataset.sort === sortKey;
    header.setAttribute('aria-sort', active ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none');
    const arrow = header.querySelector('.sort-arrow');
    if (arrow) arrow.textContent = active ? (sortDirection === 'asc' ? '▲' : '▼') : '↕';
  });
}
headers.forEach(header => {
  header.querySelector('button').addEventListener('click', () => {
    if (sortKey === header.dataset.sort) sortDirection = sortDirection === 'asc' ? 'desc' : 'asc';
    else {
      sortKey = header.dataset.sort;
      sortDirection = sortKey === 'beatenDate' || sortKey === 'number' ? 'desc' : 'asc';
    }
    render();
  });
});
async function load() {
  try {
    const [response, paletteResponse] = await Promise.all([
      fetch('games-log.json', {cache:'no-store'}),
      fetch('color-palette.json', {cache:'no-store'}).then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).catch(err => { console.warn('Could not load color palette; using fallback colors.',err); return null; })
    ]);
    if (paletteResponse) installPalette(paletteResponse);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    games = (data.games || []).map((g,i) => ({...g,_originalNumber:i}));
    render();
    count.textContent = `${games.length} games beaten`;
    const missing = games.filter(g => !g.beatenDate).length;
    notice.textContent = `${missing} games have no verified beaten date. Missing values appear last when sorting. Data: RetroAchievements / games-log.json.`;
  } catch(err) {
    tbody.replaceChildren();const tr=document.createElement('tr');cell(tr,`Could not load games-log.json: ${err.message}`).colSpan=10;tbody.append(tr);count.textContent='Unavailable';
  }
}
load();
