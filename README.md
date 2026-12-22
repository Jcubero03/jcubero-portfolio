# JCubero Photography — Portafolio Oficial

Sitio web de portafolio minimalista (negro obsidiana + dorado) para **JCubero Photography** (`@jcubero_photography`, San Rafael de Guatuso, Alajuela, Costa Rica).

## Cómo reemplazar las fotos por tus originales

Las imágenes actuales en `assets/galeria/` son fotografías editoriales de muestra para que puedas visualizar y aprobar el diseño de inmediato. Para cambiarlas por tu trabajo real, reemplaza los archivos conservando el mismo nombre (o avísame en el chat y yo las optimizo y subo):

- `hero.jpg` — Portada principal / Boda (foto real optimizada)
- `boda-01.jpg` … `boda-07.jpg` — Bodas (fotos reales optimizadas)
- `15anos-01.jpg` … `15anos-06.jpg` — 15 Años (fotos reales optimizadas)
- `equina-01.jpg` … `equina-06.jpg` — Fotografía Equina (fotos reales optimizadas)
- `taurina-01.jpg` … `taurina-06.jpg` — Fotografía Taurina (fotos reales optimizadas)
- `deporte-01.jpg` … `deporte-06.jpg` — Deportes (Rally, MTB y Fútbol — fotos reales optimizadas)
- `eventos-01.jpg` … `eventos-06.jpg` — Eventos (conciertos, eventos en vivo y privados — fotos reales optimizadas)
- `gastronomia-01.jpg` … `gastronomia-06.jpg` — Gastronomía (fotos reales optimizadas)
- `sobre-mi.jpg` — Foto vertical de José Cubero Castro
- `camara-estudio.jpg` — Foto de cierre / contacto

El logo oficial ya está incluido en `assets/logo.png`.

## Conectar tu dominio `jcuberophotography.com` en Hostinger

1. Activa **GitHub Pages** en este repositorio: *Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `/ (root)`*.
2. En **Hostinger** → *Dominios → jcuberophotography.com → DNS / Servidores de nombres*, cambia a los DNS de Hostinger (si aún usa Route 53/Kolau) y agrega:
   - `A` `@` → `185.199.108.153`
   - `A` `@` → `185.199.109.153`
   - `A` `@` → `185.199.110.153`
   - `A` `@` → `185.199.111.153`
   - `CNAME` `www` → `jcubero03.github.io`
3. Renombra `CNAME.ejemplo` → `CNAME` (o escríbelo en *Settings → Pages → Custom domain*: `jcuberophotography.com`) y activa **Enforce HTTPS**.
