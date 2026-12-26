# Guía rápida — Conectar tus Galerías con Google Drive ($0/mes)

Tu portal ya está publicado en **`https://jcuberophotography.com/galerias/`** sin tocar DNS.
Para que lea tus carpetas reales de **Google Drive** (con vencimiento de **6 meses** y PIN real validado en servidor), sigue estos **5 pasos únicos** (~5 minutos):

---

## Paso 1: Crear el proyecto en Google Apps Script
1. Entra con tu cuenta de Google (`jcuberophotography@gmail.com`) a [https://script.google.com](https://script.google.com).
2. Haz clic en **Nuevo proyecto** y ponle nombre: `JCubero Galerias API`.
3. Borra lo que aparece en `Código.gs` y **pega todo el contenido** de `galerias/google-apps-script/Code.gs`.
4. Cambia la línea:
   ```js
   const DEFAULT_ADMIN_KEY = 'CAMBIA_ESTA_CLAVE';
   ```
   por tu clave privada de administrador (ej. una frase o PIN largo que solo tú conozcas).
5. Presiona **Guardar** (`Ctrl + S` / `Cmd + S`).

---

## Paso 2: Crear tu base de datos automática (Google Sheets)
1. En la barra superior del editor, selecciona la función **`setup`** y haz clic en **Ejecutar**.
2. Google te pedirá permisos la primera vez:
   - **Revisar permisos** → elige tu cuenta → **Configuración avanzada** → **Ir a JCubero Galerias API (no seguro)** → **Permitir**.
3. Eso crea automáticamente una hoja llamada **`JCubero_Galerias_DB`** en tu Google Drive.

---

## Paso 3: Publicar el enlace de la API
1. Arriba a la derecha, haz clic en **Implementar** → **Nueva implementación**.
2. En **Seleccionar tipo** (engranaje), elige **Aplicación web**.
3. Configura:
   - **Descripción:** `v1`
   - **Ejecutar como:** **Yo**
   - **Quién tiene acceso:** **Cualquier usuario**
4. Haz clic en **Implementar** y copia la **URL de la aplicación web** (termina en `/exec`).

---

## Paso 4: Pegar la URL en tu portal
Puedes hacerlo de dos formas:
- **Permanente (recomendado):** pega esa URL dentro de `APPS_SCRIPT_URL` en `galerias/config.js`, guarda y haz push (o pásamela y yo lo actualizo por ti).
- **Desde tu celular/PC al instante:** entra a `https://jcuberophotography.com/galerias/admin.html` → **Configuración**, pega la URL `/exec` y tu clave de administrador.

---

## Paso 5: Entregar cada evento en 1 minuto
1. Sube la carpeta de fotos a tu Google Drive (como siempre).
2. Haz clic derecho en la carpeta → **Compartir** → **Acceso general:** *"Cualquier persona con el enlace"* (rol **Lector**).
3. Entra a **`https://jcuberophotography.com/galerias/admin.html`**.
4. Pega el enlace de la carpeta de Drive → pulsa **Cargar fotos de Drive** → elige la **portada**, título, vista por defecto (**Cuadrícula / Lista / Modo Libro**), fecha de vencimiento (**6 meses por defecto**), PIN opcional y políticas.
5. Pulsa **Guardar galería** y luego **Copiar mensaje de WhatsApp** listo para enviárselo a tu cliente.

---

### Reactivación después de 6 meses (+₡15,000)
Cuando venza una galería, el cliente verá automáticamente una pantalla elegante con tu logo, tus contactos y el aviso de reactivación por **₡15,000 colones (6 meses más)**. Si te paga la reactivación, entras a **Admin** y pulsas **`+6 meses`** en esa galería — queda activa al instante sin volver a subir nada.
