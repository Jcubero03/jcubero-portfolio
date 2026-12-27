/* ==========================================================================
   JCubero Photography — Motor de Galerías para Clientes
   Soporta Google Drive (vía Apps Script) + Modo Demo con fotos reales.
   ========================================================================== */
(() => {
  'use strict';

  const CFG = window.JCUBERO_GALLERY_CONFIG || {};
  const BRAND = CFG.brand || {};
  const DEFAULTS = CFG.defaults || {};

  // Permitir configurar la URL de Apps Script también desde Admin (localStorage)
  const storedApiUrl = (() => {
    try { return localStorage.getItem('jcubero_gal_api_url') || ''; } catch { return ''; }
  })();
  const API_URL = (CFG.APPS_SCRIPT_URL || storedApiUrl || '').trim();

  // Estado
  const params = new URLSearchParams(window.location.search);
  const slug = (params.get('g') || '').trim().toLowerCase();
  const requestedView = (params.get('view') || '').trim().toLowerCase();
  const isPreview = params.get('preview') === '1';
  const state = {
    slug: slug,
    meta: null,
    photos: [],
    view: 'grid',
    favOnly: false,
    favs: new Set(),
    pin: '',
    bookSpread: 0,
    lbIndex: 0,
    lbOpen: false,
    slideTimer: null,
    slideRAF: null
  };

  // Iconos SVG reutilizables
  const SVG = {
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="20 6 9 17 4 12"/></svg>',
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.86 19.86 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.86 19.86 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22 6 12 13 2 6"/></svg>',
    ig: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.8" fill="currentColor"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function showScreen(name) {
    $('screenLoading').hidden = name !== 'loading';
    $('screenPortal').hidden = name !== 'portal';
    $('screenPin').hidden = name !== 'pin';
    $('screenStatus').hidden = name !== 'status';
    $('galleryApp').hidden = name !== 'gallery';
    const header = $('galHeader');
    if (name !== 'gallery') header.classList.add('is-solid');
    else header.classList.remove('is-solid');
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2600);
  }

  function formatDateEs(dateStr) {
    if (!dateStr) return '';
    const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return dateStr;
    const months = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return `${Number(m[3])} de ${months[Number(m[2]) - 1]} de ${m[1]}`;
  }

  function daysUntil(dateStr) {
    if (!dateStr) return null;
    const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const target = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    return Math.round((target - today) / 86400000);
  }

  function renderContacts(container) {
    if (!container) return;
    container.innerHTML = `
      <a class="contact-item" href="https://wa.me/${esc(BRAND.whatsappNumber || '50688311059')}" target="_blank" rel="noopener">
        ${SVG.phone}<span>${esc(BRAND.phoneDisplay || '+506 8831-1059')}</span>
      </a>
      <a class="contact-item" href="mailto:${esc(BRAND.email || 'jcuberophotography@gmail.com')}">
        ${SVG.mail}<span>${esc(BRAND.email || 'jcuberophotography@gmail.com')}</span>
      </a>
      <a class="contact-item" href="${esc(BRAND.instagramUrl || 'https://www.instagram.com/jcubero_photography/')}" target="_blank" rel="noopener">
        ${SVG.ig}<span>${esc(BRAND.handle || '@jcubero_photography')}</span>
      </a>
      <a class="contact-item" href="${esc(BRAND.website || 'https://jcuberophotography.com/')}" target="_blank" rel="noopener">
        ${SVG.globe}<span>jcuberophotography.com</span>
      </a>
    `;
  }

  function imgFallbackAttr(photo) {
    if (!photo || !photo.fallback) return '';
    return `onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${esc(photo.fallback)}';}"`;
  }

  // Favoritas persistidas por galería en localStorage
  function loadFavs() {
    try {
      const raw = JSON.parse(localStorage.getItem(`jcubero_favs_${state.slug}`) || '[]');
      state.favs = new Set(Array.isArray(raw) ? raw : []);
    } catch {
      state.favs = new Set();
    }
  }
  function saveFavs() {
    try {
      localStorage.setItem(`jcubero_favs_${state.slug}`, JSON.stringify([...state.favs]));
    } catch {}
  }

  function visiblePhotos() {
    return state.favOnly ? state.photos.filter((p) => state.favs.has(p.id)) : state.photos;
  }

  // ── Carga de galería (API real de Google Apps Script o Demo) ──────────────
  async function loadGallery(pinAttempt) {
    const isDemoRequest = state.slug === 'demo' || state.slug === 'demo-pin' || state.slug === 'demo-expirada';

    // 1. Chequear galerías guardadas localmente desde Admin en Modo Demo
    if (!API_URL && !isDemoRequest) {
      const localList = getLocalDemoGalleries();
      const found = localList.find((g) => g.slug === state.slug);
      if (found) {
        return handleLocalGallery(found, pinAttempt);
      }
    }

    // 2. Modo demo integrado
    if (!API_URL || isDemoRequest) {
      const demos = CFG.demoGalleries || {};
      const entry = demos[state.slug] || demos.demo;
      if (!entry) {
        return renderStatus('NOT_FOUND', null, 'Esta galería no existe o el enlace es incorrecto.');
      }
      if (entry.expired) {
        return renderStatus('EXPIRED', entry.meta, 'El periodo de 6 meses en línea para esta galería finalizó.');
      }
      if (entry.pin && entry.pin !== String(pinAttempt || '').trim()) {
        const base = demos[entry.aliasOf] || demos.demo;
        return renderPinGate(
          { ...base.meta, slug: state.slug, title: 'Galería protegida (Demo PIN: 1234)', hasPin: true },
          pinAttempt ? 'El PIN no coincide. Para la demo prueba con 1234.' : ''
        );
      }
      const real = entry.aliasOf ? demos[entry.aliasOf] : entry;
      return mountGallery({ ...real.meta, slug: state.slug, isDemo: true }, real.photos);
    }

    // 3. Llamada real al backend Google Apps Script
    try {
      const url = new URL(API_URL);
      url.searchParams.set('action', 'get');
      url.searchParams.set('g', state.slug);
      if (pinAttempt) url.searchParams.set('pin', pinAttempt);

      const res = await fetch(url.toString(), { method: 'GET' });
      const data = await res.json();

      if (!data.ok) {
        if (data.code === 'PIN_REQUIRED' || data.code === 'PIN_INVALID') {
          return renderPinGate(data.meta || { title: 'Galería privada' }, data.code === 'PIN_INVALID' ? data.error : '');
        }
        return renderStatus(data.code || 'ERROR', data.meta || null, data.error || 'No se pudo cargar esta galería.');
      }
      return mountGallery(data.meta, data.photos || []);
    } catch (err) {
      console.error(err);
      return renderStatus('NETWORK', null, 'No pudimos conectar con Google Drive en este momento. Intenta recargar la página o contáctanos por WhatsApp.');
    }
  }

  function getLocalDemoGalleries() {
    try { return JSON.parse(localStorage.getItem('jcubero_demo_galleries') || '[]'); } catch { return []; }
  }

  function handleLocalGallery(g, pinAttempt) {
    const expired = g.expiresAt && daysUntil(g.expiresAt) < 0;
    if (g.status === 'paused') return renderStatus('PAUSED', g, 'Esta galería está temporalmente en pausa.');
    if (expired) return renderStatus('EXPIRED', g, 'El periodo de 6 meses en línea para esta galería finalizó.');
    if (g.pin && g.pin !== String(pinAttempt || '').trim()) {
      return renderPinGate(g, pinAttempt ? 'El PIN no coincide. Verifica el código enviado por WhatsApp.' : '');
    }
    const samplePhotos = (CFG.demoGalleries?.demo?.photos) || [];
    return mountGallery({ ...g, coverUrl: g.coverUrl || '../assets/galeria/hero.jpg', isDemo: true }, samplePhotos);
  }

  // ── Pantallas de estado y PIN ──────────────────────────────────────────────
  function renderPinGate(meta, errorMsg) {
    showScreen('pin');
    document.title = `${meta.title || 'Galería privada'} | JCubero Photography`;
    $('pinTitle').textContent = meta.title || 'Ingresa tu código';
    $('pinEyebrow').textContent = meta.category ? `${meta.category} · Galería privada` : 'Galería privada';
    $('pinError').textContent = errorMsg || '';
    if (meta.coverUrl) {
      $('pinBgImg').src = meta.coverUrl;
      $('pinBgImg').hidden = false;
    } else {
      $('pinBgImg').hidden = true;
    }
    renderContacts($('pinContacts'));
    $('pinInput').value = '';
    setTimeout(() => $('pinInput').focus(), 80);
  }

  function renderStatus(code, meta, message) {
    showScreen('status');
    const isExpired = code === 'EXPIRED';
    $('statusTitle').textContent = isExpired
      ? 'Galería expirada'
      : code === 'PAUSED'
        ? 'Galería en pausa'
        : code === 'NOT_FOUND'
          ? 'Galería no encontrada'
          : 'No disponible';
    $('statusEyebrow').textContent = meta?.title || 'JCubero Photography';
    $('statusText').textContent = isExpired
      ? `El acceso en línea para "${meta?.title || 'esta galería'}" venció${meta?.expiresAt ? ` el ${formatDateEs(meta.expiresAt)}` : ''}.`
      : message;
    $('statusFeeBox').hidden = !isExpired;
    if (meta?.coverUrl) {
      $('statusBgImg').src = meta.coverUrl;
      $('statusBgImg').hidden = false;
    } else {
      $('statusBgImg').hidden = true;
    }
    const waText = isExpired
      ? `Hola José, quiero reactivar la galería "${meta?.title || state.slug}" por ₡15,000 colones (6 meses más).`
      : `Hola José, tengo una consulta sobre la galería "${meta?.title || state.slug}".`;
    $('statusWaBtn').href = `https://wa.me/${BRAND.whatsappNumber || '50688311059'}?text=${encodeURIComponent(waText)}`;
    $('statusWaBtn').textContent = isExpired ? 'Reactivar por ₡15,000 (WhatsApp)' : 'Consultar por WhatsApp';
    renderContacts($('statusContacts'));
  }

  // ── Montar galería activa ──────────────────────────────────────────────────
  function mountGallery(meta, photos) {
    state.meta = meta;
    state.photos = photos;
    loadFavs();

    document.title = `${meta.title || 'Galería'} | JCubero Photography`;

    // Portada
    const coverImg = $('heroCoverImg');
    coverImg.src = meta.coverUrl || (photos[0]?.view || '../assets/galeria/hero.jpg');
    coverImg.alt = meta.title || 'Portada de la galería';
    coverImg.style.objectPosition = meta.coverPosition || 'center 28%';

    const eyebrowParts = [];
    if (meta.category) eyebrowParts.push(esc(meta.category));
    if (meta.eventDate) eyebrowParts.push(esc(formatDateEs(meta.eventDate)));
    eyebrowParts.push('JCubero Photography');
    $('heroEyebrow').innerHTML = eyebrowParts.join('<span class="dot"></span>');

    $('heroTitle').textContent = meta.title || 'Galería de fotografías';
    $('heroSubtitle').textContent = meta.subtitle || 'Revive cada momento y descarga tus fotografías favoritas.';

    // Meta row
    const dLeft = daysUntil(meta.expiresAt);
    const metaItems = [];
    metaItems.push(`<span class="hero-meta-item">${SVG.camera} ${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'}</span>`);
    if (meta.expiresAt) {
      const warn = dLeft !== null && dLeft <= 21;
      const label = dLeft !== null && dLeft >= 0
        ? `Disponible hasta el ${formatDateEs(meta.expiresAt)}${dLeft <= 30 ? ` (${dLeft} días)` : ''}`
        : `Disponible hasta el ${formatDateEs(meta.expiresAt)}`;
      metaItems.push(`<span class="hero-meta-item ${warn ? 'is-warning' : ''}">${SVG.clock} ${esc(label)}</span>`);
    }
    $('heroMetaRow').innerHTML = metaItems.join('');

    // Botón descargar álbum completo
    const folderBtn = $('btnHeroFolder');
    if (meta.allowFolderDownload && meta.allowDownload && meta.folderUrl) {
      folderBtn.href = meta.folderUrl;
      folderBtn.hidden = false;
    } else {
      folderBtn.hidden = true;
    }

    // Marca de agua
    $('galMain').classList.toggle('has-watermark', Boolean(meta.watermark));

    // Demo ribbon (oculta en vista de muestra pública desde el portafolio)
    $('demoBanner').hidden = !meta.isDemo || isPreview;
    const footerAdmin = $('footerAdminLink');
    if (footerAdmin) footerAdmin.hidden = isPreview;
    $('btnHeaderPolicies').hidden = false;

    // Vistas permitidas
    const allowed = Array.isArray(meta.allowedViews) && meta.allowedViews.length
      ? meta.allowedViews
      : ['grid', 'list', 'book'];
    document.querySelectorAll('.view-btn').forEach((btn) => {
      btn.hidden = !allowed.includes(btn.dataset.view);
    });
    if (requestedView && allowed.includes(requestedView)) {
      state.view = requestedView;
    } else {
      state.view = allowed.includes(meta.defaultView) ? meta.defaultView : allowed[0];
    }

    // Favoritas
    const favBtn = $('btnFilterFavs');
    favBtn.hidden = !meta.allowFavorites;
    updateFavUI();

    showScreen('gallery');
    renderView();

    // Mostrar modal de políticas al entrar si está activo y no aceptado antes
    if (meta.requirePolicies && !isPreview) {
      const key = `jcubero_pol_ok_${state.slug}`;
      let accepted = false;
      try { accepted = localStorage.getItem(key) === '1'; } catch {}
      if (!accepted) {
        openPoliciesModal(true);
      }
    }
    if (isPreview && requestedView === 'book') {
      setTimeout(() => $('galToolbarWrap').scrollIntoView({ behavior: 'smooth', block: 'start' }), 220);
    }
  }

  // ── Favoritas ──────────────────────────────────────────────────────────────
  function toggleFav(photoId) {
    if (!state.meta?.allowFavorites) return;
    if (state.favs.has(photoId)) {
      state.favs.delete(photoId);
      toast('Quitada de favoritas');
    } else {
      state.favs.add(photoId);
      toast('Agregada a tus favoritas ❤️');
    }
    saveFavs();
    updateFavUI();
    renderView();
  }

  function updateFavUI() {
    const count = state.favs.size;
    $('favCount').textContent = String(count);
    $('btnFilterFavs').classList.toggle('is-active', state.favOnly);
    $('btnSendFavs').hidden = !state.meta?.allowFavorites || count === 0;
  }

  function sendFavsWhatsApp() {
    const names = state.photos.filter((p) => state.favs.has(p.id)).map((p) => p.name);
    if (!names.length) return;
    const text = `Hola José! Estas son mis ${names.length} fotos favoritas de la galería "${state.meta?.title || state.slug}":\n\n` + names.join('\n');
    const url = `https://wa.me/${BRAND.whatsappNumber || '50688311059'}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener');
  }

  // ── Renderizado de vistas ──────────────────────────────────────────────────
  function renderView() {
    document.querySelectorAll('.view-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.view === state.view);
      btn.setAttribute('aria-selected', String(btn.dataset.view === state.view));
    });

    const container = $('galleryContent');
    const list = visiblePhotos();

    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state">
          ${SVG.heart}
          <h3>${state.favOnly ? 'Aún no has marcado favoritas' : 'Esta carpeta aún no tiene fotografías'}</h3>
          <p>${state.favOnly ? 'Toca el corazón en tus fotos preferidas para guardarlas aquí y enviárnoslas por WhatsApp.' : 'Asegúrate de haber compartido la carpeta de Drive como lector con el enlace.'}</p>
          ${state.favOnly ? '<div style="margin-top:18px;"><button type="button" class="btn btn-outline btn-sm" id="btnShowAllEmpty">Ver todas las fotos</button></div>' : ''}
        </div>
      `;
      const btn = $('btnShowAllEmpty');
      if (btn) btn.addEventListener('click', () => { state.favOnly = false; updateFavUI(); renderView(); });
      return;
    }

    if (state.view === 'list') return renderListView(container, list);
    if (state.view === 'book') return renderBookView(container, list);
    return renderGridView(container, list);
  }

  function renderGridView(container, list) {
    const canDl = Boolean(state.meta?.allowDownload);
    const canFav = Boolean(state.meta?.allowFavorites);
    container.innerHTML = `<div class="view-grid">${list.map((p, i) => {
      const isFav = state.favs.has(p.id);
      const num = String(i + 1).padStart(2, '0');
      return `
        <article class="photo-card ${isFav ? 'has-fav' : ''}" data-index="${i}">
          <div class="wm-wrap">
            <img src="${esc(p.thumb || p.view)}" alt="${esc(p.name)}" loading="lazy" decoding="async" ${imgFallbackAttr(p)} />
          </div>
          <div class="photo-overlay">
            <div class="photo-overlay-top">
              <span class="photo-idx">${num}</span>
              ${canFav ? `<button type="button" class="icon-btn ${isFav ? 'is-fav' : ''}" data-fav="${esc(p.id)}" aria-label="Favorita" title="Favorita">${SVG.heart}</button>` : '<span></span>'}
            </div>
            <div class="photo-overlay-bottom">
              <span class="photo-name">${esc(p.name)}</span>
              <div class="photo-actions">
                ${canFav ? `<button type="button" class="icon-btn mobile-only-fav ${isFav ? 'is-fav' : ''}" data-fav="${esc(p.id)}" aria-label="Favorita">${SVG.heart}</button>` : ''}
                ${canDl ? `<a class="icon-btn" href="${esc(p.download || p.view)}" target="_blank" rel="noopener" download="${esc(p.name)}" data-dl aria-label="Descargar ${esc(p.name)}" title="Descargar fotografía">${SVG.download}</a>` : ''}
              </div>
            </div>
          </div>
        </article>`;
    }).join('')}</div>`;

    // Ocultar segundo botón de fav en desktop para no duplicar
    const isTouch = window.matchMedia('(hover: none)').matches;
    container.querySelectorAll('.mobile-only-fav').forEach((el) => {
      if (!isTouch) el.style.display = 'none';
    });

    bindCardEvents(container);
  }

  function renderListView(container, list) {
    const canDl = Boolean(state.meta?.allowDownload);
    const canFav = Boolean(state.meta?.allowFavorites);
    container.innerHTML = `<div class="view-list">${list.map((p, i) => {
      const isFav = state.favs.has(p.id);
      const num = String(i + 1).padStart(2, '0');
      const total = String(list.length).padStart(2, '0');
      return `
        <article class="list-item">
          <div class="list-frame wm-wrap" data-index="${i}">
            <img src="${esc(p.view || p.thumb)}" alt="${esc(p.name)}" loading="lazy" decoding="async" ${imgFallbackAttr(p)} />
          </div>
          <div class="list-bar">
            <div class="list-meta">
              <span class="list-num">${num} / ${total}</span>
              <span class="list-title">${esc(p.name)}</span>
            </div>
            <div class="list-actions">
              ${canFav ? `<button type="button" class="icon-btn ${isFav ? 'is-fav' : ''}" data-fav="${esc(p.id)}" aria-label="Marcar favorita">${SVG.heart}</button>` : ''}
              ${canDl ? `<a class="btn btn-outline btn-sm" href="${esc(p.download || p.view)}" target="_blank" rel="noopener" download="${esc(p.name)}">${SVG.download} Descargar</a>` : ''}
            </div>
          </div>
        </article>`;
    }).join('')}</div>`;
    bindCardEvents(container);
  }

  // ── Modo Libro / Álbum (doble hoja desktop, individual móvil) ──────────────
  function getBookSpreads(list) {
    const isSingle = window.innerWidth < 768;
    const spreads = [];
    if (isSingle) {
      spreads.push({ type: 'cover' });
      list.forEach((p, i) => spreads.push({ type: 'single', photo: p, idx: i }));
      spreads.push({ type: 'back' });
    } else {
      spreads.push({ type: 'cover-spread', rightPhoto: list[0] });
      for (let i = 1; i < list.length; i += 2) {
        spreads.push({
          type: 'double',
          leftPhoto: list[i],
          leftIdx: i,
          rightPhoto: list[i + 1] || null,
          rightIdx: i + 1
        });
      }
      spreads.push({ type: 'back-spread' });
    }
    return { spreads, isSingle };
  }

  function renderBookPage(photo, idx, side) {
    if (!photo) {
      return `
        <div class="book-page book-page-${side} is-cover-dark">
          <div class="book-cover-frame">
            <img src="../assets/logo.png" alt="JCubero Photography" class="book-cover-logo" />
            <p class="book-cover-cat">Fin del álbum</p>
            <p class="book-cover-date">${esc(BRAND.handle || '@jcubero_photography')}</p>
            <a class="btn btn-gold btn-sm" href="https://wa.me/${esc(BRAND.whatsappNumber || '50688311059')}" target="_blank" rel="noopener">Contactar por WhatsApp</a>
          </div>
        </div>`;
    }
    const canDl = Boolean(state.meta?.allowDownload);
    const canFav = Boolean(state.meta?.allowFavorites);
    const isFav = state.favs.has(photo.id);
    return `
      <div class="book-page book-page-${side}">
        <div class="book-photo-box wm-wrap" data-index="${idx}">
          <img src="${esc(photo.view || photo.thumb)}" alt="${esc(photo.name)}" ${imgFallbackAttr(photo)} />
        </div>
        <div class="book-page-footer">
          <span>${String(idx + 1).padStart(2, '0')} · ${esc(photo.name)}</span>
          <div class="book-page-actions">
            ${canFav ? `<button type="button" class="book-mini-btn ${isFav ? 'is-fav' : ''}" data-fav="${esc(photo.id)}" aria-label="Favorita">${SVG.heart}</button>` : ''}
            ${canDl ? `<a class="book-mini-btn" href="${esc(photo.download || photo.view)}" target="_blank" rel="noopener" download="${esc(photo.name)}" aria-label="Descargar">${SVG.download}</a>` : ''}
          </div>
        </div>
      </div>`;
  }

  function renderCoverPage(side) {
    return `
      <div class="book-page book-page-${side} is-cover-dark">
        <div class="book-cover-frame">
          <img src="../assets/logo.png" alt="JCubero Photography" class="book-cover-logo" />
          <p class="book-cover-cat">${esc(state.meta?.category || 'Álbum digital')}</p>
          <h3 class="book-cover-title">${esc(state.meta?.title || 'Galería')}</h3>
          <p class="book-cover-date">${esc(formatDateEs(state.meta?.eventDate) || state.meta?.subtitle || '')}</p>
        </div>
      </div>`;
  }

  function renderBookView(container, list, turnDir) {
    const { spreads, isSingle } = getBookSpreads(list);
    if (state.bookSpread >= spreads.length) state.bookSpread = spreads.length - 1;
    if (state.bookSpread < 0) state.bookSpread = 0;
    const sp = spreads[state.bookSpread];

    let innerHtml = '';
    let label = '';
    if (sp.type === 'cover') {
      innerHtml = renderCoverPage('left');
      label = 'Portada';
    } else if (sp.type === 'back') {
      innerHtml = renderBookPage(null, -1, 'right');
      label = 'Contraportada';
    } else if (sp.type === 'single') {
      innerHtml = renderBookPage(sp.photo, sp.idx, 'left');
      label = `Página ${sp.idx + 1} de ${list.length}`;
    } else if (sp.type === 'cover-spread') {
      innerHtml = renderCoverPage('left') + renderBookPage(sp.rightPhoto, 0, 'right');
      label = `Portada · Foto 1 de ${list.length}`;
    } else if (sp.type === 'back-spread') {
      innerHtml = renderBookPage(null, -1, 'left') + `
        <div class="book-page book-page-right is-cover-dark">
          <div class="book-cover-frame">
            <p class="book-cover-cat">Gracias por confiar en</p>
            <h3 class="book-cover-title">JCubero Photography</h3>
            <p class="book-cover-date">${esc(BRAND.phoneDisplay || '+506 8831-1059')}<br/>${esc(BRAND.email || 'jcuberophotography@gmail.com')}</p>
          </div>
        </div>`;
      label = 'Contraportada';
    } else {
      innerHtml = renderBookPage(sp.leftPhoto, sp.leftIdx, 'left') + renderBookPage(sp.rightPhoto, sp.rightIdx, 'right');
      label = sp.rightPhoto
        ? `Fotos ${sp.leftIdx + 1}–${sp.rightIdx + 1} de ${list.length}`
        : `Foto ${sp.leftIdx + 1} de ${list.length}`;
    }

    const animClass = turnDir === 'next' ? 'turning-next' : turnDir === 'prev' ? 'turning-prev' : '';
    container.innerHTML = `
      <div class="book-stage">
        <div class="book-wrap">
          <button type="button" class="book-nav-btn" id="bookPrevBtn" aria-label="Página anterior" ${state.bookSpread === 0 ? 'disabled' : ''}>${SVG.prev}</button>
          <div class="book-album ${isSingle ? 'is-single' : ''} ${animClass}" id="bookAlbum">
            <div class="book-spine"></div>
            ${innerHtml}
          </div>
          <button type="button" class="book-nav-btn" id="bookNextBtn" aria-label="Siguiente página" ${state.bookSpread >= spreads.length - 1 ? 'disabled' : ''}>${SVG.next}</button>
        </div>
        <div class="book-controls-bar">
          <span class="book-counter">${label}</span>
          <span>Desliza o usa las flechas ← → para pasar página</span>
        </div>
      </div>`;

    const prevBtn = $('bookPrevBtn');
    const nextBtn = $('bookNextBtn');
    if (prevBtn) prevBtn.addEventListener('click', () => turnBook(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => turnBook(1));

    // Swipe táctil en modo libro
    const album = $('bookAlbum');
    let startX = 0;
    album.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    album.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 48) turnBook(dx < 0 ? 1 : -1);
    }, { passive: true });

    bindCardEvents(container);
  }

  function turnBook(delta) {
    const list = visiblePhotos();
    const { spreads } = getBookSpreads(list);
    const next = state.bookSpread + delta;
    if (next < 0 || next >= spreads.length) return;
    state.bookSpread = next;
    renderBookView($('galleryContent'), list, delta > 0 ? 'next' : 'prev');
  }

  function bindCardEvents(container) {
    container.querySelectorAll('[data-fav]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFav(btn.dataset.fav);
      });
    });
    container.querySelectorAll('[data-dl]').forEach((a) => {
      a.addEventListener('click', (e) => e.stopPropagation());
    });
    container.querySelectorAll('[data-index]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number(el.dataset.index);
        if (!Number.isNaN(idx) && idx >= 0) openLightbox(idx, false);
      });
    });
  }

  // ── Lightbox / Presentación ────────────────────────────────────────────────
  function openLightbox(index, autoPlay) {
    const list = visiblePhotos();
    if (!list.length) return;
    state.lbOpen = true;
    state.lbIndex = ((index % list.length) + list.length) % list.length;
    $('lightbox').hidden = false;
    document.body.style.overflow = 'hidden';
    updateLightbox();
    if (autoPlay) startSlideshow();
  }

  function closeLightbox() {
    state.lbOpen = false;
    stopSlideshow();
    $('lightbox').hidden = true;
    document.body.style.overflow = '';
  }

  function updateLightbox() {
    const list = visiblePhotos();
    if (!list.length) return closeLightbox();
    state.lbIndex = ((state.lbIndex % list.length) + list.length) % list.length;
    const p = list[state.lbIndex];
    const img = $('lbImg');
    img.style.opacity = '0.3';
    img.onload = () => { img.style.opacity = '1'; };
    img.onerror = () => {
      if (p.fallback && img.src !== p.fallback) img.src = p.fallback;
      img.style.opacity = '1';
    };
    img.src = p.view || p.thumb;
    img.alt = p.name;

    $('lbCounter').textContent = `${state.lbIndex + 1} / ${list.length}`;
    $('lbName').textContent = p.name;

    const favBtn = $('lbFavBtn');
    favBtn.hidden = !state.meta?.allowFavorites;
    favBtn.classList.toggle('is-fav', state.favs.has(p.id));

    const dlBtn = $('lbDownloadBtn');
    dlBtn.hidden = !state.meta?.allowDownload;
    dlBtn.href = p.download || p.view;
    dlBtn.download = p.name;
  }

  function startSlideshow() {
    stopSlideshow();
    const btn = $('lbPlayBtn');
    btn.innerHTML = SVG.pause;
    btn.classList.add('is-fav');
    const duration = 4500;
    let start = performance.now();
    const fill = $('lbProgressFill');

    function tick(now) {
      const pct = Math.min(100, ((now - start) / duration) * 100);
      fill.style.width = `${pct}%`;
      if (pct >= 100) {
        state.lbIndex += 1;
        updateLightbox();
        start = performance.now();
      }
      state.slideRAF = requestAnimationFrame(tick);
    }
    state.slideRAF = requestAnimationFrame(tick);
    state.slideTimer = true;
  }

  function stopSlideshow() {
    if (state.slideRAF) cancelAnimationFrame(state.slideRAF);
    state.slideRAF = null;
    state.slideTimer = null;
    $('lbProgressFill').style.width = '0%';
    const btn = $('lbPlayBtn');
    if (btn) {
      btn.innerHTML = SVG.play;
      btn.classList.remove('is-fav');
    }
  }

  // ── Modal de políticas ─────────────────────────────────────────────────────
  function openPoliciesModal(requireAccept) {
    const items = Array.isArray(DEFAULTS.policiesSummary) ? DEFAULTS.policiesSummary : [];
    const expDate = state.meta?.expiresAt ? ` (vence el ${formatDateEs(state.meta.expiresAt)})` : '';
    $('policiesIntro').textContent = `Condiciones de entrega y descarga para "${state.meta?.title || 'esta galería'}"${expDate}:`;
    $('policiesList').innerHTML = items.map((t) => `<li>${SVG.check}<span>${esc(t)}</span></li>`).join('');

    const custom = (state.meta?.policiesText || '').trim();
    $('policiesCustomBox').textContent = custom;
    $('policiesCustomBox').hidden = !custom;

    $('policiesAcceptBtn').textContent = requireAccept ? 'Acepto y ver galería' : 'Entendido';
    $('policiesCloseBtn').hidden = Boolean(requireAccept);
    renderContacts($('policiesContacts'));
    $('policiesModal').hidden = false;
  }

  function closePoliciesModal() {
    try { localStorage.setItem(`jcubero_pol_ok_${state.slug}`, '1'); } catch {}
    $('policiesModal').hidden = true;
  }

  // ── Listeners globales ─────────────────────────────────────────────────────
  window.addEventListener('scroll', () => {
    $('galHeader').classList.toggle('is-scrolled', window.scrollY > 40);
  }, { passive: true });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    if (state.view !== 'book') return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderView(), 180);
  });

  $('pinForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = $('pinInput').value.trim();
    if (!val) return;
    state.pin = val;
    showScreen('loading');
    await loadGallery(val);
  });

  $('btnStartViewing').addEventListener('click', () => {
    $('galToolbarWrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  $('btnHeroPolicies').addEventListener('click', () => openPoliciesModal(false));
  $('btnHeaderPolicies').addEventListener('click', () => openPoliciesModal(false));
  $('btnFooterPolicies').addEventListener('click', () => openPoliciesModal(false));
  $('policiesAcceptBtn').addEventListener('click', closePoliciesModal);
  $('policiesCloseBtn').addEventListener('click', closePoliciesModal);

  document.querySelectorAll('.view-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.view = btn.dataset.view;
      renderView();
    });
  });

  $('btnSlideshow').addEventListener('click', () => openLightbox(0, true));
  $('btnFilterFavs').addEventListener('click', () => {
    state.favOnly = !state.favOnly;
    state.bookSpread = 0;
    updateFavUI();
    renderView();
  });
  $('btnSendFavs').addEventListener('click', sendFavsWhatsApp);

  // Lightbox controls
  $('lbCloseBtn').addEventListener('click', closeLightbox);
  $('lbPrevBtn').addEventListener('click', () => { state.lbIndex -= 1; updateLightbox(); });
  $('lbNextBtn').addEventListener('click', () => { state.lbIndex += 1; updateLightbox(); });
  $('lbPlayBtn').addEventListener('click', () => state.slideTimer ? stopSlideshow() : startSlideshow());
  $('lbFavBtn').addEventListener('click', () => {
    const p = visiblePhotos()[state.lbIndex];
    if (p) {
      toggleFav(p.id);
      updateLightbox();
    }
  });

  // Swipe en Lightbox
  let lbStartX = 0;
  $('lbStage').addEventListener('touchstart', (e) => { lbStartX = e.touches[0].clientX; }, { passive: true });
  $('lbStage').addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - lbStartX;
    if (Math.abs(dx) > 48) {
      state.lbIndex += dx < 0 ? 1 : -1;
      updateLightbox();
    }
  }, { passive: true });

  // Teclado
  document.addEventListener('keydown', (e) => {
    if (state.lbOpen) {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') { state.lbIndex += 1; updateLightbox(); }
      if (e.key === 'ArrowLeft') { state.lbIndex -= 1; updateLightbox(); }
      if (e.key === ' ') { e.preventDefault(); state.slideTimer ? stopSlideshow() : startSlideshow(); }
    } else if (state.view === 'book' && $('policiesModal').hidden && !$('galleryApp').hidden) {
      if (e.key === 'ArrowRight') turnBook(1);
      if (e.key === 'ArrowLeft') turnBook(-1);
    }
  });

  // Formulario Área de Clientes (acepta código corto o URL completa)
  const portalForm = $('portalForm');
  if (portalForm) {
    portalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      let raw = $('portalCodeInput').value.trim();
      if (!raw) return;
      try {
        if (raw.includes('http://') || raw.includes('https://') || raw.includes('?g=')) {
          const u = new URL(raw.startsWith('http') ? raw : `https://jcuberophotography.com/galerias/${raw}`);
          const extracted = u.searchParams.get('g');
          if (extracted) raw = extracted;
        }
      } catch {}
      const clean = raw.toLowerCase().replace(/[^a-z0-9-_]/g, '');
      if (!clean) {
        toast('Escribe un código de galería válido');
        return;
      }
      window.location.search = `?g=${encodeURIComponent(clean)}`;
    });
  }

  // ── Muro público de portadas (/galerias/) ──────────────────────────────────
  let showcaseItems = [];
  let showcaseFilter = 'all';

  async function loadShowcase() {
    document.title = 'Galerías de Clientes | JCubero Photography';
    renderContacts($('portalContacts'));
    showScreen('portal');
    $('showcaseGrid').innerHTML = '<div class="empty-state" style="grid-column:1/-1;padding:36px 0;"><div class="spinner"></div><p>Cargando galerías...</p></div>';

    let items = [];
    let isSample = false;

    if (API_URL) {
      try {
        const url = new URL(API_URL);
        url.searchParams.set('action', 'showcase');
        const res = await fetch(url.toString(), { method: 'GET' });
        const data = await res.json();
        if (data.ok && Array.isArray(data.galleries) && data.galleries.length) {
          items = data.galleries;
        }
      } catch (err) {
        console.warn('Showcase fetch fallback:', err);
      }
    }

    // Fallback: galerías locales creadas en demo o tarjetas de muestra
    if (!items.length) {
      if (!API_URL) {
        const localList = getLocalDemoGalleries().filter((g) => g.showInShowcase && g.status !== 'paused');
        if (localList.length) {
          items = localList.map((g) => ({
            slug: g.slug,
            title: g.title,
            subtitle: g.subtitle || '',
            category: g.category || 'Evento',
            eventDate: g.eventDate || '',
            coverUrl: g.coverUrl || '../assets/galeria/hero.jpg',
            coverPosition: g.coverPosition || 'center 25%',
            hasPin: Boolean(g.pin)
          }));
        }
      }
      if (!items.length) {
        items = Array.isArray(CFG.showcaseSamples) ? CFG.showcaseSamples : [];
        isSample = true;
      }
    }

    showcaseItems = items;
    $('portalSampleHint').hidden = !isSample;
    renderShowcaseFilters();
    renderShowcaseGrid();
  }

  function renderShowcaseFilters() {
    const wrap = $('portalFilters');
    const cats = [...new Set(showcaseItems.map((x) => (x.category || '').trim()).filter(Boolean))];
    if (cats.length < 2) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    wrap.innerHTML = ['all', ...cats].map((c) => {
      const label = c === 'all' ? 'Todas' : esc(c);
      const active = showcaseFilter === c ? 'is-active' : '';
      return `<button type="button" class="filter-chip ${active}" data-cat="${esc(c)}">${label}</button>`;
    }).join('');
    wrap.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        showcaseFilter = btn.dataset.cat;
        renderShowcaseFilters();
        renderShowcaseGrid();
      });
    });
  }

  function renderShowcaseGrid() {
    const grid = $('showcaseGrid');
    const list = showcaseFilter === 'all'
      ? showcaseItems
      : showcaseItems.filter((x) => (x.category || '').trim() === showcaseFilter);

    if (!list.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><h3>No hay galerías en esta categoría</h3></div>';
      return;
    }

    grid.innerHTML = list.map((g) => {
      const href = g.href || `?g=${encodeURIComponent(g.slug)}`;
      const dateTxt = g.eventDate ? formatDateEs(g.eventDate) : '';
      const metaLine = [g.category || 'Evento', dateTxt].filter(Boolean).join(' · ');
      const badgeHtml = g.hasPin
        ? `<span class="showcase-badge">${SVG.lock} Privada</span>`
        : g.isSampleOpen
          ? `<span class="showcase-badge is-open">Muestra</span>`
          : `<span class="showcase-badge is-open">Ver galería</span>`;
      const ctaTxt = g.hasPin ? 'Ingresar código →' : 'Explorar álbum →';
      const cover = g.coverUrl || '../assets/galeria/hero.jpg';
      const pos = g.coverPosition || 'center 25%';

      return `
        <a class="showcase-card" href="${esc(href)}" aria-label="${esc(g.title)}">
          <img src="${esc(cover)}" alt="${esc(g.title)}" style="object-position:${esc(pos)};" loading="lazy" decoding="async" />
          ${badgeHtml}
          <div class="showcase-info">
            <span class="showcase-meta">${esc(metaLine)}</span>
            <h2 class="showcase-title">${esc(g.title)}</h2>
            <span class="showcase-cta">${ctaTxt}</span>
          </div>
        </a>`;
    }).join('');
  }

  // Iniciar
  if (!slug) {
    loadShowcase();
  } else {
    loadGallery('');
  }
})();
