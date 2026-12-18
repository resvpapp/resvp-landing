(() => {
  const local = document.querySelector('.local-discovery');
  const localPhone = local.querySelector('[data-local-preview]');
  const journey = document.querySelector('[data-city-journey]');
  const sticky = matchMedia('(min-width: 390px) and (min-height: 810px) and (max-width: 860px) and (prefers-reduced-motion: no-preference), (min-width: 861px) and (min-height: 740px) and (prefers-reduced-motion: no-preference)');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const hero = document.querySelector('.hero');
  const deviceStage = hero.querySelector('.device-stage');
  const sourceSizes = [[852, 1846], [852, 1846], [946, 2048]];

  function loadImage(url, alt, width, height, className) {
    const image = new Image(width, height);
    image.alt = alt;
    image.className = className;
    image.decoding = 'async';
    image.src = url;
    return image.decode().then(() => image);
  }

  let framePromise;
  function frame() {
    framePromise ??= loadImage('assets/iphone-frame.png', '', 962, 1978, 'discovery-frame')
      .catch(error => {
        framePromise = undefined;
        throw error;
      });
    return framePromise.then(image => image.cloneNode());
  }

  function whenNear(element, margin, action) {
    if (!('IntersectionObserver' in window)) {
      action();
      return;
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      action();
    }, { rootMargin: margin });
    observer.observe(element);
  }

  if ('IntersectionObserver' in window) {
    // Listen only while the hero is on screen; update transforms once per frame.
    let tick = 0;
    let visible = false;
    const paint = () => {
      tick = 0;
      const bounds = deviceStage.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.47 - bounds.bottom) / (innerHeight * 0.56)));
      hero.style.setProperty('--hero-exit', p.toFixed(3));
    };
    const queue = () => { if (!tick) tick = requestAnimationFrame(paint); };
    const sync = () => {
      window.removeEventListener('scroll', queue);
      if (visible && motion.matches) {
        window.addEventListener('scroll', queue, { passive: true });
        queue();
      } else {
        cancelAnimationFrame(tick);
        tick = 0;
        hero.style.removeProperty('--hero-exit');
      }
    };
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(deviceStage);
    motion.addEventListener('change', sync);
    window.addEventListener('resize', () => { if (visible && motion.matches) queue(); }, { passive: true });
  }

  function rollHeadline(lines, oldIndex, index, direction, timing) {
    lines.forEach((line, i) => line.classList.toggle('is-active', i === index));
    if (oldIndex == null || !motion.matches || !lines[index].animate) return [];
    // Equal-height panels share one clipped window, so they cannot overlap.
    return [
      lines[index].animate([
        { opacity: 1, transform: `translateY(${100 * direction}%)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], timing),
      lines[oldIndex].animate([
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 1, transform: `translateY(${-100 * direction}%)` },
      ], timing),
    ];
  }

  function revealWhenVisible(element) {
    if (motion.matches && 'IntersectionObserver' in window) {
      whenNear(element, '0px 0px -24px', () => {
        if (motion.matches) element.classList.add('is-revealing');
      });
    }
  }

  revealWhenVisible(local.querySelector('.discovery-copy'));
  whenNear(localPhone, '0px 0px 48px', async () => {
    try {
      const [screen, shell] = await Promise.all([
        loadImage('assets/local-live-feed.webp', 'The RESVP Live Feed showing songs people have shared nearby.', 852, 1846, 'discovery-screen'),
        frame(),
      ]);
      localPhone.querySelector('.discovery-display').append(screen);
      localPhone.append(shell);
      revealWhenVisible(localPhone);
    } catch {
      localPhone.hidden = true;
    }
  });

  const steps = [...journey.querySelectorAll('[data-city-step]')];
  const links = [...journey.querySelectorAll('[data-city-link]')];
  const names = [...journey.querySelectorAll('[data-city-name]')];
  const nav = journey.querySelector('.city-nav');
  const stage = journey.querySelector('.city-stage');
  const progress = journey.querySelector('.city-progress');
  const phone = journey.querySelector('.city-phone');
  const display = phone.querySelector('.discovery-display');
  const images = new Map();
  let active;
  let desired;
  let incoming;
  let motionGroup = [];
  let observer;
  let resizeFrame;

  function positionUnderline(link) {
    nav.style.setProperty('--line-x', link.offsetLeft + 'px');
    nav.style.setProperty('--line-width', link.offsetWidth + 'px');
  }

  function decoded(index) {
    if (!images.has(index)) {
      const [width, height] = sourceSizes[index];
      const alt = links[index].textContent + ' in the RESVP Live Map, with sample pins.';
      images.set(index, loadImage(steps[index].querySelector('a').getAttribute('href'), alt, width, height, 'discovery-screen')
        .catch(error => {
          images.delete(index);
          throw error;
        }));
    }
    return images.get(index);
  }

  function select(index) {
    if (index < 0 || desired?.index === index) return;
    const intent = { index };
    desired = intent;
    Promise.all([decoded(index), frame()]).then(result => {
      if (desired !== intent) return;
      intent.ready = result;
      present();
    }).catch(() => {
      if (desired === intent) desired = undefined;
    });
  }

  function present() {
    if (incoming || !desired?.ready || active?.index === desired.index) return;
    const { index, ready: [screen, shell] } = desired;
    const old = active;
    const direction = old && index < old.index ? -1 : 1;
    const duration = innerWidth <= 860 ? 400 : 450;
    const timing = { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

    screen.dataset.city = steps[index].dataset.cityStep;
    screen.classList.add('is-active');
    if (!phone.querySelector('.discovery-frame')) phone.append(shell);
    display.append(screen);
    if (old) old.screen.setAttribute('aria-hidden', 'true');
    screen.removeAttribute('aria-hidden');
    active = { index, screen };
    const titleMotion = rollHeadline(names, old?.index, index, direction, timing);
    links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    progress.textContent = `0${index + 1} / 0${links.length}`;
    positionUnderline(links[index]);
    if (!old) return;
    if (!motion.matches || !screen.animate) {
      old.screen.remove();
      return;
    }

    // Keep an opaque map under the new frame. Finish the current blend before
    // presenting the latest decoded intent, so rapid input never flashes black.
    incoming = screen;
    const animations = [
      screen.animate([{ opacity: 0 }, { opacity: 1 }], timing),
      ...titleMotion,
    ];
    motionGroup = animations;
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      old.screen.remove();
      incoming = undefined;
      motionGroup = [];
      present();
    });
  }

  const sampleLine = () => Math.round(innerHeight * 0.24);
  function fromScroll() {
    const index = steps.findIndex(step => {
      const { top, bottom } = step.getBoundingClientRect();
      return top <= sampleLine() && bottom > sampleLine();
    });
    if (index >= 0) select(index);
  }

  function observeSteps() {
    observer?.disconnect();
    positionUnderline(links[active?.index ?? 0]);
    if (!sticky.matches || !('IntersectionObserver' in window)) return;
    const top = sampleLine();
    const stageHeight = stage.getBoundingClientRect().height;
    journey.style.setProperty('--stage-height', Math.ceil(stageHeight) + 'px');
    journey.style.setProperty('--city-anchor-offset', Math.max(0, top - 4) + 'px');
    observer = new IntersectionObserver(fromScroll, {
      rootMargin: `-${top - 1}px 0px -${innerHeight - top - 1}px 0px`,
    });
    steps.forEach(step => observer.observe(step));
    fromScroll();
  }

  const hashIndex = () => steps.findIndex(step => '#' + step.id === location.hash);
  whenNear(journey, '260px', () => {
    journey.classList.add('is-enhanced');
    links.forEach((link, index) => link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      select(index);
      if (!sticky.matches || !('IntersectionObserver' in window)) {
        event.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      }
    }));
    window.addEventListener('hashchange', () => select(hashIndex()));
    motion.addEventListener('change', () => {
      if (!motion.matches) motionGroup.forEach(animation => animation.cancel());
    });
    sticky.addEventListener('change', observeSteps);
    const resize = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(observeSteps);
    };
    window.addEventListener('resize', resize, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
    document.fonts?.ready.then(resize);
    select(Math.max(0, hashIndex()));
    observeSteps();
  });
})();
