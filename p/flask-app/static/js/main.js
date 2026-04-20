/**
 * NovaStar — Main JavaScript
 * Handles: navbar scroll, mobile menu, animations, counter, particles
 */

"use strict";

/* ─────────────────────────────────────────
   Navbar: compact on scroll
───────────────────────────────────────── */
const navbar = document.getElementById("navbar");
if (navbar) {
  window.addEventListener("scroll", () => {
    navbar.classList.toggle("scrolled", window.scrollY > 40);
  }, { passive: true });
}

/* ─────────────────────────────────────────
   Mobile hamburger menu
───────────────────────────────────────── */
const hamburger = document.getElementById("hamburger");
const mobileDrawer = document.getElementById("mobile-drawer");

if (hamburger && mobileDrawer) {
  hamburger.addEventListener("click", () => {
    const isOpen = mobileDrawer.classList.toggle("open");
    hamburger.classList.toggle("open", isOpen);
    hamburger.setAttribute("aria-expanded", String(isOpen));
    document.body.classList.toggle("drawer-open", isOpen);
  });

  // Close on drawer link click
  mobileDrawer.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      mobileDrawer.classList.remove("open");
      hamburger.classList.remove("open");
      hamburger.setAttribute("aria-expanded", "false");
      document.body.classList.remove("drawer-open");
    });
  });
}

/* ─────────────────────────────────────────
   Smooth scroll for anchor links
───────────────────────────────────────── */
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
  anchor.addEventListener("click", function (e) {
    const target = document.querySelector(this.getAttribute("href"));
    if (target) {
      e.preventDefault();
      const offset = 80; // navbar height
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: "smooth" });
    }
  });
});

/* ─────────────────────────────────────────
   Scroll-reveal animations (Intersection Observer)
───────────────────────────────────────── */
const revealEls = document.querySelectorAll(".reveal");
if (revealEls.length) {
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  revealEls.forEach(el => revealObserver.observe(el));
}

/* ─────────────────────────────────────────
   Animated stat counters
───────────────────────────────────────── */
function animateCounter(el) {
  const raw = el.dataset.target || el.textContent;
  const suffix = raw.replace(/[\d.]/g, "");       // e.g. "K+", "%"
  const numeric = parseFloat(raw.replace(/[^\d.]/g, ""));
  const duration = 1800;
  const start = performance.now();

  function step(timestamp) {
    const elapsed = timestamp - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out cubic
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = numeric * eased;
    el.textContent = (Number.isInteger(numeric) ? Math.round(current) : current.toFixed(2)) + suffix;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

const statNumbers = document.querySelectorAll(".stat-number");
if (statNumbers.length) {
  const counterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.dataset.target = entry.target.textContent;
          animateCounter(entry.target);
          counterObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.5 }
  );
  statNumbers.forEach(el => counterObserver.observe(el));
}

/* ─────────────────────────────────────────
   Particle starfield canvas (hero section)
───────────────────────────────────────── */
const canvas = document.getElementById("starfield");
if (canvas) {
  const ctx = canvas.getContext("2d");
  let stars = [];
  let animFrameId;

  function resizeCanvas() {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  }

  function createStars(count = 120) {
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.4 + 0.2,
      alpha: Math.random() * 0.7 + 0.2,
      speed: Math.random() * 0.3 + 0.05,
      drift: (Math.random() - 0.5) * 0.15,
    }));
  }

  function drawStars() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stars.forEach(s => {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(147, 197, 253, ${s.alpha})`;
      ctx.fill();

      // Move
      s.y += s.speed;
      s.x += s.drift;

      // Twinkle
      s.alpha += (Math.random() - 0.5) * 0.02;
      s.alpha = Math.max(0.1, Math.min(0.9, s.alpha));

      // Wrap around
      if (s.y > canvas.height) { s.y = 0; s.x = Math.random() * canvas.width; }
      if (s.x < 0) s.x = canvas.width;
      if (s.x > canvas.width) s.x = 0;
    });
    animFrameId = requestAnimationFrame(drawStars);
  }

  resizeCanvas();
  createStars();
  drawStars();

  window.addEventListener("resize", () => {
    cancelAnimationFrame(animFrameId);
    resizeCanvas();
    createStars();
    drawStars();
  }, { passive: true });
}

/* ─────────────────────────────────────────
   Contact form: client-side validation highlight
───────────────────────────────────────── */
const contactForm = document.getElementById("contact-form");
if (contactForm) {
  contactForm.addEventListener("submit", function (e) {
    let valid = true;
    this.querySelectorAll("[required]").forEach(field => {
      if (!field.value.trim()) {
        field.classList.add("input-error");
        valid = false;
      } else {
        field.classList.remove("input-error");
      }
    });
    if (!valid) {
      e.preventDefault();
    }
  });

  contactForm.querySelectorAll("input, textarea").forEach(el => {
    el.addEventListener("input", () => el.classList.remove("input-error"));
  });
}

/* ─────────────────────────────────────────
   Staggered card reveal delay
───────────────────────────────────────── */
document.querySelectorAll(".stagger-child").forEach((el, i) => {
  el.style.transitionDelay = `${i * 80}ms`;
});
