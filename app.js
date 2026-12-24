import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { REGIONS } from './regions.js';
const $ = id => document.getElementById(id), canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe0e2');
const camera = new THREE.PerspectiveCamera(35, 1, .02, 40);
const orbit = new OrbitControls(camera, canvas);
Object.assign(orbit, { enableDamping: true, minDistance: .35, maxDistance: 6, maxPolarAngle: 1.62, zoomToCursor: true });
scene.add(new THREE.HemisphereLight('#ffffff', '#c9a585', 1.9));
const sun = new THREE.DirectionalLight('#fff4e4', 1.7); sun.position.set(1.8, 3, 2.6); scene.add(sun);
const rim = new THREE.DirectionalLight('#dff3ff', .9); rim.position.set(-2, 2, -2.5); scene.add(rim);

// ---- phòng học, đơn vị mét
const mat = c => new THREE.MeshLambertMaterial({ color: c });
const box = (w, h, d, c, x, y, z, parent = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c) : c); m.position.set(x, y, z); parent.add(m); return m; };
{
  const inside = c => new THREE.MeshLambertMaterial({ color: c, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(8, 3.2, 8), ['#a9d3d6', '#a9d3d6', '#f4fafa', '#dba06b', '#bfe0e2', '#bfe0e2'].map(inside));
  room.position.set(0, 1.6 - .08, 0); scene.add(room);
  const g = new THREE.CylinderGeometry(.62, .66, .08, 48), base = new THREE.Mesh(g, mat('#1c7c86')); base.position.y = -.04; scene.add(base);
  const paint = (w, h, draw) => { const k = document.createElement('canvas'); k.width = w; k.height = h; draw(k.getContext('2d')); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: t }); };
  box(3.4, 1.5, .05, '#a8623a', 0, 1.65, -3.96); box(3.26, 1.38, .05, '#0f4c5c', 0, 1.65, -3.95);
  for (const z of [-1.8, 1.2]) { box(.05, 1.3, 1.8, '#ffffff', -3.97, 1.6, z); box(.05, 1.14, .8, '#8fd3e8', -3.95, 1.6, z - .43); box(.05, 1.14, .8, '#8fd3e8', -3.95, 1.6, z + .43); }
  box(.06, 2.1, .95, '#a8623a', 3.96, .97, 2.2); box(.08, .05, .12, '#ffd45e', 3.92, .95, 1.85);
  for (const [x, z] of [[-2.6, 2.6], [2.4, 2.8], [-2.8, -.2], [2.7, -.6]]) {
    box(1.1, .04, .5, '#f0c48f', x, .66, z); for (const s of [-1, 1]) box(.04, .72, .44, '#0f4c5c', x + s * .5, .3, z);
    box(.4, .04, .38, '#f4b93a', x, .38, z + .5); for (const s of [-1, 1]) box(.03, .44, .34, '#0f4c5c', x + s * .17, .15, z + .5);
  }
  // thước đo chiều cao, chia 10 cm
  const ruler = paint(128, 2048, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 2048); x.fillStyle = '#12333c'; for (let i = 0; i <= 17; i++) { const y = 2048 - i * 2048 / 17.6; x.fillRect(0, y - 3, i % 5 ? 38 : 70, 6); if (i && i % 5 === 0) { x.font = '600 40px "Be Vietnam Pro",sans-serif'; x.fillText((i / 10).toFixed(1).replace('.', ','), 22, y + 50); } } });
  for (const s of [1, -1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(.11, 1.76), ruler); r.position.set(-.47, .88, -.3 - (s < 0 ? .004 : 0)); if (s < 0) r.rotation.y = Math.PI; scene.add(r); }
}

// ---- cơ thể. Mỗi lớp là một nhóm; hiện mới có lớp da.
const layers = { skin: new THREE.Group() }; scene.add(layers.skin);
const SKIN = new THREE.Color('#e3b193'), PICK = new THREE.Color('#1f9bd1'), GOOD = new THREE.Color('#3aa655'), HOVER = [];
let body, faceReg, faceSide, names, picked = null, showMap = false, dirty = true;
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const tint = i => HOVER[i] ??= new THREE.Color().setHSL((i * .381966) % 1, .5, .62 + (i % 3) * .07);
async function load() {
  const d = await (await fetch('data/body.json')).json(); names = d.names;
  const p = new Uint16Array(bytes(d.pos)), idx = new Uint32Array(bytes(d.idx)); faceReg = new Uint8Array(bytes(d.reg));
  const n = p.length / 3, pos = new Float32Array(p.length), S = d.max.map((m, i) => (m - d.min[i]) / 65535);
  for (let i = 0; i < n; i++) { // mm, z lên trên -> mét, y lên trên, mặt hướng +z
    pos[i * 3] = (p[i * 3] * S[0] + d.min[0]) / 1000; pos[i * 3 + 1] = p[i * 3 + 2] * S[2] / 1000; pos[i * 3 + 2] = -(p[i * 3 + 1] * S[1] + d.min[1] + 90) / 1000;
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); g = g.toNonIndexed();
  const P = g.attributes.position.array; faceSide = new Int8Array(faceReg.length);
  for (let f = 0; f < faceReg.length; f++) faceSide[f] = P[f * 9] + P[f * 9 + 3] + P[f * 9 + 6] > 0 ? 1 : -1;
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(P.length), 3, true));
  body = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide })); layers.skin.add(body);
  for (const x of [.0273, -.0286]) { // nhãn cầu, vị trí và cỡ theo bộ dữ liệu
    const e = new THREE.Mesh(new THREE.SphereGeometry(.0155, 24, 16), new THREE.MeshStandardMaterial({ color: '#f7f4ee', roughness: .25 })), k = new THREE.Mesh(new THREE.SphereGeometry(.0158, 24, 12, 0, 7, 0, .4), new THREE.MeshStandardMaterial({ color: '#3b2a20', roughness: .2 }));
    k.rotation.x = Math.PI / 2; e.add(k); e.position.set(x, 1.5273 + .0135, .0681); layers.skin.add(e);
  }
  paintBody(); view('front', true); idle(); buildList();
}
const MID = new Set(['nasalis', 'oralis', 'mentalis', 'frontalis', 'occipitalis', 'colli_ant', 'colli_post', 'presternalis', 'epigastrica', 'umbilicalis', 'hypogastrica', 'urogenitalis', 'vertebralis', 'sacralis', 'suprahyoidea']);
function paintBody() {
  const A = body.geometry.attributes.color, a = A.array, c = new THREE.Color();
  const cols = names.map((_, i) => (showMap ? tint(i) : SKIN).clone().convertLinearToSRGB()), sel = (picked?.ok ? GOOD : PICK).clone().convertLinearToSRGB();
  for (let f = 0, o = 0; f < faceReg.length; f++) {
    const hit = picked && faceReg[f] === picked.i && (!picked.side || faceSide[f] === picked.side), k = hit ? sel : cols[faceReg[f]];
    c.copy(k).convertSRGBToLinear(); const r = c.r * 255, gg = c.g * 255, b = c.b * 255;
    for (let j = 0; j < 3; j++) { a[o++] = r; a[o++] = gg; a[o++] = b; }
  }
  A.needsUpdate = true; dirty = true;
}
// ---- góc nhìn
const VIEWS = { front: [0, .83, 0, 1], back: [0, .83, 0, -1], left: [0, .83, 1, 0], right: [0, .83, -1, 0], head: [0, 1.5, .25, 1] };
let fly = null;
function frame(t, dir, dist, now) { const to = { t, p: t.clone().addScaledVector(dir.normalize(), dist) }; if (now || matchMedia('(prefers-reduced-motion:reduce)').matches) { orbit.target.copy(to.t); camera.position.copy(to.p); orbit.update(); dirty = true; } else fly = { ...to, k: 0, t0: orbit.target.clone(), p0: camera.position.clone() }; }
function view(n, now) { const [x, y, dx, dz] = VIEWS[n], tall = n === 'head' ? .42 : 1.75, h = 2 * Math.tan(camera.fov * Math.PI / 360), free = .66, wide = n === 'head' ? .3 : .78;
  const dist = Math.min(5.6, Math.max(tall / h / free, wide / h / camera.aspect)); frame(new THREE.Vector3(x, y - dist * h * .07, 0), new THREE.Vector3(dx, .04, dz), dist, now); }
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => view(b.dataset.v));
function focus(i, side) { // bay tới một vùng
  const P = body.geometry.attributes.position.array, N = body.geometry.attributes.normal.array, b = new THREE.Box3(), n = new THREE.Vector3(), v = new THREE.Vector3();
  for (let f = 0; f < faceReg.length; f++) if (faceReg[f] === i && (!side || faceSide[f] === side)) for (let j = 0; j < 9; j += 3) { b.expandByPoint(v.fromArray(P, f * 9 + j)); n.add(v.fromArray(N, f * 9 + j)); }
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(v).length(); n.y *= .4; if (n.length() < 1e-3) n.set(0, 0, 1); const dist = Math.max(.6, Math.min(4, s * 2.6)); c.y -= dist * .06; frame(c, n, dist);
}
// ---- thẻ thông tin, câu hỏi
const card = $('card'), el = (t, s, ...k) => { const e = document.createElement(t); if (s) e.textContent = s; e.append(...k); return e; };
const sideName = s => s > 0 ? ' trái' : s < 0 ? ' phải' : '';
const idle = () => card.replaceChildren(el('p', 'Chạm vào cơ thể để xem tên vùng. Kéo để xoay, chụm hai ngón để phóng to.'), el('p', 'Mô hình hiện tại là cơ thể của một người nam, không đại diện cho mọi vóc dáng.'));
function select(i, side, ok) { const k = names[i]; picked = i == null ? null : { i, side: MID.has(k) ? 0 : side, ok }; paintBody(); }
function show(i, side) {
  select(i, side); const r = REGIONS[names[i]], h = el('h2', r[0]); if (picked.side) h.append(el('small', ' bên' + sideName(side)));
  card.replaceChildren(h, el('p', '', el('i', r[1]), ', ' + r[2]), el('p', r[3]));
}
let ask = null, score = [0, 0];
function next() { let i; do i = Math.floor(Math.random() * names.length); while (ask && i === ask.i); ask = { i, tries: 0 }; select(null);
  const r = REGIONS[names[i]]; card.replaceChildren(el('h2', 'Tìm: ' + r[0]), el('p', '', el('i', r[1])), el('p', `Đúng ${score[0]} trên ${score[1]} câu. Chạm vào cơ thể để trả lời.`)); }
function answer(i, side) {
  if (ask.done) return; const r = REGIONS[names[ask.i]], ok = i === ask.i; ask.tries++;
  if (!ok && ask.tries < 2) { select(i, side); card.replaceChildren(el('h2', 'Tìm: ' + r[0]), el('p', '', el('b', 'Chưa đúng. '), `Đó là ${REGIONS[names[i]][0].toLowerCase()}. Anh chị thử lại một lần nữa.`)); return; }
  ask.done = true; score[1]++; if (ok) score[0]++; select(ask.i, ok ? side : 1, true); if (!ok) focus(ask.i, picked.side);
  const b = el('button', 'Câu tiếp theo'); b.style.cssText = 'margin-top:10px;background:#0f4c5c;color:#fff'; b.onclick = () => { view('front'); next(); };
  card.replaceChildren(el('h2', ok ? 'Đúng rồi' : 'Vị trí đúng ở đây'), el('p', `${r[0]}. ${r[3]}`), b);
}
$('quiz').onclick = e => { const on = !ask; e.currentTarget.setAttribute('aria-pressed', on); score = [0, 0]; if (on) { showMap = false; $('map').setAttribute('aria-pressed', false); next(); } else { ask = null; select(null); idle(); } };
$('map').onclick = e => { showMap = !showMap; e.currentTarget.setAttribute('aria-pressed', showMap); paintBody(); };
// ---- chạm
let down = null; const ray = new THREE.Raycaster(), touches = new Set();
canvas.addEventListener('pointerdown', e => { touches.add(e.pointerId); down = touches.size > 1 ? null : [e.clientX, e.clientY, performance.now()]; fly = null; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => touches.delete(e.pointerId));
canvas.addEventListener('pointerup', e => {
  if (!down || !body || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8 || performance.now() - down[2] > 600) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  const h = ray.intersectObject(body)[0]; if (h) (ask ? answer : show)(faceReg[h.faceIndex], faceSide[h.faceIndex]); else if (!ask) { select(null); idle(); }
});
// ---- danh sách
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
function buildList() {
  const groups = {}; for (const [k, r] of Object.entries(REGIONS)) if (names.includes(k)) (groups[r[4]] ??= []).push([k, r]);
  $('items').replaceChildren(...Object.entries(groups).map(([g, l]) => el('section', '', el('h3', g), ...l.map(([k, r]) => { const b = el('button', r[0], el('i', r[1])); b.dataset.s = plain(r.slice(0, 3).join(' ')); b.onclick = () => { $('list').close(); if (ask) $('quiz').click(); const i = names.indexOf(k); show(i, 1); focus(i, picked.side); }; return b; }))));
}
$('q').oninput = e => { const q = plain(e.target.value.trim()); for (const s of $('items').children) { let any = false; for (const b of s.querySelectorAll('button')) { b.hidden = !b.dataset.s.includes(q); b.style.display = b.hidden ? 'none' : ''; any ||= !b.hidden; } s.hidden = !any; } };
$('find').onclick = () => $('list').showModal(); $('about').onclick = () => $('info').showModal();
// ---- vẽ, chỉ khi có thay đổi
function size() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); dirty = true; }
addEventListener('resize', size); size(); orbit.addEventListener('change', () => dirty = true);
const box3 = new THREE.Box3(new THREE.Vector3(-.5, .02, -.4), new THREE.Vector3(.5, 1.7, .4)); let last = 0;
renderer.setAnimationLoop(t => {
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  if (fly) { fly.k = Math.min(1, fly.k + dt / .7); const e = 1 - (1 - fly.k) ** 3; orbit.target.lerpVectors(fly.t0, fly.t, e); camera.position.lerpVectors(fly.p0, fly.p, e);
    const r = fly.p0.distanceTo(fly.t0) * (1 - e) + fly.p.distanceTo(fly.t) * e, o = camera.position.clone().sub(orbit.target); if (o.length() < .05) o.set(1, 0, 0); camera.position.copy(orbit.target).addScaledVector(o.normalize(), r); if (fly.k === 1) fly = null; }
  else box3.clampPoint(orbit.target, orbit.target);
  orbit.update(); if (dirty) { dirty = false; renderer.render(scene, camera); }
});
document.fonts?.ready.then(() => dirty = true);
load().catch(e => { console.error(e); $('load').textContent = 'Không tải được mô hình. Anh chị kiểm tra mạng rồi mở lại trang.'; });
