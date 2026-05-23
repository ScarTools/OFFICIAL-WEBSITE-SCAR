const loginSection = document.getElementById('login-section');
const appSection = document.getElementById('app-section');
const loginButton = document.getElementById('login-button');
const loginError = document.getElementById('login-error');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const termsCheckbox = document.getElementById('terms-checkbox');
const storyText = document.getElementById('story-text');
const photoInput = document.getElementById('photo-input');
const videoInput = document.getElementById('video-input');
const postButton = document.getElementById('post-button');
const postsContainer = document.getElementById('posts');

// New elements
const userStatus = document.getElementById('user-status');
const logoutButton = document.getElementById('logout-button');
const sortSelect = document.getElementById('sort-select');
const filterButtons = document.querySelectorAll('.filter-button');
const statsTotal = document.getElementById('stats-total');
const statsLive = document.getElementById('stats-live');
const statsFolders = document.getElementById('stats-folders');
const featuredFoldersContainer = document.getElementById('featured-folders');
const livePulse = document.getElementById('live-pulse');
const uploadStreak = document.getElementById('upload-streak');
const systemAlert = document.getElementById('system-alert');
const toggleThemeButton = document.getElementById('toggle-theme-button');
const shareButton = document.getElementById('share-button');
const tiktokSignInButton = document.getElementById('tiktok-signin-button');
const recentActionsContainer = document.getElementById('recent-actions');
const sessionMessage = document.getElementById('session-message');
const clearSearchButton = document.getElementById('clear-search-button');
const clearMyUploadsButton = document.getElementById('clear-my-uploads-button');
const searchInput = document.getElementById('search-input');
const searchResults = document.getElementById('search-results');
const previewContainer = document.getElementById('preview-container');
const previewMedia = document.getElementById('preview-media');
const livePreviewContainer = document.getElementById('live-preview-container');
const livePreviewMedia = document.getElementById('live-preview-media');
const liveVideoInput = document.getElementById('live-video-input');
const postLiveButton = document.getElementById('post-live-button');
const liveRecordingsContainer = document.getElementById('live-recordings');
const folderInput = document.getElementById('folder-input');
const liveFolderInput = document.getElementById('live-folder-input');

let currentFilter = 'all';
let currentSort = 'newest';
let activeQuery = '';

const STORAGE_KEY = 'scar_on_tt_posts';
const SESSION_USER = 'scar_on_tt_user';
// Configure your Discord Incoming Webhook URL here (client-side). Leave empty to use the local proxy.
// IMPORTANT: Putting a webhook URL in client-side code exposes it publicly.
// For production, run the proxy (server/index.js) and do NOT set this value.
const DISCORD_WEBHOOK_URL = ''; // e.g. 'https://discord.com/api/webhooks/ID/TOKEN'
// If you run the proxy, set PROXY_ENDPOINT to point to it (relative or absolute).
const PROXY_ENDPOINT = '/api/webhook';
// If your proxy requires an API key, set it here (or leave empty if none).
const PROXY_API_KEY = '';

async function sendToDiscord(message) {
  if (DISCORD_WEBHOOK_URL) {
    try {
      await fetch(DISCORD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: message }),
      });
      return;
    } catch (err) {
      console.error('Failed to send to Discord webhook directly:', err);
    }
  }

  // Try proxy endpoint if available
  if (PROXY_ENDPOINT) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (PROXY_API_KEY) headers['x-api-key'] = PROXY_API_KEY;
      await fetch(PROXY_ENDPOINT, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content: message }),
      });
      return;
    } catch (err) {
      console.error('Failed to send to proxy endpoint:', err);
    }
  }

  console.warn('No Discord webhook or proxy configured. Message not sent:', message);
}

function showError(message) {
  loginError.textContent = message;
}

function setLoggedInUser(user) {
  // Accept either a username string or an object { name, provider }
  if (typeof user === 'string') {
    sessionStorage.setItem(SESSION_USER, JSON.stringify({ name: user }));
  } else if (user && typeof user === 'object') {
    sessionStorage.setItem(SESSION_USER, JSON.stringify(user));
  }
}

function getLoggedInUserMeta() {
  const raw = sessionStorage.getItem(SESSION_USER);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return { name: parsed.name || parsed.username || null, provider: parsed.provider || null };
  } catch (e) {
    return { name: String(raw), provider: null };
  }
}

function getLoggedInUser() {
  const meta = getLoggedInUserMeta();
  return meta ? meta.name : null;
}

function loadPosts() {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored ? JSON.parse(stored) : [];
}

function savePosts(posts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
}

function formatTimestamp(ts) {
  try {
    return new Date(ts).toLocaleString();
  } catch (e) {
    return '';
  }
}

function sortPosts(posts) {
  return posts.slice().sort((a, b) => {
    if (currentSort === 'oldest') return a.timestamp - b.timestamp;
    return b.timestamp - a.timestamp;
  });
}

function updateStats() {
  const posts = loadPosts();
  const folders = new Set(posts.filter(p => p.folderName).map(p => p.folderName.toLowerCase()));
  statsTotal.textContent = posts.length;
  statsLive.textContent = posts.filter(p => p.type === 'live').length;
  statsFolders.textContent = folders.size;
  updateFeaturedFolders(posts);
  updateSessionStatus(posts);

  const currentUser = getLoggedInUser();
  if (clearMyUploadsButton) {
    clearMyUploadsButton.classList.toggle('hidden', !currentUser || !posts.some(p => p.username === currentUser));
  }
}

function updateFeaturedFolders(posts) {
  if (!featuredFoldersContainer) return;
  if (!posts.length) {
    featuredFoldersContainer.textContent = 'No folders yet.';
    return;
  }

  const folderCounts = posts
    .filter(p => p.folderName)
    .reduce((acc, post) => {
      const key = post.folderName.trim();
      if (!key) return acc;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

  const topFolders = Object.entries(folderCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  if (!topFolders.length) {
    featuredFoldersContainer.textContent = 'No folders yet.';
    return;
  }

  featuredFoldersContainer.innerHTML = topFolders
    .map(([folder, count]) => `
      <div class="featured-item">
        <span>${escapeHtml(folder)}</span>
        <strong>${count} upload${count === 1 ? '' : 's'}</strong>
      </div>
    `)
    .join('');
}

function updateSessionStatus(posts) {
  if (livePulse) {
    const postCount = posts.length;
    livePulse.textContent = postCount > 8 ? 'Insane' : postCount > 4 ? 'Hot' : 'Stable';
  }
  if (uploadStreak) {
    uploadStreak.textContent = `${posts.length} upload${posts.length === 1 ? '' : 's'}`;
  }
  if (systemAlert) {
    systemAlert.textContent = posts.length > 12 ? 'High activity' : 'No issues';
  }
}

function updateSessionMessage(message) {
  if (!sessionMessage) return;
  sessionMessage.textContent = message || 'Ready to post your next exposure.';
}

function addRecentAction(message) {
  if (!recentActionsContainer) return;
  const entry = document.createElement('div');
  entry.className = 'recent-action-item';
  entry.textContent = `${new Date().toLocaleTimeString()} — ${message}`;
  recentActionsContainer.prepend(entry);
  const maxItems = 6;
  while (recentActionsContainer.childElementCount > maxItems) {
    recentActionsContainer.removeChild(recentActionsContainer.lastChild);
  }
}

function toggleTheme() {
  document.body.classList.toggle('neon-theme');
  const enabled = document.body.classList.contains('neon-theme');
  localStorage.setItem('scar_on_tt_theme', enabled ? 'neon' : 'dark');
  updateSessionMessage(enabled ? 'Neon mode activated.' : 'Neon mode disabled.');
  addRecentAction(`Theme ${enabled ? 'enabled' : 'disabled'}`);
}

function copyShareLink() {
  const url = window.location.href;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      updateSessionMessage('Site URL copied to clipboard.');
      addRecentAction('Copied site URL.');
    }).catch(() => {
      alert('Copy failed. Please copy the URL manually.');
    });
    return;
  }
  window.prompt('Copy this link', url);
}



function updateUserStatus() {
  const meta = getLoggedInUserMeta();
  if (meta && meta.name) {
    userStatus.innerHTML = `Signed in as ${escapeHtml(meta.name)}${meta.provider ? ` <span class="provider-badge">${escapeHtml(meta.provider)}</span>` : ''}`;
    logoutButton.classList.remove('hidden');
  } else {
    userStatus.textContent = 'Not signed in';
    logoutButton.classList.add('hidden');
  }
}

function showMediaPreview(file, targetContainer) {
  if (!file) {
    targetContainer.innerHTML = '';
    return;
  }
  const fileType = file.type;
  if (fileType.startsWith('image/')) {
    targetContainer.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="Preview image" />`;
  } else if (fileType.startsWith('video/')) {
    targetContainer.innerHTML = `<video controls src="${URL.createObjectURL(file)}"></video>`;
  } else {
    targetContainer.innerHTML = `<div class="preview-file">Selected file: ${escapeHtml(file.name)}</div>`;
  }
}

function updatePreview() {
  const photoFile = photoInput.files[0];
  const videoFile = videoInput.files[0];
  if (!previewContainer || !previewMedia) return;

  if (videoFile) {
    previewContainer.classList.remove('hidden');
    showMediaPreview(videoFile, previewMedia);
    return;
  }

  if (photoFile) {
    previewContainer.classList.remove('hidden');
    showMediaPreview(photoFile, previewMedia);
    return;
  }

  previewContainer.classList.add('hidden');
  previewMedia.innerHTML = '';
}

function updateLivePreview() {
  const liveFile = liveVideoInput.files[0];
  if (!livePreviewContainer || !livePreviewMedia) return;

  if (liveFile) {
    livePreviewContainer.classList.remove('hidden');
    showMediaPreview(liveFile, livePreviewMedia);
    return;
  }

  livePreviewContainer.classList.add('hidden');
  livePreviewMedia.innerHTML = '';
}

function renderPosts(filter = {}) {
  const effectiveFilter = { ...filter };
  if (currentFilter !== 'all') {
    effectiveFilter.type = currentFilter;
  }
  const posts = loadPosts();
  let filtered = posts.slice();

  if (effectiveFilter.username) {
    filtered = filtered.filter(p => p.username && p.username.toLowerCase() === effectiveFilter.username.toLowerCase());
  }
  if (effectiveFilter.query) {
    const q = effectiveFilter.query.toLowerCase();
    filtered = filtered.filter(p => (p.username && p.username.toLowerCase().includes(q)) || (p.story && p.story.toLowerCase().includes(q)) || (p.folderName && p.folderName.toLowerCase().includes(q)));
  }
  if (effectiveFilter.timestamp) {
    filtered = filtered.filter(p => p.timestamp === Number(effectiveFilter.timestamp));
  }
  if (effectiveFilter.type) {
    filtered = filtered.filter(p => p.type === effectiveFilter.type);
  }
  if (effectiveFilter.folderName) {
    filtered = filtered.filter(p => p.folderName && p.folderName.toLowerCase() === effectiveFilter.folderName.toLowerCase());
  }

  filtered = sortPosts(filtered);

  if (!filtered.length) {
    postsContainer.innerHTML = '<p>No posts match your search.</p>';
    return;
  }

  const currentUser = getLoggedInUser();
  postsContainer.innerHTML = filtered
    .map(post => {
      const mediaHtml = [];
      if (post.photoData) {
        mediaHtml.push(`<img src="${post.photoData}" alt="Uploaded photo" />`);
      }
      if (post.videoData) {
        mediaHtml.push(`<video controls src="${post.videoData}"></video>`);
      }
      const time = formatTimestamp(post.timestamp);
      const canDelete = currentUser && post.username && currentUser === post.username;
      const folderHtml = post.folderName ? `<div class="post-folder">Folder: ${escapeHtml(post.folderName)}</div>` : '';
      const badge = `<span class="badge ${post.type === 'live' ? 'type-live' : 'type-post'}">${post.type === 'live' ? 'Live' : 'Post'}</span>`;
      const deleteButtonHtml = canDelete ? `<button class="delete-button" data-ts="${post.timestamp}" title="Delete this upload">Delete</button>` : '';
      return `
        <article class="post-card">
          <div class="post-card-header">
            <div class="post-card-title">
              <h3>${escapeHtml(post.username)} posted</h3>
              ${badge}
            </div>
            ${deleteButtonHtml}
          </div>
          ${folderHtml}
          <div class="post-meta"><span class="post-time" data-ts="${post.timestamp}">${time}</span></div>
          <p>${escapeHtml(post.story || 'No description provided.')}</p>
          <div class="post-media">${mediaHtml.join('')}</div>
        </article>
      `;
    })
    .join('');
}

function renderLiveRecordings() {
  const posts = loadPosts();
  const lives = posts.filter(p => p.type === 'live');
  if (!lives.length) {
    liveRecordingsContainer.innerHTML = '<p>No live recordings yet.</p>';
    return;
  }
  const currentUser = getLoggedInUser();
  liveRecordingsContainer.innerHTML = lives.map(l => {
    const canDelete = currentUser && l.username && currentUser === l.username;
    const folderHtml = l.folderName ? `<div class="post-folder">Folder: ${escapeHtml(l.folderName)}</div>` : '';
    return `
    <article class="post-card">
      <div class="post-card-header">
        <div class="post-card-title">
          <h3>${escapeHtml(l.username)} (Live Recording)</h3>
          <span class="badge type-live">Live</span>
        </div>
        ${canDelete ? `<button class="delete-button" data-ts="${l.timestamp}" title="Delete this live recording">Delete</button>` : ''}
      </div>
      ${folderHtml}
      <div class="post-meta"><span class="post-time" data-ts="${l.timestamp}">${formatTimestamp(l.timestamp)}</span></div>
      <div class="post-media">${l.videoData ? `<video controls src="${l.videoData}"></video>` : ''}</div>
    </article>
  `}).join('');
}

function escapeHtml(text) {
  return (text || '').replace(/[&<>"']/g, tag => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[tag]));
}

function showApp() {
  loginSection.classList.add('hidden');
  appSection.classList.remove('hidden');
  updateUserStatus();
  updateStats();
  renderPosts({ query: activeQuery });
  renderLiveRecordings();
}

function handleLogin() {
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  const termsAccepted = termsCheckbox.checked;

  if (!username || !password) {
    showError('Please enter both username and password.');
    return;
  }

  if (!termsAccepted) {
    showError('You must accept the terms and conditions to proceed.');
    return;
  }

  setLoggedInUser(username);
  showError('');
  showApp();
  addRecentAction(`Signed in as ${username}`);
  // notify Discord about login
  sendToDiscord(`[Scar_OnTT] Login: ${username} logged in at ${new Date().toISOString()}`);
}

function handleTikTokSignIn() {
  // Start server-side OAuth flow by redirecting to the server auth entrypoint.
  // The server will redirect to TikTok and then back to this site with ?tiktok_user=...
  const origin = window.location.origin || '';
  const redirect = encodeURIComponent(origin);
  window.location.href = `/auth/tiktok?redirect=${redirect}`;
}

// On page load, handle OAuth callback param from server (tiktok_user)
function handleOAuthCallbackParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const tuser = params.get('tiktok_user');
    if (tuser) {
      const username = tuser.startsWith('@') ? tuser : `@${tuser}`;
      setLoggedInUser({ name: username, provider: 'TikTok' });
      addRecentAction(`Signed in with TikTok as ${username}`);
      // Remove param from URL without reloading
      params.delete('tiktok_user');
      const base = window.location.pathname + (params.toString() ? `?${params.toString()}` : '');
      window.history.replaceState({}, '', base);
      showApp();
    }
  } catch (e) {
    console.warn('OAuth callback handling failed', e);
  }
}

function handleLogout() {
  const username = getLoggedInUser();
  sessionStorage.removeItem(SESSION_USER);
  searchInput.value = '';
  activeQuery = '';
  searchResults.innerHTML = '';
  loginSection.classList.remove('hidden');
  appSection.classList.add('hidden');
  updateUserStatus();
  if (clearSearchButton) clearSearchButton.classList.add('hidden');
  if (clearMyUploadsButton) clearMyUploadsButton.classList.add('hidden');
  addRecentAction(`Signed out ${username || 'guest'}`);
  sendToDiscord(`[Scar_OnTT] Logout: ${username || 'unknown'} at ${new Date().toISOString()}`);
}

function handleFilterChange(filterType) {
  currentFilter = filterType;
  filterButtons.forEach(button => button.classList.toggle('active', button.dataset.filter === filterType));
  updateSessionMessage(`Showing ${filterType === 'all' ? 'all uploads' : filterType === 'post' ? 'posts' : 'live recordings'}.`);
  addRecentAction(`Filter set to ${filterType}`);
  renderPosts({ query: activeQuery });
}

function handleSortChange() {
  currentSort = sortSelect.value;
  updateSessionMessage(`Sorted by ${sortSelect.value.replace(/^(.)/, m => m.toUpperCase())}.`);
  addRecentAction(`Sort order changed to ${sortSelect.value}`);
  renderPosts({ query: activeQuery });
}

function clearSearch() {
  activeQuery = '';
  searchInput.value = '';
  searchResults.innerHTML = '';
  if (clearSearchButton) clearSearchButton.classList.add('hidden');
  updateSessionMessage('Search cleared. Showing all uploads.');
  addRecentAction('Search cleared');
  renderPosts();
}

function clearMyUploads() {
  const username = getLoggedInUser();
  if (!username) return;
  if (!confirm('Delete all uploads you created during this session?')) return;

  const posts = loadPosts().filter(p => p.username !== username);
  savePosts(posts);
  renderPosts({ query: activeQuery });
  renderLiveRecordings();
  updateStats();
  updateUserStatus();
  updateSessionMessage('Your uploads have been removed.');
  addRecentAction('Cleared my uploads');
  sendToDiscord(`[Scar_OnTT] Cleared uploads for ${username} at ${new Date().toISOString()}`);
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

async function handlePost() {
  const username = getLoggedInUser();
  if (!username) {
    alert('You must sign in again to post.');
    return;
  }

  const story = storyText.value.trim();
  const photoFile = photoInput.files[0];
  const videoFile = videoInput.files[0];

  if (!story && !photoFile && !videoFile) {
    alert('Please add text, a photo, or a video before posting.');
    return;
  }

  const photoData = await readFileAsDataURL(photoFile);
  const videoData = await readFileAsDataURL(videoFile);

  const folderName = (folderInput && folderInput.value || '').trim();
  if (!folderName) {
    alert('Please provide a folder / person name before posting.');
    return;
  }
  const posts = loadPosts();
  posts.unshift({
    username,
    story,
    photoData,
    videoData,
    timestamp: Date.now(),
    type: 'post',
    folderName,
  });
  savePosts(posts);

  storyText.value = '';
  photoInput.value = '';
  videoInput.value = '';
  if (folderInput) folderInput.value = '';
  updatePreview();
  updateStats();
  renderPosts();
  renderLiveRecordings();  addRecentAction(`Posted to ${folderName}`);  // notify Discord about new post
  const attachmentNote = `${photoFile ? 'photo' : ''}${photoFile && videoFile ? ' & ' : ''}${videoFile ? 'video' : ''}` || 'no attachments';
  sendToDiscord(`[Scar_OnTT] New post by ${username} in folder "${folderName}" at ${new Date().toISOString()}\n${story ? `Text: ${story}` : ''}\nAttachments: ${attachmentNote}`);
}

async function handleLivePost() {
  const username = getLoggedInUser();
  if (!username) {
    alert('You must sign in to post a live recording.');
    return;
  }
  const videoFile = liveVideoInput.files[0];
  if (!videoFile) {
    alert('Please choose a video file to upload.');
    return;
  }
  const videoData = await readFileAsDataURL(videoFile);
  const folderName = (liveFolderInput && liveFolderInput.value || '').trim();
  if (!folderName) {
    alert('Please provide a folder / person name for this live recording.');
    return;
  }
  const posts = loadPosts();
  posts.unshift({
    username,
    story: '',
    photoData: null,
    videoData,
    timestamp: Date.now(),
    type: 'live',
    folderName,
  });
  savePosts(posts);
  liveVideoInput.value = '';
  if (liveFolderInput) liveFolderInput.value = '';
  updateLivePreview();
  updateStats();
  renderLiveRecordings();
  renderPosts();
  addRecentAction(`Uploaded live recording to ${folderName}`);
  sendToDiscord(`[Scar_OnTT] New live recording by ${username} in folder "${folderName}" at ${new Date().toISOString()}`);
}

function handleSearchInput() {
  const q = (searchInput.value || '').trim();
  activeQuery = q;
  if (clearSearchButton) {
    clearSearchButton.classList.toggle('hidden', !q);
  }
  if (!q) {
    searchResults.innerHTML = '';
    renderPosts();
    return;
  }
  const posts = loadPosts();
  const matched = posts.filter(p => (p.username && p.username.toLowerCase().includes(q)) || (p.story && p.story.toLowerCase().includes(q)) || (p.folderName && p.folderName.toLowerCase().includes(q)));
  const usernames = Array.from(new Set(matched.map(m => m.username))).filter(Boolean);
  const folders = Array.from(new Set(matched.map(m => m.folderName))).filter(Boolean);
  if (!usernames.length && !folders.length) {
    searchResults.innerHTML = '<div class="search-result-item">No matches</div>';
    renderPosts({ query: q });
    return;
  }
  const items = [];
  usernames.forEach(u => items.push({ type: 'username', value: u }));
  folders.forEach(f => items.push({ type: 'folder', value: f }));
  searchResults.innerHTML = items.map(i => `<div class="search-result-item" data-type="${i.type}" data-value="${encodeURIComponent(i.value)}">${escapeHtml(i.type)}: ${escapeHtml(i.value)}</div>`).join('');
  renderPosts({ query: q });
}

// Click handlers for dynamic items (search-result-item and post-time)
document.addEventListener('click', (e) => {
  const target = e.target;
  if (target.classList.contains('search-result-item')) {
    const type = target.getAttribute('data-type');
    let value = target.getAttribute('data-value');
    if (value) value = decodeURIComponent(value);
    if (type === 'username' && value) {
      searchInput.value = value;
      searchResults.innerHTML = '';
      renderPosts({ username: value });
    } else if (type === 'folder' && value) {
      searchInput.value = value;
      searchResults.innerHTML = '';
      renderPosts({ folderName: value });
    }
  }
  if (target.classList.contains('post-time')) {
    const ts = target.getAttribute('data-ts');
    if (ts) {
      renderPosts({ timestamp: ts });
    }
  }
  if (target.classList.contains('delete-button')) {
    const ts = target.getAttribute('data-ts');
    if (!ts) return;
    const posts = loadPosts();
    const toDelete = posts.find(p => String(p.timestamp) === String(ts));
    const currentUser = getLoggedInUser();
    if (!toDelete) return;
    if (!currentUser || toDelete.username !== currentUser) {
      alert('You can only delete your own uploads.');
      return;
    }
    if (!confirm('Delete this upload permanently?')) return;
    const remaining = posts.filter(p => String(p.timestamp) !== String(ts));
    savePosts(remaining);
    updateStats();
    updateSessionMessage('Upload deleted. Dashboard refreshed.');
    addRecentAction(`Deleted upload from ${formatTimestamp(Number(ts))}`);
    renderPosts();
    renderLiveRecordings();
    sendToDiscord(`[Scar_OnTT] Deleted post by ${currentUser} at ${new Date().toISOString()} (original: ${new Date(Number(ts)).toISOString()}) Folder: ${toDelete.folderName || 'N/A'}`);
  }
});

loginButton.addEventListener('click', handleLogin);
postButton.addEventListener('click', handlePost);
postLiveButton.addEventListener('click', handleLivePost);
logoutButton.addEventListener('click', handleLogout);
sortSelect.addEventListener('change', handleSortChange);
filterButtons.forEach(button => button.addEventListener('click', () => handleFilterChange(button.dataset.filter)));
clearSearchButton.addEventListener('click', clearSearch);
clearMyUploadsButton.addEventListener('click', clearMyUploads);
toggleThemeButton.addEventListener('click', toggleTheme);
if (tiktokSignInButton) tiktokSignInButton.addEventListener('click', handleTikTokSignIn);
shareButton.addEventListener('click', copyShareLink);
searchInput.addEventListener('input', handleSearchInput);
photoInput.addEventListener('change', updatePreview);
videoInput.addEventListener('change', updatePreview);
liveVideoInput.addEventListener('change', updateLivePreview);

const existingUser = getLoggedInUser();
if (existingUser) {
  showApp();
  sendToDiscord(`[Scar_OnTT] Return visit by ${existingUser} at ${new Date().toISOString()}`);
} else {
  loginSection.classList.remove('hidden');
  sendToDiscord(`[Scar_OnTT] Visitor opened login page at ${new Date().toISOString()}`);
}

// process OAuth callback params if present
handleOAuthCallbackParams();
