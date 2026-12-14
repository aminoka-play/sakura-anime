// ===== Sakura Anime =====
// Anime search website.
// API: AniList (GraphQL) - free and open, no API key needed.
// Docs: https://anilist.gitbook.io/anilist-apiv2-docs

const API_URL = 'https://graphql.anilist.co';

// Genre buttons: name -> AniList genre ("" = all genres)
const genres = {
  'All': '', 'Action': 'Action', 'Adventure': 'Adventure', 'Comedy': 'Comedy', 'Drama': 'Drama',
  'Fantasy': 'Fantasy', 'Horror': 'Horror', 'Mystery': 'Mystery', 'Romance': 'Romance',
  'Sci-Fi': 'Sci-Fi', 'Slice of Life': 'Slice of Life', 'Sports': 'Sports', 'Supernatural': 'Supernatural',
};

// Sort select value -> AniList sort
const sortNames = {
  '': 'SEARCH_MATCH', popularity: 'POPULARITY_DESC', score: 'SCORE_DESC',
  start_date: 'START_DATE_DESC', title: 'TITLE_ROMAJI',
};
const typeNames = { TV: 'TV', MOVIE: 'Movie', OVA: 'OVA', ONA: 'ONA', SPECIAL: 'Special', TV_SHORT: 'TV Short' };
const statusNames = {
  FINISHED: 'Finished Airing', RELEASING: 'Airing now', NOT_YET_RELEASED: 'Not yet aired',
  CANCELLED: 'Cancelled', HIATUS: 'On hiatus',
};

// The question we send to the server (GraphQL): which anime and which fields we want
const QUERY = `
query ($page: Int, $perPage: Int, $search: String, $genre: String, $format: MediaFormat,
       $season: MediaSeason, $seasonYear: Int, $sort: [MediaSort]) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { total hasNextPage }
    media(type: ANIME, isAdult: false, status_not: NOT_YET_RELEASED, search: $search, genre: $genre,
          format: $format, season: $season, seasonYear: $seasonYear, sort: $sort) {
      id
      title { romaji english native }
      coverImage { large extraLarge }
      averageScore
      episodes
      format
      status
      seasonYear
      startDate { year }
      genres
      description(asHtml: false)
      studios(isMain: true) { nodes { name } }
      trailer { id site }
      siteUrl
    }
  }
}`;

// ---------- Elements ----------
const $ = id => document.getElementById(id);
const grid = $('grid');
const message = $('message');
const moreBtn = $('moreBtn');
const searchInput = $('searchInput');
const typeSelect = $('typeSelect');
const sortSelect = $('sortSelect');
const sectionTitle = $('sectionTitle');
const countEl = $('count');
const genresBox = $('genres');
const favCount = $('favCount');
const themeBtn = $('themeBtn');
const modal = $('modal');
const historyModal = $('historyModal');
const navButtons = { browse: $('homeBtn'), season: $('seasonBtn'), favorites: $('favBtn') };

// ---------- Data ----------
const state = {
  mode: 'browse',   // 'browse' | 'season' | 'favorites'
  query: '',
  genre: '',
  page: 1,
  hasNext: false,
  total: 0,
};
let items = [];        // anime shown now
let current = null;    // anime open in the details window
let requestId = 0;     // helps to ignore old answers
let favorites = loadList('favorites');
let history = loadList('history');

function loadList(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; } catch (e) { return []; }
}
function saveList(key, list) {
  try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) { /* storage is blocked */ }
}

// Make text safe before putting it into HTML
function esc(text) {
  return String(text).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// ---------- API ----------
async function api(variables) {
  for (let attempt = 0; attempt < 3; attempt++) {
    let response;
    try {
      response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ query: QUERY, variables }),
      });
    } catch (e) {
      throw new Error('Cannot reach the server. Check your internet and try again.');
    }
    if (response.status === 429) {          // too many requests: wait and try again
      await new Promise(resolve => setTimeout(resolve, 1500));
      continue;
    }
    if (!response.ok) throw new Error('Server answered with ' + response.status);
    const json = await response.json();
    return json.data.Page;
  }
  throw new Error('Too many requests. Please wait a moment.');
}

// Which season is it now? (needed for the "Season" button)
function currentSeason() {
  const month = new Date().getMonth();                 // 0 = January
  const names = ['WINTER', 'WINTER', 'SPRING', 'SPRING', 'SPRING', 'SUMMER',
                 'SUMMER', 'SUMMER', 'FALL', 'FALL', 'FALL', 'WINTER'];
  return { season: names[month], seasonYear: new Date().getFullYear() };
}

// Turn the big API answer into a small simple object
function simplify(a) {
  const trailer = a.trailer && a.trailer.site === 'youtube' ? 'https://www.youtube.com/watch?v=' + a.trailer.id : '';
  return {
    id: a.id,
    title: a.title.english || a.title.romaji,
    japanese: a.title.native || '',
    poster: a.coverImage.large,
    big: a.coverImage.extraLarge || a.coverImage.large,
    score: (a.averageScore || 0) / 10,
    type: typeNames[a.format] || '?',
    episodes: a.episodes || '?',
    status: statusNames[a.status] || '',
    year: a.seasonYear || (a.startDate && a.startDate.year) || '—',
    studio: a.studios && a.studios.nodes.length ? a.studios.nodes[0].name : '',
    genres: a.genres || [],
    synopsis: (a.description || 'No description yet.').replace(/<[^>]+>/g, ' ').trim(),
    trailer: trailer,
    link: a.siteUrl,
  };
}

// ---------- Messages ----------
function showMessage(html) {
  message.innerHTML = html;
  message.hidden = false;
}
function hideMessage() {
  message.hidden = true;
}

// ---------- Load anime (search / genre / season) ----------
async function loadAnime(append = false) {
  const myRequest = ++requestId;
  if (!append) {
    state.page = 1;
    items = [];
    grid.innerHTML = '';
    showMessage('<div class="spinner"></div>Loading anime...');
  }
  moreBtn.hidden = true;
  updateTitle();

  try {
    let data;
    if (state.mode === 'season') {
      data = await api({ ...currentSeason(), sort: ['POPULARITY_DESC'], perPage: 24, page: state.page });
    } else {
      data = await api({
        search: state.query || undefined,
        genre: state.genre || undefined,
        format: typeSelect.value.toUpperCase() || undefined,
        sort: [sortNames[sortSelect.value]],
        perPage: 24,
        page: state.page,
      });
    }
    if (myRequest !== requestId) return;     // user already clicked something else

    const fresh = data.media.map(simplify).filter(a => !items.some(i => i.id === a.id));
    items = items.concat(fresh);
    state.hasNext = data.pageInfo.hasNextPage;
    state.total = data.pageInfo.total || 0;

    if (items.length === 0) {
      showMessage('<strong>Nothing found 🥺</strong>Try another title or remove some filters.');
    } else {
      hideMessage();
    }
    renderCards();
  } catch (error) {
    if (myRequest !== requestId) return;
    showMessage('<strong>Something went wrong 😢</strong>' + esc(error.message) +
      '<br><button class="btn btn--main" id="retryBtn">Try again</button>');
  }
  moreBtn.disabled = false;
}

function updateTitle() {
  const genreName = Object.keys(genres).find(name => String(genres[name]) === String(state.genre));
  if (state.mode === 'season') sectionTitle.textContent = 'Airing this season 🌸';
  else if (state.mode === 'favorites') sectionTitle.textContent = 'My favorites ♥';
  else if (state.query) sectionTitle.textContent = 'Results for "' + state.query + '"' + (state.genre ? ' · ' + genreName : '');
  else sectionTitle.textContent = state.genre ? genreName + ' anime' : 'Popular anime';

  // sorting works only in browse mode
  const browsing = state.mode === 'browse';
  typeSelect.disabled = !browsing;
  sortSelect.disabled = !browsing;
  sortSelect.options[0].disabled = !state.query;     // "Best match" needs a search text
}

// ---------- Show cards ----------
function renderCards() {
  grid.innerHTML = items.map(a => `
    <article class="card" data-id="${a.id}">
      <img src="${esc(a.poster)}" alt="${esc(a.title)}" loading="lazy">
      <span class="badge-score">${a.score ? a.score.toFixed(1) : '–'}</span>
      <button class="heart ${isFavorite(a.id) ? 'active' : ''}" aria-label="Add to favorites">♥</button>
      <div class="card__body">
        <h3 class="card__title">${esc(a.title)}</h3>
        <p class="card__meta">${esc(a.type)} · ${esc(a.year)} · ${esc(a.episodes)} ep</p>
      </div>
    </article>
  `).join('');

  if (state.mode === 'favorites') {
    countEl.textContent = items.length + ' saved';
  } else {
    countEl.textContent = 'Showing ' + items.length + (state.total ? ' of ' + state.total.toLocaleString() : '');
  }
  moreBtn.hidden = !(state.hasNext && state.mode !== 'favorites');
}

// ---------- Favorites ----------
function isFavorite(id) {
  return favorites.some(f => f.id === id);
}

function toggleFavorite(anime) {
  if (isFavorite(anime.id)) favorites = favorites.filter(f => f.id !== anime.id);
  else favorites.push(anime);
  saveList('favorites', favorites);
  favCount.textContent = favorites.length;
  if (state.mode === 'favorites') showFavorites();
}

function showFavorites() {
  state.mode = 'favorites';
  requestId++;
  items = [...favorites];
  state.hasNext = false;
  setActiveNav('favorites');
  updateTitle();
  if (items.length === 0) {
    grid.innerHTML = '';
    countEl.textContent = '';
    showMessage('<strong>No favorites yet 💔</strong>Press ♥ on any anime to save it here.');
  } else {
    hideMessage();
    renderCards();
  }
}

// ---------- Details window ----------
function openModal(a) {
  current = a;
  const facts = [
    a.score ? '⭐ ' + a.score.toFixed(2) : '',
    '📺 ' + a.type,
    '🎞 ' + a.episodes + ' episodes',
    '📅 ' + a.year,
    a.status ? '● ' + a.status : '',
    a.studio ? '🎬 ' + a.studio : '',
  ].filter(Boolean);

  $('modalContent').innerHTML = `
    <div class="details">
      <img class="details__poster" src="${esc(a.big)}" alt="${esc(a.title)}">
      <div class="details__info">
        <h3>${esc(a.title)}</h3>
        ${a.japanese ? '<p class="details__jp">' + esc(a.japanese) + '</p>' : ''}
        <div class="facts">${facts.map(f => '<span class="fact">' + esc(f) + '</span>').join('')}</div>
        <div class="tags">${a.genres.map(g => '<span class="tag">#' + esc(g) + '</span>').join('')}</div>
        <p class="synopsis">${esc(a.synopsis)}</p>
        <div class="modal__actions">
          <button class="btn btn--main" id="modalFav">${isFavorite(a.id) ? '♥ In favorites' : '♡ Add to favorites'}</button>
          ${a.trailer ? '<a class="btn btn--ghost" target="_blank" rel="noopener" href="' + esc(a.trailer) + '">▶ Trailer</a>' : ''}
          <a class="btn btn--ghost" target="_blank" rel="noopener" href="${esc(a.link)}">🔗 AniList</a>
        </div>
      </div>
    </div>`;
  openWindow(modal);
}

function openWindow(win) {
  win.classList.add('open');
  document.body.style.overflow = 'hidden';
}
function closeWindows() {
  modal.classList.remove('open');
  historyModal.classList.remove('open');
  document.body.style.overflow = '';
}

// ---------- Random anime ----------
async function randomAnime() {
  $('randomBtn').disabled = true;
  try {
    for (let i = 0; i < 5; i++) {
      // one anime from a random page of the popular list
      const data = await api({ sort: ['POPULARITY_DESC'], perPage: 1, page: 1 + Math.floor(Math.random() * 1500) });
      if (data.media.length) { openModal(simplify(data.media[0])); break; }
    }
  } catch (error) {
    showMessage('<strong>Something went wrong 😢</strong>' + esc(error.message));
  }
  $('randomBtn').disabled = false;
}

// ---------- Search history ----------
function addHistory(text) {
  history = history.filter(h => h.toLowerCase() !== text.toLowerCase());
  history.unshift(text);
  history = history.slice(0, 10);
  saveList('history', history);
}

function renderHistory() {
  $('historyList').innerHTML = history.length
    ? history.map(h => '<li><button data-q="' + esc(h) + '">🔍 ' + esc(h) + '</button></li>').join('')
    : '<li class="empty">No searches yet.</li>';
}

// ---------- Start a new list ----------
function setActiveNav(name) {
  for (const key in navButtons) navButtons[key].classList.toggle('active', key === name);
}

function setActiveGenre() {
  const genreName = Object.keys(genres).find(name => String(genres[name]) === String(state.genre));
  genresBox.querySelectorAll('.chip').forEach(chip => {
    chip.classList.toggle('active', chip.textContent === genreName);
  });
}

function startBrowse(query, genre) {
  state.mode = 'browse';
  state.query = query;
  state.genre = genre;
  searchInput.value = query;
  // searching: best match first; no search: most popular first
  if (query && sortSelect.value === 'popularity') sortSelect.value = '';
  if (!query && sortSelect.value === '') sortSelect.value = 'popularity';
  setActiveNav('browse');
  setActiveGenre();
  loadAnime();
}

// ---------- Events ----------
$('searchForm').addEventListener('submit', e => {
  e.preventDefault();
  const text = searchInput.value.trim();
  if (!text) return;
  addHistory(text);
  startBrowse(text, state.genre);
});

$('homeBtn').addEventListener('click', () => startBrowse('', ''));
$('logo').addEventListener('click', e => { e.preventDefault(); startBrowse('', ''); });

$('seasonBtn').addEventListener('click', () => {
  state.mode = 'season';
  state.query = '';
  state.genre = '';
  searchInput.value = '';
  setActiveNav('season');
  setActiveGenre();
  loadAnime();
});

$('randomBtn').addEventListener('click', randomAnime);
$('favBtn').addEventListener('click', showFavorites);

genresBox.addEventListener('click', e => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  startBrowse(state.mode === 'browse' ? state.query : '', genres[chip.textContent]);
});

typeSelect.addEventListener('change', () => loadAnime());
sortSelect.addEventListener('change', () => loadAnime());

moreBtn.addEventListener('click', () => {
  moreBtn.disabled = true;
  state.page++;
  loadAnime(true);
});

message.addEventListener('click', e => {
  if (e.target.id === 'retryBtn') loadAnime();
});

// one listener for all cards: heart saves, anything else opens details
grid.addEventListener('click', e => {
  const card = e.target.closest('.card');
  if (!card) return;
  const anime = items.find(a => a.id === Number(card.dataset.id));
  if (e.target.closest('.heart')) {
    toggleFavorite(anime);
    e.target.closest('.heart').classList.toggle('active', isFavorite(anime.id));
  } else {
    openModal(anime);
  }
});

$('modalContent').addEventListener('click', e => {
  if (e.target.id !== 'modalFav') return;
  toggleFavorite(current);
  e.target.textContent = isFavorite(current.id) ? '♥ In favorites' : '♡ Add to favorites';
  grid.querySelectorAll('.card[data-id="' + current.id + '"] .heart').forEach(heart => {
    heart.classList.toggle('active', isFavorite(current.id));    // update the heart on the card
  });
});

$('modalClose').addEventListener('click', closeWindows);
$('closeHistoryBtn').addEventListener('click', closeWindows);
modal.addEventListener('click', e => { if (e.target === modal) closeWindows(); });
historyModal.addEventListener('click', e => { if (e.target === historyModal) closeWindows(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeWindows(); });

$('historyBtn').addEventListener('click', () => { renderHistory(); openWindow(historyModal); });
$('clearHistoryBtn').addEventListener('click', () => {
  history = [];
  saveList('history', history);
  renderHistory();
});
$('historyList').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  closeWindows();
  startBrowse(button.dataset.q, '');
});

// ---------- Dark / light theme ----------
function applyTheme(dark) {
  document.body.classList.toggle('dark', dark);
  themeBtn.innerHTML = dark ? '<span class="ico">☀️</span><span class="label">Light</span>' : '<span class="ico">🌙</span><span class="label">Dark</span>';
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) { /* ignore */ }
}
themeBtn.addEventListener('click', () => applyTheme(!document.body.classList.contains('dark')));

// ---------- Scroll: top bar and back-to-top button ----------
window.addEventListener('scroll', () => {
  $('topbar').classList.toggle('scrolled', window.scrollY > 20);
  $('toTop').hidden = window.scrollY < 500;
});
$('toTop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// ---------- Falling sakura petals ----------
function createPetals() {
  const box = $('petals');
  for (let i = 0; i < 14; i++) {
    const petal = document.createElement('span');
    const size = 9 + Math.random() * 9;
    petal.className = 'petal';
    petal.style.left = Math.random() * 100 + '%';
    petal.style.width = size + 'px';
    petal.style.height = size * 1.2 + 'px';
    petal.style.animationDuration = 11 + Math.random() * 10 + 's';
    petal.style.animationDelay = -Math.random() * 20 + 's';
    box.appendChild(petal);
  }
}

// ---------- Start ----------
let savedTheme = null;
try { savedTheme = localStorage.getItem('theme'); } catch (e) { /* ignore */ }
applyTheme(savedTheme === 'dark');
favCount.textContent = favorites.length;
genresBox.innerHTML = Object.keys(genres).map(name => '<button class="chip">' + name + '</button>').join('');
createPetals();
startBrowse('', '');
