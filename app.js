// ============================================================
// GRATITUDE — Main Application Logic
// ============================================================

// ------------------------------------------------------------
// Browser Fingerprint (for rate limiting — 1 thanks/day)
// ------------------------------------------------------------
function generateFingerprint() {
  const raw = [
    navigator.userAgent,
    navigator.language,
    screen.width + 'x' + screen.height,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    navigator.hardwareConcurrency || 'unknown'
  ].join('|');

  // Simple hash
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const chr = raw.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return 'fp_' + Math.abs(hash).toString(36);
}

const FINGERPRINT = generateFingerprint();

// ------------------------------------------------------------
// Floating Wall
// ------------------------------------------------------------
const floatingContainer = document.getElementById('floating-wall');
const COLORS = [
  ['#fff8e7', '#8b6914'],
  ['#e8f5e9', '#2e7d32'],
  ['#e3f2fd', '#1565c0'],
  ['#fce4ec', '#880e4f'],
  ['#f3e5f5', '#6a1b9a'],
  ['#e0f7fa', '#00695c'],
];

function createFloatingCard(entry) {
  const card = document.createElement('div');
  card.className = 'float-card';

  const colorPair = COLORS[Math.floor(Math.random() * COLORS.length)];
  card.style.background = colorPair[0];
  card.style.color = colorPair[1];
  card.style.left = Math.random() * 88 + 'vw';
  card.style.animationDuration = (18 + Math.random() * 18) + 's';
  card.style.animationDelay = (Math.random() * 10) + 's';

  const msg = entry.message.length > 80 ? entry.message.slice(0, 80) + '…' : entry.message;

  card.innerHTML = `
    <span class="float-to">✦ ${entry.recipient}</span>
    <p class="float-msg">${escapeHtml(msg)}</p>
    ${entry.gif_url ? `<img class="float-gif" src="${entry.gif_url}" alt="gif" />` : ''}
  `;

  floatingContainer.appendChild(card);

  // Remove card after animation ends to keep DOM clean
  card.addEventListener('animationend', () => card.remove());
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function fetchWall() {
  try {
    const res = await fetch(`${CONFIG.APPS_SCRIPT_URL}?type=wall`);
    const data = await res.json();
    if (data.success && data.wall.length > 0) {
      // Stagger card creation
      data.wall.forEach((entry, i) => {
        setTimeout(() => createFloatingCard(entry), i * 400);
      });
    }
  } catch (err) {
    console.error('Wall fetch failed:', err);
  }
}

// ------------------------------------------------------------
// Populate recipient dropdown
// ------------------------------------------------------------
function populateRecipients() {
  const select = document.getElementById('recipient');
  CONFIG.RECIPIENTS.sort().forEach(name => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  });
}

// ------------------------------------------------------------
// Character counter
// ------------------------------------------------------------
const messageInput = document.getElementById('message');
const charCount = document.getElementById('char-count');
if (messageInput && charCount) {
  messageInput.addEventListener('input', () => {
    const len = messageInput.value.length;
    charCount.textContent = `${len}/500`;
    charCount.style.color = len > 450 ? '#e53935' : '#999';
  });
}

// ------------------------------------------------------------
// GIF Picker
// ------------------------------------------------------------
let selectedGifUrl = '';

async function searchGiphy(query) {
  if (!CONFIG.GIPHY_API_KEY || CONFIG.GIPHY_API_KEY === 'YOUR_GIPHY_API_KEY_HERE') return;
  const url = `https://api.giphy.com/v1/gifs/search?api_key=${CONFIG.GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=12&rating=g`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    renderGifResults(data.data);
  } catch (e) {
    console.error('Giphy search failed:', e);
  }
}

function renderGifResults(gifs) {
  const grid = document.getElementById('gif-grid');
  grid.innerHTML = '';
  gifs.forEach(gif => {
    const img = document.createElement('img');
    img.src = gif.images.fixed_height_small.url;
    img.dataset.full = gif.images.downsized_medium.url;
    img.className = 'gif-thumb';
    img.title = gif.title;
    img.addEventListener('click', () => {
      selectedGifUrl = img.dataset.full;
      document.getElementById('gif-preview').src = selectedGifUrl;
      document.getElementById('gif-preview-wrap').style.display = 'block';
      closeGifModal();
    });
    grid.appendChild(img);
  });
}

function openGifModal() {
  document.getElementById('gif-modal').style.display = 'flex';
  document.getElementById('gif-search-input').focus();
}

function closeGifModal() {
  document.getElementById('gif-modal').style.display = 'none';
}

function clearGif() {
  selectedGifUrl = '';
  document.getElementById('gif-preview-wrap').style.display = 'none';
  document.getElementById('gif-preview').src = '';
}

// ------------------------------------------------------------
// Form Submission
// ------------------------------------------------------------
const form = document.getElementById('thanks-form');
const submitBtn = document.getElementById('submit-btn');
const toastEl = document.getElementById('toast');

function showToast(msg, type = 'success') {
  toastEl.textContent = msg;
  toastEl.className = `toast toast--${type} toast--show`;
  setTimeout(() => toastEl.className = 'toast', 3500);
}

// Check local rate limit first (before hitting server)
function hasSubmittedToday() {
  const stored = localStorage.getItem('gratitude_last_submit');
  if (!stored) return false;
  return new Date(stored).toDateString() === new Date().toDateString();
}

function markSubmittedToday() {
  localStorage.setItem('gratitude_last_submit', new Date().toISOString());
}

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const recipient = document.getElementById('recipient').value;
    const message = document.getElementById('message').value.trim();
    const imageUrl = document.getElementById('image-url').value.trim();

    if (!recipient) { showToast('Please choose a recipient.', 'error'); return; }
    if (message.length < 10) { showToast('Please write a longer message!', 'error'); return; }

    if (hasSubmittedToday()) {
      showToast('You've already shared gratitude today. Come back tomorrow! 🌸', 'info');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';

    try {
      const res = await fetch(CONFIG.APPS_SCRIPT_URL, {
        method: 'POST',
        body: JSON.stringify({
          recipient,
          message,
          gif_url: selectedGifUrl,
          image_url: imageUrl,
          fingerprint: FINGERPRINT
        })
      });

      const data = await res.json();

      if (data.success) {
        markSubmittedToday();
        showToast('Your gratitude has been sent! 🌻', 'success');
        form.reset();
        clearGif();
        charCount.textContent = '0/500';
        selectedGifUrl = '';
      } else {
        showToast(data.error || 'Something went wrong.', 'error');
      }
    } catch (err) {
      showToast('Could not send. Check your connection.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Gratitude';
    }
  });
}

// ------------------------------------------------------------
// Leaderboard (leaderboard.html only)
// ------------------------------------------------------------
async function fetchLeaderboard(period = 'all') {
  const container = document.getElementById('leaderboard-list');
  if (!container) return;

  container.innerHTML = '<p class="loading">Loading…</p>';

  try {
    const res = await fetch(`${CONFIG.APPS_SCRIPT_URL}?type=leaderboard&period=${period}`);
    const data = await res.json();

    if (!data.success || data.leaderboard.length === 0) {
      container.innerHTML = '<p class="empty">No gratitude yet. Be the first!</p>';
      return;
    }

    container.innerHTML = '';
    const medals = ['🥇', '🥈', '🥉'];

    data.leaderboard.forEach((person, i) => {
      const card = document.createElement('div');
      card.className = `lb-card ${i < 3 ? 'lb-card--top' : ''}`;

      const recentHTML = person.recents.map(r =>
        `<span class="lb-quote">"${escapeHtml(r.slice(0, 60))}${r.length > 60 ? '…' : ''}"</span>`
      ).join('');

      card.innerHTML = `
        <div class="lb-rank">${medals[i] || '#' + (i + 1)}</div>
        <div class="lb-info">
          <div class="lb-name">${escapeHtml(person.name)}</div>
          <div class="lb-quotes">${recentHTML}</div>
        </div>
        <div class="lb-count">
          <span class="lb-num">${person.count}</span>
          <span class="lb-label">${person.count === 1 ? 'thank' : 'thanks'}</span>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = '<p class="empty">Could not load leaderboard.</p>';
  }
}

// ------------------------------------------------------------
// Init
// ------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  // Index page
  if (document.getElementById('floating-wall')) {
    populateRecipients();
    fetchWall();
  }

  // Leaderboard page
  if (document.getElementById('leaderboard-list')) {
    fetchLeaderboard('all');

    document.querySelectorAll('.period-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        fetchLeaderboard(btn.dataset.period);
      });
    });
  }

  // GIF modal events
  const gifSearchInput = document.getElementById('gif-search-input');
  if (gifSearchInput) {
    let gifTimeout;
    gifSearchInput.addEventListener('input', () => {
      clearTimeout(gifTimeout);
      gifTimeout = setTimeout(() => searchGiphy(gifSearchInput.value), 500);
    });
  }

  const gifModalOverlay = document.getElementById('gif-modal');
  if (gifModalOverlay) {
    gifModalOverlay.addEventListener('click', (e) => {
      if (e.target === gifModalOverlay) closeGifModal();
    });
  }
});
