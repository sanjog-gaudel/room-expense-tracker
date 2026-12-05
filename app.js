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
    StorageEngine.persist(true, { kind: 'PROFILE_UPSERT', profile: { ...userProfile } });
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
  const entry = StorageEngine.logActivity('security', '⚠️ Admin Access Attempt', reason + ' by ' + actor, 0);
  StorageEngine.persist(true, { kind: 'ACTIVITY_ONLY', entry });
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
  nextId: 1,
  seenEventIds: new Set(),
  pendingQueue: [],
  state: { budgets: {}, expenses: [], deletedUids: [], categories: {}, alertsLog: {}, activityFeed: [], memberProfiles: {}, settings: { app_settings: { ...DEFAULT_SETTINGS } } },

  initSync() {
    try {
      const rawQueue = window.localStorage.getItem(PENDING_SYNC_KEY);
      if (rawQueue) {
        const parsedQ = JSON.parse(rawQueue);
        if (Array.isArray(parsedQ)) this.pendingQueue = parsedQ;
      }
    } catch (e) { this.pendingQueue = []; }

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
    this.pendingQueue = [];
    if (userProfile && userProfile.name) this.state.memberProfiles[DEVICE_ID] = { ...userProfile };
    appSettings = { ...DEFAULT_SETTINGS, roommates: ['Roommate 1', 'Roommate 2'], roomCode: newCode, adminPin: appSettings.adminPin || '1234', pinUpdatedAt: appSettings.pinUpdatedAt || 0, roomSetupUpdatedAt: 0 };
    this.state.settings.app_settings = { ...appSettings };
    this.savePendingQueue();
    this.persist(false);
  },

  savePendingQueue() {
    try {
      if (this.pendingQueue.length > 100) this.pendingQueue = this.pendingQueue.slice(-100);
      window.localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(this.pendingQueue));
    } catch (e) {}
  },

  enqueueDelta(deltaObj) {
    if (!deltaObj) return;
    const packet = {
      ...deltaObj,
      packetId: DEVICE_ID + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      roomCode: appSettings.roomCode,
      senderDevice: DEVICE_ID,
      sentAt: Date.now()
    };
    this.pendingQueue.push(packet);
    this.savePendingQueue();
  },

  persist(pushRemote = true, deltaObj = null) {
    try { window.localStorage.setItem(LS_STORAGE_KEY, JSON.stringify(this.state)); } catch (e) {}
    if (pushRemote) {
      if (deltaObj) this.enqueueDelta(deltaObj);
      else this.enqueueDelta({ kind: 'FULL_SYNC_REQUEST' });
      if (typeof CommonZoneSync !== 'undefined') CommonZoneSync.flushQueue();
    }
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

  applyIncomingActivity(ev, notifyNewEvents = true) {
    if (!ev || !ev.eventId || this.seenEventIds.has(ev.eventId)) return false;
    this.seenEventIds.add(ev.eventId);
    this.state.activityFeed.push(ev);
    this.state.activityFeed.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    this.state.activityFeed = this.state.activityFeed.slice(0, 50);
    if (notifyNewEvents && ev.deviceId !== DEVICE_ID) {
      if (ev.type === 'security') {
        if (isKnownAdminDevice || isAdminUnlocked) showToast(ev.title, ev.detail, 'danger');
      } else {
        triggerSystemAndToastAlert(ev.title, ev.detail, ev.type === 'delete' ? 'danger' : ((ev.type === 'fund' || ev.type === 'setup') ? 'success' : 'info'));
      }
    }
    return true;
  },

  mergeRemoteState(remoteState, notifyNewEvents = true) {
    if (!remoteState || typeof remoteState !== 'object') return false;
    let changed = false;

    if (remoteState.adminSecurity && (Number(remoteState.adminSecurity.pinUpdatedAt) || 0) > (Number(appSettings.pinUpdatedAt) || 0)) {
      appSettings.adminPin = remoteState.adminSecurity.adminPin;
      appSettings.pinUpdatedAt = remoteState.adminSecurity.pinUpdatedAt;
      this.state.settings.app_settings = { ...appSettings };
      changed = true;
    }

    if (remoteState.roomSetup && (Number(remoteState.roomSetup.roomSetupUpdatedAt) || 0) >= (Number(appSettings.roomSetupUpdatedAt) || 0) && (Number(remoteState.roomSetup.roomSetupUpdatedAt) || 0) > 0) {
      const remoteRMs = normalizeRoommates(remoteState.roomSetup);
      if ((Number(remoteState.roomSetup.roomSetupUpdatedAt) || 0) > (Number(appSettings.roomSetupUpdatedAt) || 0) || JSON.stringify(remoteRMs) !== JSON.stringify(getActiveRoommates())) {
        appSettings.roommates = remoteRMs;
        appSettings.roommate1Name = appSettings.roommates[0] || 'Roommate 1';
        appSettings.roommate2Name = appSettings.roommates[1] || 'Roommate 2';
        appSettings.carryOverEnabled = Boolean(remoteState.roomSetup.carryOverEnabled);
        appSettings.threshold1 = Number(remoteState.roomSetup.threshold1) || 70;
        appSettings.threshold2 = Number(remoteState.roomSetup.threshold2) || 90;
        appSettings.threshold3 = Number(remoteState.roomSetup.threshold3) || 100;
        appSettings.roomSetupUpdatedAt = remoteState.roomSetup.roomSetupUpdatedAt;
        this.state.settings.app_settings = { ...appSettings };
        changed = true;
      }
    }

    if (remoteState.memberProfiles) {
      for (const [k, prof] of Object.entries(remoteState.memberProfiles)) {
        const localP = this.state.memberProfiles[k];
        if (!localP || (Number(prof.updatedAt) || 0) > (Number(localP.updatedAt) || 0)) {
          this.state.memberProfiles[k] = { ...prof };
          changed = true;
        }
      }
    }

    const deletedSet = new Set(this.state.deletedUids || []);
    if (Array.isArray(remoteState.deletedUids)) {
      remoteState.deletedUids.forEach((uid) => {
        if (!deletedSet.has(uid)) { deletedSet.add(uid); changed = true; }
      });
      this.state.deletedUids = Array.from(deletedSet).slice(-300);
    }

    if (remoteState.categories) {
      for (const [k, v] of Object.entries(remoteState.categories)) {
        if (!this.state.categories[k]) { this.state.categories[k] = v; changed = true; }
      }
      allCategories = Object.values(this.state.categories);
    }

    if (remoteState.budgets) {
      for (const [mk, rb] of Object.entries(remoteState.budgets)) {
        const lb = this.state.budgets[mk];
        if (!lb || (Number(rb.updatedAt) || 0) > (Number(lb.updatedAt) || 0)) {
          this.state.budgets[mk] = { ...rb };
          changed = true;
        }
      }
    }

    const localMap = new Map();
    this.state.expenses.forEach((e) => {
      const key = e.uid || (e.date + '_' + e.name + '_' + e.amount + '_' + (e.createdAt || e.id));
      if (!deletedSet.has(key)) localMap.set(key, e);
      else changed = true;
    });
    if (Array.isArray(remoteState.expenses)) {
      for (const rExp of remoteState.expenses) {
        const key = rExp.uid || (rExp.date + '_' + rExp.name + '_' + rExp.amount + '_' + (rExp.createdAt || rExp.id));
        if (deletedSet.has(key) || rExp.deleted) {
          if (localMap.has(key)) { localMap.delete(key); changed = true; }
          continue;
        }
        const existing = localMap.get(key);
        if (!existing || (Number(rExp.updatedAt || rExp.createdAt) || 0) > (Number(existing.updatedAt || existing.createdAt) || 0)) {
          localMap.set(key, { ...rExp, uid: key, id: existing ? existing.id : this.nextId++ });
          changed = true;
        }
      }
    }
    if (changed) this.state.expenses = Array.from(localMap.values());

    if (Array.isArray(remoteState.activityFeed)) {
      const sortedFeed = [...remoteState.activityFeed].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      for (const ev of sortedFeed) {
        if (this.applyIncomingActivity(ev, notifyNewEvents)) changed = true;
      }
    }

    if (changed) this.persist(false);
    return changed;
  },

  get(store, key) { if (store === 'expenses') return this.state.expenses.find((e) => Number(e.id) === Number(key)) || null; return this.state[store][key] || null; },
  getAll(store) { if (store === 'expenses') return [...this.state.expenses]; return Object.values(this.state[store]); },

  put(store, item) {
    if (store === 'budgets') {
      this.state.budgets[item.monthKey] = { ...item };
      this.persist(true, { kind: 'BUDGET_UPSERT', budget: { ...item } });
      return item;
    }
    if (store === 'categories') {
      this.state.categories[item.name] = { ...item };
      this.persist(true, { kind: 'CATEGORY_UPSERT', category: { ...item } });
      return item;
    }
    if (store === 'alertsLog') {
      this.state.alertsLog[item.monthKey] = { ...item };
      this.persist(false);
      return item;
    }
    if (store === 'settings') {
      this.state.settings[item.id] = { ...item };
      const roommates = getActiveRoommates();
      this.persist(true, {
        kind: 'SETTINGS_UPSERT',
        adminSecurity: { adminPin: appSettings.adminPin, pinUpdatedAt: appSettings.pinUpdatedAt || 0 },
        roomSetup: {
          roommates,
          roommate1Name: roommates[0] || 'Roommate 1',
          roommate2Name: roommates[1] || 'Roommate 2',
          carryOverEnabled: Boolean(appSettings.carryOverEnabled),
          threshold1: appSettings.threshold1,
          threshold2: appSettings.threshold2,
          threshold3: appSettings.threshold3,
          roomSetupUpdatedAt: appSettings.roomSetupUpdatedAt || 0
        }
      });
      return item;
    }
    if (store === 'expenses') {
      const idx = this.state.expenses.findIndex((e) => Number(e.id) === Number(item.id));
      const updated = { ...item, updatedAt: Date.now() };
      if (idx >= 0) this.state.expenses[idx] = updated;
      else {
        updated.id = item.id || this.nextId++;
        this.state.expenses.push(updated);
      }
      this.persist(true, { kind: 'EXPENSE_UPSERT', expense: updated });
      return updated;
    }
    this.persist(false);
    return item;
  },

  addExpense(item) {
    const uid = item.uid || (DEVICE_ID + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
    const buyerName = (userProfile && userProfile.name) || 'Room Member';
    const record = {
      ...item,
      uid,
      id: this.nextId++,
      createdByDevice: DEVICE_ID,
      createdByEmail: (userProfile && userProfile.email) || '',
      createdByName: buyerName,
      updatedAt: Date.now()
    };
    this.state.expenses.push(record);
    const entry = this.logActivity(
      'expense',
      'Bought: ' + record.name + ' (' + formatINR(record.amount) + ')',
      record.quantity + ' ' + record.unit + ' • ' + record.category + ' • Added by ' + buyerName,
      record.amount
    );
    this.persist(true, { kind: 'EXPENSE_UPSERT', expense: record, entry });
    return record;
  },

  deleteExpense(id) {
    const target = this.state.expenses.find((e) => Number(e.id) === Number(id));
    if (target) {
      const key = target.uid || (target.date + '_' + target.name + '_' + target.amount + '_' + (target.createdAt || target.id));
      if (!this.state.deletedUids.includes(key)) this.state.deletedUids.push(key);
      this.state.expenses = this.state.expenses.filter((e) => Number(e.id) !== Number(id));
      const entry = this.logActivity('delete', 'Deleted: ' + target.name + ' (' + formatINR(target.amount) + ')', 'Entry deleted (' + target.date + ')', target.amount);
      this.persist(true, { kind: 'EXPENSE_DELETE', uid: key, entry });
    }
  }
};

function showToast(title, message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  const colors = { success: 'bg-emerald-900 text-white border-emerald-700', warning: 'bg-amber-500 text-slate-950 border-amber-600', danger: 'bg-red-600 text-white border-red-700', info: 'bg-slate-800 text-white border-slate-700' };
  toast.className = 'pointer-events-auto rounded-2xl p-4 shadow-xl border ' + (colors[type] || colors.info) + ' transition-all duration-300 flex items-start justify-between gap-3';
  toast.innerHTML = '<div class="min-w-0"><p class="font-extrabold text-sm leading-tight">' + escapeHTML(title) + '</p><p class="text-xs mt-1 opacity-95 leading-snug">' + escapeHTML(message) + '</p></div><button type="button"
