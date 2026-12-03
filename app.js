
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
      try {
        window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(userProfile));
      } catch (e) {}
      if (typeof StorageEngine !== 'undefined' && StorageEngine.state) {
        StorageEngine.state.memberProfiles[DEVICE_ID] = { ...userProfile };
        StorageEngine.persist(true);
      }
      renderNepaliGreeting(false);
      refreshProfileView();
    }

    // =========================================================================
    // PURE NEPALI TIME-BASED GREETING ENGINE
    // =========================================================================
    function getPureNepaliGreeting() {
      const hour = new Date().getHours();
      const userName = (userProfile && userProfile.name) ? `${userProfile.name} ज्यू` : 'मित्र';

      if (hour >= 5 && hour < 12) {
        return {
          icon: '🌅',
          title: `शुभ बिहानी, ${userName}!`,
          subtitle: 'नयाँ बिहानीसँगै आजको कोठा खर्च र बचत व्यवस्थापन शुभ रहोस्।'
        };
      } else if (hour >= 12 && hour < 17) {
        return {
          icon: '☀️',
          title: `शुभ दिउँसो, ${userName}!`,
          subtitle: 'तपाईंको दिन सुखमय बितोस्। साझा कोषको विवरण अद्यावधिक छ।'
        };
      } else if (hour >= 17 && hour < 21) {
        return {
          icon: '🌇',
          title: `शुभ सन्ध्या, ${userName}!`,
          subtitle: 'साँझको नमस्कार! आजको किनमेल र खर्च विवरण यहाँ सुरक्षित छ।'
        };
      } else {
        return {
          icon: '🌙',
          title: `शुभ रात्रि, ${userName}!`,
          subtitle: 'मिठो निद्राको शुभकामना। कोठाको सम्पूर्ण हिसाब सुरक्षित राखिएको छ।'
        };
      }
    }

    function renderNepaliGreeting(showWelcomeToast = false) {
      const greet = getPureNepaliGreeting();
      const iconEl = document.getElementById('nepali-greeting-icon');
      const titleEl = document.getElementById('nepali-greeting-title');
      const subEl = document.getElementById('nepali-greeting-subtitle');
      if (iconEl) iconEl.textContent = greet.icon;
      if (titleEl) titleEl.textContent = greet.title;
      if (subEl) subEl.textContent = greet.subtitle;

      if (showWelcomeToast && userProfile && userProfile.name) {
        showToast(greet.title, greet.subtitle, 'success');
      }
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
    try {
      isKnownAdminDevice = window.localStorage.getItem(IS_ADMIN_DEVICE_KEY) === 'true';
    } catch (e) {}
    let pendingAdminCallback = null;
    let generatedIcons = { icon192DataUrl: '', icon512DataUrl: '', icon192Bytes: null, icon512Bytes: null };
    let deferredInstallPrompt = null;

    function normalizeRoommates(settingsObj) {
      if (Array.isArray(settingsObj.roommates) && settingsObj.roommates.length > 0) {
        return settingsObj.roommates.map((n, i) => String(n || `Roommate ${i + 1}`).trim() || `Roommate ${i + 1}`);
      }
      const list = [];
      if (settingsObj.roommate1Name) list.push(String(settingsObj.roommate1Name).trim());
      if (settingsObj.roommate2Name) list.push(String(settingsObj.roommate2Name).trim());
      return list.length > 0 ? list : ['Roommate 1', 'Roommate 2'];
    }

    function getActiveRoommates() {
      appSettings.roommates = normalizeRoommates(appSettings);
      return appSettings.roommates;
    }

    function formatRoommatesHeaderText(roommates) {
      if (!roommates || roommates.length === 0) return 'Roommates';
      if (roommates.length === 1) return roommates[0];
      if (roommates.length === 2) return `${roommates[0]} & ${roommates[1]}`;
      return `${roommates.slice(0, -1).join(', ')} & ${roommates[roommates.length - 1]}`;
    }

    function getTodayDateStr() {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function getTodayMonthKey() {
      return getTodayDateStr().slice(0, 7);
    }

    function getPreviousMonthKey(monthKey) {
      const [y, m] = monthKey.split('-').map(Number);
      const date = new Date(y, m - 2, 1);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    }

    function formatMonthLabel(monthKey) {
      if (!monthKey) return '';
      const [y, m] = monthKey.split('-').map(Number);
      const date = new Date(y, m - 1, 1);
      return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    }

    function formatShortMonth(monthKey) {
      const [y, m] = monthKey.split('-').map(Number);
      const date = new Date(y, m - 1, 1);
      return date.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    }

    function formatINR(amount) {
      const num = Number(amount) || 0;
      return '₹' + num.toLocaleString('en-IN', {
        minimumFractionDigits: num % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2
      });
    }

    function escapeHTML(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function applyAdminPermissionsUI() {
      const badge = document.getElementById('admin-lock-badge');
      const lockIcon = document.getElementById('admin-lock-icon');
      const lockText = document.getElementById('admin-lock-text');

      if (badge && lockIcon && lockText) {
        if (isAdminUnlocked) {
          badge.className = 'inline-flex items-center gap-1 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-extrabold text-[11px] sm:text-xs px-2.5 py-2 rounded-xl shadow transition cursor-pointer';
          lockIcon.textContent = '🔓';
          lockText.textContent = 'Admin';
        } else {
          badge.className = 'inline-flex items-center gap-1 bg-emerald-950/70 hover:bg-emerald-800 text-emerald-200 border border-emerald-500/40 font-bold text-[11px] sm:text-xs px-2.5 py-2 rounded-xl transition cursor-pointer';
          lockIcon.textContent = '🔒';
          lockText.textContent = 'View Mode';
        }
      }

      document.querySelectorAll('.admin-readonly-banner').forEach((el) => {
        el.classList.toggle('hidden', isAdminUnlocked);
      });

      document.querySelectorAll('.admin-editable-input').forEach((input) => {
        input.disabled = !isAdminUnlocked;
      });

      document.querySelectorAll('.admin-only-control').forEach((el) => {
        el.classList.toggle('hidden', !isAdminUnlocked);
      });
    }

    function notifyAdminSecurityAttempt(reason) {
      const actor = (userProfile && userProfile.name) ? `${userProfile.name} (${DEVICE_LABEL})` : DEVICE_LABEL;
      StorageEngine.logActivity(
        'security',
        '⚠️ Admin Access Attempt',
        `${reason} by ${actor} at ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`,
        0
      );
      StorageEngine.persist(true);
      refreshDashboard();
    }

    function requestAdminUnlock(onSuccess = null) {
      if (isAdminUnlocked) {
        if (typeof onSuccess === 'function') onSuccess();
        return;
      }
      pendingAdminCallback = onSuccess;

      if (!isKnownAdminDevice) {
        notifyAdminSecurityAttempt('Opened Admin PIN prompt');
      }

      const modal = document.getElementById('admin-pin-modal');
      const input = document.getElementById('admin-pin-input');
      if (input) input.value = '';
      if (modal) {
        modal.classList.remove('hidden');
        if (input) setTimeout(() => input.focus(), 50);
      }
    }

    function lockAdminMode() {
      isAdminUnlocked = false;
      pendingAdminCallback = null;
      renderSettingsRoommatesList();
      applyAdminPermissionsUI();
      refreshHistoryView();
      showToast('Admin Locked', 'Room setup & budget edits now require Admin PIN.', 'info');
    }

    // =========================================================================
    // STORAGE ENGINE (Offline Local Vault + Offline-to-Online Auto-Sync Queue)
    // =========================================================================
    const StorageEngine = {
      idb: null,
      nextId: 1,
      seenEventIds: new Set(),
      hasPendingOfflineChanges: false,
      state: {
        budgets: {},
        expenses: [],
        deletedUids: [],
        categories: {},
        alertsLog: {},
        activityFeed: [],
        memberProfiles: {},
        settings: { app_settings: { ...DEFAULT_SETTINGS } }
      },

      initSync() {
        try {
          this.hasPendingOfflineChanges = window.localStorage.getItem(PENDING_SYNC_KEY) === 'true';
        } catch (e) {}

        try {
          const raw = window.localStorage.getItem(LS_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              this.state.budgets = parsed.budgets || {};
              this.state.expenses = Array.isArray(parsed.expenses) ? parsed.expenses : [];
              this.state.deletedUids = Array.isArray(parsed.deletedUids) ? parsed.deletedUids : [];
              this.state.categories = parsed.categories || {};
              this.state.alertsLog = parsed.alertsLog || {};
              this.state.activityFeed = Array.isArray(parsed.activityFeed) ? parsed.activityFeed : [];
              this.state.memberProfiles = parsed.memberProfiles || {};
              this.state.settings = parsed.settings || { app_settings: { ...DEFAULT_SETTINGS } };
            }
          }
        } catch (e) {}

        if (userProfile && userProfile.name) {
          this.state.memberProfiles[DEVICE_ID] = { ...userProfile };
        }

        this.state.activityFeed.forEach((ev) => {
          if (ev && ev.eventId) this.seenEventIds.add(ev.eventId);
        });

        if (Object.keys(this.state.categories).length === 0) {
          for (const cat of DEFAULT_CATEGORIES) {
            this.state.categories[cat.name] = { ...cat };
          }
        }

        if (!this.state.settings.app_settings) {
          this.state.settings.app_settings = { ...DEFAULT_SETTINGS };
        }
        appSettings = { ...DEFAULT_SETTINGS, ...this.state.settings.app_settings };
        appSettings.roommates = normalizeRoommates(appSettings);
        allCategories = Object.values(this.state.categories);

        const maxId = this.state.expenses.reduce((m, item) => Math.max(m, Number(item.id) || 0), 0);
        this.nextId = maxId + 1;

        this.persist(false);
      },

      resetForNewRoom(newRoomCode) {
        this.state.budgets = {};
        this.state.expenses = [];
        this.state.deletedUids = [];
        this.state.alertsLog = {};
        this.state.activityFeed = [];
        this.state.memberProfiles = {};
        this.state.categories = {};
        for (const cat of DEFAULT_CATEGORIES) {
          this.state.categories[cat.name] = { ...cat };
        }
        allCategories = Object.values(this.state.categories);
        this.seenEventIds.clear();
        this.nextId = 1;

        if (userProfile && userProfile.name) {
          this.state.memberProfiles[DEVICE_ID] = { ...userProfile };
        }

        appSettings = {
          ...DEFAULT_SETTINGS,
          roommates: ['Roommate 1', 'Roommate 2'],
          roomCode: newRoomCode,
          adminPin: appSettings.adminPin || '1234',
          pinUpdatedAt: appSettings.pinUpdatedAt || 0,
          roomSetupUpdatedAt: 0
        };
        this.state.settings.app_settings = { ...appSettings };
        this.setPendingFlag(false);
        this.persist(false);
      },

      setPendingFlag(flag) {
        this.hasPendingOfflineChanges = Boolean(flag);
        try {
          window.localStorage.setItem(PENDING_SYNC_KEY, flag ? 'true' : 'false');
        } catch (e) {}
      },

      persist(pushRemote = true) {
        try {
          window.localStorage.setItem(LS_STORAGE_KEY, JSON.stringify(this.state));
        } catch (e) {}
        this.syncToIndexedDB();

        if (pushRemote) {
          this.setPendingFlag(true);
          if (typeof CommonZoneSync !== 'undefined') {
            CommonZoneSync.pushState();
          }
        }
      },

      logActivity(type, title, detail, amount) {
        const eventId = `${DEVICE_ID}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        this.seenEventIds.add(eventId);
        const entry = {
          eventId,
          deviceId: DEVICE_ID,
          type,
          title,
          detail,
          amount: Number(amount) || 0,
          timestamp: Date.now()
        };
        this.state.activityFeed.unshift(entry);
        if (this.state.activityFeed.length > 50) {
          this.state.activityFeed = this.state.activityFeed.slice(0, 50);
        }
        if (BROADCAST_CHANNEL) {
          try {
            BROADCAST_CHANNEL.postMessage({ kind: 'ROOM_EVENT', roomCode: appSettings.roomCode, entry, state: this.state });
          } catch (e) {}
        }
        return entry;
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

        if (remoteState.roomSetup && (Number(remoteState.roomSetup.roomSetupUpdatedAt) || 0) > (Number(appSettings.roomSetupUpdatedAt) || 0)) {
          if (Array.isArray(remoteState.roomSetup.roommates) && remoteState.roomSetup.roommates.length > 0) {
            appSettings.roommates = normalizeRoommates(remoteState.roomSetup);
          } else {
            appSettings.roommates = normalizeRoommates({
              roommate1Name: remoteState.roomSetup.roommate1Name || appSettings.roommate1Name,
              roommate2Name: remoteState.roomSetup.roommate2Name || appSettings.roommate2Name
            });
          }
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

        if (remoteState.memberProfiles && typeof remoteState.memberProfiles === 'object') {
          for (const [devKey, prof] of Object.entries(remoteState.memberProfiles)) {
            const localP = this.state.memberProfiles[devKey];
            if (!localP || (Number(prof.updatedAt) || 0) > (Number(localP.updatedAt) || 0)) {
              this.state.memberProfiles[devKey] = { ...prof };
              changed = true;
            }
          }
        }

        const deletedSet = new Set(this.state.deletedUids || []);
        if (Array.isArray(remoteState.deletedUids)) {
          remoteState.deletedUids.forEach((uid) => {
            if (!deletedSet.has(uid)) {
              deletedSet.add(uid);
              changed = true;
            }
          });
          this.state.deletedUids = Array.from(deletedSet).slice(-250);
        }

        if (remoteState.categories) {
          for (const [k, v] of Object.entries(remoteState.categories)) {
            if (!this.state.categories[k]) {
              this.state.categories[k] = v;
              changed = true;
            }
          }
          allCategories = Object.values(this.state.categories);
        }

        if (remoteState.budgets) {
          for (const [mKey, rBudget] of Object.entries(remoteState.budgets)) {
            const localB = this.state.budgets[mKey];
            if (!localB || (Number(rBudget.updatedAt) || 0) > (Number(localB.updatedAt) || 0)) {
              this.state.budgets[mKey] = { ...rBudget };
              changed = true;
            }
          }
        }

        const localMap = new Map();
        this.state.expenses.forEach((e) => {
          const key = e.uid || `${e.date}_${e.name}_${e.amount}_${e.createdAt || e.id}`;
          if (!deletedSet.has(key)) {
            localMap.set(key, e);
          } else {
            changed = true;
          }
        });

        if (Array.isArray(remoteState.expenses)) {
          for (const rExp of remoteState.expenses) {
            const key = rExp.uid || `${rExp.date}_${rExp.name}_${rExp.amount}_${rExp.createdAt || rExp.id}`;
            if (deletedSet.has(key) || rExp.deleted) {
              if (localMap.has(key)) {
                localMap.delete(key);
                changed = true;
              }
              continue;
            }
            const existing = localMap.get(key);
            if (!existing || (Number(rExp.updatedAt || rExp.createdAt) || 0) > (Number(existing.updatedAt || existing.createdAt) || 0)) {
              localMap.set(key, { ...rExp, uid: key, id: existing ? existing.id : this.nextId++ });
              changed = true;
            }
          }
        }
        if (changed) {
          this.state.expenses = Array.from(localMap.values());
        }

        if (Array.isArray(remoteState.activityFeed)) {
          const newRemoteEvents = [];
          for (const ev of remoteState.activityFeed) {
            if (ev && ev.eventId && !this.seenEventIds.has(ev.eventId)) {
              this.seenEventIds.add(ev.eventId);
              this.state.activityFeed.push(ev);
              if (ev.deviceId !== DEVICE_ID) {
                newRemoteEvents.push(ev);
              }
              changed = true;
            }
          }
          this.state.activityFeed.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
          this.state.activityFeed = this.state.activityFeed.slice(0, 50);

          if (notifyNewEvents && newRemoteEvents.length > 0) {
            newRemoteEvents.reverse().forEach((ev) => {
              if (ev.type === 'security') {
                if (isKnownAdminDevice || isAdminUnlocked) {
                  triggerSystemAndToastAlert(ev.title, ev.detail, 'danger');
                }
              } else {
                const toastType = ev.type === 'delete' ? 'danger' : ((ev.type === 'fund' || ev.type === 'setup') ? 'success' : 'info');
                triggerSystemAndToastAlert(ev.title, ev.detail, toastType);
              }
            });
          }
        }

        if (changed) {
          this.persist(false);
        }
        return changed;
      },

      initIndexedDBAsync() {
        try {
          if (!('indexedDB' in window)) return;
          let timedOut = false;
          const timer = setTimeout(() => { timedOut = true; }, 400);

          const req = window.indexedDB.open(DB_NAME, DB_VERSION);
          req.onupgradeneeded = (ev) => {
            const database = ev.target.result;
            if (!database.objectStoreNames.contains('budgets')) database.createObjectStore('budgets', { keyPath: 'monthKey' });
            if (!database.objectStoreNames.contains('expenses')) database.createObjectStore('expenses', { keyPath: 'id' });
            if (!database.objectStoreNames.contains('categories')) database.createObjectStore('categories', { keyPath: 'name' });
            if (!database.objectStoreNames.contains('alertsLog')) database.createObjectStore('alertsLog', { keyPath: 'monthKey' });
            if (!database.objectStoreNames.contains('settings')) database.createObjectStore('settings', { keyPath: 'id' });
          };
          req.onsuccess = (ev) => {
            clearTimeout(timer);
            if (timedOut) return;
            this.idb = ev.target.result;
            try {
              const tx = this.idb.transaction(['budgets', 'expenses', 'categories', 'alertsLog', 'settings'], 'readonly');
              const bReq = tx.objectStore('budgets').getAll();
              const eReq = tx.objectStore('expenses').getAll();
              const cReq = tx.objectStore('categories').getAll();
              const aReq = tx.objectStore('alertsLog').getAll();
              const sReq = tx.objectStore('settings').get('app_settings');

              tx.oncomplete = () => {
                let changed = false;
                if (Object.keys(this.state.budgets).length === 0 && bReq.result && bReq.result.length > 0) {
                  bReq.result.forEach((b) => { this.state.budgets[b.monthKey] = b; });
                  changed = true;
                }
                if (this.state.expenses.length === 0 && eReq.result && eReq.result.length > 0) {
                  this.state.expenses = eReq.result;
                  this.nextId = this.state.expenses.reduce((m, i) => Math.max(m, Number(i.id) || 0), 0) + 1;
                  changed = true;
                }
                if (cReq.result && cReq.result.length > 0) {
                  cReq.result.forEach((c) => { this.state.categories[c.name] = c; });
                  allCategories = Object.values(this.state.categories);
                }
                if (aReq.result && aReq.result.length > 0) {
                  aReq.result.forEach((a) => { this.state.alertsLog[a.monthKey] = a; });
                }
                if (sReq.result) {
                  this.state.settings.app_settings = { ...DEFAULT_SETTINGS, ...sReq.result };
                  appSettings = { ...this.state.settings.app_settings };
                  appSettings.roommates = normalizeRoommates(appSettings);
                }
                if (changed) {
                  populateCategoryDropdowns();
                  populateSettingsUI();
                  refreshAllViews(false);
                } else {
                  this.syncToIndexedDB();
                }
              };
            } catch (err) {}
          };
          req.onerror = () => clearTimeout(timer);
        } catch (e) {}
      },

      syncToIndexedDB() {
        if (!this.idb) return;
        try {
          const tx = this.idb.transaction(['budgets', 'expenses', 'categories', 'alertsLog', 'settings'], 'readwrite');
          const bStore = tx.objectStore('budgets');
          const eStore = tx.objectStore('expenses');
          const cStore = tx.objectStore('categories');
          const aStore = tx.objectStore('alertsLog');
          const sStore = tx.objectStore('settings');

          bStore.clear();
          Object.values(this.state.budgets).forEach((b) => bStore.put(b));

          eStore.clear();
          this.state.expenses.forEach((exp) => eStore.put(exp));

          cStore.clear();
          Object.values(this.state.categories).forEach((c) => cStore.put(c));

          aStore.clear();
          Object.values(this.state.alertsLog).forEach((a) => aStore.put(a));

          sStore.put(this.state.settings.app_settings);
        } catch (e) {}
      },

      get(store, key) {
        if (store === 'expenses') return this.state.expenses.find((e) => Number(e.id) === Number(key)) || null;
        return this.state[store][key] || null;
      },

      getAll(store) {
        if (store === 'expenses') return [...this.state.expenses];
        return Object.values(this.state[store]);
      },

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
        this.persist(true);
        return item;
      },

      addExpense(item) {
        const uid = item.uid || `${DEVICE_ID}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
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
        this.logActivity(
          'expense',
          `Bought: ${record.name} (${formatINR(record.amount)})`,
          `${record.quantity} ${record.unit} • ${record.category} • Added by ${buyerName}`,
          record.amount
        );
        this.persist(true);
        return record;
      },

      deleteExpense(id) {
        const target = this.state.expenses.find((e) => Number(e.id) === Number(id));
        if (target) {
          const key = target.uid || `${target.date}_${target.name}_${target.amount}_${target.createdAt || target.id}`;
          if (!this.state.deletedUids.includes(key)) {
            this.state.deletedUids.push(key);
          }
          this.state.expenses = this.state.expenses.filter((e) => Number(e.id) !== Number(id));
          this.logActivity(
            'delete',
            `Deleted: ${target.name} (${formatINR(target.amount)})`,
            `Entry deleted (${target.date}) • ${formatINR(target.amount)} restored to Common Fund`,
            target.amount
          );
          this.persist(true);
        }
      }
    };

    function showToast(title, message, type = 'success') {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const toast = document.createElement('div');
      const colors = {
        success: 'bg-emerald-900 text-white border-emerald-700',
        warning: 'bg-amber-500 text-slate-950 border-amber-600',
        danger: 'bg-red-600 text-white border-red-700',
        info: 'bg-slate-800 text-white border-slate-700'
      };
      toast.className = `pointer-events-auto rounded-2xl p-4 shadow-xl border ${colors[type] || colors.info} transition-all duration-300 flex items-start justify-between gap-3`;
      toast.innerHTML = `
        <div class="min-w-0">
          <p class="font-extrabold text-sm leading-tight">${escapeHTML(title)}</p>
          <p class="text-xs mt-1 opacity-95 leading-snug">${escapeHTML(message)}</p>
        </div>
        <button type="button" class="text-xs font-bold opacity-75 hover:opacity-100 px-1.5 py-0.5 rounded">✕</button>
      `;
      toast.querySelector('button').onclick = () => toast.remove();
      container.appendChild(toast);

      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-8px)';
        setTimeout(() => toast.remove(), 300);
      }, 5500);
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

        const cleanup = (result) => {
          modal.classList.add('hidden');
          if (okBtn) okBtn.textContent = 'Confirm';
          if (cancelBtn) cancelBtn.textContent = 'Cancel';
          resolve(result);
        };

        okBtn.onclick = () => cleanup(true);
        cancelBtn.onclick = () => cleanup(false);
      });
    }

    function generateAppIconPNG(size) {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      const s = size / 120;

      const bgGrad = ctx.createLinearGradient(0, 0, size, size);
      bgGrad.addColorStop(0, '#064e3b');
      bgGrad.addColorStop(1, '#10b981');

      ctx.fillStyle = bgGrad;
      roundRect(ctx, 4 * s, 4 * s, 112 * s, 112 * s, 26 * s);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7 * s;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(24 * s, 56 * s);
      ctx.lineTo(60 * s, 24 * s);
      ctx.lineTo(96 * s, 56 * s);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(34 * s, 52 * s);
      ctx.lineTo(34 * s, 92 * s);
      ctx.quadraticCurveTo(34 * s, 98 * s, 40 * s, 98 * s);
      ctx.lineTo(80 * s, 98 * s);
      ctx.quadraticCurveTo(86 * s, 98 * s, 86 * s, 92 * s);
      ctx.lineTo(86 * s, 52 * s);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#a7f3d0';
      ctx.beginPath();
      ctx.moveTo(44 * s, 74 * s);
      ctx.quadraticCurveTo(44 * s, 62 * s, 56 * s, 60 * s);
      ctx.quadraticCurveTo(56 * s, 71 * s, 44 * s, 74 * s);
      ctx.fill();

      const goldGrad = ctx.createLinearGradient(60 * s, 60 * s, 104 * s, 104 * s);
      goldGrad.addColorStop(0, '#fbbf24');
      goldGrad.addColorStop(1, '#f59e0b');
      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      ctx.arc(82 * s, 82 * s, 22 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.5 * s;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.fillStyle = '#064e3b';
      ctx.font = `bold ${Math.round(25 * s)}px Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('₹', 82 * s, 84 * s);

      return canvas.toDataURL('image/png');
    }

    function roundRect(ctx, x, y, width, height, radius) {
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + width - radius, y);
      ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
      ctx.lineTo(x + width, y + height - radius);
      ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
      ctx.lineTo(x + radius, y + height);
      ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }

    function dataURLToUint8Array(dataURL) {
      const base64 = dataURL.split(',')[1];
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    }

    function setupPWAEnvironment() {
      try {
        generatedIcons.icon192DataUrl = generateAppIconPNG(192);
        generatedIcons.icon512DataUrl = generateAppIconPNG(512);
        generatedIcons.icon192Bytes = dataURLToUint8Array(generatedIcons.icon192DataUrl);
        generatedIcons.icon512Bytes = dataURLToUint8Array(generatedIcons.icon512DataUrl);

        const appleIcon = document.getElementById('apple-touch-icon');
        if (appleIcon && !appleIcon.getAttribute('href')) {
          appleIcon.href = generatedIcons.icon192DataUrl;
        }

        const isHttpOrigin = window.location && (window.location.protocol === 'http:' || window.location.protocol === 'https:');
        if (!isHttpOrigin) return;

        const manifestEl = document.getElementById('pwa-manifest');
        if (manifestEl && !manifestEl.getAttribute('href')) {
          const manifestObj = {
            name: 'Room Expense Tracker',
            short_name: 'RoomTracker',
            description: 'Offline & online shared room expense and budget tracker for roommates.',
            start_url: './',
            scope: './',
            display: 'standalone',
            orientation: 'portrait-primary',
            background_color: '#f0fdf4',
            theme_color: '#064e3b',
            icons: [
              { src: generatedIcons.icon192DataUrl, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
              { src: generatedIcons.icon512DataUrl, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
            ]
          };
          const manifestBlob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' });
          manifestEl.setAttribute('href', URL.createObjectURL(manifestBlob));
        }
      } catch (e) {}
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      try {
        e.preventDefault();
        deferredInstallPrompt = e;
        const installBtn = document.getElementById('install-pwa-btn');
        if (installBtn) {
          installBtn.classList.remove('hidden');
          installBtn.classList.add('inline-flex');
        }
      } catch (err) {}
    });

    // =========================================================================
    // COMMON ZONE REAL-TIME SYNC ENGINE (OFFLINE QUEUE + ONLINE AUTO-SYNC)
    // =========================================================================
    const CommonZoneSync = {
      pollTimer: null,
      eventSource: null,
      lastPushedHash: '',

      getTopicUrl(roomCode, suffix = '') {
        const clean = String(roomCode || 'ROOM-COMMON-101').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        return `https://ntfy.sh/room_tracker_sync_v2_${clean}${suffix}`;
      },

      async checkRoomCodeInUse(targetRoomCode) {
        if (!navigator.onLine) return false;
        try {
          const url = this.getTopicUrl(targetRoomCode, '/json?poll=1&since=all');
          const res = await fetch(url, { method: 'GET', cache: 'no-store' });
          if (!res.ok) return false;
          const text = await res.text();
          if (!text || !text.trim()) return false;
          const lines = text.trim().split('\n');
          for (const line of lines) {
            if (!line) continue;
            try {
              const msg = JSON.parse(line);
              if (msg && msg.message) {
                const payload = JSON.parse(msg.message);
                if (payload && payload.kind === 'ROOM_SYNC_SNAPSHOT' && payload.roomCode === targetRoomCode) {
                  return true;
                }
              }
            } catch (err) {}
          }
        } catch (e) {}
        return false;
      },

      updateBadge(statusText, isOnline = true) {
        const dot = document.getElementById('offline-indicator');
        const text = document.getElementById('connection-status-text');
        const badge = document.getElementById('sync-status-badge');
        if (dot) dot.className = isOnline ? 'inline-block w-2 h-2 rounded-full bg-emerald-400' : 'inline-block w-2 h-2 rounded-full bg-amber-400';
        if (text) text.textContent = statusText;
        if (badge) {
          badge.textContent = statusText;
          badge.className = isOnline
            ? 'text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl self-start'
            : 'text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1.5 rounded-xl self-start';
        }
      },

      buildSyncSnapshot() {
        const roommates = getActiveRoommates();
        return {
          kind: 'ROOM_SYNC_SNAPSHOT',
          roomCode: appSettings.roomCode,
          senderDevice: DEVICE_ID,
          updatedAt: Date.now(),
          adminSecurity: {
            adminPin: appSettings.adminPin,
            pinUpdatedAt: appSettings.pinUpdatedAt || 0
          },
          roomSetup: {
            roommates,
            roommate1Name: roommates[0] || 'Roommate 1',
            roommate2Name: roommates[1] || 'Roommate 2',
            carryOverEnabled: Boolean(appSettings.carryOverEnabled),
            threshold1: appSettings.threshold1,
            threshold2: appSettings.threshold2,
            threshold3: appSettings.threshold3,
            roomSetupUpdatedAt: appSettings.roomSetupUpdatedAt || 0
          },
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
        const lines = rawText.trim().split('\n');
        for (const line of lines) {
          if (!line) continue;
          try {
            const msg = JSON.parse(line);
            if (msg && msg.message) {
              const payload = JSON.parse(msg.message);
              if (payload && payload.kind === 'ROOM_SYNC_SNAPSHOT' && payload.roomCode === appSettings.roomCode) {
                if (StorageEngine.mergeRemoteState(payload, notifyNewEvents)) {
                  anyChanged = true;
                }
              }
            }
          } catch (e) {}
        }
        return anyChanged;
      },

      async pullState(notifyNewEvents = true, showManualToast = false) {
        if (!navigator.onLine) {
          this.updateBadge('Offline Mode (Auto-Sync Ready)', false);
          return;
        }
        try {
          if (StorageEngine.hasPendingOfflineChanges) {
            await this.pushState(true);
          }
          const url = this.getTopicUrl(appSettings.roomCode, '/json?poll=1&since=24h');
          const res = await fetch(url, { method: 'GET', cache: 'no-store' });
          if (!res.ok) return;
          const text = await res.text();
          const changed = this.processNtfyLines(text, notifyNewEvents);
          this.updateBadge(`Live Room: ${appSettings.roomCode}`, true);
          if (changed) {
            populateCategoryDropdowns();
            populateSettingsUI();
            refreshAllViews(true);
            if (showManualToast) showToast('Synced', 'Room data updated from Common Zone.', 'success');
          } else if (showManualToast) {
            showToast('Up to Date', `Connected to ${appSettings.roomCode}.`, 'info');
          }
        } catch (e) {
          this.updateBadge('Offline Vault (Auto-Retry)', false);
        }
      },

      async pushState(forcePush = false) {
        if (!navigator.onLine) {
          StorageEngine.setPendingFlag(true);
          this.updateBadge('Offline Saved (Will Auto-Sync)', false);
          return;
        }
        try {
          const snapshot = this.buildSyncSnapshot();
          const signature = JSON.stringify({
            b: snapshot.budgets,
            e: snapshot.expenses,
            d: snapshot.deletedUids,
            m: snapshot.memberProfiles,
            r: snapshot.roomSetup,
            a: snapshot.activityFeed[0]?.eventId || '',
            p: snapshot.adminSecurity.pinUpdatedAt
          });
          if (!forcePush && !StorageEngine.hasPendingOfflineChanges && signature === this.lastPushedHash) return;

          const url = this.getTopicUrl(appSettings.roomCode);
          const res = await fetch(url, {
            method: 'POST',
            body: JSON.stringify(snapshot)
          });
          if (res.ok) {
            this.lastPushedHash = signature;
            StorageEngine.setPendingFlag(false);
            this.updateBadge(`Live Room: ${appSettings.roomCode}`, true);
          }
        } catch (e) {
          StorageEngine.setPendingFlag(true);
          this.updateBadge('Offline Saved (Will Auto-Sync)', false);
        }
      },

      connectRealtimeStream() {
        if (this.eventSource) {
          try { this.eventSource.close(); } catch (e) {}
          this.eventSource = null;
        }
        if (!navigator.onLine || !('EventSource' in window)) return;
        try {
          const sseUrl = this.getTopicUrl(appSettings.roomCode, '/sse?since=10m');
          this.eventSource = new EventSource(sseUrl);
          this.eventSource.onmessage = (event) => {
            if (!event || !event.data) return;
            const changed = this.processNtfyLines(event.data, true);
            this.updateBadge(`Live Room: ${appSettings.roomCode}`, true);
            if (changed) {
              populateCategoryDropdowns();
              populateSettingsUI();
              refreshAllViews(true);
            }
          };
          this.eventSource.onerror = () => {};
        } catch (e) {}
      },

      start() {
        if (this.pollTimer) clearInterval(this.pollTimer);
        if (StorageEngine.hasPendingOfflineChanges && navigator.onLine) {
          this.pushState(true);
        }
        this.pullState(false, false);
        this.connectRealtimeStream();
        this.pollTimer = setInterval(() => {
          this.pullState(true, false);
        }, 3500);
      }
    };

    if (BROADCAST_CHANNEL) {
      BROADCAST_CHANNEL.onmessage = (ev) => {
        if (ev.data && ev.data.kind === 'ROOM_EVENT' && ev.data.roomCode === appSettings.roomCode) {
          const changed = StorageEngine.mergeRemoteState(ev.data.state, true);
          if (changed) {
            populateCategoryDropdowns();
            populateSettingsUI();
            refreshAllViews(true);
          }
        }
      };
    }

    window.addEventListener('storage', (ev) => {
      if (ev.key === LS_STORAGE_KEY && ev.newValue) {
        try {
          const remoteParsed = JSON.parse(ev.newValue);
          if (StorageEngine.mergeRemoteState(remoteParsed, true)) {
            populateCategoryDropdowns();
            populateSettingsUI();
            refreshAllViews(true);
          }
        } catch (e) {}
      }
    });

    function updateOnlineStatus() {
      if (navigator.onLine) {
        CommonZoneSync.pushState(true);
        CommonZoneSync.pullState(true, false);
        CommonZoneSync.connectRealtimeStream();
      } else {
        CommonZoneSync.updateBadge('Offline Mode (Local Vault)', false);
      }
    }
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        CommonZoneSync.pushState(false);
        CommonZoneSync.pullState(true, false);
      }
    });

    function getBudgetContributionsMap(budget, roommates) {
      const map = {};
      if (budget && budget.contributions && typeof budget.contributions === 'object') {
        roommates.forEach((name, idx) => {
          if (budget.contributions[name] !== undefined) {
            map[name] = Number(budget.contributions[name]) || 0;
          } else if (idx === 0 && budget.r1Contribution !== undefined) {
            map[name] = Number(budget.r1Contribution) || 0;
          } else if (idx === 1 && budget.r2Contribution !== undefined) {
            map[name] = Number(budget.r2Contribution) || 0;
          } else {
            map[name] = 0;
          }
        });
      } else {
        roommates.forEach((name, idx) => {
          if (budget && idx === 0) map[name] = Number(budget.r1Contribution) || 0;
          else if (budget && idx === 1) map[name] = Number(budget.r2Contribution) || 0;
          else map[name] = 0;
        });
      }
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
          const prevSpent = StorageEngine.getAll('expenses')
            .filter((e) => e.monthKey === prevKey)
            .reduce((sum, e) => sum + Number(e.amount), 0);
          const prevRemaining = Number(prevBudget.totalFund) - prevSpent;
          if (prevRemaining > 0) carryoverAmount = prevRemaining;
        }
      }

      const contributions = getBudgetContributionsMap(budget, roommates);

      if (!budget) {
        return {
          monthKey,
          contributions,
          r1Contribution: 0,
          r2Contribution: 0,
          baseFund: 0,
          carryoverAmount,
          totalFund: carryoverAmount,
          spendingLimit: carryoverAmount,
          exists: false
        };
      }

      const baseFund = Number(budget.totalFund) || 0;
      return {
        ...budget,
        contributions,
        baseFund,
        carryoverAmount,
        totalFund: baseFund + carryoverAmount,
        spendingLimit: (Number(budget.spendingLimit) || 0) + carryoverAmount,
        exists: true
      };
    }

    function evaluateBudgetThresholds(monthKey, notifyUser = false) {
      const budget = getMonthBudgetWithCarryover(monthKey);
      const monthExpenses = StorageEngine.getAll('expenses').filter((e) => e.monthKey === monthKey);
      const totalSpent = monthExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
      const limit = Number(budget.spendingLimit) || 0;

      const banner = document.getElementById('dashboard-alert-banner');
      const alertIcon = document.getElementById('dashboard-alert-icon');
      const alertTitle = document.getElementById('dashboard-alert-title');
      const alertDesc = document.getElementById('dashboard-alert-desc');

      if (!banner) return;
      if (limit <= 0) {
        banner.classList.add('hidden');
        return;
      }

      const pct = (totalSpent / limit) * 100;
      const t1 = Number(appSettings.threshold1) || 70;
      const t2 = Number(appSettings.threshold2) || 90;
      const t3 = Number(appSettings.threshold3) || 100;

      let log = StorageEngine.get('alertsLog', monthKey) || {
        monthKey,
        triggeredT1: false,
        triggeredT2: false,
        triggeredT3: false,
        lastOverAmount: 0
      };

      if (pct < t1) log.triggeredT1 = false;
      if (pct < t2) log.triggeredT2 = false;
      if (pct < t3) log.triggeredT3 = false;
      if (totalSpent <= limit) log.lastOverAmount = 0;

      let activeAlert = null;

      if (totalSpent > limit) {
        const extra = totalSpent - limit;
        activeAlert = {
          title: `Overspending Alert! Exceeded by ${formatINR(extra)}`,
          desc: `Total spending (${formatINR(totalSpent)}) has exceeded your ${formatMonthLabel(monthKey)} limit of ${formatINR(limit)} (${pct.toFixed(1)}%).`,
          bannerClass: 'bg-red-50 border-red-300 text-red-950',
          iconClass: 'bg-red-600 text-white'
        };
        if (notifyUser && extra > log.lastOverAmount) {
          triggerSystemAndToastAlert(activeAlert.title, activeAlert.desc, 'danger');
          log.lastOverAmount = extra;
          log.triggeredT3 = true;
          log.triggeredT2 = true;
          log.triggeredT1 = true;
        }
      } else if (pct >= t3) {
        activeAlert = {
          title: `Budget Limit Reached (${pct.toFixed(0)}%)`,
          desc: `You have used ${formatINR(totalSpent)} of your ${formatINR(limit)} monthly spending limit.`,
          bannerClass: 'bg-red-50 border-red-200 text-red-900',
          iconClass: 'bg-red-500 text-white'
        };
        if (notifyUser && !log.triggeredT3) {
          triggerSystemAndToastAlert(activeAlert.title, activeAlert.desc, 'danger');
          log.triggeredT3 = true;
          log.triggeredT2 = true;
          log.triggeredT1 = true;
        }
      } else if (pct >= t2) {
        activeAlert = {
          title: `High Spending Warning (${pct.toFixed(0)}% Used)`,
          desc: `You have crossed the ${t2}% threshold (${formatINR(totalSpent)} spent out of ${formatINR(limit)}). Only ${formatINR(limit - totalSpent)} left.`,
          bannerClass: 'bg-orange-50 border-orange-200 text-orange-950',
          iconClass: 'bg-orange-500 text-white'
        };
        if (notifyUser && !log.triggeredT2) {
          triggerSystemAndToastAlert(activeAlert.title, activeAlert.desc, 'warning');
          log.triggeredT2 = true;
          log.triggeredT1 = true;
        }
      } else if (pct >= t1) {
        activeAlert = {
          title: `Budget Warning (${pct.toFixed(0)}% Used)`,
          desc: `You have reached ${t1}% of your monthly limit (${formatINR(totalSpent)} of ${formatINR(limit)}).`,
          bannerClass: 'bg-amber-50 border-amber-200 text-amber-950',
          iconClass: 'bg-amber-500 text-white'
        };
        if (notifyUser && !log.triggeredT1) {
          triggerSystemAndToastAlert(activeAlert.title, activeAlert.desc, 'warning');
          log.triggeredT1 = true;
        }
      }

      StorageEngine.put('alertsLog', log);

      if (activeAlert) {
        banner.className = `rounded-2xl p-4 border shadow-sm flex items-start gap-3 ${activeAlert.bannerClass}`;
        alertIcon.className = `p-2 rounded-xl flex-shrink-0 mt-0.5 ${activeAlert.iconClass}`;
        alertIcon.innerHTML = `<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.4" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>`;
        alertTitle.textContent = activeAlert.title;
        alertDesc.textContent = activeAlert.desc;
        banner.classList.remove('hidden');
      } else {
        banner.classList.add('hidden');
      }
    }

    function triggerSystemAndToastAlert(title, message, type) {
      showToast(title, message, type);
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(`Room Expense Tracker: ${title}`, {
            body: message,
            icon: generatedIcons.icon192DataUrl
          });
        }
      } catch (e) {}
    }

    function switchTab(tabId) {
      const targetPanel = document.getElementById(`tab-${tabId}`);
      if (!targetPanel) return;

      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === `tab-${tabId}`);
      });

      document.querySelectorAll('.nav-btn-desktop').forEach((btn) => {
        const active = btn.dataset.tab === tabId;
        btn.className = active
          ? 'nav-btn-desktop px-3 py-2 rounded-lg text-sm font-medium transition bg-emerald-600 text-white shadow-sm'
          : 'nav-btn-desktop px-3 py-2 rounded-lg text-sm font-medium text-emerald-100 hover:bg-emerald-800/80 transition';
      });

      document.querySelectorAll('.nav-btn-mobile').forEach((btn) => {
        const active = btn.dataset.tab === tabId;
        if (btn.dataset.tab === 'add-expense') return;
        btn.className = active
          ? 'nav-btn-mobile flex flex-col items-center justify-center gap-1 text-emerald-800 font-bold'
          : 'nav-btn-mobile flex flex-col items-center justify-center gap-1 text-slate-400 font-medium';
      });

      applyAdminPermissionsUI();

      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e) {
        window.scrollTo(0, 0);
      }

      if (tabId === 'history') renderMonthlyComparisonChart();
      if (tabId === 'dashboard') refreshDashboard();
      if (tabId === 'monthly-fund') refreshMonthlyFundView();
      if (tabId === 'profile') refreshProfileView();
      if (tabId === 'settings') populateSettingsUI();
    }

    document.addEventListener('click', async (e) => {
      const tabTrigger = e.target.closest('[data-tab]');
      if (tabTrigger) {
        e.preventDefault();
        switchTab(tabTrigger.getAttribute('data-tab'));
        return;
      }

      const actionTrigger = e.target.closest('[data-action]');
      if (actionTrigger) {
        const action = actionTrigger.getAttribute('data-action');
        if (action === 'export-zip') {
          downloadStandalonePWAZip();
        } else if (action === 'sync-now') {
          await CommonZoneSync.pushState(true);
          await CommonZoneSync.pullState(true, true);
        } else if (action === 'unlock-admin') {
          requestAdminUnlock();
        } else if (action === 'lock-admin') {
          lockAdminMode();
        } else if (action === 'edit-expense') {
          const expId = actionTrigger.getAttribute('data-id');
          requestAdminUnlock(() => openEditExpenseModal(expId));
        } else if (action === 'delete-expense') {
          const expId = actionTrigger.getAttribute('data-id');
          requestAdminUnlock(() => deleteExpenseEntry(expId));
        } else if (action === 'remove-roommate') {
          const idx = Number(actionTrigger.getAttribute('data-index'));
          requestAdminUnlock(() => removeRoommateByIndex(idx));
        }
      }
    });

    function populateCategoryDropdowns() {
      const addSelect = document.getElementById('exp-category');
      const editSelect = document.getElementById('edit-exp-category');
      const filterSelect = document.getElementById('filter-category');
      if (!addSelect || !editSelect || !filterSelect) return;

      const optionsHTML = allCategories
        .map((c) => `<option value="${escapeHTML(c.name)}">${c.icon || '📦'} ${escapeHTML(c.name)}</option>`)
        .join('');

      addSelect.innerHTML = optionsHTML;
      editSelect.innerHTML = optionsHTML;
      filterSelect.innerHTML = `<option value="all">All Categories</option>` + optionsHTML;
    }

    function getCategoryMeta(catName) {
      return allCategories.find((c) => c.name === catName) || { name: catName, color: '#059669', icon: '📦' };
    }

    function refreshAllViews(notifyAlerts = false) {
      applyAdminPermissionsUI();
      renderNepaliGreeting(false);
      evaluateBudgetThresholds(currentMonthKey, notifyAlerts);
      refreshDashboard();
      refreshMonthlyFundView();
      refreshHistoryView();
      refreshProfileView();
    }

    // =========================================================================
    // PROFILE SECTION: USER DETAILS + PERSONAL SPENDING & PRODUCTS BOUGHT
    // =========================================================================
    function refreshProfileView() {
      const nameEl = document.getElementById('profile-display-name');
      const emailEl = document.getElementById('profile-display-email');
      const phoneEl = document.getElementById('profile-display-phone');
      const avatarEl = document.getElementById('profile-avatar-initial');

      const uName = (userProfile && userProfile.name) || 'Room User';
      const uEmail = (userProfile && userProfile.email) || 'Not set';
      const uPhone = (userProfile && userProfile.phone) || 'Not set';

      if (nameEl) nameEl.textContent = uName;
      if (emailEl) emailEl.textContent = `✉️ ${uEmail}`;
      if (phoneEl) phoneEl.textContent = `📞 ${uPhone}`;
      if (avatarEl) avatarEl.textContent = (uName[0] || 'U').toUpperCase();

      const allExp = StorageEngine.getAll('expenses');
      const myAllExpenses = allExp.filter((e) => {
        if (e.createdByDevice && e.createdByDevice === DEVICE_ID) return true;
        if (userProfile && userProfile.email && e.createdByEmail && e.createdByEmail.toLowerCase() === userProfile.email.toLowerCase()) return true;
        if (e.uid && String(e.uid).startsWith(DEVICE_ID + '_')) return true;
        return false;
      });

      const myMonthExpenses = myAllExpenses.filter((e) => e.monthKey === currentMonthKey);
      const myMonthTotal = myMonthExpenses.reduce((s, e) => s + Number(e.amount), 0);
      const myAllTotal = myAllExpenses.reduce((s, e) => s + Number(e.amount), 0);

      const mSpentEl = document.getElementById('profile-month-spent');
      const mCountEl = document.getElementById('profile-month-count');
      const aSpentEl = document.getElementById('profile-alltime-spent');
      const aCountEl = document.getElementById('profile-alltime-count');
      const topCatEl = document.getElementById('profile-top-category');

      if (mSpentEl) mSpentEl.textContent = formatINR(myMonthTotal);
      if (mCountEl) mCountEl.textContent = `${myMonthExpenses.length} product${myMonthExpenses.length === 1 ? '' : 's'} bought in ${formatShortMonth(currentMonthKey)}`;
      if (aSpentEl) aSpentEl.textContent = formatINR(myAllTotal);
      if (aCountEl) aCountEl.textContent = `${myAllExpenses.length} total product${myAllExpenses.length === 1 ? '' : 's'}`;

      if (topCatEl) {
        if (myAllExpenses.length === 0) {
          topCatEl.textContent = '—';
        } else {
          const catSums = {};
          myAllExpenses.forEach((e) => {
            catSums[e.category] = (catSums[e.category] || 0) + Number(e.amount);
          });
          const top = Object.entries(catSums).sort((a, b) => b[1] - a[1])[0];
          topCatEl.textContent = top ? `${top[0]} (${formatINR(top[1])})` : '—';
        }
      }

      const scope = document.getElementById('profile-scope-filter')?.value || 'selected';
      const displayedList = (scope === 'selected' ? myMonthExpenses : myAllExpenses)
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

      const listContainer = document.getElementById('profile-personal-expenses-list');
      if (!listContainer) return;

      if (displayedList.length === 0) {
        listContainer.innerHTML = `
          <div class="text-center py-8 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200">
            <p class="text-sm font-bold text-slate-600">No personal purchases recorded in this period</p>
            <p class="text-xs text-slate-400 mt-1">When you add an expense offline or online, it will appear here under your profile.</p>
          </div>`;
      } else {
        listContainer.innerHTML = displayedList.map((exp) => {
          const meta = getCategoryMeta(exp.category);
          return `
            <div class="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50/40 border border-emerald-100">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-xl flex items-center justify-center text-base flex-shrink-0" style="background-color: ${meta.color}18">
                  ${meta.icon}
                </div>
                <div class="min-w-0">
                  <p class="text-sm font-bold text-slate-900 truncate">${escapeHTML(exp.name)}</p>
                  <p class="text-[11px] text-slate-500 truncate">
                    ${exp.quantity} ${escapeHTML(exp.unit)} • ${escapeHTML(exp.category)} • <strong>${exp.date}</strong>
                  </p>
                </div>
              </div>
              <span class="text-sm sm:text-base font-extrabold text-emerald-800 flex-shrink-0">${formatINR(exp.amount)}</span>
            </div>
          `;
        }).join('');
      }
    }

    function refreshDashboard() {
      const budget = getMonthBudgetWithCarryover(currentMonthKey);
      const roommates = getActiveRoommates();
      const allExp = StorageEngine.getAll('expenses');
      const monthExpenses = allExp
        .filter((e) => e.monthKey === currentMonthKey)
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

      const totalSpent = monthExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
      const collected = Number(budget.totalFund) || 0;
      const limit = Number(budget.spendingLimit) || 0;
      const remaining = collected - totalSpent;

      document.getElementById('dash-month-title').textContent = formatMonthLabel(currentMonthKey);
      document.getElementById('dash-roommates-subtitle').textContent =
        `${formatRoommatesHeaderText(roommates)} • Shared Common Fund`;

      document.getElementById('dash-collected').textContent = formatINR(collected);
      const contribSplitStr = roommates
        .map((rName) => `${rName}: ${formatINR(budget.contributions[rName] || 0)}`)
        .join(' • ');
      document.getElementById('dash-contrib-split').textContent = contribSplitStr || 'Common Pool';

      document.getElementById('dash-budget-limit').textContent = formatINR(limit);
      document.getElementById('dash-carryover-note').textContent =
        budget.carryoverAmount > 0 ? `Includes +${formatINR(budget.carryoverAmount)} carryover` : 'Target monthly spending cap';

      document.getElementById('dash-spent').textContent = formatINR(totalSpent);
      document.getElementById('dash-expense-count').textContent = `${monthExpenses.length} purchase${monthExpenses.length === 1 ? '' : 's'} recorded`;

      const remEl = document.getElementById('dash-remaining');
      remEl.textContent = remaining < 0 ? `-${formatINR(Math.abs(remaining))}` : formatINR(remaining);
      remEl.className = remaining < 0
        ? 'text-xl sm:text-2xl font-extrabold text-red-600 mt-2'
        : 'text-xl sm:text-2xl font-extrabold text-emerald-700 mt-2';
      document.getElementById('dash-remaining-status').textContent =
        remaining < 0 ? 'Fund deficit (overspent)' : 'Available in common fund';

      const pct = limit > 0 ? (totalSpent / limit) * 100 : 0;
      const clampedWidth = Math.min(100, Math.max(0, pct));
      const progressBar = document.getElementById('dash-progress-bar');
      progressBar.style.width = `${clampedWidth}%`;

      if (pct >= (appSettings.threshold3 || 100)) {
        progressBar.className = 'progress-fill h-full rounded-full bg-red-400';
      } else if (pct >= (appSettings.threshold2 || 90)) {
        progressBar.className = 'progress-fill h-full rounded-full bg-orange-400';
      } else if (pct >= (appSettings.threshold1 || 70)) {
        progressBar.className = 'progress-fill h-full rounded-full bg-amber-300';
      } else {
        progressBar.className = 'progress-fill h-full rounded-full bg-emerald-300';
      }

      document.getElementById('dash-usage-pct').textContent = `${pct.toFixed(1)}%`;
      document.getElementById('dash-threshold-markers').textContent =
        `Alerts at: ${appSettings.threshold1}% • ${appSettings.threshold2}% • ${appSettings.threshold3}%`;
      document.getElementById('dash-limit-label').textContent = `Limit: ${formatINR(limit)}`;

      const todayStr = getTodayDateStr();
      const todaySpend = allExp
        .filter((e) => e.date === todayStr)
        .reduce((sum, e) => sum + Number(e.amount), 0);

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
      const sevenDaysStr = sevenDaysAgo.toISOString().slice(0, 10);
      const weeklySpend = allExp
        .filter((e) => e.date >= sevenDaysStr && e.date <= todayStr)
        .reduce((sum, e) => sum + Number(e.amount), 0);

      const [yr, mo] = currentMonthKey.split('-').map(Number);
      const now = new Date();
      const daysElapsed = (now.getFullYear() === yr && now.getMonth() + 1 === mo)
        ? Math.max(1, now.getDate())
        : new Date(yr, mo, 0).getDate();
      const avgDaily = totalSpent / daysElapsed;

      document.getElementById('stat-daily-spend').textContent = formatINR(todaySpend);
      document.getElementById('stat-weekly-spend').textContent = formatINR(weeklySpend);
      document.getElementById('stat-avg-daily').textContent = formatINR(avgDaily);

      const roomPill = document.getElementById('dash-room-code-pill');
      if (roomPill) roomPill.textContent = `Room: ${appSettings.roomCode}`;

      const feedEl = document.getElementById('live-activity-feed');
      if (feedEl) {
        const feed = (StorageEngine.state.activityFeed || []).filter((ev) => {
          if (ev.type === 'security' && !isKnownAdminDevice && !isAdminUnlocked) return false;
          return true;
        });

        if (feed.length === 0) {
          feedEl.innerHTML = `<p class="text-xs text-slate-400 py-3 text-center">No recent room updates yet. Add funds, edit settings, or record a purchase to notify all room users!</p>`;
        } else {
          feedEl.innerHTML = feed.slice(0, 14).map((ev) => {
            const isFund = ev.type === 'fund' || ev.type === 'setup';
            const isDelete = ev.type === 'delete';
            const isSec = ev.type === 'security';
            const badgeBg = (isDelete || isSec) ? 'bg-red-100 text-red-800' : (isFund ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900');
            const rowBg = (isDelete || isSec) ? 'bg-red-50/70 border-red-200' : 'bg-slate-50 border-slate-100';
            const icon = isSec ? '🚨' : (isDelete ? '🗑️' : (ev.type === 'setup' ? '⚙️' : (isFund ? '💰' : '🛒')));
            const timeStr = new Date(ev.timestamp || Date.now()).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
            return `
              <div class="flex items-center justify-between gap-2.5 p-2.5 rounded-xl ${rowBg} border">
                <div class="flex items-center gap-2.5 min-w-0">
                  <span class="w-7 h-7 rounded-lg ${badgeBg} flex items-center justify-center text-xs flex-shrink-0">${icon}</span>
                  <div class="min-w-0">
                    <p class="text-xs font-bold ${(isDelete || isSec) ? 'text-red-900' : 'text-slate-900'} truncate">${escapeHTML(ev.title)}</p>
                    <p class="text-[11px] text-slate-500 truncate">${escapeHTML(ev.detail)}</p>
                  </div>
                </div>
                <span class="text-[10px] font-semibold text-slate-400 flex-shrink-0">${timeStr}</span>
              </div>
            `;
          }).join('');
        }
      }

      renderCategoryBreakdown(monthExpenses, totalSpent);

      const recentContainer = document.getElementById('dash-recent-list');
      if (monthExpenses.length === 0) {
        recentContainer.innerHTML = `
          <div class="text-center py-8 px-4 rounded-xl bg-slate-50 border border-dashed border-slate-200">
            <p class="text-sm font-semibold text-slate-600">No expenses recorded yet</p>
            <p class="text-xs text-slate-400 mt-1">Tap "+ Add Expense" to log your first grocery or utility bill.</p>
          </div>`;
      } else {
        recentContainer.innerHTML = monthExpenses.slice(0, 5).map((exp) => {
          const meta = getCategoryMeta(exp.category);
          return `
            <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50/80 hover:bg-emerald-50/50 border border-slate-100 transition">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-xl flex items-center justify-center text-base flex-shrink-0" style="background-color: ${meta.color}18">
                  ${meta.icon}
                </div>
                <div class="min-w-0">
                  <p class="text-sm font-bold text-slate-900 truncate">${escapeHTML(exp.name)}</p>
                  <p class="text-[11px] text-slate-500 truncate">${exp.quantity} ${escapeHTML(exp.unit)} • ${escapeHTML(exp.category)} • ${exp.date}</p>
                </div>
              </div>
              <span class="text-sm font-extrabold text-slate-900 flex-shrink-0">${formatINR(exp.amount)}</span>
            </div>
          `;
        }).join('');
      }
    }

    function renderCategoryBreakdown(monthExpenses, totalSpent) {
      const grouped = {};
      for (const exp of monthExpenses) {
        grouped[exp.category] = (grouped[exp.category] || 0) + Number(exp.amount);
      }

      const sortedEntries = Object.entries(grouped).sort((a, b) => b[1] - a[1]);
      document.getElementById('dash-cat-total-badge').textContent = `${sortedEntries.length} Categor${sortedEntries.length === 1 ? 'y' : 'ies'}`;
      document.getElementById('donut-center-total').textContent = formatINR(totalSpent);

      const listEl = document.getElementById('category-breakdown-list');
      if (sortedEntries.length === 0) {
        listEl.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">Add expenses to view category distribution.</p>`;
      } else {
        listEl.innerHTML = sortedEntries.map(([catName, amt]) => {
          const meta = getCategoryMeta(catName);
          const pct = totalSpent > 0 ? ((amt / totalSpent) * 100).toFixed(1) : 0;
          return `
            <div class="space-y-1">
              <div class="flex items-center justify-between text-xs">
                <span class="font-semibold text-slate-700 truncate flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full inline-block flex-shrink-0" style="background-color: ${meta.color}"></span>
                  <span>${escapeHTML(catName)}</span>
                </span>
                <span class="font-bold text-slate-900 flex-shrink-0 ml-2">${formatINR(amt)} <span class="text-slate-400 font-normal">(${pct}%)</span></span>
              </div>
              <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full rounded-full" style="width: ${pct}%; background-color: ${meta.color}"></div>
              </div>
            </div>
          `;
        }).join('');
      }

      const canvas = document.getElementById('category-donut-canvas');
      if (!canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const size = 176;
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const radius = 66;
      const lineWidth = 22;

      if (sortedEntries.length === 0 || totalSpent <= 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = lineWidth;
        ctx.stroke();
        return;
      }

      let startAngle = -Math.PI / 2;
      for (const [catName, amt] of sortedEntries) {
        const sliceAngle = (amt / totalSpent) * Math.PI * 2;
        const meta = getCategoryMeta(catName);
        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
        startAngle += sliceAngle;
      }
    }

    function openEditExpenseModal(id) {
      if (!isAdminUnlocked) {
        requestAdminUnlock(() => openEditExpenseModal(id));
        return;
      }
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
      if (!isAdminUnlocked) {
        requestAdminUnlock(() => deleteExpenseEntry(id));
        return;
      }
      const exp = StorageEngine.get('expenses', Number(id));
      if (!exp) return;

      const confirmed = await showConfirmDialog(
        'Delete Expense?',
        `Are you sure you want to delete "${exp.name}" (${formatINR(exp.amount)})? All room users will be notified of this deletion.`
      );
      if (!confirmed) return;

      StorageEngine.deleteExpense(Number(id));
      triggerSystemAndToastAlert(
        `Deleted: ${exp.name} (${formatINR(exp.amount)})`,
        `Removed from ${exp.date} • All room users notified.`,
        'danger'
      );
      refreshAllViews(false);
    }

    function refreshMonthlyFundView() {
      document.getElementById('fund-month-badge').textContent = formatMonthLabel(currentMonthKey);
      const roommates = getActiveRoommates();
      const budget = getMonthBudgetWithCarryover(currentMonthKey);

      const gridEl = document.getElementById('roommate-contributions-grid');
      if (gridEl) {
        gridEl.innerHTML = roommates.map((rName, idx) => {
          const val = budget.exists ? (budget.contributions[rName] ?? '') : '';
          return `
            <div>
              <label for="fund-rm-${idx}" class="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">${escapeHTML(rName)} Contribution (₹)</label>
              <input type="number" id="fund-rm-${idx}" data-roommate-name="${escapeHTML(rName)}" min="0" step="1" placeholder="1500" inputmode="decimal"
                value="${val}" ${isAdminUnlocked ? '' : 'disabled'}
                class="admin-editable-input roommate-contrib-input w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none text-base font-bold transition disabled:bg-slate-50 disabled:text-slate-600" />
            </div>
          `;
        }).join('');
      }

      document.getElementById('fund-total-collected').value = budget.exists ? budget.baseFund : '';
      document.getElementById('fund-spending-limit').value = budget.exists ? (Number(budget.spendingLimit) - budget.carryoverAmount) : '';

      const carryBanner = document.getElementById('carryover-banner');
      if (budget.carryoverAmount > 0) {
        carryBanner.classList.remove('hidden');
        document.getElementById('carryover-amount-display').textContent = `+${formatINR(budget.carryoverAmount)}`;
      } else {
        carryBanner.classList.add('hidden');
      }

      const allBudgets = StorageEngine.getAll('budgets').sort((a, b) => b.monthKey.localeCompare(a.monthKey));
      const allExp = StorageEngine.getAll('expenses');
      const listEl = document.getElementById('all-budgets-list');

      if (allBudgets.length === 0) {
        listEl.innerHTML = `<p class="text-xs text-slate-400 py-4 text-center">No monthly budgets configured yet.</p>`;
      } else {
        listEl.innerHTML = allBudgets.map((b) => {
          const spent = allExp.filter((e) => e.monthKey === b.monthKey).reduce((s, e) => s + Number(e.amount), 0);
          const contribMap = getBudgetContributionsMap(b, roommates);
          const splitText = Object.entries(contribMap)
            .map(([n, amt]) => `${escapeHTML(n)}: ${formatINR(amt)}`)
            .join(' + ');
          return `
            <div class="py-3 flex items-center justify-between gap-3">
              <div>
                <p class="font-bold text-slate-900">${formatMonthLabel(b.monthKey)}</p>
                <p class="text-xs text-slate-500">${splitText}</p>
              </div>
              <div class="text-right">
                <p class="font-extrabold text-emerald-700">Fund: ${formatINR(b.totalFund)}</p>
                <p class="text-xs text-slate-500">Spent: ${formatINR(spent)} / Limit: ${formatINR(b.spendingLimit)}</p>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    function refreshHistoryView() {
      const scope = document.getElementById('filter-month-scope').value;
      const exactDate = document.getElementById('filter-exact-date').value;
      const catFilter = document.getElementById('filter-category').value;
      const searchQ = document.getElementById('filter-search').value.trim().toLowerCase();

      const allExp = StorageEngine.getAll('expenses');
      const filtered = allExp
        .filter((e) => {
          if (scope === 'selected' && e.monthKey !== currentMonthKey) return false;
          if (exactDate && e.date !== exactDate) return false;
          if (catFilter !== 'all' && e.category !== catFilter) return false;
          if (searchQ && !e.name.toLowerCase().includes(searchQ) && !(e.description || '').toLowerCase().includes(searchQ)) return false;
          return true;
        })
        .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

      const totalFiltered = filtered.reduce((sum, e) => sum + Number(e.amount), 0);
      document.getElementById('history-filtered-count').textContent = `${filtered.length} item${filtered.length === 1 ? '' : 's'}`;
      document.getElementById('history-filtered-total').textContent = `Total: ${formatINR(totalFiltered)}`;

      const listContainer = document.getElementById('history-expense-list');
      if (filtered.length === 0) {
        listContainer.innerHTML = `
          <div class="bg-white rounded-2xl p-8 text-center border border-emerald-100">
            <p class="text-sm font-bold text-slate-600">No matching expenses found</p>
            <p class="text-xs text-slate-400 mt-1">Try switching Month Scope to "All Months" or clearing filters.</p>
          </div>`;
      } else {
        listContainer.innerHTML = filtered.map((exp) => {
          const meta = getCategoryMeta(exp.category);
          const adminBtns = isAdminUnlocked
            ? `<div class="flex items-center gap-1.5">
                <button type="button" data-action="edit-expense" data-id="${exp.id}" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-800 text-xs font-bold transition">Edit</button>
                <button type="button" data-action="delete-expense" data-id="${exp.id}" class="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition">Delete</button>
              </div>`
            : `<span class="text-[11px] font-semibold text-slate-400 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">🔒 View Only</span>`;

          return `
            <div class="bg-white rounded-2xl p-4 shadow-xs border border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-start gap-3 min-w-0">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 mt-0.5" style="background-color: ${meta.color}18">
                  ${meta.icon}
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <h4 class="font-bold text-slate-900 text-sm sm:text-base">${escapeHTML(exp.name)}</h4>
                    <span class="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">${escapeHTML(exp.category)}</span>
                  </div>
                  <p class="text-xs text-slate-500 mt-0.5">
                    <strong>${exp.quantity} ${escapeHTML(exp.unit)}</strong> • Date: <strong>${exp.date}</strong>
                    ${exp.description ? ` • <span class="italic">${escapeHTML(exp.description)}</span>` : ''}
                  </p>
                </div>
              </div>

              <div class="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <span class="text-base sm:text-lg font-extrabold text-emerald-800">${formatINR(exp.amount)}</span>
                ${adminBtns}
              </div>
            </div>
          `;
        }).join('');
      }

      renderMonthlyComparisonChart();
    }

    function renderMonthlyComparisonChart() {
      const canvas = document.getElementById('monthly-comparison-canvas');
      if (!canvas) return;
      const parent = canvas.parentElement;
      const width = parent.clientWidth || 600;
      const height = parent.clientHeight || 208;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const allBudgets = StorageEngine.getAll('budgets');
      const allExp = StorageEngine.getAll('expenses');

      const monthSet = new Set([currentMonthKey]);
      allBudgets.forEach((b) => monthSet.add(b.monthKey));
      allExp.forEach((e) => monthSet.add(e.monthKey));
      const months = Array.from(monthSet).sort().slice(-6);

      const data = months.map((mKey) => {
        const b = allBudgets.find((x) => x.monthKey === mKey);
        const spent = allExp.filter((e) => e.monthKey === mKey).reduce((s, e) => s + Number(e.amount), 0);
        const limit = b ? Number(b.spendingLimit) : 0;
        const collected = b ? Number(b.totalFund) : 0;
        return {
          monthKey: mKey,
          label: formatShortMonth(mKey),
          fullLabel: formatMonthLabel(mKey),
          spent,
          limit,
          remaining: collected - spent
        };
      });

      const maxVal = Math.max(1000, ...data.map((d) => Math.max(d.spent, d.limit)));
      const padLeft = 48;
      const padRight = 16;
      const padTop = 16;
      const padBottom = 30;
      const chartW = width - padLeft - padRight;
      const chartH = height - padTop - padBottom;

      ctx.strokeStyle = '#e2e8f0';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px system-ui, sans-serif';
      ctx.textAlign = 'right';
      for (let i = 0; i <= 4; i++) {
        const y = padTop + (chartH / 4) * i;
        const val = Math.round(maxVal * (1 - i / 4));
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(width - padRight, y);
        ctx.stroke();
        ctx.fillText(`₹${val >= 1000 ? (val / 1000).toFixed(1) + 'k' : val}`, padLeft - 6, y + 3);
      }

      const groupW = chartW / data.length;
      const barW = Math.min(26, groupW * 0.32);

      data.forEach((d, idx) => {
        const centerX = padLeft + groupW * idx + groupW / 2;

        const limitH = (d.limit / maxVal) * chartH;
        ctx.fillStyle = '#bbf7d0';
        ctx.fillRect(centerX - barW - 2, padTop + chartH - limitH, barW, limitH);

        const spentH = (d.spent / maxVal) * chartH;
        ctx.fillStyle = d.limit > 0 && d.spent > d.limit ? '#dc2626' : '#059669';
        ctx.fillRect(centerX + 2, padTop + chartH - spentH, barW, spentH);

        ctx.fillStyle = '#475569';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.label, centerX, height - 10);
      });

      const tableEl = document.getElementById('monthly-comparison-table');
      if (tableEl) {
        tableEl.innerHTML = `
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="border-b border-slate-100 text-slate-400 uppercase">
                <th class="py-2 pr-3">Month</th>
                <th class="py-2 px-3">Limit</th>
                <th class="py-2 px-3">Spent</th>
                <th class="py-2 pl-3 text-right">Balance</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${data.slice().reverse().map((row) => `
                <tr>
                  <td class="py-2 pr-3 font-bold text-slate-800">${row.fullLabel}</td>
                  <td class="py-2 px-3 text-slate-600">${formatINR(row.limit)}</td>
                  <td class="py-2 px-3 font-bold text-amber-700">${formatINR(row.spent)}</td>
                  <td class="py-2 pl-3 text-right font-extrabold ${row.remaining < 0 ? 'text-red-600' : 'text-emerald-700'}">${formatINR(row.remaining)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `;
      }
    }

    // =========================================================================
    // ADMIN-CONTROLLED ROOMMATE MANAGEMENT (ADD / RENAME / REMOVE)
    // =========================================================================
    function renderSettingsRoommatesList() {
      const roommates = getActiveRoommates();
      const countBadge = document.getElementById('roommates-count-badge');
      if (countBadge) {
        countBadge.textContent = `${roommates.length} Roommate${roommates.length === 1 ? '' : 's'}`;
      }

      const listEl = document.getElementById('settings-roommates-list');
      if (!listEl) return;

      listEl.innerHTML = roommates.map((name, idx) => {
        const removeBtn = (isAdminUnlocked && roommates.length > 1)
          ? `<button type="button" data-action="remove-roommate" data-index="${idx}"
              class="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs transition flex-shrink-0">
              Remove
            </button>`
          : '';
        return `
          <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
            <span class="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-900 font-extrabold text-xs flex items-center justify-center flex-shrink-0">
              ${idx + 1}
            </span>
            <input type="text" data-roommate-index="${idx}" value="${escapeHTML(name)}" ${isAdminUnlocked ? '' : 'disabled'}
              class="admin-editable-input settings-roommate-name-input flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold disabled:bg-transparent disabled:border-transparent disabled:text-slate-700" />
            ${removeBtn}
          </div>
        `;
      }).join('');
    }

    async function removeRoommateByIndex(index) {
      if (!isAdminUnlocked) {
        requestAdminUnlock(() => removeRoommateByIndex(index));
        return;
      }
      const roommates = getActiveRoommates();
      if (roommates.length <= 1) {
        showToast('Cannot Remove', 'At least one roommate must remain in the room.', 'warning');
        return;
      }
      const removedName = roommates[index];
      if (!removedName) return;

      const confirmed = await showConfirmDialog(
        'Remove Roommate?',
        `Remove "${removedName}" from this room? Existing historical expenses will remain preserved.`,
        'Remove',
        'Cancel'
      );
      if (!confirmed) return;

      const updatedList = roommates.filter((_, i) => i !== index);
      appSettings.roommates = updatedList;
      appSettings.roommate1Name = updatedList[0] || 'Roommate 1';
      appSettings.roommate2Name = updatedList[1] || '';
      appSettings.roomSetupUpdatedAt = Date.now();
      StorageEngine.put('settings', appSettings);

      StorageEngine.logActivity(
        'setup',
        `Roommate Removed: ${removedName}`,
        `Admin removed ${removedName} from the room (${updatedList.length} active roommates)`,
        0
      );
      StorageEngine.persist(true);
      populateSettingsUI();
      refreshAllViews(false);
      showToast('Roommate Removed', `"${removedName}" was removed & synced across the room.`, 'info');
    }

    function populateSettingsUI() {
      const rcInput = document.getElementById('set-room-code');
      if (rcInput) rcInput.value = appSettings.roomCode || 'ROOM-COMMON-101';
      renderSettingsRoommatesList();
      document.getElementById('set-carryover').checked = Boolean(appSettings.carryOverEnabled);
      document.getElementById('set-thresh-1').value = appSettings.threshold1;
      document.getElementById('set-thresh-2').value = appSettings.threshold2;
      document.getElementById('set-thresh-3').value = appSettings.threshold3;
      applyAdminPermissionsUI();
    }

    function triggerFileDownload(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }

    // =========================================================================
    // ZERO-DEPENDENCY BINARY ZIP GENERATOR (COMPILES TAILWIND + BASE CSS)
    // =========================================================================
    function crc32(bytes) {
      let crc = 0xFFFFFFFF;
      for (let i = 0; i < bytes.length; i++) {
        crc ^= bytes[i];
        for (let j = 0; j < 8; j++) {
          crc = (crc >>> 1) ^ (crc & 1 ? 0xEDB88320 : 0);
        }
      }
      return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function createZipBlob(files) {
      const encoder = new TextEncoder();
      const fileRecords = [];
      let offset = 0;

      for (const file of files) {
        const nameBytes = encoder.encode(file.name);
        const contentBytes = file.bytes instanceof Uint8Array ? file.bytes : encoder.encode(file.content);
        const crc = crc32(contentBytes);

        const localHeader = new Uint8Array(30 + nameBytes.length);
        const lv = new DataView(localHeader.buffer);
        lv.setUint32(0, 0x04034b50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, 0, true);
        lv.setUint16(8, 0, true);
        lv.setUint16(10, 0, true);
        lv.setUint16(12, 0, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, contentBytes.length, true);
        lv.setUint32(22, contentBytes.length, true);
        lv.setUint16(26, nameBytes.length, true);
        lv.setUint16(28, 0, true);
        localHeader.set(nameBytes, 30);

        fileRecords.push({ nameBytes, contentBytes, crc, offset, localHeader });
        offset += localHeader.length + contentBytes.length;
      }

      const centralDirParts = [];
      let centralDirSize = 0;

      for (const rec of fileRecords) {
        const cdHeader = new Uint8Array(46 + rec.nameBytes.length);
        const cv = new DataView(cdHeader.buffer);
        cv.setUint32(0, 0x02014b50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0, true);
        cv.setUint16(10, 0, true);
        cv.setUint16(12, 0, true);
        cv.setUint16(14, 0, true);
        cv.setUint32(16, rec.crc, true);
        cv.setUint32(20, rec.contentBytes.length, true);
        cv.setUint32(24, rec.contentBytes.length, true);
        cv.setUint16(28, rec.nameBytes.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, rec.offset, true);
        cdHeader.set(rec.nameBytes, 46);

        centralDirParts.push(cdHeader);
        centralDirSize += cdHeader.length;
      }

      const eocd = new Uint8Array(22);
      const ev = new DataView(eocd.buffer);
      ev.setUint32(0, 0x06054b50, true);
      ev.setUint16(4, 0, true);
      ev.setUint16(6, 0, true);
      ev.setUint16(8, fileRecords.length, true);
      ev.setUint16(10, fileRecords.length, true);
      ev.setUint32(12, centralDirSize, true);
      ev.setUint32(16, offset, true);
      ev.setUint16(20, 0, true);

      const blobParts = [];
      for (const rec of fileRecords) blobParts.push(rec.localHeader, rec.contentBytes);
      for (const cd of centralDirParts) blobParts.push(cd);
      blobParts.push(eocd);

      return new Blob(blobParts, { type: 'application/zip' });
    }

    function extractAllCompiledCSS() {
      const chunks = [];
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          if (sheet.cssRules) {
            const rulesText = Array.from(sheet.cssRules).map((r) => r.cssText).join('\n');
            if (rulesText) chunks.push(rulesText);
          }
        } catch (e) {
          if (sheet.ownerNode && sheet.ownerNode.textContent) {
            chunks.push(sheet.ownerNode.textContent);
          }
        }
      }
      if (chunks.length === 0) {
        document.querySelectorAll('style').forEach((s) => chunks.push(s.textContent));
      }
      return chunks.join('\n');
    }

    function downloadStandalonePWAZip() {
      if (!generatedIcons.icon192Bytes) {
        setupPWAEnvironment();
      }
      const styleContent = extractAllCompiledCSS();
      const coreScriptEl = document.getElementById('app-core-script');
      const scriptContent = coreScriptEl ? coreScriptEl.textContent : '';
      const cacheVersion = 'room-expense-tracker-v' + Date.now();

      const manifestFile = JSON.stringify({
        name: 'Room Expense Tracker',
        short_name: 'RoomTracker',
        description: 'Offline & online shared room expense and budget tracker for roommates.',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#f0fdf4',
        theme_color: '#064e3b',
        icons: [
          { src: './icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: './icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      }, null, 2);

      const swFile = `const CACHE_NAME = '${cacheVersion}';
const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return networkRes;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});`;

      const readmeFile = `# Room Expense Tracker (Offline + Online PWA)

## Files Included
- index.html — Main PWA shell (zero external CDN dependencies)
- style.css — Complete compiled responsive stylesheet
- app.js — Offline StorageEngine, Offline-to-Online Auto-Sync, Nepali Greetings, Profile & Chart engine
- manifest.webmanifest — Android/Desktop PWA install manifest
- service-worker.js — Offline cache worker
- icon-192.png & icon-512.png — App launcher icons
`;

      const clonedDoc = document.documentElement.cloneNode(true);
      clonedDoc.querySelectorAll('style').forEach((el) => el.remove());
      const twScript = clonedDoc.querySelector('#tailwind-cdn-script');
      if (twScript) twScript.remove();
      const clonedScript = clonedDoc.querySelector('#app-core-script');
      if (clonedScript) clonedScript.remove();

      const toastContainer = clonedDoc.querySelector('#toast-container');
      if (toastContainer) toastContainer.innerHTML = '';

      const manifestLink = clonedDoc.querySelector('#pwa-manifest');
      if (manifestLink) {
        manifestLink.setAttribute('href', './manifest.webmanifest');
      }
      const appleLink = clonedDoc.querySelector('#apple-touch-icon');
      if (appleLink) {
        appleLink.setAttribute('href', './icon-192.png');
      }

      const headEl = clonedDoc.querySelector('head');
      if (headEl) {
        const cssLink = document.createElement('link');
        cssLink.setAttribute('rel', 'stylesheet');
        cssLink.setAttribute('href', './style.css');
        headEl.appendChild(cssLink);
      }

      const bodyEl = clonedDoc.querySelector('body');
      if (bodyEl) {
        const appScriptTag = document.createElement('script');
        appScriptTag.setAttribute('src', './app.js');
        bodyEl.appendChild(appScriptTag);

        const swScriptTag = document.createElement('script');
        swScriptTag.textContent = `
  if ('serviceWorker' in navigator && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {});
    });
  }`;
        bodyEl.appendChild(swScriptTag);
      }

      const standaloneHtml = '<!DOCTYPE html>\n' + clonedDoc.outerHTML;

      const zipBlob = createZipBlob([
        { name: 'index.html', content: standaloneHtml },
        { name: 'style.css', content: styleContent },
        { name: 'app.js', content: scriptContent },
        { name: 'manifest.webmanifest', content: manifestFile },
        { name: 'service-worker.js', content: swFile },
        { name: 'icon-192.png', bytes: generatedIcons.icon192Bytes },
        { name: 'icon-512.png', bytes: generatedIcons.icon512Bytes },
        { name: 'README.md', content: readmeFile }
      ]);

      triggerFileDownload(zipBlob, 'room-expense-tracker-pwa.zip');
      showToast('PWA ZIP Downloaded', 'All 8 standalone files compiled for GitHub Pages hosting.', 'success');
    }

    function bindEvent(id, eventName, handler) {
      const el = document.getElementById(id);
      if (el) el.addEventListener(eventName, handler);
      return el;
    }

    function bootstrapApp() {
      StorageEngine.initSync();
      setupPWAEnvironment();
      updateOnlineStatus();

      // First-Time User Onboarding Check (Name, Email, Phone)
      if (!userProfile || !userProfile.name) {
        const onboardModal = document.getElementById('user-onboarding-modal');
        if (onboardModal) onboardModal.classList.remove('hidden');
      } else {
        renderNepaliGreeting(true);
      }

      bindEvent('user-onboarding-form', 'submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('onboard-name')?.value.trim() || '';
        const email = document.getElementById('onboard-email')?.value.trim() || '';
        const phone = document.getElementById('onboard-phone')?.value.trim() || '';
        if (!name || !email || !phone) return;
        saveUserProfile(name, email, phone);
        document.getElementById('user-onboarding-modal')?.classList.add('hidden');
        renderNepaliGreeting(true);
      });

      // Profile Section Edit Controls
      bindEvent('open-edit-profile-btn', 'click', () => {
        const form = document.getElementById('edit-profile-form');
        if (!form) return;
        form.classList.toggle('hidden');
        if (!form.classList.contains('hidden')) {
          document.getElementById('edit-prof-name').value = (userProfile && userProfile.name) || '';
          document.getElementById('edit-prof-email').value = (userProfile && userProfile.email) || '';
          document.getElementById('edit-prof-phone').value = (userProfile && userProfile.phone) || '';
        }
      });

      bindEvent('edit-profile-form', 'submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('edit-prof-name')?.value.trim() || '';
        const email = document.getElementById('edit-prof-email')?.value.trim() || '';
        const phone = document.getElementById('edit-prof-phone')?.value.trim() || '';
        if (!name || !email || !phone) return;
        saveUserProfile(name, email, phone);
        document.getElementById('edit-profile-form')?.classList.add('hidden');
        showToast('Profile Updated', `Saved details for ${name} & synced to room.`, 'success');
      });

      bindEvent('profile-scope-filter', 'change', refreshProfileView);

      // Header Admin Lock Badge Toggle
      bindEvent('admin-lock-badge', 'click', () => {
        if (isAdminUnlocked) {
          lockAdminMode();
        } else {
          requestAdminUnlock();
        }
      });

      bindEvent('close-pin-modal-btn', 'click', () => {
        document.getElementById('admin-pin-modal')?.classList.add('hidden');
        pendingAdminCallback = null;
      });
      bindEvent('cancel-pin-modal-btn', 'click', () => {
        document.getElementById('admin-pin-modal')?.classList.add('hidden');
        pendingAdminCallback = null;
      });

      bindEvent('admin-pin-form', 'submit', (e) => {
        e.preventDefault();
        const entered = document.getElementById('admin-pin-input')?.value.trim() || '';
        const expected = String(appSettings.adminPin || '1234');
        if (entered === expected) {
          isAdminUnlocked = true;
          isKnownAdminDevice = true;
          try { window.localStorage.setItem(IS_ADMIN_DEVICE_KEY, 'true'); } catch (err) {}
          document.getElementById('admin-pin-modal')?.classList.add('hidden');
          renderSettingsRoommatesList();
          applyAdminPermissionsUI();
          refreshHistoryView();
          refreshDashboard();
          showToast('Admin Unlocked', 'Full editing access enabled on this device.', 'success');
          if (typeof pendingAdminCallback === 'function') {
            const cb = pendingAdminCallback;
            pendingAdminCallback = null;
            cb();
          }
        } else {
          notifyAdminSecurityAttempt('Failed Admin PIN entered');
          showToast('Access Denied', 'Incorrect PIN. Admin has been notified of this attempt.', 'danger');
        }
      });

      bindEvent('change-admin-pin-form', 'submit', (e) => {
        e.preventDefault();
        if (!isAdminUnlocked) {
          requestAdminUnlock();
          return;
        }
        const oldPinEl = document.getElementById('old-admin-pin');
        const newPinEl = document.getElementById('new-admin-pin');
        const oldPin = oldPinEl?.value.trim() || '';
        const newPin = newPinEl?.value.trim() || '';

        if (oldPin !== String(appSettings.adminPin || '1234')) {
          showToast('Previous PIN Incorrect', 'Please enter your current Admin PIN accurately to set a new PIN.', 'danger');
          return;
        }
        if (newPin.length < 4) {
          showToast('Invalid New PIN', 'New Admin PIN must be at least 4 digits.', 'warning');
          return;
        }

        appSettings.adminPin = newPin;
        appSettings.pinUpdatedAt = Date.now();
        StorageEngine.put('settings', appSettings);
        if (oldPinEl) oldPinEl.value = '';
        if (newPinEl) newPinEl.value = '';
        showToast('Admin PIN Changed', 'Your new Admin PIN is saved and synced securely.', 'success');
      });

      // Admin-Only Add Roommate Button
      bindEvent('add-roommate-btn', 'click', () => {
        if (!isAdminUnlocked) {
          requestAdminUnlock();
          return;
        }
        const inputEl = document.getElementById('new-roommate-name-input');
        const newName = (inputEl?.value || '').trim();
        if (!newName) {
          showToast('Enter Name', 'Please type the new roommate\'s name first.', 'warning');
          return;
        }

        const currentNames = Array.from(document.querySelectorAll('.settings-roommate-name-input'))
          .map((inp, i) => inp.value.trim() || `Roommate ${i + 1}`);

        if (currentNames.some((n) => n.toLowerCase() === newName.toLowerCase())) {
          showToast('Already Exists', `"${newName}" is already in the roommates list.`, 'warning');
          return;
        }

        const updatedList = [...currentNames, newName];
        appSettings.roommates = updatedList;
        appSettings.roommate1Name = updatedList[0] || 'Roommate 1';
        appSettings.roommate2Name = updatedList[1] || '';
        appSettings.roomSetupUpdatedAt = Date.now();
        StorageEngine.put('settings', appSettings);

        StorageEngine.logActivity(
          'setup',
          `Roommate Added: ${newName}`,
          `Admin added ${newName} to the room (${updatedList.length} total roommates)`,
          0
        );
        StorageEngine.persist(true);
        if (inputEl) inputEl.value = '';
        populateSettingsUI();
        refreshAllViews(false);
        showToast('Roommate Added', `"${newName}" added & synced across all devices.`, 'success');
      });

      const monthPicker = bindEvent('global-month-picker', 'change', (e) => {
        if (!e.target.value) return;
        currentMonthKey = e.target.value;
        refreshAllViews(false);
      });
      if (monthPicker) monthPicker.value = currentMonthKey;

      const expDateInput = document.getElementById('exp-date');
      if (expDateInput) expDateInput.value = getTodayDateStr();

      const installBtn = bindEvent('install-pwa-btn', 'click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
          showToast('App Installed', 'Room Expense Tracker has been added to your home screen!', 'success');
        }
        deferredInstallPrompt = null;
        if (installBtn) installBtn.classList.add('hidden');
      });

      bindEvent('toggle-custom-cat-btn', 'click', () => {
        const box = document.getElementById('custom-cat-box');
        if (!box) return;
        box.classList.toggle('hidden');
        const input = document.getElementById('new-cat-input');
        if (!box.classList.contains('hidden') && input) input.focus();
      });

      bindEvent('save-new-cat-btn', 'click', () => {
        const input = document.getElementById('new-cat-input');
        if (!input) return;
        const name = input.value.trim();
        if (!name) return;
        const palette = ['#059669', '#0284c7', '#7c3aed', '#db2777', '#d97706', '#0d9488'];
        const color = palette[allCategories.length % palette.length];
        StorageEngine.put('categories', { name, color, icon: '🏷️' });
        allCategories = StorageEngine.getAll('categories');
        populateCategoryDropdowns();
        const expCat = document.getElementById('exp-category');
        if (expCat) expCat.value = name;
        input.value = '';
        const box = document.getElementById('custom-cat-box');
        if (box) box.classList.add('hidden');
        showToast('Category Added', `"${name}" is now available.`, 'success');
      });

      bindEvent('add-expense-form', 'submit', (e) => {
        e.preventDefault();
        const nameEl = document.getElementById('exp-name');
        const amountEl = document.getElementById('exp-amount');
        const dateEl = document.getElementById('exp-date');
        const qtyEl = document.getElementById('exp-qty');
        const unitEl = document.getElementById('exp-unit');
        const catEl = document.getElementById('exp-category');
        const descEl = document.getElementById('exp-desc');

        const name = nameEl ? nameEl.value.trim() : '';
        const amount = amountEl ? parseFloat(amountEl.value) : NaN;
        const date = dateEl ? dateEl.value : getTodayDateStr();
        const quantity = qtyEl ? (parseFloat(qtyEl.value) || 1) : 1;
        const unit = unitEl ? unitEl.value : 'pieces';
        const category = catEl ? catEl.value : 'Other expenses';
        const description = descEl ? descEl.value.trim() : '';

        if (!name || isNaN(amount) || amount <= 0 || !date) {
          showToast('Invalid Input', 'Please enter a valid item name, amount, and date.', 'warning');
          return;
        }

        const monthKey = date.slice(0, 7);
        StorageEngine.addExpense({
          name,
          amount,
          quantity,
          unit,
          category,
          date,
          monthKey,
          description,
          createdAt: Date.now()
        });

        if (nameEl) nameEl.value = '';
        if (amountEl) amountEl.value = '';
        if (qtyEl) qtyEl.value = '1';
        if (descEl) descEl.value = '';

        if (monthKey !== currentMonthKey) {
          currentMonthKey = monthKey;
          if (monthPicker) monthPicker.value = currentMonthKey;
        }

        showToast('Expense Saved', `${name} (${formatINR(amount)}) deducted from common fund.`, 'success');
        refreshAllViews(true);
        switchTab('dashboard');
      });

      bindEvent('close-edit-modal-btn', 'click', () => {
        const modal = document.getElementById('edit-expense-modal');
        if (modal) modal.classList.add('hidden');
      });
      bindEvent('cancel-edit-modal-btn', 'click', () => {
        const modal = document.getElementById('edit-expense-modal');
        if (modal) modal.classList.add('hidden');
      });

      bindEvent('edit-expense-form', 'submit', (e) => {
        e.preventDefault();
        if (!isAdminUnlocked) {
          requestAdminUnlock();
          return;
        }
        const idEl = document.getElementById('edit-exp-id');
        if (!idEl) return;
        const id = Number(idEl.value);
        const existing = StorageEngine.get('expenses', id);
        if (!existing) return;

        const date = document.getElementById('edit-exp-date').value;
        const updated = {
          ...existing,
          name: document.getElementById('edit-exp-name').value.trim(),
          amount: parseFloat(document.getElementById('edit-exp-amount').value),
          date,
          monthKey: date.slice(0, 7),
          quantity: parseFloat(document.getElementById('edit-exp-qty').value) || 1,
          unit: document.getElementById('edit-exp-unit').value,
          category: document.getElementById('edit-exp-category').value,
          description: document.getElementById('edit-exp-desc').value.trim()
        };

        const editorName = (userProfile && userProfile.name) || 'Admin';
        StorageEngine.logActivity(
          'setup',
          `Edited Expense: ${updated.name} (${formatINR(updated.amount)})`,
          `Updated by ${editorName} • ${updated.quantity} ${updated.unit} (${updated.date})`,
          updated.amount
        );
        StorageEngine.put('expenses', updated);
        const modal = document.getElementById('edit-expense-modal');
        if (modal) modal.classList.add('hidden');
        showToast('Expense Updated', `Updated "${updated.name}" & notified room.`, 'success');
        refreshAllViews(true);
      });

      // Delegated listener for dynamic roommate contribution inputs
      const contribGrid = document.getElementById('roommate-contributions-grid');
      if (contribGrid) {
        contribGrid.addEventListener('input', (e) => {
          if (!e.target.classList.contains('roommate-contrib-input')) return;
          const totalFundInput = document.getElementById('fund-total-collected');
          const spendingLimitInput = document.getElementById('fund-spending-limit');
          if (!totalFundInput || !spendingLimitInput) return;
          let sum = 0;
          contribGrid.querySelectorAll('.roommate-contrib-input').forEach((inp) => {
            sum += parseFloat(inp.value) || 0;
          });
          totalFundInput.value = sum;
          spendingLimitInput.value = sum;
        });
      }

      bindEvent('monthly-fund-form', 'submit', (e) => {
        e.preventDefault();
        if (!isAdminUnlocked) {
          requestAdminUnlock();
          return;
        }
        const contributions = {};
        const contribInputs = document.querySelectorAll('#roommate-contributions-grid .roommate-contrib-input');
        let contribSum = 0;
        const vals = [];
        contribInputs.forEach((inp) => {
          const rName = inp.getAttribute('data-roommate-name') || 'Roommate';
          const amt = parseFloat(inp.value) || 0;
          contributions[rName] = amt;
          contribSum += amt;
          vals.push(amt);
        });

        const totalFundInput = document.getElementById('fund-total-collected');
        const spendingLimitInput = document.getElementById('fund-spending-limit');
        const totalFund = totalFundInput ? (parseFloat(totalFundInput.value) || 0) : contribSum;
        const spendingLimit = spendingLimitInput ? (parseFloat(spendingLimitInput.value) || totalFund) : totalFund;

        StorageEngine.put('budgets', {
          monthKey: currentMonthKey,
          contributions,
          r1Contribution: vals[0] || 0,
          r2Contribution: vals[1] || 0,
          totalFund,
          spendingLimit,
          updatedAt: Date.now()
        });

        const splitSummary = Object.entries(contributions)
          .map(([n, a]) => `${n}: ${formatINR(a)}`)
          .join(', ');

        StorageEngine.logActivity(
          'fund',
          `Common Fund Updated: ${formatINR(totalFund)}`,
          `${formatMonthLabel(currentMonthKey)} • ${splitSummary}`,
          totalFund
        );
        StorageEngine.persist(true);

        showToast('Common Fund Updated', `${formatMonthLabel(currentMonthKey)} common pool set to ${formatINR(totalFund)} & synced.`, 'success');
        refreshAllViews(true);
        switchTab('dashboard');
      });

      ['filter-month-scope', 'filter-exact-date', 'filter-category', 'filter-search'].forEach((id) => {
        bindEvent(id, 'input', refreshHistoryView);
      });

      bindEvent('reset-filters-btn', 'click', () => {
        const scope = document.getElementById('filter-month-scope');
        const exactDate = document.getElementById('filter-exact-date');
        const catFilter = document.getElementById('filter-category');
        const searchQ = document.getElementById('filter-search');
        if (scope) scope.value = 'selected';
        if (exactDate) exactDate.value = '';
        if (catFilter) catFilter.value = 'all';
        if (searchQ) searchQ.value = '';
        refreshHistoryView();
      });

      // OPEN ACCESS: Any roommate can connect to Common Room Zone Code without Admin PIN
      bindEvent('join-room-code-btn', 'click', async () => {
        const rcInput = document.getElementById('set-room-code');
        const cleanCode = (rcInput?.value || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        if (!cleanCode) {
          showToast('Invalid Room Code', 'Please enter a valid Room Code combining letters and digits (e.g., ROOM402A).', 'warning');
          return;
        }
        if (rcInput) rcInput.value = cleanCode;

        const isChangingCode = cleanCode !== appSettings.roomCode;
        const memberName = (userProfile && userProfile.name) || DEVICE_LABEL;

        if (isChangingCode) {
          const alreadyUsed = await CommonZoneSync.checkRoomCodeInUse(cleanCode);
          if (alreadyUsed) {
            showToast(
              'Room Code Already Taken',
              `"${cleanCode}" was already used. Enter a new combination of digits and letters to create a fresh room.`,
              'danger'
            );
            const joinExisting = await showConfirmDialog(
              'Room Code Already Taken',
              `The Room Code "${cleanCode}" was already used. If you want a fresh room, cancel and enter a new combination of digits and letters. Only tap "Join Existing Room" if your roommate shared this code with you.`,
              'Join Existing Room',
              'Enter New Code'
            );
            if (!joinExisting) {
              if (rcInput) {
                rcInput.focus();
                rcInput.select();
              }
              return;
            }
          }

          StorageEngine.resetForNewRoom(cleanCode);
        } else {
          appSettings.roomCode = cleanCode;
          StorageEngine.put('settings', appSettings);
        }

        StorageEngine.logActivity(
          'setup',
          `Roommate Connected: ${memberName}`,
          `${memberName} connected to Common Room Code "${cleanCode}"`,
          0
        );
        StorageEngine.persist(true);
        CommonZoneSync.lastPushedHash = '';
        CommonZoneSync.start();
        await CommonZoneSync.pullState(false, false);
        await CommonZoneSync.pushState(true);
        populateCategoryDropdowns();
        populateSettingsUI();
        refreshAllViews(false);

        if (isChangingCode) {
          showToast('New Room Connected (₹0 Fresh Start)', `All previous amounts cleared. Connected to "${cleanCode}".`, 'success');
        } else {
          showToast('Connected to Room', `Synced with Common Room "${cleanCode}".`, 'success');
        }
      });

      bindEvent('copy-room-code-btn', 'click', () => {
        const rcInput = document.getElementById('set-room-code');
        if (!rcInput) return;
        navigator.clipboard?.writeText(rcInput.value).catch(() => {});
        showToast('Room Code Copied', `Share "${rcInput.value}" with your roommates.`, 'info');
      });

      bindEvent('save-settings-btn', 'click', async () => {
        if (!isAdminUnlocked) {
          requestAdminUnlock();
          return;
        }
        const rcInput = document.getElementById('set-room-code');
        const cleanCode = (rcInput?.value || appSettings.roomCode || 'ROOM-COMMON-101').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        const updatedRoommates = Array.from(document.querySelectorAll('.settings-roommate-name-input'))
          .map((inp, i) => inp.value.trim() || `Roommate ${i + 1}`);
        const finalRoommates = updatedRoommates.length > 0 ? updatedRoommates : ['Roommate 1'];
        const isChangingCode = cleanCode !== appSettings.roomCode;

        if (isChangingCode) {
          const alreadyUsed = await CommonZoneSync.checkRoomCodeInUse(cleanCode);
          if (alreadyUsed) {
            showToast(
              'Room Code Already Taken',
              `"${cleanCode}" was already used. Please enter a new combination of digits and letters.`,
              'danger'
            );
            if (rcInput) {
              rcInput.focus();
              rcInput.select();
            }
            return;
          }
          StorageEngine.resetForNewRoom(cleanCode);
        }

        appSettings = {
          ...appSettings,
          roomCode: cleanCode,
          roommates: finalRoommates,
          roommate1Name: finalRoommates[0] || 'Roommate 1',
          roommate2Name: finalRoommates[1] || '',
          carryOverEnabled: Boolean(document.getElementById('set-carryover')?.checked),
          threshold1: Number(document.getElementById('set-thresh-1')?.value) || 70,
          threshold2: Number(document.getElementById('set-thresh-2')?.value) || 90,
          threshold3: Number(document.getElementById('set-thresh-3')?.value) || 100,
          roomSetupUpdatedAt: Date.now()
        };
        StorageEngine.put('settings', appSettings);
        StorageEngine.logActivity(
          'setup',
          `Room Setup Updated (${formatRoommatesHeaderText(finalRoommates)})`,
          `Admin updated room settings & alert thresholds (${appSettings.threshold1}% / ${appSettings.threshold2}% / ${appSettings.threshold3}%)`,
          0
        );
        StorageEngine.persist(true);
        CommonZoneSync.start();
        CommonZoneSync.pushState(true);
        populateCategoryDropdowns();
        populateSettingsUI();
        showToast(
          isChangingCode ? 'New Room Setup Saved (₹0 Start)' : 'Room Setup Saved',
          isChangingCode ? `Previous details cleared. New room "${cleanCode}" is ready.` : 'Preferences & roommate setup synced across all devices.',
          'success'
        );
        refreshAllViews(false);
      });

      bindEvent('request-notif-perm-btn', 'click', async () => {
        if (!('Notification' in window)) {
          showToast('Not Supported', 'In-app warning banners remain active.', 'warning');
          return;
        }
        try {
          const perm = await Notification.requestPermission();
          if (perm === 'granted') {
            showToast('Notifications Enabled', 'Device alerts active for budget thresholds, purchases & edits.', 'success');
          } else {
            showToast('Permission Blocked', 'In-app banners will still alert you.', 'warning');
          }
        } catch (e) {
          showToast('Notice', 'In-app warning banners are active.', 'info');
        }
      });

      bindEvent('export-csv-btn', 'click', () => {
        const expenses = StorageEngine.getAll('expenses');
        if (expenses.length === 0) {
          showToast('No Data', 'Record at least one expense before exporting CSV.', 'warning');
          return;
        }
        expenses.sort((a, b) => a.date.localeCompare(b.date));
        const headers = ['Date', 'Month', 'Item Name', 'Category', 'Quantity', 'Unit', 'Amount (INR)', 'Description'];
        const rows = expenses.map((e) => [
          e.date,
          e.monthKey,
          `"${String(e.name).replace(/"/g, '""')}"`,
          `"${String(e.category).replace(/"/g, '""')}"`,
          e.quantity,
          e.unit,
          e.amount,
          `"${String(e.description || '').replace(/"/g, '""')}"`
        ]);
        const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        triggerFileDownload(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), `room-expenses-${getTodayDateStr()}.csv`);
        showToast('CSV Exported', 'Excel-compatible report downloaded.', 'success');
      });

      bindEvent('export-json-btn', 'click', () => {
        const backup = {
          app: 'Room Expense Tracker',
          exportedAt: new Date().toISOString(),
          settings: appSettings,
          categories: StorageEngine.getAll('categories'),
          budgets: StorageEngine.getAll('budgets'),
          expenses: StorageEngine.getAll('expenses'),
          alertsLog: StorageEngine.getAll('alertsLog')
        };
        triggerFileDownload(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), `room-expense-backup-${getTodayDateStr()}.json`);
        showToast('Backup Downloaded', 'Full JSON backup saved.', 'success');
      });

      bindEvent('import-json-input', 'change', async (e) => {
        if (!isAdminUnlocked) {
          e.target.value = '';
          requestAdminUnlock();
          return;
        }
        const file = e.target.files[0];
        if (!file) return;
        try {
          const data = JSON.parse(await file.text());
          if (!Array.isArray(data.expenses)) throw new Error('Invalid backup');
          const ok = await showConfirmDialog('Restore Backup?', 'Replace current records with data from this JSON backup?');
          if (!ok) return;

          StorageEngine.state.budgets = {};
          StorageEngine.state.expenses = [];
          StorageEngine.state.alertsLog = {};
          if (data.settings) {
            const restoredSettings = { ...DEFAULT_SETTINGS, ...data.settings, roomSetupUpdatedAt: Date.now() };
            restoredSettings.roommates = normalizeRoommates(restoredSettings);
            StorageEngine.put('settings', restoredSettings);
          }
          (data.categories || DEFAULT_CATEGORIES).forEach((c) => StorageEngine.put('categories', c));
          (data.budgets || []).forEach((b) => StorageEngine.put('budgets', b));
          (data.expenses || []).forEach((exp) => StorageEngine.put('expenses', exp));
          (data.alertsLog || []).forEach((log) => StorageEngine.put('alertsLog', log));

          appSettings = { ...DEFAULT_SETTINGS, ...StorageEngine.get('settings', 'app_settings') };
          appSettings.roommates = normalizeRoommates(appSettings);
          allCategories = StorageEngine.getAll('categories');
          StorageEngine.logActivity('setup', 'JSON Backup Restored', 'Admin restored room records from backup file.', 0);
          StorageEngine.persist(true);
          populateCategoryDropdowns();
          populateSettingsUI();
          refreshAllViews(false);
          showToast('Backup Restored', 'All budgets and expenses restored & synced!', 'success');
        } catch (err) {
          showToast('Restore Failed', 'Please select a valid Room Expense Tracker JSON file.', 'danger');
        } finally {
          e.target.value = '';
        }
      });

      populateCategoryDropdowns();
      populateSettingsUI();
      refreshAllViews(false);

      StorageEngine.initIndexedDBAsync();
      CommonZoneSync.start();

      window.addEventListener('resize', () => {
        const historyTab = document.getElementById('tab-history');
        if (historyTab && historyTab.classList.contains('active')) {
          renderMonthlyComparisonChart();
        }
      });
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootstrapApp);
    } else {
      bootstrapApp();
    }
  