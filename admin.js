// Heart of Sound Pro.Co — Secured Admin Dashboard & CMS Controller
(() => {
  const DEFAULT_SALT = 'hos-v2-pbkdf2-a7c9e3';
  const DEFAULT_USER = 'hosadmin';
  const DEFAULT_ITERATIONS = 120000;
  // PBKDF2-HMAC-SHA256 (120,000 iterations) derived digest — plaintext password is never stored
  const DEFAULT_DIGEST = '563e89c5b30321f00e437eae8f951f3dfa6bd2a231f2bba73595bcfafa70e052';

  const CRED_KEY = 'hos-admin-cred-v2';
  const SESSION_KEY = 'hos-admin-session-v2';
  const ATTEMPTS_KEY = 'hos-admin-attempts';
  const THEME_KEY = 'hos-theme';
  const INQUIRIES_KEY = 'hos-inquiries';
  const STATUS_KEY = 'hos-studio-status';

  const root = document.documentElement;
  const authGate = document.getElementById('authGate');
  const adminShell = document.getElementById('adminShell');
  const loginForm = document.getElementById('loginForm');
  const authError = document.getElementById('authError');

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  function showToast(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('visible'), 3500);
  }

  // Theme sync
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

  // Web Crypto PBKDF2-HMAC-SHA256 key derivation + constant-time hex comparison
  async function deriveCredDigest(salt, username, password, iterations = DEFAULT_ITERATIONS) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(`${username}::${password}`),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: enc.encode(salt), iterations, hash: 'SHA-256' },
      keyMaterial,
      256
    );
    return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function timingSafeEqualHex(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  function getStoredCred() {
    try {
      const custom = JSON.parse(localStorage.getItem(CRED_KEY) || 'null');
      if (custom && custom.salt && custom.username && custom.digest && custom.iterations) {
        return custom;
      }
    } catch (_) {}
    return {
      alg: 'PBKDF2-SHA256',
      iterations: DEFAULT_ITERATIONS,
      salt: DEFAULT_SALT,
      username: DEFAULT_USER,
      digest: DEFAULT_DIGEST
    };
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

  document.querySelectorAll('.pw-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.textContent = isHidden ? 'Hide' : 'Show';
    });
  });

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
      const digest = await deriveCredDigest(stored.salt, username, password, stored.iterations || DEFAULT_ITERATIONS);

      if (username === stored.username && timingSafeEqualHex(digest, stored.digest)) {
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

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', lockDashboard);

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

  // Wire image file upload to preview + URL input
  function bindImageUpload(fileInput, urlInput, previewImg, typeSelect) {
    if (!fileInput) return;
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file || !window.HOSCms) return;
      const dataUrl = await window.HOSCms.compressImageFile(file);
      if (urlInput) urlInput.value = dataUrl;
      if (previewImg) previewImg.src = dataUrl;
      if (typeSelect) typeSelect.value = 'image';
    });
  }

  bindImageUpload(
    document.getElementById('newCrewFile'),
    document.getElementById('newCrewImage'),
    document.getElementById('newCrewPreview')
  );
  bindImageUpload(
    document.getElementById('newServiceFile'),
    document.getElementById('newServiceImage'),
    document.getElementById('newServicePreview')
  );
  bindImageUpload(
    document.getElementById('newPfFile'),
    document.getElementById('newPfSrc'),
    document.getElementById('newPfPreview'),
    document.getElementById('newPfType')
  );

  // Sync live preview when typing URLs in Add forms
  [
    ['newCrewImage', 'newCrewPreview'],
    ['newServiceImage', 'newServicePreview'],
    ['newPfSrc', 'newPfPreview']
  ].forEach(([inputId, imgId]) => {
    const inp = document.getElementById(inputId);
    const img = document.getElementById(imgId);
    if (inp && img) {
      inp.addEventListener('input', () => {
        if (inp.value.trim()) img.src = inp.value.trim();
      });
    }
  });

  // CMS State
  let crewData = [];
  let servicesData = [];
  let portfolioData = [];

  function updateKpiCounts() {
    const c = document.getElementById('kpiCrewCount');
    const s = document.getElementById('kpiServiceCount');
    const p = document.getElementById('kpiPortfolioCount');
    if (c) c.textContent = String(crewData.length).padStart(2, '0');
    if (s) s.textContent = String(servicesData.length).padStart(2, '0');
    if (p) p.textContent = String(portfolioData.length).padStart(2, '0');
  }

  // --- ABOUT / CREW CMS ---
  async function renderCrewEditor() {
    if (!window.HOSCms) return;
    crewData = await window.HOSCms.getSection('crew');
    const story = await window.HOSCms.getSection('aboutStory');
    const storyBox = document.getElementById('aboutStoryText');
    if (storyBox && Array.isArray(story)) {
      storyBox.value = story.join('\n\n');
    }

    const list = document.getElementById('crewEditorList');
    if (!list) return;
    list.innerHTML = crewData.map((member) => `
      <form class="cms-card" data-crew-id="${escapeHtml(member.id)}">
        <div class="cms-media-row">
          <img src="${escapeHtml(member.image)}" alt="${escapeHtml(member.name)}" class="cms-thumb" />
          <div class="cms-upload-actions">
            <label class="btn-outline btn-sm" style="align-self:flex-start;">
              Upload Image
              <input type="file" accept="image/*" class="cms-file-input" hidden />
            </label>
            <input type="text" name="image" value="${escapeHtml(member.image)}" placeholder="Image URL or uploaded data" required />
          </div>
        </div>
        <div class="field">
          <label>Name</label>
          <input type="text" name="name" value="${escapeHtml(member.name)}" required />
        </div>
        <div class="field">
          <label>Role / Title</label>
          <input type="text" name="role" value="${escapeHtml(member.role)}" required />
        </div>
        <div class="field">
          <label>Badge</label>
          <input type="text" name="badge" value="${escapeHtml(member.badge || '')}" />
        </div>
        <div class="cms-card-actions">
          <button type="submit" class="btn-primary btn-sm">Save Member</button>
          <button type="button" class="btn-danger btn-sm" data-delete-crew="${escapeHtml(member.id)}">Delete</button>
        </div>
      </form>
    `).join('');
    updateKpiCounts();
  }

  document.getElementById('addCrewForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const item = {
      id: `crew-${Date.now().toString(36)}`,
      name: document.getElementById('newCrewName').value.trim(),
      role: document.getElementById('newCrewRole').value.trim(),
      badge: document.getElementById('newCrewBadge').value.trim() || 'Production Team',
      image: document.getElementById('newCrewImage').value.trim() || 'assets/img/optimized/daniel.jpg'
    };
    crewData.push(item);
    await window.HOSCms.saveSection('crew', crewData);
    document.getElementById('newCrewName').value = '';
    document.getElementById('newCrewRole').value = '';
    const f = document.getElementById('newCrewFile');
    if (f) f.value = '';
    await renderCrewEditor();
    showToast('crewToast', `Added "${item.name}" — live on About page now.`);
  });

  document.getElementById('aboutStoryForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = document.getElementById('aboutStoryText').value;
    const paragraphs = raw.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    await window.HOSCms.saveSection('aboutStory', paragraphs);
    showToast('crewToast', 'About Story text saved and synced to About page.');
  });

  document.getElementById('resetCrewBtn')?.addEventListener('click', async () => {
    await window.HOSCms.resetSection('crew');
    await window.HOSCms.resetSection('aboutStory');
    await renderCrewEditor();
    showToast('crewToast', 'Restored default About Story & Production Team.');
  });

  // --- SERVICES CMS ---
  async function renderServicesEditor() {
    if (!window.HOSCms) return;
    servicesData = await window.HOSCms.getSection('services');
    const list = document.getElementById('servicesEditorList');
    if (!list) return;
    list.innerHTML = servicesData.map((srv) => `
      <form class="cms-card" data-service-id="${escapeHtml(srv.id)}">
        <div class="cms-media-row">
          <img src="${escapeHtml(srv.image)}" alt="${escapeHtml(srv.title)}" class="cms-thumb" />
          <div class="cms-upload-actions">
            <label class="btn-outline btn-sm" style="align-self:flex-start;">
              Upload Image
              <input type="file" accept="image/*" class="cms-file-input" hidden />
            </label>
            <input type="text" name="image" value="${escapeHtml(srv.image)}" placeholder="Image URL or uploaded data" required />
          </div>
        </div>
        <div class="field">
          <label>Tag</label>
          <input type="text" name="tag" value="${escapeHtml(srv.tag || '')}" />
        </div>
        <div class="field">
          <label>Service Title</label>
          <input type="text" name="title" value="${escapeHtml(srv.title)}" required />
        </div>
        <div class="field">
          <label>Description</label>
          <textarea name="description" rows="3" required>${escapeHtml(srv.description)}</textarea>
        </div>
        <div class="cms-card-actions">
          <button type="submit" class="btn-primary btn-sm">Save Service</button>
          <button type="button" class="btn-danger btn-sm" data-delete-service="${escapeHtml(srv.id)}">Delete</button>
        </div>
      </form>
    `).join('');
    updateKpiCounts();
  }

  document.getElementById('addServiceForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const item = {
      id: `srv-${Date.now().toString(36)}`,
      tag: document.getElementById('newServiceTag').value.trim() || `${String(servicesData.length + 1).padStart(2, '0')} · SERVICE`,
      title: document.getElementById('newServiceTitle').value.trim(),
      description: document.getElementById('newServiceDesc').value.trim(),
      image: document.getElementById('newServiceImage').value.trim() || 'assets/img/optimized/event-sound.jpg'
    };
    servicesData.push(item);
    await window.HOSCms.saveSection('services', servicesData);
    document.getElementById('newServiceTag').value = '';
    document.getElementById('newServiceTitle').value = '';
    document.getElementById('newServiceDesc').value = '';
    const f = document.getElementById('newServiceFile');
    if (f) f.value = '';
    await renderServicesEditor();
    showToast('servicesToast', `Added and saved "${item.title}" — live on Services page now.`);
  });

  document.getElementById('resetServicesBtn')?.addEventListener('click', async () => {
    await window.HOSCms.resetSection('services');
    await renderServicesEditor();
    showToast('servicesToast', 'Restored default Services.');
  });

  // --- PORTFOLIO CMS ---
  function getPortfolioThumb(item) {
    if (item.mediaType === 'youtube') {
      const id = window.HOSCms.extractYouTubeId(item.mediaSrc);
      return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
    }
    if (item.mediaType === 'video') {
      return 'assets/img/optimized/event-sound.jpg';
    }
    return item.mediaSrc;
  }

  async function renderPortfolioEditor() {
    if (!window.HOSCms) return;
    portfolioData = await window.HOSCms.getSection('portfolio');
    const list = document.getElementById('portfolioEditorList');
    if (!list) return;
    list.innerHTML = portfolioData.map((item) => `
      <form class="cms-card" data-portfolio-id="${escapeHtml(item.id)}">
        <div class="cms-media-row">
          <img src="${escapeHtml(getPortfolioThumb(item))}" alt="${escapeHtml(item.title)}" class="cms-thumb" />
          <div class="cms-upload-actions">
            <label class="btn-outline btn-sm" style="align-self:flex-start;">
              Upload Image
              <input type="file" accept="image/*" class="cms-file-input" hidden />
            </label>
            <input type="text" name="mediaSrc" value="${escapeHtml(item.mediaSrc)}" placeholder="Image, YouTube ID/URL, or Video URL" required />
          </div>
        </div>
        <div class="cms-two-col">
          <div class="field">
            <label>Section</label>
            <select name="category">
              <option value="featured" ${item.category === 'featured' ? 'selected' : ''}>01 · Featured</option>
              <option value="photography" ${item.category === 'photography' ? 'selected' : ''}>02 · Photography</option>
              <option value="graphics" ${item.category === 'graphics' ? 'selected' : ''}>03 · Graphics</option>
              <option value="productions" ${item.category === 'productions' ? 'selected' : ''}>04 · Productions</option>
              <option value="video" ${item.category === 'video' ? 'selected' : ''}>05 · Video</option>
            </select>
          </div>
          <div class="field">
            <label>Media Type</label>
            <select name="mediaType">
              <option value="image" ${item.mediaType === 'image' ? 'selected' : ''}>Image</option>
              <option value="youtube" ${item.mediaType === 'youtube' ? 'selected' : ''}>YouTube</option>
              <option value="video" ${item.mediaType === 'video' ? 'selected' : ''}>Video URL</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>Project Title</label>
          <input type="text" name="title" value="${escapeHtml(item.title)}" required />
        </div>
        <div class="field">
          <label>Description / Subtitle</label>
          <input type="text" name="meta" value="${escapeHtml(item.meta)}" required />
        </div>
        <label class="checkbox-row">
          <input type="checkbox" name="portrait" ${item.portrait ? 'checked' : ''} />
          Portrait 9:16 frame
        </label>
        <div class="cms-card-actions">
          <button type="submit" class="btn-primary btn-sm">Save Project</button>
          <button type="button" class="btn-danger btn-sm" data-delete-portfolio="${escapeHtml(item.id)}">Delete</button>
        </div>
      </form>
    `).join('');
    updateKpiCounts();
  }

  document.getElementById('addPortfolioForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const mediaType = document.getElementById('newPfType').value;
    let src = document.getElementById('newPfSrc').value.trim();
    if (mediaType === 'youtube') src = window.HOSCms.extractYouTubeId(src);

    const item = {
      id: `pf-${Date.now().toString(36)}`,
      category: document.getElementById('newPfCategory').value,
      mediaType,
      mediaSrc: src,
      title: document.getElementById('newPfTitle').value.trim(),
      meta: document.getElementById('newPfMeta').value.trim(),
      portrait: document.getElementById('newPfPortrait').checked
    };
    portfolioData.unshift(item);
    await window.HOSCms.saveSection('portfolio', portfolioData);
    document.getElementById('newPfTitle').value = '';
    document.getElementById('newPfMeta').value = '';
    const f = document.getElementById('newPfFile');
    if (f) f.value = '';
    await renderPortfolioEditor();
    showToast('portfolioToast', `Added and saved "${item.title}" — live on Portfolio page now.`);
  });

  document.getElementById('resetPortfolioBtn')?.addEventListener('click', async () => {
    await window.HOSCms.resetSection('portfolio');
    await renderPortfolioEditor();
    showToast('portfolioToast', 'Restored default Portfolio items.');
  });

  // Delegated file upload + save + delete handlers across Crew, Services & Portfolio cards
  document.addEventListener('change', async (e) => {
    const fileInput = e.target.closest('.cms-file-input');
    if (!fileInput || !window.HOSCms) return;
    const file = fileInput.files && fileInput.files[0];
    const card = fileInput.closest('.cms-card');
    if (!file || !card) return;
    const dataUrl = await window.HOSCms.compressImageFile(file);
    const thumb = card.querySelector('.cms-thumb');
    const urlField = card.querySelector('input[name="image"], input[name="mediaSrc"]');
    const typeSelect = card.querySelector('select[name="mediaType"]');
    if (thumb) thumb.src = dataUrl;
    if (urlField) urlField.value = dataUrl;
    if (typeSelect) typeSelect.value = 'image';
  });

  document.addEventListener('submit', async (e) => {
    const crewForm = e.target.closest('form[data-crew-id]');
    if (crewForm) {
      e.preventDefault();
      const id = crewForm.dataset.crewId;
      crewData = crewData.map((m) => m.id === id ? {
        ...m,
        image: crewForm.querySelector('[name="image"]').value.trim(),
        name: crewForm.querySelector('[name="name"]').value.trim(),
        role: crewForm.querySelector('[name="role"]').value.trim(),
        badge: crewForm.querySelector('[name="badge"]').value.trim() || 'Production Team'
      } : m);
      await window.HOSCms.saveSection('crew', crewData);
      await renderCrewEditor();
      showToast('crewToast', 'Team member changes saved.');
      return;
    }

    const srvForm = e.target.closest('form[data-service-id]');
    if (srvForm) {
      e.preventDefault();
      const id = srvForm.dataset.serviceId;
      servicesData = servicesData.map((s) => s.id === id ? {
        ...s,
        image: srvForm.querySelector('[name="image"]').value.trim(),
        tag: srvForm.querySelector('[name="tag"]').value.trim(),
        title: srvForm.querySelector('[name="title"]').value.trim(),
        description: srvForm.querySelector('[name="description"]').value.trim()
      } : s);
      await window.HOSCms.saveSection('services', servicesData);
      await renderServicesEditor();
      showToast('servicesToast', 'Service changes saved.');
      return;
    }

    const pfForm = e.target.closest('form[data-portfolio-id]');
    if (pfForm) {
      e.preventDefault();
      const id = pfForm.dataset.portfolioId;
      const mediaType = pfForm.querySelector('[name="mediaType"]').value;
      let mediaSrc = pfForm.querySelector('[name="mediaSrc"]').value.trim();
      if (mediaType === 'youtube') mediaSrc = window.HOSCms.extractYouTubeId(mediaSrc);

      portfolioData = portfolioData.map((p) => p.id === id ? {
        ...p,
        category: pfForm.querySelector('[name="category"]').value,
        mediaType,
        mediaSrc,
        title: pfForm.querySelector('[name="title"]').value.trim(),
        meta: pfForm.querySelector('[name="meta"]').value.trim(),
        portrait: pfForm.querySelector('[name="portrait"]').checked
      } : p);
      await window.HOSCms.saveSection('portfolio', portfolioData);
      await renderPortfolioEditor();
      showToast('portfolioToast', 'Portfolio project saved.');
    }
  });

  // Inquiries manager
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

  document.addEventListener('click', async (e) => {
    const delCrew = e.target.closest('[data-delete-crew]');
    if (delCrew) {
      const id = delCrew.dataset.deleteCrew;
      crewData = crewData.filter((m) => m.id !== id);
      await window.HOSCms.saveSection('crew', crewData);
      await renderCrewEditor();
      showToast('crewToast', 'Team member deleted.');
      return;
    }

    const delSrv = e.target.closest('[data-delete-service]');
    if (delSrv) {
      const id = delSrv.dataset.deleteService;
      servicesData = servicesData.filter((s) => s.id !== id);
      await window.HOSCms.saveSection('services', servicesData);
      await renderServicesEditor();
      showToast('servicesToast', 'Service deleted.');
      return;
    }

    const delPf = e.target.closest('[data-delete-portfolio]');
    if (delPf) {
      const id = delPf.dataset.deletePortfolio;
      portfolioData = portfolioData.filter((p) => p.id !== id);
      await window.HOSCms.saveSection('portfolio', portfolioData);
      await renderPortfolioEditor();
      showToast('portfolioToast', 'Portfolio item deleted.');
      return;
    }

    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    const list = getInquiries();
    if (action === 'toggle-status') {
      saveInquiries(list.map((item) => item.id === id ? { ...item, status: item.status === 'Reviewed' ? 'New' : 'Reviewed' } : item));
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

  // Update Admin Credentials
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
      const verifyDigest = await deriveCredDigest(stored.salt, stored.username, currentPw, stored.iterations || DEFAULT_ITERATIONS);
      if (!timingSafeEqualHex(verifyDigest, stored.digest)) {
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

      const saltBytes = new Uint8Array(16);
      crypto.getRandomValues(saltBytes);
      const newSalt = Array.from(saltBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
      const newDigest = await deriveCredDigest(newSalt, newUser, newPw, DEFAULT_ITERATIONS);
      localStorage.setItem(CRED_KEY, JSON.stringify({
        alg: 'PBKDF2-SHA256',
        iterations: DEFAULT_ITERATIONS,
        salt: newSalt,
        username: newUser,
        digest: newDigest
      }));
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

  async function renderDashboard() {
    syncStudioStatus();
    renderInquiries();
    await Promise.all([renderCrewEditor(), renderServicesEditor(), renderPortfolioEditor()]);
  }

  // Real-time sync when contact.html submits a new inquiry in another tab
  window.addEventListener('storage', (e) => {
    if (e.key === INQUIRIES_KEY) renderInquiries();
  });

  if (hasValidSession()) {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      unlockDashboard(s.user);
    } catch (_) {}
  }
})();
