/* ==========================================================================
   JCubero Photography — Lógica del Panel Admin de Galerías
   Funciona en Modo Real (Google Apps Script) o Modo Demo Local.
   ========================================================================== */
(() => {
  'use strict';

  const CFG = window.JCUBERO_GALLERY_CONFIG || {};
  const BRAND = CFG.brand || {};
  const SITE_BASE = 'https://jcuberophotography.com/galerias/';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let toastTimer = null;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-show'), 2700);
  }

  function getApiUrl() {
    try {
      return (CFG.APPS_SCRIPT_URL || localStorage.getItem('jcubero_gal_api_url') || '').trim();
    } catch {
      return (CFG.APPS_SCRIPT_URL || '').trim();
    }
  }
  function getAdminKey() {
    try { return sessionStorage.getItem('jcubero_admin_key') || ''; } catch { return ''; }
  }
  function setAdminKey(k) {
    try { sessionStorage.setItem('jcubero_admin_key', k); } catch {}
  }

  let state = {
    galleries: [],
    editingSlug: '',
    drivePhotos: []
  };

  // Helpers de fecha y slug
  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function addMonthsISO(baseStr, months) {
    const p = (baseStr || todayISO()).split('-').map(Number);
    const d = new Date(Date.UTC(p[0], (p[1] || 1) - 1 + Number(months), p[2] || 1));
    return d.toISOString().slice(0, 10);
  }
  function formatDateEs(dateStr) {
    if (!dateStr) return '—';
    const m = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return dateStr;
    const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
  }
  function slugify(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64);
  }
  function extractDriveId(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    let m = s.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
    if (m) return m[1];
    m = s.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
    if (m) return m[1];
    m = s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
    if (m) return m[1];
    if (/^[a-zA-Z0-9_-]{10,}$/.test(s)) return s;
    return '';
  }
  function galleryUrl(slug) {
    const isLocal = location.protocol === 'file:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (isLocal) return `${location.origin}${location.pathname.replace(/admin\.html.*$/, 'index.html')}?g=${encodeURIComponent(slug)}`;
    return `${SITE_BASE}?g=${encodeURIComponent(slug)}`;
  }

  // Llamadas POST CORS-safe (text/plain evita preflight OPTIONS en Apps Script)
  async function apiPost(payload) {
    const url = getApiUrl();
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, adminKey: getAdminKey() })
    });
    return res.json();
  }

  // ── Persistencia Demo Local ────────────────────────────────────────────────
  function getLocalGalleries() {
    try {
      const saved = JSON.parse(localStorage.getItem('jcubero_demo_galleries') || 'null');
      if (Array.isArray(saved)) return saved;
    } catch {}
    return [
      {
        slug: 'demo',
        title: 'Boda Josuany & Luis',
        subtitle: 'Alajuela, Costa Rica · Demo',
        category: 'Boda',
        eventDate: '2026-11-28',
        folderId: '',
        coverUrl: '../assets/galeria/hero.jpg',
        coverPosition: 'center 28%',
        defaultView: 'grid',
        allowedViews: ['grid', 'list', 'book'],
        expiresAt: addMonthsISO(todayISO(), 6),
        pin: '',
        allowDownload: true,
        allowFolderDownload: true,
        allowFavorites: true,
        requirePolicies: true,
        watermark: false,
        policiesText: '',
        status: 'active',
        isBuiltinDemo: true
      }
    ];
  }
  function saveLocalGalleries(list) {
    try { localStorage.setItem('jcubero_demo_galleries', JSON.stringify(list)); } catch {}
  }

  // ── Inicialización ─────────────────────────────────────────────────────────
  async function init() {
    const api = getApiUrl();
    updateConnectionUI(Boolean(api));

    if (!api) {
      $('adminLoginScreen').hidden = true;
      $('adminApp').hidden = false;
      $('demoNotice').hidden = false;
      $('btnLogout').hidden = true;
      state.galleries = getLocalGalleries();
      renderList();
      resetEditor();
      return;
    }

    $('demoNotice').hidden = true;
    if (!getAdminKey()) {
      $('adminLoginScreen').hidden = false;
      $('adminApp').hidden = true;
      return;
    }
    await loadAdminList();
  }

  function updateConnectionUI(connected) {
    const pill = $('connPill');
    pill.textContent = connected ? 'Conectado a Drive' : 'Modo Demo Local';
    pill.classList.toggle('is-connected', connected);
    pill.classList.toggle('is-demo', !connected);
    const api = getApiUrl();
    $('cfgApiUrl').value = api;
    $('cfgSnippet').textContent = `APPS_SCRIPT_URL: "${api}"`;
  }

  async function loadAdminList() {
    try {
      const data = await apiPost({ action: 'list' });
      if (!data.ok) {
        if (String(data.error || '').toLowerCase().includes('clave')) {
          setAdminKey('');
          $('adminLoginScreen').hidden = false;
          $('adminApp').hidden = true;
          $('adminLoginError').textContent = data.error;
          return;
        }
        toast(data.error || 'Error cargando galerías');
        return;
      }
      $('adminLoginScreen').hidden = true;
      $('adminApp').hidden = false;
      $('btnLogout').hidden = false;
      state.galleries = data.galleries || [];
      renderList();
    } catch (err) {
      console.error(err);
      toast('No se pudo conectar con Apps Script');
      $('adminLoginScreen').hidden = true;
      $('adminApp').hidden = false;
      switchTab('config');
      $('cfgStatus').textContent = 'Error de conexión. Verifica que la URL /exec esté implementada con acceso "Cualquier usuario".';
    }
  }

  // ── Tabs ───────────────────────────────────────────────────────────────────
  function switchTab(name) {
    document.querySelectorAll('.admin-tab').forEach((t) => t.classList.toggle('is-active', t.dataset.tab === name));
    $('tabList').hidden = name !== 'list';
    $('tabEditor').hidden = name !== 'editor';
    $('tabConfig').hidden = name !== 'config';
  }

  // ── Renderizado de lista de galerías ───────────────────────────────────────
  function renderList() {
    const wrap = $('galleryList');
    if (!state.galleries.length) {
      wrap.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><h3>Aún no has creado galerías</h3><p>Pulsa "+ Nueva galería" para entregar tu primer evento desde Google Drive.</p></div>`;
      return;
    }
    const today = todayISO();
    wrap.innerHTML = state.galleries.map((g) => {
      const isExp = g.expiresAt && g.expiresAt < today;
      const isPaused = g.status === 'paused';
      const badgeCls = isPaused ? 'is-paused' : isExp ? 'is-exp' : 'is-ok';
      const badgeTxt = isPaused ? 'Pausada' : isExp ? 'Expirada' : 'Activa';
      const cover = g.coverUrl || '../assets/galeria/hero.jpg';
      const viewLabel = g.defaultView === 'book' ? 'Libro' : g.defaultView === 'list' ? 'Lista' : 'Cuadrícula';

      return `
        <article class="g-item">
          <div class="g-item-cover">
            <img src="${esc(cover)}" alt="${esc(g.title)}" loading="lazy" />
            <span class="g-badge ${badgeCls}">${badgeTxt}</span>
          </div>
          <div class="g-item-body">
            <h3>${esc(g.title)}</h3>
            <div class="g-item-meta">
              <span>${esc(g.category || 'Evento')}</span>
              <span>Vista: ${viewLabel}</span>
              <span>Vence: ${esc(formatDateEs(g.expiresAt))}</span>
              ${g.pin ? `<span>PIN: ${esc(g.pin)}</span>` : '<span>Sin PIN</span>'}
            </div>
            <div class="g-item-actions">
              <a class="btn btn-outline btn-sm" href="${esc(galleryUrl(g.slug))}" target="_blank" rel="noopener">Abrir</a>
              <button type="button" class="btn btn-outline btn-sm" data-wa="${esc(g.slug)}">WhatsApp</button>
              <button type="button" class="btn btn-outline btn-sm" data-copy="${esc(g.slug)}">Copiar link</button>
              <button type="button" class="btn btn-outline btn-sm" data-renew="${esc(g.slug)}">+6 meses</button>
              <button type="button" class="btn btn-ghost btn-sm" data-edit="${esc(g.slug)}">Editar</button>
              ${!g.isBuiltinDemo ? `<button type="button" class="btn btn-danger btn-sm" data-del="${esc(g.slug)}">Eliminar</button>` : ''}
            </div>
          </div>
        </article>`;
    }).join('');

    wrap.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => {
      const url = galleryUrl(b.dataset.copy);
      navigator.clipboard?.writeText(url).then(() => toast('Enlace copiado ✓')).catch(() => prompt('Copia el enlace:', url));
    }));

    wrap.querySelectorAll('[data-wa]').forEach((b) => b.addEventListener('click', () => {
      const g = state.galleries.find((x) => x.slug === b.dataset.wa);
      if (g) openWaModal(g);
    }));

    wrap.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
      const g = state.galleries.find((x) => x.slug === b.dataset.edit);
      if (g) fillEditor(g);
    }));

    wrap.querySelectorAll('[data-renew]').forEach((b) => b.addEventListener('click', () => renewGallery(b.dataset.renew)));
    wrap.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => deleteGallery(b.dataset.del)));
  }

  function openWaModal(g) {
    const link = galleryUrl(g.slug);
    const lines = [
      `¡Hola! Te comparto la galería de *${g.title}* ✨`,
      ``,
      `🔗 ${link}`
    ];
    if (g.pin) lines.push(`🔑 PIN de acceso: *${g.pin}*`);
    if (g.expiresAt) lines.push(`📅 Disponible en línea hasta el *${formatDateEs(g.expiresAt)}* (6 meses).`);
    lines.push(``);
    lines.push(`Puedes ver las fotos en modo cuadrícula, lista o álbum, marcar tus favoritas ❤️ y descargarlas cuando gustes.`);
    lines.push(`_Nota: después de los 6 meses, la reactivación tiene un costo de ₡15,000 colones por 6 meses adicionales._`);
    lines.push(``);
    lines.push(`— ${BRAND.name || 'JCubero Photography'} (${BRAND.handle || '@jcubero_photography'})`);

    const msg = lines.join('\n');
    $('waMessageBox').textContent = msg;
    $('btnOpenWaMsg').href = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    $('waModal').hidden = false;
  }

  // ── Editor ─────────────────────────────────────────────────────────────────
  function resetEditor() {
    state.editingSlug = '';
    state.drivePhotos = [];
    $('galleryForm').reset();
    const today = todayISO();
    $('fEventDate').value = today;
    $('fExpiresAt').value = addMonthsISO(today, 6);
    $('fCoverPos').value = 'center 22%';
    $('fDefaultView').value = 'grid';
    $('fStatus').value = 'active';
    $('vGrid').checked = true;
    $('vList').checked = true;
    $('vBook').checked = true;
    $('fAllowDownload').checked = true;
    $('fAllowFolder').checked = true;
    $('fAllowFavs').checked = true;
    $('fRequirePolicies').checked = true;
    $('fWatermark').checked = false;
    $('fShowInShowcase').checked = true;
    $('coverPickerWrap').hidden = true;
    $('coverPicker').innerHTML = '';
    $('folderStatus').textContent = 'Se leerán automáticamente todas las imágenes dentro de la carpeta.';
    updateSlugPreview();
  }

  function fillEditor(g) {
    state.editingSlug = g.slug;
    $('fFolder').value = g.folderId || '';
    $('fCoverId').value = g.coverId || '';
    $('fCoverPos').value = g.coverPosition || 'center 22%';
    $('fTitle').value = g.title || '';
    $('fSlug').value = g.slug || '';
    $('fCategory').value = g.category || 'Boda';
    $('fEventDate').value = g.eventDate || todayISO();
    $('fSubtitle').value = g.subtitle || '';
    $('fDefaultView').value = g.defaultView || 'grid';
    $('fPin').value = g.pin || '';
    $('fExpiresAt').value = g.expiresAt || addMonthsISO(todayISO(), 6);
    $('fStatus').value = g.status || 'active';
    const av = Array.isArray(g.allowedViews) ? g.allowedViews : ['grid', 'list', 'book'];
    $('vGrid').checked = av.includes('grid');
    $('vList').checked = av.includes('list');
    $('vBook').checked = av.includes('book');
    $('fAllowDownload').checked = g.allowDownload !== false;
    $('fAllowFolder').checked = g.allowFolderDownload !== false;
    $('fAllowFavs').checked = g.allowFavorites !== false;
    $('fRequirePolicies').checked = g.requirePolicies !== false;
    $('fWatermark').checked = Boolean(g.watermark);
    $('fShowInShowcase').checked = typeof g.showInShowcase === 'boolean' ? g.showInShowcase : Boolean(g.pin);
    $('fPoliciesText').value = g.policiesText || '';
    $('fNotes').value = g.notes || '';
    $('coverPickerWrap').hidden = true;
    updateSlugPreview();
    switchTab('editor');
  }

  function updateSlugPreview() {
    const s = slugify($('fSlug').value || $('fTitle').value || 'mi-evento');
    $('slugPreview').textContent = `${SITE_BASE}?g=${s || 'mi-evento'}`;
  }

  async function loadDriveFolder() {
    const raw = $('fFolder').value.trim();
    const id = extractDriveId(raw);
    if (!id) {
      toast('Pega un enlace o ID válido de carpeta de Drive');
      return;
    }

    if (!getApiUrl()) {
      // En modo demo mostramos las fotos reales del portafolio para elegir portada
      const demoPhotos = (CFG.demoGalleries?.demo?.photos) || [];
      $('folderStatus').textContent = 'Modo Demo: mostrando fotos de ejemplo para probar el selector de portada.';
      renderCoverPicker(demoPhotos.map((p) => ({ id: p.id, name: p.name, thumb: p.thumb })));
      return;
    }

    $('folderStatus').textContent = 'Leyendo imágenes desde tu Google Drive...';
    $('btnLoadDrive').disabled = true;
    try {
      const data = await apiPost({ action: 'preview', folderId: id });
      if (!data.ok) {
        $('folderStatus').textContent = data.error || 'No se pudo leer la carpeta.';
        toast(data.error || 'Error leyendo Drive');
        return;
      }
      state.drivePhotos = data.photos || [];
      $('folderStatus').textContent = `${data.count} imágenes encontradas en Drive. Toca cualquiera para usarla como portada.`;
      renderCoverPicker(state.drivePhotos);
    } catch (err) {
      console.error(err);
      $('folderStatus').textContent = 'Error de conexión con Apps Script.';
    } finally {
      $('btnLoadDrive').disabled = false;
    }
  }

  function renderCoverPicker(photos) {
    const wrap = $('coverPickerWrap');
    const picker = $('coverPicker');
    if (!photos.length) {
      wrap.hidden = true;
      return;
    }
    const currentId = extractDriveId($('fCoverId').value) || $('fCoverId').value;
    picker.innerHTML = photos.map((p) => `
      <button type="button" class="cover-opt ${p.id === currentId ? 'is-selected' : ''}" data-pick="${esc(p.id)}" title="${esc(p.name)}">
        <img src="${esc(p.thumb)}" alt="${esc(p.name)}" loading="lazy" />
      </button>`).join('');
    picker.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('fCoverId').value = btn.dataset.pick;
        picker.querySelectorAll('.cover-opt').forEach((x) => x.classList.remove('is-selected'));
        btn.classList.add('is-selected');
        toast('Portada seleccionada ✓');
      });
    });
    wrap.hidden = false;
  }

  async function saveGallery(e) {
    e.preventDefault();
    const allowedViews = [];
    if ($('vGrid').checked) allowedViews.push('grid');
    if ($('vList').checked) allowedViews.push('list');
    if ($('vBook').checked) allowedViews.push('book');
    if (!allowedViews.length) {
      toast('Activa al menos una vista (Cuadrícula, Lista o Libro)');
      return;
    }

    const payload = {
      slug: slugify($('fSlug').value || $('fTitle').value),
      title: $('fTitle').value.trim(),
      subtitle: $('fSubtitle').value.trim(),
      category: $('fCategory').value,
      eventDate: $('fEventDate').value || todayISO(),
      folderId: extractDriveId($('fFolder').value) || $('fFolder').value.trim(),
      coverId: extractDriveId($('fCoverId').value) || $('fCoverId').value.trim(),
      coverPosition: $('fCoverPos').value,
      defaultView: allowedViews.includes($('fDefaultView').value) ? $('fDefaultView').value : allowedViews[0],
      allowedViews,
      expiresAt: $('fExpiresAt').value || addMonthsISO(todayISO(), 6),
      pin: $('fPin').value.trim(),
      allowDownload: $('fAllowDownload').checked,
      allowFolderDownload: $('fAllowFolder').checked,
      allowFavorites: $('fAllowFavs').checked,
      requirePolicies: $('fRequirePolicies').checked,
      watermark: $('fWatermark').checked,
      showInShowcase: $('fShowInShowcase').checked,
      policiesText: $('fPoliciesText').value.trim(),
      status: $('fStatus').value,
      notes: $('fNotes').value.trim()
    };

    if (!payload.title || !payload.slug) {
      toast('Completa el nombre de la galería');
      return;
    }

    if (payload.showInShowcase && !payload.pin) {
      const okPublic = confirm('Esta galería se mostrará en el muro de Clientes y NO tiene PIN.\n\nCualquier visitante podrá abrirla y ver las fotos.\n¿Deseas guardarla así o prefieres darle Cancelar para ponerle un PIN?');
      if (!okPublic) return;
    }

    // Modo Demo Local
    if (!getApiUrl()) {
      const demoCover = (CFG.demoGalleries?.demo?.photos || []).find((p) => p.id === payload.coverId)?.thumb;
      const saved = { ...payload, coverUrl: demoCover || '../assets/galeria/hero.jpg' };
      const list = getLocalGalleries().filter((x) => x.slug !== saved.slug);
      list.unshift(saved);
      saveLocalGalleries(list);
      state.galleries = list;
      renderList();
      switchTab('list');
      toast('Galería guardada en Modo Demo Local ✓');
      openWaModal(saved);
      return;
    }

    if (!payload.folderId) {
      toast('Pega el enlace o ID de la carpeta de Google Drive');
      return;
    }

    $('btnSaveGallery').disabled = true;
    try {
      const data = await apiPost({ action: 'save', gallery: payload });
      if (!data.ok) {
        toast(data.error || 'No se pudo guardar');
        return;
      }
      toast('Galería guardada en Google Drive ✓');
      await loadAdminList();
      switchTab('list');
      openWaModal({ ...payload, slug: data.slug });
    } catch (err) {
      console.error(err);
      toast('Error guardando en Apps Script');
    } finally {
      $('btnSaveGallery').disabled = false;
    }
  }

  async function renewGallery(slug) {
    if (!getApiUrl()) {
      const list = getLocalGalleries().map((g) => {
        if (g.slug !== slug) return g;
        const base = g.expiresAt && g.expiresAt >= todayISO() ? g.expiresAt : todayISO();
        return { ...g, expiresAt: addMonthsISO(base, 6), status: 'active' };
      });
      saveLocalGalleries(list);
      state.galleries = list;
      renderList();
      toast('Renovada +6 meses ✓');
      return;
    }
    const data = await apiPost({ action: 'renew', slug, months: 6 });
    if (!data.ok) return toast(data.error || 'No se pudo renovar');
    toast(`Renovada hasta ${formatDateEs(data.expiresAt)} ✓`);
    await loadAdminList();
  }

  async function deleteGallery(slug) {
    if (!confirm(`¿Seguro que deseas quitar "${slug}" del listado? (No borra tus fotos de Drive).`)) return;
    if (!getApiUrl()) {
      const list = getLocalGalleries().filter((g) => g.slug !== slug);
      saveLocalGalleries(list);
      state.galleries = list;
      renderList();
      toast('Galería eliminada del listado');
      return;
    }
    const data = await apiPost({ action: 'delete', slug });
    if (!data.ok) return toast(data.error || 'No se pudo eliminar');
    toast('Galería eliminada del listado');
    await loadAdminList();
  }

  // ── Listeners ──────────────────────────────────────────────────────────────
  document.querySelectorAll('.admin-tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));

  $('btnNewGallery').addEventListener('click', () => { resetEditor(); switchTab('editor'); });
  $('btnCancelEdit').addEventListener('click', () => switchTab('list'));
  $('btnLoadDrive').addEventListener('click', loadDriveFolder);
  $('galleryForm').addEventListener('submit', saveGallery);

  $('fTitle').addEventListener('input', () => {
    if (!state.editingSlug) $('fSlug').value = slugify($('fTitle').value);
    updateSlugPreview();
  });
  $('fSlug').addEventListener('input', updateSlugPreview);

  $('btnAdd6M').addEventListener('click', () => {
    $('fExpiresAt').value = addMonthsISO($('fExpiresAt').value || $('fEventDate').value || todayISO(), 6);
  });
  $('btnAdd12M').addEventListener('click', () => {
    $('fExpiresAt').value = addMonthsISO($('fExpiresAt').value || $('fEventDate').value || todayISO(), 12);
  });

  // Login admin
  $('adminLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = $('adminKeyInput').value.trim();
    if (!key) return;
    setAdminKey(key);
    $('adminLoginError').textContent = '';
    $('adminLoginBtn').disabled = true;
    try {
      const res = await apiPost({ action: 'login' });
      if (!res.ok) {
        setAdminKey('');
        $('adminLoginError').textContent = res.error || 'Clave incorrecta.';
        return;
      }
      await loadAdminList();
    } catch {
      $('adminLoginError').textContent = 'No se pudo conectar con Apps Script.';
    } finally {
      $('adminLoginBtn').disabled = false;
    }
  });

  $('btnGoConfigFromLogin').addEventListener('click', () => {
    $('adminLoginScreen').hidden = true;
    $('adminApp').hidden = false;
    switchTab('config');
  });

  $('btnLogout').addEventListener('click', () => {
    setAdminKey('');
    location.reload();
  });

  // Config
  $('btnSaveConfig').addEventListener('click', async () => {
    const url = $('cfgApiUrl').value.trim();
    if (!url || !url.startsWith('https://script.google.com/')) {
      $('cfgStatus').textContent = 'La URL debe empezar con https://script.google.com/macros/s/.../exec';
      return;
    }
    $('cfgStatus').textContent = 'Probando conexión...';
    try {
      const r = await fetch(`${url}?action=ping`);
      const j = await r.json();
      if (!j.ok) throw new Error('Respuesta inválida');
      localStorage.setItem('jcubero_gal_api_url', url);
      updateConnectionUI(true);
      $('cfgStatus').textContent = '✓ Conexión exitosa. Inicia sesión con tu clave ADMIN_KEY para empezar.';
      toast('Conectado a Google Drive ✓');
      setTimeout(() => location.reload(), 1200);
    } catch (err) {
      console.error(err);
      $('cfgStatus').textContent = 'No se pudo conectar. Revisa que esté publicada como "Aplicación web" con acceso "Cualquier usuario".';
    }
  });

  $('btnClearConfig').addEventListener('click', () => {
    localStorage.removeItem('jcubero_gal_api_url');
    setAdminKey('');
    location.reload();
  });

  const btnCopyCode = $('btnCopyCodeGs');
  if (btnCopyCode) {
    btnCopyCode.addEventListener('click', async () => {
      const status = $('copyCodeStatus');
      btnCopyCode.disabled = true;
      try {
        const res = await fetch(`google-apps-script/Code.gs?v=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rawCode = await res.text();
        await navigator.clipboard.writeText(rawCode);
        status.style.color = 'var(--ok)';
        status.textContent = '✓ Código original copiado al portapapeles (sin traducir). Ahora ve a Apps Script, borra todo y presiona Pegar.';
        toast('Code.gs original copiado ✓');
      } catch (err) {
        console.error(err);
        status.style.color = '#f4978f';
        status.textContent = 'No se pudo copiar automáticamente. Toca "Abrir Code.gs", selecciona todo y copia en modo original.';
      } finally {
        btnCopyCode.disabled = false;
      }
    });
  }

  // WhatsApp modal
  $('waModalClose').addEventListener('click', () => { $('waModal').hidden = true; });
  $('btnCopyWaMsg').addEventListener('click', () => {
    const txt = $('waMessageBox').textContent;
    navigator.clipboard?.writeText(txt).then(() => toast('Mensaje copiado ✓')).catch(() => prompt('Copia el mensaje:', txt));
  });

  init();
})();
