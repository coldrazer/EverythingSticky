import './style.css';
import { hasConfig, watchAuth, guestSignIn, emailSignIn, emailSignUp, googleSignIn, signOut, authErrorMessage } from './firebase.js';
import {
  prepareDeviceModel,
  deviceStatus,
  hybrid,
  withTimeout,
  predictRoute,
  makeStickyFromText,
  makeStickyFromImage
} from './ai.js';
import { subscribeNotes, saveNote, removeNote, updateNote } from './store.js';
import { DEMO_EMAIL, DEMO_PASSWORD, seedDemoWall } from './demo.js';

/* ---------- dom ---------- */
const $ = (sel) => document.querySelector(sel);
const wall = $('#wall');
const empty = $('#empty');
const toastEl = $('#toast');
const toastText = $('#toast-text');
const toastAction = $('#toast-action');
const btnVoice = $('#btn-voice');
const btnRemind = $('#btn-remind');
const btnTrash = $('#btn-trash');
const trashCount = $('#trash-count');
const trashPanel = $('#trash-panel');
const trashList = $('#trash-list');
const trashEmpty = $('#trash-empty');
const editOverlay = $('#edit-overlay');
const editTitle = $('#edit-title');
const editBody = $('#edit-body');
const editCategory = $('#edit-category');
const editTags = $('#edit-tags');
const editDue = $('#edit-due');
const modelChip = $('#model-chip');
const modelChipText = $('#model-chip-text');
const netChip = $('#net-chip');
const netChipText = $('#net-chip-text');
const filterInput = $('#filter');
const wallCount = $('#wall-count');
const captureText = $('#capture-text');
const btnStick = $('#btn-stick');
const btnPhoto = $('#btn-photo');
const filePhoto = $('#file-photo');
const authOverlay = $('#auth-overlay');
const authForm = $('#auth-form');
const authName = $('#auth-name');
const authEmail = $('#auth-email');
const authPass = $('#auth-pass');
const authError = $('#auth-error');
const authToggle = $('#auth-toggle');
const authLead = $('#auth-lead');
const authSubmit = $('#btn-email');
const userChip = $('#user-chip');
const userName = $('#user-name');

/* ---------- auth screen ---------- */
let createMode = false;
function setAuthMode(create) {
  createMode = create;
  authName.classList.toggle('hidden', !create);
  authSubmit.textContent = create ? 'Create account' : 'Sign in';
  authLead.textContent = create
    ? 'Create an account and your wall syncs everywhere.'
    : 'Sign in to open your wall.';
  authToggle.textContent = create ? 'Sign in instead' : 'Create an account';
  authError.classList.add('hidden');
}
authToggle.addEventListener('click', (e) => {
  e.preventDefault();
  setAuthMode(!createMode);
});

function showAuthError(msg) {
  authError.textContent = msg;
  authError.classList.remove('hidden');
}

function busy(btn, on, label) {
  btn.disabled = on;
  if (label) btn.textContent = on ? 'One moment…' : label;
}

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.classList.add('hidden');
  if (!authEmail.value.trim() || !authPass.value) {
    showAuthError('Enter your email and password.');
    return;
  }
  try {
    busy(authSubmit, true, null);
    if (createMode) {
      await emailSignUp(authName.value.trim(), authEmail.value.trim(), authPass.value);
    } else {
      await emailSignIn(authEmail.value.trim(), authPass.value);
    }
    // watchAuth takes over from here
  } catch (err) {
    showAuthError(authErrorMessage(err));
  } finally {
    busy(authSubmit, false, createMode ? 'Create account' : 'Sign in');
  }
});

$('#btn-google').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  try {
    busy(b, true);
    await googleSignIn();
  } catch (err) {
    showAuthError(authErrorMessage(err));
  } finally {
    busy(b, false, 'Continue with Google');
  }
});

$('#btn-guest').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  try {
    busy(b, true);
    await guestSignIn();
  } catch (err) {
    showAuthError(authErrorMessage(err));
  } finally {
    busy(b, false, 'Continue as guest');
  }
});

$('#btn-demo').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  try {
    busy(b, true);
    authError.classList.add('hidden');
    await emailSignIn(DEMO_EMAIL, DEMO_PASSWORD);
    // watchAuth takes over: opens the wall, seeds it if the demo is empty
  } catch (err) {
    busy(b, false, 'Explore the demo wall');
    showAuthError(
      err?.code === 'auth/invalid-credential' || err?.code === 'auth/user-not-found'
        ? 'The demo account isn\u2019t set up yet — create it once in the Firebase console (Authentication → Users → add demo@email.com) or sign up with it below.'
        : authErrorMessage(err)
    );
    return;
  }
  busy(b, false, 'Explore the demo wall');
});

$('#btn-signout').addEventListener('click', () => signOut());

/* ---------- state ---------- */
let uid = null;
let notes = [];
let online = navigator.onLine;
let devStatus = 'unavailable';
let pending = loadQueue();

function loadQueue() {
  try {
    return JSON.parse(localStorage.getItem('es-queue') || '[]');
  } catch {
    return [];
  }
}
function persistQueue() {
  localStorage.setItem('es-queue', JSON.stringify(pending));
}

/* ---------- ui helpers ---------- */
let toastTimer;
function toast(msg, actionLabel, onAction) {
  toastText.textContent = msg;
  if (actionLabel && onAction) {
    toastAction.textContent = actionLabel;
    toastAction.classList.remove('hidden');
    toastAction.onclick = () => {
      toastEl.classList.add('hidden');
      onAction();
    };
  } else {
    toastAction.classList.add('hidden');
    toastAction.onclick = null;
  }
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), actionLabel ? 10000 : 3600);
}

function updateChips() {
  const chipState = (cls, label) => {
    modelChip.className = `chip ${cls}`;
    modelChipText.textContent = label;
  };
  if (!online && devStatus !== 'available') {
    chipState('chip-offline', 'offline — captures will queue');
  } else if (devStatus === 'available' && hybrid.deviceReady) {
    chipState('chip-device', 'on-device · Gemini Nano');
  } else if (devStatus === 'downloading' || devStatus === 'downloadable') {
    chipState('chip-cloud', 'cloud · Gemini (model downloading)');
  } else {
    chipState('chip-cloud', 'cloud · Gemini');
  }
  netChip.classList.toggle('hidden', online);
  netChipText.textContent = 'offline — changes sync when you reconnect';
}

function updateEmpty() {
  empty.classList.toggle('hidden', notes.length > 0 || pending.length > 0);
}

/* ---------- rendering ---------- */
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);

/** Stable pseudo-random layout per note id (deterministic across devices). */
function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
function notePos(n, i) {
  if (n.pos && typeof n.pos.x === 'number') return n.pos;
  // deterministic scatter for never-dragged notes, re-drawn on wall resize
  const cols = 3;
  const colW = wall.clientWidth / cols;
  const x = (i % cols) * colW + (hash(n.id) % Math.max(1, Math.floor(colW - 230))) + 8;
  const y = Math.floor(i / cols) * 300 + (hash(n.id + 'y') % 120) + 20;
  return { x, y };
}

const PIN_SVG =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z"/></svg>';

const fmtDate = (d) =>
  d
    ? d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';

function fmtDue(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hasTime = d.getHours() || d.getMinutes();
  return d.toLocaleString(undefined, {
    month: 'short', day: 'numeric',
    ...(hasTime ? { hour: 'numeric', minute: '2-digit' } : {})
  });
}

function noteHTML(n, i) {
  const tags = (n.tags || [])
    .map((t) => `<button class="tag" data-tag="${esc(t)}">#${esc(t)}</button>`)
    .join('');
  const route =
    n.route === 'on-device'
      ? '<span class="route route-device">on-device</span>'
      : n.route === 'queued'
        ? '<span class="route route-queued">queued</span>'
        : '<span class="route route-cloud">cloud</span>';
  const cat = n.category
    ? `<span class="cat cat-${esc(n.color || 'banana')}">${esc(n.category)}</span>`
    : '';
  const when = fmtDate(n.createdAt?.toDate?.());
  const dueDate = n.due ? new Date(n.due) : null;
  const due = dueDate && !Number.isNaN(dueDate.getTime())
    ? `<span class="due${dueDate.getTime() < Date.now() ? ' due-over' : ''}" title="Due">⏰ ${esc(fmtDue(n.due))}</span>`
    : '';
  const steps = (n.steps || []).length
    ? `<ul class="steps">${n.steps.map((s, si) => `<li><label><input type="checkbox" class="step-box" data-step="${si}"${s.done ? ' checked' : ''} /><span class="${s.done ? 'step-done' : ''}">${esc(s.text)}</span></label></li>`).join('')}</ul>`
    : '';
  const cal = n.due
    ? '<button class="note-tool note-cal" title="Add to calendar (.ics)" aria-label="Add to calendar">📅</button>'
    : '';
  const p = notePos(n, i);
  return `
    <article class="note note-${esc(n.color || 'banana')}${n.pinned ? ' is-pinned' : ''}" data-id="${esc(n.id)}" style="--tilt:${(hash(n.id) % 7) - 3}deg; left:${Math.round(p.x)}px; top:${Math.round(p.y)}px">
      <div class="note-top">${route}<span class="note-tools"><button class="note-pin${n.pinned ? ' pinned' : ''}" title="${n.pinned ? 'Unpin' : 'Pin'} note" aria-label="${n.pinned ? 'Unpin' : 'Pin'} note">${PIN_SVG}</button><button class="note-tool note-edit" title="Edit note" aria-label="Edit note">✎</button>${cal}<button class="note-del" title="Remove note" aria-label="Remove note">×</button></span></div>
      <h3 class="note-title">${esc(n.title)}</h3>
      <p class="note-body">${esc(n.body)}</p>
      ${steps}
      <div class="note-foot">
        <div class="note-meta">${cat}${due}${when ? `<span class="note-date">${esc(when)}</span>` : ''}</div>
        ${tags ? `<div class="note-tags">${tags}</div>` : ''}
      </div>
    </article>`;
}


function render() {
  const f = filterInput.value.trim().toLowerCase();
  const base = !f
    ? notes
    : notes.filter((n) =>
        `${n.title} ${n.body} ${n.category || ''} ${(n.tags || []).join(' ')}`.toLowerCase().includes(f)
      );
  // pinned first, then newest — matches the iOS board
  const byTime = (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
  const visible = base
    .slice()
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || byTime(a, b));
  wall.innerHTML =
    pending.map(() => ghostHTML()).join('') +
    visible.map((n, i) => noteHTML(n, i)).join('');
  // keep the cork tall enough for the scatter
  const rows = Math.ceil(visible.length / 3);
  wall.style.minHeight = `${Math.max(720, rows * 330 + 80)}px`;
  updateEmpty();
  wallCount.textContent = `${notes.length + pending.length} note${notes.length + pending.length === 1 ? '' : 's'}`;
  checkReminders();
}

function ghostHTML() {
  return `<article class="note note-ghost" style="--tilt:-1deg; left:8px; top:8px"><div class="note-top"></div><h3 class="note-title">sticking…</h3><div class="ghost-lines"><span></span><span></span><span></span></div></article>`;
}

/* ---------- drag to arrange (fine pointers; touch keeps the flow layout) ---------- */
const canDrag = window.matchMedia('(pointer: fine)').matches;
let drag = null;

wall.addEventListener('pointerdown', (e) => {
  if (!canDrag || drag) return;
  const el = e.target.closest('.note');
  if (!el || el.classList.contains('note-ghost')) return;
  if (e.target.closest('button') || e.target.closest('input') || e.target.closest('label')) return; // tools and checklist stay clickable
  drag = {
    el,
    id: el.dataset.id,
    dx: e.clientX - el.offsetLeft,
    dy: e.clientY - el.offsetTop,
    moved: false
  };
  try { el.setPointerCapture(e.pointerId); } catch { /* older browsers */ }
  el.classList.add('dragging');
});

wall.addEventListener('pointermove', (e) => {
  if (!drag) return;
  drag.moved = true;
  const x = Math.max(4, Math.min(wall.clientWidth - 240, e.clientX - drag.dx));
  const y = Math.max(4, e.clientY - drag.dy);
  drag.el.style.left = `${Math.round(x)}px`;
  drag.el.style.top = `${Math.round(y)}px`;
});

wall.addEventListener('pointerup', () => {
  if (!drag) return;
  const { el, id, moved } = drag;
  el.classList.remove('dragging');
  drag = null;
  if (!moved) return;
  const x = el.offsetLeft;
  const y = el.offsetTop;
  // grow the cork so nothing can be dropped below its edge
  wall.style.minHeight = `${Math.max(720, y + 360)}px`;
  updateNote(id, { pos: { x, y } }).catch((err) => console.error('pos:', err));
});
wall.addEventListener('pointercancel', () => {
  drag?.el.classList.remove('dragging');
  drag = null;
});

wall.addEventListener('click', async (e) => {
  const pin = e.target.closest('.note-pin');
  if (pin) {
    const id = pin.closest('.note').dataset.id;
    const n = notes.find((x) => x.id === id);
    if (n) await updateNote(id, { pinned: !n.pinned });
    return;
  }
  const edit = e.target.closest('.note-edit');
  if (edit) {
    const n = notes.find((x) => x.id === edit.closest('.note').dataset.id);
    if (n) openEdit(n);
    return;
  }
  const cal = e.target.closest('.note-cal');
  if (cal) {
    const n = notes.find((x) => x.id === cal.closest('.note').dataset.id);
    if (n) downloadICS(n);
    return;
  }
  const del = e.target.closest('.note-del');
  if (del) {
    const n = notes.find((x) => x.id === del.closest('.note').dataset.id);
    if (n) await trashNote(n);
    return;
  }
  const tag = e.target.closest('.tag');
  if (tag) {
    filterInput.value = tag.dataset.tag;
    render();
  }
});

wall.addEventListener('change', async (e) => {
  const box = e.target.closest('.step-box');
  if (!box) return;
  const id = box.closest('.note').dataset.id;
  const n = notes.find((x) => x.id === id);
  if (!n) return;
  const steps = (n.steps || []).map((s, si) =>
    si === Number(box.dataset.step) ? { ...s, done: box.checked } : s
  );
  await updateNote(id, { steps });
});

/* ---------- trash: undoable delete ---------- */
let trash = loadTrash();
function loadTrash() {
  try { return JSON.parse(localStorage.getItem('es-trash') || '[]'); } catch { return []; }
}
function persistTrash() {
  localStorage.setItem('es-trash', JSON.stringify(trash.slice(0, 20)));
  trashCount.textContent = trash.length ? `(${trash.length})` : '';
}
async function trashNote(n) {
  const { id, createdAt, ...data } = n;
  await removeNote(id);
  trash.unshift({ ...data, trashedAt: Date.now() });
  persistTrash();
  renderTrash();
  toast(`Deleted “${n.title}”.`, 'Undo', async () => {
    const idx = trash.findIndex((t) => t.title === n.title);
    if (idx >= 0) trash.splice(idx, 1);
    persistTrash();
    renderTrash();
    await saveNote({ uid, ...data });
  });
}
function renderTrash() {
  trashList.innerHTML = trash
    .map((t, i) => `<li><span>${esc(t.title)}</span><button class="btn-link" data-restore="${i}" type="button">Restore</button></li>`)
    .join('');
  trashEmpty.classList.toggle('hidden', trash.length > 0);
}
btnTrash.addEventListener('click', () => {
  trashPanel.classList.toggle('hidden');
  renderTrash();
});
trashList.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-restore]');
  if (!btn) return;
  const [item] = trash.splice(Number(btn.dataset.restore), 1);
  persistTrash();
  renderTrash();
  if (item) {
    const { trashedAt, ...data } = item;
    await saveNote({ uid, ...data });
    toast(`Restored “${item.title}”.`);
  }
});
$('#btn-trash-empty').addEventListener('click', () => {
  trash = [];
  persistTrash();
  renderTrash();
});
persistTrash();

/* ---------- edit dialog ---------- */
const CATEGORY_COLORS = {
  General: 'banana', Ideas: 'coral', Work: 'sky',
  Errands: 'mint', 'Places & Food': 'peach', Memories: 'lilac'
};
let editingId = null;
function openEdit(n) {
  editingId = n.id;
  editTitle.value = n.title || '';
  editBody.value = n.body || '';
  editCategory.value = n.category || 'General';
  editTags.value = (n.tags || []).join(', ');
  // datetime-local wants LOCAL time components — slicing toISOString()
  // would shift the shown time by the UTC offset.
  if (n.due) {
    const d = new Date(n.due);
    const pad = (x) => String(x).padStart(2, '0');
    editDue.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } else {
    editDue.value = '';
  }
  editOverlay.classList.remove('hidden');
  editTitle.focus();
}
function closeEdit() {
  editOverlay.classList.add('hidden');
  editingId = null;
}
$('#edit-cancel').addEventListener('click', closeEdit);
editOverlay.addEventListener('click', (e) => { if (e.target === editOverlay) closeEdit(); });
$('#edit-save').addEventListener('click', async () => {
  if (!editingId) return;
  const category = editCategory.value;
  const tags = editTags.value.split(',')
    .map((t) => t.trim().toLowerCase().replace(/^#/, '').replace(/[^a-z0-9-]/g, ''))
    .filter(Boolean).slice(0, 3);
  const due = editDue.value ? new Date(editDue.value).toISOString() : null;
  await updateNote(editingId, {
    title: editTitle.value.trim() || 'Untitled',
    body: editBody.value.trim(),
    category,
    color: CATEGORY_COLORS[category] || 'banana',
    tags,
    due
  });
  closeEdit();
  toast('Sticky updated.');
});

/* ---------- calendar export (.ics) ---------- */
function downloadICS(n) {
  const dt = new Date(n.due);
  if (Number.isNaN(dt.getTime())) return;
  const pad = (x) => String(x).padStart(2, '0');
  const stamp = (d) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
  const end = new Date(dt.getTime() + 30 * 60000);
  const escICS = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Everything Sticky//EN',
    'BEGIN:VEVENT',
    `UID:${n.id}@everything-sticky`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(dt)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escICS(n.title)}`,
    `DESCRIPTION:${escICS(n.body || '')}`,
    'END:VEVENT', 'END:VCALENDAR'
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `${n.title.replace(/[^a-z0-9]+/gi, '-').slice(0, 40) || 'sticky'}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Calendar file downloaded.');
}

/* ---------- voice capture ---------- */
let recog = null;
let listening = false;
btnVoice.addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    toast('Voice capture is not supported in this browser — Chrome has it built in.');
    return;
  }
  if (listening) { recog?.stop(); return; }
  recog = new SR();
  recog.lang = navigator.language || 'en-US';
  recog.interimResults = true;
  recog.continuous = true;
  let base = captureText.value ? captureText.value.replace(/\s*$/, '') + ' ' : '';
  recog.onresult = (e) => {
    let text = '';
    for (const r of e.results) text += r[0].transcript;
    captureText.value = base + text;
  };
  recog.onend = () => {
    listening = false;
    btnVoice.classList.remove('listening');
    btnVoice.textContent = '🎙️ Voice';
    captureText.focus();
  };
  recog.onerror = (e) => {
    if (e.error === 'not-allowed') toast('Microphone access was blocked — allow it in the browser to dictate.');
  };
  recog.start();
  listening = true;
  btnVoice.classList.add('listening');
  btnVoice.textContent = '⏹ Stop';
  toast('Listening — speak, then press Stop (or Stick it when ready).');
});

/* ---------- due reminders ---------- */
function notifiedSet() {
  try { return new Set(JSON.parse(localStorage.getItem('es-notified') || '[]')); } catch { return new Set(); }
}
function checkReminders() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const seen = notifiedSet();
  const now = Date.now();
  let changed = false;
  for (const n of notes) {
    if (!n.due || seen.has(n.id)) continue;
    const t = new Date(n.due).getTime();
    if (Number.isNaN(t)) continue;
    if (t <= now && now - t < 24 * 3600 * 1000) {
      new Notification(`⏰ ${n.title}`, { body: n.body || 'A sticky on your wall is due.', icon: './icons/icon-192.png' });
      seen.add(n.id);
      changed = true;
    }
  }
  if (changed) localStorage.setItem('es-notified', JSON.stringify([...seen].slice(-200)));
}
btnRemind.addEventListener('click', async () => {
  if (!('Notification' in window)) {
    toast('This browser does not support notifications.');
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    toast('Reminders on — due stickies will pop a notification.');
    checkReminders();
  } else {
    toast('Notifications are blocked — enable them in the browser site settings.');
  }
});
setInterval(checkReminders, 60000);

filterInput.addEventListener('input', render);

/* ---------- capture pipeline ---------- */
function fileToInline(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      URL.revokeObjectURL(url);
      resolve({ mimeType: 'image/jpeg', data: dataUrl.split(',')[1] });
    };
    img.onerror = reject;
    img.src = url;
  });
}

function enqueue(capture) {
  pending.push({ id: crypto.randomUUID(), ...capture, at: Date.now() });
  persistQueue();
  render();
  toast('Saved offline — it will stick when you reconnect.');
}

async function processAndSave(capture) {
  const opts = { status: devStatus, online };
  const note =
    capture.type === 'image'
      ? await makeStickyFromImage(capture.image, opts)
      : await makeStickyFromText(capture.text, opts);
  await saveNote({ uid, ...note });
}

/** Last-resort note built from the raw capture, used when the AI route
 * fails or times out: the capture still sticks, exactly as written. */
function rawFallbackNote(capture) {
  const text = capture.text.trim();
  const words = text.split(/\s+/);
  return {
    title: words.slice(0, 6).join(' ') || 'Untitled',
    body: text.slice(0, 600),
    category: 'General',
    tags: ['capture'],
    color: 'banana',
    pinned: false,
    due: null,
    steps: [],
    route: predictRoute(devStatus, online)
  };
}

async function handleCapture(capture) {
  try {
    // Warm the on-device session on first interaction (Chrome requirement),
    // but NEVER let warming block the capture: a first-run model download
    // can take minutes, and awaiting it here made captures vanish silently
    // (input cleared, no note, no error). Race it and move on.
    if (!hybrid.deviceReady) {
      await withTimeout(prepareDeviceModel(), 6000, 'warm-up').catch(() => {});
      devStatus = await deviceStatus();
      updateChips();
    }

    if (!online && devStatus !== 'available') {
      enqueue(capture);
      return true;
    }

    render(); // ghost already counted via pending? no — show processing inline
    wall.insertAdjacentHTML('afterbegin', ghostHTML());

    try {
      await processAndSave(capture);
      wall.querySelector('.note-ghost')?.remove();
      return true;
    } catch (err) {
      wall.querySelector('.note-ghost')?.remove();
      console.error('capture failed:', err);
      const detail = err?.message?.replace(/^Firebase: /, '').replace(/\(auth\/.*\)\.?/, '').slice(0, 480) || 'unknown error';
      // A text capture must never be lost to an AI failure: stick it raw.
      if (capture.type === 'text') {
        try {
          await saveNote({ uid, ...rawFallbackNote(capture) });
          toast(`AI was unavailable (${detail}) — stuck your note exactly as written.`);
          return true;
        } catch (saveErr) {
          console.error('fallback save failed:', saveErr);
        }
      }
      // keep the capture either way, but SAY why it didn't stick
      enqueue(capture);
      toast(`That capture didn’t stick — ${detail} It’s queued and will retry when you reconnect.`);
      return true;
    }
  } catch (err) {
    // No failure in the capture path may pass silently again.
    console.error('capture pipeline failed:', err);
    toast('Something went wrong sticking that note — it has been queued and will retry.');
    try { enqueue(capture); } catch { /* queue is best-effort */ }
    return true;
  }
}

btnStick.addEventListener('click', async () => {
  const text = captureText.value.trim();
  if (!text) {
    toast('Write or paste something first \u2014 even one word works.');
    captureText.focus();
    return;
  }
  // Clear only once the capture is accepted (stuck, fallback-stuck, or
  // queued) \u2014 never before, so a failure cannot eat the user's text.
  const ok = await handleCapture({ type: 'text', text });
  if (ok !== false) captureText.value = '';
});

captureText.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') btnStick.click();
});

btnPhoto.addEventListener('click', () => filePhoto.click());
filePhoto.addEventListener('change', async () => {
  const file = filePhoto.files[0];
  if (!file) return;
  filePhoto.value = '';
  try {
    const image = await fileToInline(file);
    handleCapture({ type: 'image', image });
  } catch {
    toast('Could not read that image — try another.');
  }
});

// paste an image anywhere / drag-drop
document.addEventListener('paste', async (e) => {
  const item = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/'));
  if (!item) return;
  const file = item.getAsFile();
  try {
    const image = await fileToInline(file);
    handleCapture({ type: 'image', image });
  } catch {
    toast('Could not read that image — try another.');
  }
});
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', async (e) => {
  e.preventDefault();
  const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith('image/'));
  if (!file) return;
  try {
    const image = await fileToInline(file);
    handleCapture({ type: 'image', image });
  } catch {
    toast('Could not read that image — try another.');
  }
});

/* ---------- queue flushing ---------- */
async function flushQueue() {
  if (!uid || !pending.length || !online) return;
  const batch = pending;
  pending = [];
  persistQueue();
  render();
  let failed = 0;
  for (const capture of batch) {
    try {
      await processAndSave(capture);
    } catch {
      failed++;
      pending.push(capture);
    }
  }
  persistQueue();
  render();
  if (batch.length - failed > 0) {
    toast(`Back online — ${batch.length - failed} queued note${batch.length - failed === 1 ? '' : 's'} stuck to the wall.`);
  }
}

window.addEventListener('online', () => {
  online = true;
  updateChips();
  flushQueue();
});
window.addEventListener('offline', () => {
  online = false;
  updateChips();
});

/* ---------- boot ---------- */
// PWA: offline shell + install prompt support (network-first in sw.js so
// a fresh deploy is never masked by a stale cache).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('sw:', err));
  });
}
// Web Share Target: text shared from other apps lands here as query
// params (see manifest.webmanifest) — prefill the capture box with it.
(() => {
  const q = new URLSearchParams(location.search);
  const shared = [q.get('title'), q.get('text'), q.get('url')].filter(Boolean).join(' — ');
  if (shared) {
    captureText.value = shared;
    history.replaceState(null, '', location.pathname);
    setTimeout(() => captureText.focus(), 600);
  }
})();

if (!hasConfig) {
  $('#setup-overlay').classList.remove('hidden');
} else {
  watchAuth(async (user) => {
    if (!user) {
      // signed out → show the login screen, tear down the wall
      uid = null;
      notes = [];
      userChip.classList.add('hidden');
      authOverlay.classList.remove('hidden');
      render();
      return;
    }
    authOverlay.classList.add('hidden');
    uid = user.uid;
    userName.textContent = user.displayName || user.email || 'guest';
    userChip.classList.remove('hidden');
    let seeded = false;
    subscribeNotes(
      uid,
      (docs) => {
        notes = docs;
        // one-time demo seeding: only for the demo account, only if empty
        if (
          !seeded &&
          user.email?.toLowerCase() === DEMO_EMAIL.toLowerCase() &&
          docs.length === 0
        ) {
          seeded = true;
          seedDemoWall(uid).catch((err) => console.error('seed:', err));
        }
        render();
      },
      (err) => {
        console.error('firestore:', err);
        const why = err?.code ? ` (${err.code})` : '';
        toast(`Could not reach Firestore${why} \u2014 check that the rules from firestore.rules are published in the console.`);
      }
    );
    // first interaction warms the on-device model (Chrome requires a gesture)
    const warm = async () => {
      await prepareDeviceModel();
      devStatus = await deviceStatus();
      updateChips();
      flushQueue();
      document.removeEventListener('pointerdown', warm);
      document.removeEventListener('keydown', warm);
    };
    document.addEventListener('pointerdown', warm, { once: false });
    document.addEventListener('keydown', warm, { once: false });
    devStatus = await deviceStatus();
    updateChips();
    render();
  });
}
