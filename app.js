/* ==========================================================================
   JCubero Photography — Interacciones del Portafolio
   ========================================================================== */

(function () {
  "use strict";

  const WA_BASE = "https://wa.me/50688311059?text=";

  // Header scroll state + hero reveal
  const header = document.getElementById("site-header");
  const hero = document.getElementById("inicio");
  requestAnimationFrame(() => hero && hero.classList.add("is-ready"));

  function updateHeader() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 36);
  }
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  // Mobile navigation
  const navToggle = document.getElementById("nav-toggle");
  const navLinks = document.getElementById("nav-links");
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const open = navLinks.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Scroll reveal observer
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  // Gallery filtering ("Todo" displays featured highlights; category tabs show every photo)
  const filterBtns = document.querySelectorAll(".filter-btn");
  const galleryItems = Array.from(document.querySelectorAll(".gallery-item"));

  function applyFilter(cat) {
    galleryItems.forEach((item) => {
      const isFeatured = item.dataset.featured === "true";
      const match = cat === "todo" ? isFeatured : item.dataset.category === cat;
      item.classList.toggle("is-hidden", !match);
      if (match) item.classList.add("is-visible");
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.dataset.filter;
      filterBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      applyFilter(cat);
    });
  });

  applyFilter("todo");

  // Fullscreen Lightbox
  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lightbox-img");
  const lbCat = document.getElementById("lightbox-cat");
  const lbTitle = document.getElementById("lightbox-title");
  const lbCta = document.getElementById("lightbox-cta");
  const lbClose = document.getElementById("lightbox-close");
  const lbPrev = document.getElementById("lightbox-prev");
  const lbNext = document.getElementById("lightbox-next");

  let visibleItems = [];
  let currentIndex = 0;

  function refreshVisible() {
    visibleItems = galleryItems.filter((el) => !el.classList.contains("is-hidden"));
  }

  function showSlide(index) {
    if (!visibleItems.length) return;
    currentIndex = (index + visibleItems.length) % visibleItems.length;
    const item = visibleItems[currentIndex];
    const img = item.querySelector("img");
    const cat = item.dataset.label || item.dataset.category;
    const title = item.dataset.title || img.alt;

    lbImg.src = img.src;
    lbImg.alt = img.alt;
    lbCat.textContent = cat;
    lbTitle.textContent = title;
    const msg = `¡Hola José! Vi "${title}" (${cat}) en tu portafolio y me gustaría cotizar un servicio similar.`;
    lbCta.href = WA_BASE + encodeURIComponent(msg);
  }

  function openLightbox(item) {
    refreshVisible();
    const idx = visibleItems.indexOf(item);
    showSlide(idx >= 0 ? idx : 0);
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  galleryItems.forEach((item) => {
    item.addEventListener("click", () => openLightbox(item));
    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openLightbox(item);
      }
    });
  });

  if (lbClose) lbClose.addEventListener("click", closeLightbox);
  if (lbPrev) lbPrev.addEventListener("click", () => showSlide(currentIndex - 1));
  if (lbNext) lbNext.addEventListener("click", () => showSlide(currentIndex + 1));

  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  // Terms & Privacy Modal
  const termsModal = document.getElementById("terms-modal");
  const openTermsBtn = document.getElementById("open-terms");
  const closeTermsBtn = document.getElementById("close-terms");

  function openTerms() {
    if (!termsModal) return;
    termsModal.classList.add("is-open");
    termsModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeTerms() {
    if (!termsModal) return;
    termsModal.classList.remove("is-open");
    termsModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  if (openTermsBtn) openTermsBtn.addEventListener("click", openTerms);
  if (closeTermsBtn) closeTermsBtn.addEventListener("click", closeTerms);
  if (termsModal) {
    termsModal.addEventListener("click", (e) => {
      if (e.target === termsModal) closeTerms();
    });
  }

  // Keyboard navigation
  document.addEventListener("keydown", (e) => {
    if (lightbox && lightbox.classList.contains("is-open")) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") showSlide(currentIndex - 1);
      if (e.key === "ArrowRight") showSlide(currentIndex + 1);
    } else if (termsModal && termsModal.classList.contains("is-open") && e.key === "Escape") {
      closeTerms();
    }
  });

  // Booking / Reservar form
  const bookingForm = document.getElementById("booking-form");
  const bookingEmailBtn = document.getElementById("booking-email");
  const bookingStatus = document.getElementById("booking-status");
  const dateInput = document.getElementById("res-fecha");

  if (dateInput) {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    dateInput.min = `${yyyy}-${mm}-${dd}`;
  }

  function formatDateCR(isoDate) {
    if (!isoDate) return "";
    const [y, m, d] = isoDate.split("-");
    return d && m && y ? `${d}/${m}/${y}` : isoDate;
  }

  function showBookingStatus(html, isError) {
    if (!bookingStatus) return;
    bookingStatus.innerHTML = html;
    bookingStatus.classList.add("is-visible");
    bookingStatus.classList.toggle("is-error", Boolean(isError));
  }

  function collectBookingData() {
    const nombre = (document.getElementById("res-nombre")?.value || "").trim();
    const telefono = (document.getElementById("res-telefono")?.value || "").trim();
    const servicio = (document.getElementById("res-servicio")?.value || "").trim();
    const fecha = (document.getElementById("res-fecha")?.value || "").trim();
    const lugar = (document.getElementById("res-lugar")?.value || "").trim();
    const detalles = (document.getElementById("res-detalles")?.value || "").trim();

    if (!nombre || !telefono || !servicio || !fecha || !lugar) {
      showBookingStatus("Por favor completa todos los campos marcados con <strong>*</strong> para preparar tu solicitud.", true);
      return null;
    }

    const lines = [
      "¡Hola José! Quiero solicitar una reserva con JCubero Photography:",
      "",
      `• Nombre: ${nombre}`,
      `• Teléfono: ${telefono}`,
      `• Servicio: ${servicio}`,
      `• Fecha: ${formatDateCR(fecha)}`,
      `• Lugar: ${lugar}`,
    ];
    if (detalles) lines.push(`• Detalles: ${detalles}`);
    lines.push("", "¿Tienes disponibilidad para esa fecha y me puedes enviar cotización?");

    return {
      nombre,
      servicio,
      fechaCR: formatDateCR(fecha),
      message: lines.join("\n"),
    };
  }

  if (bookingForm) {
    bookingForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = collectBookingData();
      if (!data) return;
      const url = WA_BASE + encodeURIComponent(data.message);
      window.open(url, "_blank", "noopener");
      showBookingStatus(
        `Solicitud lista para <strong>${data.servicio}</strong> (${data.fechaCR}). Si no se abrió WhatsApp automáticamente, <a href="${url}" target="_blank" rel="noopener">haz clic aquí para enviarla</a>.`,
        false
      );
    });
  }

  if (bookingEmailBtn) {
    bookingEmailBtn.addEventListener("click", () => {
      const data = collectBookingData();
      if (!data) return;
      const subject = `Solicitud de reserva: ${data.servicio} (${data.fechaCR})`;
      const mailto = `mailto:jcuberophotography@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(data.message)}`;
      window.location.href = mailto;
      showBookingStatus(
        `Se abrió tu correo con la solicitud para <strong>${data.servicio}</strong> (${data.fechaCR}). Si prefieres, <a href="${WA_BASE + encodeURIComponent(data.message)}" target="_blank" rel="noopener">envíala por WhatsApp aquí</a>.`,
        false
      );
    });
  }
})();
