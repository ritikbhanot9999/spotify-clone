import { TRACKS, COLLECTIONS, BROWSE_CATEGORIES } from './catalog.js';
import { WebAudioPlayer } from './audioEngine.js';

const STORAGE_KEY = 'spotify_clone_state_v1';

const trackById = new Map(TRACKS.map((t) => [t.id, t]));
const collectionById = new Map(COLLECTIONS.map((c) => [c.id, c]));

const audio = new WebAudioPlayer();

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        likedIds: Array.isArray(parsed.likedIds) ? parsed.likedIds : ['trk-1', 'trk-5'],
        playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
        recentCollectionIds: Array.isArray(parsed.recentCollectionIds)
          ? parsed.recentCollectionIds
          : ['col-top50-global', 'col-indie-monsoon', 'col-top-songs-global', 'col-leo-sessions'],
        volume: typeof parsed.volume === 'number' ? parsed.volume : 0.72,
        isMuted: Boolean(parsed.isMuted),
        shuffle: Boolean(parsed.shuffle),
        repeatMode: ['off', 'all', 'one'].includes(parsed.repeatMode) ? parsed.repeatMode : 'off',
        premiumActive: Boolean(parsed.premiumActive)
      };
    }
  } catch {
    // Ignore malformed localStorage
  }
  return {
    likedIds: ['trk-1', 'trk-5'],
    playlists: [],
    recentCollectionIds: ['col-top50-global', 'col-indie-monsoon', 'col-top-songs-global', 'col-leo-sessions'],
    volume: 0.72,
    isMuted: false,
    shuffle: false,
    repeatMode: 'off',
    premiumActive: false
  };
}

const persisted = loadPersistedState();

const state = {
  ...persisted,
  homeFilter: 'all',
  libraryFilter: 'all',
  libraryExpanded: false,
  searchQuery: '',
  historyStack: [{ type: 'home' }],
  historyIndex: 0,
  queue: [...COLLECTIONS[0].trackIds],
  queueIndex: 0,
  activeSourceId: COLLECTIONS[0].id,
  currentTrackId: COLLECTIONS[0].trackIds[0],
  isPlaying: false,
  isSeeking: false,
  queueOpen: false
};

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        likedIds: state.likedIds,
        playlists: state.playlists,
        recentCollectionIds: state.recentCollectionIds,
        volume: state.volume,
        isMuted: state.isMuted,
        shuffle: state.shuffle,
        repeatMode: state.repeatMode,
        premiumActive: state.premiumActive
      })
    );
  } catch {
    // Ignore storage quota issues
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function getCurrentView() {
  return state.historyStack[state.historyIndex] || { type: 'home' };
}

function getPlaylistById(id) {
  return state.playlists.find((p) => p.id === id) || null;
}

function getSourceTrackIds(sourceId) {
  if (sourceId === 'liked') return [...state.likedIds];
  const col = collectionById.get(sourceId);
  if (col) return [...col.trackIds];
  const pl = getPlaylistById(sourceId);
  if (pl) return [...pl.trackIds];
  return [];
}

// DOM Refs
const el = {
  sidebar: document.querySelector('.sidebar'),
  navHome: document.getElementById('nav-home'),
  navSearch: document.getElementById('nav-search'),
  btnLibraryHome: document.getElementById('btn-library-home'),
  btnCreatePlaylistTop: document.getElementById('btn-create-playlist-top'),
  btnToggleLibraryExpand: document.getElementById('btn-toggle-library-expand'),
  libraryList: document.getElementById('library-list'),
  btnHistoryBack: document.getElementById('btn-history-back'),
  btnHistoryForward: document.getElementById('btn-history-forward'),
  headerSearchWrap: document.getElementById('header-search-wrap'),
  globalSearchInput: document.getElementById('global-search-input'),
  btnClearSearch: document.getElementById('btn-clear-search'),
  btnExplorePremium: document.getElementById('btn-explore-premium'),
  btnInstallApp: document.getElementById('btn-install-app'),
  btnUserProfile: document.getElementById('btn-user-profile'),
  viewContainer: document.getElementById('view-container'),
  mainScroll: document.getElementById('main-scroll'),
  queueDrawer: document.getElementById('queue-drawer'),
  queueBody: document.getElementById('queue-body'),
  btnCloseQueue: document.getElementById('btn-close-queue'),
  btnNowPlayingBar: document.getElementById('btn-now-playing-bar'),
  playerCover: document.getElementById('player-cover'),
  playerTitle: document.getElementById('player-title'),
  playerArtist: document.getElementById('player-artist'),
  btnPlayerLike: document.getElementById('btn-player-like'),
  btnShuffle: document.getElementById('btn-shuffle'),
  btnPrev: document.getElementById('btn-prev'),
  btnPlayPause: document.getElementById('btn-play-pause'),
  playIconImg: document.getElementById('play-icon-img'),
  pauseIconFa: document.getElementById('pause-icon-fa'),
  btnNext: document.getElementById('btn-next'),
  btnRepeat: document.getElementById('btn-repeat'),
  repeatOneBadge: document.getElementById('repeat-one-badge'),
  currTime: document.getElementById('curr-time'),
  totTime: document.getElementById('tot-time'),
  progressBar: document.getElementById('progress-bar'),
  btnMute: document.getElementById('btn-mute'),
  volumeIcon: document.getElementById('volume-icon'),
  volumeBar: document.getElementById('volume-bar'),
  modalBackdrop: document.getElementById('modal-backdrop'),
  modalTitle: document.getElementById('modal-title'),
  modalBody: document.getElementById('modal-body'),
  btnCloseModal: document.getElementById('btn-close-modal'),
  playlistMenu: document.getElementById('playlist-menu'),
  toast: document.getElementById('toast'),
  footerShortcutsBtn: document.getElementById('footer-shortcuts-btn'),
  footerPodcastsBtn: document.getElementById('footer-podcasts-btn')
};

let toastTimer = null;
function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
  }, 2600);
}

// Navigation
function navigate(view, replace = false) {
  const current = getCurrentView();
  const isSame = JSON.stringify(current) === JSON.stringify(view);
  if (isSame && !replace) return;

  if (replace) {
    state.historyStack[state.historyIndex] = view;
  } else {
    state.historyStack = state.historyStack.slice(0, state.historyIndex + 1);
    state.historyStack.push(view);
    state.historyIndex = state.historyStack.length - 1;
  }

  if (view.type === 'search' && typeof view.query === 'string') {
    state.searchQuery = view.query;
  }

  renderAll();
  el.mainScroll.scrollTo({ top: 0, behavior: 'auto' });

  if (view.type === 'search') {
    setTimeout(() => el.globalSearchInput.focus(), 20);
  }
}

function goBack() {
  if (state.historyIndex > 0) {
    state.historyIndex -= 1;
    renderAll();
  }
}

function goForward() {
  if (state.historyIndex < state.historyStack.length - 1) {
    state.historyIndex += 1;
    renderAll();
  }
}

// Audio & Playback
function loadAndMaybePlay(trackId, sourceId = null, autoPlay = true) {
  const track = trackById.get(trackId);
  if (!track) return;

  if (sourceId) {
    const sourceTracks = getSourceTrackIds(sourceId);
    if (sourceTracks.length > 0 && sourceTracks.includes(trackId)) {
      state.queue = sourceTracks;
      state.queueIndex = sourceTracks.indexOf(trackId);
      state.activeSourceId = sourceId;
    }
    if (collectionById.has(sourceId)) {
      state.recentCollectionIds = [
        sourceId,
        ...state.recentCollectionIds.filter((id) => id !== sourceId)
      ].slice(0, 6);
      saveState();
    }
  } else {
    const idx = state.queue.indexOf(trackId);
    if (idx !== -1) {
      state.queueIndex = idx;
    } else {
      state.queue = [trackId];
      state.queueIndex = 0;
    }
  }

  state.currentTrackId = trackId;
  state.isPlaying = autoPlay;
  audio.loadTrack(track, autoPlay);
  renderPlayerBar();
  renderQueue();
  renderLibrary();
  renderActiveViewMarkers();
}

function playSource(sourceId) {
  const tracks = getSourceTrackIds(sourceId);
  if (!tracks.length) {
    showToast('This list has no tracks yet.');
    return;
  }
  if (state.activeSourceId === sourceId && state.currentTrackId === tracks[state.queueIndex]) {
    togglePlayPause();
    return;
  }
  const startId = state.shuffle
    ? tracks[Math.floor(Math.random() * tracks.length)]
    : tracks[0];
  loadAndMaybePlay(startId, sourceId, true);
}

function togglePlayPause() {
  if (!state.currentTrackId) {
    playSource('col-top50-global');
    return;
  }
  if (state.isPlaying) {
    audio.pause();
    state.isPlaying = false;
  } else {
    if (!audio.track || audio.track.id !== state.currentTrackId) {
      const track = trackById.get(state.currentTrackId);
      if (track) audio.loadTrack(track, true);
    } else {
      audio.play();
    }
    state.isPlaying = true;
  }
  renderPlayerBar();
  renderLibrary();
  renderActiveViewMarkers();
}

function playNext(fromAutoEnd = false) {
  if (!state.queue.length) return;

  if (fromAutoEnd && state.repeatMode === 'one') {
    audio.seek(0);
    audio.play();
    state.isPlaying = true;
    renderPlayerBar();
    return;
  }

  let nextIdx;
  if (state.shuffle && state.queue.length > 1) {
    do {
      nextIdx = Math.floor(Math.random() * state.queue.length);
    } while (nextIdx === state.queueIndex);
  } else {
    nextIdx = state.queueIndex + 1;
    if (nextIdx >= state.queue.length) {
      if (state.repeatMode === 'all' || !fromAutoEnd) {
        nextIdx = 0;
      } else {
        state.isPlaying = false;
        renderPlayerBar();
        renderActiveViewMarkers();
        return;
      }
    }
  }

  state.queueIndex = nextIdx;
  loadAndMaybePlay(state.queue[nextIdx], state.activeSourceId, true);
}

function playPrev() {
  if (audio.currentTime > 3) {
    audio.seek(0);
    return;
  }
  if (!state.queue.length) return;
  const prevIdx = (state.queueIndex - 1 + state.queue.length) % state.queue.length;
  state.queueIndex = prevIdx;
  loadAndMaybePlay(state.queue[prevIdx], state.activeSourceId, true);
}

function toggleShuffle() {
  state.shuffle = !state.shuffle;
  saveState();
  renderPlayerBar();
  showToast(state.shuffle ? 'Shuffle on' : 'Shuffle off');
}

function cycleRepeat() {
  const order = ['off', 'all', 'one'];
  const next = order[(order.indexOf(state.repeatMode) + 1) % order.length];
  state.repeatMode = next;
  saveState();
  renderPlayerBar();
  const labels = { off: 'Repeat off', all: 'Repeat all', one: 'Repeat current track' };
  showToast(labels[next]);
}

function toggleLike(trackId) {
  if (!trackId) return;
  const exists = state.likedIds.includes(trackId);
  if (exists) {
    state.likedIds = state.likedIds.filter((id) => id !== trackId);
    showToast('Removed from Liked Songs');
  } else {
    state.likedIds = [trackId, ...state.likedIds];
    showToast('Added to Liked Songs');
  }
  saveState();
  renderPlayerBar();
  renderLibrary();
  const view = getCurrentView();
  if (view.type === 'liked' || view.type === 'search' || view.type === 'collection' || view.type === 'playlist') {
    renderView();
  }
}

// Playlist CRUD
function createPlaylist(name, description = '') {
  const cleanName = name.trim() || `My Playlist #${state.playlists.length + 1}`;
  const newPlaylist = {
    id: `pl-${Date.now()}`,
    title: cleanName,
    description: description.trim() || 'Custom user playlist',
    trackIds: []
  };
  state.playlists = [newPlaylist, ...state.playlists];
  saveState();
  renderLibrary();
  navigate({ type: 'playlist', id: newPlaylist.id });
  showToast(`Created "${cleanName}"`);
}

function updatePlaylist(playlistId, name, description) {
  const pl = getPlaylistById(playlistId);
  if (!pl) return;
  pl.title = name.trim() || pl.title;
  pl.description = description.trim();
  saveState();
  renderLibrary();
  renderView();
  showToast('Playlist updated');
}

function deletePlaylist(playlistId) {
  const pl = getPlaylistById(playlistId);
  if (!pl) return;
  state.playlists = state.playlists.filter((p) => p.id !== playlistId);
  saveState();
  renderLibrary();
  navigate({ type: 'home' });
  showToast(`Deleted "${pl.title}"`);
}

function addTrackToPlaylist(playlistId, trackId) {
  const pl = getPlaylistById(playlistId);
  if (!pl) return;
  if (pl.trackIds.includes(trackId)) {
    showToast(`Already in "${pl.title}"`);
    return;
  }
  pl.trackIds.push(trackId);
  saveState();
  renderLibrary();
  const view = getCurrentView();
  if (view.type === 'playlist' && view.id === playlistId) {
    renderView();
  }
  showToast(`Added to "${pl.title}"`);
}

function removeTrackFromPlaylist(playlistId, trackId) {
  const pl = getPlaylistById(playlistId);
  if (!pl) return;
  pl.trackIds = pl.trackIds.filter((id) => id !== trackId);
  saveState();
  renderLibrary();
  renderView();
  showToast(`Removed from "${pl.title}"`);
}

// Modals & Menus
function openModal(title, htmlContent, onMount) {
  el.modalTitle.textContent = title;
  el.modalBody.innerHTML = htmlContent;
  el.modalBackdrop.hidden = false;
  if (typeof onMount === 'function') onMount(el.modalBody);
}

function closeModal() {
  el.modalBackdrop.hidden = true;
  el.modalBody.innerHTML = '';
}

function openCreatePlaylistModal(trackIdToAdd = null) {
  openModal(
    'Create playlist',
    `
      <form id="form-create-playlist">
        <div class="form-field">
          <label for="pl-name-input">Playlist name</label>
          <input id="pl-name-input" type="text" maxlength="60" placeholder="My Playlist #${state.playlists.length + 1}" required />
        </div>
        <div class="form-field" style="margin-top: 12px;">
          <label for="pl-desc-input">Description (optional)</label>
          <textarea id="pl-desc-input" rows="2" maxlength="140" placeholder="Add an optional description"></textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-outline-sm" id="cancel-pl-modal">Cancel</button>
          <button type="submit" class="btn-primary-green">Create</button>
        </div>
      </form>
    `,
    (body) => {
      const input = body.querySelector('#pl-name-input');
      input.focus();
      body.querySelector('#cancel-pl-modal').addEventListener('click', closeModal);
      body.querySelector('#form-create-playlist').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = input.value;
        const desc = body.querySelector('#pl-desc-input').value;
        closeModal();
        createPlaylist(title, desc);
        if (trackIdToAdd && state.playlists[0]) {
          addTrackToPlaylist(state.playlists[0].id, trackIdToAdd);
        }
      });
    }
  );
}

function openEditPlaylistModal(playlist) {
  openModal(
    'Edit playlist details',
    `
      <form id="form-edit-playlist">
        <div class="form-field">
          <label for="pl-edit-name">Playlist name</label>
          <input id="pl-edit-name" type="text" maxlength="60" value="${escapeHtml(playlist.title)}" required />
        </div>
        <div class="form-field" style="margin-top: 12px;">
          <label for="pl-edit-desc">Description</label>
          <textarea id="pl-edit-desc" rows="2" maxlength="140">${escapeHtml(playlist.description)}</textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-outline-sm" id="cancel-edit-pl">Cancel</button>
          <button type="submit" class="btn-primary-green">Save</button>
        </div>
      </form>
    `,
    (body) => {
      const input = body.querySelector('#pl-edit-name');
      input.focus();
      body.querySelector('#cancel-edit-pl').addEventListener('click', closeModal);
      body.querySelector('#form-edit-playlist').addEventListener('submit', (e) => {
        e.preventDefault();
        updatePlaylist(playlist.id, input.value, body.querySelector('#pl-edit-desc').value);
        closeModal();
      });
    }
  );
}

function openPremiumModal() {
  openModal(
    'Spotify Premium Preview',
    `
      <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.5;">
        ${state.premiumActive
          ? 'Premium preview mode is currently active in your local web player session.'
          : 'Try Premium features locally: uninterrupted queue control, custom playlist curation, and instant audio synthesis.'}
      </p>
      <ul class="feature-list">
        <li><i class="fa-solid fa-check" aria-hidden="true"></i><span>Ad-free uninterrupted listening</span></li>
        <li><i class="fa-solid fa-check" aria-hidden="true"></i><span>Unlimited skips, shuffle, and repeat-one loop</span></li>
        <li><i class="fa-solid fa-check" aria-hidden="true"></i><span>Custom playlists saved automatically in your browser</span></li>
      </ul>
      <div class="modal-actions">
        <button type="button" class="btn-outline-sm" id="close-prem-modal">Close</button>
        <button type="button" class="btn-primary-green" id="toggle-prem-btn">
          ${state.premiumActive ? 'Disable Preview' : 'Activate Free Preview'}
        </button>
      </div>
    `,
    (body) => {
      body.querySelector('#close-prem-modal').addEventListener('click', closeModal);
      body.querySelector('#toggle-prem-btn').addEventListener('click', () => {
        state.premiumActive = !state.premiumActive;
        saveState();
        renderHeader();
        closeModal();
        showToast(state.premiumActive ? 'Premium preview activated' : 'Returned to standard view');
      });
    }
  );
}

function openInstallModal() {
  openModal(
    'Install Spotify Web Player',
    `
      <p style="font-size: 0.9rem; color: var(--text-secondary); line-height: 1.5;">
        Launch the web player like a native desktop app directly from your browser:
      </p>
      <ul class="feature-list">
        <li><i class="fa-solid fa-desktop" aria-hidden="true"></i><span>Chrome / Edge: Open browser menu and select <strong>Install Spotify - Web Player</strong> or <strong>Cast, save, and share → Create shortcut</strong>.</span></li>
        <li><i class="fa-solid fa-mobile-screen" aria-hidden="true"></i><span>Mobile Safari / Chrome: Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.</span></li>
      </ul>
      <div class="modal-actions">
        <button type="button" class="btn-primary-green" id="close-install-modal">Got it</button>
      </div>
    `,
    (body) => {
      body.querySelector('#close-install-modal').addEventListener('click', closeModal);
    }
  );
}

function openProfileModal() {
  openModal(
    'Account & Keyboard Shortcuts',
    `
      <div style="display: flex; justify-content: space-between; align-items: center; padding-bottom: 12px; border-bottom: 1px solid var(--border-subtle);">
        <div>
          <div style="font-weight: 700;">Web Listener</div>
          <div style="font-size: 0.82rem; color: var(--text-secondary); margin-top: 2px;">
            ${state.likedIds.length} liked tracks · ${state.playlists.length} custom playlists
          </div>
        </div>
        <span style="font-size: 0.8rem; font-weight: 700; color: var(--accent-green-bright);">
          ${state.premiumActive ? 'Premium Preview' : 'Free Plan'}
        </span>
      </div>
      <div class="shortcut-grid">
        <span>Play / Pause</span><span class="kbd">Space</span>
        <span>Seek Forward 5s</span><span class="kbd">Right Arrow</span>
        <span>Seek Backward 5s</span><span class="kbd">Left Arrow</span>
        <span>Mute / Unmute</span><span class="kbd">M</span>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn-outline-sm btn-danger-sm" id="btn-reset-local">Reset Library</button>
        <button type="button" class="btn-primary-green" id="close-profile-modal">Done</button>
      </div>
    `,
    (body) => {
      body.querySelector('#close-profile-modal').addEventListener('click', closeModal);
      body.querySelector('#btn-reset-local').addEventListener('click', () => {
        localStorage.removeItem(STORAGE_KEY);
        state.likedIds = ['trk-1', 'trk-5'];
        state.playlists = [];
        state.premiumActive = false;
        saveState();
        renderAll();
        closeModal();
        showToast('Library reset to defaults');
      });
    }
  );
}

function openPlaylistMenu(anchorBtn, trackId) {
  const rect = anchorBtn.getBoundingClientRect();
  const menu = el.playlistMenu;

  const playlistItems = state.playlists
    .map(
      (pl) => `
      <button type="button" class="context-menu-item" data-add-to-pl="${escapeHtml(pl.id)}">
        <span>${escapeHtml(pl.title)}</span>
        <span style="font-size: 0.75rem; color: var(--text-secondary);">${pl.trackIds.length}</span>
      </button>
    `
    )
    .join('');

  menu.innerHTML = `
    <div class="context-menu-title">Add to playlist</div>
    <button type="button" class="context-menu-item" data-new-pl-for="${escapeHtml(trackId)}">
      <span><i class="fa-solid fa-plus" style="margin-right: 6px;"></i>New playlist</span>
    </button>
    ${playlistItems}
  `;

  menu.hidden = false;
  const top = Math.min(window.innerHeight - menu.offsetHeight - 16, rect.bottom + 6);
  const left = Math.min(window.innerWidth - menu.offsetWidth - 16, Math.max(12, rect.right - menu.offsetWidth));
  menu.style.top = `${top}px`;
  menu.style.left = `${left}px`;

  menu.querySelector('[data-new-pl-for]').addEventListener('click', () => {
    closePlaylistMenu();
    openCreatePlaylistModal(trackId);
  });

  menu.querySelectorAll('[data-add-to-pl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      addTrackToPlaylist(btn.dataset.addToPl, trackId);
      closePlaylistMenu();
    });
  });
}

function closePlaylistMenu() {
  el.playlistMenu.hidden = true;
}

// Rendering
function renderHeader() {
  const view = getCurrentView();
  el.navHome.classList.toggle('active', view.type === 'home' || view.type === 'collection' || view.type === 'playlist' || view.type === 'liked');
  el.navSearch.classList.toggle('active', view.type === 'search');

  el.btnHistoryBack.disabled = state.historyIndex <= 0;
  el.btnHistoryForward.disabled = state.historyIndex >= state.historyStack.length - 1;

  const isSearch = view.type === 'search';
  el.headerSearchWrap.hidden = !isSearch;
  if (isSearch) {
    if (el.globalSearchInput.value !== state.searchQuery) {
      el.globalSearchInput.value = state.searchQuery;
    }
    el.btnClearSearch.hidden = state.searchQuery.length === 0;
  }

  el.btnExplorePremium.textContent = state.premiumActive ? 'Premium Active' : 'Explore Premium';
}

function renderLibrary() {
  const view = getCurrentView();
  const filter = state.libraryFilter;

  document.querySelectorAll('[data-lib-filter]').forEach((chip) => {
    const active = chip.dataset.libFilter === filter;
    chip.classList.toggle('active', active);
    chip.setAttribute('aria-selected', String(active));
  });

  const items = [];

  if (filter === 'all' || filter === 'playlists') {
    const likedActive = view.type === 'liked';
    const likedPlaying = state.activeSourceId === 'liked' && state.isPlaying;
    items.push(`
      <button type="button" class="lib-item ${likedActive ? 'active' : ''} ${likedPlaying ? 'playing' : ''}" data-open-liked="true">
        <div class="lib-item-art liked-art">
          <i class="fa-solid fa-heart" aria-hidden="true"></i>
        </div>
        <div class="lib-item-meta">
          <div class="lib-item-title">Liked Songs</div>
          <div class="lib-item-sub">Playlist · ${state.likedIds.length} songs</div>
        </div>
      </button>
    `);

    state.playlists.forEach((pl) => {
      const isActive = view.type === 'playlist' && view.id === pl.id;
      const isPlaying = state.activeSourceId === pl.id && state.isPlaying;
      const firstTrack = pl.trackIds.length ? trackById.get(pl.trackIds[0]) : null;
      items.push(`
        <button type="button" class="lib-item ${isActive ? 'active' : ''} ${isPlaying ? 'playing' : ''}" data-open-playlist="${escapeHtml(pl.id)}">
          <div class="lib-item-art">
            ${firstTrack
              ? `<img src="${escapeHtml(firstTrack.cover)}" alt="" referrerpolicy="no-referrer">`
              : '<i class="fa-solid fa-music" aria-hidden="true"></i>'}
          </div>
          <div class="lib-item-meta">
            <div class="lib-item-title">${escapeHtml(pl.title)}</div>
            <div class="lib-item-sub">Playlist · ${pl.trackIds.length} songs</div>
          </div>
        </button>
      `);
    });
  }

  COLLECTIONS.filter((col) => {
    if (filter === 'podcasts') return col.type === 'podcast';
    if (filter === 'playlists') return col.type === 'music';
    return true;
  }).forEach((col) => {
    const isActive = view.type === 'collection' && view.id === col.id;
    const isPlaying = state.activeSourceId === col.id && state.isPlaying;
    items.push(`
      <button type="button" class="lib-item ${isActive ? 'active' : ''} ${isPlaying ? 'playing' : ''}" data-open-collection="${escapeHtml(col.id)}">
        <div class="lib-item-art">
          <img src="${escapeHtml(col.cover)}" alt="" referrerpolicy="no-referrer">
        </div>
        <div class="lib-item-meta">
          <div class="lib-item-title">${escapeHtml(col.title)}</div>
          <div class="lib-item-sub">${col.type === 'podcast' ? 'Podcast' : 'Playlist'} · ${escapeHtml(col.creator)}</div>
        </div>
      </button>
    `);
  });

  if (state.playlists.length === 0 && filter !== 'podcasts') {
    items.push(`
      <div class="box">
        <p class="box-p1">Create your first playlist</p>
        <p class="box-p2">It's easy, we'll help you.</p>
        <button type="button" class="badge" id="btn-sidebar-create-pl">Create Playlist</button>
      </div>
    `);
  }

  if (filter !== 'playlists') {
    items.push(`
      <div class="box">
        <p class="box-p1">Let's find some podcasts to follow</p>
        <p class="box-p2">We'll keep you updated on new episodes.</p>
        <button type="button" class="badge" id="btn-sidebar-browse-podcasts">Browse Podcasts</button>
      </div>
    `);
  }

  el.libraryList.innerHTML = items.join('');

  el.libraryList.querySelectorAll('[data-open-liked]').forEach((btn) => {
    btn.addEventListener('click', () => navigate({ type: 'liked' }));
  });
  el.libraryList.querySelectorAll('[data-open-playlist]').forEach((btn) => {
    btn.addEventListener('click', () => navigate({ type: 'playlist', id: btn.dataset.openPlaylist }));
  });
  el.libraryList.querySelectorAll('[data-open-collection]').forEach((btn) => {
    btn.addEventListener('click', () => navigate({ type: 'collection', id: btn.dataset.openCollection }));
  });

  const createPlBtn = document.getElementById('btn-sidebar-create-pl');
  if (createPlBtn) {
    createPlBtn.addEventListener('click', () => openCreatePlaylistModal());
  }

  const browsePodBtn = document.getElementById('btn-sidebar-browse-podcasts');
  if (browsePodBtn) {
    browsePodBtn.addEventListener('click', () => {
      state.homeFilter = 'podcasts';
      navigate({ type: 'home' });
    });
  }
}

function renderCardGrid(collections) {
  return collections
    .map((col) => {
      const isCurrent = state.activeSourceId === col.id && state.isPlaying;
      return `
        <article class="card ${isCurrent ? 'playing' : ''}" data-card-id="${escapeHtml(col.id)}" tabindex="0" role="button" aria-label="Open ${escapeHtml(col.title)}">
          <div class="card-img-wrap">
            <img src="${escapeHtml(col.cover)}" alt="${escapeHtml(col.title)}" class="card-img" referrerpolicy="no-referrer">
            <button type="button" class="card-play-btn" data-play-source="${escapeHtml(col.id)}" aria-label="${isCurrent ? 'Pause' : 'Play'} ${escapeHtml(col.title)}">
              <i class="fa-solid ${isCurrent ? 'fa-pause' : 'fa-play'}" aria-hidden="true"></i>
            </button>
          </div>
          <p class="card-title">${escapeHtml(col.title)}</p>
          <p class="card-info">${escapeHtml(col.description)}</p>
        </article>
      `;
    })
    .join('');
}

function renderHomeView() {
  const filter = state.homeFilter;
  const visibleCollections = COLLECTIONS.filter((c) => filter === 'all' || c.type === filter);

  const quickCols = visibleCollections.slice(0, 6);
  const recentCols = state.recentCollectionIds
    .map((id) => collectionById.get(id))
    .filter((c) => c && (filter === 'all' || c.type === filter));
  const trendingCols = visibleCollections.filter((c) => c.section === 'trending');
  const chartCols = visibleCollections.filter((c) => c.section === 'charts');
  const podcastCols = visibleCollections.filter((c) => c.section === 'podcasts');

  let sectionsHtml = '';
  if (recentCols.length) {
    sectionsHtml += `
      <section class="content-section">
        <div class="section-header">
          <h2 class="section-title">Recently Played</h2>
        </div>
        <div class="cards-container">${renderCardGrid(recentCols)}</div>
      </section>
    `;
  }
  if (trendingCols.length) {
    sectionsHtml += `
      <section class="content-section">
        <div class="section-header">
          <h2 class="section-title">Trending now near you</h2>
        </div>
        <div class="cards-container">${renderCardGrid(trendingCols)}</div>
      </section>
    `;
  }
  if (chartCols.length) {
    sectionsHtml += `
      <section class="content-section">
        <div class="section-header">
          <h2 class="section-title">Featured Charts</h2>
        </div>
        <div class="cards-container">${renderCardGrid(chartCols)}</div>
      </section>
    `;
  }
  if (podcastCols.length) {
    sectionsHtml += `
      <section class="content-section">
        <div class="section-header">
          <h2 class="section-title">Podcasts &amp; Studio Shows</h2>
        </div>
        <div class="cards-container">${renderCardGrid(podcastCols)}</div>
      </section>
    `;
  }

  el.viewContainer.innerHTML = `
    <div class="home-top-bar">
      <h1 class="greeting-title">${getGreeting()}</h1>
      <div class="home-filter-tabs" role="tablist" aria-label="Home content filter">
        <button type="button" class="filter-chip ${filter === 'all' ? 'active' : ''}" data-home-filter="all" role="tab" aria-selected="${filter === 'all'}">All</button>
        <button type="button" class="filter-chip ${filter === 'music' ? 'active' : ''}" data-home-filter="music" role="tab" aria-selected="${filter === 'music'}">Music</button>
        <button type="button" class="filter-chip ${filter === 'podcasts' ? 'active' : ''}" data-home-filter="podcasts" role="tab" aria-selected="${filter === 'podcasts'}">Podcasts</button>
      </div>
    </div>

    <div class="quick-grid">
      ${quickCols
        .map((col) => {
          const isCurrent = state.activeSourceId === col.id && state.isPlaying;
          return `
            <div class="quick-card ${isCurrent ? 'playing' : ''}" data-card-id="${escapeHtml(col.id)}" role="button" tabindex="0">
              <div class="quick-card-art">
                <img src="${escapeHtml(col.cover)}" alt="" referrerpolicy="no-referrer">
              </div>
              <span class="quick-card-title">${escapeHtml(col.title)}</span>
              <button type="button" class="quick-play-mini" data-play-source="${escapeHtml(col.id)}" aria-label="${isCurrent ? 'Pause' : 'Play'} ${escapeHtml(col.title)}">
                <i class="fa-solid ${isCurrent ? 'fa-pause' : 'fa-play'}" aria-hidden="true"></i>
              </button>
            </div>
          `;
        })
        .join('')}
    </div>

    ${sectionsHtml}
  `;

  el.viewContainer.querySelectorAll('[data-home-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.homeFilter = btn.dataset.homeFilter;
      renderHomeView();
    });
  });

  bindCollectionCardHandlers();
}

function renderTrackRows(trackIds, sourceId, customPlaylistId = null) {
  return trackIds
    .map((id, idx) => {
      const track = trackById.get(id);
      if (!track) return '';
      const isCurrent = state.currentTrackId === track.id;
      const isCurrentPlaying = isCurrent && state.isPlaying;
      const isLiked = state.likedIds.includes(track.id);

      return `
        <tr class="track-row ${isCurrent ? 'active' : ''}" data-track-row="${escapeHtml(track.id)}">
          <td class="track-num-cell tabular-nums">
            <span class="track-num-text">${isCurrentPlaying ? '<i class="fa-solid fa-volume-high" aria-hidden="true"></i>' : idx + 1}</span>
            <button type="button" class="track-play-row-btn" data-play-track="${escapeHtml(track.id)}" data-source="${escapeHtml(sourceId)}" aria-label="${isCurrentPlaying ? 'Pause' : 'Play'} ${escapeHtml(track.title)}">
              <i class="fa-solid ${isCurrentPlaying ? 'fa-pause' : 'fa-play'}" aria-hidden="true"></i>
            </button>
          </td>
          <td>
            <div class="track-main-cell">
              <img src="${escapeHtml(track.cover)}" alt="" class="track-thumb" referrerpolicy="no-referrer">
              <div style="min-width: 0;">
                <div class="track-title-text">${escapeHtml(track.title)}</div>
                <div class="track-artist-text">${escapeHtml(track.artist)}</div>
              </div>
            </div>
          </td>
          <td class="track-album-cell">${escapeHtml(track.album)}</td>
          <td class="col-dur tabular-nums">
            <div class="track-actions-cell">
              <button type="button" class="track-action-btn ${isLiked ? 'liked' : ''}" data-like-track="${escapeHtml(track.id)}" title="${isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}" aria-label="Toggle Like">
                <i class="${isLiked ? 'fa-solid' : 'fa-regular'} fa-heart" aria-hidden="true"></i>
              </button>
              <button type="button" class="track-action-btn" data-menu-track="${escapeHtml(track.id)}" title="Add to playlist" aria-label="Add to playlist">
                <i class="fa-solid fa-plus" aria-hidden="true"></i>
              </button>
              ${customPlaylistId
                ? `<button type="button" class="track-action-btn" data-remove-pl-track="${escapeHtml(track.id)}" title="Remove from playlist" aria-label="Remove from playlist"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>`
                : ''}
              <span style="min-width: 38px; text-align: right;">${formatTime(track.duration)}</span>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

function bindTrackRowHandlers(sourceId, customPlaylistId = null) {
  el.viewContainer.querySelectorAll('[data-play-track]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const tid = btn.dataset.playTrack;
      if (state.currentTrackId === tid) {
        togglePlayPause();
      } else {
        loadAndMaybePlay(tid, sourceId || btn.dataset.source, true);
      }
    });
  });

  el.viewContainer.querySelectorAll('[data-track-row]').forEach((row) => {
    row.addEventListener('dblclick', () => {
      const tid = row.dataset.trackRow;
      loadAndMaybePlay(tid, sourceId, true);
    });
  });

  el.viewContainer.querySelectorAll('[data-like-track]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleLike(btn.dataset.likeTrack);
    });
  });

  el.viewContainer.querySelectorAll('[data-menu-track]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openPlaylistMenu(btn, btn.dataset.menuTrack);
    });
  });

  if (customPlaylistId) {
    el.viewContainer.querySelectorAll('[data-remove-pl-track]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeTrackFromPlaylist(customPlaylistId, btn.dataset.removePlTrack);
      });
    });
  }
}

function renderDetailView({ id, title, description, kicker, cover, isLikedView = false, customPlaylist = null, trackIds }) {
  const totalSec = trackIds.reduce((sum, tid) => sum + (trackById.get(tid)?.duration || 0), 0);
  const totalMin = Math.max(1, Math.round(totalSec / 60));
  const isPlayingSource = state.activeSourceId === id && state.isPlaying;

  el.viewContainer.innerHTML = `
    <div class="detail-hero">
      <div class="detail-cover ${isLikedView ? 'liked-art' : ''}">
        ${isLikedView
          ? '<i class="fa-solid fa-heart" aria-hidden="true"></i>'
          : cover
            ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(title)}" referrerpolicy="no-referrer">`
            : '<i class="fa-solid fa-music" style="font-size: 3.5rem; color: rgba(255,255,255,0.6);" aria-hidden="true"></i>'}
      </div>
      <div class="detail-meta">
        <div class="detail-kicker">${escapeHtml(kicker)}</div>
        <h1 class="detail-title">${escapeHtml(title)}</h1>
        <p class="detail-desc">${escapeHtml(description)}</p>
        <div class="detail-stats tabular-nums">${trackIds.length} tracks · ${totalMin} min</div>
      </div>
    </div>

    <div class="detail-actions">
      <button type="button" class="btn-play-large" id="btn-detail-play" aria-label="${isPlayingSource ? 'Pause' : 'Play'} ${escapeHtml(title)}">
        <i class="fa-solid ${isPlayingSource ? 'fa-pause' : 'fa-play'}" aria-hidden="true"></i>
      </button>
      ${customPlaylist
        ? `
          <button type="button" class="btn-outline-sm" id="btn-edit-pl">Edit details</button>
          <button type="button" class="btn-outline-sm btn-danger-sm" id="btn-delete-pl">Delete playlist</button>
        `
        : ''}
    </div>

    ${trackIds.length
      ? `
        <table class="track-table" aria-label="Tracks in ${escapeHtml(title)}">
          <thead>
            <tr>
              <th style="width: 44px; text-align: center;">#</th>
              <th>Title</th>
              <th class="col-album">Album</th>
              <th class="col-dur" style="width: 150px;"><i class="fa-regular fa-clock" aria-hidden="true"></i></th>
            </tr>
          </thead>
          <tbody>
            ${renderTrackRows(trackIds, id, customPlaylist ? customPlaylist.id : null)}
          </tbody>
        </table>
      `
      : `
        <div class="empty-state">
          <h3>It's a bit quiet in here</h3>
          <p>Search for tracks or click the + button next to any song to add it here.</p>
          <button type="button" class="badge" id="btn-empty-find-songs">Find songs</button>
        </div>
      `}
  `;

  document.getElementById('btn-detail-play').addEventListener('click', () => playSource(id));

  if (customPlaylist) {
    document.getElementById('btn-edit-pl').addEventListener('click', () => openEditPlaylistModal(customPlaylist));
    document.getElementById('btn-delete-pl').addEventListener('click', () => deletePlaylist(customPlaylist.id));
  }

  const findBtn = document.getElementById('btn-empty-find-songs');
  if (findBtn) {
    findBtn.addEventListener('click', () => navigate({ type: 'search', query: '' }));
  }

  bindTrackRowHandlers(id, customPlaylist ? customPlaylist.id : null);
}

function renderSearchView() {
  const q = state.searchQuery.trim().toLowerCase();

  if (!q) {
    el.viewContainer.innerHTML = `
      <section class="content-section">
        <div class="section-header">
          <h1 class="section-title">Browse all</h1>
        </div>
        <div class="browse-grid">
          ${BROWSE_CATEGORIES.map(
            (cat) => `
              <button type="button" class="browse-tile" style="background-color: ${cat.color};" data-cat-query="${escapeHtml(cat.query)}">
                <span>${escapeHtml(cat.name)}</span>
              </button>
            `
          ).join('')}
        </div>
      </section>
      <section class="content-section">
        <div class="section-header">
          <h2 class="section-title">All Tracks</h2>
        </div>
        <table class="track-table">
          <thead>
            <tr>
              <th style="width: 44px; text-align: center;">#</th>
              <th>Title</th>
              <th class="col-album">Album</th>
              <th class="col-dur" style="width: 150px;"><i class="fa-regular fa-clock" aria-hidden="true"></i></th>
            </tr>
          </thead>
          <tbody>
            ${renderTrackRows(TRACKS.map((t) => t.id), 'search-all')}
          </tbody>
        </table>
      </section>
    `;

    el.viewContainer.querySelectorAll('[data-cat-query]').forEach((tile) => {
      tile.addEventListener('click', () => {
        state.searchQuery = tile.dataset.catQuery;
        el.globalSearchInput.value = state.searchQuery;
        renderHeader();
        renderSearchView();
      });
    });
    bindTrackRowHandlers('search-all');
    return;
  }

  const matchedTracks = TRACKS.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q) ||
      t.genre.toLowerCase().includes(q) ||
      t.type.toLowerCase().includes(q)
  );

  const matchedCols = COLLECTIONS.filter(
    (c) =>
      c.title.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.creator.toLowerCase().includes(q) ||
      c.type.toLowerCase().includes(q)
  );

  if (!matchedTracks.length && !matchedCols.length) {
    el.viewContainer.innerHTML = `
      <div class="empty-state">
        <h3>No results found for "${escapeHtml(state.searchQuery)}"</h3>
        <p>Please check your spelling or try searching for another artist, genre, or podcast.</p>
        <button type="button" class="badge" id="btn-reset-search">Clear search</button>
      </div>
    `;
    document.getElementById('btn-reset-search').addEventListener('click', () => {
      state.searchQuery = '';
      el.globalSearchInput.value = '';
      renderHeader();
      renderSearchView();
    });
    return;
  }

  el.viewContainer.innerHTML = `
    ${matchedTracks.length
      ? `
        <section class="content-section">
          <div class="section-header">
            <h2 class="section-title">Songs &amp; Episodes</h2>
            <span class="section-subtitle">${matchedTracks.length} found</span>
          </div>
          <table class="track-table">
            <thead>
              <tr>
                <th style="width: 44px; text-align: center;">#</th>
                <th>Title</th>
                <th class="col-album">Album</th>
                <th class="col-dur" style="width: 150px;"><i class="fa-regular fa-clock" aria-hidden="true"></i></th>
              </tr>
            </thead>
            <tbody>
              ${renderTrackRows(matchedTracks.map((t) => t.id), 'search-results')}
            </tbody>
          </table>
        </section>
      `
      : ''}
    ${matchedCols.length
      ? `
        <section class="content-section">
          <div class="section-header">
            <h2 class="section-title">Playlists &amp; Charts</h2>
          </div>
          <div class="cards-container">${renderCardGrid(matchedCols)}</div>
        </section>
      `
      : ''}
  `;

  bindTrackRowHandlers('search-results');
  bindCollectionCardHandlers();
}

function bindCollectionCardHandlers() {
  el.viewContainer.querySelectorAll('[data-play-source]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      playSource(btn.dataset.playSource);
    });
  });

  el.viewContainer.querySelectorAll('[data-card-id]').forEach((card) => {
    card.addEventListener('click', () => {
      navigate({ type: 'collection', id: card.dataset.cardId });
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        navigate({ type: 'collection', id: card.dataset.cardId });
      }
    });
  });
}

function renderView() {
  const view = getCurrentView();
  if (view.type === 'home') {
    renderHomeView();
  } else if (view.type === 'search') {
    renderSearchView();
  } else if (view.type === 'liked') {
    renderDetailView({
      id: 'liked',
      title: 'Liked Songs',
      description: 'All tracks you saved to your personal favorites.',
      kicker: 'Playlist',
      isLikedView: true,
      trackIds: state.likedIds
    });
  } else if (view.type === 'collection') {
    const col = collectionById.get(view.id) || COLLECTIONS[0];
    renderDetailView({
      id: col.id,
      title: col.title,
      description: col.description,
      kicker: col.type === 'podcast' ? 'Podcast' : 'Playlist',
      cover: col.cover,
      trackIds: col.trackIds
    });
  } else if (view.type === 'playlist') {
    const pl = getPlaylistById(view.id);
    if (!pl) {
      navigate({ type: 'home' }, true);
      return;
    }
    const firstTrack = pl.trackIds.length ? trackById.get(pl.trackIds[0]) : null;
    renderDetailView({
      id: pl.id,
      title: pl.title,
      description: pl.description,
      kicker: 'Custom Playlist',
      cover: firstTrack ? firstTrack.cover : null,
      customPlaylist: pl,
      trackIds: pl.trackIds
    });
  }
}

function renderActiveViewMarkers() {
  // Refresh playing states on cards/rows without destroying focus in inputs
  const view = getCurrentView();
  if (view.type !== 'search') {
    renderView();
  } else {
    el.viewContainer.querySelectorAll('[data-track-row]').forEach((row) => {
      const tid = row.dataset.trackRow;
      const isCurrent = state.currentTrackId === tid;
      row.classList.toggle('active', isCurrent);
      const btnIcon = row.querySelector('[data-play-track] i');
      if (btnIcon) {
        btnIcon.className = `fa-solid ${isCurrent && state.isPlaying ? 'fa-pause' : 'fa-play'}`;
      }
    });
  }
}

function renderPlayerBar() {
  const track = trackById.get(state.currentTrackId) || TRACKS[0];
  if (track) {
    el.playerCover.src = track.cover;
    el.playerCover.alt = `${track.title} cover art`;
    el.playerTitle.textContent = track.title;
    el.playerArtist.textContent = track.artist;

    const liked = state.likedIds.includes(track.id);
    el.btnPlayerLike.classList.toggle('liked', liked);
    el.btnPlayerLike.innerHTML = `<i class="${liked ? 'fa-solid' : 'fa-regular'} fa-heart" aria-hidden="true"></i>`;
    el.totTime.textContent = formatTime(track.duration);
  }

  // Play / Pause icon toggle
  el.playIconImg.hidden = state.isPlaying;
  el.pauseIconFa.hidden = !state.isPlaying;
  el.btnPlayPause.setAttribute('aria-label', state.isPlaying ? 'Pause' : 'Play');
  el.btnPlayPause.title = state.isPlaying ? 'Pause (Space)' : 'Play (Space)';

  // Shuffle & Repeat
  el.btnShuffle.classList.toggle('active', state.shuffle);
  el.btnShuffle.setAttribute('aria-pressed', String(state.shuffle));

  el.btnRepeat.classList.toggle('active', state.repeatMode !== 'off');
  el.btnRepeat.dataset.mode = state.repeatMode;
  el.repeatOneBadge.hidden = state.repeatMode !== 'one';

  // Volume
  const effectiveVol = state.isMuted ? 0 : Math.round(state.volume * 100);
  el.volumeBar.value = String(effectiveVol);
  el.volumeBar.style.setProperty('--range-pct', `${effectiveVol}%`);
  if (effectiveVol === 0) {
    el.volumeIcon.className = 'fa-solid fa-volume-xmark';
  } else if (effectiveVol < 45) {
    el.volumeIcon.className = 'fa-solid fa-volume-low';
  } else {
    el.volumeIcon.className = 'fa-solid fa-volume-high';
  }

  // Queue button
  el.btnNowPlayingBar.classList.toggle('active', state.queueOpen);
  el.btnNowPlayingBar.setAttribute('aria-expanded', String(state.queueOpen));
}

function renderProgress(curr, dur) {
  el.currTime.textContent = formatTime(curr);
  el.totTime.textContent = formatTime(dur);
  const pct = dur > 0 ? Math.min(100, Math.max(0, (curr / dur) * 100)) : 0;
  if (!state.isSeeking) {
    el.progressBar.value = String(pct);
  }
  el.progressBar.style.setProperty('--range-pct', `${pct}%`);
}

function renderQueue() {
  el.queueDrawer.hidden = !state.queueOpen;
  if (!state.queueOpen) return;

  const currentTrack = trackById.get(state.currentTrackId);
  const upcomingIds = state.queue.slice(state.queueIndex + 1);

  el.queueBody.innerHTML = `
    <div class="queue-section-label">Now playing</div>
    ${currentTrack
      ? `
        <button type="button" class="queue-item current" data-queue-idx="${state.queueIndex}">
          <img src="${escapeHtml(currentTrack.cover)}" alt="" referrerpolicy="no-referrer">
          <div class="queue-item-meta">
            <div class="queue-item-title">${escapeHtml(currentTrack.title)}</div>
            <div class="queue-item-artist">${escapeHtml(currentTrack.artist)}</div>
          </div>
        </button>
      `
      : ''}
    <div class="queue-section-label" style="margin-top: 16px;">Next up</div>
    ${upcomingIds.length
      ? upcomingIds
          .map((id, offset) => {
            const t = trackById.get(id);
            if (!t) return '';
            const idx = state.queueIndex + 1 + offset;
            return `
              <button type="button" class="queue-item" data-queue-idx="${idx}">
                <img src="${escapeHtml(t.cover)}" alt="" referrerpolicy="no-referrer">
                <div class="queue-item-meta">
                  <div class="queue-item-title">${escapeHtml(t.title)}</div>
                  <div class="queue-item-artist">${escapeHtml(t.artist)}</div>
                </div>
              </button>
            `;
          })
          .join('')
      : '<p style="font-size: 0.84rem; color: var(--text-secondary); padding: 8px 6px;">End of queue.</p>'}
  `;

  el.queueBody.querySelectorAll('[data-queue-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.queueIdx);
      if (!Number.isNaN(idx) && state.queue[idx]) {
        state.queueIndex = idx;
        loadAndMaybePlay(state.queue[idx], state.activeSourceId, true);
      }
    });
  });
}

function renderAll() {
  renderHeader();
  renderLibrary();
  renderView();
  renderPlayerBar();
  renderQueue();
}

// Event Wiring
function init() {
  audio.setVolume(state.volume);
  audio.setMuted(state.isMuted);
  audio.loadTrack(trackById.get(state.currentTrackId) || TRACKS[0], false);

  audio.onTimeUpdate = (curr, dur) => renderProgress(curr, dur);
  audio.onEnded = () => playNext(true);

  // Sidebar & Top Navigation
  document.querySelectorAll('[data-nav="home"]').forEach((btn) => {
    btn.addEventListener('click', () => navigate({ type: 'home' }));
  });
  document.querySelectorAll('[data-nav="search"]').forEach((btn) => {
    btn.addEventListener('click', () => navigate({ type: 'search', query: state.searchQuery }));
  });
  el.btnLibraryHome.addEventListener('click', () => navigate({ type: 'liked' }));
  el.btnCreatePlaylistTop.addEventListener('click', () => openCreatePlaylistModal());
  el.btnToggleLibraryExpand.addEventListener('click', () => {
    state.libraryExpanded = !state.libraryExpanded;
    el.sidebar.classList.toggle('expanded', state.libraryExpanded);
    const icon = el.btnToggleLibraryExpand.querySelector('i');
    icon.className = `fa-solid ${state.libraryExpanded ? 'fa-arrow-left' : 'fa-arrow-right'}`;
  });

  document.querySelectorAll('[data-lib-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.libraryFilter = chip.dataset.libFilter;
      renderLibrary();
    });
  });

  el.btnHistoryBack.addEventListener('click', goBack);
  el.btnHistoryForward.addEventListener('click', goForward);

  // Search Input
  el.globalSearchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    el.btnClearSearch.hidden = state.searchQuery.length === 0;
    renderSearchView();
  });

  el.btnClearSearch.addEventListener('click', () => {
    state.searchQuery = '';
    el.globalSearchInput.value = '';
    el.btnClearSearch.hidden = true;
    renderSearchView();
    el.globalSearchInput.focus();
  });

  // Top Right & Footer Buttons
  el.btnExplorePremium.addEventListener('click', openPremiumModal);
  el.btnInstallApp.addEventListener('click', openInstallModal);
  el.btnUserProfile.addEventListener('click', openProfileModal);
  el.footerShortcutsBtn.addEventListener('click', openProfileModal);
  el.footerPodcastsBtn.addEventListener('click', () => {
    state.homeFilter = 'podcasts';
    navigate({ type: 'home' });
  });

  // Player Bar
  el.btnPlayPause.addEventListener('click', togglePlayPause);
  el.btnNext.addEventListener('click', () => playNext(false));
  el.btnPrev.addEventListener('click', playPrev);
  el.btnShuffle.addEventListener('click', toggleShuffle);
  el.btnRepeat.addEventListener('click', cycleRepeat);
  el.btnPlayerLike.addEventListener('click', () => toggleLike(state.currentTrackId));
  el.playerTitle.addEventListener('click', () => {
    if (state.activeSourceId === 'liked') navigate({ type: 'liked' });
    else if (collectionById.has(state.activeSourceId)) navigate({ type: 'collection', id: state.activeSourceId });
    else if (getPlaylistById(state.activeSourceId)) navigate({ type: 'playlist', id: state.activeSourceId });
  });

  // Progress Seek
  el.progressBar.addEventListener('input', (e) => {
    state.isSeeking = true;
    const pct = Number(e.target.value);
    const previewTime = (pct / 100) * audio.duration;
    el.currTime.textContent = formatTime(previewTime);
    el.progressBar.style.setProperty('--range-pct', `${pct}%`);
  });

  el.progressBar.addEventListener('change', (e) => {
    const pct = Number(e.target.value);
    audio.seek((pct / 100) * audio.duration);
    state.isSeeking = false;
  });

  // Volume & Mute
  el.volumeBar.addEventListener('input', (e) => {
    const val = Number(e.target.value) / 100;
    state.volume = val;
    if (val > 0 && state.isMuted) {
      state.isMuted = false;
      audio.setMuted(false);
    }
    audio.setVolume(val);
    saveState();
    renderPlayerBar();
  });

  el.btnMute.addEventListener('click', () => {
    state.isMuted = !state.isMuted;
    audio.setMuted(state.isMuted);
    saveState();
    renderPlayerBar();
  });

  // Queue Toggle
  el.btnNowPlayingBar.addEventListener('click', () => {
    state.queueOpen = !state.queueOpen;
    renderPlayerBar();
    renderQueue();
  });

  el.btnCloseQueue.addEventListener('click', () => {
    state.queueOpen = false;
    renderPlayerBar();
    renderQueue();
  });

  // Modal Close
  el.btnCloseModal.addEventListener('click', closeModal);
  el.modalBackdrop.addEventListener('click', (e) => {
    if (e.target === el.modalBackdrop) closeModal();
  });

  // Dismiss Context Menu
  document.addEventListener('click', (e) => {
    if (!el.playlistMenu.hidden && !el.playlistMenu.contains(e.target)) {
      closePlaylistMenu();
    }
  });

  // Keyboard Shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Escape' && !el.modalBackdrop.hidden) closeModal();
      return;
    }

    if (e.key === 'Escape') {
      closeModal();
      closePlaylistMenu();
    } else if (e.code === 'Space' && tag !== 'BUTTON') {
      e.preventDefault();
      togglePlayPause();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      audio.seek(audio.currentTime + 5);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      audio.seek(audio.currentTime - 5);
    } else if (e.key.toLowerCase() === 'm') {
      state.isMuted = !state.isMuted;
      audio.setMuted(state.isMuted);
      saveState();
      renderPlayerBar();
    }
  });

  renderAll();
  renderProgress(0, (trackById.get(state.currentTrackId) || TRACKS[0]).duration);
}

init();
