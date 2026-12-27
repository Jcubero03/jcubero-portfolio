/**
 * ============================================================================
 *  JCubero Photography — Backend de Galerías para Clientes (Google Apps Script)
 *  Costo: $0/mes · Almacenamiento: tu propio Google Drive + Google Sheets
 * ============================================================================
 *
 *  INSTALACIÓN RÁPIDA (5 minutos):
 *  1. Ve a https://script.google.com y crea un proyecto nuevo.
 *  2. Borra el contenido por defecto y pega TODO este archivo.
 *  3. Cambia la constante ADMIN_KEY abajo por una clave segura tuya
 *     (solo la usarás para entrar a jcuberophotography.com/galerias/admin.html).
 *  4. Ejecuta la función `setup()` UNA VEZ (te pedirá permisos de Drive y Sheets).
 *  5. Menú superior: Implementar > Nueva implementación > Tipo: "Aplicación web"
 *     - Ejecutar como: "Yo"
 *     - Quién tiene acceso: "Cualquier usuario"
 *  6. Copia la URL que termina en `/exec` y pégala en `galerias/config.js`
 *     (o en el Panel Admin > Configuración).
 */

// ── Cambia esta clave antes de publicar ──────────────────────────────────────
const DEFAULT_ADMIN_KEY = 'CAMBIA_ESTA_CLAVE';
const SHEET_NAME = 'Galerias';
const DB_FILE_NAME = 'JCubero_Galerias_DB';

// Columnas de la hoja de cálculo (no cambiar el orden)
const HEADERS = [
  'slug',               // Identificador único en URL (?g=slug)
  'title',              // Nombre visible del evento
  'subtitle',           // Subtítulo o lugar
  'category',           // Boda, 15 Años, Baby Shower, etc.
  'eventDate',          // YYYY-MM-DD
  'folderId',           // ID de la carpeta en Google Drive
  'coverId',            // ID del archivo de portada (opcional)
  'coverPosition',      // 'center 25%' | 'center center' | 'center 70%'
  'defaultView',        // 'grid' | 'list' | 'book'
  'allowedViews',       // JSON array ej. ["grid","list","book"]
  'expiresAt',          // YYYY-MM-DD (por defecto +6 meses)
  'pin',                // PIN opcional de 4 dígitos (vacío = sin PIN)
  'allowDownload',      // true | false
  'allowFolderDownload',// true | false
  'allowFavorites',     // true | false
  'requirePolicies',    // true | false
  'watermark',          // true | false
  'policiesText',       // Texto personalizado (vacío = texto por defecto)
  'status',             // 'active' | 'paused'
  'createdAt',          // ISO timestamp
  'updatedAt',          // ISO timestamp
  'notes',              // Notas internas solo visibles para Admin
  'showInShowcase'      // true | false — mostrar portada en muro público de Clientes
];

/**
 * Ejecuta esta función UNA VEZ desde el editor de Apps Script
 * para crear automáticamente tu hoja de cálculo de control en Drive.
 */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_KEY')) {
    props.setProperty('ADMIN_KEY', DEFAULT_ADMIN_KEY);
  }
  const ss = getOrCreateSpreadsheet_();
  Logger.log('Listo! Hoja de cálculo: ' + ss.getUrl());
  Logger.log('ID de la hoja: ' + ss.getId());
  Logger.log('Recuerda cambiar ADMIN_KEY en Propiedades del proyecto si aún dice CAMBIA_ESTA_CLAVE.');
}

/**
 * Utilidad opcional: cambia tu clave de administrador desde el editor.
 */
function setAdminKey(nuevaClave) {
  if (!nuevaClave || String(nuevaClave).length < 4) {
    throw new Error('La clave debe tener al menos 4 caracteres.');
  }
  PropertiesService.getScriptProperties().setProperty('ADMIN_KEY', String(nuevaClave).trim());
  Logger.log('ADMIN_KEY actualizada correctamente.');
}

// ── Endpoints HTTP ───────────────────────────────────────────────────────────

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = String(params.action || 'get').toLowerCase();

    if (action === 'ping') {
      return json_({ ok: true, service: 'jcubero-galerias', time: new Date().toISOString() });
    }

    if (action === 'get') {
      return handleGetGallery_(params.g || '', params.pin || '');
    }

    if (action === 'showcase') {
      return handlePublicShowcase_();
    }

    if (action === 'list') {
      requireAdmin_(params.adminKey || '');
      return handleAdminList_();
    }

    if (action === 'preview') {
      requireAdmin_(params.adminKey || '');
      const folderId = extractDriveId_(params.folderId || '');
      if (!folderId) return json_({ ok: false, error: 'Carpeta de Drive inválida.' });
      const files = listImagesInFolder_(folderId, 200);
      return json_({ ok: true, folderId: folderId, count: files.length, photos: files });
    }

    return json_({ ok: false, error: 'Acción no reconocida.' });
  } catch (err) {
    return json_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = String(body.action || '').toLowerCase();

    if (action === 'get') {
      return handleGetGallery_(body.g || body.slug || '', body.pin || '');
    }

    // Todas las acciones siguientes requieren clave de administrador
    requireAdmin_(body.adminKey || '');

    if (action === 'login') {
      return json_({ ok: true, message: 'Acceso concedido.' });
    }

    if (action === 'list') {
      return handleAdminList_();
    }

    if (action === 'save') {
      return handleAdminSave_(body.gallery || {});
    }

    if (action === 'renew') {
      return handleAdminRenew_(body.slug || '', Number(body.months || 6));
    }

    if (action === 'delete') {
      return handleAdminDelete_(body.slug || '');
    }

    if (action === 'preview') {
      const folderId = extractDriveId_(body.folderId || '');
      if (!folderId) return json_({ ok: false, error: 'ID o enlace de carpeta inválido.' });
      const files = listImagesInFolder_(folderId, 250);
      return json_({ ok: true, folderId: folderId, count: files.length, photos: files });
    }

    return json_({ ok: false, error: 'Acción POST no reconocida.' });
  } catch (err) {
    return json_({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

// ── Lógica pública (cliente) ─────────────────────────────────────────────────

function handleGetGallery_(rawSlug, rawPin) {
  const slug = sanitizeSlug_(rawSlug);
  if (!slug) {
    return json_({ ok: false, code: 'MISSING_SLUG', error: 'No se especificó ninguna galería.' });
  }

  const row = findGalleryBySlug_(slug);
  if (!row) {
    return json_({ ok: false, code: 'NOT_FOUND', error: 'Esta galería no existe o el enlace es incorrecto.' });
  }

  const g = row.data;

  // Estado pausado por el fotógrafo
  if (String(g.status || 'active').toLowerCase() === 'paused') {
    return json_({
      ok: false,
      code: 'PAUSED',
      meta: publicMeta_(g),
      error: 'Esta galería está temporalmente en pausa.'
    });
  }

  // Validación real de vencimiento (hora de Costa Rica UTC-6)
  if (isExpired_(g.expiresAt)) {
    return json_({
      ok: false,
      code: 'EXPIRED',
      meta: publicMeta_(g),
      error: 'Esta galería ha vencido.'
    });
  }

  // Validación real de PIN (si está configurado)
  const expectedPin = String(g.pin || '').trim();
  if (expectedPin) {
    const providedPin = String(rawPin || '').trim();
    if (!providedPin) {
      return json_({
        ok: false,
        code: 'PIN_REQUIRED',
        meta: publicMeta_(g)
      });
    }
    if (providedPin !== expectedPin) {
      return json_({
        ok: false,
        code: 'PIN_INVALID',
        meta: publicMeta_(g),
        error: 'El PIN no coincide. Verifica el código enviado por WhatsApp.'
      });
    }
  }

  // Listar imágenes reales de la carpeta de Google Drive
  const folderId = extractDriveId_(g.folderId);
  if (!folderId) {
    return json_({ ok: false, code: 'NO_FOLDER', error: 'Esta galería aún no tiene carpeta asignada.' });
  }

  const photos = listImagesInFolder_(folderId, 800);
  const meta = publicMeta_(g);

  // Portada: usar coverId elegido o la primera foto del álbum
  const coverId = extractDriveId_(g.coverId) || (photos.length ? photos[0].id : '');
  meta.coverUrl = coverId ? buildViewUrl_(coverId, 1800) : '';
  meta.coverId = coverId;
  meta.folderUrl = toBool_(g.allowFolderDownload, true)
    ? 'https://drive.google.com/drive/folders/' + folderId
    : '';
  meta.photoCount = photos.length;

  return json_({
    ok: true,
    meta: meta,
    photos: photos
  });
}

function publicMeta_(g) {
  let allowedViews = ['grid', 'list', 'book'];
  try {
    const parsed = JSON.parse(g.allowedViews || '[]');
    if (Array.isArray(parsed) && parsed.length) allowedViews = parsed;
  } catch (e) {}

  const coverId = extractDriveId_(g.coverId);
  return {
    slug: g.slug,
    title: g.title || 'Galería',
    subtitle: g.subtitle || '',
    category: g.category || '',
    eventDate: formatDateStr_(g.eventDate),
    coverId: coverId,
    coverUrl: coverId ? buildViewUrl_(coverId, 1800) : '',
    coverPosition: g.coverPosition || 'center 25%',
    defaultView: g.defaultView || 'grid',
    allowedViews: allowedViews,
    expiresAt: formatDateStr_(g.expiresAt),
    hasPin: Boolean(String(g.pin || '').trim()),
    allowDownload: toBool_(g.allowDownload, true),
    allowFolderDownload: toBool_(g.allowFolderDownload, true),
    allowFavorites: toBool_(g.allowFavorites, true),
    requirePolicies: toBool_(g.requirePolicies, true),
    watermark: toBool_(g.watermark, false),
    policiesText: g.policiesText || ''
  };
}

// ── Muro público de portadas (Clientes) ──────────────────────────────────────

function handlePublicShowcase_() {
  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return json_({ ok: true, galleries: [] });

  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const list = [];
  for (let i = 0; i < values.length; i++) {
    const g = rowToObj_(values[i]);
    if (!g.slug) continue;
    if (String(g.status || 'active').toLowerCase() === 'paused') continue;
    if (isExpired_(g.expiresAt)) continue;

    const hasPin = Boolean(String(g.pin || '').trim());
    // Por seguridad: si la columna aún está vacía, solo mostrar automáticamente si tiene PIN.
    const rawFlag = g.showInShowcase;
    const isVisible = rawFlag === '' || rawFlag === null || typeof rawFlag === 'undefined'
      ? hasPin
      : toBool_(rawFlag, false);
    if (!isVisible) continue;

    const coverId = extractDriveId_(g.coverId);
    list.push({
      slug: g.slug,
      title: g.title || 'Galería',
      subtitle: g.subtitle || '',
      category: g.category || 'Evento',
      eventDate: formatDateStr_(g.eventDate),
      coverUrl: coverId ? buildViewUrl_(coverId, 1200) : '',
      coverPosition: g.coverPosition || 'center 25%',
      hasPin: hasPin,
      expiresAt: formatDateStr_(g.expiresAt)
    });
  }
  list.sort((a, b) => String(b.eventDate || '').localeCompare(String(a.eventDate || '')));
  return json_({ ok: true, galleries: list });
}

// ── Lógica de administrador ──────────────────────────────────────────────────

function handleAdminList_() {
  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return json_({ ok: true, galleries: [] });

  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const list = [];
  for (let i = 0; i < values.length; i++) {
    const obj = rowToObj_(values[i]);
    if (!obj.slug) continue;
    obj.eventDate = formatDateStr_(obj.eventDate);
    obj.expiresAt = formatDateStr_(obj.expiresAt);
    obj.isExpired = isExpired_(obj.expiresAt);
    obj.allowDownload = toBool_(obj.allowDownload, true);
    obj.allowFolderDownload = toBool_(obj.allowFolderDownload, true);
    obj.allowFavorites = toBool_(obj.allowFavorites, true);
    obj.requirePolicies = toBool_(obj.requirePolicies, true);
    obj.watermark = toBool_(obj.watermark, false);
    const hasPin = Boolean(String(obj.pin || '').trim());
    obj.showInShowcase = obj.showInShowcase === '' || obj.showInShowcase === null || typeof obj.showInShowcase === 'undefined'
      ? hasPin
      : toBool_(obj.showInShowcase, false);
    obj.coverUrl = obj.coverId ? buildViewUrl_(extractDriveId_(obj.coverId), 900) : '';
    try {
      obj.allowedViews = JSON.parse(obj.allowedViews || '["grid","list","book"]');
    } catch (e) {
      obj.allowedViews = ['grid', 'list', 'book'];
    }
    list.push(obj);
  }
  list.sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
  return json_({ ok: true, galleries: list });
}

function handleAdminSave_(input) {
  const slug = sanitizeSlug_(input.slug || input.title || '');
  if (!slug) return json_({ ok: false, error: 'El nombre o enlace corto (slug) es obligatorio.' });

  const folderId = extractDriveId_(input.folderId || input.folderUrl || '');
  if (!folderId) return json_({ ok: false, error: 'Debes pegar un enlace o ID válido de carpeta de Google Drive.' });

  const nowIso = new Date().toISOString();
  const existing = findGalleryBySlug_(slug);

  const allowedViews = Array.isArray(input.allowedViews) && input.allowedViews.length
    ? input.allowedViews
    : ['grid', 'list', 'book'];

  const record = {
    slug: slug,
    title: String(input.title || slug).trim(),
    subtitle: String(input.subtitle || '').trim(),
    category: String(input.category || '').trim(),
    eventDate: formatDateStr_(input.eventDate) || todayCostaRica_(),
    folderId: folderId,
    coverId: extractDriveId_(input.coverId || ''),
    coverPosition: String(input.coverPosition || 'center 25%').trim(),
    defaultView: ['grid', 'list', 'book'].indexOf(input.defaultView) >= 0 ? input.defaultView : 'grid',
    allowedViews: JSON.stringify(allowedViews),
    expiresAt: formatDateStr_(input.expiresAt) || addMonths_(todayCostaRica_(), 6),
    pin: String(input.pin || '').trim(),
    allowDownload: Boolean(input.allowDownload !== false),
    allowFolderDownload: Boolean(input.allowFolderDownload !== false),
    allowFavorites: Boolean(input.allowFavorites !== false),
    requirePolicies: Boolean(input.requirePolicies !== false),
    watermark: Boolean(input.watermark === true),
    policiesText: String(input.policiesText || '').trim(),
    status: input.status === 'paused' ? 'paused' : 'active',
    createdAt: existing ? (existing.data.createdAt || nowIso) : nowIso,
    updatedAt: nowIso,
    notes: String(input.notes || '').trim(),
    showInShowcase: Boolean(input.showInShowcase === true)
  };

  const sheet = getSheet_();
  const rowValues = HEADERS.map(h => record[h]);
  if (existing) {
    sheet.getRange(existing.rowIndex, 1, 1, HEADERS.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }

  return json_({ ok: true, slug: slug, gallery: record });
}

function handleAdminRenew_(rawSlug, months) {
  const slug = sanitizeSlug_(rawSlug);
  const existing = findGalleryBySlug_(slug);
  if (!existing) return json_({ ok: false, error: 'Galería no encontrada.' });

  const base = isExpired_(existing.data.expiresAt) ? todayCostaRica_() : formatDateStr_(existing.data.expiresAt);
  const newExpires = addMonths_(base || todayCostaRica_(), months || 6);
  const sheet = getSheet_();
  sheet.getRange(existing.rowIndex, HEADERS.indexOf('expiresAt') + 1).setValue(newExpires);
  sheet.getRange(existing.rowIndex, HEADERS.indexOf('status') + 1).setValue('active');
  sheet.getRange(existing.rowIndex, HEADERS.indexOf('updatedAt') + 1).setValue(new Date().toISOString());

  return json_({ ok: true, slug: slug, expiresAt: newExpires });
}

function handleAdminDelete_(rawSlug) {
  const slug = sanitizeSlug_(rawSlug);
  const existing = findGalleryBySlug_(slug);
  if (!existing) return json_({ ok: false, error: 'Galería no encontrada.' });
  getSheet_().deleteRow(existing.rowIndex);
  return json_({ ok: true, deleted: slug });
}

// ── Utilidades Drive y Sheets ────────────────────────────────────────────────

function listImagesInFolder_(folderId, limit) {
  const folder = DriveApp.getFolderById(folderId);
  const files = folder.getFiles();
  const items = [];

  while (files.hasNext()) {
    const file = files.next();
    const mime = String(file.getMimeType() || '');
    if (mime.indexOf('image/') !== 0) continue;
    const id = file.getId();
    items.push({
      id: id,
      name: file.getName(),
      mime: mime,
      size: file.getSize(),
      thumb: buildViewUrl_(id, 900),
      view: buildViewUrl_(id, 2000),
      download: 'https://drive.google.com/uc?export=download&id=' + id,
      fallback: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1200'
    });
    if (items.length >= limit) break;
  }

  // Orden natural por nombre de archivo (ej. Foto-1, Foto-2, ..., Foto-10)
  items.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true, sensitivity: 'base' }));
  return items;
}

function buildViewUrl_(fileId, width) {
  return 'https://lh3.googleusercontent.com/d/' + fileId + '=w' + (width || 1600);
}

function extractDriveId_(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  // URL de carpeta: /folders/{ID}
  let m = s.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (m) return m[1];
  // URL de archivo: /file/d/{ID} o /d/{ID}
  m = s.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (m) return m[1];
  // Parámetro ?id={ID}
  m = s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (m) return m[1];
  // ID puro
  if (/^[a-zA-Z0-9_-]{10,}$/.test(s)) return s;
  return '';
}

function getOrCreateSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('SHEET_ID');
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {}
  }
  const existing = DriveApp.getFilesByName(DB_FILE_NAME);
  let ss;
  if (existing.hasNext()) {
    ss = SpreadsheetApp.open(existing.next());
  } else {
    ss = SpreadsheetApp.create(DB_FILE_NAME);
  }
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.getSheets()[0];
    sheet.setName(SHEET_NAME);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }
  props.setProperty('SHEET_ID', ss.getId());
  return ss;
}

function getSheet_() {
  const ss = getOrCreateSpreadsheet_();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastColumn() < HEADERS.length) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  return sheet;
}

function findGalleryBySlug_(slug) {
  const sheet = getSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return null;
  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  for (let i = 0; i < values.length; i++) {
    const obj = rowToObj_(values[i]);
    if (String(obj.slug || '').trim().toLowerCase() === slug.toLowerCase()) {
      return { rowIndex: i + 2, data: obj };
    }
  }
  return null;
}

function rowToObj_(row) {
  const obj = {};
  for (let i = 0; i < HEADERS.length; i++) {
    obj[HEADERS[i]] = row[i];
  }
  return obj;
}

function requireAdmin_(provided) {
  const props = PropertiesService.getScriptProperties();
  const saved = String(props.getProperty('ADMIN_KEY') || DEFAULT_ADMIN_KEY).trim();
  if (!saved || saved === 'CAMBIA_ESTA_CLAVE') {
    throw new Error('Debes cambiar ADMIN_KEY en Apps Script antes de usar el panel.');
  }
  if (String(provided || '').trim() !== saved) {
    throw new Error('Clave de administrador incorrecta.');
  }
}

function sanitizeSlug_(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function todayCostaRica_() {
  return Utilities.formatDate(new Date(), 'America/Costa_Rica', 'yyyy-MM-dd');
}

function formatDateStr_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, 'America/Costa_Rica', 'yyyy-MM-dd');
  }
  const s = String(val).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

function addMonths_(dateStr, months) {
  const parts = String(dateStr || todayCostaRica_()).split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], (parts[1] || 1) - 1 + Number(months || 6), parts[2] || 1));
  return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
}

function isExpired_(expiresAt) {
  const str = formatDateStr_(expiresAt);
  if (!str) return false;
  return todayCostaRica_() > str;
}

function toBool_(v, fallback) {
  if (v === true || v === false) return v;
  const s = String(v || '').trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'si' || s === 'sí') return true;
  if (s === 'false' || s === '0' || s === 'no') return false;
  return fallback;
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
