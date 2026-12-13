import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const stage = document.querySelector('.stage');
const canvas = document.getElementById('c3d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function fallback() {
  stage.classList.add('no3d');
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { fallback(); }

if (renderer) build();

function build() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.set(0, 0.95, 11);
  camera.lookAt(0, 0.75, 0);

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-4, 7, 6);
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d4cf, 0.6));

  // ---------- materials ----------
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xF0600C, roughness: 0.42, metalness: 0.25, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const paintDark = new THREE.MeshPhysicalMaterial({ color: 0xC94D06, roughness: 0.5, metalness: 0.3 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.32, metalness: 1 });
  const castMat = new THREE.MeshStandardMaterial({ color: 0x2a2b2d, roughness: 0.6, metalness: 0.6 });

  // dimensions (20 ft container, scaled)
  const L = 3.03, H = 1.3, Wd = 1.22;

  // corrugated panel: ridges along x, extruded along y, ridges protrude to +z
  function corrugated(len, h, pitch, depth, thick) {
    const s = new THREE.Shape();
    const n = Math.round(len / pitch), p = len / n;
    const outer = [];
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + i * p;
      outer.push([x, 0], [x + p * 0.32, 0], [x + p * 0.47, -depth], [x + p * 0.85, -depth], [x + p, 0]);
    }
    s.moveTo(outer[0][0], outer[0][1]);
    outer.forEach(([x, y]) => s.lineTo(x, y));
    for (let i = outer.length - 1; i >= 0; i--) s.lineTo(outer[i][0], outer[i][1] - thick);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 1 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -h / 2, 0);
    g.computeVertexNormals();
    return g;
  }

  const box = new THREE.Group();
  const D = 0.02;
  // long sides
  const sideG = corrugated(L - 0.12, H - 0.14, 0.085, D, 0.008);
  const s1 = new THREE.Mesh(sideG, paint); s1.position.z = Wd / 2 - 0.004; box.add(s1);
  const s2 = new THREE.Mesh(sideG, paint); s2.rotation.y = Math.PI; s2.position.z = -Wd / 2 + 0.004; box.add(s2);
  // front end
  const endG = corrugated(Wd - 0.12, H - 0.14, 0.1, D, 0.008);
  const e1 = new THREE.Mesh(endG, paint); e1.rotation.y = -Math.PI / 2; e1.position.x = -L / 2 + 0.004; box.add(e1);
  // doors
  const doorG = corrugated(Wd / 2 - 0.07, H - 0.16, 0.11, 0.012, 0.008);
  [-1, 1].forEach(sz => {
    const d = new THREE.Mesh(doorG, paint); d.rotation.y = Math.PI / 2; d.position.set(L / 2 - 0.004, 0, sz * (Wd / 4 - 0.01)); box.add(d);
  });
  // roof
  const roofG = corrugated(L - 0.1, Wd - 0.1, 0.16, 0.008, 0.006);
  const roof = new THREE.Mesh(roofG, paint); roof.rotation.x = -Math.PI / 2; roof.position.y = H / 2 - 0.035; box.add(roof);
  // inner core so nothing looks hollow
  const core = new THREE.Mesh(new THREE.BoxGeometry(L - 0.14, H - 0.12, Wd - 0.08), paintDark); box.add(core);

  // frame: posts and rails
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); box.add(m); return m; };
  const post = new THREE.BoxGeometry(0.09, H, 0.09);
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => add(post, paintDark, a * (L / 2 - 0.045), 0, b * (Wd / 2 - 0.045)));
  const railL = new THREE.BoxGeometry(L, 0.08, 0.07), railW = new THREE.BoxGeometry(0.07, 0.08, Wd);
  [-1, 1].forEach(v => {
    [-1, 1].forEach(b => add(railL, paintDark, 0, v * (H / 2 - 0.04), b * (Wd / 2 - 0.035)));
    [-1, 1].forEach(a => add(railW, paintDark, a * (L / 2 - 0.035), v * (H / 2 - 0.04), 0));
  });
  // corner castings
  const cast = new THREE.BoxGeometry(0.12, 0.1, 0.12);
  const corners = [];
  [-1, 1].forEach(a => [-1, 1].forEach(b => [-1, 1].forEach(v => {
    const c = add(cast, castMat, a * (L / 2 - 0.05), v * (H / 2 - 0.045), b * (Wd / 2 - 0.05));
    if (v === 1) corners.push(c);
  })));
  // door lock rods + handles
  const rod = new THREE.CylinderGeometry(0.011, 0.011, H - 0.12, 10);
  const handle = new THREE.BoxGeometry(0.03, 0.16, 0.025);
  [-0.4, -0.13, 0.13, 0.4].forEach(t => {
    add(rod, steel, L / 2 + 0.022, 0, t * Wd);
    add(handle, steel, L / 2 + 0.04, -0.08, t * Wd + 0.035);
  });

  // logo + markings (canvas texture)
  function decal(draw, w, h, pw, ph) {
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const x = c.getContext('2d'); draw(x, pw, ph);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2 }));
  }
  const drawLogo = (x, pw, ph, col) => {
    const sc = Math.min(pw / 270, ph / 60);
    x.save(); x.translate((pw - 260 * sc) / 2, (ph - 51 * sc) / 2); x.scale(sc, sc);
    x.lineWidth = 10.57; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = col;
    x.stroke(new Path2D('M5.3 45.4V5.3l22.2 26.4L49.7 5.3v40.1M176.5 5.3l16.9 40.1 16.9-40.1M254.7 5.3h-29.6v40.1h29.6M225.1 25.4h23.3'));
    const rr = new Path2D(); rr.roundRect(63.4, 5.3, 59.2, 40.2, 12.7); rr.roundRect(103.6, 5.3, 59.2, 40.2, 12.7); x.stroke(rr);
    x.restore();
  };
  const logo = decal((x, w, h) => drawLogo(x, w, h, '#ffffff'), 1.7, 0.36, 1024, 216);
  logo.position.set(-0.1, 0.08, Wd / 2 + 0.021); box.add(logo);
  const logo2 = logo.clone(); logo2.rotation.y = Math.PI; logo2.position.z = -Wd / 2 - 0.021; box.add(logo2);
  const mark = decal((x, w, h) => {
    x.fillStyle = '#fff'; x.font = '600 58px Poppins, Arial, sans-serif'; x.fillText('MVEU 204551 2', 10, 70);
    x.font = '500 40px Poppins, Arial, sans-serif'; x.fillText('22G1   MAX GROSS 30,480 KG', 10, 130);
  }, 0.62, 0.17, 760, 150);
  mark.rotation.y = Math.PI / 2; mark.position.set(L / 2 + 0.03, 0.42, 0.24); box.add(mark);
  const mark2 = decal((x) => { x.fillStyle = '#fff'; x.font = '600 52px Poppins, Arial, sans-serif'; x.fillText('MVEU 204551 2', 6, 60); }, 0.5, 0.08, 640, 90);
  mark2.position.set(L / 2 - 0.42, H / 2 - 0.15, Wd / 2 + 0.022); box.add(mark2);

  // tilt the box like it's being swung into place
  box.rotation.set(0.05, 0, -0.09);

  // ---------- chains ----------
  const rig = new THREE.Group();
  rig.add(box);
  box.updateMatrixWorld(true);
  const ringY = H / 2 + 1.55;
  const ringPos = new THREE.Vector3(0.05, ringY, 0);
  const linkGeo = new THREE.TorusGeometry(0.03, 0.009, 8, 18); linkGeo.scale(1, 1.75, 1);
  const segments = [];
  corners.forEach(c => { const p = new THREE.Vector3(); c.getWorldPosition(p); p.y += 0.05; segments.push([p, ringPos]); });
  segments.push([ringPos.clone().add(new THREE.Vector3(0, 0.08, 0)), new THREE.Vector3(0.05, 14, 0)]);
  const pitch = 0.08;
  let count = 0; segments.forEach(([a, b]) => count += Math.ceil(a.distanceTo(b) / pitch));
  const links = new THREE.InstancedMesh(linkGeo, steel, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  let k = 0;
  segments.forEach(([a, b]) => {
    const dir = b.clone().sub(a); const len = dir.length(); dir.normalize();
    const n = Math.ceil(len / pitch);
    q.setFromUnitVectors(up, dir);
    for (let i = 0; i < n; i++) {
      const pos = a.clone().addScaledVector(dir, (i + 0.5) * len / n);
      q2.setFromAxisAngle(dir, i % 2 ? Math.PI / 2 : 0).multiply(q);
      m4.compose(pos, q2, one); links.setMatrixAt(k++, m4);
    }
  });
  rig.add(links);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 12, 32), steel);
  ring.position.copy(ringPos); rig.add(ring);
  // spreader hook block
  const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.22, 16), new THREE.MeshStandardMaterial({ color: 0xFFB000, roughness: 0.5, metalness: 0.3 }));
  hook.position.set(0.05, ringY + 0.35, 0); rig.add(hook);

  // pendulum pivot high above the frame
  const pivotY = 9;
  const pivot = new THREE.Group(); pivot.position.y = pivotY; rig.position.y = -pivotY;
  pivot.add(rig); scene.add(pivot);

  // ground shadow
  const sc = document.createElement('canvas'); sc.width = sc.height = 256;
  const sx = sc.getContext('2d'); const gr = sx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(40,30,20,.55)'); gr.addColorStop(0.5, 'rgba(40,30,20,.18)'); gr.addColorStop(1, 'rgba(40,30,20,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 256, 256);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.75; scene.add(shadow);

  // ---------- size ----------
  function size() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the container a steady size across widths
    camera.position.z = w / h < 0.9 ? 14 : 11;
    camera.updateProjectionMatrix();
    wake();
  }

  // ---------- motion ----------
  const st = { drop: reduce ? 0 : 7, dropV: 0, swing: 0, swingV: 0, lastY: scrollY, lift: 0, yaw: -0.62, dYaw: 0, dLift: 0 };
  let drag = null;
  let running = false, idle = 0, last = performance.now();
  function wake() { idle = 0; if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    const y = scrollY; const dy = y - st.lastY; st.lastY = y;
    // drop-in spring (overshoots once, then settles)
    const a = -38 * st.drop - 6.5 * st.dropV; st.dropV += a * dt; st.drop += st.dropV * dt;
    // swing: kicked by the landing and by scroll speed, damped back to rest
    if (!reduce) st.swingV += dy * 0.00022;
    const sa = -5.5 * st.swing - 1.1 * st.swingV - st.dropV * 0.02; st.swingV += sa * dt; st.swing += st.swingV * dt;
    // scroll: lift up and turn slowly
    const tLift = Math.min(y, 1200) * 0.0022, tYaw = -0.62 + Math.min(y, 1200) * 0.0011;
    st.lift += (tLift - st.lift) * Math.min(1, dt * 6);
    st.yaw += (tYaw - st.yaw) * Math.min(1, dt * 6);

    if (!drag) { st.dYaw += -st.dYaw * Math.min(1, dt * 1.6); st.dLift += -st.dLift * Math.min(1, dt * 2.2); }
    st.swing = Math.max(-0.38, Math.min(0.38, st.swing));
    pivot.position.y = pivotY + st.drop + st.lift + st.dLift;
    pivot.rotation.z = st.swing;
    pivot.rotation.x = st.swing * 0.35;
    pivot.rotation.y = st.yaw + st.dYaw;
    const h = Math.max(0, st.drop + st.lift);
    shadow.material.opacity = Math.max(0, 0.9 - h * 0.25);
    shadow.scale.setScalar(1 + h * 0.12);

    renderer.render(scene, camera);
    const moving = !!drag || Math.abs(st.dropV) + Math.abs(st.swingV) + Math.abs(dy) + Math.abs(tLift - st.lift) + Math.abs(st.dYaw) + Math.abs(st.dLift) > 0.0004 || Math.abs(st.drop) > 0.001;
    idle = moving ? 0 : idle + 1;
    if (idle < 30) requestAnimationFrame(tick); else running = false;
  }
  // Drag: grab the container and fling it; it swings on its chains and settles
  canvas.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId);
    stage.classList.add('dragged'); wake();
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    st.swingV += dx * 0.0022;
    st.dYaw = Math.max(-1.2, Math.min(1.2, st.dYaw + dx * 0.004));
    if (e.pointerType === 'mouse') st.dLift = Math.max(-0.8, Math.min(0.8, st.dLift - dy * 0.006));
    wake();
  });
  const end = e => { if (drag && (!e || e.pointerId === drag.id)) { drag = null; wake(); } };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('lostpointercapture', end);

  addEventListener('resize', size);
  addEventListener('scroll', wake, { passive: true });
  size();
  stage.classList.add('ready');
  window.__heroWake = wake;
}
