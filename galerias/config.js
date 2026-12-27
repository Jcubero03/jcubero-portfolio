/**
 * ==========================================================================
 *  JCubero Photography — Configuración del Portal de Galerías
 *  Edita únicamente APPS_SCRIPT_URL después de desplegar Code.gs.
 * ==========================================================================
 */
window.JCUBERO_GALLERY_CONFIG = {
  // Pega aquí la URL de tu aplicación web de Google Apps Script (termina en /exec).
  // Mientras esté vacía, el portal funciona en Modo Demo usando fotos reales de tu portafolio.
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbxrVSL9gLa5MXkbv1LILaV5_ZeZDND5xfGU2wSx-3mdler5dfdqehMwkVUXCKGiiC__/exec",

  brand: {
    name: "JCubero Photography",
    handle: "@jcubero_photography",
    instagramUrl: "https://www.instagram.com/jcubero_photography/",
    phoneDisplay: "+506 8831-1059",
    whatsappNumber: "50688311059",
    email: "jcuberophotography@gmail.com",
    website: "https://jcuberophotography.com/",
    location: "San Rafael de Guatuso, Alajuela, Costa Rica",
    logo: "../assets/logo.png"
  },

  defaults: {
    expirationMonths: 6,
    reactivationFee: "₡15,000",
    reactivationMonths: 6,
    policiesSummary: [
      "Las fotografías estarán disponibles en línea durante 6 meses a partir de la entrega.",
      "Después de los 6 meses, volver a adquirir o reactivar el acceso tiene un costo adicional de ₡15,000 colones y la galería permanecerá habilitada por 6 meses más.",
      "Uso exclusivamente personal y familiar. Prohibida la reventa o uso comercial sin autorización escrita.",
      "Al compartir en redes sociales, agradecemos conservar los créditos a @jcubero_photography.",
      "Te recomendamos descargar y respaldar tus fotos favoritas en tu dispositivo o computadora."
    ]
  },

  // Galerías de demostración (se usan automáticamente mientras APPS_SCRIPT_URL esté vacío,
  // o si se abre ?g=demo, ?g=demo-pin o ?g=demo-expirada).
  demoGalleries: {
    "demo": {
      meta: {
        slug: "demo",
        title: "Boda Josuany & Luis",
        subtitle: "Alajuela, Costa Rica · Vista de demostración",
        category: "Boda",
        eventDate: "2026-11-28",
        coverUrl: "../assets/galeria/hero.jpg",
        coverPosition: "center 28%",
        defaultView: "grid",
        allowedViews: ["grid", "list", "book"],
        expiresAt: "2027-06-26",
        hasPin: false,
        allowDownload: true,
        allowFolderDownload: true,
        allowFavorites: true,
        requirePolicies: true,
        watermark: false,
        policiesText: "",
        folderUrl: "https://jcuberophotography.com/",
        isDemo: true
      },
      photos: [
        { id: "d01", name: "Boda-01.jpg", thumb: "../assets/galeria/hero.jpg", view: "../assets/galeria/hero.jpg", download: "../assets/galeria/hero.jpg" },
        { id: "d02", name: "Boda-02.jpg", thumb: "../assets/galeria/boda-01.jpg", view: "../assets/galeria/boda-01.jpg", download: "../assets/galeria/boda-01.jpg" },
        { id: "d03", name: "Boda-03.jpg", thumb: "../assets/galeria/boda-02.jpg", view: "../assets/galeria/boda-02.jpg", download: "../assets/galeria/boda-02.jpg" },
        { id: "d04", name: "Boda-04.jpg", thumb: "../assets/galeria/boda-03.jpg", view: "../assets/galeria/boda-03.jpg", download: "../assets/galeria/boda-03.jpg" },
        { id: "d05", name: "Boda-05.jpg", thumb: "../assets/galeria/boda-04.jpg", view: "../assets/galeria/boda-04.jpg", download: "../assets/galeria/boda-04.jpg" },
        { id: "d06", name: "Boda-06.jpg", thumb: "../assets/galeria/boda-05.jpg", view: "../assets/galeria/boda-05.jpg", download: "../assets/galeria/boda-05.jpg" },
        { id: "d07", name: "Boda-07.jpg", thumb: "../assets/galeria/boda-06.jpg", view: "../assets/galeria/boda-06.jpg", download: "../assets/galeria/boda-06.jpg" },
        { id: "d08", name: "Boda-08.jpg", thumb: "../assets/galeria/boda-07.jpg", view: "../assets/galeria/boda-07.jpg", download: "../assets/galeria/boda-07.jpg" },
        { id: "d09", name: "15Anos-01.jpg", thumb: "../assets/galeria/15anos-01.jpg", view: "../assets/galeria/15anos-01.jpg", download: "../assets/galeria/15anos-01.jpg" },
        { id: "d10", name: "15Anos-02.jpg", thumb: "../assets/galeria/15anos-02.jpg", view: "../assets/galeria/15anos-02.jpg", download: "../assets/galeria/15anos-02.jpg" },
        { id: "d11", name: "15Anos-03.jpg", thumb: "../assets/galeria/15anos-03.jpg", view: "../assets/galeria/15anos-03.jpg", download: "../assets/galeria/15anos-03.jpg" },
        { id: "d12", name: "15Anos-04.jpg", thumb: "../assets/galeria/15anos-04.jpg", view: "../assets/galeria/15anos-04.jpg", download: "../assets/galeria/15anos-04.jpg" }
      ]
    },
    "demo-pin": {
      pin: "1234",
      aliasOf: "demo"
    },
    "demo-expirada": {
      expired: true,
      meta: {
        slug: "demo-expirada",
        title: "15 Años · Ejemplo Expirado",
        subtitle: "Alajuela, Costa Rica",
        category: "15 Años",
        eventDate: "2026-05-10",
        coverUrl: "../assets/galeria/15anos-01.jpg",
        coverPosition: "center 22%",
        expiresAt: "2026-11-10",
        isDemo: true
      }
    }
  },

  // Tarjetas de muestra que se ven en /galerias/ mientras aún no haya galerías reales
  // marcadas como "Mostrar portada en muro de Clientes" (o antes de actualizar Code.gs).
  showcaseSamples: [
    {
      slug: "demo",
      title: "Boda Josuany & Luis",
      subtitle: "Alajuela, Costa Rica",
      category: "Boda",
      eventDate: "2026-11-28",
      coverUrl: "../assets/galeria/hero.jpg",
      coverPosition: "center 26%",
      hasPin: false,
      isSampleOpen: true,
      href: "?g=demo&view=book&preview=1"
    },
    {
      slug: "demo-pin",
      title: "15 Años · Gala Nocturna",
      subtitle: "San Carlos, Alajuela",
      category: "15 Años",
      eventDate: "2026-10-18",
      coverUrl: "../assets/galeria/15anos-01.jpg",
      coverPosition: "center 22%",
      hasPin: true,
      isSampleLocked: true,
      href: "?g=demo-pin"
    },
    {
      slug: "demo-pin",
      title: "Pasión Equina · Tope",
      subtitle: "Zona Norte, Costa Rica",
      category: "Equino",
      eventDate: "2026-09-12",
      coverUrl: "../assets/galeria/equina-01.jpg",
      coverPosition: "center 30%",
      hasPin: true,
      isSampleLocked: true,
      href: "?g=demo-pin"
    }
  ]
};
