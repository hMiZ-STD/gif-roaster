'use strict';

/* ════════════════════════════════════════════════════════════
   STATE
   ════════════════════════════════════════════════════════════ */
const state = {
  selectedGif:  null,     // { displayUrl, originalUrl, title }
  spiciness:    'savage',
  frames:       [],       // base64 JPEG strings from canvas
  roastText:    '',       // full accumulated response
  displayText:  '',       // text without HARSHNESS line
  harshness:    null,     // 1–100
  isRoasting:   false,
};

/* Gauge internal state */
const gauge = {
  value:  0,
  target: 0,
  phase:  'idle',   // 'revving' | 'landing' | 'idle'
  animId: null,
};

/* ════════════════════════════════════════════════════════════
   DOM REFS
   ════════════════════════════════════════════════════════════ */
const $  = id => document.getElementById(id);
const el = {
  searchInput:    $('search-input'),
  searchBtn:      $('search-btn'),
  gifSection:     $('gif-section'),
  gifGrid:        $('gif-grid'),
  roastPanel:     $('roast-panel'),
  selectedGif:    $('selected-gif'),
  changeGifBtn:   $('change-gif-btn'),
  roastBtn:       $('roast-btn'),
  rpmSection:     $('rpm-section'),
  rpmCanvas:      $('rpm-canvas'),
  rpmNumber:      $('rpm-number'),
  rpmLabel:       $('rpm-label'),
  roastOutput:    $('roast-output'),
  roastGifThumb:  $('roast-gif-thumb'),
  roastModeTag:   $('roast-mode-tag'),
  roastText:      $('roast-text'),
  harshVal:       $('harshness-val'),
  downloadBtn:    $('download-btn'),
  newRoastBtn:    $('new-roast-btn'),
  frameCanvas:    $('frame-canvas'),
  starsBg:        $('stars-bg'),
};

/* ════════════════════════════════════════════════════════════
   STAR FIELD
   ════════════════════════════════════════════════════════════ */
function initStars() {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 200; i++) {
    const s    = document.createElement('div');
    s.className = 'star';
    const size = Math.random() * 2.2 + 0.4;
    s.style.cssText = `
      left:${Math.random() * 100}%;
      top:${Math.random() * 100}%;
      width:${size}px;
      height:${size}px;
      animation-delay:${(Math.random() * 7).toFixed(2)}s;
      animation-duration:${(Math.random() * 4 + 2).toFixed(2)}s;
    `;
    frag.appendChild(s);
  }
  el.starsBg.appendChild(frag);
}

/* ════════════════════════════════════════════════════════════
   GIPHY SEARCH
   ════════════════════════════════════════════════════════════ */
async function fetchGifs(query) {
  query = query.trim();
  if (!query) return;

  el.searchBtn.querySelector('.search-btn-text').textContent = '…';
  el.searchBtn.disabled = true;

  try {
    const res  = await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=18`);
    const data = await res.json();

    if (data.data?.length) {
      renderGifGrid(data.data);
    } else {
      el.gifGrid.innerHTML =
        '<p style="color:var(--text-dim);text-align:center;padding:30px 0;grid-column:1/-1;font-size:13px">No GIFs found — try a different search.</p>';
    }
    el.gifSection.hidden = false;
    el.gifSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    console.error('Search failed:', err);
  } finally {
    el.searchBtn.querySelector('.search-btn-text').textContent = 'LAUNCH';
    el.searchBtn.disabled = false;
  }
}

function renderGifGrid(gifs) {
  el.gifGrid.innerHTML = '';
  const frag = document.createDocumentFragment();

  gifs.forEach(gif => {
    const card = document.createElement('div');
    card.className   = 'gif-card';
    card.role        = 'button';
    card.tabIndex    = 0;
    card.setAttribute('aria-label', gif.title || 'GIF');

    const img   = document.createElement('img');
    img.src     = gif.images.fixed_height_small?.url || gif.images.fixed_height?.url;
    img.alt     = gif.title || '';
    img.loading = 'lazy';
    card.appendChild(img);

    const originalUrl = gif.images.downsized?.url || gif.images.original?.url;
    const displayUrl  = gif.images.fixed_height?.url  || originalUrl;

    card.addEventListener('click', () => selectGif({ displayUrl, originalUrl, title: gif.title || 'GIF' }));
    card.addEventListener('keydown', e => { if (e.key === 'Enter') card.click(); });
    frag.appendChild(card);
  });

  el.gifGrid.appendChild(frag);
}

/* ════════════════════════════════════════════════════════════
   GIF SELECTION
   ════════════════════════════════════════════════════════════ */
function selectGif(gif) {
  state.selectedGif = gif;
  state.frames      = [];
  state.roastText   = '';
  state.displayText = '';
  state.harshness   = null;

  el.selectedGif.src   = gif.displayUrl;
  el.roastPanel.hidden = false;
  el.rpmSection.hidden = true;
  el.roastOutput.hidden = true;

  el.roastPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ════════════════════════════════════════════════════════════
   SPICINESS
   ════════════════════════════════════════════════════════════ */
function setSpiciness(mode) {
  state.spiciness = mode;
  document.querySelectorAll('.spice-card').forEach(btn => {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

/* ════════════════════════════════════════════════════════════
   FRAME EXTRACTION
   ════════════════════════════════════════════════════════════ */
function extractFrames(gifUrl) {
  return new Promise((resolve, reject) => {
    const canvas  = el.frameCanvas;
    const ctx     = canvas.getContext('2d');
    const img     = new Image();
    const frames  = [];
    const TIMES   = [100, 900, 1800];              // 3 frames — lighter payload, fewer rate-limit hits
    let captured  = 0;
    const timers  = [];

    // Place off-screen in DOM so the GIF animation actually plays
    img.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;pointer-events:none;';
    document.body.appendChild(img);

    const cleanup = () => {
      timers.forEach(clearTimeout);
      if (img.parentNode) img.parentNode.removeChild(img);
    };

    img.onload = () => {
      canvas.width  = Math.min(img.naturalWidth  || 480, 480);
      canvas.height = Math.min(img.naturalHeight || 360, 360);

      TIMES.forEach(ms => {
        const t = setTimeout(() => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          frames.push(canvas.toDataURL('image/jpeg', 0.75));
          captured++;
          if (captured === TIMES.length) {
            cleanup();
            resolve(frames);
          }
        }, ms);
        timers.push(t);
      });
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Could not load GIF for frame extraction.'));
    };

    // Use server proxy to avoid canvas CORS taint
    img.src = `/api/gif-proxy?url=${encodeURIComponent(gifUrl)}`;
  });
}

/* ════════════════════════════════════════════════════════════
   ROAST — main flow
   ════════════════════════════════════════════════════════════ */
async function startRoast() {
  if (!state.selectedGif || state.isRoasting) return;
  state.isRoasting = true;

  // Reset
  state.roastText  = '';
  state.displayText = '';
  state.harshness  = null;
  el.roastText.innerHTML = '<span class="typing-cursor" id="typing-cursor">▋</span>';
  el.harshVal.textContent = '--';
  el.downloadBtn.hidden   = true;

  const modeLabels = { mild: 'MILD MODE', savage: 'SAVAGE MODE', team_principal: 'STEINER MODE 🏎️' };
  el.roastModeTag.textContent = modeLabels[state.spiciness] || 'SAVAGE MODE';

  // Show RPM loader
  el.roastPanel.hidden  = false;
  el.rpmSection.hidden  = false;
  el.roastOutput.hidden = true;
  setStep(1);
  startGaugeAnimation();
  el.rpmSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  try {
    /* 1 — Extract frames */
    const frames = await extractFrames(state.selectedGif.originalUrl);
    state.frames = frames;
    setStep(2);

    /* 2 — Call roast API */
    const response = await fetch('/api/roast', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ frames, spiciness: state.spiciness }),
    });
    if (!response.ok) throw new Error(`Server error ${response.status}`);

    setStep(3);

    /* 3 — Show output area while streaming */
    el.roastOutput.hidden  = false;
    el.roastGifThumb.src   = state.selectedGif.displayUrl;
    el.roastOutput.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    /* 4 — Read SSE chunks */
    const reader  = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer    = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer      = lines.pop() ?? '';   // keep incomplete last line

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const raw = line.slice(6).trim();
        if (raw === '[DONE]') { finalizeRoast(); return; }
        try {
          const { text, error } = JSON.parse(raw);
          if (error) throw new Error(error);
          if (text) appendRoastText(text);
        } catch { /* ignore parse errors on partial chunks */ }
      }
    }

    finalizeRoast();

  } catch (err) {
    console.error('Roast error:', err);
    stopGaugeAnimation(0);
    const isRateLimit = err.message?.includes('429') || err.message?.toLowerCase().includes('quota') || err.message?.toLowerCase().includes('too many');
    el.roastText.innerHTML = isRateLimit
      ? `<span style="color:var(--red)">⏳ Rate limit hit — Gemini free tier says wait ~60s.<br><br>Just click <b>🔥 ROAST THIS GIF</b> again in a moment!</span>`
      : `<span style="color:var(--red)">⚠️ ${err.message}</span>`;
    el.rpmSection.hidden  = true;
    el.roastOutput.hidden = false;
    el.roastGifThumb.src  = state.selectedGif?.displayUrl || '';
    el.downloadBtn.hidden = true;
  } finally {
    state.isRoasting = false;
  }
}

/* Append streamed text, parse harshness mid-stream */
function appendRoastText(text) {
  state.roastText += text;

  const match = state.roastText.match(/HARSHNESS:(\d+)/);
  if (match && !state.harshness) {
    state.harshness   = Math.min(100, Math.max(1, parseInt(match[1], 10)));
    state.displayText = state.roastText.replace(/\n?HARSHNESS:\d+\s*$/, '').trim();
    el.harshVal.textContent = state.harshness;
    stopGaugeAnimation(state.harshness);
  } else {
    // Strip the partial HARSHNESS line from display
    state.displayText = state.roastText.replace(/\n?HARSHNESS:\d*\s*$/, '').trim();
  }

  // Re-render display text + cursor
  const cursor = document.createElement('span');
  cursor.className = 'typing-cursor';
  cursor.id        = 'typing-cursor';
  cursor.textContent = '▋';

  el.roastText.textContent = state.displayText;
  el.roastText.appendChild(cursor);
}

function finalizeRoast() {
  stopGaugeAnimation(state.harshness ?? 50);
  setTimeout(() => {
    el.rpmSection.hidden = true;
    // Remove cursor
    const c = el.roastText.querySelector('.typing-cursor');
    if (c) c.remove();
    el.downloadBtn.hidden = false;
  }, 900);  // let gauge land first
}

/* Step indicators */
function setStep(n) {
  for (let i = 1; i <= 3; i++) {
    const s = $(`step-${i}`);
    if (!s) continue;
    s.classList.remove('active', 'done');
    if (i < n)      s.classList.add('done');
    else if (i === n) s.classList.add('active');
  }
}

/* ════════════════════════════════════════════════════════════
   RPM GAUGE — canvas drawing
   ════════════════════════════════════════════════════════════ */
function drawGauge(val) {
  const canvas = el.rpmCanvas;
  const ctx    = canvas.getContext('2d');
  const W  = canvas.width;
  const H  = canvas.height;
  const cx = W / 2;
  const cy = H - 28;
  const R  = 128;
  const SA = Math.PI;        // 9 o'clock
  const EA = 2 * Math.PI;   // 3 o'clock

  ctx.clearRect(0, 0, W, H);

  /* ── Track (background arc) ── */
  ctx.beginPath();
  ctx.arc(cx, cy, R, SA, EA);
  ctx.lineWidth   = 20;
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineCap     = 'butt';
  ctx.stroke();

  /* ── Zone ticks ── */
  for (let i = 0; i <= 20; i++) {
    const angle   = SA + (i / 20) * Math.PI;
    const isMajor = i % 5 === 0;
    const len     = isMajor ? 18 : 11;
    const r1      = R - 22;
    const r2      = R - 22 + len;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(cx + r1 * cos, cy + r1 * sin);
    ctx.lineTo(cx + r2 * cos, cy + r2 * sin);
    ctx.strokeStyle = isMajor ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth   = isMajor ? 2 : 1;
    ctx.stroke();
  }

  /* ── Filled value arc (gradient) ── */
  if (val > 0) {
    const grad = ctx.createLinearGradient(cx - R, 0, cx + R, 0);
    grad.addColorStop(0,    '#00FF88');
    grad.addColorStop(0.48, '#FFD700');
    grad.addColorStop(1,    '#E10600');

    ctx.beginPath();
    ctx.arc(cx, cy, R, SA, SA + (val / 100) * Math.PI);
    ctx.lineWidth   = 20;
    ctx.strokeStyle = grad;
    ctx.lineCap     = 'round';
    ctx.stroke();

    /* Glow at tip */
    const tipAngle = SA + (val / 100) * Math.PI;
    const tipX = cx + R * Math.cos(tipAngle);
    const tipY = cy + R * Math.sin(tipAngle);
    const tipColor = val > 65 ? 'rgba(225,6,0,0.7)' : (val > 35 ? 'rgba(255,215,0,0.6)' : 'rgba(0,255,136,0.6)');
    const glow = ctx.createRadialGradient(tipX, tipY, 0, tipX, tipY, 22);
    glow.addColorStop(0, tipColor);
    glow.addColorStop(1, 'transparent');
    ctx.beginPath();
    ctx.arc(tipX, tipY, 22, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();
  }

  /* ── Needle ── */
  const na = SA + (val / 100) * Math.PI;
  const nx = cx + (R - 18) * Math.cos(na);
  const ny = cy + (R - 18) * Math.sin(na);
  ctx.save();
  ctx.shadowColor = '#fff';
  ctx.shadowBlur  = 8;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(nx, ny);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth   = 2.5;
  ctx.lineCap     = 'round';
  ctx.stroke();
  ctx.restore();

  /* ── Center hub ── */
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#E10600';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();

  /* ── Numeric readout ── */
  el.rpmNumber.textContent = String(Math.round(val)).padStart(2, '0');
}

function startGaugeAnimation() {
  gauge.value  = 0;
  gauge.phase  = 'revving';

  function tick() {
    if (gauge.phase === 'revving') {
      const t = Date.now() / 1000;
      gauge.value = 55 + Math.sin(t * 4.2) * 28 + Math.sin(t * 1.7) * 14;
      gauge.value = Math.max(0, Math.min(98, gauge.value));
    } else if (gauge.phase === 'landing') {
      gauge.value += (gauge.target - gauge.value) * 0.04;
      if (Math.abs(gauge.value - gauge.target) < 0.3) {
        gauge.value = gauge.target;
        gauge.phase = 'idle';
      }
    }
    drawGauge(gauge.value);
    if (gauge.phase !== 'idle') {
      gauge.animId = requestAnimationFrame(tick);
    }
  }
  gauge.animId = requestAnimationFrame(tick);
}

function stopGaugeAnimation(finalValue) {
  gauge.target = finalValue ?? 0;
  gauge.phase  = 'landing';
  // Restart raf if somehow stopped
  if (!gauge.animId) startGaugeAnimation();
}

/* ════════════════════════════════════════════════════════════
   MEME CARD DOWNLOAD
   ════════════════════════════════════════════════════════════ */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function downloadMemeCard() {
  const W = 820, H = 440;
  const canvas = document.createElement('canvas');
  canvas.width  = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  /* Background */
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  /* Subtle grid lines */
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth   = 1;
  for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

  /* Red vertical accent stripe */
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#E10600');
  grad.addColorStop(1, '#800000');
  ctx.fillStyle = grad;
  ctx.fillRect(360, 0, 5, H);

  /* Left panel: GIF keyframe */
  if (state.frames.length) {
    const img = new Image();
    await new Promise(resolve => { img.onload = img.onerror = resolve; img.src = state.frames[0]; });
    ctx.save();
    roundRect(ctx, 16, 16, 328, 310, 10);
    ctx.clip();
    ctx.drawImage(img, 16, 16, 328, 310);
    ctx.restore();

    /* Red border on frame */
    ctx.strokeStyle = '#E10600';
    ctx.lineWidth   = 2;
    roundRect(ctx, 16, 16, 328, 310, 10);
    ctx.stroke();
  }

  /* Right panel: roast text */
  const text = state.displayText || state.roastText || '';
  ctx.fillStyle  = '#fff';
  ctx.font       = '500 15px Inter, sans-serif';
  ctx.textAlign  = 'left';

  const words  = text.split(' ');
  let   line   = '';
  let   y      = 70;
  const maxW   = 410;
  const lineH  = 26;

  for (const word of words) {
    const test = line + word + ' ';
    if (ctx.measureText(test).width > maxW && line !== '') {
      ctx.fillText(line.trim(), 385, y);
      line = word + ' ';
      y   += lineH;
    } else {
      line = test;
    }
  }
  if (line.trim()) ctx.fillText(line.trim(), 385, y);

  /* Harshness score */
  if (state.harshness) {
    y += 44;
    ctx.font      = '700 11px "Orbitron", monospace';
    ctx.fillStyle = '#E10600';
    ctx.fillText(`⚡ HARSHNESS: ${state.harshness}/100`, 385, y);
  }

  /* Mode label */
  const modeLabels = { mild: 'MILD', savage: 'SAVAGE', team_principal: 'STEINER MODE' };
  ctx.font      = '600 10px "Orbitron", monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillText(modeLabels[state.spiciness] || 'SAVAGE', 385, H - 48);

  /* Branding strip at bottom */
  ctx.fillStyle = '#E10600';
  ctx.fillRect(0, H - 36, W, 36);
  ctx.fillStyle    = '#fff';
  ctx.font         = '700 13px "Orbitron", monospace';
  ctx.textAlign    = 'center';
  ctx.fillText('🔥 GIF ROASTER', W / 2, H - 13);

  /* Download */
  canvas.toBlob(blob => {
    const a      = document.createElement('a');
    a.href       = URL.createObjectURL(blob);
    a.download   = `gif-roast-card-${Date.now()}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, 'image/png');
}

/* ════════════════════════════════════════════════════════════
   EVENT LISTENERS
   ════════════════════════════════════════════════════════════ */
function init() {
  /* Stars */
  initStars();

  /* Draw blank gauge */
  drawGauge(0);

  /* Search */
  el.searchBtn.addEventListener('click', () => fetchGifs(el.searchInput.value));
  el.searchInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') fetchGifs(el.searchInput.value);
  });

  /* Quick tags */
  document.querySelectorAll('.qtag').forEach(tag =>
    tag.addEventListener('click', () => {
      el.searchInput.value = tag.dataset.q;
      fetchGifs(tag.dataset.q);
    })
  );

  /* Spiciness */
  document.querySelectorAll('.spice-card').forEach(btn =>
    btn.addEventListener('click', () => setSpiciness(btn.dataset.mode))
  );

  /* Roast */
  el.roastBtn.addEventListener('click', startRoast);

  /* Change GIF */
  el.changeGifBtn.addEventListener('click', () => {
    el.roastPanel.hidden  = true;
    el.rpmSection.hidden  = true;
    el.roastOutput.hidden = true;
    el.gifSection.scrollIntoView({ behavior: 'smooth' });
  });

  /* Download */
  el.downloadBtn.addEventListener('click', downloadMemeCard);

  /* New roast */
  el.newRoastBtn.addEventListener('click', () => {
    el.roastOutput.hidden = true;
    el.rpmSection.hidden  = true;
    el.roastPanel.hidden  = true;
    el.gifSection.hidden  = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

init();
