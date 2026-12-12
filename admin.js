// Heart of Sound Pro.Co — Secured Admin Dashboard Controller
(() => {
  const DEFAULT_SALT = 'hos-v1-salt-94f2';
  const DEFAULT_USER = 'hosadmin';
  // Salted SHA-256 digest of default credentials; plaintext password is never stored in source
  const DEFAULT_DIGEST = '8c1f3149b59df991ad85feb1f56d27aaf96fc5f88b71f88a6d95e1f433ceec54';

  const CRED_KEY = 'hos-admin-cred';
  const SESSION_KEY = 'hos-admin-session';
  const ATTEMPTS_KEY = 'hos-admin-attempts';
  const THEME_KEY = 'hos-theme';
  const INQUIRIES_KEY = 'hos-inquiries';
  const STATUS_KEY = 'hos-studio-status';

  const root = document.documentElement;
  const authGate = document.getElementById('authGate');
  const adminShell = document.getElementById('adminShell');
  const loginForm = document.getElementById('loginForm');
  const authError = document.getElementById('authError');

  // Theme sync (shared with main site)
  function applyTheme(theme) {
    if (theme === 'light') {
      root.setAttribute('data-theme', 'light');
    } else {
      root.removeAttribute('data-theme');
    }
    document.querySelectorAll('.theme-toggle').forEach((btn) => {
      const isLight = theme === 'light';
      btn.setAttribute('aria-pressed', String(isLight));
      const label = btn.querySelector('.theme-label');
      const sun = btn.querySelector('.icon-sun');
      const moon = btn.querySelector('.icon-moon');
      if (label) label.textContent = isLight ? 'Dark Mode' : 'Light Mode';
      if (sun) sun.style.display = isLight ? 'none' : 'block';
      if (moon) moon.style.display = isLight ? 'block' : 'none';
    });
  }

  applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
  document.querySelectorAll('.theme-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });
  });

  // Web Crypto SHA-256 helper
  async function hashCred(salt, username, password) {
    const data = new TextEncoder().encode(`${salt}::${username}::${password}`);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function getStoredCred() {
    try {
      const custom = JSON.parse(localStorage.getItem(CRED_KEY) || 'null');
      if (custom && custom.salt && custom.username && custom.digest) {
        return custom;
      }
    } catch (_) {}
    return { salt: DEFAULT_SALT, username: DEFAULT_USER, digest: DEFAULT_DIGEST };
  }

  function getLockState() {
    try {
      return JSON.parse(sessionStorage.getItem(ATTEMPTS_KEY) || '{"count":0,"lockUntil":0}');
    } catch (_) {
      return { count: 0, lockUntil: 0 };
    }
  }

  function setLockState(state) {
    sessionStorage.setItem(ATTEMPTS_KEY, JSON.stringify(state));
  }

  function showAuthError(msg) {
    if (!authError) return;
    authError.textContent = msg;
    authError.classList.add('visible');
  }

  function clearAuthError() {
    if (!authError) return;
    authError.textContent = '';
    authError.classList.remove('visible');
  }

  function createSessionToken(username) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const token = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      token,
      user: username,
      issuedAt: Date.now()
    }));
  }

  function hasValidSession() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
      if (!s || !s.token || !s.user) return false;
      // 4-hour session expiration
      return Date.now() - s.issuedAt < 4 * 60 * 60 * 1000;
    } catch (_) {
      return false;
    }
  }

  function unlockDashboard(username) {
    authGate.style.display = 'none';
    adminShell.style.display = 'flex';
    const userBadge = document.getElementById('activeAdminUser');
    if (userBadge) userBadge.textContent = username;
    renderDashboard();
  }

  function lockDashboard() {
    sessionStorage.removeItem(SESSION_KEY);
    adminShell.style.display = 'none';
    authGate.style.display = 'flex';
    if (loginForm) loginForm.reset();
    clearAuthError();
  }

  // Toggle password visibility
  document.querySelectorAll('.pw-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.textContent = isHidden ? 'Hide' : 'Show';
    });
  });

  // Login submit handler
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAuthError();

      const lockState = getLockState();
      const now = Date.now();
      if (lockState.lockUntil && now < lockState.lockUntil) {
        const secs = Math.ceil((lockState.lockUntil - now) / 1000);
        showAuthError(`Too many failed attempts. Please wait ${secs}s before trying again.`);
        return;
      }

      const username = (document.getElementById('loginUser')?.value || '').trim();
      const password = document.getElementById('loginPass')?.value || '';
      const stored = getStoredCred();
      const digest = await hashCred(stored.salt, username, password);

      if (username === stored.username && digest === stored.digest) {
        setLockState({ count: 0, lockUntil: 0 });
        createSessionToken(username);
        unlockDashboard(username);
      } else {
        const nextCount = (lockState.count || 0) + 1;
        const lockUntil = nextCount >= 5 ? now + 30000 : 0;
        setLockState({ count: nextCount >= 5 ? 0 : nextCount, lockUntil });
        showAuthError(
          lockUntil
            ? 'Invalid credentials. Locked for 30 seconds after 5 failed attempts.'
            : `Invalid username or password (${nextCount}/5 attempts).`
        );
      }
    });
  }

  // Logout button
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', lockDashboard);
  }

  // Sidebar tabs & mobile drawer
  const sidebar = document.getElementById('adminSidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const toggleDrawer = (force) => {
    if (!sidebar || !backdrop || !mobileMenuBtn) return;
    const isOpen = typeof force === 'boolean' ? force : !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', isOpen);
    backdrop.classList.toggle('open', isOpen);
    mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
  };

  if (mobileMenuBtn) mobileMenuBtn.addEventListener('click', () => toggleDrawer());
  if (backdrop) backdrop.addEventListener('click', () => toggleDrawer(false));

  document.querySelectorAll('.sidebar-nav button[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.sidebar-nav button[data-tab]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.tab-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === `tab-${target}`);
      });
      const crumb = document.getElementById('adminCrumb');
      if (crumb) crumb.textContent = btn.textContent.trim();
      toggleDrawer(false);
    });
  });

  // Inquiries manager (synced with contact.html)
  function getInquiries() {
    try {
      return JSON.parse(localStorage.getItem(INQUIRIES_KEY) || '[]');
    } catch (_) {
      return [];
    }
  }

  function saveInquiries(list) {
    localStorage.setItem(INQUIRIES_KEY, JSON.stringify(list));
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  function renderInquiries() {
    const list = getInquiries();
    const countEl = document.getElementById('kpiInquiries');
    if (countEl) countEl.textContent = String(list.length).padStart(2, '0');

    const containers = [document.getElementById('overviewInquiries'), document.getElementById('fullInquiriesList')];
    containers.forEach((container, idx) => {
      if (!container) return;
      const items = idx === 0 ? list.slice(0, 3) : list;
      if (!items.length) {
        container.innerHTML = '<p style="color: var(--muted); font-size: 0.9rem;">No inquiries submitted yet. Messages sent from the public Contact page appear here automatically.</p>';
        return;
      }
      container.innerHTML = items.map((item) => {
        const isReviewed = item.status === 'Reviewed';
        const dateStr = item.createdAt ? new Date(item.createdAt).toLocaleString() : 'Recent';
        return `
          <div class="inquiry-item">
            <div class="inquiry-top">
              <div>
                <strong>${escapeHtml(item.name)}</strong>
                <span class="mono" style="color: var(--muted); font-size: 0.78rem;"> · ${escapeHtml(item.email)}</span>
              </div>
              <span class="status-pill ${isReviewed ? 'reviewed' : 'new'}">${escapeHtml(item.status || 'New')}</span>
            </div>
            <div class="mono" style="font-size: 0.76rem; color: var(--accent);">${escapeHtml(item.service || 'General')} · ${escapeHtml(dateStr)}</div>
            <p style="font-size: 0.9rem; color: var(--muted);">${escapeHtml(item.message)}</p>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="btn-outline btn-sm" data-action="toggle-status" data-id="${escapeHtml(item.id)}">${isReviewed ? 'Reopen' : 'Mark Reviewed'}</button>
              <button type="button" class="btn-danger btn-sm" data-action="delete-inquiry" data-id="${escapeHtml(item.id)}">Delete</button>
            </div>
          </div>
        `;
      }).join('');
    });
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    const list = getInquiries();
    if (action === 'toggle-status') {
      const updated = list.map((item) => item.id === id ? { ...item, status: item.status === 'Reviewed' ? 'New' : 'Reviewed' } : item);
      saveInquiries(updated);
      renderInquiries();
    } else if (action === 'delete-inquiry') {
      saveInquiries(list.filter((item) => item.id !== id));
      renderInquiries();
    }
  });

  // Studio Status selector
  const studioStatusSelect = document.getElementById('studioStatusSelect');
  const kpiStatus = document.getElementById('kpiStatus');
  function syncStudioStatus() {
    const status = localStorage.getItem(STATUS_KEY) || 'Studio Online';
    if (studioStatusSelect) studioStatusSelect.value = status;
    if (kpiStatus) kpiStatus.textContent = status;
  }
  if (studioStatusSelect) {
    studioStatusSelect.addEventListener('change', () => {
      localStorage.setItem(STATUS_KEY, studioStatusSelect.value);
      syncStudioStatus();
    });
  }

  // Update Admin Credentials inside Security tab
  const credForm = document.getElementById('credForm');
  const credError = document.getElementById('credError');
  const credOk = document.getElementById('credOk');
  if (credForm) {
    credForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (credError) credError.classList.remove('visible');
      if (credOk) credOk.classList.remove('visible');

      const currentPw = document.getElementById('currentPw')?.value || '';
      const newUser = (document.getElementById('newUser')?.value || '').trim();
      const newPw = document.getElementById('newPw')?.value || '';
      const confirmPw = document.getElementById('confirmPw')?.value || '';

      const stored = getStoredCred();
      const verifyDigest = await hashCred(stored.salt, stored.username, currentPw);
      if (verifyDigest !== stored.digest) {
        if (credError) {
          credError.textContent = 'Current password is incorrect.';
          credError.classList.add('visible');
        }
        return;
      }
      if (newUser.length < 3 || newPw.length < 8) {
        if (credError) {
          credError.textContent = 'Username must be at least 3 characters and password at least 8 characters.';
          credError.classList.add('visible');
        }
        return;
      }
      if (newPw !== confirmPw) {
        if (credError) {
          credError.textContent = 'New password and confirmation do not match.';
          credError.classList.add('visible');
        }
        return;
      }

      const saltBytes = new Uint8Array(8);
      crypto.getRandomValues(saltBytes);
      const newSalt = Array.from(saltBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
      const newDigest = await hashCred(newSalt, newUser, newPw);
      localStorage.setItem(CRED_KEY, JSON.stringify({ salt: newSalt, username: newUser, digest: newDigest }));
      createSessionToken(newUser);
      const userBadge = document.getElementById('activeAdminUser');
      if (userBadge) userBadge.textContent = newUser;

      credForm.reset();
      if (credOk) {
        credOk.textContent = `Admin credentials updated for "${newUser}".`;
        credOk.classList.add('visible');
      }
    });
  }

  function renderDashboard() {
    syncStudioStatus();
    renderInquiries();
  }

  // Restore active session if valid
  if (hasValidSession()) {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      unlockDashboard(s.user);
    } catch (_) {}
  }
})();
