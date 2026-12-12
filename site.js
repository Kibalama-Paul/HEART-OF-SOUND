// Heart of Sound Pro.Co — Theme, Navigation, Scroll Animations & Interactive Helpers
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

  // Staggered scroll reveal
  const revealEls = document.querySelectorAll('.scroll-reveal');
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
    }, 550);
  } else {
    revealEls.forEach((el) => el.classList.add('visible'));
  }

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

  // Tap-to-flip support on About team cards
  document.querySelectorAll('.flip-card').forEach((card) => {
    card.addEventListener('click', () => {
      card.classList.toggle('is-flipped');
    });
  });

  // Portfolio category filter
  const filterButtons = document.querySelectorAll('[data-filter]');
  const sections = document.querySelectorAll('.portfolio-section[data-category]');
  if (filterButtons.length && sections.length) {
    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.filter;
        filterButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        sections.forEach((sec) => {
          sec.style.display = target === 'all' || sec.dataset.category === target ? 'flex' : 'none';
        });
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

  // Click-to-play YouTube facade on portfolio cards
  document.querySelectorAll('.yt-facade[data-youtube-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.youtubeId;
      const title = btn.dataset.title || 'Heart of Sound video';
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
      iframe.title = title;
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allowFullscreen = true;
      btn.replaceWith(iframe);
    });
  });
})();
