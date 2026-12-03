(() => {
  'use strict';

  // Update the detailed cursor on movement only, with one coalesced animation frame.
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const sakuraCursor = document.querySelector('.sakura-cursor');
  if (finePointer.matches && sakuraCursor) {
    document.documentElement.classList.add('sakura-pointer');
    let lastPetalAt = 0, activeTrailPetals = 0;
    let lastX = -1, lastY = -1;
    let pointerX = 0, pointerY = 0, pointerTarget = null, cursorFrame = 0, pointerInside = false;
    const reducedCursorMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hoverable = 'a,button,input,textarea,select,[data-copy],[role="button"]';
    const paintCursor = time => {
      cursorFrame = 0;
      if (!pointerInside || document.hidden) return;
      sakuraCursor.style.transform = `translate3d(${pointerX}px, ${pointerY}px, 0) translate(-50%, -50%)`;
      sakuraCursor.classList.add('is-visible');
      sakuraCursor.classList.toggle('is-interactive', Boolean(pointerTarget?.closest?.(hoverable)));
      if (reducedCursorMotion.matches || time - lastPetalAt < 36 || Math.abs(pointerX - lastX) + Math.abs(pointerY - lastY) <= 2) return;
      lastPetalAt = time; lastX = pointerX; lastY = pointerY;
      const count = Math.random() < .32 ? 2 : 1;
      for (let i = 0; i < count && activeTrailPetals < 28; i++) {
        const petal = document.createElement('i');
        petal.className = 'sakura-trail-petal';
        petal.style.setProperty('--start-x', `${pointerX + (Math.random() - .5) * 8}px`);
        petal.style.setProperty('--start-y', `${pointerY + (Math.random() - .5) * 8}px`);
        petal.style.setProperty('--drift', `${(Math.random() - .5) * 65}px`);
        petal.style.setProperty('--drop', `${58 + Math.random() * 65}px`);
        petal.style.setProperty('--spin', `${(Math.random() - .5) * 240}deg`);
        petal.style.setProperty('--fall-time', `${1.2 + Math.random() * .4}s`);
        document.body.append(petal); activeTrailPetals++;
        window.setTimeout(() => { petal.remove(); activeTrailPetals = Math.max(0, activeTrailPetals - 1); }, 1800);
      }
    };
    window.addEventListener('mousemove', event => {
      pointerX = event.clientX; pointerY = event.clientY; pointerTarget = event.target; pointerInside = true;
      if (!cursorFrame) cursorFrame = requestAnimationFrame(paintCursor);
    }, { passive: true });
    window.addEventListener('mouseout', event => {
      if (!event.relatedTarget) { pointerInside = false; sakuraCursor.classList.remove('is-visible'); }
    }, { passive: true });
    window.addEventListener('blur', () => sakuraCursor.classList.remove('is-visible'));
    window.addEventListener('pagehide', () => sakuraCursor.classList.remove('is-visible'));
    window.addEventListener('pageshow', () => sakuraCursor.classList.remove('is-visible'));
    finePointer.addEventListener?.('change', event => {
      if (!event.matches) document.documentElement.classList.remove('sakura-pointer');
      else document.documentElement.classList.add('sakura-pointer');
    });
  }

  // Scroll reveals, skill focus, copy feedback, and contact form transitions.
  const bloomTargets = document.querySelectorAll('.about-journey-card,.skill-cluster,.about-resume-section > .about-section-heading,.about-resume-section > .about-wide-card,.project-charm');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    bloomTargets.forEach((item, index) => { item.dataset.bloom = ''; item.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`; });
    const bloomObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-bloomed'); bloomObserver.unobserve(entry.target); }
    }), { threshold: .12, rootMargin: '0px 0px -35px 0px' });
    bloomTargets.forEach(item => bloomObserver.observe(item));
  }

  document.querySelectorAll('[data-skill-explorer]').forEach(explorer => {
    explorer.addEventListener('click', event => {
      const button = event.target.closest('[data-skill-filter]');
      if (!button) return;
      explorer.dataset.active = button.dataset.skillFilter;
      explorer.querySelectorAll('[data-skill-filter]').forEach(filter => filter.setAttribute('aria-pressed', String(filter === button)));
    });
    explorer.addEventListener('pointerover', event => {
      const button = event.target.closest('[data-skill-filter]');
      if (button) explorer.dataset.active = button.dataset.skillFilter;
    });
    explorer.addEventListener('pointerleave', () => { explorer.dataset.active = 'all'; });
  });

  document.addEventListener('click', async event => {
    const copyButton = event.target.closest('[data-copy]');
    if (copyButton) {
      try {
        await navigator.clipboard.writeText(copyButton.dataset.copy);
        const toast = document.createElement('div'); toast.className = 'contact-toast'; toast.setAttribute('role', 'status'); toast.textContent = 'Copied!';
        document.body.append(toast); window.setTimeout(() => toast.remove(), 3300);
      } catch (_) { copyButton.setAttribute('aria-label', 'Copy unavailable; select the contact text'); }
    }
    if (event.target.closest('.contact-again')) window.location.href = '/contact';
  });

  const contactForm = document.querySelector('.contact-form');
  if (contactForm) contactForm.addEventListener('submit', event => {
    if (!contactForm.reportValidity()) { event.preventDefault(); return; }
    contactForm.classList.add('is-submitting');
  });

  // Sample the complete name in CSS pixels, then render each sample as a sakura petal.
  const canvas = document.getElementById('petal-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d', { alpha: true });
    const sampler = document.createElement('canvas');
    const sampleCtx = sampler.getContext('2d', { willReadFrequently: true });
    const colors = ['#FFB7C5', '#FFC8DD', '#FFAFCC', '#F8EDEB', '#E0B1CB'];
    const particles = [], ambient = [];
    const petalSprites = Object.create(null), ambientSprites = Object.create(null);
    let width = 0, height = 0, dpr = 1, scrollProgress = 0, targetScrollProgress = 0, frame = 0;
    let canvasRunning = false, lastFrameTime = 0, resizeTimer = 0, initialized = false;
    let heroVisible = !('IntersectionObserver' in window);
    const pointer = { x: -1000, y: -1000 };
    const hero = canvas.closest('.hero') || canvas;
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

    function createSprite(color, ambientPetal) {
      const sprite = document.createElement('canvas');
      sprite.width = ambientPetal ? 24 : 40;
      sprite.height = ambientPetal ? 24 : 40;
      const spriteCtx = sprite.getContext('2d');
      const unit = ambientPetal ? 3 : 3.2;
      spriteCtx.translate(sprite.width / 2, sprite.height / 2);
      spriteCtx.scale(unit, unit);
      spriteCtx.fillStyle = color;
      spriteCtx.shadowColor = color;
      spriteCtx.shadowBlur = ambientPetal ? 5 : 7;
      spriteCtx.beginPath();
      if (ambientPetal) {
        spriteCtx.ellipse(0, 0, .72, 1, .35, 0, Math.PI * 2);
      } else {
        spriteCtx.moveTo(0, .95);
        spriteCtx.bezierCurveTo(-.15, .45, -1.1, .25, -.92, -.35);
        spriteCtx.bezierCurveTo(-.78, -.88, -.25, -.96, 0, -.53);
        spriteCtx.bezierCurveTo(.25, -.96, .78, -.88, .92, -.35);
        spriteCtx.bezierCurveTo(1.1, .25, .15, .45, 0, .95);
      }
      spriteCtx.fill();
      const pixels = spriteCtx.getImageData(0, 0, sprite.width, sprite.height).data;
      let left = sprite.width, top = sprite.height, right = 0, bottom = 0;
      for (let y = 0; y < sprite.height; y++) for (let x = 0; x < sprite.width; x++) {
        if (pixels[(y * sprite.width + x) * 4 + 3] < 4) continue;
        if (x < left) left = x; if (x > right) right = x;
        if (y < top) top = y; if (y > bottom) bottom = y;
      }
      const cropped = document.createElement('canvas');
      cropped.width = Math.max(1, right - left + 1); cropped.height = Math.max(1, bottom - top + 1);
      cropped.getContext('2d').drawImage(sprite, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
      cropped.originX = left + cropped.width / 2 - sprite.width / 2;
      cropped.originY = top + cropped.height / 2 - sprite.height / 2;
      return cropped;
    }
    colors.forEach(color => {
      petalSprites[color] = createSprite(color, false);
      ambientSprites[color] = createSprite(color, true);
    });

    function resetAmbient() {
      ambient.length = 0;
      for (let i = 0; i < 90; i++) {
        const color = colors[Math.floor(Math.random() * colors.length)];
        ambient.push({ x: Math.random() * width, y: Math.random() * height,
          size: 1.4 + Math.random() * 2.6, vx: (Math.random() - .5) * 7, vy: 2 + Math.random() * 8,
          angle: Math.random() * Math.PI * 2, spin: (Math.random() - .5) * .75,
          sway: Math.random() * 1.5 + .4, phase: Math.random() * Math.PI * 2,
          color, sprite: ambientSprites[color] });
      }
    }

    function buildParticles() {
      particles.length = 0;
      sampler.width = Math.max(1, Math.ceil(width)); sampler.height = Math.max(1, Math.ceil(height));
      sampleCtx.clearRect(0, 0, sampler.width, sampler.height);
      const fontSize = Math.min(width * .75, 136);
      sampleCtx.font = `700 ${fontSize}px "Playfair Display", Georgia, serif`;
      sampleCtx.textAlign = 'center'; sampleCtx.textBaseline = 'middle'; sampleCtx.fillStyle = '#fff';
      sampleCtx.fillText('LOEWE SING', sampler.width / 2, sampler.height / 2, width * .94);
      const data = sampleCtx.getImageData(0, 0, sampler.width, sampler.height).data;
      const gap = width < 600 ? 3.3 : 3.2;
      const particleLimit = 4200;
      for (let y = 0; y < sampler.height && particles.length < particleLimit; y += gap) {
        for (let x = 0; x < sampler.width && particles.length < particleLimit; x += gap) {
          if (data[(Math.floor(y) * sampler.width + Math.floor(x)) * 4 + 3] < 110) continue;
          const color = colors[Math.floor(Math.random() * colors.length)];
          particles.push({ baseX: x, baseY: y, vx: .95 + Math.random() * .9,
            vy: (Math.random() - .5) * 2, angle: Math.random() * Math.PI * 2,
            size: 2.1 + Math.random() * 1.6, color, sprite: petalSprites[color],
            phase: Math.random() * Math.PI * 2, rotation: Math.random() * Math.PI * 2,
            seed: Math.random() });
        }
      }
    }

    function resize(force = false) {
      const rect = canvas.getBoundingClientRect();
      const nextWidth = rect.width, nextHeight = rect.height;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (!force && initialized && Math.abs(nextWidth - width) < 1 && Math.abs(nextHeight - height) < 1 && nextDpr === dpr) return;
      width = nextWidth; height = nextHeight; dpr = nextDpr;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildParticles(); resetAmbient(); initialized = true;
    }

    function updateScroll() { targetScrollProgress = Math.max(0, Math.min(1, window.scrollY / 650)); }
    function drawSprite(sprite, x, y, rotation, size, baseUnit, alpha) {
      const cosine = Math.cos(rotation), sine = Math.sin(rotation);
      const scale = size / baseUnit;
      const drawWidth = sprite.width * scale, drawHeight = sprite.height * scale;
      ctx.setTransform(dpr * cosine, dpr * sine, -dpr * sine, dpr * cosine, dpr * x, dpr * y);
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, -drawWidth / 2 + sprite.originX * scale, -drawHeight / 2 + sprite.originY * scale, drawWidth, drawHeight);
    }

    function drawStatic() {
      if (!initialized) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      for (const petal of ambient) drawSprite(petal.sprite, petal.x, petal.y, petal.angle, petal.size, 3, .22);
      for (const petal of particles) drawSprite(petal.sprite, petal.baseX, petal.baseY, petal.rotation, petal.size, 3.2, .91);
      ctx.globalAlpha = 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function canAnimate() { return !document.hidden && heroVisible && !motionPreference.matches; }
    function stopCanvas() {
      canvasRunning = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0; lastFrameTime = 0;
    }
    function syncCanvas() {
      if (!initialized) resize();
      if (canAnimate()) {
        if (canvasRunning) return;
        canvasRunning = true; lastFrameTime = 0;
        updateScroll(); frame = requestAnimationFrame(draw);
      } else {
        stopCanvas();
        if (motionPreference.matches && !document.hidden) drawStatic();
      }
    }

    function draw(time) {
      if (!canvasRunning || !canAnimate()) { syncCanvas(); return; }
      frame = requestAnimationFrame(draw);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const elapsed = lastFrameTime ? Math.min((time - lastFrameTime) / 1000, .05) : 0;
      lastFrameTime = time;
      const easingTime = targetScrollProgress < scrollProgress ? .34 : .45;
      scrollProgress += (targetScrollProgress - scrollProgress) * (1 - Math.exp(-elapsed / easingTime));
      if (Math.abs(targetScrollProgress - scrollProgress) < .0005) scrollProgress = targetScrollProgress;
      const dispersal = scrollProgress * Math.max(width * 2.15, 1100);

      for (const petal of ambient) {
        petal.x += (petal.vx + Math.sin(time * .00035 + petal.phase) * petal.sway * 4) * elapsed;
        petal.y += petal.vy * elapsed;
        const dx = petal.x - pointer.x, dy = petal.y - pointer.y, distance2 = dx * dx + dy * dy;
        if (distance2 < 10000 && distance2 > 1) {
          const force = (1 - Math.sqrt(distance2) / 100) * 22 * elapsed;
          petal.x += dx / Math.sqrt(distance2) * force; petal.y += dy / Math.sqrt(distance2) * force;
        }
        petal.angle += petal.spin * elapsed;
        if (petal.y > height + 14) { petal.y = -14; petal.x = Math.random() * width; }
        if (petal.x < -14) petal.x = width + 14;
        if (petal.x > width + 14) petal.x = -14;
        const rotation = petal.angle + Math.sin(time * .0004 + petal.phase) * .18;
        const alpha = .16 + .13 * (.5 + .5 * Math.sin(time * .00035 + petal.phase));
        drawSprite(petal.sprite, petal.x, petal.y, rotation, petal.size, 3, alpha);
      }

      const centerX = width / 2;
      for (const petal of particles) {
        const sway = Math.sin(time * .00055 + petal.phase);
        const distanceFactor = petal.baseX - centerX;
        const side = distanceFactor < 0 ? -1 : 1;
        const normalizedDistance = Math.abs(distanceFactor) / Math.max(1, centerX);
        const verticalFromCenter = (petal.baseY - height / 2) / Math.max(1, height / 2);
        const outward = dispersal * petal.vx;
        const x = petal.baseX + side * (outward * (.72 + normalizedDistance * .42) + sway * scrollProgress * 9);
        const centerFan = 1 - Math.min(1, normalizedDistance);
        const verticalFan = outward * (.16 + centerFan * .62);
        const diagonalSlant = side * (1 - centerFan) * height * .28;
        const y = petal.baseY + scrollProgress * (verticalFromCenter * verticalFan + diagonalSlant + Math.sin(time * .0007 + petal.phase) * 2.2 + petal.vy * verticalFan * .22);
        const alpha = Math.max(0, 1 - Math.pow(scrollProgress, 1.15) * 1.08);
        if (alpha <= 0 || x < -20 || x > width + 20) continue;
        const size = petal.size * (1 + scrollProgress * .3 * Math.sin(time * .0008 + petal.phase));
        const rotation = petal.rotation + scrollProgress * (sway * .2 + side * 2.8 + Math.sin(petal.angle) * 1.5);
        const opacity = alpha * (.91 + scrollProgress * .09 * Math.sin(time * .001 + petal.phase));
        drawSprite(petal.sprite, x, y, rotation, size, 3.2, opacity);
      }
      ctx.globalAlpha = 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function scheduleResize(force = false) {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => { resize(force); syncCanvas(); }, 120);
    }
    window.addEventListener('mousemove', event => { pointer.x = event.clientX; pointer.y = event.clientY; }, { passive: true });
    window.addEventListener('mouseleave', () => { pointer.x = -1000; pointer.y = -1000; }, { passive: true });
    window.addEventListener('resize', scheduleResize, { passive: true });
    window.addEventListener('scroll', updateScroll, { passive: true });
    document.addEventListener('visibilitychange', syncCanvas);
    motionPreference.addEventListener?.('change', syncCanvas);
    if ('IntersectionObserver' in window) {
      const heroObserver = new IntersectionObserver(entries => {
        heroVisible = entries.some(entry => entry.isIntersecting);
        syncCanvas();
      }, { threshold: 0.01 });
      heroObserver.observe(hero);
    }
    document.fonts?.ready.then(() => scheduleResize(true));
    window.addEventListener('pagehide', stopCanvas);
    window.addEventListener('pageshow', syncCanvas);
    resize(); syncCanvas();
  }
  // Static, high-density blossom canopy: draw once and only redraw after resize.
  const canopy = document.getElementById('blossom-canopy');
  if (canopy) {
    const canopyCtx = canopy.getContext('2d', { alpha: true });
    const canopyBase = document.getElementById('canopy-base');
    const canopyBaseCtx = canopyBase?.getContext('2d', { alpha: true });
    const blossomColors = ['#FFB7C5', '#FFC8DD', '#FFAFCC', '#F8EDEB', '#E0B1CB'];
    let canopyFrame = 0, canopyResizeTimer = 0;
    let canopySeed = 0x51A7;
    const random = () => {
      canopySeed = (canopySeed * 1664525 + 1013904223) >>> 0;
      return canopySeed / 4294967296;
    };

    function drawFlower(x, y, radius) {
      const angle = random() * Math.PI * 2;
      canopyCtx.globalAlpha = .72 + random() * .25;
      canopyCtx.fillStyle = blossomColors[Math.floor(random() * blossomColors.length)];
      canopyCtx.beginPath();
      for (let petal = 0; petal < 5; petal++) {
        const petalAngle = angle + petal * Math.PI * 2 / 5;
        const petalX = x + Math.cos(petalAngle) * radius * .42;
        const petalY = y + Math.sin(petalAngle) * radius * .42;
        canopyCtx.ellipse(petalX, petalY, radius * .4, radius * .68, petalAngle + Math.PI / 2, 0, Math.PI * 2);
      }
      canopyCtx.fill();
      canopyCtx.globalAlpha = .95;
      canopyCtx.fillStyle = '#FFF8ED';
      canopyCtx.beginPath();
      canopyCtx.arc(x, y, Math.max(.65, radius * .19), 0, Math.PI * 2);
      canopyCtx.fill();
      canopyCtx.globalAlpha = 1;
    }

    function renderCanopy(bounds, cardBoundsList) {
      if (!bounds.width || !bounds.height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canopy.width = Math.round(bounds.width * ratio);
      canopy.height = Math.round(bounds.height * ratio);
      canopyCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
      canopyCtx.clearRect(0, 0, bounds.width, bounds.height);
      if (canopyBase && canopyBaseCtx) {
        canopyBase.width = Math.round(bounds.width * ratio);
        canopyBase.height = Math.round(bounds.height * ratio);
        canopyBaseCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
        canopyBaseCtx.clearRect(0, 0, bounds.width, bounds.height);
      }
      canopySeed = 0x51A7;

      const clouds = [
        [.015, .66, .09, .42], [.075, .38, .12, .42], [.16, .57, .14, .39],
        [.265, .34, .14, .36], [.35, .56, .11, .4], [.39, .3, .07, .28],
        [.985, .66, .09, .42], [.925, .38, .12, .42], [.84, .57, .14, .39],
        [.735, .34, .14, .36], [.65, .56, .11, .4], [.61, .3, .07, .28],
        // Lower canopy fills the spaces around the trunks and between cards.
        [.065, .78, .07, .2, 20], [.31, .8, .055, .18, 20], [.08, .95, .05, .1, 14], [.3, .95, .04, .09, 12],
        [.935, .78, .07, .2, 20], [.69, .8, .055, .18, 20], [.92, .95, .05, .1, 14], [.7, .95, .04, .09, 12]
      ];
      for (const [cx, cy, rx, ry, bloomCount = 26] of clouds) {
        const centerX = cx * bounds.width;
        const centerY = cy * bounds.height;
        const radiusX = rx * bounds.width;
        const radiusY = ry * bounds.height;
        const glow = (canopyBaseCtx || canopyCtx).createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(radiusX, radiusY));
        glow.addColorStop(0, 'rgba(255, 200, 221, .26)');
        glow.addColorStop(.58, 'rgba(224, 177, 203, .14)');
        glow.addColorStop(1, 'rgba(224, 177, 203, 0)');
        const glowCtx = canopyBaseCtx || canopyCtx;
        glowCtx.fillStyle = glow;
        glowCtx.beginPath();
        glowCtx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
        glowCtx.fill();

        for (let bloom = 0; bloom < bloomCount * 4; bloom++) {
          const theta = random() * Math.PI * 2;
          const spread = Math.sqrt(random());
          const x = centerX + Math.cos(theta) * radiusX * spread;
          const y = centerY + Math.sin(theta) * radiusY * spread;
          drawFlower(x, y, 2.1 + random() * 2.3);
        }
      }

      // Supplemental blooms fill the spaces around the limbs without changing
      // the positions or sizes of the established flower pass above.
      const detailClouds = [
        [.025, .2, .055, .22, 9], [.105, .13, .07, .2, 9], [.19, .21, .075, .2, 10],
        [.285, .13, .07, .18, 9], [.365, .24, .055, .2, 8],
        [.975, .2, .055, .22, 9], [.895, .13, .07, .2, 9], [.81, .21, .075, .2, 10],
        [.715, .13, .07, .18, 9], [.635, .24, .055, .2, 8],
        [.055, .78, .045, .14, 8], [.3, .79, .035, .13, 8], [.09, .93, .035, .08, 7],
        [.32, .92, .03, .08, 7], [.945, .78, .045, .14, 8], [.7, .79, .035, .13, 8],
        [.91, .93, .035, .08, 7], [.68, .92, .03, .08, 7]
      ];
      for (const [cx, cy, rx, ry, count] of detailClouds) {
        const centerX = cx * bounds.width;
        const centerY = cy * bounds.height;
        const radiusX = rx * bounds.width;
        const radiusY = ry * bounds.height;
        for (let bloom = 0; bloom < count * 4; bloom++) {
          const theta = random() * Math.PI * 2;
          const spread = Math.sqrt(random());
          const x = centerX + Math.cos(theta) * radiusX * spread;
          const y = centerY + Math.sin(theta) * radiusY * spread;
          const foreground = random() > .72;
          const size = foreground ? 4.2 + random() * 1.8 : 1.15 + random() * 1.35;
          drawFlower(x, y, size);
        }
      }

      // Fade both foliage layers into a soft central opening between the trees.
      function fadeCenter(ctx) {
        if (!ctx) return;
        const opening = ctx.createLinearGradient(0, 0, bounds.width, 0);
        opening.addColorStop(0, 'rgba(0,0,0,0)');
        opening.addColorStop(.36, 'rgba(0,0,0,0)');
        opening.addColorStop(.42, 'rgba(0,0,0,.5)');
        opening.addColorStop(.46, 'rgba(0,0,0,1)');
        opening.addColorStop(.54, 'rgba(0,0,0,1)');
        opening.addColorStop(.58, 'rgba(0,0,0,.5)');
        opening.addColorStop(.64, 'rgba(0,0,0,0)');
        opening.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = opening;
        ctx.fillRect(0, 0, bounds.width, bounds.height);
        ctx.restore();
      }
      fadeCenter(canopyBaseCtx);
      fadeCenter(canopyCtx);

      // Keep the translucent project cards and their text completely free of foliage.
      for (const cardBounds of cardBoundsList) {
        const padding = 10;
        canopyCtx.clearRect(
          cardBounds.left - bounds.left - padding,
          cardBounds.top - bounds.top - padding,
          cardBounds.width + padding * 2,
          cardBounds.height + padding * 2
        );
        canopyBaseCtx?.clearRect(
          cardBounds.left - bounds.left - padding,
          cardBounds.top - bounds.top - padding,
          cardBounds.width + padding * 2,
          cardBounds.height + padding * 2
        );
      }
    }

    function scheduleCanopyDraw() {
      window.clearTimeout(canopyResizeTimer);
      canopyResizeTimer = window.setTimeout(() => {
        const bounds = canopy.getBoundingClientRect();
        const cardBoundsList = [];
        canopy.closest('.orchard')?.querySelectorAll('.charm-card').forEach(card => {
          const rect = card.getBoundingClientRect();
          cardBoundsList.push({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
        });
        if (canopyFrame) cancelAnimationFrame(canopyFrame);
        canopyFrame = requestAnimationFrame(() => { canopyFrame = 0; renderCanopy(bounds, cardBoundsList); });
      }, 120);
    }

    window.addEventListener('resize', scheduleCanopyDraw, { passive: true });
    window.addEventListener('pagehide', () => {
      window.clearTimeout(canopyResizeTimer);
      if (canopyFrame) cancelAnimationFrame(canopyFrame);
    }, { once: true });
    scheduleCanopyDraw();
  }
  // Project dialog content is rendered from safely parsed JSON embedded by EJS.
  const dataNode = document.getElementById('projects-data');
  const dialog = document.querySelector('.project-dialog');
  if (dataNode && dialog) {
    let projects = [];
    try { projects = JSON.parse(dataNode.textContent); } catch (error) { console.error('Could not read project data.', error); }
    const title = dialog.querySelector('#dialog-title');
    const category = dialog.querySelector('#dialog-category');
    const description = dialog.querySelector('.dialog-description');
    const solution = dialog.querySelector('.dialog-solution');
    const solutionSection = dialog.querySelector('.dialog-solution-section');
    const role = dialog.querySelector('.dialog-role');
    const challenges = dialog.querySelector('.dialog-challenges');
    const screenshots = dialog.querySelector('.dialog-screenshots');
    const gallery = dialog.querySelector('.dialog-gallery');
    const tech = dialog.querySelector('.dialog-tech');
    const links = dialog.querySelector('.dialog-links');
    document.querySelectorAll('.project-charm').forEach(button => {
      button.addEventListener('click', () => {
        const project = projects[Number(button.dataset.project)];
        if (!project) return;
        title.textContent = project.title || 'Project';
        category.textContent = project.category || 'Selected work';
        const renderDetail = (node, content) => {
          node.replaceChildren();
          if (Array.isArray(content)) {
            const list = document.createElement('ul');
            list.append(...content.map(line => { const item = document.createElement('li'); item.textContent = line; return item; }));
            node.append(list);
          } else node.textContent = content || '';
        };
        renderDetail(description, project.overview || project.description);
        renderDetail(solution, project.solution);
        solutionSection.hidden = !Array.isArray(project.solution) || project.solution.length === 0;
        renderDetail(role, project.role || project.details);
        renderDetail(challenges, project.challenges);
        gallery.replaceChildren(...(Array.isArray(project.screenshots) ? project.screenshots : []).map(item => {
          const figure = document.createElement('figure');
          if (item.src) {
            const link = document.createElement('a'); link.href = item.src; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.setAttribute('aria-label', `Open ${item.caption} image`);
            const image = document.createElement('img'); image.src = item.src; image.alt = item.caption; image.loading = 'lazy'; link.append(image); figure.append(link);
          } else {
            const placeholder = document.createElement('div'); placeholder.className = 'dialog-gallery-placeholder'; placeholder.setAttribute('aria-label', `${item.caption} image placeholder`); placeholder.textContent = 'Image to be added'; figure.append(placeholder);
          }
          const caption = document.createElement('figcaption'); caption.textContent = item.caption;
          figure.append(caption); return figure;
        }));
        screenshots.hidden = gallery.children.length === 0;
        tech.replaceChildren(...(Array.isArray(project.tech) ? project.tech : []).map(label => {
          const tag = document.createElement('span'); tag.textContent = label; return tag;
        }));
        links.replaceChildren();
        [['GitHub', project.github], ['Live demo', project.demo]].forEach(([label, href]) => {
          if (!href) return;
          const link = document.createElement('a'); link.href = href; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = `${label} â†—`; links.append(link);
        });
        if (!links.children.length && project.title !== 'CitySprout — SG Green Plan 2030' && !project.title.startsWith('PawCare —')) {
          const note = document.createElement('span'); note.className = 'dialog-link-note'; note.textContent = 'Project links coming soon'; links.append(note);
        }
        if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
        dialog.dispatchEvent(new Event('open'));
      });
    });
    const filterButtons = document.querySelectorAll('.project-filter');
    filterButtons.forEach(filterButton => filterButton.addEventListener('click', () => {
      const selected = filterButton.dataset.filter;
      filterButtons.forEach(button => {
        const active = button === filterButton;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      document.querySelectorAll('.project-charm').forEach(card => {
        card.hidden = selected !== 'All' && card.dataset.category !== selected;
      });
    }));
    const openProjectFromHash = () => {
      const match = window.location.hash.match(/^#project-(0[1-5])$/);
      if (!match) return;
      const target = document.getElementById(`project-${match[1]}`);
      if (!target) return;
      target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      target.click();
    };
    window.addEventListener('hashchange', openProjectFromHash);
    if (window.location.hash) window.setTimeout(openProjectFromHash, 0);
    dialog.addEventListener('open', () => {
      if (finePointer.matches && sakuraCursor) dialog.append(sakuraCursor);
      window.dispatchEvent(new Event('portfolio:modal-open'));
    });
    dialog.addEventListener('close', () => {
      if (sakuraCursor) document.body.append(sakuraCursor);
      window.dispatchEvent(new Event('portfolio:modal-close'));
    });
    dialog.querySelector('.dialog-close')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', event => { if (event.key === 'Escape') dialog.close(); });
  }

  // A bounded canvas pool keeps the Projects page petals light and non-interactive.
  const orchard = document.querySelector('.orchard');
  const ambientCanvas = document.getElementById('ambient-petal-canvas');
  const fallingCanvas = ambientCanvas || document.getElementById('falling-petal-canvas');
  const viewportPetals = Boolean(ambientCanvas);
  if ((orchard || viewportPetals) && fallingCanvas) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      fallingCanvas.hidden = true;
    } else {
      const fallingCtx = fallingCanvas.getContext('2d', { alpha: true });
      const fallingColors = ['#F8EDEB', '#FFC8DD', '#FFB7C5', '#E0B1CB'];
      const fallingSprites = Object.create(null);
      const fallingPool = [];
      const particleCount = viewportPetals ? 48 : 64;
      let width = 0, height = 0, pixelRatio = 1, fallingFrame = 0, lastTime = 0;
      let running = false, modalOpen = false, inView = viewportPetals || !('IntersectionObserver' in window), fallingResizeTimer = 0;

      function makeFallingSprite(color) {
        const sprite = document.createElement('canvas');
        sprite.width = 36; sprite.height = 36;
        const spriteCtx = sprite.getContext('2d');
        spriteCtx.translate(18, 18); spriteCtx.scale(3, 3);
        spriteCtx.fillStyle = color; spriteCtx.shadowColor = color; spriteCtx.shadowBlur = 2.5;
        spriteCtx.beginPath(); spriteCtx.moveTo(0, 4);
        spriteCtx.bezierCurveTo(-.48, 1.8, -4, 1, -3.36, -1.2);
        spriteCtx.bezierCurveTo(-2.6, -3.4, -.8, -3.6, 0, -2);
        spriteCtx.bezierCurveTo(.8, -3.6, 2.6, -3.4, 3.36, -1.2);
        spriteCtx.bezierCurveTo(4, 1, .48, 1.8, 0, 4); spriteCtx.fill();
        const pixels = spriteCtx.getImageData(0, 0, sprite.width, sprite.height).data;
        let left = sprite.width, top = sprite.height, right = 0, bottom = 0;
        for (let y = 0; y < sprite.height; y++) for (let x = 0; x < sprite.width; x++) {
          if (pixels[(y * sprite.width + x) * 4 + 3] < 4) continue;
          if (x < left) left = x; if (x > right) right = x;
          if (y < top) top = y; if (y > bottom) bottom = y;
        }
        const cropped = document.createElement('canvas');
        cropped.width = Math.max(1, right - left + 1); cropped.height = Math.max(1, bottom - top + 1);
        cropped.getContext('2d').drawImage(sprite, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
        cropped.originX = left + cropped.width / 2 - sprite.width / 2;
        cropped.originY = top + cropped.height / 2 - sprite.height / 2;
        return cropped;
      }
      fallingColors.forEach(color => { fallingSprites[color] = makeFallingSprite(color); });

      function spawnPetal(petal, initial = false) {
        const fromLeftTree = Math.random() < .5;
        const canopyBand = viewportPetals ? [0, 1] : (fromLeftTree ? [.01, .4] : [.6, .99]);
        petal.x = width * (canopyBand[0] + Math.random() * (canopyBand[1] - canopyBand[0]));
        petal.y = initial ? Math.random() * height : -12 - Math.random() * Math.min(height * .18, 120);
        petal.size = 2.2 + Math.random() * 4.2;
        petal.vx = (Math.random() - .5) * 13;
        petal.vy = 17 + Math.random() * 31;
        petal.sway = 5 + Math.random() * 13;
        petal.phase = Math.random() * Math.PI * 2;
        petal.spin = (Math.random() - .5) * 1.4;
        petal.angle = Math.random() * Math.PI * 2;
        petal.alpha = .24 + Math.random() * .34;
        petal.color = fallingColors[Math.floor(Math.random() * fallingColors.length)];
        petal.sprite = fallingSprites[petal.color];
      }

      function resizeFallingCanvas() {
        const rect = viewportPetals ? { width: window.innerWidth, height: window.innerHeight } : orchard.getBoundingClientRect();
        width = rect.width;
        height = rect.height;
        pixelRatio = viewportPetals ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
        fallingCanvas.width = Math.max(1, Math.round(width * pixelRatio));
        fallingCanvas.height = Math.max(1, Math.round(height * pixelRatio));
        fallingCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        fallingPool.length = 0;
        for (let i = 0; i < particleCount; i++) {
          const petal = {};
          spawnPetal(petal, true);
          fallingPool.push(petal);
        }
        lastTime = 0;
      }

      function drawFallingPetals(time) {
        if (!running) return;
        fallingFrame = requestAnimationFrame(drawFallingPetals);
        const elapsed = lastTime ? Math.min((time - lastTime) / 1000, .05) : 0;
        lastTime = time;
        fallingCtx.clearRect(0, 0, width, height);
        for (const petal of fallingPool) {
          petal.x += (petal.vx + Math.sin(time * .00055 + petal.phase) * petal.sway) * elapsed;
          petal.y += petal.vy * elapsed;
          petal.angle += petal.spin * elapsed;
          if (petal.y > height + 16) spawnPetal(petal);
          if (petal.x < -16) petal.x = width + 16;
          if (petal.x > width + 16) petal.x = -16;
          const rotation = petal.angle + Math.sin(time * .0004 + petal.phase) * .16;
          const cosine = Math.cos(rotation), sine = Math.sin(rotation);
          const spriteScale = petal.size / 12;
          const spriteWidth = petal.sprite.width * spriteScale, spriteHeight = petal.sprite.height * spriteScale;
          fallingCtx.setTransform(pixelRatio * cosine, pixelRatio * sine, -pixelRatio * sine, pixelRatio * cosine, pixelRatio * petal.x, pixelRatio * petal.y);
          fallingCtx.globalAlpha = petal.alpha;
          fallingCtx.drawImage(petal.sprite, -spriteWidth / 2 + petal.sprite.originX * spriteScale, -spriteHeight / 2 + petal.sprite.originY * spriteScale, spriteWidth, spriteHeight);
        }
        fallingCtx.globalAlpha = 1;
        fallingCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      }

      function startFallingPetals() {
        if (running || modalOpen || !inView || document.hidden || !width || !height) return;
        running = true;
        lastTime = 0;
        fallingFrame = requestAnimationFrame(drawFallingPetals);
      }

      function stopFallingPetals() {
        running = false;
        if (fallingFrame) cancelAnimationFrame(fallingFrame);
        fallingFrame = 0;
      }

      resizeFallingCanvas();
      function scheduleFallingResize() {
        window.clearTimeout(fallingResizeTimer);
        fallingResizeTimer = window.setTimeout(resizeFallingCanvas, 120);
      }
      window.addEventListener('resize', scheduleFallingResize, { passive: true });
      document.addEventListener('visibilitychange', () => document.hidden ? stopFallingPetals() : startFallingPetals());
      window.addEventListener('portfolio:modal-open', () => { modalOpen = true; stopFallingPetals(); });
      window.addEventListener('portfolio:modal-close', () => { modalOpen = false; startFallingPetals(); });
      window.addEventListener('pagehide', () => { window.clearTimeout(fallingResizeTimer); stopFallingPetals(); });
      window.addEventListener('pageshow', startFallingPetals);
      if (orchard && 'ResizeObserver' in window) new ResizeObserver(scheduleFallingResize).observe(orchard);
      if (orchard && 'IntersectionObserver' in window) {
        const visibilityObserver = new IntersectionObserver(entries => {
          inView = entries.some(entry => entry.isIntersecting);
          if (inView) startFallingPetals(); else stopFallingPetals();
        }, { rootMargin: '80px 0px' });
        visibilityObserver.observe(orchard);
      }
      startFallingPetals();
    }
  }
})();
