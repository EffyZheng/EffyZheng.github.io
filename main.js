(() => {
  const root = document.documentElement;
  const languageButton = document.querySelector('#language-toggle');
  const themeButton = document.querySelector('#theme-toggle');
  const motionButton = document.querySelector('#motion-toggle');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let language = 'en';
  let navigating = false;
  let bubbleSourceScrollY = null;
  let projectStages = [];
  let projectObserver = null;
  let projectScrollFallback = null;
  let projectScrollFrame = 0;
  let projectTransitionTimer = 0;

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Keep the selected preference for this visit. */ }
  }
  function translate(next) {
    language = next === 'zh' ? 'zh' : 'en';
    root.lang = language === 'zh' ? 'zh-CN' : 'en';
    document.querySelectorAll('[data-en][data-zh]').forEach(node => {
      node.textContent = language === 'zh' ? node.dataset.zh : node.dataset.en;
    });
    if (languageButton) {
      languageButton.textContent = language === 'zh' ? 'English' : '中文';
      languageButton.setAttribute('aria-label', language === 'zh' ? 'Switch to English' : '切换到中文');
    }
    document.querySelector('.primary-nav')?.setAttribute('aria-label', language === 'zh' ? '主导航' : 'Primary navigation');
    document.querySelector('.bubble-field')?.setAttribute('aria-label', language === 'zh' ? '探索 Effy 的个人网站' : 'Explore Effy’s portfolio');
    const bubbleNames = {
      projects: ['Projects — what I’ve built', '项目 — 我的实践'],
      playground: ['Playground — working experiments', '互动实验室 — 可运行的实验'],
      about: ['About — who I am', '关于 — 关于我'],
      explore: ['Explore — what keeps me curious', '探索 — 好奇心的方向'],
      contact: ['Contact — ways to reach me', '联系 — 联系渠道']
    };
    document.querySelectorAll('[data-bubble]').forEach(link => {
      const labels = bubbleNames[link.dataset.bubble];
      if (labels) link.setAttribute('aria-label', labels[language === 'zh' ? 1 : 0]);
    });
    if (themeButton) {
      const dark = root.dataset.theme !== 'light';
      themeButton.textContent = language === 'zh' ? (dark ? '浅色' : '深色') : (dark ? 'Light' : 'Dark');
      themeButton.setAttribute('aria-label', language === 'zh' ? (dark ? '切换到浅色主题' : '切换到深色主题') : (dark ? 'Switch to light theme' : 'Switch to dark theme'));
    }
    if (motionButton) {
      const paused = root.classList.contains('ambient-paused');
      motionButton.textContent = language === 'zh' ? (paused ? '继续泡泡移动' : '暂停泡泡移动') : (paused ? 'Resume bubble motion' : 'Pause bubble motion');
      motionButton.setAttribute('aria-pressed', String(paused));
    }
    const title = language === 'zh' ? document.body.dataset.titleZh : document.body.dataset.titleEn;
    if (title) document.title = title;
  }

  function setTheme(value, persist = false) {
    const theme = value === 'light' ? 'light' : 'dark';
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#18211d' : '#e9e8dc');
    if (persist) write('theme', theme);
    translate(language);
  }

  languageButton?.addEventListener('click', () => {
    const next = language === 'en' ? 'zh' : 'en';
    translate(next);
    write('site-language', next);
  });
  themeButton?.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true));
  motionButton?.addEventListener('click', () => {
    const paused = root.classList.toggle('ambient-paused');
    translate(language);
    document.dispatchEvent(new CustomEvent('portfolio-motionchange', { detail: { paused } }));
  });

  function setActiveProject(id) {
    const next = projectStages.find(stage => stage.id === id);
    if (!next) return;
    const previous = projectStages.find(stage => stage.classList.contains('is-current'));
    const changed = previous !== next;
    if (changed) {
      clearTimeout(projectTransitionTimer);
      projectStages.forEach(stage => stage.classList.remove('is-exiting', 'is-entering'));
      if (previous) {
        previous.classList.remove('is-current');
        previous.classList.add('is-exiting');
      }
      next.classList.add('is-entering');
    }
    projectStages.forEach(stage => stage.classList.toggle('is-current', stage === next));
    for (const stage of projectStages) {
      const active = stage === next;
      document.querySelectorAll('.timeline-list [data-project-target], .archive-index [data-project-target]').forEach(item => {
        if (item.dataset.projectTarget === stage.id) {
          if (active) item.setAttribute('aria-current', 'location');
          else item.removeAttribute('aria-current');
        }
      });
    }
    if (changed) {
      const rail = document.querySelector('.timeline-rail');
      const activeLink = rail?.querySelector(`[data-project-target="${id}"]`);
      if (rail && activeLink) {
        const railRect = rail.getBoundingClientRect();
        const linkRect = activeLink.getBoundingClientRect();
        const behavior = reducedMotion.matches ? 'auto' : 'smooth';
        if (rail.scrollWidth > rail.clientWidth + 2) {
          if (linkRect.left < railRect.left + 8) rail.scrollTo({ left: rail.scrollLeft + linkRect.left - railRect.left - 8, behavior });
          else if (linkRect.right > railRect.right - 8) rail.scrollTo({ left: rail.scrollLeft + linkRect.right - railRect.right + 8, behavior });
        } else if (rail.scrollHeight > rail.clientHeight + 2) {
          if (linkRect.top < railRect.top + 8) rail.scrollTo({ top: rail.scrollTop + linkRect.top - railRect.top - 8, behavior });
          else if (linkRect.bottom > railRect.bottom - 8) rail.scrollTo({ top: rail.scrollTop + linkRect.bottom - railRect.bottom + 8, behavior });
        }
      }
    }
    const firstStageTop = projectStages[0]?.getBoundingClientRect().top + window.scrollY;
    const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
    if (location.hash || window.scrollY > firstStageTop - headerHeight) {
      const url = new URL(location.href);
      url.hash = id;
      history.replaceState({ ...(history.state ?? {}), prototype: true, scrollY: window.scrollY }, '', url);
    }
    if (changed) {
      projectTransitionTimer = setTimeout(() => {
        if (next.classList.contains('is-current')) next.classList.remove('is-entering');
        previous?.classList.remove('is-exiting');
      }, 760);
    }
  }

  function activateHashTarget() {
    const id = location.hash.slice(1);
    const target = projectStages.find(stage => stage.id === id);
    if (!target) return;
    setActiveProject(id);
    requestAnimationFrame(() => {
      if (location.hash !== `#${id}`) return;
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
      setActiveProject(id);
    });
  }

  function bindProjectTimeline() {
    projectObserver?.disconnect();
    projectObserver = null;
    if (projectScrollFallback) window.removeEventListener('scroll', projectScrollFallback);
    projectStages = [...document.querySelectorAll('.archive-entry')];
    if (!projectStages.length) return;
    activateHashTarget();
    if ('IntersectionObserver' in window) {
      projectObserver = new IntersectionObserver(entries => {
        const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveProject(visible.target.id);
      }, { threshold: [0.45, 0.6, 0.75] });
      projectStages.forEach(stage => projectObserver.observe(stage));
    } else {
      projectScrollFallback = () => {
        if (projectScrollFrame) return;
        projectScrollFrame = requestAnimationFrame(() => {
          projectScrollFrame = 0;
          const center = innerHeight * 0.52;
          const closest = projectStages.reduce((best, stage) => {
            const rect = stage.getBoundingClientRect();
            const distance = Math.abs((rect.top + Math.min(rect.height, innerHeight) / 2) - center);
            return !best || distance < best.distance ? { stage, distance } : best;
          }, null);
          if (closest) setActiveProject(closest.stage.id);
        });
      };
      window.addEventListener('scroll', projectScrollFallback, { passive: true });
    }
  }

  function enableGallerySnapOnIntent(event) {
    if (!document.querySelector('.gallery-page')) return;
    if (event.type === 'keydown' && !['ArrowDown', 'PageDown', ' ', 'ArrowUp', 'PageUp'].includes(event.key)) return;
    root.classList.add('gallery-snap-ready');
  }

  function handleGalleryKeyboard(event) {
    if (!document.querySelector('.gallery-page') || !projectStages.length || event.repeat) return;
    const interactive = event.target.closest?.('a,button,input,select,textarea,[contenteditable="true"]');
    if (interactive) return;
    const direction = ['ArrowDown', 'PageDown', ' '].includes(event.key) ? 1
      : ['ArrowUp', 'PageUp'].includes(event.key) ? -1 : 0;
    if (!direction) return;
    const activeIndex = projectStages.findIndex(stage => stage.classList.contains('is-current'));
    const firstTop = projectStages[0].getBoundingClientRect().top + window.scrollY;
    const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
    const beforeExhibition = window.scrollY < firstTop - headerHeight - 24;
    const targetIndex = direction > 0
      ? beforeExhibition ? 0 : Math.min(projectStages.length - 1, Math.max(0, activeIndex) + 1)
      : beforeExhibition ? -1 : Math.max(0, activeIndex - 1);
    if (targetIndex < 0) return;
    event.preventDefault();
    root.classList.add('gallery-snap-ready');
    const next = projectStages[targetIndex];
    setActiveProject(next.id);
    next.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('[data-project-target]');
    if (!link) return;
    event.preventDefault();
    const stage = document.getElementById(link.dataset.projectTarget);
    if (!stage) return;
    if (location.hash !== link.hash) history.replaceState(history.state, '', link.hash);
    setActiveProject(stage.id);
    const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
    const top = stage.getBoundingClientRect().top + window.scrollY - headerHeight;
    window.scrollTo({ top, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  });

  window.addEventListener('hashchange', activateHashTarget);

  document.addEventListener('pointerdown', event => {
    bubbleSourceScrollY = event.target.closest?.('[data-bubble]') ? window.scrollY : null;
  }, true);
  document.addEventListener('mousedown', event => {
    if (event.target.closest?.('[data-bubble]')) bubbleSourceScrollY = window.scrollY;
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.closest?.('[data-bubble]')) bubbleSourceScrollY = window.scrollY;
  }, true);

  function navigateFromBubble(link, event) {
    if (navigating || reducedMotion.matches) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin) return;
    navigating = true;
    const sourceScrollY = bubbleSourceScrollY ?? window.scrollY;
    bubbleSourceScrollY = null;
    const rect = link.getBoundingClientRect();
    const pointer = event?.detail !== 0 && Number.isFinite(event?.clientX) && Number.isFinite(event?.clientY);
    const x = pointer ? Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100)) : 50;
    const y = pointer ? Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100)) : 46;
    link.style.setProperty('--tear-x', x + '%');
    link.style.setProperty('--tear-y', y + '%');
    link.classList.remove('is-bursting');
    requestAnimationFrame(() => link.classList.add('is-bursting'));
    window.setTimeout(() => loadRoute(url, { push: true, link, sourceScrollY }), 270);
  }

  async function loadRoute(url, { push = false, link = null, scrollY = 0, selectedBubble = null, sourceScrollY = window.scrollY } = {}) {
    try {
      const response = await fetch(url.href, { headers: { 'X-Requested-With': 'Portfolio-Prototype' } });
      if (!response.ok) throw new Error(`Route returned ${response.status}`);
      const parsed = new DOMParser().parseFromString(await response.text(), 'text/html');
      const nextMain = parsed.querySelector('#main');
      if (!nextMain) throw new Error('Route has no main content landmark');
      if (push) history.replaceState({ prototype: true, scrollY: sourceScrollY, selectedBubble: link?.dataset.bubble ?? null }, '', location.href);
      const update = () => {
        link?.classList.remove('is-bursting');
        document.querySelector('#main')?.replaceWith(nextMain);
        bindProjectTimeline();
        document.body.dataset.page = parsed.body.dataset.page;
        root.classList.remove('gallery-snap-ready');
        document.body.dataset.titleEn = parsed.body.dataset.titleEn;
        document.body.dataset.titleZh = parsed.body.dataset.titleZh;
        document.title = parsed.title;
        document.querySelectorAll('.primary-nav a').forEach(anchor => {
          if (anchor.pathname === url.pathname) anchor.setAttribute('aria-current', 'page');
          else anchor.removeAttribute('aria-current');
        });
        if (push) history.pushState({ prototype: true, scrollY: 0 }, '', url.pathname + url.search + url.hash);
        translate(language);
        window.scrollTo({ left: 0, top: scrollY, behavior: 'instant' });
        const routeFocus = !push && selectedBubble
          ? document.querySelector(`[data-bubble="${selectedBubble}"]`)
          : document.querySelector('#main h1');
        if (routeFocus) {
          if (routeFocus.matches('h1')) routeFocus.setAttribute('tabindex', '-1');
          routeFocus.focus({ preventScroll: true });
        }
      };
      const previousSnap = root.style.scrollSnapType;
      root.style.scrollSnapType = 'none';
      try {
        if (document.startViewTransition && !reducedMotion.matches) {
          const transition = document.startViewTransition(update);
          await transition.finished;
        } else update();
      } finally {
        if (previousSnap) root.style.scrollSnapType = previousSnap;
        else root.style.removeProperty('scroll-snap-type');
      }
      {
        const returnTarget = !push && selectedBubble ? document.querySelector(`[data-bubble="${selectedBubble}"]`) : null;
        const focusTarget = returnTarget ?? document.querySelector('#main h1');
        if (focusTarget && !returnTarget) {
          focusTarget.setAttribute('tabindex', '-1');
          focusTarget.addEventListener('blur', () => focusTarget.removeAttribute('tabindex'), { once: true });
        }
        focusTarget?.focus({ preventScroll: true });
      }
      if (!push) {
        requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ left: 0, top: scrollY, behavior: 'instant' })));
      }
      navigating = false;
    } catch {
      location.assign(url.href);
    }
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('[data-bubble]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank' || link.hasAttribute('download')) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || reducedMotion.matches) return;
    event.preventDefault();
    navigateFromBubble(link, event);
  });

  window.addEventListener('popstate', event => {
    const target = new URL(location.href);
    loadRoute(target, { scrollY: event.state?.scrollY ?? 0, selectedBubble: event.state?.selectedBubble ?? null });
  });

  document.addEventListener('wheel', enableGallerySnapOnIntent, { passive: true });
  document.addEventListener('touchstart', enableGallerySnapOnIntent, { passive: true });
  document.addEventListener('keydown', enableGallerySnapOnIntent, true);
  document.addEventListener('keydown', handleGalleryKeyboard);

  window.addEventListener('pageshow', () => {
    navigating = false;
    document.querySelector('.bubble.is-bursting')?.classList.remove('is-bursting');
  });
  window.addEventListener('pagehide', () => { navigating = false; });

  history.replaceState({ ...(history.state ?? {}), prototype: true, scrollY: window.scrollY }, '', location.href);
  bindProjectTimeline();
  setTheme(read('theme') ?? root.dataset.theme ?? 'dark');
  translate(read('site-language') ?? 'en');
  const year = document.querySelector('#footer-year');
  if (year) year.textContent = String(new Date().getFullYear());
  root.classList.add('motion-ready');
})();
