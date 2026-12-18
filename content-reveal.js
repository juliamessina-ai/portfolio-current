/* Reference: vrybnikov.com case reveal. Spring 80/16; independent opacity/blur.
   Individual translate composes with existing greeting and hover transforms. */
(() => {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !Element.prototype.animate || !window.IntersectionObserver) return;
  root.classList.add('reveal-boot');
  const failOpen = setTimeout(() => {
    root.classList.remove('reveal-boot');
    document.querySelectorAll('.reveal-pending').forEach(el => el.classList.remove('reveal-pending'));
  }, 2500);

  document.addEventListener('DOMContentLoaded', () => {
    const items = new Map();
    const playing = new Map();
    const desktop = matchMedia('(min-width: 1024px)');
    let observer;
    function add(el, y, duration, delay = 0, stiffness = 80, damping = 16) {
      if (!el || el.hidden) return;
      items.set(el, { y, duration, delay, stiffness, damping, shown: false });
      el.classList.add('reveal-pending');
    }
    // Analytic solution of a unit-mass damped spring, sampled for native WAAPI.
    function springFrames(y, stiffness, damping) {
      const a = damping / 2;
      const w = Math.sqrt(stiffness - a * a);
      return Array.from({ length: 91 }, (_, i) => {
        const t = i / 60;
        const displacement = i === 90 ? 0 : y * Math.exp(-a * t) * (Math.cos(w * t) + a / w * Math.sin(w * t));
        return { translate: `0 ${displacement}px`, offset: i / 90 };
      });
    }
    function finish(el) {
      (playing.get(el) || []).forEach(animation => animation.cancel());
      playing.delete(el);
      el.classList.remove('reveal-pending');
    }
    // A short warm ink shift, independent of movement and image colours.
    function warmInk(el, options) {
      const candidates = [el, ...el.querySelectorAll('h1, h2, h3, p, span, a, button')];
      return candidates.filter(node =>
        !node.closest('.photo-tile, svg') &&
        [...node.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim())
      ).map(node => {
        const original = getComputedStyle(node).color;
        return node.animate([
          { color: '#c34f28', offset: 0 },
          { color: '#a3412d', offset: .28 },
          { color: original, offset: 1 },
        ], { ...options, easing: 'ease-out' });
      });
    }
    function reveal(el) {
      const config = items.get(el);
      if (!config || config.shown || !el.getClientRects().length) return;
      config.shown = true;
      observer.unobserve(el);
      if (reduced.matches) { finish(el); return; }
      const options = { delay: Math.round(config.delay * .95), fill: 'both' };
      const revealDuration = Math.round(config.duration * .9);
      const animations = [
        el.animate(springFrames(config.switchEntry && el.getBoundingClientRect().top < innerHeight + 120 ? 0 : config.y, config.stiffness, config.damping), { ...options, duration: 1425, easing: 'linear' }),
        el.animate([{ opacity: 0 }, { opacity: 1 }], { ...options, duration: revealDuration, easing: 'ease-out' }),
      ];
      if (desktop.matches) animations.push(el.animate([{ filter: 'blur(5px)' }, { filter: 'blur(0px)' }], { ...options, duration: revealDuration, easing: 'ease-out' }));
      animations.push(...warmInk(el, { ...options, duration: revealDuration }));
      playing.set(el, animations);
      el.classList.remove('reveal-pending');
      Promise.all(animations.map(a => a.finished)).then(() => {
        if (playing.get(el) === animations) finish(el);
      }).catch(() => {});
    }
    observer = new IntersectionObserver(entries => {
      entries.filter(entry => entry.isIntersecting).forEach(entry => reveal(entry.target));
    }, { rootMargin: '0px 0px 120px 0px', threshold: 0 });

    add(document.querySelector('.site-header'), -10, 800);
    add(document.querySelector('.page-portfolio .hello-title'), 15, 700, 150);
    add(document.querySelector('.page-portfolio .intro-copy > p'), 15, 700, 270);
    add(document.querySelector('.page-photos .hello-title'), 15, 700, 150);
    add(document.querySelector('.page-photos .intro-copy > p'), 15, 700, 270);
    document.querySelectorAll('.page-portfolio .section-heading').forEach(el => add(el, 25, 800));
    document.querySelectorAll('.page-portfolio .challenge-card').forEach((el, i) => add(el, 20, 700, 150 + i * 180));
    document.querySelectorAll('.page-portfolio .case-card:not([hidden])').forEach((el, i) => {
      // Only stagger cards that share a row in the original two-column grid.
      if (el.classList.contains('showcase')) add(el, 12, 900, 0);
      else add(el, 20, 700, 150 + (i % 2) * 180);
    });
    document.querySelectorAll('.page-project').forEach(panel => {
      Array.from(panel.children).forEach((el, i) => {
        if (el.matches('section, .design-system-stages')) add(el, i === 0 ? 15 : 25, i === 0 ? 700 : 800, i < 2 ? (i === 0 ? 150 : 300) : 0);
        if (el.matches('a')) add(el, 12, 700, 300);
      });
    });
    items.forEach((_, el) => observer.observe(el));
    root.classList.remove('reveal-boot');
    clearTimeout(failOpen);
    // Prepare synchronously before the new panel is displayed, preventing a flash.
    document.addEventListener('page-reveal-prepare', event => {
      const { nextPanel } = event.detail;
      if (reduced.matches || !nextPanel?.matches('.page-portfolio, .page-photos')) return;
      event.preventDefault();
      items.forEach((config, el) => {
        if (!nextPanel.contains(el)) return;
        observer.unobserve(el);
        finish(el);
        config.shown = false;
        config.switchEntry = true;
        el.classList.add('reveal-pending');
      });
    });
    // On tab switches the panel itself performs the original horizontal entrance.
    // Suppress child delays in view; keep below-the-fold scroll reveals intact.
    document.addEventListener('page-reveal-collective', event => {
      items.forEach((config, el) => {
        if (!event.detail.nextPanel.contains(el) || !el.getClientRects().length) return;
        if (el.getBoundingClientRect().top >= innerHeight + 120) return;
        config.shown = true;
        observer.unobserve(el);
        finish(el);
        const animations = warmInk(el, { duration: 630, fill: 'both' });
        playing.set(el, animations);
        Promise.all(animations.map(animation => animation.finished)).then(() => {
          if (playing.get(el) === animations) finish(el);
        }).catch(() => {});
      });
    });
    // Hash panels can open later; never consume their reveal while display:none.
    document.addEventListener('page-layout-change', () => requestAnimationFrame(() => {
      items.forEach((config, el) => {
        if (!el.getClientRects().length) { if (config.shown) finish(el); return; }
        if (!config.shown) {
          if (config.switchEntry) config.switchEntry = el.getBoundingClientRect().top < innerHeight + 120;
          observer.unobserve(el); observer.observe(el);
        }
      });
    }));
    document.addEventListener('focusin', event => {
      items.forEach((config, el) => {
        if (el.contains(event.target)) { config.shown = true; observer.unobserve(el); finish(el); }
      });
    });
    reduced.addEventListener('change', () => {
      if (!reduced.matches) return;
      observer.disconnect();
      items.forEach((config, el) => { config.shown = true; finish(el); });
    });
    window.addEventListener('pagehide', () => playing.forEach((_, el) => finish(el)));
  }, { once: true });
})();
