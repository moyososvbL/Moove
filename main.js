(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Missing photos: keep the grey placeholder, hide the broken image
  document.querySelectorAll('img').forEach(img => {
    const hide = () => { img.style.visibility = 'hidden'; };
    if (img.complete && img.naturalWidth === 0 && img.src) hide();
    img.addEventListener('error', hide);
  });

  // Nav
  const nav = document.getElementById('nav');
  let lastY = 0;
  const onScroll = y => {
    nav.classList.toggle('scrolled', y > 10);
    nav.classList.toggle('hide', y > lastY && y > 400);
    lastY = y;
  };

  // Ship video: plays once when it comes into view, then holds the last frame
  const ship = document.querySelector('.ship-video');
  if (ship) {
    ship.addEventListener('error', () => { ship.removeAttribute('src'); ship.load(); });
    if (!reduce) new IntersectionObserver((es, ob) => es.forEach(e => {
      if (e.isIntersecting) { ship.play().catch(() => {}); ob.disconnect(); }
    }), { threshold: 0.4 }).observe(ship);
  }

  /* ---------- Globe ---------- */
  const canvas = document.getElementById('globe');
  const ctx = canvas.getContext('2d');
  const labelsEl = document.getElementById('hub-labels');
  const D = Math.PI / 180;
  const LAND = window.LAND_DOTS || [];
  const hubs = [
    { c: 'LOS', n: 'Lagos', s: 'Headquarters', ll: [3.4, 6.5], hq: true },
    { c: 'LHR', n: 'London', s: 'Air · 6 h', ll: [-0.1, 51.5] },
    { c: 'DXB', n: 'Dubai', s: 'Air · 7 h', ll: [55.3, 25.2] },
    { c: 'BOM', n: 'Mumbai', s: 'Sea · 18 days', ll: [72.9, 19.1] },
    { c: 'SHA', n: 'Shanghai', s: 'Sea · 28 days', ll: [121.5, 31.2] },
    { c: 'JFK', n: 'New York', s: 'Air · 11 h', ll: [-74, 40.7] },
    { c: 'GRU', n: 'São Paulo', s: 'Sea · 14 days', ll: [-46.6, -23.5] },
    { c: 'JNB', n: 'Johannesburg', s: 'Road · 6 days', ll: [28, -26.2] }
  ];
  hubs.forEach(h => {
    const el = document.createElement('div');
    el.className = 'hub' + (h.hq ? ' hq' : '') + (h.c === 'BOM' || h.c === 'SHA' ? ' hide-m' : '');
    el.innerHTML = `<b>${h.c}</b><span><small>${h.n}</small><small>${h.s}</small></span>`;
    labelsEl.appendChild(el);
    h.el = el;
  });
  const state = { lon0: 30, lat0: -2, arcs: hubs.map(() => 0) };
  let W, H, R, cx, cy, dpr;

  const vec = (lon, lat) => [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)];
  const toLL = v => [Math.atan2(v[1], v[0]) / D, Math.asin(Math.max(-1, Math.min(1, v[2]))) / D];
  function project(lon, lat, k = 1) {
    const l0 = state.lon0 * D, p0 = state.lat0 * D, l = lon * D, p = lat * D;
    const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l - l0);
    const x = k * R * Math.cos(p) * Math.sin(l - l0);
    const y = k * R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l - l0));
    return { x: cx + x, y: cy - y, z: cosc };
  }
  // great-circle points from a to b, lifted in the middle
  function arcPts(a, b, n = 64) {
    const va = vec(...a), vb = vec(...b);
    const om = Math.acos(Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
    const lift = 0.06 + om * 0.09;
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, s1 = Math.sin((1 - t) * om) / Math.sin(om), s2 = Math.sin(t * om) / Math.sin(om);
      const v = [va[0] * s1 + vb[0] * s2, va[1] * s1 + vb[1] * s2, va[2] * s1 + vb[2] * s2];
      out.push({ ll: toLL(v), k: 1 + lift * Math.sin(Math.PI * t) });
    }
    return out;
  }
  const arcs = hubs.slice(1).map(h => arcPts(hubs[0].ll, h.ll));

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    R = Math.min(W * 0.38, H * 0.55);
    cx = W / 2; cy = H * 0.04 + R;
    draw();
  }

  let queued = false;
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };

  function draw() {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // sphere
    // soft atmosphere halo
    const halo = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.12);
    halo.addColorStop(0, 'rgba(255,255,255,.9)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2); ctx.fill();
    // shaded body: lit from the upper left, darker towards the rim
    const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.45, R * 0.05, cx, cy, R);
    body.addColorStop(0, '#FFFFFF'); body.addColorStop(0.45, '#F1F2EF'); body.addColorStop(0.8, '#D9DBD7'); body.addColorStop(1, '#B9BCB8');
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fillStyle = body; ctx.fill();
    const rim = ctx.createRadialGradient(cx, cy, R * 0.82, cx, cy, R);
    rim.addColorStop(0, 'rgba(60,62,66,0)'); rim.addColorStop(1, 'rgba(60,62,66,.22)');
    ctx.fillStyle = rim; ctx.fill();
    // land dots
    const r = Math.max(1, R / 380);
    for (let i = 0; i < LAND.length; i += 2) {
      const p = project(LAND[i], LAND[i + 1]);
      if (p.z <= 0.02 || p.y > H + 4) continue;
      ctx.globalAlpha = 0.3 + 0.7 * p.z;
      ctx.fillStyle = p.z > 0.55 ? '#6F7377' : '#8B8F93';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * (0.6 + 0.4 * p.z), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // arcs
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#FF6B00'; ctx.lineCap = 'round';
    arcs.forEach((pts, ai) => {
      const prog = state.arcs[ai + 1];
      if (prog <= 0) return;
      const last = Math.floor(prog * (pts.length - 1));
      ctx.beginPath(); let pen = false; let head = null;
      for (let i = 0; i <= last; i++) {
        const q = pts[i], p = project(q.ll[0], q.ll[1], q.k);
        if (p.z > -0.05) { pen ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); pen = true; head = p; } else pen = false;
      }
      ctx.stroke();
      if (head && prog < 1) { ctx.fillStyle = '#FF6B00'; ctx.beginPath(); ctx.arc(head.x, head.y, 3.5, 0, Math.PI * 2); ctx.fill(); }
    });
    // hubs + labels
    hubs.forEach((h, i) => {
      const p = project(h.ll[0], h.ll[1]);
      const vis = p.z > 0.12 && p.y < H - 30 && (i === 0 || state.arcs[i] > 0.98);
      if (p.z > 0.02) {
        ctx.fillStyle = h.hq ? '#000' : '#FF6B00';
        ctx.beginPath(); ctx.arc(p.x, p.y, h.hq ? 4 : 3, 0, Math.PI * 2); ctx.fill();

      }
      h.el.style.opacity = vis ? 1 : 0;
      h.el.style.transform = `translate(${p.x - h.el.offsetWidth / 2}px, ${p.y - h.el.offsetHeight - 16}px)`;
    });
  }
  addEventListener('resize', size);
  size();

  /* ---------- Motion ---------- */
  if (!window.gsap || reduce) {
    state.arcs = hubs.map(() => 1); state.lon0 = 15; draw();
    addEventListener('scroll', () => onScroll(scrollY), { passive: true });
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const isTouch = matchMedia('(pointer: coarse)').matches;

  const lenis = new Lenis({ lerp: 0.1, syncTouch: false });
  lenis.on('scroll', e => { ScrollTrigger.update(); onScroll(e.scroll); });
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length > 1 && document.querySelector(id)) { e.preventDefault(); lenis.scrollTo(id, { offset: -72 }); }
  }));

  // Hero entrance (the container drops in from hero3d.js)
  const intro = gsap.timeline({ defaults: { ease: 'expo.out' } });
  intro.from('.hero-title .line>span', { yPercent: 110, duration: 1.2, stagger: 0.1 })
    .from('.live, .lede, .track, .or', { opacity: 0, y: 16, duration: 0.9, stagger: 0.06 }, 0.3)
    .from('.bx', { y: 60, opacity: 0, duration: 1.1, stagger: 0.07 }, 0.8)
    .add(() => document.querySelectorAll('[data-count]').forEach(el => {
      const end = +el.dataset.count, suf = el.dataset.suffix || '', o = { v: 0 };
      gsap.to(o, { v: end, duration: 1.4, ease: 'power2.out', onUpdate: () => el.textContent = Math.round(o.v) + suf });
    }), 1.2);

  // Parallax inside framed photos
  document.querySelectorAll('.par').forEach(img => {
    gsap.fromTo(img, { yPercent: -(+img.dataset.speed || 8) }, { yPercent: +img.dataset.speed || 8, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // Globe: rotate with scroll, arcs draw once
  gsap.to(state, { lon0: -22, ease: 'none', onUpdate: request, scrollTrigger: { trigger: '.network', start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
  ScrollTrigger.create({
    trigger: '.globe-wrap', start: 'top 70%', once: true,
    onEnter: () => {
      state.arcs[0] = 1;
      hubs.slice(1).forEach((h, i) => gsap.to(state.arcs, { [i + 1]: 1, duration: 1.6, delay: i * 0.18, ease: 'power2.inOut', onUpdate: request }));
    }
  });

  // Map zoom: scroll drives the video and the overlay
  // Map frames: an image sequence drawn on canvas (works on every phone and host)
  const zCan = document.getElementById('zmap'), zCtx = zCan.getContext('2d');
  const ZN = 92, zDir = innerWidth < 760 ? 'm' : 'd', zImgs = new Array(ZN);
  let zFrame = 0;
  const zPath = i => `assets/map/${zDir}/${String(i + 1).padStart(3, '0')}.jpg`;
  function zSize() { const r = Math.min(devicePixelRatio || 1, 2); zCan.width = zCan.clientWidth * r; zCan.height = zCan.clientHeight * r; zDraw(); }
  function zNearest(i) { for (let d = 0; d < ZN; d++) { if (zImgs[i - d] && zImgs[i - d].complete && zImgs[i - d].naturalWidth) return zImgs[i - d]; if (zImgs[i + d] && zImgs[i + d].complete && zImgs[i + d].naturalWidth) return zImgs[i + d]; } return null; }
  function zDraw() {
    const im = zNearest(zFrame); if (!im) return;
    const W = zCan.width, H = zCan.height, s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    zCtx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  }
  function zLoad(i) { const im = new Image(); im.decoding = 'async'; im.onload = () => { if (Math.abs(i - zFrame) < 3) zDraw(); }; im.src = zPath(i); zImgs[i] = im; }
  zLoad(0);
  // load the rest once the section is near
  ScrollTrigger.create({ trigger: '.zoom', start: 'top 250%', once: true, onEnter: () => { for (let i = 1; i < ZN; i++) setTimeout(() => zLoad(i), i * 12); } });
  addEventListener('resize', zSize);
  requestAnimationFrame(zSize);
  const zName = document.getElementById('zName'), zLL = document.getElementById('zLL'), zAlt = document.getElementById('zAlt');
  const stages = [[0, 'AFRICA'], [0.22, 'WEST AFRICA'], [0.45, 'NIGERIA'], [0.66, 'LAGOS'], [0.86, 'LEKKI PHASE 1']];
  const cells = [[[50, 19, 27, 16], [77, 35, 23, 19]], [[22, 35, 28, 19], [50, 54, 27, 8]], [[50, 35, 27, 19], [77, 54, 23, 8]], [[22, 54, 28, 8], [50, 62, 27, 6]], [[50, 54, 27, 8], [22, 62, 28, 6]]];
  const dms = (v, pos, neg) => { const a = Math.abs(v), d = Math.floor(a), mf = (a - d) * 60, m = Math.floor(mf), s = (mf - m) * 60; return `${d}° ${String(m).padStart(2, '0')}′ ${s.toFixed(1).padStart(4, '0')}″ ${v >= 0 ? pos : neg}`; };
  let zStage = -1;
  const zc = document.querySelectorAll('.z-cell');
  function zoomUpdate(p) {
    const f = Math.min(ZN - 1, Math.round(p * (ZN - 1))); if (f !== zFrame) { zFrame = f; zDraw(); }
    const e = 1 - Math.pow(1 - p, 2);
    const lat = 8.7811 + (6.4478 - 8.7811) * e, lon = 1.0 + (3.4723 - 1.0) * e;
    zLL.textContent = `${dms(lat, 'N', 'S')} / ${dms(lon, 'E', 'W')}`;
    const alt = 12000 * Math.pow(0.4 / 12000, p), zoom = 12000 / alt;
    zAlt.textContent = `ALT ${alt >= 10 ? Math.round(alt).toLocaleString('en-GB') + ' KM' : alt.toFixed(1) + ' KM'} · ZOOM ${zoom < 100 ? zoom.toFixed(1) : Math.round(zoom).toLocaleString('en-GB')}×`;
    let si = 0; stages.forEach(([s], i) => { if (p >= s) si = i; });
    if (si !== zStage) {
      zStage = si; zName.textContent = stages[si][1];
      gsap.fromTo(zName, { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.5 });
      cells[si].forEach(([l, t, w, h], k) => Object.assign(zc[k].style, { left: l + '%', top: t + '%', width: w + '%', height: h + '%' }));
    }
    gsap.set('.z-title', { opacity: Math.max(0, 1 - p * 7), y: -p * 160 });
    gsap.set('.z-card', { opacity: Math.max(0, (p - 0.88) * 10), y: (1 - Math.min(1, Math.max(0, (p - 0.88) * 10))) * 16 });
  }
  ScrollTrigger.create({ trigger: '.zoom', start: 'top top', end: () => '+=' + Math.round(innerHeight * (isTouch ? 2.6 : 3.2)), pin: '.zoom-pin', pinSpacing: true, anticipatePin: 1, scrub: isTouch ? 0.3 : true, invalidateOnRefresh: true, onUpdate: s => zoomUpdate(s.progress) });
  zoomUpdate(0);

  const mm = gsap.matchMedia();
  mm.add('(min-width: 761px)', () => {
    // Services: pinned, truck drives through, cards slide
    const track = document.querySelector('.svc-track');
    const dist = () => Math.max(0, track.scrollWidth - innerWidth + 80);
    const tl = gsap.timeline({ scrollTrigger: { trigger: '.services', start: 'top top', end: () => '+=' + (dist() + innerHeight * 0.9), pin: '.svc-pin', scrub: 0.8, invalidateOnRefresh: true } });
    tl.fromTo('.truck', { x: () => -document.querySelector('.truck').offsetWidth }, { x: () => innerWidth * 1.05, ease: 'none', duration: 1 }, 0)
      .fromTo('.giant', { xPercent: 8 }, { xPercent: -40, ease: 'none', duration: 1 }, 0)
      .to(track, { x: () => -dist(), ease: 'none', duration: 0.85 }, 0.15);

    // Container lowers into frame and settles
    gsap.fromTo('.lift-word', { xPercent: -46 }, { xPercent: -54, ease: 'none', scrollTrigger: { trigger: '.lift', start: 'top bottom', end: 'bottom top', scrub: true } });

    // Bento: vehicles drift sideways as the cards pass
      document.querySelectorAll('[data-px]').forEach(el => gsap.fromTo(el, { xPercent: +el.dataset.px }, { xPercent: -(+el.dataset.px) * 0.4, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
      // Photos inside cards move slower than the card
      document.querySelectorAll('[data-py]').forEach(el => gsap.fromTo(el, { yPercent: -(+el.dataset.py) }, { yPercent: +el.dataset.py, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
    // Plane flies across the network section
    gsap.fromTo('.flyer', { x: () => -innerWidth * 0.25, y: 140, rotation: -4 }, { x: () => innerWidth * 1.05, y: -60, rotation: -9, ease: 'none', scrollTrigger: { trigger: '.network', start: 'top 80%', end: 'bottom 20%', scrub: 0.6 } });
    // Section headings and cards rise at different speeds
    gsap.utils.toArray('.sec-head .h2, .about-grid .h2, .net-head .h2').forEach(el => gsap.from(el, { y: 70, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 55%', scrub: true } }));
    gsap.utils.toArray('.cat').forEach((el, i) => gsap.from(el, { y: 80 + (i % 2) * 60, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 60%', scrub: true } }));
    gsap.utils.toArray('.cat img').forEach(el => gsap.from(el, { xPercent: 18, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'center center', scrub: true } }));
    gsap.utils.toArray('.ind, .story, .steps li').forEach((el, i) => gsap.from(el, { y: 60 + (i % 3) * 40, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'top 65%', scrub: true } }));
    gsap.fromTo('.about-photo', { scale: 0.9 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.about-photo', start: 'top bottom', end: 'center center', scrub: true } });
    gsap.fromTo('.round-btn', { y: 120 }, { y: -40, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.rings li', { y: 80, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.lift', start: 'top bottom', end: 'center center', scrub: true } });
    gsap.from('.end-cta h2', { scale: 0.9, opacity: 0.3, ease: 'none', scrollTrigger: { trigger: '.end-cta', start: 'top bottom', end: 'center center', scrub: true } });
    // Footer wordmark rises
    gsap.from('.foot-word', { yPercent: 30, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
