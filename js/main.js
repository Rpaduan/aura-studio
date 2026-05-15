(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  /* --------------------------------------------------------------------------
     Header / navigation
     -------------------------------------------------------------------------- */
  function setupHeader() {
    const header = document.querySelector(".site-header");
    const navToggle = document.querySelector(".nav-toggle");
    const siteNav = document.querySelector(".site-nav");
    const navLinks = document.querySelectorAll(".site-nav a, .header-cta");

    if (!header) return;

    function updateHeader() {
      header.classList.toggle("is-scrolled", window.scrollY > 48);
    }

    window.addEventListener("scroll", updateHeader, { passive: true });
    updateHeader();

    function closeNav() {
      if (!navToggle || !siteNav) return;
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.setAttribute("aria-label", "Abrir menu");
      siteNav.classList.remove("is-open");
      document.body.style.overflow = "";
    }

    function openNav() {
      if (!navToggle || !siteNav) return;
      navToggle.setAttribute("aria-expanded", "true");
      navToggle.setAttribute("aria-label", "Fechar menu");
      siteNav.classList.add("is-open");
      document.body.style.overflow = "hidden";
    }

    navToggle?.addEventListener("click", () => {
      const expanded = navToggle.getAttribute("aria-expanded") === "true";
      expanded ? closeNav() : openNav();
    });

    navLinks.forEach((link) => {
      link.addEventListener("click", closeNav);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeNav();
    });

    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", (e) => {
        const id = anchor.getAttribute("href");
        if (!id || id === "#") return;

        const target = document.querySelector(id);
        if (!target) return;

        e.preventDefault();
        const offset = header.offsetHeight;
        const top =
          target.getBoundingClientRect().top + window.scrollY - offset;

        window.scrollTo({ top, behavior: "smooth" });
      });
    });
  }

  /* --------------------------------------------------------------------------
     Scroll reveal (Intersection Observer)
     -------------------------------------------------------------------------- */
  function setupReveal() {
    const reveals = document.querySelectorAll(".reveal:not([data-build-panel])");

    if (!reveals.length) return;

    if (prefersReducedMotion) {
      reveals.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    reveals.forEach((el) => observer.observe(el));
  }

  /* --------------------------------------------------------------------------
     Build Sequence — GSAP ScrollTrigger + reverse video scrub
     -------------------------------------------------------------------------- */
  function setupBuildSequence() {
    const section = document.querySelector("[data-build-sequence]");
    if (!section) return null;

    const pin = section.querySelector("[data-build-pin]");
    const video = section.querySelector("[data-build-video]");
    const panels = gsap.utils.toArray(
      section.querySelectorAll("[data-build-panel]")
    );

    if (!pin || !video) return null;

    if (prefersReducedMotion || typeof gsap === "undefined") {
      section.classList.add("build-sequence--static");
      return null;
    }

    if (typeof ScrollTrigger === "undefined") {
      section.classList.add("build-sequence--static");
      return null;
    }

    gsap.registerPlugin(ScrollTrigger);

    let duration = 0;
    let sequenceTween = null;
    let resizeTimer = null;

    const SCROLL_ID = "build-sequence";
    const scrollDistance = () => Math.round(window.innerHeight * 3.5);

    function clamp01(value) {
      return Math.min(1, Math.max(0, value));
    }

    function syncVideoFromProgress(progress) {
      if (!duration || !Number.isFinite(duration)) return;
      video.pause();
      video.currentTime = duration * (1 - clamp01(progress));
    }

    function snapVideoAtProgress(progress) {
      if (!duration || !Number.isFinite(duration)) return;
      video.pause();
      if (progress <= 0) {
        video.currentTime = duration;
      } else if (progress >= 1) {
        video.currentTime = 0;
      } else {
        syncVideoFromProgress(progress);
      }
    }

    function destroySequence() {
      const existing = ScrollTrigger.getById(SCROLL_ID);
      if (existing) existing.kill();

      if (sequenceTween) {
        sequenceTween.kill();
        sequenceTween = null;
      }
    }

    function refreshBuildSequence() {
      ScrollTrigger.refresh();
      const st = ScrollTrigger.getById(SCROLL_ID);
      if (st && duration) {
        syncVideoFromProgress(st.progress);
        if (sequenceTween) sequenceTween.progress(st.progress);
      } else if (duration) {
        snapVideoAtProgress(0);
      }
    }

    function buildTimeline() {
      destroySequence();

      duration = video.duration;
      if (!duration || !Number.isFinite(duration)) return false;

      video.pause();
      snapVideoAtProgress(0);

      const panelCount = panels.length || 1;
      const segment = 1 / panelCount;

      gsap.set(panels, {
        autoAlpha: 0,
        visibility: "hidden",
        yPercent: -50,
      });

      sequenceTween = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          id: SCROLL_ID,
          trigger: section,
          start: "center center",
          end: () => `+=${scrollDistance()}`,
          pin: pin,
          pinSpacing: true,
          scrub: 1,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => syncVideoFromProgress(self.progress),
          onEnter: (self) => syncVideoFromProgress(self.progress),
          onEnterBack: (self) => syncVideoFromProgress(self.progress),
          onLeave: () => {
            video.pause();
            video.currentTime = 0;
          },
          onLeaveBack: () => {
            video.pause();
            video.currentTime = duration;
          },
        },
      });

      panels.forEach((panel, index) => {
        const isLeft = panel.classList.contains("build-sequence__panel--left");
        const xFrom = isLeft ? -56 : 56;
        const tStart = index * segment + 0.04;
        const tHide = Math.min(index * segment + segment * 0.88, 0.98);

        sequenceTween.fromTo(
          panel,
          {
            autoAlpha: 0,
            x: xFrom,
            yPercent: -50,
            y: 24,
            visibility: "hidden",
          },
          {
            autoAlpha: 1,
            x: 0,
            yPercent: -50,
            y: 0,
            visibility: "visible",
            duration: segment * 0.22,
            ease: "power2.out",
          },
          tStart
        );

        sequenceTween.to(
          panel,
          {
            autoAlpha: 0,
            x: xFrom * 0.45,
            yPercent: -50,
            y: -16,
            visibility: "hidden",
            duration: segment * 0.18,
            ease: "power2.in",
          },
          tHide
        );
      });

      requestAnimationFrame(refreshBuildSequence);
      return true;
    }

    function initWhenReady() {
      const tryBuild = () => {
        if (video.duration && Number.isFinite(video.duration)) {
          return buildTimeline();
        }
        return false;
      };

      if (tryBuild()) return;

      const onReady = () => {
        if (tryBuild()) {
          video.removeEventListener("loadedmetadata", onReady);
          video.removeEventListener("loadeddata", onReady);
        }
      };

      video.addEventListener("loadedmetadata", onReady);
      video.addEventListener("loadeddata", onReady);
      video.addEventListener(
        "error",
        () => {
          section.classList.add("build-sequence--static");
        },
        { once: true }
      );

      if (video.readyState === 0) {
        video.load();
      }
    }

    initWhenReady();

    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (video.duration && Number.isFinite(video.duration)) {
          buildTimeline();
        }
      }, 250);
    });

    window.addEventListener("load", () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(refreshBuildSequence);
      });
    });

    window.addEventListener("pageshow", () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(refreshBuildSequence);
      });
    });

    return { refresh: refreshBuildSequence, rebuild: buildTimeline };
  }

  /* --------------------------------------------------------------------------
     Hero / other videos — pause when off-screen
     -------------------------------------------------------------------------- */
  function setupVideoObserver() {
    const videos = document.querySelectorAll(
      "video:not([data-build-video])"
    );

    if (!videos.length || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const vid = entry.target;
          if (entry.isIntersecting) {
            vid.play().catch(() => {});
          } else {
            vid.pause();
          }
        });
      },
      { threshold: 0.25 }
    );

    videos.forEach((vid) => {
      if (prefersReducedMotion) {
        vid.pause();
        vid.removeAttribute("autoplay");
      }
      observer.observe(vid);
    });
  }

  /* --------------------------------------------------------------------------
     Contact form
     -------------------------------------------------------------------------- */
  function setupForm() {
    const form = document.querySelector(".contact-form");
    const yearEl = document.getElementById("ano-atual");

    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    if (!form) return;

    const validators = {
      nome(value) {
        if (!value.trim()) return "Informe seu nome.";
        if (value.trim().length < 2) return "Nome muito curto.";
        return "";
      },
      email(value) {
        if (!value.trim()) return "Informe seu e-mail.";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          return "E-mail inválido.";
        }
        return "";
      },
      mensagem(value) {
        if (!value.trim()) return "Escreva sua mensagem.";
        if (value.trim().length < 10) {
          return "Mensagem muito curta (mín. 10 caracteres).";
        }
        return "";
      },
    };

    function validateField(field) {
      const input = field.querySelector("input, textarea");
      const errorEl = field.querySelector(".form-field__error");
      const name = field.dataset.field;
      const message = validators[name] ? validators[name](input.value) : "";

      field.classList.toggle("is-invalid", Boolean(message));
      if (errorEl) errorEl.textContent = message;
      return !message;
    }

    form.querySelectorAll(".form-field").forEach((field) => {
      const input = field.querySelector("input, textarea");
      input?.addEventListener("blur", () => validateField(field));
      input?.addEventListener("input", () => {
        if (field.classList.contains("is-invalid")) {
          validateField(field);
        }
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const fields = [...form.querySelectorAll(".form-field")];
      const allValid = fields.every(validateField);
      if (!allValid) return;

      const submitBtn = form.querySelector('button[type="submit"]');
      const successEl = form.querySelector(".form-success");

      submitBtn?.classList.add("is-loading");
      submitBtn.disabled = true;

      await new Promise((resolve) => setTimeout(resolve, 1200));

      submitBtn?.classList.remove("is-loading");
      submitBtn.disabled = false;

      if (successEl) successEl.hidden = false;

      form.reset();
      fields.forEach((f) => f.classList.remove("is-invalid"));
    });
  }

  /* --------------------------------------------------------------------------
     Bootstrap
     -------------------------------------------------------------------------- */
  function init() {
    setupHeader();
    setupReveal();
    setupBuildSequence();
    setupVideoObserver();
    setupForm();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
