// ===== STAR CANVAS =====
const canvas = document.getElementById('stars');
const ctx = canvas.getContext('2d');
let stars = [];

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function initStars() {
  stars = [];
  for (let i = 0; i < 160; i++) {
    stars.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.3,
      alpha: Math.random() * 0.7 + 0.1,
      speed: Math.random() * 0.15 + 0.03,
      twinkle: Math.random() * Math.PI * 2,
    });
  }
}

const prefersReducedMotion = window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let heroVisible = true;
new IntersectionObserver(([entry]) => {
  const wasVisible = heroVisible;
  heroVisible = entry.isIntersecting;
  if (heroVisible && !wasVisible && !prefersReducedMotion) requestAnimationFrame(drawStars);
}).observe(canvas);

function drawStars() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  stars.forEach(s => {
    s.twinkle += 0.02;
    const a = s.alpha * (0.6 + 0.4 * Math.sin(s.twinkle));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(200, 180, 255, ${a})`;
    ctx.fill();
    s.y -= s.speed;
    if (s.y < -5) { s.y = canvas.height + 5; s.x = Math.random() * canvas.width; }
  });
  // Stop the loop while the hero is off-screen (saves CPU/battery) or when
  // the user prefers reduced motion (a single static frame is drawn instead).
  if (heroVisible && !prefersReducedMotion) requestAnimationFrame(drawStars);
}

resize();
initStars();
drawStars();
window.addEventListener('resize', () => { resize(); initStars(); if (prefersReducedMotion) drawStars(); });

// ===== TYPEWRITER =====
const roles = [
  'Fullstack Apps.',
  'AI Pipelines.',
  'Python Games.',
  'Cloud Systems.',
  'Automation Bots.',
];
let roleIdx = 0, charIdx = 0, deleting = false;
const tw = document.getElementById('typewriter');

function type() {
  const current = roles[roleIdx];
  if (!deleting) {
    tw.textContent = current.slice(0, charIdx + 1);
    charIdx++;
    if (charIdx === current.length) {
      deleting = true;
      setTimeout(type, 1800);
      return;
    }
    setTimeout(type, 80);
  } else {
    tw.textContent = current.slice(0, charIdx - 1);
    charIdx--;
    if (charIdx === 0) {
      deleting = false;
      roleIdx = (roleIdx + 1) % roles.length;
      setTimeout(type, 300);
      return;
    }
    setTimeout(type, 45);
  }
}
setTimeout(type, 800);

// ===== SCROLL PROGRESS BAR =====
const scrollProgress = document.getElementById('scrollProgress');
function updateScrollProgress() {
  const h = document.documentElement;
  const scrolled = (h.scrollTop) / (h.scrollHeight - h.clientHeight) * 100;
  scrollProgress.style.width = scrolled + '%';
}
window.addEventListener('scroll', updateScrollProgress, { passive: true });
updateScrollProgress();

// ===== CUSTOM CURSOR (legacy — hidden on desktop by TargetCursor below) =====
//
// The original dot + ring cursor is kept in the DOM so mobile / coarse-pointer
// devices that bypass TargetCursor still get the basic CSS cursor:none override
// removed (TargetCursor only hides it on pointer:fine devices). On desktop the
// two elements are made invisible once TargetCursor initialises.
const cursorDot  = document.getElementById('cursorDot');
const cursorRing = document.getElementById('cursorRing');
let mouseX = 0, mouseY = 0, ringX = 0, ringY = 0;

window.addEventListener('mousemove', e => {
  mouseX = e.clientX; mouseY = e.clientY;
  cursorDot.style.left = mouseX + 'px';
  cursorDot.style.top  = mouseY + 'px';
});

function animateCursorRing() {
  ringX += (mouseX - ringX) * 0.18;
  ringY += (mouseY - ringY) * 0.18;
  cursorRing.style.left = ringX + 'px';
  cursorRing.style.top  = ringY + 'px';
  requestAnimationFrame(animateCursorRing);
}
animateCursorRing();

document.querySelectorAll('a, button, .project-card, .pill, .side-dot').forEach(el => {
  el.addEventListener('mouseenter', () => cursorRing.classList.add('hovering'));
  el.addEventListener('mouseleave', () => cursorRing.classList.remove('hovering'));
});

// ===== TARGET CURSOR — Ported from React Bits (vanilla JS + GSAP) =====
//
// Architecture notes:
//   • The component is a plain class that owns all state, matching the React
//     component's useRef approach — all mutable state lives on `this`.
//   • `position:fixed` elements are positioned relative to the viewport UNLESS
//     an ancestor establishes a containing block via transform/filter/etc.
//     `_getContainingBlock` and `_getOffset` detect & compensate for this so
//     the cursor always tracks the real mouse position correctly.
//   • GSAP's ticker (requestAnimationFrame-based) drives the corner parallax
//     while a target is locked, instead of a plain rAF loop — this keeps it
//     in sync with other GSAP animations and allows clean removal via
//     `gsap.ticker.remove()`.
//   • On touch / mobile the constructor returns early (no DOM changes).
(function initTargetCursor() {

  // ── Mobile detection (mirrors the React component's useMemo) ──────────────
  const hasTouchScreen  = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const isSmallScreen   = window.innerWidth <= 768;
  const mobileRegex     = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i;
  const isMobileUA      = mobileRegex.test((navigator.userAgent || '').toLowerCase());
  const isMobile        = (hasTouchScreen && isSmallScreen) || isMobileUA;

  if (isMobile) return; // bail — leave default cursor in place

  // ── Config (matches the component's default props) ────────────────────────
  const TARGET_SELECTOR    = '.cursor-target';
  const SPIN_DURATION      = 2;          // seconds per full rotation at rest
  const HOVER_DURATION     = 0.2;        // seconds to lock onto a target
  const PARALLAX_ON        = true;
  const CURSOR_COLOR       = '#ffffff';
  const CURSOR_COLOR_ON_TARGET = undefined; // set to e.g. '#a855f7' to tint on hover
  const BORDER_WIDTH       = 3;
  const CORNER_SIZE        = 12;

  // ── Hide the legacy cursor now that TargetCursor is active ───────────────
  cursorDot.style.display  = 'none';
  cursorRing.style.display = 'none';
  // Mark TargetCursor as running; restoreBodyCursor() hides the native cursor
  // only in Cyberpunk UI (Tactile UI keeps the normal cursor).
  document.body.dataset.targetCursor = 'on';

  // ── Grab DOM refs ─────────────────────────────────────────────────────────
  const wrapper = document.getElementById('targetCursor');
  const dot     = document.getElementById('tcDot');
  const corners = [
    document.getElementById('tcTL'),
    document.getElementById('tcTR'),
    document.getElementById('tcBR'),
    document.getElementById('tcBL'),
  ];

  // ── Containing-block detection ────────────────────────────────────────────
  // If any ancestor has transform / perspective / filter / will-change,
  // `position:fixed` is positioned relative to *that* ancestor, not the
  // viewport. We measure the offset and subtract it from mouse coordinates.
  function getContainingBlock(el) {
    let node = el && el.parentElement;
    while (node && node !== document.documentElement) {
      const s = getComputedStyle(node);
      if (
        s.transform !== 'none' ||
        s.perspective !== 'none' ||
        s.filter !== 'none' ||
        s.willChange.includes('transform') ||
        s.willChange.includes('perspective') ||
        s.willChange.includes('filter') ||
        /paint|layout|strict|content/.test(s.contain)
      ) return node;
      node = node.parentElement;
    }
    return null;
  }

  function getOffset(block) {
    if (!block) return { x: 0, y: 0 };
    const r = block.getBoundingClientRect();
    return { x: r.left + block.clientLeft, y: r.top + block.clientTop };
  }

  let containingBlock = getContainingBlock(wrapper);

  // ── State (mirrors the component's useRef values) ─────────────────────────
  let activeTarget          = null;
  let currentLeaveHandler   = null;
  let resumeTimeout         = null;
  let targetCornerPositions = null; // [{x,y}×4] target positions in cursor-space
  let activeStrength        = 0;    // 0 = idle, 1 = fully locked on target
  let spinTl                = null; // current GSAP spin timeline

  // ── Initial placement ─────────────────────────────────────────────────────
  const { x: ox, y: oy } = getOffset(containingBlock);
  gsap.set(wrapper, {
    xPercent: -50,
    yPercent: -50,
    x: window.innerWidth  / 2 - ox,
    y: window.innerHeight / 2 - oy,
  });

  // ── Spinning animation at rest ────────────────────────────────────────────
  // The four corner brackets spin continuously around the dot when idle,
  // giving that premium "scanning" feel. We use a GSAP timeline with
  // repeat:-1 so it loops forever, and kill/restart it around target locks.
  function createSpinTimeline() {
    if (spinTl) spinTl.kill();
    spinTl = gsap.timeline({ repeat: -1 })
      .to(wrapper, { rotation: '+=360', duration: SPIN_DURATION, ease: 'none' });
  }
  createSpinTimeline();

  // ── GSAP ticker fn — drives corner parallax while locked on target ────────
  // Instead of a plain rAF loop we hook into GSAP's own ticker so all
  // animations stay synchronised and cleanup is a single `gsap.ticker.remove`.
  let tickerAttached = false;

  function cornerTickerFn() {
    if (!targetCornerPositions || activeStrength === 0) return;

    const cx = gsap.getProperty(wrapper, 'x');
    const cy = gsap.getProperty(wrapper, 'y');

    corners.forEach((corner, i) => {
      const curX = gsap.getProperty(corner, 'x');
      const curY = gsap.getProperty(corner, 'y');

      const tgX = targetCornerPositions[i].x - cx;
      const tgY = targetCornerPositions[i].y - cy;

      const finalX = curX + (tgX - curX) * activeStrength;
      const finalY = curY + (tgY - curY) * activeStrength;

      // Once fully locked (strength ≈ 1), use a gentle parallax lerp if
      // PARALLAX_ON; otherwise snap with duration 0.
      const dur = activeStrength >= 0.99 ? (PARALLAX_ON ? 0.2 : 0) : 0.05;

      gsap.to(corner, {
        x: finalX,
        y: finalY,
        duration: dur,
        ease: dur === 0 ? 'none' : 'power1.out',
        overwrite: 'auto',
      });
    });
  }

  // ── Mouse move — moves the wrapper to the cursor position ─────────────────
  function onMouseMove(e) {
    const { x: offX, y: offY } = getOffset(containingBlock);
    gsap.to(wrapper, {
      x: e.clientX - offX,
      y: e.clientY - offY,
      duration: 0.1,
      ease: 'power3.out',
    });
  }
  window.addEventListener('mousemove', onMouseMove);

  // ── Mouse down / up — scale the dot on click ──────────────────────────────
  function onMouseDown() {
    gsap.to(dot,     { scale: 0.7, duration: 0.3 });
    gsap.to(wrapper, { scale: 0.9, duration: 0.2 });
  }
  function onMouseUp() {
    gsap.to(dot,     { scale: 1, duration: 0.3 });
    gsap.to(wrapper, { scale: 1, duration: 0.2 });
  }
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup',   onMouseUp);

  // ── Scroll handler — re-check if the cursor drifted off the locked target ─
  function onScroll() {
    if (!activeTarget) return;
    const offX = getOffset(containingBlock).x;
    const offY = getOffset(containingBlock).y;
    const mx   = gsap.getProperty(wrapper, 'x') + offX;
    const my   = gsap.getProperty(wrapper, 'y') + offY;
    const el   = document.elementFromPoint(mx, my);
    const still =
      el && (el === activeTarget || el.closest(TARGET_SELECTOR) === activeTarget);
    if (!still && currentLeaveHandler) currentLeaveHandler();
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // ── Helper: clean up the current leave listener ───────────────────────────
  function cleanupTarget(target) {
    if (currentLeaveHandler) {
      target.removeEventListener('mouseleave', currentLeaveHandler);
      currentLeaveHandler = null;
    }
  }

  // ── Enter handler — fires when the mouse enters any element ───────────────
  // We walk up the DOM from the event target to find the nearest
  // `.cursor-target` ancestor (matching the React component's logic).
  function onMouseOver(e) {
    // Walk up to find the nearest cursor-target
    const allTargets = [];
    let cur = e.target;
    while (cur && cur !== document.body) {
      if (cur.matches && cur.matches(TARGET_SELECTOR)) allTargets.push(cur);
      cur = cur.parentElement;
    }
    const target = allTargets[0] || null;
    if (!target || !wrapper) return;
    if (activeTarget === target) return; // already locked

    // Switch away from the previous target if needed
    if (activeTarget) cleanupTarget(activeTarget);
    if (resumeTimeout) { clearTimeout(resumeTimeout); resumeTimeout = null; }

    activeTarget = target;
    corners.forEach(c => gsap.killTweensOf(c, 'x,y'));

    // Pause the spin and snap rotation to 0 while locked
    gsap.killTweensOf(wrapper, 'rotation');
    spinTl && spinTl.pause();
    gsap.set(wrapper, { rotation: 0 });

    // Optionally tint the cursor to CURSOR_COLOR_ON_TARGET
    if (CURSOR_COLOR_ON_TARGET) {
      gsap.to(corners, { borderColor: CURSOR_COLOR_ON_TARGET, duration: 0.15, ease: 'power2.out' });
      gsap.to(dot,     { backgroundColor: CURSOR_COLOR_ON_TARGET, duration: 0.15, ease: 'power2.out' });
    }

    // Compute where each corner bracket should expand to (the 4 corners of the
    // bounding rect, offset outward by BORDER_WIDTH so they frame the element)
    const rect = target.getBoundingClientRect();
    const { x: offX, y: offY } = getOffset(containingBlock);
    const cx = gsap.getProperty(wrapper, 'x');
    const cy = gsap.getProperty(wrapper, 'y');

    targetCornerPositions = [
      { x: rect.left  - BORDER_WIDTH              - offX, y: rect.top    - BORDER_WIDTH              - offY }, // TL
      { x: rect.right + BORDER_WIDTH - CORNER_SIZE - offX, y: rect.top    - BORDER_WIDTH              - offY }, // TR
      { x: rect.right + BORDER_WIDTH - CORNER_SIZE - offX, y: rect.bottom + BORDER_WIDTH - CORNER_SIZE - offY }, // BR
      { x: rect.left  - BORDER_WIDTH              - offX, y: rect.bottom + BORDER_WIDTH - CORNER_SIZE - offY }, // BL
    ];

    // Attach the ticker and animate activeStrength from 0 → 1
    if (!tickerAttached) {
      gsap.ticker.add(cornerTickerFn);
      tickerAttached = true;
    }
    // Animate the strength object — GSAP treats plain objects as animatable targets
    gsap.to({ val: activeStrength }, {
      val: 1,
      duration: HOVER_DURATION,
      ease: 'power2.out',
      onUpdate: function() { activeStrength = this.targets()[0].val; },
    });

    // Immediately tween corners toward their target positions
    corners.forEach((corner, i) => {
      gsap.to(corner, {
        x: targetCornerPositions[i].x - cx,
        y: targetCornerPositions[i].y - cy,
        duration: 0.2,
        ease: 'power2.out',
      });
    });

    // ── Leave handler — fires when the mouse leaves this specific target ─────
    function leaveHandler() {
      // Detach ticker
      gsap.ticker.remove(cornerTickerFn);
      tickerAttached = false;

      activeStrength        = 0;
      targetCornerPositions = null;
      activeTarget          = null;

      // Revert cursor color if we tinted it
      if (CURSOR_COLOR_ON_TARGET) {
        gsap.to(corners, { borderColor: CURSOR_COLOR, duration: 0.15, ease: 'power2.out' });
        gsap.to(dot,     { backgroundColor: CURSOR_COLOR, duration: 0.15, ease: 'power2.out' });
      }

      // Retract the corner brackets back to their resting positions
      corners.forEach(c => gsap.killTweensOf(c, 'x,y'));
      const restPositions = [
        { x: -CORNER_SIZE * 1.5, y: -CORNER_SIZE * 1.5 },
        { x:  CORNER_SIZE * 0.5, y: -CORNER_SIZE * 1.5 },
        { x:  CORNER_SIZE * 0.5, y:  CORNER_SIZE * 0.5 },
        { x: -CORNER_SIZE * 1.5, y:  CORNER_SIZE * 0.5 },
      ];
      const tl = gsap.timeline();
      corners.forEach((corner, i) => {
        tl.to(corner, { x: restPositions[i].x, y: restPositions[i].y, duration: 0.3, ease: 'power3.out' }, 0);
      });

      // Resume spinning after a short delay (matches React component behaviour)
      resumeTimeout = setTimeout(() => {
        if (!activeTarget && wrapper && spinTl) {
          const curRot       = gsap.getProperty(wrapper, 'rotation');
          const normalised   = curRot % 360;
          spinTl.kill();
          // Pick up the spin from where we left off so there's no jump
          spinTl = gsap.timeline({ repeat: -1 })
            .to(wrapper, { rotation: '+=360', duration: SPIN_DURATION, ease: 'none' });
          gsap.to(wrapper, {
            rotation: normalised + 360,
            duration: SPIN_DURATION * (1 - normalised / 360),
            ease: 'none',
            onComplete: () => spinTl && spinTl.restart(),
          });
        }
        resumeTimeout = null;
      }, 50);

      cleanupTarget(target);
    }

    currentLeaveHandler = leaveHandler;
    target.addEventListener('mouseleave', leaveHandler);
  }

  window.addEventListener('mouseover', onMouseOver, { passive: true });

  // ── Resize — recompute the containing block after layout changes ──────────
  window.addEventListener('resize', () => {
    containingBlock = getContainingBlock(wrapper);
  });

}()); // IIFE — keeps all TargetCursor state out of global scope

// ===== SIDE SCROLL-SPY DOTS =====
const sideDots = document.querySelectorAll('.side-dot');
const spySections = ['hero', 'projects', 'experience', 'skills', 'contact'].map(id => document.getElementById(id));

function updateSideDots() {
  let current = spySections[0];
  spySections.forEach(sec => {
    if (sec && window.scrollY >= sec.offsetTop - window.innerHeight / 2) current = sec;
  });
  sideDots.forEach(dot => {
    dot.classList.toggle('active', dot.getAttribute('href') === '#' + current.id);
  });
}
window.addEventListener('scroll', updateSideDots, { passive: true });
updateSideDots();

// ===== BACK TO TOP =====
const backToTop = document.getElementById('backToTop');
window.addEventListener('scroll', () => {
  backToTop.classList.toggle('visible', window.scrollY > 600);
}, { passive: true });
backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

// ===== PARALLAX BLOBS =====
const parallaxBlobs = document.querySelectorAll('.parallax-blob');
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  parallaxBlobs.forEach(blob => {
    const speed = parseFloat(blob.dataset.speed);
    blob.style.transform = `translateY(${y * speed}px)`;
  });
}, { passive: true });

// ===== ANIMATED STAT COUNTERS =====
const counters = document.querySelectorAll('.stat-n[data-count]');
const counterObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    const el = entry.target;
    const target = parseInt(el.dataset.count, 10);
    const suffix = el.dataset.suffix || '';
    const duration = 1200;
    const start = performance.now();
    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(eased * target) + suffix;
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
    counterObserver.unobserve(el);
  });
}, { threshold: 0.5 });
counters.forEach(el => counterObserver.observe(el));

// ===== SPLIT-TEXT HEADING REVEAL =====
document.querySelectorAll('.section-header h2').forEach(h2 => {
  const text = h2.textContent;
  h2.innerHTML = text.split(' ').map(word =>
    `<span class="split-word"><span>${word}</span></span>`
  ).join(' ');
});
const splitWords = document.querySelectorAll('.split-word');
const splitObserver = new IntersectionObserver(entries => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      const wordsInSection = entry.target.parentElement.querySelectorAll('.split-word');
      wordsInSection.forEach((w, idx) => {
        setTimeout(() => w.classList.add('in-view'), idx * 60);
      });
      splitObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.4 });
splitWords.forEach(w => splitObserver.observe(w));

// ===== MAGNETIC BUTTONS =====
document.querySelectorAll('.btn, .btn-play').forEach(btn => {
  btn.addEventListener('mousemove', e => {
    const rect = btn.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    btn.style.transform = `translate(${x * 0.25}px, ${y * 0.25}px)`;
  });
  btn.addEventListener('mouseleave', () => { btn.style.transform = ''; });
});

// ===== NAV SCROLL =====
const nav = document.getElementById('nav');
window.addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', window.scrollY > 40);
}, { passive: true });

// ===== HAMBURGER =====
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');
hamburger.addEventListener('click', () => {
  const open = mobileMenu.classList.toggle('open');
  hamburger.setAttribute('aria-expanded', String(open));
  hamburger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});
function closeMobile() {
  mobileMenu.classList.remove('open');
  hamburger.setAttribute('aria-expanded', 'false');
  hamburger.setAttribute('aria-label', 'Open menu');
}

// ===== PROJECT FILTER =====
const filterBtns = document.querySelectorAll('.filter-btn');
const cards = document.querySelectorAll('.project-card');

filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const filter = btn.dataset.filter;
    cards.forEach(card => {
      // data-cat can hold several space-separated categories (e.g. "automation ai")
      const match = filter === 'all' || card.dataset.cat.split(/\s+/).includes(filter);
      card.classList.toggle('hidden', !match);
    });
  });
});

// ===== SCROLL REVEAL =====
const observer = new IntersectionObserver(
  entries => entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      observer.unobserve(e.target);
    }
  }),
  { threshold: 0.1 }
);

document.querySelectorAll('.project-card, .tl-item, .skill-group, .cert-card, .contact-card, .section-header').forEach(el => {
  el.classList.add('reveal');
  observer.observe(el);
});

// ===== SMOOTH ACTIVE NAV =====
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-links a');

const sectionObserver = new IntersectionObserver(
  entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        navLinks.forEach(link => {
          link.style.color = '';
          if (link.getAttribute('href') === '#' + entry.target.id) {
            link.style.color = '#fff';
          }
        });
      }
    });
  },
  { rootMargin: '-50% 0px -50% 0px' }
);
sections.forEach(s => sectionObserver.observe(s));

// ===== BODY CURSOR RESTORE =====
// Puts the cursor back the way the active theme wants it: hidden only when the
// custom TargetCursor is actually running (Cyberpunk UI on a fine-pointer
// desktop). Closing a modal used to hard-code 'none', which could leave users
// with no visible cursor at all if the TargetCursor had bailed out.
function restoreBodyCursor() {
  const isTactile = document.documentElement.getAttribute('data-theme') === 'tactile';
  const isCoarse  = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const targetCursorActive = document.body.dataset.targetCursor === 'on';
  document.body.style.cursor = (isTactile || isCoarse || !targetCursorActive) ? 'auto' : 'none';
}

// ===== GAME ENGINE =====
const overlay    = document.getElementById('gameOverlay');
const gameCanvas = document.getElementById('gameCanvas');
const gc         = gameCanvas.getContext('2d');
let scoreEl      = document.getElementById('scoreDisplay');
function refreshScoreEl() { scoreEl = document.getElementById('scoreDisplay'); }
const gameTitle  = document.getElementById('gameTitle');
const gameHint   = document.getElementById('gameHint');

let activeGame = null;
let gameLoop   = null;

function openGame(type) {
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
  document.body.style.cursor = 'auto';
  activeGame = type;
  document.getElementById('quizInputRow').style.display = type === 'quiz' ? 'flex' : 'none';
  document.getElementById('dpad').style.display = (type === 'snake' || type === 'pong') ? '' : 'none';
  document.getElementById('scoreLabel').innerHTML = 'Score: <span id="scoreDisplay">0</span>';
  refreshScoreEl();
  if (type === 'snake') initSnake();
  else if (type === 'pong') initPong();
  else if (type === 'quiz') initQuiz();
  else if (type === 'hirst') initHirst();
  else if (type === 'flashcards') initFlashcards();
}

function closeGame(e) {
  if (e && e.target !== overlay) return;
  overlay.classList.remove('open');
  document.body.style.overflow = '';
  restoreBodyCursor();
  if (gameLoop) { clearInterval(gameLoop); cancelAnimationFrame(gameLoop); gameLoop = null; }
  if (quizTimer) { clearInterval(quizTimer); quizTimer = null; }
  document.getElementById('quizInputRow').style.display = 'none';
  activeGame = null;
}

function restartGame() {
  if (gameLoop) { clearInterval(gameLoop); cancelAnimationFrame(gameLoop); gameLoop = null; }
  if (quizTimer) { clearInterval(quizTimer); quizTimer = null; }
  document.getElementById('scoreLabel').innerHTML = 'Score: <span id="scoreDisplay">0</span>';
  refreshScoreEl();
  if (activeGame === 'snake') initSnake();
  else if (activeGame === 'pong') initPong();
  else if (activeGame === 'quiz') initQuiz();
  else if (activeGame === 'hirst') initHirst();
  else if (activeGame === 'flashcards') initFlashcards();
}

// ─── SNAKE ───────────────────────────────────────────────
const CELL = 20;
let snakeState = {};

function initSnake() {
  gameTitle.textContent = '🐍 Snake';
  gameHint.textContent  = 'Arrow keys / WASD to move';
  const size = Math.min(500, Math.floor((window.innerWidth - 60) / CELL) * CELL);
  gameCanvas.width  = size;
  gameCanvas.height = size;
  const cols = size / CELL, rows = size / CELL;
  snakeState = {
    cols, rows,
    snake: [{x: Math.floor(cols/2), y: Math.floor(rows/2)}],
    dir: {x:1, y:0}, nextDir: {x:1, y:0},
    food: randomFood(cols, rows, [{x: Math.floor(cols/2), y: Math.floor(rows/2)}]),
    score: 0, speed: 130, over: false,
  };
  scoreEl.textContent = '0';
  if (gameLoop) clearInterval(gameLoop);
  gameLoop = setInterval(stepSnake, snakeState.speed);
}

function randomFood(cols, rows, snake) {
  let pos;
  do { pos = {x: Math.floor(Math.random()*cols), y: Math.floor(Math.random()*rows)}; }
  while (snake.some(s => s.x === pos.x && s.y === pos.y));
  return pos;
}

function stepSnake() {
  const s = snakeState;
  if (s.over) return;
  s.dir = {...s.nextDir};
  const head = {x: s.snake[0].x + s.dir.x, y: s.snake[0].y + s.dir.y};

  if (head.x < 0 || head.x >= s.cols || head.y < 0 || head.y >= s.rows ||
      s.snake.some(seg => seg.x === head.x && seg.y === head.y)) {
    s.over = true; drawSnake(); return;
  }

  s.snake.unshift(head);
  if (head.x === s.food.x && head.y === s.food.y) {
    s.score += 10;
    scoreEl.textContent = s.score;
    s.food = randomFood(s.cols, s.rows, s.snake);
    if (s.score % 50 === 0) {
      clearInterval(gameLoop);
      s.speed = Math.max(60, s.speed - 10);
      gameLoop = setInterval(stepSnake, s.speed);
    }
  } else {
    s.snake.pop();
  }
  drawSnake();
}

function drawSnake() {
  const s = snakeState;
  const W = gameCanvas.width, H = gameCanvas.height;
  gc.fillStyle = '#0c1017'; gc.fillRect(0,0,W,H);

  // Grid dots
  gc.fillStyle = 'rgba(255,255,255,0.03)';
  for (let x=0; x<s.cols; x++) for (let y=0; y<s.rows; y++) {
    gc.fillRect(x*CELL+CELL/2-1, y*CELL+CELL/2-1, 2, 2);
  }

  // Food
  gc.fillStyle = '#ff003c';
  gc.shadowColor = '#ff003c'; gc.shadowBlur = 12;
  gc.beginPath();
  gc.arc(s.food.x*CELL+CELL/2, s.food.y*CELL+CELL/2, CELL/2-2, 0, Math.PI*2);
  gc.fill();
  gc.shadowBlur = 0;

  // Snake
  s.snake.forEach((seg, i) => {
    const ratio = 1 - i / s.snake.length;
    gc.fillStyle = i === 0 ? '#00ff41'
      : `hsl(${160 - i*2}, ${70+ratio*30}%, ${40+ratio*20}%)`;
    gc.shadowColor = i === 0 ? '#00ff41' : 'transparent';
    gc.shadowBlur  = i === 0 ? 10 : 0;
    const pad = i === 0 ? 1 : 2;
    gc.beginPath();
    gc.roundRect(seg.x*CELL+pad, seg.y*CELL+pad, CELL-pad*2, CELL-pad*2, 4);
    gc.fill();
  });
  gc.shadowBlur = 0;

  // Game over
  if (s.over) {
    gc.fillStyle = 'rgba(0,0,0,0.8)'; gc.fillRect(0,0,W,H);
    gc.fillStyle = '#00ff41'; gc.textAlign = 'center';
    gc.font = 'bold 28px Orbitron'; gc.fillText('Game Over', W/2, H/2-20);
    gc.font = '16px "Share Tech Mono"'; gc.fillStyle = '#00f0ff';
    gc.fillText(`Score: ${s.score}  —  Press ↺ to restart`, W/2, H/2+16);
  }
}

// ─── PONG ────────────────────────────────────────────────
let pongState = {};
let pongRAF   = null;

function initPong() {
  gameTitle.textContent = '🏓 Pong';
  gameHint.textContent  = 'W/S — move paddle  |  vs Bot';
  const W = Math.min(640, Math.floor(window.innerWidth - 60));
  const H = Math.round(W * 0.6);
  gameCanvas.width = W; gameCanvas.height = H;
  const PH = H * 0.22, PW = W * 0.022;
  pongState = {
    W, H, PW, PH,
    ball: { x: W/2, y: H/2, vx: W*0.007*(Math.random()>0.5?1:-1), vy: H*0.007*(Math.random()>0.5?1:-1), r: W*0.016 },
    player: { y: H/2 - PH/2, score: 0, vy: 0 },
    ai:     { y: H/2 - PH/2, score: 0 },
    speed: W*0.007,
    over: false, winner: '',
    keys: {},
  };
  scoreEl.textContent = '0';
  if (pongRAF) cancelAnimationFrame(pongRAF);
  if (gameLoop) clearInterval(gameLoop);
  gameLoop = null;
  pongLoop();
}

function pongLoop() {
  stepPong();
  drawPong();
  if (!pongState.over) pongRAF = requestAnimationFrame(pongLoop);
}

function stepPong() {
  const p = pongState;
  const {W, H, PW, PH} = p;
  const b = p.ball, pl = p.player, ai = p.ai;

  // Player movement
  if (p.keys['w'] || p.keys['W'] || p.keys['ArrowUp'])   pl.y -= H * 0.012;
  if (p.keys['s'] || p.keys['S'] || p.keys['ArrowDown']) pl.y += H * 0.012;
  pl.y = Math.max(0, Math.min(H - PH, pl.y));

  // AI movement (tracks ball with slight lag)
  const aiCenter = ai.y + PH/2;
  const aiSpeed  = H * 0.009;
  if (aiCenter < b.y - 5) ai.y += aiSpeed;
  else if (aiCenter > b.y + 5) ai.y -= aiSpeed;
  ai.y = Math.max(0, Math.min(H - PH, ai.y));

  // Ball movement
  b.x += b.vx; b.y += b.vy;

  // Top/bottom bounce
  if (b.y - b.r <= 0) { b.y = b.r; b.vy = Math.abs(b.vy); }
  if (b.y + b.r >= H) { b.y = H - b.r; b.vy = -Math.abs(b.vy); }

  // Player paddle (left side)
  if (b.x - b.r <= PW*2 && b.y >= pl.y && b.y <= pl.y+PH && b.vx < 0) {
    b.vx = Math.abs(b.vx) * 1.05;
    b.vy += ((b.y - (pl.y+PH/2)) / (PH/2)) * Math.abs(b.vx) * 0.4;
    b.x = PW*2 + b.r;
    const mx = W * 0.018; b.vx = Math.min(b.vx, mx); b.vy = Math.max(-mx, Math.min(mx, b.vy));
  }

  // Bot paddle (right side)
  if (b.x + b.r >= W-PW*2 && b.y >= ai.y && b.y <= ai.y+PH && b.vx > 0) {
    b.vx = -Math.abs(b.vx) * 1.05;
    b.vy += ((b.y - (ai.y+PH/2)) / (PH/2)) * Math.abs(b.vx) * 0.4;
    b.x = W-PW*2 - b.r;
    const mx = W * 0.018; b.vx = Math.max(b.vx, -mx); b.vy = Math.max(-mx, Math.min(mx, b.vy));
  }

  // Point scored — reset ball, increment score
  if (b.x < 0) {
    ai.score++;
    if (ai.score >= 5) { p.winner = '🤖 Bot Wins!'; p.over = true; }
    else resetPongBall(p);
  }
  if (b.x > W) {
    pl.score++;
    scoreEl.textContent = pl.score;
    if (pl.score >= 5) { p.winner = '🎉 You Win!'; p.over = true; }
    else resetPongBall(p);
  }
}

function resetPongBall(p) {
  p.ball.x  = p.W / 2;
  p.ball.y  = p.H / 2;
  p.ball.vx = p.W * 0.007 * (Math.random() > 0.5 ? 1 : -1);
  p.ball.vy = p.H * 0.007 * (Math.random() > 0.5 ? 1 : -1);
}

function drawPong() {
  const p = pongState;
  const {W, H, PW, PH} = p;
  const b = p.ball, pl = p.player, ai = p.ai;

  // BG
  gc.fillStyle = '#0c1017'; gc.fillRect(0,0,W,H);

  // Centre line
  gc.setLineDash([8,8]); gc.strokeStyle = 'rgba(255,255,255,0.1)'; gc.lineWidth = 2;
  gc.beginPath(); gc.moveTo(W/2,0); gc.lineTo(W/2,H); gc.stroke();
  gc.setLineDash([]);

  // Scores on canvas
  gc.font = `bold ${W*0.07}px Orbitron`; gc.textAlign = 'center'; gc.fillStyle = 'rgba(255,255,255,0.15)';
  gc.fillText(pl.score, W*0.25, H*0.18);
  gc.fillText(ai.score, W*0.75, H*0.18);

  // Paddles
  const drawPaddle = (x, y, glow) => {
    gc.shadowColor = glow; gc.shadowBlur = 18;
    gc.fillStyle = glow;
    gc.beginPath(); gc.roundRect(x, y, PW, PH, 4); gc.fill();
    gc.shadowBlur = 0;
  };
  drawPaddle(PW*0.6, pl.y, '#00ff41');
  drawPaddle(W - PW*1.6, ai.y, '#ff003c');

  // Ball
  gc.shadowColor = '#00f0ff'; gc.shadowBlur = 20;
  gc.fillStyle = '#00f0ff';
  gc.beginPath(); gc.arc(b.x, b.y, b.r, 0, Math.PI*2); gc.fill();
  gc.shadowBlur = 0;

  // Labels
  gc.font = `${W*0.022}px "Share Tech Mono"`; gc.fillStyle = '#64748b'; gc.textAlign = 'center';
  gc.fillText('YOU', W*0.25, H*0.94);
  gc.fillText('BOT', W*0.75, H*0.94);
  // First to 5 label
  gc.font = `${W*0.018}px "Share Tech Mono"`; gc.fillStyle = 'rgba(255,255,255,0.2)';
  gc.fillText('first to 5', W/2, H*0.94);

  // Game over
  if (p.over) {
    gc.fillStyle = 'rgba(0,0,0,0.7)'; gc.fillRect(0,0,W,H);
    gc.fillStyle = '#fff'; gc.textAlign = 'center';
    gc.font = `bold ${W*0.055}px Orbitron`; gc.fillText(p.winner, W/2, H/2-12);
    gc.font = `${W*0.03}px "Share Tech Mono"`; gc.fillStyle = '#00f0ff';
    gc.fillText('Press ↺ to play again', W/2, H/2+24);
  }
}

// ─── INDIA STATES QUIZ ───────────────────────────────────
// 28 States + 8 Union Territories = 36 total
// lat/lon = approximate centroid
const ALL_STATES = [
  // States
  {name:'Andhra Pradesh',           abbr:'AP',  lat:15.9, lon:79.7},
  {name:'Arunachal Pradesh',        abbr:'AR',  lat:28.2, lon:94.7},
  {name:'Assam',                    abbr:'AS',  lat:26.2, lon:92.9},
  {name:'Bihar',                    abbr:'BR',  lat:25.1, lon:85.3},
  {name:'Chhattisgarh',             abbr:'CG',  lat:21.3, lon:81.9},
  {name:'Goa',                      abbr:'GA',  lat:15.3, lon:74.1},
  {name:'Gujarat',                  abbr:'GJ',  lat:22.3, lon:71.2},
  {name:'Haryana',                  abbr:'HR',  lat:29.1, lon:76.1},
  {name:'Himachal Pradesh',         abbr:'HP',  lat:31.1, lon:77.2},
  {name:'Jharkhand',                abbr:'JH',  lat:23.6, lon:85.3},
  {name:'Karnataka',                abbr:'KA',  lat:15.3, lon:75.7},
  {name:'Kerala',                   abbr:'KL',  lat:10.5, lon:76.3},
  {name:'Madhya Pradesh',           abbr:'MP',  lat:23.5, lon:77.7},
  {name:'Maharashtra',              abbr:'MH',  lat:19.7, lon:75.7},
  {name:'Manipur',                  abbr:'MN',  lat:24.7, lon:93.9},
  {name:'Meghalaya',                abbr:'ML',  lat:25.5, lon:91.4},
  {name:'Mizoram',                  abbr:'MZ',  lat:23.2, lon:92.8},
  {name:'Nagaland',                 abbr:'NL',  lat:26.2, lon:94.6},
  {name:'Odisha',                   abbr:'OD',  lat:20.9, lon:84.7},
  {name:'Punjab',                   abbr:'PB',  lat:31.1, lon:75.3},
  {name:'Rajasthan',                abbr:'RJ',  lat:27.0, lon:74.2},
  {name:'Sikkim',                   abbr:'SK',  lat:27.5, lon:88.5},
  {name:'Tamil Nadu',               abbr:'TN',  lat:11.1, lon:78.7},
  {name:'Telangana',                abbr:'TS',  lat:18.1, lon:79.0},
  {name:'Tripura',                  abbr:'TR',  lat:23.9, lon:91.9},
  {name:'Uttar Pradesh',            abbr:'UP',  lat:26.8, lon:80.9},
  {name:'Uttarakhand',              abbr:'UK',  lat:30.1, lon:79.3},
  {name:'West Bengal',              abbr:'WB',  lat:22.5, lon:87.8},
  // Union Territories
  {name:'Andaman and Nicobar',      abbr:'AN',  lat:11.7, lon:92.7},
  {name:'Chandigarh',               abbr:'CH',  lat:30.7, lon:76.8},
  {name:'Dadra and Nagar Haveli',   abbr:'DN',  lat:20.2, lon:73.0},
  {name:'Delhi',                    abbr:'DL',  lat:28.7, lon:77.1},
  {name:'Jammu and Kashmir',        abbr:'JK',  lat:33.9, lon:76.9},
  {name:'Ladakh',                   abbr:'LA',  lat:34.2, lon:77.6},
  {name:'Lakshadweep',              abbr:'LD',  lat:10.6, lon:72.6},
  {name:'Puducherry',               abbr:'PY',  lat:11.9, lon:79.8},
];

let quizState = {};
let quizTimer = null;

function latLonToXY(lat, lon, W, H) {
  // India bounds: lon 68–97, lat 8–37
  const x = (lon - 68) / 29 * W;
  const y = (37 - lat) / 29 * H;
  return {x, y};
}

function initQuiz() {
  gameTitle.textContent = '🇮🇳 India States Quiz';
  gameHint.textContent  = 'Name all 36 states & UTs — 15 min';

  // India is roughly square in projection, slight portrait
  const W = Math.min(500, Math.floor(window.innerWidth - 60));
  const H = Math.round(W * 1.12);
  gameCanvas.width = W; gameCanvas.height = H;

  document.getElementById('quizInputRow').style.display = 'flex';
  document.getElementById('scoreLabel').innerHTML = 'Found: <span id="scoreDisplay">0</span> / 36';
  refreshScoreEl();

  const input = document.getElementById('quizInput');
  input.value = '';
  input.className = 'quiz-input';
  input.disabled = false;
  input.focus();

  const pad = 0.08;
  const states = ALL_STATES.map(s => ({
    ...s,
    px: latLonToXY(s.lat, s.lon, W * (1 - pad*2), H * (1 - pad*2)).x + W * pad,
    py: latLonToXY(s.lat, s.lon, W * (1 - pad*2), H * (1 - pad*2)).y + H * pad,
    guessed: false,
    missed: false,
  }));

  quizState = {
    W, H, states,
    found: 0,
    total: ALL_STATES.length,
    timeLeft: 900,
    over: false,
  };
  scoreEl.textContent = '0';

  if (quizTimer) clearInterval(quizTimer);
  quizTimer = setInterval(() => {
    if (quizState.over) { clearInterval(quizTimer); return; }
    quizState.timeLeft--;
    if (quizState.timeLeft <= 0) quizGiveUp();
    drawQuiz();
  }, 1000);

  input.oninput = () => checkQuizInput();
  drawQuiz();
}

function checkQuizInput() {
  const input = document.getElementById('quizInput');
  const typed = input.value.trim().toLowerCase();
  const match = quizState.states.find(s => !s.guessed && s.name.toLowerCase() === typed);
  if (match) {
    match.guessed = true;
    quizState.found++;
    scoreEl.textContent = quizState.found;
    input.value = '';
    // Flash green
    input.classList.add('flash-green');
    setTimeout(() => input.classList.remove('flash-green'), 400);
    drawQuiz();
    if (quizState.found === quizState.total) { quizState.over = true; clearInterval(quizTimer); drawQuiz(); }
  }
}

function quizGiveUp() {
  quizState.over = true;
  clearInterval(quizTimer);
  quizState.states.forEach(s => { if (!s.guessed) s.missed = true; });
  document.getElementById('quizInput').disabled = true;
  drawQuiz();
}

// Simplified India border (lat, lon pairs, clockwise from NW)
const INDIA_BORDER = [
  [35.0,74.0],[35.5,76.0],[35.2,77.5],[34.8,79.0],[34.5,80.5],
  [33.5,81.0],[32.0,80.5],[30.5,81.0],[29.5,81.5],[28.6,83.0],
  [27.5,84.5],[27.2,87.0],[27.5,88.8],[27.0,89.5],[26.8,91.5],
  [27.5,93.5],[28.2,96.0],[28.0,97.3],[26.5,97.5],[25.0,97.0],
  [24.0,94.5],[23.5,93.5],[23.0,93.2],[22.5,92.5],[22.0,91.5],
  [21.5,89.5],[20.5,87.0],[19.5,85.5],[17.5,82.5],[16.0,81.0],
  [15.0,80.5],[14.0,80.2],[13.2,80.3],[10.5,79.5],[9.0,78.5],
  [8.2,77.5],[8.1,77.2],[8.5,76.8],[9.5,76.5],[10.8,76.0],
  [11.8,75.5],[13.0,74.8],[14.5,74.0],[15.5,73.8],[17.0,73.4],
  [18.5,72.8],[20.0,72.6],[21.5,72.2],[22.5,68.5],[23.5,68.0],
  [25.0,68.5],[27.0,68.5],[28.5,70.5],[29.5,71.5],[30.5,72.5],
  [31.5,73.8],[32.5,74.5],[33.5,74.5],[34.5,74.0],[35.0,74.0],
];

function drawIndiaBorder(W, H) {
  const pad = 0.08;
  const mw = W * (1 - pad * 2), mh = H * (1 - pad * 2);
  const ox = W * pad, oy = H * pad;
  function p(lat, lon) {
    return { x: (lon - 68) / 29 * mw + ox, y: (37 - lat) / 29 * mh + oy };
  }
  gc.beginPath();
  const start = p(INDIA_BORDER[0][0], INDIA_BORDER[0][1]);
  gc.moveTo(start.x, start.y);
  for (let i = 1; i < INDIA_BORDER.length; i++) {
    const pt = p(INDIA_BORDER[i][0], INDIA_BORDER[i][1]);
    gc.lineTo(pt.x, pt.y);
  }
  gc.closePath();
  gc.fillStyle   = 'rgba(99,102,241,0.07)';  gc.fill();
  gc.strokeStyle = 'rgba(139,92,246,0.5)';
  gc.lineWidth   = 1.5;
  gc.setLineDash([]);
  gc.stroke();
}

function drawQuiz() {
  const {W, H, states, found, timeLeft, over} = quizState;
  gc.clearRect(0, 0, W, H);

  // Background
  gc.fillStyle = '#0a0a1a'; gc.fillRect(0, 0, W, H);

  // Ocean texture dots
  gc.fillStyle = 'rgba(255,255,255,0.02)';
  for (let x = 0; x < W; x += 18) for (let y = 0; y < H; y += 18)
    gc.fillRect(x, y, 1, 1);

  // India border
  drawIndiaBorder(W, H);

  // Timer bar
  if (!over) {
    const progress = timeLeft / 900;
    gc.fillStyle = 'rgba(255,255,255,0.05)'; gc.fillRect(0, H - 4, W, 4);
    const barColor = progress > 0.4 ? '#10b981' : progress > 0.2 ? '#f59e0b' : '#ef4444';
    gc.fillStyle = barColor; gc.fillRect(0, H - 4, W * progress, 4);
  }

  // Draw all state dots + labels
  states.forEach(s => {
    const {px, py, guessed, missed, abbr, name} = s;
    if (guessed) {
      // Glowing dot
      gc.shadowColor = '#10b981'; gc.shadowBlur = 12;
      gc.fillStyle = '#10b981';
      gc.beginPath(); gc.arc(px, py, 5, 0, Math.PI * 2); gc.fill();
      gc.shadowBlur = 0;
      // Label
      gc.font = `bold ${Math.max(8, W*0.016)}px "Share Tech Mono"`;
      gc.fillStyle = '#10b981';
      gc.textAlign = 'center';
      gc.fillText(abbr, px, py - 9);
    } else if (missed) {
      gc.shadowColor = '#ef4444'; gc.shadowBlur = 8;
      gc.fillStyle = '#ef4444';
      gc.beginPath(); gc.arc(px, py, 4, 0, Math.PI * 2); gc.fill();
      gc.shadowBlur = 0;
      gc.font = `bold ${Math.max(7, W*0.014)}px "Share Tech Mono"`;
      gc.fillStyle = '#ef4444'; gc.textAlign = 'center';
      gc.fillText(abbr, px, py - 8);
    } else {
      gc.fillStyle = 'rgba(148,163,184,0.25)';
      gc.beginPath(); gc.arc(px, py, 3, 0, Math.PI * 2); gc.fill();
    }
  });
  gc.shadowBlur = 0;

  // Timer display
  if (!over) {
    const m = Math.floor(timeLeft / 60), s2 = timeLeft % 60;
    const tStr = `${m}:${String(s2).padStart(2,'0')}`;
    gc.font = `bold ${W*0.03}px "Share Tech Mono"`;
    gc.textAlign = 'right';
    gc.fillStyle = timeLeft < 60 ? '#ef4444' : 'rgba(255,255,255,0.4)';
    gc.fillText(tStr, W - 12, 26);
  }

  // Game over overlay
  if (over) {
    gc.fillStyle = 'rgba(0,0,0,0.7)'; gc.fillRect(0, 0, W, H);
    gc.textAlign = 'center';
    const total = quizState.total || 36;
    if (found === total) {
      gc.font = `bold ${W*0.07}px "Plus Jakarta Sans", sans-serif`; gc.fillStyle = '#10b981';
      gc.fillText('🎉 All 36!', W/2, H/2 - 16);
    } else {
      gc.font = `bold ${W*0.055}px "Plus Jakarta Sans", sans-serif`; gc.fillStyle = '#fff';
      gc.fillText(`${found} / ${total}`, W/2, H/2 - 16);
      gc.font = `${W*0.035}px "Plus Jakarta Sans", sans-serif`; gc.fillStyle = '#ef4444';
      gc.fillText(`${total - found} missed — shown in red`, W/2, H/2 + 24);
    }
    gc.font = `${W*0.025}px "Plus Jakarta Sans", sans-serif`; gc.fillStyle = '#64748b';
    gc.fillText('Press ↺ to try again', W/2, H/2 + 52);
  }
}

// ─── TOUCH D-PAD ─────────────────────────────────────────
function dpadPress(dir) {
  if (activeGame === 'snake' && snakeState) {
    const d = snakeState.dir;
    if (dir === 'up'    && d.y !== 1)  snakeState.nextDir = {x:0,  y:-1};
    if (dir === 'down'  && d.y !== -1) snakeState.nextDir = {x:0,  y:1};
    if (dir === 'left'  && d.x !== 1)  snakeState.nextDir = {x:-1, y:0};
    if (dir === 'right' && d.x !== -1) snakeState.nextDir = {x:1,  y:0};
  }
  if (activeGame === 'pong' && pongState.keys) {
    if (dir === 'up')   { pongState.keys['w'] = true;  pongState.keys['s'] = false; }
    if (dir === 'down') { pongState.keys['s'] = true;  pongState.keys['w'] = false; }
  }
  if (activeGame === 'flashcards') {
    if (dir === 'left')  nextFlashcard(false);
    if (dir === 'right') nextFlashcard(true);
    if (dir === 'up' || dir === 'down') flipFlashcard();
  }
}
function dpadRelease(dir) {
  if (activeGame === 'pong' && pongState.keys) {
    if (dir === 'up')   pongState.keys['w'] = false;
    if (dir === 'down') pongState.keys['s'] = false;
  }
}

// ─── HIRST PAINTING GENERATOR ───────────────────────────
const HIRST_PALETTES = [
  ['#e63946','#f1faee','#a8dadc','#457b9d','#1d3557','#ffb703','#fb8500'],
  ['#06d6a0','#118ab2','#073b4c','#ffd166','#ef476f','#f78c6b','#83c5be'],
  ['#9b5de5','#f15bb5','#fee440','#00bbf9','#00f5d4','#fb6f92','#ff9f1c'],
  ['#264653','#2a9d8f','#e9c46a','#f4a261','#e76f51','#ffe066','#a7c957'],
  ['#ff006e','#fb5607','#ffbe0b','#8338ec','#3a86ff','#06ffa5','#ff5d8f'],
];

function initHirst() {
  gameTitle.textContent = '🎨 Hirst Painting';
  gameHint.textContent  = 'Press ↺ to generate a new one';
  document.getElementById('scoreLabel').innerHTML = 'Dots: <span id="scoreDisplay">100</span>';
  refreshScoreEl();

  const size = Math.min(520, Math.floor(window.innerWidth - 60));
  gameCanvas.width = size;
  gameCanvas.height = size;

  const palette = HIRST_PALETTES[Math.floor(Math.random() * HIRST_PALETTES.length)];
  const rows = 10, cols = 10;
  const margin = size * 0.08;
  const spacing = (size - margin * 2) / (cols - 1);
  const dotRadius = spacing * 0.32;

  gc.fillStyle = '#f5f1e8';
  gc.fillRect(0, 0, size, size);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = margin + col * spacing;
      const y = margin + row * spacing;
      gc.beginPath();
      gc.arc(x, y, dotRadius, 0, Math.PI * 2);
      gc.fillStyle = palette[Math.floor(Math.random() * palette.length)];
      gc.fill();
    }
  }
  scoreEl.textContent = rows * cols;
}

// ─── FRENCH FLASHCARDS ───────────────────────────────────
const FLASHCARD_WORDS = [
  { fr: 'le bonjour', en: 'hello' },
  { fr: 'le monde', en: 'world' },
  { fr: 'manger', en: 'to eat' },
  { fr: 'boire', en: 'to drink' },
  { fr: 'parler', en: 'to speak' },
  { fr: 'le chat', en: 'cat' },
  { fr: 'le chien', en: 'dog' },
  { fr: 'la maison', en: 'house' },
  { fr: 'le livre', en: 'book' },
  { fr: "l'eau", en: 'water' },
];

let flashcardState = {};

function initFlashcards() {
  gameTitle.textContent = '🗂️ French Flashcards';
  gameHint.textContent  = 'Click card to flip · ← Skip  → Got it!';
  document.getElementById('dpad').style.display = '';

  const W = Math.min(420, Math.floor(window.innerWidth - 60));
  const H = Math.round(W * 0.62);
  gameCanvas.width = W; gameCanvas.height = H;

  flashcardState = {
    deck: [...FLASHCARD_WORDS],
    known: 0,
    total: FLASHCARD_WORDS.length,
    index: 0,
    flipped: false,
  };
  document.getElementById('scoreLabel').innerHTML =
    `Known: <span id="scoreDisplay">0</span> / ${flashcardState.total}`;
  refreshScoreEl();
  drawFlashcard();
}

function drawFlashcard() {
  const f = flashcardState;
  const W = gameCanvas.width, H = gameCanvas.height;
  gc.clearRect(0, 0, W, H);

  if (f.deck.length === 0) {
    gc.fillStyle = '#0d0d1a'; gc.fillRect(0, 0, W, H);
    gc.fillStyle = '#10b981'; gc.textAlign = 'center';
    gc.font = `bold ${W*0.07}px "Plus Jakarta Sans", sans-serif`;
    gc.fillText('🎉 Deck Complete!', W/2, H/2);
    return;
  }

  const card = f.deck[f.index % f.deck.length];
  const isFront = !f.flipped;

  // Card background
  const grad = gc.createLinearGradient(0, 0, W, H);
  if (isFront) { grad.addColorStop(0, '#7c3aed'); grad.addColorStop(1, '#6366f1'); }
  else { grad.addColorStop(0, '#10b981'); grad.addColorStop(1, '#059669'); }
  gc.fillStyle = grad;
  gc.beginPath();
  gc.roundRect(W*0.08, H*0.12, W*0.84, H*0.76, 20);
  gc.fill();

  gc.fillStyle = 'rgba(255,255,255,0.7)';
  gc.font = `${W*0.045}px "Plus Jakarta Sans", sans-serif`;
  gc.textAlign = 'center';
  gc.fillText(isFront ? 'FRENCH' : 'ENGLISH', W/2, H*0.27);

  gc.fillStyle = '#fff';
  gc.font = `bold ${W*0.085}px "Plus Jakarta Sans", sans-serif`;
  gc.fillText(isFront ? card.fr : card.en, W/2, H*0.56);

  gc.fillStyle = 'rgba(255,255,255,0.5)';
  gc.font = `${W*0.032}px "Plus Jakarta Sans", sans-serif`;
  gc.fillText('click to flip', W/2, H*0.78);
}

function flipFlashcard() {
  if (flashcardState.deck.length === 0) return;
  flashcardState.flipped = !flashcardState.flipped;
  drawFlashcard();
}

function nextFlashcard(markKnown) {
  const f = flashcardState;
  if (f.deck.length === 0) return;
  if (markKnown) {
    f.deck.splice(f.index % f.deck.length, 1);
    f.known++;
    scoreEl.textContent = f.known;
  } else {
    f.index++;
  }
  f.flipped = false;
  drawFlashcard();
}

gameCanvas.addEventListener('click', () => {
  if (activeGame === 'flashcards') flipFlashcard();
});

// Escape closes whichever modal is open
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (overlay.classList.contains('open')) closeGame();
  const att = document.getElementById('attendanceOverlay');
  if (att && att.classList.contains('open') && typeof closeAttendance === 'function') closeAttendance();
});

// Footer year
const footerYear = document.getElementById('footerYear');
if (footerYear) footerYear.textContent = new Date().getFullYear();

// Keyboard listeners for pong
document.addEventListener('keydown', e => {
  // Ignore keystrokes typed into form fields (quiz / attendance name input)
  if (e.target instanceof HTMLInputElement) return;
  if (pongState.keys) pongState.keys[e.key] = true;
  // Prevent page scroll when playing, but allow spacebar in quiz
  if (['ArrowUp','ArrowDown'].includes(e.key) && activeGame) e.preventDefault();
  if (e.key === ' ' && (activeGame === 'snake' || activeGame === 'pong' || activeGame === 'flashcards')) e.preventDefault();
  // Snake direction
  if (activeGame === 'snake' && snakeState) {
    const d = snakeState.dir;
    if ((e.key==='ArrowUp'||e.key==='w'||e.key==='W')    && d.y!==1)  snakeState.nextDir={x:0,y:-1};
    if ((e.key==='ArrowDown'||e.key==='s'||e.key==='S')  && d.y!==-1) snakeState.nextDir={x:0,y:1};
    if ((e.key==='ArrowLeft'||e.key==='a'||e.key==='A')  && d.x!==1)  snakeState.nextDir={x:-1,y:0};
    if ((e.key==='ArrowRight'||e.key==='d'||e.key==='D') && d.x!==-1) snakeState.nextDir={x:1,y:0};
  }
  // Flashcard navigation
  if (activeGame === 'flashcards') {
    if (e.key === 'ArrowLeft')  nextFlashcard(false);
    if (e.key === 'ArrowRight') nextFlashcard(true);
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') flipFlashcard();
  }
});
document.addEventListener('keyup', e => {
  if (pongState.keys) pongState.keys[e.key] = false;
});

// ===== CARD TILT (subtle) =====
cards.forEach(card => {
  card.addEventListener('mousemove', e => {
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `translateY(-4px) rotateX(${-y * 4}deg) rotateY(${x * 4}deg)`;
  });
  card.addEventListener('mouseleave', () => {
    card.style.transform = '';
  });
});

// ===== UI THEME TOGGLE (Tactile <-> Cyberpunk) =====
(function initThemeToggle() {
  const toggleBtn = document.getElementById('themeToggle');
  const toggleLabel = document.getElementById('themeToggleLabel');
  if (!toggleBtn) return;

  function applyTheme(theme) {
    const isTactile = theme === 'tactile';
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('portfolio-theme', theme);
    toggleBtn.setAttribute('aria-checked', String(isTactile));
    if (toggleLabel) {
      toggleLabel.textContent = isTactile ? 'Tactile UI' : 'Cyber UI';
    }
    restoreBodyCursor();
  }

  const initial = document.documentElement.getAttribute('data-theme') || 'tactile';
  applyTheme(initial);

  toggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'tactile';
    applyTheme(current === 'tactile' ? 'cyberpunk' : 'tactile');
  });
})();
