// Heart of Sound Pro.Co — Shared CMS Store (IndexedDB + Default Seed Data)
(() => {
  const DB_NAME = 'hos-cms-db';
  const DB_VERSION = 1;
  const STORE_NAME = 'content';
  const SYNC_CHANNEL = 'hos-cms-sync';
  const SYNC_STORAGE_KEY = 'hos-cms-sync-ts';
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel(SYNC_CHANNEL) : null;

  const DEFAULT_DATA = {
    aboutStory: [
      'Heart Of Sound Production Company is a creative media house based in Uganda, dedicated to telling powerful stories through sound and film. We exist to capture moments that matter — music, culture, faith, and human expression — with excellence, intention, and emotional depth.',
      'We believe great storytelling begins with listening. That’s why sound is at the heart of everything we do. From live music sessions and worship moments to documentaries and brand stories, we focus on clarity, authenticity, and cinematic quality that connects deeply with audiences.',
      'Our work is guided by simplicity, consistency, and purpose. Rather than overproduction, we pursue honest visuals, clean sound, and meaningful narratives that reflect the true essence of every story we tell.',
      'At Heart Of Sound, we don’t just create content — we create experiences that resonate, inspire, and endure.'
    ],
    crew: [
      {
        id: 'crew-1',
        name: 'MWESIGWA DANIEL KALETTE',
        role: 'Sound Engineer & Producer',
        badge: 'Audio Production',
        image: 'assets/img/optimized/daniel.jpg'
      },
      {
        id: 'crew-2',
        name: 'MULINDWA KEVIN',
        role: 'Filmmaker & Motion Image Colorist',
        badge: 'Film & Color',
        image: 'assets/img/optimized/kevin.jpg'
      },
      {
        id: 'crew-3',
        name: 'KIBALAMA PAUL',
        role: 'Photography & Graphics Editor',
        badge: 'Visuals & Design',
        image: 'assets/img/optimized/paul.jpg'
      },
      {
        id: 'crew-4',
        name: 'MASEREKA COLLINS',
        role: 'Graphics Editor',
        badge: 'Brand & Graphics',
        image: 'assets/img/optimized/paul.jpg'
      }
    ],
    services: [
      {
        id: 'srv-1',
        tag: '01 · ACOUSTICS',
        title: 'Custom Studio Design',
        description: 'Create a tailored, luxurious acoustic environment with our expert design team.',
        image: 'vid images/WhatsApp Image 2026-02-23 at 12.36.00 (1).jpeg'
      },
      {
        id: 'srv-2',
        tag: '02 · ENGINEERING',
        title: 'Audio Equipment Setup',
        description: 'High-end installation and calibration of premium sound systems.',
        image: 'vid images/WhatsApp Image 2026-02-23 at 12.36.00.jpeg'
      },
      {
        id: 'srv-3',
        tag: '03 · LIVE EVENTS',
        title: 'Event Sound Solutions',
        description: 'Luxury sound installation for events, venues, and performances.',
        image: 'assets/img/optimized/event-sound.jpg'
      },
      {
        id: 'srv-4',
        tag: '04 · BESPOKE',
        title: 'Product Customization',
        description: 'Design and develop bespoke audio products tailored to your needs.',
        image: 'Gemini_Generated_Image_xeglq6xeglq6xegl.jpg'
      }
    ],
    portfolio: [
      {
        id: 'pf-1',
        category: 'featured',
        mediaType: 'youtube',
        mediaSrc: 'dZbjLi6NxJw',
        title: 'Music Video Shoot',
        meta: 'Full audio-visual production & direction',
        portrait: false
      },
      {
        id: 'pf-2',
        category: 'featured',
        mediaType: 'image',
        mediaSrc: 'vid images/WhatsApp Image 2026-02-23 at 12.36.00.jpeg',
        title: 'Behind the Scenes: Recording',
        meta: 'Studio tracking & acoustic session',
        portrait: false
      },
      {
        id: 'pf-3',
        category: 'photography',
        mediaType: 'image',
        mediaSrc: 'https://res.cloudinary.com/dirfcqs1f/image/upload/v1760490775/IMG_7904_wuzrio.jpg',
        title: 'Portrait Session',
        meta: 'Editorial studio lighting & retouching',
        portrait: false
      },
      {
        id: 'pf-4',
        category: 'photography',
        mediaType: 'image',
        mediaSrc: 'https://res.cloudinary.com/dirfcqs1f/image/upload/v1748599947/IMG_7081_yyoc4x.jpg',
        title: 'Landscape Shots',
        meta: 'On-location visual storytelling',
        portrait: false
      },
      {
        id: 'pf-5',
        category: 'graphics',
        mediaType: 'image',
        mediaSrc: 'https://res.cloudinary.com/dirfcqs1f/image/upload/v1748599962/poster_oyussg.jpg',
        title: 'Logo Design',
        meta: 'Visual identity & mark exploration',
        portrait: false
      },
      {
        id: 'pf-6',
        category: 'graphics',
        mediaType: 'image',
        mediaSrc: 'https://res.cloudinary.com/dirfcqs1f/image/upload/v1748599962/poster_oyussg.jpg',
        title: 'Poster Artwork',
        meta: 'Event & release campaign graphics',
        portrait: false
      },
      {
        id: 'pf-7',
        category: 'productions',
        mediaType: 'youtube',
        mediaSrc: 'dZbjLi6NxJw',
        title: 'Music Video Shoot',
        meta: 'Cinematography, grading & sound mix',
        portrait: false
      },
      {
        id: 'pf-8',
        category: 'productions',
        mediaType: 'video',
        mediaSrc: 'assets/media/studio-reel.mp4',
        title: 'Behind the Scenes: Studio Reel',
        meta: 'Live production & studio atmosphere',
        portrait: false
      },
      {
        id: 'pf-9',
        category: 'video',
        mediaType: 'youtube',
        mediaSrc: 'dZbjLi6NxJw',
        title: 'Landscape Video',
        meta: 'Widescreen 16:9 cinema format',
        portrait: false
      },
      {
        id: 'pf-10',
        category: 'video',
        mediaType: 'video',
        mediaSrc: 'https://res.cloudinary.com/dirfcqs1f/video/upload/v1762193474/paulo_fdm1ai.mp4',
        title: 'Portrait Video',
        meta: 'Vertical 9:16 social & reel cut',
        portrait: true
      }
    ]
  };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function getSection(key) {
    try {
      const db = await openDB();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          resolve(req.result !== undefined ? req.result : clone(DEFAULT_DATA[key]));
        };
        req.onerror = () => resolve(clone(DEFAULT_DATA[key]));
        tx.oncomplete = () => db.close();
      });
    } catch (_) {
      try {
        const raw = localStorage.getItem(`hos-cms-${key}`);
        return raw ? JSON.parse(raw) : clone(DEFAULT_DATA[key]);
      } catch (__) {
        return clone(DEFAULT_DATA[key]);
      }
    }
  }

  function broadcastUpdate(key) {
    const payload = { key, ts: Date.now() };
    if (channel) {
      try {
        channel.postMessage(payload);
      } catch (_) {}
    }
    try {
      localStorage.setItem(SYNC_STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  async function saveSection(key, value) {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(value, key);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      });
    } catch (_) {
      localStorage.setItem(`hos-cms-${key}`, JSON.stringify(value));
    }
    broadcastUpdate(key);
  }

  function subscribe(callback) {
    if (typeof callback !== 'function') return;
    if (channel) {
      channel.addEventListener('message', (e) => {
        if (e.data && e.data.key) callback(e.data.key);
      });
    }
    window.addEventListener('storage', (e) => {
      if (e.key === SYNC_STORAGE_KEY && e.newValue) {
        try {
          const data = JSON.parse(e.newValue);
          if (data && data.key) callback(data.key);
        } catch (_) {
          callback(null);
        }
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') callback(null);
    });
    window.addEventListener('focus', () => callback(null));
  }

  async function resetSection(key) {
    const fresh = clone(DEFAULT_DATA[key]);
    await saveSection(key, fresh);
    return fresh;
  }

  function compressImageFile(file, maxDim = 1100, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function extractYouTubeId(input) {
    const val = String(input || '').trim();
    if (!val) return '';
    const m = val.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : val;
  }

  window.HOSCms = {
    defaults: clone(DEFAULT_DATA),
    getSection,
    saveSection,
    resetSection,
    subscribe,
    compressImageFile,
    extractYouTubeId
  };
})();
