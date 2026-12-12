// Heart of Sound Pro.Co — Theme, Navigation, Scroll Animations, CMS Hydration & Interactive Helpers
(() => {
  const root = document.documentElement;
  const THEME_KEY = 'hos-theme';

  function applyTheme(theme) {
    if (theme === 'light') {
      root.setAttribute('data-theme', 'light');
    } else {
      root.removeAttribute('data-theme');
    }
    const toggleBtn = document.getElementById('themeToggle');
    if (toggleBtn) {
      const isLight = theme === 'light';
      toggleBtn.setAttribute('aria-pressed', String(isLight));
      const label = toggleBtn.querySelector('.theme-label');
      const sunIcon = toggleBtn.querySelector('.icon-sun');
      const moonIcon = toggleBtn.querySelector('.icon-moon');
      if (label) label.textContent = isLight ? 'Dark Mode' : 'Light Mode';
      if (sunIcon) sunIcon.style.display = isLight ? 'none' : 'block';
      if (moonIcon) moonIcon.style.display = isLight ? 'block' : 'none';
    }
  }

  applyTheme(localStorage.getItem(THEME_KEY) || 'dark');

  const themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });
  }

  // Scroll progress bar
  const progressBar = document.querySelector('.scroll-progress');
  if (progressBar) {
    const updateProgress = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
      progressBar.style.width = `${pct}%`;
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    updateProgress();
  }

  // Scroll reveal helper (works for initial + dynamically rendered nodes)
  function initScrollReveal(scope = document) {
    const revealEls = scope.querySelectorAll('.scroll-reveal');
    revealEls.forEach((el, idx) => {
      el.style.setProperty('--delay', `${(idx % 6) * 55}ms`);
    });
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.01, rootMargin: '120px 0px' });
      revealEls.forEach((el) => observer.observe(el));
      setTimeout(() => {
        revealEls.forEach((el) => el.classList.add('visible'));
      }, 450);
    } else {
      revealEls.forEach((el) => el.classList.add('visible'));
    }
  }

  initScrollReveal();

  // Mobile navigation toggle
  const navToggle = document.querySelector('.nav-toggle');
  const navLinks = document.querySelector('.nav-links');
  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const isOpen = navLinks.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  // Home "Explore More" toggle
  const exploreBtn = document.getElementById('exploreBtn');
  const menu = document.getElementById('menu');
  if (exploreBtn && menu) {
    exploreBtn.addEventListener('click', () => {
      const isOpen = menu.classList.toggle('show');
      exploreBtn.setAttribute('aria-expanded', String(isOpen));
    });
  }

  // Event delegation for tap-to-flip cards & click-to-play YouTube facades
  document.addEventListener('click', (e) => {
    const flipCard = e.target.closest('.flip-card');
    if (flipCard) {
      flipCard.classList.toggle('is-flipped');
    }

    const ytBtn = e.target.closest('.yt-facade[data-youtube-id]');
    if (ytBtn) {
      const id = ytBtn.dataset.youtubeId;
      const title = ytBtn.dataset.title || 'Heart of Sound video';
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
      iframe.title = title;
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allowFullscreen = true;
      ytBtn.replaceWith(iframe);
    }
  });

  // Portfolio category filter
  let activePortfolioFilter = 'all';
  function applyPortfolioFilter(target) {
    activePortfolioFilter = target;
    document.querySelectorAll('.portfolio-section[data-category]').forEach((sec) => {
      sec.style.display = target === 'all' || sec.dataset.category === target ? 'flex' : 'none';
    });
  }

  const filterButtons = document.querySelectorAll('[data-filter]');
  if (filterButtons.length) {
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        filterButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        applyPortfolioFilter(btn.dataset.filter);
      });
    });
  }

  // Contact form client-side confirmation + Admin Inbox sync
  const contactForm = document.getElementById('contactForm');
  const formStatus = document.getElementById('formStatus');
  if (contactForm && formStatus) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = contactForm.querySelector('#name');
      const emailInput = contactForm.querySelector('#email');
      const serviceInput = contactForm.querySelector('#service');
      const messageInput = contactForm.querySelector('#message');
      const sender = nameInput && nameInput.value.trim() ? nameInput.value.trim() : 'there';

      try {
        const list = JSON.parse(localStorage.getItem('hos-inquiries') || '[]');
        list.unshift({
          id: Date.now().toString(36),
          name: sender,
          email: emailInput ? emailInput.value.trim() : '',
          service: serviceInput ? serviceInput.value : 'General',
          message: messageInput ? messageInput.value.trim() : '',
          status: 'New',
          createdAt: new Date().toISOString()
        });
        localStorage.setItem('hos-inquiries', JSON.stringify(list.slice(0, 50)));
      } catch (_) {}

      formStatus.textContent = `Thank you, ${sender}. Your message has been received by Heart of Sound Pro.Co — we will get back to you shortly.`;
      formStatus.classList.add('visible');
      contactForm.reset();
    });
  }

  // Escape HTML helper
  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  // Dynamic CMS hydration from Admin Dashboard updates
  async function hydrateCmsContent(targetKey = null) {
    if (!window.HOSCms) return;

    const storyPanel = document.getElementById('aboutStoryPanel');
    if (storyPanel && (!targetKey || targetKey === 'aboutStory')) {
      const paragraphs = await window.HOSCms.getSection('aboutStory');
      if (Array.isArray(paragraphs) && paragraphs.length) {
        storyPanel.innerHTML = paragraphs.map((p) => `<p>${esc(p)}</p>`).join('');
      }
    }

    const crewGrid = document.getElementById('crewCardsGrid');
    if (crewGrid && (!targetKey || targetKey === 'crew')) {
      const crew = await window.HOSCms.getSection('crew');
      crewGrid.innerHTML = crew.map((member) => `
        <div class="flip-card scroll-reveal visible" tabindex="0">
          <div class="flip-card-inner">
            <div class="flip-card-front">
              <img src="${esc(member.image)}" alt="${esc(member.name)}" loading="lazy" decoding="async" />
              <div class="flip-card-caption">
                <strong>${esc(member.name)}</strong>
                <span>${esc(member.role)}</span>
              </div>
            </div>
            <div class="flip-card-back">
              <span class="role-badge mono">${esc(member.badge || 'Production Team')}</span>
              <h3>${esc(member.name)}</h3>
              <p>${esc(member.role)}</p>
            </div>
          </div>
        </div>
      `).join('');
    }

    const servicesGrid = document.getElementById('servicesGrid');
    if (servicesGrid && (!targetKey || targetKey === 'services')) {
      const services = await window.HOSCms.getSection('services');
      servicesGrid.innerHTML = services.map((srv, idx) => `
        <article class="card scroll-reveal visible">
          <img src="${esc(srv.image)}" alt="${esc(srv.title)}" loading="lazy" decoding="async" />
          <span class="card-index mono">${esc(srv.tag || `${String(idx + 1).padStart(2, '0')} · SERVICE`)}</span>
          <h3>${esc(srv.title)}</h3>
          <p>${esc(srv.description)}</p>
        </article>
      `).join('');
    }

    const portfolioWrap = document.getElementById('portfolioSectionsWrap');
    if (portfolioWrap && (!targetKey || targetKey === 'portfolio')) {
      const items = await window.HOSCms.getSection('portfolio');
      const categories = [
        { key: 'featured', num: '01 ·', label: 'Featured Projects' },
        { key: 'photography', num: '02 ·', label: 'Photography' },
        { key: 'graphics', num: '03 ·', label: 'Graphics' },
        { key: 'productions', num: '04 ·', label: 'Productions' },
        { key: 'video', num: '05 ·', label: 'Video (Portrait & Landscape)' }
      ];

      portfolioWrap.innerHTML = categories.map((cat) => {
        const catItems = items.filter((item) => item.category === cat.key);
        if (!catItems.length) return '';
        const cardsHtml = catItems.map((item) => {
          let mediaHtml = '';
          if (item.mediaType === 'youtube') {
            const ytId = window.HOSCms.extractYouTubeId(item.mediaSrc);
            mediaHtml = `
              <button type="button" class="yt-facade" data-youtube-id="${esc(ytId)}" data-title="${esc(item.title)}" aria-label="Play ${esc(item.title)}">
                <img src="https://i.ytimg.com/vi/${esc(ytId)}/hqdefault.jpg" alt="${esc(item.title)} thumbnail" loading="lazy" decoding="async" />
                <span class="yt-play-btn" aria-hidden="true">&#9654;</span>
              </button>
            `;
          } else if (item.mediaType === 'video') {
            mediaHtml = `
              <video controls ${item.portrait ? '' : 'muted loop '}playsinline preload="metadata">
                <source src="${esc(item.mediaSrc)}" />
              </video>
            `;
          } else {
            mediaHtml = `<img src="${esc(item.mediaSrc)}" alt="${esc(item.title)}" loading="lazy" decoding="async" />`;
          }
          return `
            <article class="project-card scroll-reveal visible">
              <div class="project-media${item.portrait ? ' portrait' : ''}">
                ${mediaHtml}
              </div>
              <h3>${esc(item.title)}</h3>
              <p class="project-meta">${esc(item.meta)}</p>
            </article>
          `;
        }).join('');

        return `
          <section id="sec-${cat.key}" class="portfolio-section" data-category="${cat.key}">
            <h2><span class="mono">${cat.num}</span> ${cat.label}</h2>
            <div class="section-content">${cardsHtml}</div>
          </section>
        `;
      }).join('');

      applyPortfolioFilter(activePortfolioFilter);
    }
  }

  hydrateCmsContent();
  if (window.HOSCms && typeof window.HOSCms.subscribe === 'function') {
    window.HOSCms.subscribe((key) => hydrateCmsContent(key));
  }

  // Ensure background studio video plays smoothly when permitted
  const bgVideo = document.querySelector('.video-background video');
  if (bgVideo) {
    bgVideo.muted = true;
    const p = bgVideo.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  // Register Service Worker for Android/Desktop PWA installability
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Install App (Android native prompt + iOS Safari Add to Home Screen modal)
  let deferredPrompt = null;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(navigator.userAgent);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });

  function ensureInstallModal() {
    let backdrop = document.getElementById('installModalBackdrop');
    if (backdrop) return backdrop;

    backdrop = document.createElement('div');
    backdrop.id = 'installModalBackdrop';
    backdrop.className = 'install-modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'installModalTitle');
    backdrop.innerHTML = `
      <div class="install-modal">
        <div class="install-modal-head">
          <div class="install-modal-brand">
            <img src="assets/img/icon-192.png" alt="Heart of Sound App Icon" />
            <div>
              <h3 id="installModalTitle" style="font-size:1.1rem;">Install Heart of Sound</h3>
              <span class="mono" style="font-size:0.74rem; color:var(--muted);">Android &amp; iOS Web App</span>
            </div>
          </div>
          <button type="button" class="install-close-btn" id="closeInstallModal" aria-label="Close">Close</button>
        </div>
        <div class="install-steps-box${isAndroid || !isIOS ? ' active-os' : ''}">
          <h4>Android (Chrome / Edge / Samsung Internet)</h4>
          <ol>
            <li>Tap <strong>Install Now</strong> below if prompted, or open your browser <strong>&#8942;</strong> menu.</li>
            <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
            <li>Confirm <strong>Install</strong> to add Heart of Sound to your apps.</li>
          </ol>
          <button type="button" class="btn-primary install-pill" id="triggerNativeInstall" style="align-self:flex-start; display:none;">Install Now</button>
        </div>
        <div class="install-steps-box${isIOS ? ' active-os' : ''}">
          <h4>iPhone &amp; iPad (iOS Safari)</h4>
          <ol>
            <li>Open this site in <strong>Safari</strong> and tap the <strong>Share</strong> icon (square with upward arrow).</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong> in the top-right corner.</li>
          </ol>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.id === 'closeInstallModal') {
        backdrop.classList.remove('open');
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') backdrop.classList.remove('open');
    });

    const nativeBtn = backdrop.querySelector('#triggerNativeInstall');
    if (nativeBtn) {
      nativeBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        backdrop.classList.remove('open');
      });
    }
    return backdrop;
  }

  document.addEventListener('click', async (e) => {
    const installBtn = e.target.closest('[data-install-app]');
    if (!installBtn) return;

    if (deferredPrompt) {
      deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (res && res.outcome === 'accepted') return;
    }

    const backdrop = ensureInstallModal();
    const nativeBtn = backdrop.querySelector('#triggerNativeInstall');
    if (nativeBtn) nativeBtn.style.display = deferredPrompt ? 'inline-flex' : 'none';
    backdrop.classList.add('open');
  });
})();
