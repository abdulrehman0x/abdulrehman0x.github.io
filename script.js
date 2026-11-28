(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  const motionState = {
    paused: prefersReducedMotion.matches,
    webglReady: false,
    webglPauseFn: null,
    webglResumeFn: null
  };

  /* ========================================================================
     1. Project Architecture Registry
     ======================================================================== */
  const PROJECT_DETAILS = {
    'order-matching': {
      fileLabel: 'FILE: order_matching_engine.cpp',
      kicker: 'Systems & C++ · Real-Time Engine',
      title: 'Real-Time Order Matching Engine & IPC Bridge',
      summary:
        'A low-latency C++20 limit order book and matching engine engineered for deterministic price-time priority execution, paired with a Python market-data IPC bridge for live order stream visualization.',
      notes: [
        'Uses contiguous price-level buckets and FIFO order queues to eliminate heap churn on the matching hot path.',
        'Streams bid/ask execution events over a lightweight IPC bridge to decouple deterministic C++ matching from Python visualization.',
        'Separates incoming order ingestion from telemetry formatting so UI frame rates never stall core matching throughput.'
      ],
      tradeoffs:
        'Prioritized flat, predictable memory layouts and strict single-writer order book ownership over lock-heavy multi-threaded containers, trading multi-producer contention for zero-jitter execution.',
      stack: 'C++20 · Lock-Free IPC Bridge · Python Telemetry · Price-Time Priority',
      url: 'https://github.com/abdulrehman0x/cpp-foundations',
      ctaLabel: 'Open GitHub Repository'
    },
    'cache-locality': {
      fileLabel: 'FILE: cache_locality_bench.cpp',
      kicker: 'Systems & C++ · Hardware & RTL',
      title: 'CPU Cache Locality & Compiler Optimization Suite',
      summary:
        'An empirical systems benchmark suite measuring L1/L2 CPU cache spatial locality by contrasting row-major versus column-major matrix traversal across GCC -O0 and -O3 optimization levels.',
      notes: [
        'Aligns test matrices to 64-byte cache line boundaries to isolate spatial prefetch efficiency from allocator noise.',
        'Quantifies how strided column-major access triggers cascading cache-line evictions compared to sequential row-major loops.',
        'Inspects compiler auto-vectorization and loop unrolling behavior between unoptimized (-O0) and aggressively optimized (-O3) builds.'
      ],
      tradeoffs:
        'Chose raw high-resolution steady_clock timing harnesses with explicit memory barriers over synthetic micro-benchmarks so results reflect real hardware prefetcher and pipeline stalls.',
      stack: 'C++ · x86-64 Memory Hierarchy · GCC -O0 / -O3 · Benchmark Harness',
      url: 'https://github.com/abdulrehman0x/scratchpad',
      ctaLabel: 'Open GitHub Repository'
    },
    'edition-of-one': {
      fileLabel: 'FILE: edition_of_one_api.py',
      kicker: 'Full-Stack & AI · Hackathon Sprint',
      title: 'Edition of One — AI Personalized Briefing App',
      summary:
        'A full-stack hackathon sprint build that ingests RSS technical feeds via FastAPI, synthesizes personalized briefings, and compiles print-ready PDF digests on demand.',
      notes: [
        'FastAPI backend handles asynchronous RSS feed polling, deduplication, and structured content extraction.',
        'Modular summarization pipeline transforms raw feed entries into scannable executive digests.',
        'Automated PDF export pipeline produces a clean, typography-focused single-edition morning briefing.'
      ],
      tradeoffs:
        'Opted for a lean FastAPI service and server-rendered PDF pipeline instead of heavy SPA state orchestration, enabling rapid end-to-end delivery during a tight hackathon sprint.',
      stack: 'Python · FastAPI · RSS Ingestion · AI Summarization · PDF Export',
      url: 'https://github.com/abdulrehman0x',
      ctaLabel: 'Open GitHub Profile'
    },
    'financial-tracker': {
      fileLabel: 'FILE: Financialtracker.cpp',
      kicker: 'Systems & C++ · Deterministic CLI',
      title: 'Warehouse Inventory & Financial Analyzer (Financialtracker.cpp)',
      summary:
        'A standalone C++17 audit and daily financial analytics CLI engineered for deterministic file parsing, inventory reconciliation, and zero-dependency ledger checks.',
      notes: [
        'Implements strict stream-based file parsing with explicit malformed-record handling and bounded state transitions.',
        'Computes daily cashflow rollups, stock deltas, and audit summaries in a single deterministic pass.',
        'Zero third-party dependencies—compiles cleanly to a single portable native binary.'
      ],
      tradeoffs:
        'Avoided external ORM or JSON parsing libraries in favor of direct C++ standard file streams and fixed-schema validation to guarantee reproducible offline execution.',
      stack: 'C++17 · Standard File I/O · Deterministic CLI · Ledger Analytics',
      url: 'https://github.com/abdulrehman0x/learncpp',
      ctaLabel: 'Open GitHub Repository'
    }
  };

  /* ========================================================================
     2. Scroll Progress, Velocity Skew, Scroll-Spy & Kinetic Reveals
     ======================================================================== */
  const siteHeader = document.querySelector('.site-header');
  const primaryNavLinks = document.querySelectorAll('.primary-nav .nav-link');
  const trackedSections = Array.from(document.querySelectorAll('#work, #about, #contact'));
  const heroCopyEl = document.querySelector('.hero-copy');
  const parallaxCols = document.querySelectorAll('[data-parallax-col]');
  const parallaxCards = document.querySelectorAll('.projects-grid .project-card');
  const borderedSections = document.querySelectorAll('.section-bordered');
  const progressBar = document.getElementById('scroll-progress-bar');
  const kineticTargets = document.querySelectorAll('.kinetic-target');

  let scrollProgressTarget = 0;
  let lastScrollY = window.scrollY;
  let smoothedScrollY = window.scrollY;
  let scrollVelocityRaw = 0;
  let scrollVelocitySmoothed = 0;
  let scrollTicking = false;

  function updateActiveNavLink() {
    if (siteHeader) {
      siteHeader.classList.toggle('is-scrolled', window.scrollY > 24);
    }

    const probeY = window.innerHeight * 0.36;
    let activeId = '';
    for (const sec of trackedSections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= probeY && rect.bottom >= probeY * 0.45) {
        activeId = sec.id;
      }
    }

    primaryNavLinks.forEach((link) => {
      const hrefId = (link.getAttribute('href') || '').replace('#', '');
      link.classList.toggle('is-active', Boolean(activeId && hrefId === activeId));
    });
  }

  function updateScrollMetrics() {
    scrollTicking = false;
    const currentY = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    scrollProgressTarget = docHeight > 0 ? Math.min(1, Math.max(0, currentY / docHeight)) : 0;

    const delta = currentY - lastScrollY;
    lastScrollY = currentY;
    scrollVelocityRaw = Math.max(-45, Math.min(45, delta));

    if (progressBar) {
      progressBar.style.transform = `scaleX(${scrollProgressTarget.toFixed(4)})`;
    }

    if (webglFallback && !motionState.paused && !prefersReducedMotion.matches) {
      webglFallback.style.setProperty('--orb-spin', `${(scrollProgressTarget * 360).toFixed(1)}deg`);
    }

    updateActiveNavLink();
  }

  window.addEventListener(
    'scroll',
    () => {
      if (!scrollTicking) {
        scrollTicking = true;
        window.requestAnimationFrame(updateScrollMetrics);
      }
    },
    { passive: true }
  );
  updateScrollMetrics();

  // Staggered IntersectionObserver Reveal
  const revealElements = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !prefersReducedMotion.matches) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -24px 0px' }
    );
    revealElements.forEach((el) => revealObserver.observe(el));
  } else {
    revealElements.forEach((el) => el.classList.add('is-revealed'));
  }

  // Bidirectional Section Divider Laser Scanline Sweep
  if ('IntersectionObserver' in window && !prefersReducedMotion.matches) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('is-in-view', entry.isIntersecting);
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );
    borderedSections.forEach((sec) => sectionObserver.observe(sec));
  } else {
    borderedSections.forEach((sec) => sec.classList.add('is-in-view'));
  }

  // SYSTEM DIAGNOSTICS Progress Meter + Numeric Count-Up Observer
  const diagBars = document.querySelectorAll('.diag-bar-fill[data-progress]');
  diagBars.forEach((bar) => {
    const targetProgress = bar.getAttribute('data-progress') || '0';
    bar.style.setProperty('--progress', targetProgress);
  });

  function animateDiagCounter(row) {
    if (!row) return;
    const valEl = row.querySelector('.diag-value[data-diag-value]');
    if (!valEl) return;
    const target = Number(valEl.getAttribute('data-diag-value') || '0');
    if (!Number.isFinite(target) || target <= 0) return;

    const startTs = performance.now();
    const duration = 760;
    const step = (now) => {
      const progress = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      valEl.textContent = `${Math.round(target * eased)}%`;
      if (progress < 1) {
        window.requestAnimationFrame(step);
      } else {
        valEl.textContent = `${target}%`;
      }
    };
    window.requestAnimationFrame(step);
  }

  if ('IntersectionObserver' in window && !prefersReducedMotion.matches) {
    const diagObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-filled');
            animateDiagCounter(entry.target.closest('.diag-row'));
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.2 }
    );
    diagBars.forEach((bar) => diagObserver.observe(bar));
  } else {
    diagBars.forEach((bar) => bar.classList.add('is-filled'));
  }

  /* ========================================================================
     3. Magnetic Buttons, Tactile 3D Card Tilt & Lag-Damped Cursor Halo
     ======================================================================== */
  const cursorHalo = document.getElementById('cursor-halo');
  const pointerState = {
    x: window.innerWidth * 0.5,
    y: window.innerHeight * 0.35,
    normX: 0,
    normY: 0,
    velX: 0,
    velY: 0,
    haloX: window.innerWidth * 0.5,
    haloY: window.innerHeight * 0.35,
    active: false
  };

  if (hasFinePointer.matches && !prefersReducedMotion.matches) {
    window.addEventListener(
      'pointermove',
      (event) => {
        const dx = event.clientX - pointerState.x;
        const dy = event.clientY - pointerState.y;
        pointerState.x = event.clientX;
        pointerState.y = event.clientY;
        pointerState.normX = (event.clientX / window.innerWidth) * 2 - 1;
        pointerState.normY = -((event.clientY / window.innerHeight) * 2 - 1);
        pointerState.velX = Math.max(-25, Math.min(25, dx));
        pointerState.velY = Math.max(-25, Math.min(25, dy));
        pointerState.active = true;
        if (cursorHalo) cursorHalo.classList.add('is-visible');
      },
      { passive: true }
    );

    window.addEventListener('pointerleave', () => {
      pointerState.active = false;
      if (cursorHalo) cursorHalo.classList.remove('is-visible');
    });

    // Tactile 3D perspective tilt capped at 4deg + per-card spotlight
    document.querySelectorAll('.tilt-card').forEach((card) => {
      card.addEventListener('pointermove', (event) => {
        if (motionState.paused) return;
        const rect = card.getBoundingClientRect();
        const relX = event.clientX - rect.left;
        const relY = event.clientY - rect.top;
        const px = relX / rect.width;
        const py = relY / rect.height;

        card.style.setProperty('--spot-x', `${relX.toFixed(1)}px`);
        card.style.setProperty('--spot-y', `${relY.toFixed(1)}px`);

        const rotateY = (px - 0.5) * 8; // max +/- 4deg
        const rotateX = (0.5 - py) * 8; // max +/- 4deg
        card.style.transform = `perspective(960px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translate3d(0, 0, 0)`;
      });

      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });

    // Magnetic Buttons within 40px radius
    document.querySelectorAll('.magnetic-btn').forEach((btn) => {
      btn.addEventListener('pointermove', (event) => {
        if (motionState.paused) return;
        const rect = btn.getBoundingClientRect();
        const centerX = rect.left + rect.width * 0.5;
        const centerY = rect.top + rect.height * 0.5;
        const offsetX = event.clientX - centerX;
        const offsetY = event.clientY - centerY;
        const dist = Math.hypot(offsetX, offsetY);
        const radius = Math.max(rect.width, rect.height) * 0.5 + 40;

        if (dist <= radius) {
          const pull = 0.24;
          const tx = Math.max(-10, Math.min(10, offsetX * pull));
          const ty = Math.max(-7, Math.min(7, offsetY * pull));
          btn.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
        }
      });

      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  // Lag-damped halo, scroll-scrubbed parallax & velocity skew loop
  let domAnimFrameId = 0;
  function updateDomMotion() {
    if (!motionState.paused && !prefersReducedMotion.matches) {
      // Smooth scroll position & decay velocity
      smoothedScrollY += (window.scrollY - smoothedScrollY) * 0.14;
      scrollVelocityRaw *= 0.86;
      scrollVelocitySmoothed += (scrollVelocityRaw - scrollVelocitySmoothed) * 0.16;
      const skewDeg = Math.max(-1.6, Math.min(1.6, scrollVelocitySmoothed * 0.045));

      if (Math.abs(skewDeg) > 0.02) {
        const skewStr = `skewY(${skewDeg.toFixed(2)}deg)`;
        kineticTargets.forEach((el) => {
          if (el.classList.contains('is-revealed') && !el.matches(':hover')) {
            el.style.transform = skewStr;
          }
        });
      } else {
        kineticTargets.forEach((el) => {
          if (el.style.transform && el.style.transform.startsWith('skewY')) {
            el.style.transform = '';
          }
        });
      }

      // Hero scroll-scrubbed exit choreography
      if (heroCopyEl) {
        const heroSpan = Math.max(window.innerHeight * 0.72, 360);
        const heroT = Math.min(1, Math.max(0, smoothedScrollY / heroSpan));
        heroCopyEl.style.setProperty('--hero-offset', `${(-heroT * 38).toFixed(2)}px`);
        heroCopyEl.style.setProperty('--hero-scale', (1 - heroT * 0.045).toFixed(4));
        heroCopyEl.style.setProperty('--hero-opacity', (1 - heroT * 0.68).toFixed(3));
      }

      // Continuous viewport-centered depth parallax on desktop
      const vh = window.innerHeight || 800;
      const allowParallax = window.innerWidth > 900;

      if (allowParallax) {
        parallaxCards.forEach((card, idx) => {
          if (card.classList.contains('is-hidden')) return;
          const rect = card.getBoundingClientRect();
          if (rect.bottom < -120 || rect.top > vh + 120) return;
          const centerNorm = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
          const dir = idx % 2 === 0 ? -1 : 1;
          const shift = Math.max(-12, Math.min(12, centerNorm * 16 * dir));
          card.style.translate = `0 ${shift.toFixed(2)}px`;
        });

        parallaxCols.forEach((col) => {
          const rect = col.getBoundingClientRect();
          if (rect.bottom < -120 || rect.top > vh + 120) return;
          const centerNorm = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
          const side = col.getAttribute('data-parallax-col') === 'left' ? -1 : 1;
          const shift = Math.max(-14, Math.min(14, centerNorm * 18 * side));
          col.style.translate = `0 ${shift.toFixed(2)}px`;
        });
      } else {
        parallaxCards.forEach((card) => {
          if (card.style.translate) card.style.translate = '';
        });
        parallaxCols.forEach((col) => {
          if (col.style.translate) col.style.translate = '';
        });
      }

      if (cursorHalo && pointerState.active) {
        pointerState.haloX += (pointerState.x - pointerState.haloX) * 0.12;
        pointerState.haloY += (pointerState.y - pointerState.haloY) * 0.12;
        cursorHalo.style.transform = `translate3d(${(pointerState.haloX - 220).toFixed(1)}px, ${(pointerState.haloY - 220).toFixed(1)}px, 0)`;
      }
    }

    pointerState.velX *= 0.9;
    pointerState.velY *= 0.9;
    domAnimFrameId = window.requestAnimationFrame(updateDomMotion);
  }
  domAnimFrameId = window.requestAnimationFrame(updateDomMotion);

  /* ========================================================================
     4. Accessible Mobile Navigation Drawer
     ======================================================================== */
  const mobileToggleBtn = document.getElementById('mobile-menu-toggle');
  const mobileCloseBtn = document.getElementById('mobile-menu-close');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');
  const mobileBackdrop = document.getElementById('mobile-nav-backdrop');
  const mobileNavLinks = document.querySelectorAll('.mobile-nav-link, .mobile-nav-cta');

  function setMobileMenu(open) {
    if (!mobileDrawer || !mobileBackdrop || !mobileToggleBtn) return;
    mobileToggleBtn.setAttribute('aria-expanded', String(open));
    mobileDrawer.setAttribute('aria-hidden', String(!open));

    if (open) {
      mobileBackdrop.hidden = false;
      requestAnimationFrame(() => {
        mobileBackdrop.classList.add('is-open');
        mobileDrawer.classList.add('is-open');
      });
      if (mobileCloseBtn) mobileCloseBtn.focus();
    } else {
      mobileBackdrop.classList.remove('is-open');
      mobileDrawer.classList.remove('is-open');
      setTimeout(() => {
        if (!mobileDrawer.classList.contains('is-open')) {
          mobileBackdrop.hidden = true;
        }
      }, 200);
      mobileToggleBtn.focus();
    }
  }

  if (mobileToggleBtn) {
    mobileToggleBtn.addEventListener('click', () => {
      const isOpen = mobileToggleBtn.getAttribute('aria-expanded') === 'true';
      setMobileMenu(!isOpen);
    });
  }

  if (mobileCloseBtn) {
    mobileCloseBtn.addEventListener('click', () => setMobileMenu(false));
  }

  if (mobileBackdrop) {
    mobileBackdrop.addEventListener('click', () => setMobileMenu(false));
  }

  mobileNavLinks.forEach((link) => {
    link.addEventListener('click', () => setMobileMenu(false));
  });

  /* ========================================================================
     5. Filterable Work Grid
     ======================================================================== */
  const filterBtns = document.querySelectorAll('.filter-btn[data-filter]');
  const projectCards = document.querySelectorAll('.project-card[data-categories]');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const selectedFilter = btn.getAttribute('data-filter') || 'all';

      filterBtns.forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('is-active', isActive);
        b.setAttribute('aria-pressed', String(isActive));
      });

      projectCards.forEach((card) => {
        const categories = (card.getAttribute('data-categories') || '').split(/\s+/);
        const matches = selectedFilter === 'all' || categories.includes(selectedFilter);

        if (matches) {
          card.classList.remove('is-hidden');
          requestAnimationFrame(() => {
            card.classList.remove('is-filtering-out');
          });
        } else {
          card.classList.add('is-filtering-out');
          setTimeout(() => {
            if (card.classList.contains('is-filtering-out')) {
              card.classList.add('is-hidden');
            }
          }, 160);
        }
      });
    });
  });

  /* ========================================================================
     6. Slide-Over Architecture Drawer
     ======================================================================== */
  const drawer = document.getElementById('architecture-drawer');
  const drawerBackdrop = document.getElementById('drawer-backdrop');
  const drawerCloseBtn = document.getElementById('drawer-close-btn');
  const drawerKicker = document.getElementById('drawer-kicker');
  const drawerTitle = document.getElementById('drawer-title');
  const drawerSummary = document.getElementById('drawer-summary');
  const drawerNotes = document.getElementById('drawer-notes');
  const drawerTradeoffs = document.getElementById('drawer-tradeoffs');
  const drawerStack = document.getElementById('drawer-stack');
  const drawerLink = document.getElementById('drawer-external-link');
  const drawerLinkLabel = document.getElementById('drawer-external-label');
  const inspectButtons = document.querySelectorAll('.inspect-btn[data-project-id]');

  let lastTriggerButton = null;

  function openArchitectureDrawer(projectId, triggerEl) {
    const project = PROJECT_DETAILS[projectId];
    if (!project || !drawer || !drawerBackdrop) return;

    lastTriggerButton = triggerEl || null;

    drawerKicker.textContent = `${project.fileLabel} · ${project.kicker}`;
    drawerTitle.textContent = project.title;
    drawerSummary.textContent = project.summary;
    drawerTradeoffs.textContent = project.tradeoffs;
    drawerStack.textContent = project.stack;
    drawerLink.href = project.url;
    drawerLinkLabel.textContent = project.ctaLabel;

    drawerNotes.replaceChildren();
    project.notes.forEach((note) => {
      const li = document.createElement('li');
      li.textContent = note;
      drawerNotes.appendChild(li);
    });

    drawerBackdrop.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      drawerBackdrop.classList.add('is-open');
      drawer.classList.add('is-open');
    });

    if (typeof pushTtyLog === 'function') {
      pushTtyLog(`OPEN_FILE -> ${project.fileLabel.replace('FILE: ', '')}`, 'INSPECT_OK');
    }

    if (drawerCloseBtn) drawerCloseBtn.focus();
  }

  function closeArchitectureDrawer() {
    if (!drawer || !drawerBackdrop) return;
    drawerBackdrop.classList.remove('is-open');
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';

    setTimeout(() => {
      if (!drawer.classList.contains('is-open')) {
        drawerBackdrop.hidden = true;
      }
    }, 200);

    if (lastTriggerButton && typeof lastTriggerButton.focus === 'function') {
      lastTriggerButton.focus();
      lastTriggerButton = null;
    }
  }

  inspectButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-project-id');
      if (id) openArchitectureDrawer(id, btn);
    });
  });

  if (drawerCloseBtn) drawerCloseBtn.addEventListener('click', closeArchitectureDrawer);
  if (drawerBackdrop) drawerBackdrop.addEventListener('click', closeArchitectureDrawer);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (drawer && drawer.classList.contains('is-open')) {
        closeArchitectureDrawer();
      }
      if (mobileDrawer && mobileDrawer.classList.contains('is-open')) {
        setMobileMenu(false);
      }
    }
  });

  /* ========================================================================
     9. Clipboard Utility & Contact Form Validation
     ======================================================================== */
  async function copyTextToClipboard(text, btnElement, originalLabel) {
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch (_err) {
      copied = false;
    }

    if (!copied) {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      try {
        copied = document.execCommand('copy');
      } catch (_err) {
        copied = false;
      }
      document.body.removeChild(helper);
    }

    if (btnElement) {
      btnElement.textContent = copied ? 'Copied' : 'Copy Failed';
      setTimeout(() => {
        btnElement.textContent = originalLabel;
      }, 2000);
    }

    if (copied && typeof pushTtyLog === 'function') {
      pushTtyLog(`CLIPBOARD_WRITE :: ${text.length} BYTES COPIED`, 'SYNC_OK');
    }
  }

  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const value = btn.getAttribute('data-copy-text') || '';
      const originalLabel = btn.getAttribute('data-copy-label') || 'Copy';
      copyTextToClipboard(value, btn, originalLabel);
    });
  });

  const contactForm = document.getElementById('contact-form');
  const nameInput = document.getElementById('contact-name');
  const emailInput = document.getElementById('contact-email');
  const topicInput = document.getElementById('contact-topic');
  const messageInput = document.getElementById('contact-message');

  const errorName = document.getElementById('error-name');
  const errorEmail = document.getElementById('error-email');
  const errorTopic = document.getElementById('error-topic');
  const errorMessage = document.getElementById('error-message');

  const confirmationBox = document.getElementById('form-confirmation');
  const confirmationSummary = document.getElementById('confirmation-summary');
  const copyInquiryBtn = document.getElementById('copy-formatted-inquiry-btn');

  let formattedInquiryPayload = '';

  function setFieldError(inputEl, errorEl, message) {
    if (!inputEl || !errorEl) return;
    errorEl.textContent = message;
    inputEl.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  if (contactForm) {
    [nameInput, emailInput, topicInput, messageInput].forEach((input) => {
      if (!input) return;
      input.addEventListener('input', () => {
        input.setAttribute('aria-invalid', 'false');
        const errId = `error-${input.id.replace('contact-', '')}`;
        const errEl = document.getElementById(errId);
        if (errEl) errEl.textContent = '';
      });
    });

    contactForm.addEventListener('submit', (event) => {
      event.preventDefault();

      const name = nameInput ? nameInput.value.trim() : '';
      const email = emailInput ? emailInput.value.trim() : '';
      const topic = topicInput ? topicInput.value.trim() : '';
      const message = messageInput ? messageInput.value.trim() : '';

      let hasError = false;

      if (name.length < 2) {
        setFieldError(nameInput, errorName, 'Please enter your name (at least 2 characters).');
        hasError = true;
      } else {
        setFieldError(nameInput, errorName, '');
      }

      if (!validateEmail(email)) {
        setFieldError(emailInput, errorEmail, 'Please enter a valid email address.');
        hasError = true;
      } else {
        setFieldError(emailInput, errorEmail, '');
      }

      if (!topic) {
        setFieldError(topicInput, errorTopic, 'Please select a topic for your inquiry.');
        hasError = true;
      } else {
        setFieldError(topicInput, errorTopic, '');
      }

      if (message.length < 10) {
        setFieldError(messageInput, errorMessage, 'Please include at least 10 characters describing your inquiry.');
        hasError = true;
      } else {
        setFieldError(messageInput, errorMessage, '');
      }

      if (hasError) {
        const firstInvalid = contactForm.querySelector('[aria-invalid="true"]');
        if (firstInvalid && typeof firstInvalid.focus === 'function') {
          firstInvalid.focus();
        }
        return;
      }

      formattedInquiryPayload = `Topic: ${topic}\nFrom: ${name} (${email})\n\n${message}`;

      if (confirmationSummary && confirmationBox) {
        confirmationSummary.textContent = `Thanks, ${name}. Your "${topic}" inquiry is ready. Since this portfolio runs as a pure static site with zero backend tracking, copy my email or the formatted message below to send it directly.`;
        confirmationBox.hidden = false;
      }

      if (typeof pushTtyLog === 'function') {
        pushTtyLog(`PAYLOAD_READY :: "${topic.toUpperCase()}" STAGED FOR DISPATCH`, 'EXIT_CODE 0');
      }

      contactForm.reset();
    });
  }

  if (copyInquiryBtn) {
    copyInquiryBtn.addEventListener('click', () => {
      if (!formattedInquiryPayload) return;
      copyTextToClipboard(formattedInquiryPayload, copyInquiryBtn, 'Copy Inquiry Text');
    });
  }

  /* ========================================================================
     9b. Live tty/abdulrehman — shutdown.log Telemetry Strip
     ======================================================================== */
  const ttyTimestampEl = document.getElementById('tty-timestamp');
  const ttyMessageEl = document.getElementById('tty-log-message');
  const ttyStatusCodeEl = document.getElementById('tty-status-code');

  const TTY_IDLE_MESSAGES = [
    'ALL SUBSYSTEMS NOMINAL · AWAITING DIRECT TRANSMISSION',
    'KERNEL_DIAGNOSTICS: L1_PREFETCH_OK · ZERO_ALLOC_MODE',
    'ARCHIVE_INDEX: 4/4 MODULES MOUNTED · STATIC_ZERO_BLOAT',
    'IPC_CHANNEL_READY :: abdulrehmanimran945@gmail.com'
  ];
  let ttyIdleIndex = 0;

  function formatTtyTime(date = new Date()) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');
    return `[${hh}:${mm}:${ss}]`;
  }

  function pushTtyLog(message, statusCode = 'EXIT_CODE 0') {
    if (ttyTimestampEl) ttyTimestampEl.textContent = formatTtyTime();
    if (ttyMessageEl) ttyMessageEl.textContent = message;
    if (ttyStatusCodeEl) ttyStatusCodeEl.textContent = statusCode;
  }

  if (ttyTimestampEl && ttyMessageEl) {
    ttyTimestampEl.textContent = formatTtyTime();
    window.setInterval(() => {
      if (motionState.paused || prefersReducedMotion.matches || document.hidden) return;
      ttyIdleIndex = (ttyIdleIndex + 1) % TTY_IDLE_MESSAGES.length;
      pushTtyLog(TTY_IDLE_MESSAGES[ttyIdleIndex], 'EXIT_CODE 0');
    }, 5200);
  }

  /* ========================================================================
     10. Live Performance HUD & Three.js WebGL Iridescent Eclipse Orb
     ======================================================================== */
  const hudFpsReadout = document.getElementById('hud-fps-readout');
  const hudMotionBtn = document.getElementById('hud-motion-btn');
  const webglCanvas = document.getElementById('webgl-canvas');
  const webglFallback = document.getElementById('webgl-css-fallback');

  function updateHudButtonUI() {
    if (!hudMotionBtn) return;
    hudMotionBtn.textContent = motionState.paused ? 'Resume Motion' : 'Pause Motion';
    hudMotionBtn.setAttribute('aria-pressed', String(motionState.paused));
    if (motionState.paused && hudFpsReadout) {
      hudFpsReadout.textContent = motionState.webglReady ? 'WEBGL // PAUSED' : 'CSS // PAUSED';
    }
  }

  if (hudMotionBtn) {
    updateHudButtonUI();
    hudMotionBtn.addEventListener('click', () => {
      motionState.paused = !motionState.paused;
      updateHudButtonUI();
      if (motionState.paused) {
        if (motionState.webglPauseFn) motionState.webglPauseFn();
      } else {
        if (motionState.webglResumeFn) motionState.webglResumeFn();
      }
    });
  }

  function loadThreeFromUrl(url) {
    return new Promise((resolve) => {
      const cbName = `__threeModCb_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const modScript = document.createElement('script');
      modScript.type = 'module';

      const cleanup = () => {
        delete window[cbName];
        if (modScript.parentNode) modScript.parentNode.removeChild(modScript);
      };

      const timeoutId = window.setTimeout(() => {
        cleanup();
        resolve(null);
      }, 8000);

      window[cbName] = (mod) => {
        window.clearTimeout(timeoutId);
        cleanup();
        resolve(mod || null);
      };

      const imp = 'imp' + 'ort';
      modScript.textContent = `
        (async () => {
          try {
            const mod = await ${imp}(${JSON.stringify(url)});
            if (typeof window[${JSON.stringify(cbName)}] === 'function') {
              window[${JSON.stringify(cbName)}](mod);
            }
          } catch (_err) {
            if (typeof window[${JSON.stringify(cbName)}] === 'function') {
              window[${JSON.stringify(cbName)}](null);
            }
          }
        })();
      `;
      document.head.appendChild(modScript);
    });
  }

  async function loadThreeModule() {
    const cdnCandidates = [
      'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
      'https://unpkg.com/three@0.170.0/build/three.module.js'
    ];
    for (const url of cdnCandidates) {
      const mod = await loadThreeFromUrl(url);
      if (mod && mod.WebGLRenderer) return mod;
    }
    return null;
  }

  function detectSoftwareGl() {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return { supported: false, isSoftware: true };
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const rendererStr = String(gl.getParameter(param) || '');
      const loseExt = gl.getExtension('WEBGL_lose_context');
      if (loseExt) loseExt.loseContext();
      return {
        supported: true,
        isSoftware: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr)
      };
    } catch (_err) {
      return { supported: false, isSoftware: true };
    }
  }

  async function initThreeBackground() {
    if (!webglCanvas) return;
    const probe = detectSoftwareGl();
    if (!probe.supported) {
      if (hudFpsReadout) hudFpsReadout.textContent = 'CSS // FALLBACK';
      return;
    }

    const THREE = await loadThreeModule();
    if (!THREE) {
      if (hudFpsReadout) hudFpsReadout.textContent = 'CSS // FALLBACK';
      return;
    }

    const isSoftwareGl = probe.isSoftware;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: webglCanvas,
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch (_err) {
      if (hudFpsReadout) hudFpsReadout.textContent = 'CSS // FALLBACK';
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0c0c0c, 0.045);

    const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(0, 0.15, 5.8);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Reusable Simplex / FBM GLSL Noise Chunk
    const GLSL_NOISE = `
      vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
      vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

      float snoise(vec3 v) {
        const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
        vec3 i  = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);
        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;
        i = mod289(i);
        vec4 p = permute(permute(permute(
                  i.z + vec4(0.0, i1.z, i2.z, 1.0))
                + i.y + vec4(0.0, i1.y, i2.y, 1.0))
                + i.x + vec4(0.0, i1.x, i2.x, 1.0));
        float n_ = 0.142857142857;
        vec3 ns = n_ * D.wyz - D.xzx;
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);
        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        vec4 b0 = vec4(x.xy, y.xy);
        vec4 b1 = vec4(x.zw, y.zw);
        vec4 s0 = floor(b0) * 2.0 + 1.0;
        vec4 s1 = floor(b1) * 2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
        vec3 p0 = vec3(a0.xy, h.x);
        vec3 p1 = vec3(a0.zw, h.y);
        vec3 p2 = vec3(a1.xy, h.z);
        vec3 p3 = vec3(a1.zw, h.w);
        vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
        p0 *= norm.x;
        p1 *= norm.y;
        p2 *= norm.z;
        p3 *= norm.w;
        vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
        m = m * m;
        return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
      }

      float fbm(vec3 p) {
        float val = 0.0;
        float amp = 0.52;
        float freq = 1.0;
        for (int i = 0; i < 3; i++) {
          val += amp * snoise(p * freq);
          freq *= 2.05;
          amp *= 0.5;
        }
        return val;
      }

      vec3 displaceOrb(vec3 pos, float t, float freq, float amp, vec2 pointerVel, float scrollImpulse) {
        vec3 nPos = normalize(pos);
        float ripple = fbm(nPos * freq + vec3(t * 0.24, -t * 0.18, t * 0.15));
        float secondary = snoise(nPos * (freq * 1.85) - vec3(t * 0.35, t * 0.22, 0.0));
        float pointerWave = sin(dot(nPos.xy, pointerVel) * 4.5 + t * 2.5) * 0.035 * clamp(length(pointerVel), 0.0, 1.0);
        float scrollWave = sin(nPos.y * 6.0 - t * 3.0) * scrollImpulse * 0.045;
        float disp = (ripple * 0.7 + secondary * 0.3) * amp + pointerWave + scrollWave;
        return pos + nPos * disp;
      }
    `;

    // 1) Central High-Subdivision Iridescent Chromatic Eclipse Orb
    const orbGeometry = new THREE.SphereGeometry(2.2, 128, 128);
    const orbUniforms = {
      uTime: { value: 0 },
      uNoiseFreq: { value: 1.35 },
      uNoiseAmp: { value: 0.16 },
      uPointerVel: { value: new THREE.Vector2(0, 0) },
      uScrollImpulse: { value: 0 },
      uOpacity: { value: 1.0 },
      uEclipseStrength: { value: 1.0 },
      uCorePulse: { value: 0.0 }
    };

    const orbMaterial = new THREE.ShaderMaterial({
      uniforms: orbUniforms,
      transparent: true,
      depthWrite: true,
      vertexShader: `
        uniform float uTime;
        uniform float uNoiseFreq;
        uniform float uNoiseAmp;
        uniform vec2 uPointerVel;
        uniform float uScrollImpulse;

        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vLocalPos;
        varying float vNoiseVal;

        ${GLSL_NOISE}

        void main() {
          vec3 displaced = displaceOrb(position, uTime, uNoiseFreq, uNoiseAmp, uPointerVel, uScrollImpulse);

          // Approximate perturbed normal using orthogonal tangent basis
          vec3 upVec = abs(normal.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 tangent = normalize(cross(upVec, normal));
          vec3 bitangent = cross(normal, tangent);
          float eps = 0.04;
          vec3 pT = displaceOrb(position + tangent * eps, uTime, uNoiseFreq, uNoiseAmp, uPointerVel, uScrollImpulse);
          vec3 pB = displaceOrb(position + bitangent * eps, uTime, uNoiseFreq, uNoiseAmp, uPointerVel, uScrollImpulse);
          vec3 perturbedNormal = normalize(cross(pT - displaced, pB - displaced));
          if (dot(perturbedNormal, normal) < 0.0) perturbedNormal = -perturbedNormal;

          vLocalPos = displaced;
          vNoiseVal = fbm(normalize(position) * uNoiseFreq + vec3(uTime * 0.24));
          vec4 worldPosition = modelMatrix * vec4(displaced, 1.0);
          vWorldPos = worldPosition.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * perturbedNormal);

          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uEclipseStrength;
        uniform float uCorePulse;

        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        varying vec3 vLocalPos;
        varying float vNoiseVal;

        // Thin-film spectral dispersion curve
        vec3 thinFilmSpectrum(float cosTheta, float phase) {
          float opticalPath = 2.6 * cosTheta + phase;
          vec3 cBlue   = vec3(0.145, 0.388, 0.922); // #2563EB
          vec3 cCyan   = vec3(0.220, 0.741, 0.973); // #38BDF8
          vec3 cViolet = vec3(0.506, 0.549, 0.973); // #818CF8
          vec3 cGold   = vec3(0.980, 0.880, 0.620); // subtle pearlescent gold
          vec3 cMag    = vec3(0.880, 0.480, 0.950); // subtle pearlescent magenta

          float wave = fract(opticalPath * 0.55 + vNoiseVal * 0.45);
          vec3 spectral = mix(cBlue, cCyan, smoothstep(0.0, 0.32, wave));
          spectral = mix(spectral, cViolet, smoothstep(0.28, 0.62, wave));
          spectral = mix(spectral, cMag, smoothstep(0.58, 0.82, wave) * 0.65);
          spectral = mix(spectral, cGold, smoothstep(0.78, 1.0, wave) * 0.45);
          return spectral;
        }

        void main() {
          vec3 N = normalize(vWorldNormal);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndotv = max(dot(N, V), 0.0);
          float fresnel = pow(1.0 - ndotv, 2.8);

          // Eclipse bottom shadow falloff into #0C0C0C darkness while upper crown illuminates
          float crownMask = smoothstep(-0.42, 0.78, N.y + vNoiseVal * 0.14);
          float eclipseFactor = mix(1.0, crownMask, uEclipseStrength);

          // Specular crown highlight
          vec3 L = normalize(vec3(0.35, 0.92, 0.55));
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0);
          float broadSpec = pow(max(dot(N, H), 0.0), 10.0);

          vec3 obsidianCore = vec3(0.0196, 0.0196, 0.0314); // #050508
          vec3 darkBg       = vec3(0.047, 0.047, 0.047);    // #0C0C0C

          vec3 iridescence = thinFilmSpectrum(ndotv, uTime * 0.12 + vLocalPos.y * 0.35);

          // Flowing plasma ribbons across upper hemisphere & rim
          float ribbon = smoothstep(0.05, 0.65, sin(vLocalPos.x * 2.1 + vLocalPos.y * 1.7 + vNoiseVal * 4.2 + uTime * 0.35) * 0.5 + 0.5);
          vec3 rimGlow = iridescence * (fresnel * 1.35 + broadSpec * 0.35);
          vec3 ribbonColor = iridescence * ribbon * 0.42;

          vec3 litSurface = obsidianCore + (rimGlow + ribbonColor) * (0.25 + 0.95 * eclipseFactor);
          litSurface += vec3(0.86, 0.93, 1.0) * spec * (0.45 * eclipseFactor);

          // Pulsing Electric Blue core state during About section
          vec3 coreElectric = vec3(0.145, 0.388, 0.922) * (0.55 + 0.45 * sin(uTime * 2.2)) * fresnel * 1.8;
          litSurface = mix(litSurface, obsidianCore + coreElectric + vec3(0.22, 0.74, 0.97) * spec * 0.8, uCorePulse);

          // Eclipse horizon fade on lower hemisphere
          vec3 finalColor = mix(darkBg, litSurface, clamp(eclipseFactor + fresnel * 0.45 + uCorePulse * 0.6, 0.0, 1.0));

          // Ultra-fine film grain for liquid anodized chrome feel
          float grain = (fract(sin(dot(gl_FragCoord.xy + vec2(uTime * 11.3, uTime * 7.7), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.022;
          finalColor += grain;

          gl_FragColor = vec4(finalColor, uOpacity);
        }
      `
    });

    const eclipseOrb = new THREE.Mesh(orbGeometry, orbMaterial);
    rootGroup.add(eclipseOrb);

    // 2) Work Section Wireframe + Iridescent Point-Cloud Hybrid Shell
    const pointGeo = new THREE.SphereGeometry(2.26, 64, 64);
    const pointUniforms = {
      uTime: orbUniforms.uTime,
      uNoiseFreq: orbUniforms.uNoiseFreq,
      uNoiseAmp: orbUniforms.uNoiseAmp,
      uPointerVel: orbUniforms.uPointerVel,
      uScrollImpulse: orbUniforms.uScrollImpulse,
      uHybridWeight: { value: 0.0 }
    };

    const pointMaterial = new THREE.ShaderMaterial({
      uniforms: pointUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime;
        uniform float uNoiseFreq;
        uniform float uNoiseAmp;
        uniform vec2 uPointerVel;
        uniform float uScrollImpulse;
        uniform float uHybridWeight;

        varying float vHueMix;
        varying float vHeight;

        ${GLSL_NOISE}

        void main() {
          vec3 displaced = displaceOrb(position, uTime, uNoiseFreq, uNoiseAmp * 1.15, uPointerVel, uScrollImpulse);
          vHueMix = snoise(normalize(position) * 2.0 + vec3(uTime * 0.25)) * 0.5 + 0.5;
          vHeight = normalize(position).y;

          vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
          gl_PointSize = clamp((16.0 / max(-mvPosition.z, 1.0)) * (0.5 + uHybridWeight * 0.85), 1.5, 5.5);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uHybridWeight;
        varying float vHueMix;
        varying float vHeight;

        void main() {
          vec2 cxy = 2.0 * gl_PointCoord - 1.0;
          float r = dot(cxy, cxy);
          if (r > 1.0) discard;

          float alpha = (1.0 - r) * uHybridWeight * smoothstep(-0.75, 0.75, vHeight + 0.35);
          vec3 cBlue = vec3(0.145, 0.388, 0.922);
          vec3 cCyan = vec3(0.220, 0.741, 0.973);
          vec3 cViolet = vec3(0.506, 0.549, 0.973);
          vec3 col = mix(cBlue, cCyan, smoothstep(0.0, 0.55, vHueMix));
          col = mix(col, cViolet, smoothstep(0.55, 1.0, vHueMix));

          gl_FragColor = vec4(col, alpha * 0.72);
        }
      `
    });

    const pointCloudShell = new THREE.Points(pointGeo, pointMaterial);
    rootGroup.add(pointCloudShell);

    const wireBaseGeo = new THREE.IcosahedronGeometry(2.28, 3);
    const wireGeo = new THREE.WireframeGeometry(wireBaseGeo);
    wireBaseGeo.dispose();
    const wireMaterial = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const wireShell = new THREE.LineSegments(wireGeo, wireMaterial);
    rootGroup.add(wireShell);

    // 3) About Section Orbiting Constellation of Instanced Micro-Nodes
    const NODE_COUNT = 132;
    const nodeGeo = new THREE.IcosahedronGeometry(0.042, 1);
    const nodeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const instancedNodes = new THREE.InstancedMesh(nodeGeo, nodeMat, NODE_COUNT);
    instancedNodes.frustumCulled = false;

    const nodeMeta = [];
    const paletteHex = [0x2563eb, 0x38bdf8, 0x818cf8, 0xf4f4f5];
    const _color = new THREE.Color();

    for (let i = 0; i < NODE_COUNT; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / NODE_COUNT);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      nodeMeta.push({
        phi,
        theta,
        baseRadius: 2.35 + (i % 7) * 0.22,
        speed: (0.18 + (i % 5) * 0.045) * (i % 2 === 0 ? 1 : -1),
        inclination: ((i % 9) - 4) * 0.14,
        scale: 0.7 + (i % 4) * 0.25
      });
      _color.setHex(paletteHex[i % paletteHex.length]);
      instancedNodes.setColorAt(i, _color);
    }
    if (instancedNodes.instanceColor) instancedNodes.instanceColor.needsUpdate = true;
    rootGroup.add(instancedNodes);

    // Pre-allocated math objects (Zero GC inside render loop)
    const _dummy = new THREE.Object3D();

    let smoothedProgress = scrollProgressTarget;
    let smoothedPointerX = 0;
    let smoothedPointerY = 0;
    let smoothedPointerVelX = 0;
    let smoothedPointerVelY = 0;
    let smoothedScrollImp = 0;

    let elapsedSimTime = 0;
    let lastFrameTs = performance.now();
    let fpsFrames = 0;
    let fpsAccum = 0;
    let rafId = 0;
    let swTimerId = 0;
    let contextLost = false;

    function updateSceneForFrame(dt) {
      if (!motionState.paused) {
        elapsedSimTime += dt;
      }

      const dampAlpha = 1 - Math.exp(-5.2 * dt);
      smoothedProgress += (scrollProgressTarget - smoothedProgress) * dampAlpha;
      smoothedPointerX += (pointerState.normX - smoothedPointerX) * dampAlpha;
      smoothedPointerY += (pointerState.normY - smoothedPointerY) * dampAlpha;
      smoothedPointerVelX += (pointerState.velX * 0.06 - smoothedPointerVelX) * dampAlpha;
      smoothedPointerVelY += (-pointerState.velY * 0.06 - smoothedPointerVelY) * dampAlpha;
      smoothedScrollImp += (Math.min(1.0, Math.abs(scrollVelocitySmoothed) / 28) - smoothedScrollImp) * dampAlpha;

      const p = smoothedProgress;

      // Scroll-Driven Choreography Interpolation across 4 Sections
      // 0.00 - 0.22 Hero | 0.22 - 0.62 Work | 0.62 - 0.85 About | 0.85 - 1.00 Contact
      const wWork = THREE.MathUtils.smoothstep(p, 0.14, 0.34) * (1 - THREE.MathUtils.smoothstep(p, 0.56, 0.72));
      const wAbout = THREE.MathUtils.smoothstep(p, 0.56, 0.72) * (1 - THREE.MathUtils.smoothstep(p, 0.80, 0.92));
      const wContact = THREE.MathUtils.smoothstep(p, 0.80, 0.94);
      const wHero = Math.max(0, 1 - wWork - wAbout - wContact);

      // Target camera & root transforms
      const targetCamZ = 5.8 - wWork * 1.15 - wAbout * 0.35 + wContact * 0.25;
      const targetCamY = 0.15 + wWork * 0.1 - wContact * 0.25;

      const targetRootX = 0.0 * wHero + wWork * -1.45 + wAbout * 1.15 + wContact * 0.0;
      const targetRootY = -0.92 * wHero + wWork * 0.12 + wAbout * 0.05 + wContact * -1.35;

      camera.position.z += (targetCamZ - camera.position.z) * dampAlpha;
      camera.position.y += (targetCamY - camera.position.y) * dampAlpha;
      camera.lookAt(0, 0, 0);

      rootGroup.position.x += (targetRootX - rootGroup.position.x) * dampAlpha;
      rootGroup.position.y += (targetRootY - rootGroup.position.y) * dampAlpha;

      // Scroll-driven globe spin + subtle mouse-tilt parallax
      const scrollSpinY = p * Math.PI * 4.0;
      const scrollTiltX = Math.sin(p * Math.PI * 2.0) * 0.34 + p * 0.28;
      const scrollRollZ = Math.sin(p * Math.PI) * 0.22;

      rootGroup.rotation.y = elapsedSimTime * 0.08 + scrollSpinY + smoothedPointerX * 0.18;
      rootGroup.rotation.x = scrollTiltX + smoothedPointerY * 0.12;
      rootGroup.rotation.z = scrollRollZ;

      // Orb scale, axial spin & shader morphing
      const targetOrbScale = 1.0 - wAbout * 0.56;
      eclipseOrb.scale.setScalar(eclipseOrb.scale.x + (targetOrbScale - eclipseOrb.scale.x) * dampAlpha);
      eclipseOrb.rotation.y = scrollSpinY * 0.55;
      eclipseOrb.rotation.z = -p * 0.35;

      orbUniforms.uTime.value = elapsedSimTime;
      orbUniforms.uNoiseFreq.value = 1.35 + wWork * 1.25 + wAbout * 0.35;
      orbUniforms.uNoiseAmp.value = 0.15 + wWork * 0.11 - wAbout * 0.06 - wContact * 0.04;
      orbUniforms.uPointerVel.value.set(smoothedPointerVelX, smoothedPointerVelY);
      orbUniforms.uScrollImpulse.value = smoothedScrollImp;
      orbUniforms.uEclipseStrength.value = Math.max(0.15, 1.0 - wWork * 0.45 - wAbout * 0.85);
      orbUniforms.uCorePulse.value = wAbout;

      // Work Section: Hybrid Wireframe + Iridescent Point Cloud counter-spin on scroll
      pointUniforms.uHybridWeight.value = wWork;
      pointCloudShell.visible = wWork > 0.01;
      pointCloudShell.rotation.y = elapsedSimTime * 0.06 + scrollSpinY * 0.45;
      pointCloudShell.rotation.x = -p * 0.4;

      wireShell.visible = wWork > 0.01;
      wireMaterial.opacity = wWork * 0.16;
      wireShell.rotation.y = -elapsedSimTime * 0.09 - scrollSpinY * 0.65;
      wireShell.rotation.z = elapsedSimTime * 0.04 + p * 0.5;

      // About Section: Instanced Micro-Node Constellation
      const constellationWeight = Math.max(0, wAbout + wWork * 0.12);
      instancedNodes.visible = constellationWeight > 0.01;
      nodeMat.opacity = Math.min(0.88, constellationWeight * 0.9);

      if (instancedNodes.visible) {
        const convergePull = 1.0 - wContact * 0.65;
        for (let i = 0; i < NODE_COUNT; i++) {
          const m = nodeMeta[i];
          const angle = m.theta + elapsedSimTime * m.speed;
          const r = (1.6 + (m.baseRadius - 1.6) * (0.35 + constellationWeight * 0.85)) * convergePull;

          const x = r * Math.sin(m.phi) * Math.cos(angle);
          const y = r * Math.cos(m.phi) * 0.72 + Math.sin(angle * 1.5 + m.inclination) * 0.28;
          const z = r * Math.sin(m.phi) * Math.sin(angle);

          _dummy.position.set(x, y, z);
          _dummy.rotation.set(elapsedSimTime * 0.4 + i, angle, 0);
          _dummy.scale.setScalar(m.scale * (0.4 + constellationWeight * 0.85));
          _dummy.updateMatrix();
          instancedNodes.setMatrixAt(i, _dummy.matrix);
        }
        instancedNodes.instanceMatrix.needsUpdate = true;
      }
    }

    function afterDraw(cb) {
      const gl = renderer.getContext();
      if (!gl || typeof gl.fenceSync !== 'function') {
        swTimerId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!sync) {
          swTimerId = window.setTimeout(cb, 80);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          swTimerId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          swTimerId = window.setTimeout(cb, 80);
        }
      };
      swTimerId = window.setTimeout(poll, 5);
    }

    function renderLoop(now) {
      if (contextLost || document.hidden || motionState.paused) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTs) / 1000));
      lastFrameTs = now;

      updateSceneForFrame(dt);
      renderer.render(scene, camera);

      fpsFrames += 1;
      fpsAccum += dt;
      if (fpsAccum >= 0.6 && hudFpsReadout) {
        const fps = Math.round(fpsFrames / fpsAccum);
        hudFpsReadout.textContent = `WEBGL // ${fps}FPS`;
        fpsFrames = 0;
        fpsAccum = 0;
      }

      if (isSoftwareGl) {
        afterDraw(() => {
          if (!motionState.paused && !document.hidden && !contextLost) {
            renderLoop(performance.now());
          }
        });
      } else {
        rafId = window.requestAnimationFrame(renderLoop);
      }
    }

    function startWebGL() {
      if (rafId || contextLost || document.hidden || motionState.paused) return;
      lastFrameTs = performance.now();
      rafId = window.requestAnimationFrame(renderLoop);
    }

    function stopWebGL() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (swTimerId) {
        window.clearTimeout(swTimerId);
        swTimerId = 0;
      }
    }

    motionState.webglReady = true;
    motionState.webglPauseFn = () => {
      stopWebGL();
      // Keep current frame rendered statically on canvas
      renderer.render(scene, camera);
    };
    motionState.webglResumeFn = () => {
      startWebGL();
    };

    // Initial render frame (even if reduced-motion starts paused, show the calm static Eclipse Orb!)
    updateSceneForFrame(0.016);
    renderer.render(scene, camera);
    webglCanvas.classList.add('is-ready');
    if (webglFallback) webglFallback.classList.add('is-superseded');

    if (!motionState.paused) {
      startWebGL();
    } else if (hudFpsReadout) {
      hudFpsReadout.textContent = 'WEBGL // PAUSED';
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      if (motionState.paused) {
        renderer.render(scene, camera);
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopWebGL();
      } else if (!motionState.paused) {
        startWebGL();
      }
    });

    webglCanvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
      stopWebGL();
      webglCanvas.classList.remove('is-ready');
      if (webglFallback) webglFallback.classList.remove('is-superseded');
      if (hudFpsReadout) hudFpsReadout.textContent = 'CSS // CONTEXT LOST';
    });

    webglCanvas.addEventListener('webglcontextrestored', () => {
      contextLost = false;
      webglCanvas.classList.add('is-ready');
      if (webglFallback) webglFallback.classList.add('is-superseded');
      if (!motionState.paused) startWebGL();
    });
  }

  initThreeBackground();
})();
