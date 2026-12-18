/**
 * Clean interactive CV behaviors:
 * - Top scroll progress bar & active navigation state
 * - Scroll-triggered editorial reveals
 * - Subtle 3D tilt on the Voslund project showcase
 * - Copy email & Save PDF actions
 */
(function () {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Scroll progress bar & active nav link
  const scrollFill = document.getElementById('scroll-fill');
  const navLinks = Array.from(document.querySelectorAll('.main-nav a'));
  const sections = Array.from(document.querySelectorAll('section[id]'));

  function onScroll() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    if (scrollFill) {
      scrollFill.style.width = pct.toFixed(1) + '%';
    }

    let currentId = sections[0]?.id || 'hero';
    const trigger = window.innerHeight * 0.35;
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= trigger) {
        currentId = sec.id;
      }
    }

    navLinks.forEach((link) => {
      link.classList.toggle('is-active', link.getAttribute('href') === '#' + currentId);
    });
  }

  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // 2. Scroll reveal
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !prefersReducedMotion) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    reveals.forEach((el) => observer.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-visible'));
  }

  // 3. Subtle 3D perspective tilt on Voslund feature card
  if (!prefersReducedMotion) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        card.style.setProperty('--rx', ((0.5 - py) * 4.5).toFixed(2) + 'deg');
        card.style.setProperty('--ry', ((px - 0.5) * 4.5).toFixed(2) + 'deg');
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  // 4. Copy email & Save PDF
  const copyBtn = document.getElementById('copy-email-btn');
  const emailLink = document.getElementById('email-link');
  if (copyBtn && emailLink) {
    copyBtn.addEventListener('click', async () => {
      const email = emailLink.textContent.trim();
      try {
        await navigator.clipboard.writeText(email);
        copyBtn.textContent = 'Copied';
      } catch {
        copyBtn.textContent = email;
      }
      setTimeout(() => {
        copyBtn.textContent = 'Copy email';
      }, 2000);
    });
  }

  ['print-btn', 'print-btn-footer'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', () => window.print());
  });
})();
