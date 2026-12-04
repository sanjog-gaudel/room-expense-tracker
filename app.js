
const DB_NAME = 'RoomExpenseTrackerDB';
const DB_VERSION = 1;
const LS_STORAGE_KEY = 'RoomExpenseTracker_Vault_v1';
const DEVICE_ID_KEY = 'RoomExpenseTracker_DeviceId_v1';
const USER_PROFILE_KEY = 'RoomExpenseTracker_UserProfile_v1';
const IS_ADMIN_DEVICE_KEY = 'RoomExpenseTracker_IsAdminDevice_v1';
const PENDING_SYNC_KEY = 'RoomExpenseTracker_PendingSync_v1';

function getDeviceId() {
  try {
    let id = window.localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = 'dev_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      window.localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch (e) {
    return 'dev_' + Math.random().toString(36).slice(2, 10);
  }
}

function getDeviceLabel() {
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android Phone';
  if (/iPhone|iPad/i.test(ua)) return 'iOS Device';
  if (/Windows/i.test(ua)) return 'Windows Laptop';
  if (/Mac/i.test(ua)) return 'MacBook';
  return 'Room Device';
}

const DEVICE_ID = getDeviceId();
const DEVICE_LABEL = getDeviceLabel();
const BROADCAST_CHANNEL = ('BroadcastChannel' in window) ? new BroadcastChannel('room_expense_common_zone') : null;

let userProfile = null;
try {
  const rawProf = window.localStorage.getItem(USER_PROFILE_KEY);
  if (rawProf) userProfile = JSON.parse(rawProf);
} catch (e) {}

function saveUserProfile(name, email, phone) {
  userProfile = {
    deviceId: DEVICE_ID,
    name: String(name || '').trim(),
    email: String(email || '').trim(),
    phone: String(phone || '').trim(),
    updatedAt: Date.now(),
    registeredAt: (userProfile && userProfile.registeredAt) || Date.now()
  };
  try { window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(userProfile)); } catch (e) {}
  if (typeof StorageEngine !== 'undefined' && StorageEngine.state) {
    StorageEngine.state.memberProfiles[DEVICE_ID] = { ...userProfile };
    StorageEngine.persist(true);
  }
  renderNepaliGreeting(false);
  refreshProfileView();
}

function getPureNepaliGreeting() {
  const hour = new Date().getHours();
  const userName = (userProfile && userProfile.name) ? userProfile.name + ' ज्यू' : 'मित्र';
  if (hour >= 5 && hour < 12) return { icon: '🌅', title: 'शुभ बिहानी, ' + userName + '!', subtitle: 'नयाँ बिहानीसँगै आजको कोठा खर्च र बचत व्यवस्थापन शुभ रहोस्।' };
  if (hour >= 12 && hour < 17) return { icon: '☀️', title: 'शुभ दिउँसो, ' + userName + '!', subtitle: 'तपाईंको दिन सुखमय बितोस्। साझा कोषको विवरण अद्यावधिक छ।' };
  if (hour >= 17 && hour < 21) return { icon: '🌇', title: 'शुभ सन्ध्या, ' + userName + '!', subtitle: 'साँझको नमस्कार! आजको किनमेल र खर्च विवरण यहाँ सुरक्षित छ।' };
  return { icon: '🌙', title: 'शुभ रात्रि, ' + userName + '!', subtitle: 'मिठो निद्राको शुभकामना। कोठाको सम्पूर्ण हिसाब सुरक्षित राखिएको छ।' };
}

function renderNepaliGreeting(showWelcomeToast = false) {
  const greet = getPureNepaliGreeting();
  const iconEl = document.getElementById('nepali-greeting-icon');
  const titleEl = document.getElementById('nepali-greeting-title');
  const subEl = document.getElementById('nepali-greeting-subtitle');
  if (iconEl) iconEl.textContent = greet.icon;
  if (titleEl) titleEl.textContent = greet.title;
  if (subEl) subEl.textContent = greet.subtitle;
  if (showWelcomeToast && userProfile && userProfile.name) showToast(greet.title, greet.subtitle, 'success');
}

const DEFAULT_CATEGORIES = [
  { name: 'Rice and grains', color: '#059669', icon: '🌾' },
  { name: 'Vegetables and fruits', color: '#16a34a', icon: '🥦' },
  { name: 'Milk and dairy products', color: '#0284c7', icon: '🥛' },
  { name: 'Cooking oil and spices', color: '#d97706', icon: '🫙' },
  { name: 'Food and snacks', color: '#ea580c', icon: '🍲' },
  { name: 'Meat and other food items', color: '#dc2626', icon: '🍗' },
  { name: 'Cooking gas', color: '#e11d48', icon: '🔥' },
  { name: 'Electricity', color: '#eab308', icon: '⚡' },
  { name: 'Water', color: '#06b6d4', icon: '💧' },
  { name: 'Rent', color: '#4f46e5', icon: '🏠' },
  { name: 'Cleaning and household products', color: '#0d9488', icon: '🧹' },
  { name: 'Internet', color: '#7c3aed', icon: '📶' },
  { name: 'Other expenses', color: '#64748b', icon: '📦' }
];

const DEFAULT_SETTINGS = {
  id: 'app_settings',
  roomCode: 'ROOM-COMMON-101',
  adminPin: '1234',
  pinUpdatedAt: 0,
  roomSetupUpdatedAt: 0,
  roommates: ['Roommate 1', 'Roommate 2'],
  roommate1Name: 'Roommate 1',
  roommate2Name: 'Roommate 2',
  carryOverEnabled: false,
  threshold1: 70,
  threshold2: 90,
  threshold3: 100
};

let currentMonthKey = getTodayMonthKey();
let appSettings = { ...DEFAULT_SETTINGS };
let allCategories = [];
let isAdminUnlocked = false;
let isKnownAdminDevice = false;
try { isKnownAdminDevice = window.localStorage.getItem(IS_ADMIN_DEVICE_KEY) === 'true'; } catch (e) {}
let pendingAdminCallback = null;
let deferredInstallPrompt = null;

function normalizeRoommates(s) {
  if (Array.isArray(s.roommates) && s.roommates.length > 0) return s.roommates.map((n, i) => String(n || ('Roommate ' + (i + 1))).trim() || ('Roommate ' + (i + 1)));
  const list = [];
  if (s.roommate1Name) list.push(String(s.roommate1Name).trim());
  if (s.roommate2Name) list.push(String(s.roommate2Name).trim());
  return list.length > 0 ? list : ['Roommate 1', 'Roommate 2'];
}

function getActiveRoommates() {
  appSettings.roommates = normalizeRoommates(appSettings);
  return appSettings.roommates;
}

function formatRoommatesHeaderText(r) {
  if (!r || r.length === 0) return 'Roommates';
  if (r.length === 1) return r[0];
  if (r.length === 2) return r[0] + ' & ' + r[1];
  return r.slice(0, -1).join(', ') + ' & ' + r[r.length - 1];
}

function getTodayDateStr() {
  const now = new Date();
  return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
}
function getTodayMonthKey() { return getTodayDateStr().slice(0, 7); }
function getPreviousMonthKey(mk) { const [y, m] = mk.split('-').map(Number); const d = new Date(y, m - 2, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function formatMonthLabel(mk) { if (!mk) return ''; const [y, m] = mk.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }); }
function formatShortMonth(mk) { const [y, m] = mk.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }); }
function formatINR(amt) { const n = Number(amt) || 0; return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 }); }
function escapeHTML(str) { return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function applyAdminPermissionsUI() {
  const badge = document.getElementById('admin-lock-badge');
  const lockIcon = document.getElementById('admin-lock-icon');
  const lockText = document.getElementById('admin-lock-text');
  if (badge && lockIcon && lockText) {
    if (isAdminUnlocked) {
      badge.className = 'inline-flex items-center gap-1 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-extrabold text-[11px] sm:text-xs px-2.5 py-2 rounded-xl shadow transition cursor-pointer';
      lockIcon.textContent = '🔓'; lockText.textContent = 'Admin';
    } else {
      badge.className = 'inline-flex items-center gap-1 bg-emerald-950/70 hover:bg-emerald-800 text-emerald-200 border border-emerald-500/40 font-bold text-[11px] sm:text-xs px-2.5 py-2 rounded-xl transition cursor-pointer';
      lockIcon.textContent = '🔒'; lockText.textContent = 'View Mode';
    }
  }
  document.querySelectorAll('.admin-readonly-banner').forEach((el) => el.classList.toggle('hidden', isAdminUnlocked));
  document.querySelectorAll('.admin-editable-input').forEach((inp) => { inp.disabled = !isAdminUnlocked; });
  document.querySelectorAll('.admin-only-control').forEach((el) => el.classList.toggle('hidden', !isAdminUnlocked));
}

function notifyAdminSecurityAttempt(reason) {
  const actor = (userProfile && userProfile.name) ? (userProfile.name + ' (' + DEVICE_LABEL + ')') : DEVICE_LABEL;
  StorageEngine.logActivity('security', '⚠️ Admin Access Attempt', reason + ' by ' + actor, 0);
  StorageEngine.persist(true);
  refreshDashboard();
}

function requestAdminUnlock(onSuccess = null) {
  if (isAdminUnlocked) { if (typeof onSuccess === 'function') onSuccess(); return; }
  pendingAdminCallback = onSuccess;
  if (!isKnownAdminDevice) notifyAdminSecurityAttempt('Opened Admin PIN prompt');
  const modal = document.getElementById('admin-pin-modal');
  const input = document.getElementById('admin-pin-input');
  if (input) input.value = '';
  if (modal) { modal.classList.remove('hidden'); if (input) setTimeout(() => input.focus(), 50); }
}

function lockAdminMode() {
  isAdminUnlocked = false;
  pendingAdminCallback = null;
  renderSettingsRoommatesList();
  applyAdminPermissionsUI();
  refreshHistoryView();
  showToast('Admin Locked', 'Room setup & budget edits now require Admin PIN.', 'info');
}

const StorageEngine = {
  idb: null,
  nextId: 1,
  seenEventIds: new Set(),
  hasPendingOfflineChanges: false,
  state: { budgets: {}, expenses: [], deletedUids: [], categories: {}, alertsLog: {}, activityFeed: [], memberProfiles: {}, settings: { app_settings: { ...DEFAULT_SETTINGS } } },
  initSync() {
    try { this.hasPendingOfflineChanges = window.localStorage.getItem(PENDING_SYNC_KEY) === 'true'; } catch (e) {}
    try {
      const raw = window.localStorage.getItem(LS_STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          this.state.budgets = p.budgets || {};
          this.state.expenses = Array.isArray(p.expenses) ? p.expenses : [];
          this.state.deletedUids = Array.isArray(p.deletedUids) ? p.deletedUids : [];
          this.state.categories = p.categories || {};
          this.state.alertsLog = p.alertsLog || {};
          this.state.activityFeed = Array.isArray(p.activityFeed) ? p.activityFeed : [];
          this.state.memberProfiles = p.memberProfiles || {};
          this.state.settings = p.settings || { app_settings: { ...DEFAULT_SETTINGS } };
        }
      }
    } catch (e) {}
    if (userProfile && userProfile.name) this.state.memberProfiles[DEVICE_ID] = { ...userProfile };
    this.state.activityFeed.forEach((ev) => { if (ev && ev.eventId) this.seenEventIds.add(ev.eventId); });
    if (Object.keys(this.state.categories).length === 0) DEFAULT_CATEGORIES.forEach((c) => { this.state.categories[c.name] = { ...c }; });
    if (!this.state.settings.app_settings) this.state.settings.app_settings = { ...DEFAULT_SETTINGS };
    appSettings = { ...DEFAULT_SETTINGS, ...this.state.settings.app_settings };
    appSettings.roommates = normalizeRoommates(appSettings);
    allCategories = Object.values(this.state.categories);
    this.nextId = this.state.expenses.reduce((m, i) => Math.max(m, Number(i.id) || 0), 0) + 1;
    this.persist(false);
  },
  resetForNewRoom(newCode) {
    this.state.budgets = {}; this.state.expenses = []; this.state.deletedUids = []; this.state.alertsLog = {}; this.state.activityFeed = []; this.state.memberProfiles = {}; this.state.categories = {};
    DEFAULT_CATEGORIES.forEach((c) => { this.state.categories[c.name] = { ...c }; });
    allCategories = Object.values(this.state.categories);
    this.seenEventIds.clear(); this.nextId = 1;
    if (userProfile && userProfile.name) this.state.memberProfiles[DEVICE_ID] = { ...userProfile };
    appSettings = { ...DEFAULT_SETTINGS, roommates: ['Roommate 1', 'Roommate 2'], roomCode: newCode, adminPin: appSettings.adminPin || '1234', pinUpdatedAt: appSettings.pinUpdatedAt || 0, roomSetupUpdatedAt: 0 };
    this.state.settings.app_settings = { ...appSettings };
    this.setPendingFlag(false); this.persist(false);
  },
  setPendingFlag(flag) { this.hasPendingOfflineChanges = Boolean(flag); try { window.localStorage.setItem(PENDING_SYNC_KEY, flag ? 'true' : 'false'); } catch (e) {} },
  persist(pushRemote = true) {
    try { window.localStorage.setItem(LS_STORAGE_KEY, JSON.stringify(this.state)); } catch (e) {}
    if (pushRemote) { this.setPendingFlag(true); if (typeof CommonZoneSync !== 'undefined') CommonZoneSync.pushState(); }
  },
  logActivity(type, title, detail, amount) {
    const eventId = DEVICE_ID + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    this.seenEventIds.add(eventId);
    const entry = { eventId, deviceId: DEVICE_ID, type, title, detail, amount: Number(amount) || 0, timestamp: Date.now() };
    this.state.activityFeed.unshift(entry);
    if (this.state.activityFeed.length > 50) this.state.activityFeed = this.state.activityFeed.slice(0, 50);
    if (BROADCAST_CHANNEL) { try { BROADCAST_CHANNEL.postMessage({ kind: 'ROOM_EVENT', roomCode: appSettings.roomCode, entry, state: this.state }); } catch (e) {} }
    return entry;
  },
  mergeRemoteState(remoteState, notifyNewEvents = true) {
    if (!remoteState || typeof remoteState !== 'object') return false;
    let changed = false;
    if (remoteState.adminSecurity && (Number(remoteState.adminSecurity.pinUpdatedAt) || 0) > (Number(appSettings.pinUpdatedAt) || 0)) {
      appSettings.adminPin = remoteState.adminSecurity.adminPin; appSettings.pinUpdatedAt = remoteState.adminSecurity.pinUpdatedAt;
      this.state.settings.app_settings = { ...appSettings }; changed = true;
    }
    if (remoteState.roomSetup && (Number(remoteState.roomSetup.roomSetupUpdatedAt) || 0) >= (Number(appSettings.roomSetupUpdatedAt) || 0) && (Number(remoteState.roomSetup.roomSetupUpdatedAt) || 0) > 0) {
      const remoteRMs = normalizeRoommates(remoteState.roomSetup);
      if ((Number(remoteState.roomSetup.roomSetupUpdatedAt) || 0) > (Number(appSettings.roomSetupUpdatedAt) || 0) || JSON.stringify(remoteRMs) !== JSON.stringify(getActiveRoommates())) {
        appSettings.roommates = remoteRMs; appSettings.roommate1Name = appSettings.roommates[0] || 'Roommate 1'; appSettings.roommate2Name = appSettings.roommates[1] || 'Roommate 2';
        appSettings.carryOverEnabled = Boolean(remoteState.roomSetup.carryOverEnabled);
        appSettings.threshold1 = Number(remoteState.roomSetup.threshold1) || 70; appSettings.threshold2 = Number(remoteState.roomSetup.threshold2) || 90; appSettings.threshold3 = Number(remoteState.roomSetup.threshold3) || 100;
        appSettings.roomSetupUpdatedAt = remoteState.roomSetup.roomSetupUpdatedAt;
        this.state.settings.app_settings = { ...appSettings }; changed = true;
      }
    }
    if (remoteState.memberProfiles) {
      for (const [k, prof] of Object.entries(remoteState.memberProfiles)) {
        const localP = this.state.memberProfiles[k];
        if (!localP || (Number(prof.updatedAt) || 0) > (Number(localP.updatedAt) || 0)) { this.state.memberProfiles[k] = { ...prof }; changed = true; }
      }
    }
    const deletedSet = new Set(this.state.deletedUids || []);
    if (Array.isArray(remoteState.deletedUids)) {
      remoteState.deletedUids.forEach((uid) => { if (!deletedSet.has(uid)) { deletedSet.add(uid); changed = true; } });
      this.state.deletedUids = Array.from(deletedSet).slice(-250);
    }
    if (remoteState.categories) {
      for (const [k, v] of Object.entries(remoteState.categories)) { if (!this.state.categories[k]) { this.state.categories[k] = v; changed = true; } }
      allCategories = Object.values(this.state.categories);
    }
    if (remoteState.budgets) {
      for (const [mk, rb] of Object.entries(remoteState.budgets)) {
        const lb = this.state.budgets[mk];
        if (!lb || (Number(rb.updatedAt) || 0) > (Number(lb.updatedAt) || 0)) { this.state.budgets[mk] = { ...rb }; changed = true; }
      }
    }
    const localMap = new Map();
    this.state.expenses.forEach((e) => {
      const key = e.uid || (e.date + '_' + e.name + '_' + e.amount + '_' + (e.createdAt || e.id));
      if (!deletedSet.has(key)) localMap.set(key, e); else changed = true;
    });
    if (Array.isArray(remoteState.expenses)) {
      for (const rExp of remoteState.expenses) {
        const key = rExp.uid || (rExp.date + '_' + rExp.name + '_' + rExp.amount + '_' + (rExp.createdAt || rExp.id));
        if (deletedSet.has(key) || rExp.deleted) { if (localMap.has(key)) { localMap.delete(key); changed = true; } continue; }
        const existing = localMap.get(key);
        if (!existing || (Number(rExp.updatedAt || rExp.createdAt) || 0) > (Number(existing.updatedAt || existing.createdAt) || 0)) {
          localMap.set(key, { ...rExp, uid: key, id: existing ? existing.id : this.nextId++ }); changed = true;
        }
      }
    }
    if (changed) this.state.expenses = Array.from(localMap.values());
    if (Array.isArray(remoteState.activityFeed)) {
      const newEvs = [];
      for (const ev of remoteState.activityFeed) {
        if (ev && ev.eventId && !this.seenEventIds.has(ev.eventId)) {
          this.seenEventIds.add(ev.eventId); this.state.activityFeed.push(ev);
          if (ev.deviceId !== DEVICE_ID) newEvs.push(ev);
          changed = true;
        }
      }
      this.state.activityFeed.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      this.state.activityFeed = this.state.activityFeed.slice(0, 50);
      if (notifyNewEvents && newEvs.length > 0) {
        newEvs.reverse().forEach((ev) => {
          if (ev.type === 'security') { if (isKnownAdminDevice || isAdminUnlocked) showToast(ev.title, ev.detail, 'danger'); }
          else triggerSystemAndToastAlert(ev.title, ev.detail, ev.type === 'delete' ? 'danger' : ((ev.type === 'fund' || ev.type === 'setup') ? 'success' : 'info'));
        });
      }
    }
    if (changed) this.persist(false);
    return changed;
  },
  get(store, key) { if (store === 'expenses') return this.state.expenses.find((e) => Number(e.id) === Number(key)) || null; return this.state[store][key] || null; },
  getAll(store) { if (store === 'expenses') return [...this.state.expenses]; return Object.values(this.state[store]); },
  put(store, item) {
    if (store === 'budgets') this.state.budgets[item.monthKey] = { ...item };
    else if (store === 'categories') this.state.categories[item.name] = { ...item };
    else if (store === 'alertsLog') this.state.alertsLog[item.monthKey] = { ...item };
    else if (store === 'settings') this.state.settings[item.id] = { ...item };
    else if (store === 'expenses') {
      const idx = this.state.expenses.findIndex((e) => Number(e.id) === Number(item.id));
      if (idx >= 0) this.state.expenses[idx] = { ...item, updatedAt: Date.now() };
      else this.state.expenses.push({ ...item, id: item.id || this.nextId++, updatedAt: Date.now() });
    }
    this.persist(true); return item;
  },
  addExpense(item) {
    const uid = item.uid || (DEVICE_ID + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
    const buyerName = (userProfile && userProfile.name) || 'Room Member';
    const record = { ...item, uid, id: this.nextId++, createdByDevice: DEVICE_ID, createdByEmail: (userProfile && userProfile.email) || '', createdByName: buyerName, updatedAt: Date.now() };
    this.state.expenses.push(record);
    this.logActivity('expense', 'Bought: ' + record.name + ' (' + formatINR(record.amount) + ')', record.quantity + ' ' + record.unit + ' • ' + record.category + ' • Added by ' + buyerName, record.amount);
    this.persist(true); return record;
  },
  deleteExpense(id) {
    const target = this.state.expenses.find((e) => Number(e.id) === Number(id));
    if (target) {
      const key = target.uid || (target.date + '_' + target.name + '_' + target.amount + '_' + (target.createdAt || target.id));
      if (!this.state.deletedUids.includes(key)) this.state.deletedUids.push(key);
      this.state.expenses = this.state.expenses.filter((e) => Number(e.id) !== Number(id));
      this.logActivity('delete', 'Deleted: ' + target.name + ' (' + formatINR(target.amount) + ')', 'Entry deleted (' + target.date + ')', target.amount);
      this.persist(true);
    }
  }
};

function showToast(title, message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  const colors = { success: 'bg-emerald-900 text-white border-emerald-700', warning: 'bg-amber-500 text-slate-950 border-amber-600', danger: 'bg-red-600 text-white border-red-700', info: 'bg-slate-800 text-white border-slate-700' };
  toast.className = 'pointer-events-auto rounded-2xl p-4 shadow-xl border ' + (colors[type] || colors.info) + ' transition-all duration-300 flex items-start justify-between gap-3';
  toast.innerHTML = '<div class="min-w-0"><p class="font-extrabold text-sm leading-tight">' + escapeHTML(title) + '</p><p class="text-xs mt-1 opacity-95 leading-snug">' + escapeHTML(message) + '</p></div><button type="button" class="text-xs font-bold opacity-75 hover:opacity-100 px-1.5 py-0.5 rounded">✕</button>';
  toast.querySelector('button').onclick = () => toast.remove();
  container.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 5500);
}

function triggerSystemAndToastAlert(title, message, type = 'info') {
  showToast(title, message, type);
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('Room Expense Tracker: ' + title, { body: message, icon: './icon-192.png' });
    }
  } catch (e) {}
}

function showConfirmDialog(title, message, okLabel = 'Confirm', cancelLabel = 'Cancel') {
  return new Promise((resolve) => {
    const modal = document.getElementById('custom-confirm-modal');
    const okBtn = document.getElementById('confirm-modal-ok');
    const cancelBtn = document.getElementById('confirm-modal-cancel');
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;
    if (okBtn) okBtn.textContent = okLabel;
    if (cancelBtn) cancelBtn.textContent = cancelLabel;
    modal.classList.remove('hidden');
    const cleanup = (res) => { modal.classList.add('hidden'); resolve(res); };
    okBtn.onclick = () => cleanup(true);
    cancelBtn.onclick = () => cleanup(false);
  });
}

const CommonZoneSync = {
  pollTimer: null,
  eventSource: null,
  lastPushedHash: '',
  handledStateRequests: new Set(),
  getTopicUrl(roomCode, suffix = '') {
    const clean = String(roomCode || 'ROOM-COMMON-101').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    return 'https://ntfy.sh/room_tracker_sync_v3_' + clean + suffix;
  },
  getPersistentBucketUrl(roomCode) {
    const clean = String(roomCode || 'ROOM-COMMON-101').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    return 'https://kvdb.io/A9kLmNpQrStUvWxYz12345/room_state_' + clean;
  },
  async fetchRoomSnapshot(targetRoomCode) {
    if (!navigator.onLine) return null;
    let foundAny = false;
    try {
      const kvRes = await fetch(this.getPersistentBucketUrl(targetRoomCode), { method: 'GET', cache: 'no-store' });
      if (kvRes.ok) {
        const payload = await kvRes.json();
        if (payload && payload.kind === 'ROOM_SYNC_SNAPSHOT' && payload.roomCode === targetRoomCode) {
          foundAny = true;
          if (targetRoomCode === appSettings.roomCode) StorageEngine.mergeRemoteState(payload, false);
        }
      }
    } catch (e) {}
    try {
      const res = await fetch(this.getTopicUrl(targetRoomCode, '/json?poll=1&since=all'), { method: 'GET', cache: 'no-store' });
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim()) {
          for (const line of text.trim().split('\n')) {
            if (!line) continue;
            try {
              const msg = JSON.parse(line);
              if (msg && msg.message) {
                const payload = JSON.parse(msg.message);
                if (payload && payload.kind === 'ROOM_SYNC_SNAPSHOT' && payload.roomCode === targetRoomCode) {
                  foundAny = true;
                  if (targetRoomCode === appSettings.roomCode) StorageEngine.mergeRemoteState(payload, false);
                }
              }
            } catch (err) {}
          }
        }
      }
    } catch (e) {}
    return foundAny;
  },
  async checkRoomCodeInUse(targetRoomCode) { return Boolean(await this.fetchRoomSnapshot(targetRoomCode)); },
  async requestRoomStateFromPeers(targetRoomCode) {
    if (!navigator.onLine) return;
    try {
      await fetch(this.getTopicUrl(targetRoomCode), {
        method: 'POST',
        body: JSON.stringify({ kind: 'REQUEST_ROOM_STATE', roomCode: targetRoomCode, requesterDevice: DEVICE_ID, requestId: DEVICE_ID + '_' + Date.now() })
      });
    } catch (e) {}
  },
  updateBadge(statusText, isOnline = true) {
    const dot = document.getElementById('offline-indicator');
    const text = document.getElementById('connection-status-text');
    const badge = document.getElementById('sync-status-badge');
    if (dot) dot.className = isOnline ? 'inline-block w-2 h-2 rounded-full bg-emerald-400' : 'inline-block w-2 h-2 rounded-full bg-amber-400';
    if (text) text.textContent = statusText;
    if (badge) badge.textContent = statusText;
  },
  buildSyncSnapshot() {
    const roommates = getActiveRoommates();
    return {
      kind: 'ROOM_SYNC_SNAPSHOT',
      roomCode: appSettings.roomCode,
      senderDevice: DEVICE_ID,
      updatedAt: Date.now(),
      adminSecurity: { adminPin: appSettings.adminPin, pinUpdatedAt: appSettings.pinUpdatedAt || 0 },
      roomSetup: { roommates, roommate1Name: roommates[0] || 'Roommate 1', roommate2Name: roommates[1] || 'Roommate 2', carryOverEnabled: Boolean(appSettings.carryOverEnabled), threshold1: appSettings.threshold1, threshold2: appSettings.threshold2, threshold3: appSettings.threshold3, roomSetupUpdatedAt: appSettings.roomSetupUpdatedAt || 0 },
      memberProfiles: StorageEngine.state.memberProfiles,
      budgets: StorageEngine.state.budgets,
      expenses: StorageEngine.state.expenses,
      deletedUids: StorageEngine.state.deletedUids,
      categories: StorageEngine.state.categories,
      activityFeed: StorageEngine.state.activityFeed.slice(0, 25)
    };
  },
  processNtfyLines(rawText, notifyNewEvents = true) {
    if (!rawText) return false;
    let anyChanged = false;
    let peerRequestedState = false;
    for (const line of rawText.trim().split('\n')) {
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        if (msg && msg.message) {
          const payload = JSON.parse(msg.message);
          if (!payload || payload.roomCode !== appSettings.roomCode) continue;
          if (payload.kind === 'REQUEST_ROOM_STATE' && payload.requesterDevice !== DEVICE_ID) {
            if (payload.requestId && !this.handledStateRequests.has(payload.requestId)) {
              this.handledStateRequests.add(payload.requestId);
              peerRequestedState = true;
            }
          } else if (payload.kind === 'ROOM_SYNC_SNAPSHOT') {
            if (StorageEngine.mergeRemoteState(payload, notifyNewEvents)) anyChanged = true;
          }
        }
      } catch (e) {}
    }
    if (peerRequestedState) this.pushState(true);
    return anyChanged;
  },
  async pullState(notifyNewEvents = true, showManualToast = false) {
    if (!navigator.onLine) { this.updateBadge('Offline Mode (Auto-Sync Ready)', false); return; }
    try {
      if (StorageEngine.hasPendingOfflineChanges) await this.pushState(true);
      let changed = false;
      try {
        const kvRes = await fetch(this.getPersistentBucketUrl(appSettings.roomCode), { method: 'GET', cache: 'no-store' });
        if (kvRes.ok) {
          const payload = await kvRes.json();
          if (payload && payload.kind === 'ROOM_SYNC_SNAPSHOT' && payload.roomCode === appSettings.roomCode) {
            if (StorageEngine.mergeRemoteState(payload, notifyNewEvents)) changed = true;
          }
        }
      } catch (e) {}
      const res = await fetch(this.getTopicUrl(appSettings.roomCode, '/json?poll=1&since=all'), { method: 'GET', cache: 'no-store' });
      if (res.ok && this.processNtfyLines(await res.text(), notifyNewEvents)) changed = true;
      this.updateBadge('Live Room: ' + appSettings.roomCode, true);
      if (changed) { populateCategoryDropdowns(); populateSettingsUI(); refreshAllViews(true); if (showManualToast) showToast('Synced', 'Room data updated.', 'success'); }
      else if (showManualToast) showToast('Up to Date', 'Connected to ' + appSettings.roomCode + '.', 'info');
    } catch (e) { this.updateBadge('Offline Vault (Auto-Retry)', false); }
  },
  async pushState(forcePush = false) {
    if (!navigator.onLine) { StorageEngine.setPendingFlag(true); this.updateBadge('Offline Saved (Will Auto-Sync)', false); return; }
    try {
      const snapshot = this.buildSyncSnapshot();
      const signature = JSON.stringify({ b: snapshot.budgets, e: snapshot.expenses, d: snapshot.deletedUids, m: snapshot.memberProfiles, r: snapshot.roomSetup, a: snapshot.activityFeed[0]?.eventId || '', p: snapshot.adminSecurity.pinUpdatedAt });
      if (!forcePush && !StorageEngine.hasPendingOfflineChanges && signature === this.lastPushedHash) return;
      const bodyStr = JSON.stringify(snapshot);
      const [ntfyRes, kvRes] = await Promise.allSettled([
        fetch(this.getTopicUrl(appSettings.roomCode), { method: 'POST', body: bodyStr }),
        fetch(this.getPersistentBucketUrl(appSettings.roomCode), { method: 'PUT', body: bodyStr })
      ]);
      const ok = (ntfyRes.status === 'fulfilled' && ntfyRes.value.ok) || (kvRes.status === 'fulfilled' && kvRes.value.ok);
      if (ok) { this.lastPushedHash = signature; StorageEngine.setPendingFlag(false); this.updateBadge('Live Room: ' + appSettings.roomCode, true); }
    } catch (e) { StorageEngine.setPendingFlag(true); }
  },
  start() {
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (StorageEngine.hasPendingOfflineChanges && navigator.onLine) this.pushState(true);
    this.pullState(false, false);
    this.pollTimer = setInterval(() => this.pullState(true, false), 3000);
  }
};

function getBudgetContributionsMap(budget, roommates) {
  const map = {};
  roommates.forEach((name, idx) => {
    if (budget && budget.contributions && budget.contributions[name] !== undefined) map[name] = Number(budget.contributions[name]) || 0;
    else if (budget && idx === 0 && budget.r1Contribution !== undefined) map[name] = Number(budget.r1Contribution) || 0;
    else if (budget && idx === 1 && budget.r2Contribution !== undefined) map[name] = Number(budget.r2Contribution) || 0;
    else map[name] = 0;
  });
  return map;
}

function getMonthBudgetWithCarryover(monthKey) {
  const budget = StorageEngine.get('budgets', monthKey);
  const roommates = getActiveRoommates();
  let carryoverAmount = 0;
  if (appSettings.carryOverEnabled) {
    const prevKey = getPreviousMonthKey(monthKey);
    const prevBudget = StorageEngine.get('budgets', prevKey);
    if (prevBudget) {
      const prevSpent = StorageEngine.getAll('expenses').filter((e) => e.monthKey === prevKey).reduce((s, e) => s + Number(e.amount), 0);
      const prevRem = Number(prevBudget.totalFund) - prevSpent;
      if (prevRem > 0) carryoverAmount = prevRem;
    }
  }
  const contributions = getBudgetContributionsMap(budget, roommates);
  if (!budget) return { monthKey, contributions, baseFund: 0, carryoverAmount, totalFund: carryoverAmount, spendingLimit: carryoverAmount, exists: false };
  const baseFund = Number(budget.totalFund) || 0;
  return { ...budget, contributions, baseFund, carryoverAmount, totalFund: baseFund + carryoverAmount, spendingLimit: (Number(budget.spendingLimit) || 0) + carryoverAmount, exists: true };
}

function evaluateBudgetThresholds(monthKey, notifyUser = false) {
  const budget = getMonthBudgetWithCarryover(monthKey);
  const monthExpenses = StorageEngine.getAll('expenses').filter((e) => e.monthKey === monthKey);
  const totalSpent = monthExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const limit = Number(budget.spendingLimit) || 0;
  const banner = document.getElementById('dashboard-alert-banner');
  if (!banner) return;
  if (limit <= 0) { banner.classList.add('hidden'); return; }
  const pct = (totalSpent / limit) * 100;
  const t1 = Number(appSettings.threshold1) || 70, t2 = Number(appSettings.threshold2) || 90, t3 = Number(appSettings.threshold3) || 100;
  let log = StorageEngine.get('alertsLog', monthKey) || { monthKey, triggeredT1: false, triggeredT2: false, triggeredT3: false, lastOverAmount: 0 };
  if (pct < t1) log.triggeredT1 = false; if (pct < t2) log.triggeredT2 = false; if (pct < t3) log.triggeredT3 = false; if (totalSpent <= limit) log.lastOverAmount = 0;
  let activeAlert = null;
  if (totalSpent > limit) {
    const extra = totalSpent - limit;
    activeAlert = { title: 'Overspending Alert! Exceeded by ' + formatINR(extra), desc: 'Total spending (' + formatINR(totalSpent) + ') exceeded limit ' + formatINR(limit), bannerClass: 'bg-red-50 border-red-300 text-red-950' };
    if (notifyUser && extra > log.lastOverAmount) { showToast(activeAlert.title, activeAlert.desc, 'danger'); log.lastOverAmount = extra; log.triggeredT3 = log.triggeredT2 = log.triggeredT1 = true; }
  } else if (pct >= t3) {
    activeAlert = { title: 'Budget Limit Reached (' + pct.toFixed(0) + '%)', desc: 'Used ' + formatINR(totalSpent) + ' of ' + formatINR(limit), bannerClass: 'bg-red-50 border-red-200 text-red-900' };
    if (notifyUser && !log.triggeredT3) { showToast(activeAlert.title, activeAlert.desc, 'danger'); log.triggeredT3 = log.triggeredT2 = log.triggeredT1 = true; }
  } else if (pct >= t2) {
    activeAlert = { title: 'High Spending Warning (' + pct.toFixed(0) + '% Used)', desc: 'Crossed ' + t2 + '% threshold (' + formatINR(totalSpent) + ' / ' + formatINR(limit) + ')', bannerClass: 'bg-orange-50 border-orange-200 text-orange-950' };
    if (notifyUser && !log.triggeredT2) { showToast(activeAlert.title, activeAlert.desc, 'warning'); log.triggeredT2 = log.triggeredT1 = true; }
  } else if (pct >= t1) {
    activeAlert = { title: 'Budget Warning (' + pct.toFixed(0) + '% Used)', desc: 'Reached ' + t1 + '% of monthly limit (' + formatINR(totalSpent) + ' / ' + formatINR(limit) + ')', bannerClass: 'bg-amber-50 border-amber-200 text-amber-950' };
    if (notifyUser && !log.triggeredT1) { showToast(activeAlert.title, activeAlert.desc, 'warning'); log.triggeredT1 = true; }
  }
  StorageEngine.put('alertsLog', log);
  if (activeAlert) {
    banner.className = 'rounded-2xl p-4 border shadow-sm flex items-start gap-3 ' + activeAlert.bannerClass;
    document.getElementById('dashboard-alert-title').textContent = activeAlert.title;
    document.getElementById('dashboard-alert-desc').textContent = activeAlert.desc;
    banner.classList.remove('hidden');
  } else banner.classList.add('hidden');
}

function switchTab(tabId) {
  const panel = document.getElementById('tab-' + tabId);
  if (!panel) return;
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + tabId));
  document.querySelectorAll('.nav-btn-desktop').forEach((b) => {
    b.className = b.dataset.tab === tabId ? 'nav-btn-desktop px-3 py-2 rounded-lg text-sm font-medium transition bg-emerald-600 text-white shadow-sm' : 'nav-btn-desktop px-3 py-2 rounded-lg text-sm font-medium text-emerald-100 hover:bg-emerald-800/80 transition';
  });
  applyAdminPermissionsUI();
  if (tabId === 'dashboard') refreshDashboard();
  if (tabId === 'monthly-fund') refreshMonthlyFundView();
  if (tabId === 'history') refreshHistoryView();
  if (tabId === 'profile') refreshProfileView();
  if (tabId === 'settings') populateSettingsUI();
}

document.addEventListener('click', async (e) => {
  const tabTrigger = e.target.closest('[data-tab]');
  if (tabTrigger) { e.preventDefault(); switchTab(tabTrigger.getAttribute('data-tab')); return; }
  const actionTrigger = e.target.closest('[data-action]');
  if (actionTrigger) {
    const action = actionTrigger.getAttribute('data-action');
    if (action === 'sync-now') { await CommonZoneSync.requestRoomStateFromPeers(appSettings.roomCode); await CommonZoneSync.pushState(true); await CommonZoneSync.pullState(true, true); }
    else if (action === 'unlock-admin') requestAdminUnlock();
    else if (action === 'lock-admin') lockAdminMode();
    else if (action === 'edit-expense') { const id = actionTrigger.getAttribute('data-id'); requestAdminUnlock(() => openEditExpenseModal(id)); }
    else if (action === 'delete-expense') { const id = actionTrigger.getAttribute('data-id'); requestAdminUnlock(() => deleteExpenseEntry(id)); }
    else if (action === 'remove-roommate') { const idx = Number(actionTrigger.getAttribute('data-index')); requestAdminUnlock(() => removeRoommateByIndex(idx)); }
  }
});

function populateCategoryDropdowns() {
  const opts = allCategories.map((c) => '<option value="' + escapeHTML(c.name) + '">' + (c.icon || '📦') + ' ' + escapeHTML(c.name) + '</option>').join('');
  ['exp-category', 'edit-exp-category'].forEach((id) => { const el = document.getElementById(id); if (el) el.innerHTML = opts; });
  const filterEl = document.getElementById('filter-category');
  if (filterEl) filterEl.innerHTML = '<option value="all">All Categories</option>' + opts;
}

function getCategoryMeta(catName) { return allCategories.find((c) => c.name === catName) || { name: catName, color: '#059669', icon: '📦' }; }

function refreshAllViews(notifyAlerts = false) {
  applyAdminPermissionsUI();
  renderNepaliGreeting(false);
  evaluateBudgetThresholds(currentMonthKey, notifyAlerts);
  refreshDashboard();
  refreshMonthlyFundView();
  refreshHistoryView();
  refreshProfileView();
}

function refreshProfileView() {
  const uName = (userProfile && userProfile.name) || 'Room User';
  const uEmail = (userProfile && userProfile.email) || 'Not set';
  const uPhone = (userProfile && userProfile.phone) || 'Not set';
  if (document.getElementById('profile-display-name')) document.getElementById('profile-display-name').textContent = uName;
  if (document.getElementById('profile-display-email')) document.getElementById('profile-display-email').textContent = '✉️ ' + uEmail;
  if (document.getElementById('profile-display-phone')) document.getElementById('profile-display-phone').textContent = '📞 ' + uPhone;
  if (document.getElementById('profile-avatar-initial')) document.getElementById('profile-avatar-initial').textContent = (uName[0] || 'U').toUpperCase();

  const allExp = StorageEngine.getAll('expenses');
  const myAll = allExp.filter((e) => e.createdByDevice === DEVICE_ID || (userProfile && userProfile.email && e.createdByEmail && e.createdByEmail.toLowerCase() === userProfile.email.toLowerCase()));
  const myMonth = myAll.filter((e) => e.monthKey === currentMonthKey);
  if (document.getElementById('profile-month-spent')) document.getElementById('profile-month-spent').textContent = formatINR(myMonth.reduce((s, e) => s + Number(e.amount), 0));
  if (document.getElementById('profile-month-count')) document.getElementById('profile-month-count').textContent = myMonth.length + ' products bought';
  if (document.getElementById('profile-alltime-spent')) document.getElementById('profile-alltime-spent').textContent = formatINR(myAll.reduce((s, e) => s + Number(e.amount), 0));
  if (document.getElementById('profile-alltime-count')) document.getElementById('profile-alltime-count').textContent = myAll.length + ' total items';

  const scope = document.getElementById('profile-scope-filter')?.value || 'selected';
  const displayed = (scope === 'selected' ? myMonth : myAll).slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const listEl = document.getElementById('profile-personal-expenses-list');
  if (listEl) {
    listEl.innerHTML = displayed.length === 0
      ? '<p class="text-xs text-slate-400 text-center py-6">No personal purchases recorded in this period.</p>'
      : displayed.map((exp) => '<div class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-100"><div class="min-w-0"><p class="text-sm font-bold text-slate-900 truncate">' + escapeHTML(exp.name) + '</p><p class="text-[11px] text-slate-500">' + exp.quantity + ' ' + escapeHTML(exp.unit) + ' • ' + escapeHTML(exp.category) + ' • ' + exp.date + '</p></div><span class="text-sm font-extrabold text-emerald-800">' + formatINR(exp.amount) + '</span></div>').join('');
  }
}

function refreshDashboard() {
  const budget = getMonthBudgetWithCarryover(currentMonthKey);
  const roommates = getActiveRoommates();
  const allExp = StorageEngine.getAll('expenses');
  const monthExpenses = allExp.filter((e) => e.monthKey === currentMonthKey).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const totalSpent = monthExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const collected = Number(budget.totalFund) || 0;
  const limit = Number(budget.spendingLimit) || 0;
  const remaining = collected - totalSpent;

  document.getElementById('dash-month-title').textContent = formatMonthLabel(currentMonthKey);
  document.getElementById('dash-roommates-subtitle').textContent = formatRoommatesHeaderText(roommates) + ' • Shared Common Fund';
  document.getElementById('dash-collected').textContent = formatINR(collected);
  document.getElementById('dash-contrib-split').textContent = roommates.map((r) => r + ': ' + formatINR(budget.contributions[r] || 0)).join(' • ');
  document.getElementById('dash-budget-limit').textContent = formatINR(limit);
  document.getElementById('dash-spent').textContent = formatINR(totalSpent);
  document.getElementById('dash-expense-count').textContent = monthExpenses.length + ' purchases recorded';
  document.getElementById('dash-remaining').textContent = remaining < 0 ? '-' + formatINR(Math.abs(remaining)) : formatINR(remaining);
  const pct = limit > 0 ? (totalSpent / limit) * 100 : 0;
  document.getElementById('dash-progress-bar').style.width = Math.min(100, Math.max(0, pct)) + '%';
  document.getElementById('dash-usage-pct').textContent = pct.toFixed(1) + '%';
  document.getElementById('dash-limit-label').textContent = 'Limit: ' + formatINR(limit);
  document.getElementById('dash-room-code-pill').textContent = 'Room: ' + appSettings.roomCode;

  const todayStr = getTodayDateStr();
  document.getElementById('stat-daily-spend').textContent = formatINR(allExp.filter((e) => e.date === todayStr).reduce((s, e) => s + Number(e.amount), 0));
  const sevenAgo = new Date(); sevenAgo.setDate(sevenAgo.getDate() - 6);
  const sevenStr = sevenAgo.toISOString().slice(0, 10);
  document.getElementById('stat-weekly-spend').textContent = formatINR(allExp.filter((e) => e.date >= sevenStr && e.date <= todayStr).reduce((s, e) => s + Number(e.amount), 0));
  document.getElementById('stat-avg-daily').textContent = formatINR(totalSpent / Math.max(1, new Date().getDate()));

  const feedEl = document.getElementById('live-activity-feed');
  if (feedEl) {
    const feed = (StorageEngine.state.activityFeed || []).slice(0, 12);
    feedEl.innerHTML = feed.length === 0 ? '<p class="text-xs text-slate-400 py-3 text-center">No recent room updates yet.</p>' : feed.map((ev) => '<div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100"><div class="min-w-0"><p class="text-xs font-bold text-slate-900 truncate">' + escapeHTML(ev.title) + '</p><p class="text-[11px] text-slate-500 truncate">' + escapeHTML(ev.detail) + '</p></div></div>').join('');
  }

  const recentEl = document.getElementById('dash-recent-list');
  if (recentEl) {
    recentEl.innerHTML = monthExpenses.length === 0 ? '<p class="text-xs text-slate-400 text-center py-6">No expenses recorded yet.</p>' : monthExpenses.slice(0, 5).map((exp) => '<div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100"><div class="min-w-0"><p class="text-sm font-bold text-slate-900 truncate">' + escapeHTML(exp.name) + '</p><p class="text-[11px] text-slate-500">' + exp.quantity + ' ' + escapeHTML(exp.unit) + ' • ' + escapeHTML(exp.category) + ' • ' + exp.date + '</p></div><span class="text-sm font-extrabold text-slate-900">' + formatINR(exp.amount) + '</span></div>').join('');
  }
}

function openEditExpenseModal(id) {
  const exp = StorageEngine.get('expenses', Number(id));
  if (!exp) return;
  document.getElementById('edit-exp-id').value = exp.id;
  document.getElementById('edit-exp-name').value = exp.name;
  document.getElementById('edit-exp-amount').value = exp.amount;
  document.getElementById('edit-exp-date').value = exp.date;
  document.getElementById('edit-exp-qty').value = exp.quantity;
  document.getElementById('edit-exp-unit').value = exp.unit;
  document.getElementById('edit-exp-category').value = exp.category;
  document.getElementById('edit-exp-desc').value = exp.description || '';
  document.getElementById('edit-expense-modal').classList.remove('hidden');
}

async function deleteExpenseEntry(id) {
  const exp = StorageEngine.get('expenses', Number(id));
  if (!exp) return;
  if (!(await showConfirmDialog('Delete Expense?', 'Delete "' + exp.name + '" (' + formatINR(exp.amount) + ')?'))) return;
  StorageEngine.deleteExpense(Number(id));
  showToast('Deleted: ' + exp.name, 'All room users notified.', 'danger');
  refreshAllViews(false);
}

function refreshMonthlyFundView() {
  document.getElementById('fund-month-badge').textContent = formatMonthLabel(currentMonthKey);
  const roommates = getActiveRoommates();
  const budget = getMonthBudgetWithCarryover(currentMonthKey);
  const gridEl = document.getElementById('roommate-contributions-grid');
  if (gridEl) {
    gridEl.innerHTML = roommates.map((rName) => '<div><label class="block text-xs font-bold uppercase text-slate-600 mb-1.5">' + escapeHTML(rName) + ' Contribution (₹)</label><input type="number" data-roommate-name="' + escapeHTML(rName) + '" min="0" step="1" value="' + (budget.exists ? (budget.contributions[rName] ?? '') : '') + '" ' + (isAdminUnlocked ? '' : 'disabled') + ' class="admin-editable-input roommate-contrib-input w-full px-4 py-3 rounded-xl border border-slate-200 text-base font-bold" /></div>').join('');
  }
  document.getElementById('fund-total-collected').value = budget.exists ? budget.baseFund : '';
  document.getElementById('fund-spending-limit').value = budget.exists ? (Number(budget.spendingLimit) - budget.carryoverAmount) : '';
}

function refreshHistoryView() {
  const scope = document.getElementById('filter-month-scope')?.value || 'selected';
  const exactDate = document.getElementById('filter-exact-date')?.value || '';
  const catFilter = document.getElementById('filter-category')?.value || 'all';
  const searchQ = (document.getElementById('filter-search')?.value || '').trim().toLowerCase();
  const filtered = StorageEngine.getAll('expenses').filter((e) => {
    if (scope === 'selected' && e.monthKey !== currentMonthKey) return false;
    if (exactDate && e.date !== exactDate) return false;
    if (catFilter !== 'all' && e.category !== catFilter) return false;
    if (searchQ && !e.name.toLowerCase().includes(searchQ)) return false;
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  document.getElementById('history-filtered-count').textContent = filtered.length + ' items';
  document.getElementById('history-filtered-total').textContent = 'Total: ' + formatINR(filtered.reduce((s, e) => s + Number(e.amount), 0));
  const listEl = document.getElementById('history-expense-list');
  if (listEl) {
    listEl.innerHTML = filtered.length === 0 ? '<p class="text-xs text-slate-400 text-center py-6">No matching expenses found.</p>' : filtered.map((exp) => {
      const btns = isAdminUnlocked ? '<button type="button" data-action="edit-expense" data-id="' + exp.id + '" class="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold">Edit</button><button type="button" data-action="delete-expense" data-id="' + exp.id + '" class="px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-xs font-bold">Delete</button>' : '<span class="text-[11px] text-slate-400">🔒 View Only</span>';
      return '<div class="bg-white rounded-2xl p-4 border border-emerald-100 flex items-center justify-between gap-3"><div><h4 class="font-bold text-slate-900 text-sm">' + escapeHTML(exp.name) + '</h4><p class="text-xs text-slate-500">' + exp.quantity + ' ' + escapeHTML(exp.unit) + ' • ' + escapeHTML(exp.category) + ' • ' + exp.date + '</p></div><div class="flex items-center gap-2"><span class="font-extrabold text-emerald-800">' + formatINR(exp.amount) + '</span>' + btns + '</div></div>';
    }).join('');
  }
}

function renderSettingsRoommatesList() {
  const roommates = getActiveRoommates();
  const countBadge = document.getElementById('roommates-count-badge');
  if (countBadge) countBadge.textContent = roommates.length + ' Roommates';
  const listEl = document.getElementById('settings-roommates-list');
  if (!listEl) return;
  listEl.innerHTML = roommates.map((name, idx) => {
    const removeBtn = (isAdminUnlocked && roommates.length > 1)
      ? '<button type="button" data-action="remove-roommate" data-index="' + idx + '" class="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs transition flex-shrink-0">Remove</button>'
      : '';
    return '<div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200"><span class="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-900 font-extrabold text-xs flex items-center justify-center flex-shrink-0">' + (idx + 1) + '</span><input type="text" data-roommate-index="' + idx + '" value="' + escapeHTML(name) + '" ' + (isAdminUnlocked ? '' : 'disabled') + ' class="admin-editable-input settings-roommate-name-input flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold" />' + removeBtn + '</div>';
  }).join('');
}

async function removeRoommateByIndex(index) {
  if (!isAdminUnlocked) return;
  const roommates = getActiveRoommates();
  if (roommates.length <= 1) return;
  const removedName = roommates[index];
  if (!removedName) return;
  if (!(await showConfirmDialog('Remove Roommate?', 'Remove "' + removedName + '" from this room?'))) return;
  const updated = roommates.filter((_, i) => i !== index);
  appSettings.roommates = updated;
  appSettings.roommate1Name = updated[0] || 'Roommate 1';
  appSettings.roommate2Name = updated[1] || '';
  appSettings.roomSetupUpdatedAt = Date.now();
  StorageEngine.put('settings', appSettings);
  StorageEngine.logActivity('setup', 'Roommate Removed: ' + removedName, 'Admin updated roommates list', 0);
  StorageEngine.persist(true);
  populateSettingsUI();
  refreshAllViews(false);
}

function getRoomInviteUrl(code) {
  const clean = String(code || appSettings.roomCode || 'ROOM-COMMON-101').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const baseUrl = (window.location && window.location.protocol && window.location.protocol.startsWith('http'))
    ? (window.location.origin + window.location.pathname)
    : 'https://room-expense-tracker.app/';
  return baseUrl + '?room=' + encodeURIComponent(clean);
}

function populateSettingsUI() {
  const code = appSettings.roomCode || 'ROOM-COMMON-101';
  const rcInput = document.getElementById('set-room-code');
  if (rcInput) rcInput.value = code;
  const inlineCode = document.getElementById('current-room-code-inline');
  if (inlineCode) inlineCode.textContent = code;
  const inviteUrl = getRoomInviteUrl(code);
  const linkInput = document.getElementById('room-invite-link-input');
  if (linkInput) linkInput.value = inviteUrl;
  const qrImg = document.getElementById('room-invite-qr');
  if (qrImg) qrImg.src = 'https://api.qrserver.com/v1/create-qr-code/?size=180x180&color=064e3b&data=' + encodeURIComponent(inviteUrl);
  renderSettingsRoommatesList();
  document.getElementById('set-carryover').checked = Boolean(appSettings.carryOverEnabled);
  document.getElementById('set-thresh-1').value = appSettings.threshold1;
  document.getElementById('set-thresh-2').value = appSettings.threshold2;
  document.getElementById('set-thresh-3').value = appSettings.threshold3;
  applyAdminPermissionsUI();
}

function bootstrapApp() {
  StorageEngine.initSync();

  if (!userProfile || !userProfile.name) {
    document.getElementById('user-onboarding-modal')?.classList.remove('hidden');
  } else {
    renderNepaliGreeting(true);
  }

  document.getElementById('user-onboarding-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('onboard-name')?.value.trim() || '';
    const email = document.getElementById('onboard-email')?.value.trim() || '';
    const phone = document.getElementById('onboard-phone')?.value.trim() || '';
    if (!name || !email || !phone) return;
    saveUserProfile(name, email, phone);
    document.getElementById('user-onboarding-modal')?.classList.add('hidden');
    renderNepaliGreeting(true);
  });

  document.getElementById('admin-lock-badge')?.addEventListener('click', () => {
    if (isAdminUnlocked) lockAdminMode();
    else requestAdminUnlock();
  });

  document.getElementById('close-pin-modal-btn')?.addEventListener('click', () => {
    document.getElementById('admin-pin-modal')?.classList.add('hidden');
    pendingAdminCallback = null;
  });
  document.getElementById('cancel-pin-modal-btn')?.addEventListener('click', () => {
    document.getElementById('admin-pin-modal')?.classList.add('hidden');
    pendingAdminCallback = null;
  });

  document.getElementById('admin-pin-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const entered = document.getElementById('admin-pin-input')?.value.trim() || '';
    if (entered === String(appSettings.adminPin || '1234')) {
      isAdminUnlocked = true;
      isKnownAdminDevice = true;
      try { window.localStorage.setItem(IS_ADMIN_DEVICE_KEY, 'true'); } catch (err) {}
      document.getElementById('admin-pin-modal')?.classList.add('hidden');
      renderSettingsRoommatesList(); applyAdminPermissionsUI(); refreshHistoryView();
      showToast('Admin Unlocked', 'Full editing access enabled.', 'success');
      if (typeof pendingAdminCallback === 'function') { const cb = pendingAdminCallback; pendingAdminCallback = null; cb(); }
    } else {
      notifyAdminSecurityAttempt('Failed Admin PIN entered');
      showToast('Access Denied', 'Incorrect PIN.', 'danger');
    }
  });

  document.getElementById('change-admin-pin-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!isAdminUnlocked) return;
    if (document.getElementById('old-admin-pin').value.trim() !== String(appSettings.adminPin || '1234')) { showToast('Previous PIN Incorrect', 'Enter current Admin PIN.', 'danger'); return; }
    appSettings.adminPin = document.getElementById('new-admin-pin').value.trim();
    appSettings.pinUpdatedAt = Date.now();
    StorageEngine.put('settings', appSettings);
    showToast('Admin PIN Changed', 'Updated and synced.', 'success');
  });

  document.getElementById('add-roommate-btn')?.addEventListener('click', () => {
    if (!isAdminUnlocked) return;
    const inp = document.getElementById('new-roommate-name-input');
    const name = (inp?.value || '').trim();
    if (!name) return;
    appSettings.roommates = [...getActiveRoommates(), name];
    appSettings.roomSetupUpdatedAt = Date.now();
    StorageEngine.put('settings', appSettings);
    inp.value = '';
    populateSettingsUI(); refreshAllViews(false);
  });

  const mp = document.getElementById('global-month-picker');
  if (mp) { mp.value = currentMonthKey; mp.addEventListener('change', (e) => { if (e.target.value) { currentMonthKey = e.target.value; refreshAllViews(false); } }); }
  const ed = document.getElementById('exp-date');
  if (ed) ed.value = getTodayDateStr();

  document.getElementById('add-expense-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('exp-name').value.trim();
    const amount = parseFloat(document.getElementById('exp-amount').value);
    const date = document.getElementById('exp-date').value || getTodayDateStr();
    const quantity = parseFloat(document.getElementById('exp-qty').value) || 1;
    const unit = document.getElementById('exp-unit').value;
    const category = document.getElementById('exp-category').value;
    const description = document.getElementById('exp-desc').value.trim();
    if (!name || isNaN(amount) || amount <= 0) return;
    StorageEngine.addExpense({ name, amount, quantity, unit, category, date, monthKey: date.slice(0, 7), description, createdAt: Date.now() });
    document.getElementById('exp-name').value = ''; document.getElementById('exp-amount').value = '';
    showToast('Expense Saved', name + ' (' + formatINR(amount) + ') added.', 'success');
    refreshAllViews(true); switchTab('dashboard');
  });

  document.getElementById('monthly-fund-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!isAdminUnlocked) return;
    const contributions = {};
    document.querySelectorAll('#roommate-contributions-grid .roommate-contrib-input').forEach((inp) => { contributions[inp.getAttribute('data-roommate-name')] = parseFloat(inp.value) || 0; });
    const totalFund = parseFloat(document.getElementById('fund-total-collected').value) || 0;
    const spendingLimit = parseFloat(document.getElementById('fund-spending-limit').value) || totalFund;
    StorageEngine.put('budgets', { monthKey: currentMonthKey, contributions, totalFund, spendingLimit, updatedAt: Date.now() });
    StorageEngine.logActivity('fund', 'Common Fund Updated: ' + formatINR(totalFund), formatMonthLabel(currentMonthKey), totalFund);
    StorageEngine.persist(true);
    refreshAllViews(true); switchTab('dashboard');
  });

  document.getElementById('join-room-code-btn')?.addEventListener('click', async () => {
    const cleanCode = (document.getElementById('set-room-code')?.value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanCode) return;
    if (cleanCode !== appSettings.roomCode) {
      isAdminUnlocked = false;
      StorageEngine.resetForNewRoom(cleanCode);
      CommonZoneSync.start();
      await CommonZoneSync.requestRoomStateFromPeers(cleanCode);
      await CommonZoneSync.fetchRoomSnapshot(cleanCode);
      await CommonZoneSync.pullState(false, false);
      populateCategoryDropdowns(); populateSettingsUI(); refreshAllViews(false);
      showToast('Connected to ' + cleanCode, 'Room data loaded.', 'success');
      switchTab('dashboard');
    } else {
      await CommonZoneSync.pullState(true, true);
    }
  });

  document.getElementById('copy-invite-link-btn')?.addEventListener('click', () => {
    const url = getRoomInviteUrl(appSettings.roomCode);
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast('Invite Link Copied', 'Send this link on WhatsApp so roommates join with 1 tap!', 'success');
  });

  document.getElementById('share-invite-link-btn')?.addEventListener('click', async () => {
    const url = getRoomInviteUrl(appSettings.roomCode);
    if (navigator.share) {
      try { await navigator.share({ title: 'Join Our Room Expense Tracker', text: 'Tap to join our shared Room Expense Tracker:', url }); return; } catch (err) {}
    }
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast('Invite Link Copied', 'Paste and share this link with your roommates!', 'success');
  });

  document.getElementById('save-settings-btn')?.addEventListener('click', () => {
    if (!isAdminUnlocked) return;
    appSettings.roommates = Array.from(document.querySelectorAll('.settings-roommate-name-input')).map((inp, i) => inp.value.trim() || ('Roommate ' + (i + 1)));
    appSettings.carryOverEnabled = Boolean(document.getElementById('set-carryover')?.checked);
    appSettings.threshold1 = Number(document.getElementById('set-thresh-1')?.value) || 70;
    appSettings.threshold2 = Number(document.getElementById('set-thresh-2')?.value) || 90;
    appSettings.threshold3 = Number(document.getElementById('set-thresh-3')?.value) || 100;
    appSettings.roomSetupUpdatedAt = Date.now();
    StorageEngine.put('settings', appSettings);
    CommonZoneSync.pushState(true);
    populateSettingsUI(); refreshAllViews(false);
    showToast('Room Setup Saved', 'Synced across all devices.', 'success');
  });

  populateCategoryDropdowns();
  populateSettingsUI();
  refreshAllViews(false);
  (async function handleInviteUrlParam() {
    try {
      const params = new URLSearchParams(window.location.search || '');
      const invitedCode = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (invitedCode) {
        if (invitedCode !== appSettings.roomCode) {
          isAdminUnlocked = false;
          StorageEngine.resetForNewRoom(invitedCode);
        }
        CommonZoneSync.start();
        await CommonZoneSync.requestRoomStateFromPeers(invitedCode);
        await CommonZoneSync.fetchRoomSnapshot(invitedCode);
        await CommonZoneSync.pullState(false, false);
        populateCategoryDropdowns(); populateSettingsUI(); refreshAllViews(false);
        showToast('Joined Room "' + invitedCode + '"', 'All shared room data loaded automatically!', 'success');
        if (window.history && window.history.replaceState) window.history.replaceState({}, document.title, window.location.pathname);
      } else {
        CommonZoneSync.start();
      }
    } catch (err) { CommonZoneSync.start(); }
  })();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrapApp);
else bootstrapApp();
