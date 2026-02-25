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
// Utilities
// ------------------------------------------------------------
function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ------------------------------------------------------------
// Populate recipient dropdown
// ------------------------------------------------------------
function populateRecipients() {
  const select = document.getElementById('recipient');
  if (!select) return;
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

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';

    try {
      const res = await fetch(CONFIG.API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
    const res = await fetch(`${CONFIG.API_URL}?type=leaderboard&period=${period}`);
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
// Airplane trail animation (index page)
// ------------------------------------------------------------
function initAirplaneAnimation() {
  const pathEl = document.getElementById('flight-path');
  const airplane = document.getElementById('airplane-icon');
  const reveal = document.getElementById('trail-reveal');
  const scene = document.getElementById('airplane-scene');

  if (!pathEl || !airplane || !reveal || !scene) return;

  const routes = [
    // Bottom-left to upper-right S-curve
    'M-20,520 C80,480 160,300 300,280 S480,380 560,260 S700,120 850,200 S1000,380 1080,300 C1140,240 1200,180 1260,160',
    // Top-left sweeping down and up
    'M-20,120 C100,180 200,400 350,350 S500,150 650,250 S850,450 1000,300 C1080,220 1160,280 1260,200',
    // Mid-left gentle wave to right
    'M-20,400 C120,300 240,500 420,380 S620,200 780,320 S980,500 1100,380 C1180,320 1220,260 1260,300',
    // Upper arc from right to left
    'M1260,480 C1150,400 1000,200 850,250 S650,450 500,320 S300,150 150,280 C80,320 20,400 -20,360',
    // Low sweep from right
    'M1260,550 C1100,600 950,350 780,400 S550,550 400,420 S200,250 80,350 C30,380 -10,420 -20,460',
  ];

  const flyMs = 10000;
  const fadeMs = 2000;
  const cycleMs = flyMs + fadeMs;

  let currentRoute = 0;
  let len = 0;
  let start = null;
  let lastCycle = -1;

  function setRoute(index) {
    const d = routes[index];
    pathEl.setAttribute('d', d);
    reveal.setAttribute('d', d);
    len = pathEl.getTotalLength();
    reveal.setAttribute('stroke-dasharray', len);
    reveal.setAttribute('stroke-dashoffset', len);
  }

  setRoute(0);

  function tick(ts) {
    if (!start) start = ts;
    const elapsed = (ts - start) % cycleMs;
    const cycle = Math.floor((ts - start) / cycleMs);

    // Pick a new route each cycle
    if (cycle !== lastCycle) {
      lastCycle = cycle;
      currentRoute = cycle % routes.length;
      setRoute(currentRoute);
    }

    if (elapsed <= flyMs) {
      const t = elapsed / flyMs;
      const d = t * len;

      const p = pathEl.getPointAtLength(d);
      const a = pathEl.getPointAtLength(Math.min(d + 5, len));
      const deg = Math.atan2(a.y - p.y, a.x - p.x) * 180 / Math.PI;

      airplane.setAttribute('transform', `translate(${p.x},${p.y}) rotate(${deg})`);
      reveal.setAttribute('stroke-dashoffset', len - d);
      scene.style.opacity = '1';
    } else {
      const fadeT = (elapsed - flyMs) / fadeMs;
      scene.style.opacity = String(Math.max(0, 1 - fadeT));

      if (fadeT >= 0.95) {
        reveal.setAttribute('stroke-dashoffset', len);
      }
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

// ------------------------------------------------------------
// Init
// ------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  // Index page
  if (document.getElementById('thanks-form')) {
    populateRecipients();
    initAirplaneAnimation();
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
