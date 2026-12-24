import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { REGIONS } from './regions.js';
import { createTalk, finishConnect } from './talk.js';
import { createDrive } from './drive.js';
import { MOVES, setPose, walk, breathe } from './motion.js';
const $ = id => document.getElementById(id), canvas = $('c');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); } catch (e) { $('load').textContent = 'Trình duyệt này không mở được hình 3D (WebGL). Anh chị thử mở bằng Safari hoặc Chrome bản mới.'; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(); scene.background = new THREE.Color('#eef3f1');
const camera = new THREE.PerspectiveCamera(35, 1, .02, 40);
const orbit = new OrbitControls(camera, canvas);
Object.assign(orbit, { enableDamping: true, minDistance: .35, maxDistance: 6, maxPolarAngle: 1.62, zoomToCursor: true });
// ánh sáng dịu từ mọi phía, một đèn chính có bóng đổ, một đèn viền phía sau
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5; renderer.toneMapping = THREE.NeutralToneMapping;
scene.add(new THREE.HemisphereLight('#ffffff', '#d9b9a0', .7));
const sun = new THREE.DirectionalLight('#fff3e6', 1.75); sun.position.set(1.5, 3.1, 3); scene.add(sun);
const rim = new THREE.DirectionalLight('#e6f2ff', 1.1); rim.position.set(-2, 2.4, -2.5); scene.add(rim);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0004; sun.shadow.normalBias = .012;
Object.assign(sun.shadow.camera, { left: -1.7, right: 1.7, top: 1.9, bottom: -1.7, near: .5, far: 8 }); sun.target.position.set(0, .8, 0); scene.add(sun.target);

// ---- phòng học, đơn vị mét: phòng thực hành giải phẫu sáng và sạch
const boardParts = [], stage = [], tables = [];
const mat = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .7, ...o });
const box = (w, h, d, c, x, y, z, parent = scene) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'string' ? mat(c) : c); m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m; };
const paint = (w, h, draw, o) => { const k = document.createElement('canvas'); k.width = w; k.height = h; draw(k.getContext('2d'), w, h); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return o ? new THREE.MeshStandardMaterial({ map: t, ...o }) : new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); };
{
  const grad = (x, a, c, ...stops) => { const g = x.createLinearGradient(...a); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); x.fillStyle = g; x.fillRect(...c); };
  // tường: sáng ở giữa, tối dần về góc như có ánh sáng dội lại; chân tường ốp màu xanh nhạt
  const wall = paint(1024, 410, (x, w, h) => { x.fillStyle = '#eef3f1'; x.fillRect(0, 0, w, h); x.fillStyle = '#cfe3e0'; x.fillRect(0, h * .7, w, h); x.fillStyle = '#fff'; x.fillRect(0, h * .695, w, 5); x.fillStyle = '#8fa9a8'; x.fillRect(0, h - 14, w, 14);
    const S = 'rgba(40,70,75,'; grad(x, [0, 0, 150, 0], [0, 0, 150, h], S + '.20)', S + '0)'); grad(x, [w, 0, w - 150, 0], [w - 150, 0, 150, h], S + '.20)', S + '0)'); grad(x, [0, h, 0, h - 90], [0, h - 90, w, 90], S + '.22)', S + '0)'); grad(x, [0, 0, 0, 60], [0, 0, w, 60], S + '.12)', S + '0)'); }, { side: THREE.BackSide, roughness: .95 });
  const ceil = paint(512, 512, (x, w) => { x.fillStyle = '#f3f6f5'; x.fillRect(0, 0, w, w); x.strokeStyle = '#dbe3e2'; x.lineWidth = 2; for (let i = 0; i <= w; i += 64) { x.strokeRect(i, -5, 64, w + 10); x.strokeRect(-5, i, w + 10, 64); } }, { side: THREE.BackSide, roughness: 1 });
  const floor = paint(1024, 1024, (x, w) => { for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const v = (i * 7 + j * 13) % 5; x.fillStyle = `rgb(${206 + v * 2},${205 + v * 2},${197 + v * 2})`; x.fillRect(i * 102.4, j * 102.4, 103, 103); } x.fillStyle = 'rgba(120,120,110,.10)'; for (let i = 0; i < 9000; i++) x.fillRect((i * 7919) % 1024, (i * 104729 / 7) % 1024, 2, 2); x.strokeStyle = '#b5b5ab'; x.lineWidth = 2; for (let i = 0; i <= 10; i++) { x.beginPath(); x.moveTo(i * 102.4, 0); x.lineTo(i * 102.4, w); x.moveTo(0, i * 102.4); x.lineTo(w, i * 102.4); x.stroke(); }
    const S = 'rgba(50,60,60,'; for (const a of [[0, 0, 90, 0, 0, 0, 90, w], [w, 0, w - 90, 0, w - 90, 0, 90, w], [0, 0, 0, 90, 0, 0, w, 90], [0, w, 0, w - 90, 0, w - 90, w, 90]]) grad(x, a.slice(0, 4), a.slice(4), S + '.25)', S + '0)'); }, { side: THREE.BackSide, roughness: .35 });
  const room = new THREE.Mesh(new THREE.BoxGeometry(8, 3.2, 8), [wall, wall, ceil, floor, wall, wall]);
  room.position.set(0, 1.6 - .08, 0); room.receiveShadow = true; scene.add(room);
  const g = new THREE.CylinderGeometry(.62, .64, .08, 64), base = new THREE.Mesh(g, mat('#e4ebea', { roughness: .4 })); base.position.y = -.04; base.receiveShadow = true; scene.add(base); stage.push(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.63, .008, 8, 72), mat('#1f8f98')); ring.rotation.x = Math.PI / 2; ring.position.y = -.012; scene.add(ring); stage.push(ring);
  // đèn trần
  const lamp = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }); for (const x of [-2, 2]) for (const z of [-2, .2, 2.4]) box(1.2, .02, .3, lamp, x, 3.105, z);
  // bảng xanh viền nhôm, máng phấn
  boardParts.push(box(3.44, 1.44, .05, mat('#c3cdce', { metalness: .6, roughness: .35 }), 0, 1.62, -3.965), box(3.34, 1.34, .05, paint(1024, 410, (x, w, h) => { x.fillStyle = '#23554f'; x.fillRect(0, 0, w, h); grad(x, [0, 0, w, h], [0, 0, w, h], 'rgba(255,255,255,.10)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.10)'); }, { roughness: .8 }), 0, 1.62, -3.955), box(3.3, .025, .09, mat('#c3cdce', { metalness: .6, roughness: .35 }), 0, .9, -3.93));
  // cửa sổ có ánh sáng ngày
  const day = paint(256, 512, (x, w, h) => { grad(x, [0, 0, 0, h], [0, 0, w, h], '#cfeaf7', '#eef8fb', '#f7fbf6'); x.fillStyle = '#b9d6bd'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(i * 34 - 6, h - 20 + (i * 17) % 23, 52, 0, 7); x.fill(); } grad(x, [0, 0, 0, h], [0, 0, w, h], 'rgba(255,255,255,.25)', 'rgba(255,255,255,.45)'); });
  for (const z of [-1.9, .5, 2.6]) { box(.06, 1.72, 1.66, '#ffffff', -3.98, 1.72, z); for (const s of [-1, 1]) box(.06, 1.58, .74, day, -3.965, 1.72, z + s * .39); box(.16, .04, 1.78, '#ffffff', -3.92, .84, z); }
  box(.06, 2.12, 1, '#cfdcdc', 3.98, .98, 2.4); box(.07, 2.04, .9, '#e9d9c2', 3.97, .94, 2.4); box(.08, .05, .13, mat('#9aa5a6', { metalness: .8, roughness: .3 }), 3.93, .95, 2.06);
  // tủ kính đựng mẫu vật và lọ
  const metal = mat('#c9d2d3', { metalness: .75, roughness: .3 }), white = mat('#fbfcfb', { roughness: .45 });
  box(.44, .8, 3, white, 3.76, .32, -1.5); box(.48, .04, 3.06, mat('#7f9594', { roughness: .4 }), 3.75, .74, -1.5); for (let i = 0; i < 4; i++) { box(.012, .66, .012, mat('#b9c7c7'), 3.535, .33, -2.62 + i * .75); box(.02, .14, .02, metal, 3.525, .52, -2.7 + i * .75); }
  for (const y of [1.35, 1.8]) box(.3, .03, 2.8, white, 3.84, y, -1.5);
  const jar = new THREE.CylinderGeometry(.06, .06, .2, 20), tints = ['#e8c98f', '#b9dfe0', '#e7b7a6', '#d7e6c2', '#bcd3ea'];
  for (const [y, n] of [[1.465, 9], [1.915, 7]]) for (let i = 0; i < n; i++) { const m = new THREE.Mesh(jar, mat(tints[(i * 3 + n) % 5], { roughness: .15 })), s = .8 + (i * 7 % 5) * .09; m.scale.set(s, s, s); m.position.set(3.82, y - .1 + .1 * s, -2.75 + i * 2.5 / (n - 1)); scene.add(m); const c = new THREE.Mesh(jar, mat('#5d6f72')); c.scale.set(s * 1.05, .12, s * 1.05); c.position.set(3.82, y - .1 + .2 * s, m.position.z); scene.add(c); }
  // bàn thép và ghế tròn; các khối nhỏ để dưới chân bàn cho khỏi lơ lửng
  const soft = paint(128, 128, x => { const g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(40,50,50,.42)'); g.addColorStop(1, 'rgba(40,50,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }); soft.transparent = true; soft.depthWrite = false;
  const shade = (w, d, x, z, scene) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), soft); m.rotation.x = -Math.PI / 2; m.position.set(x, -.076, z); scene.add(m); };
  for (const [x, z] of [[-2.6, 2.6], [2.4, 2.8], [-2.8, -.2], [2.5, .3]]) { const set = new THREE.Group(), scene = set; tables.push({ set, x, z });
    box(1.2, .035, .6, metal, x, .7, z, set); box(1.12, .02, .52, metal, x, .12, z, set); for (const s of [-1, 1]) for (const t of [-1, 1]) box(.035, .78, .035, metal, x + s * .56, .31, z + t * .26, set); shade(1.8, 1.1, x, z, set);
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .05, 28), mat('#2f8088', { roughness: .5 })); seat.position.set(x + .25, .4, z + .55); scene.add(seat); const leg = new THREE.Mesh(new THREE.CylinderGeometry(.025, .03, .42, 12), metal); leg.position.set(x + .25, .17, z + .55); scene.add(leg); const foot = new THREE.Mesh(new THREE.CylinderGeometry(.16, .18, .03, 28), metal); foot.position.set(x + .25, -.065, z + .55); scene.add(foot); shade(.6, .6, x + .25, z + .55, set); room.parent.add(set);
  }
  // thước đo chiều cao, chia 10 cm
  const ruler = paint(128, 2048, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 2048); x.fillStyle = '#12333c'; for (let i = 0; i <= 20; i++) { const y = 2048 - i * 2048 / 20.6; x.fillRect(0, y - 3, i % 5 ? 38 : 70, 6); if (i && i % 5 === 0) { x.font = '600 40px "Be Vietnam Pro",sans-serif'; x.fillText((i / 10).toFixed(1).replace('.', ','), 22, y + 50); } } });
  for (const s of [1, -1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(.11, 2.06), ruler); r.position.set(-.5, 1.03, -.3 - (s < 0 ? .004 : 0)); if (s < 0) r.rotation.y = Math.PI; scene.add(r); stage.push(r); }
}

// ---- cơ thể. Mỗi lớp là một nhóm; hiện mới có lớp da.
const layers = { skin: new THREE.Group() }; scene.add(layers.skin);
const SKIN = new THREE.Color('#e3b193'), PICK = new THREE.Color('#1f9bd1'), GOOD = new THREE.Color('#3aa655'), HOVER = [];
let H = 1.655, kind = 'mri', body, faceReg, faceSide, names, picked = null, showMap = false, dirty = true;
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const tint = i => HOVER[i] ??= new THREE.Color().setHSL((i * .381966) % 1, .5, .62 + (i % 3) * .07);
const eyeMat = new THREE.MeshStandardMaterial({ color: '#f7f4ee', roughness: .25 }), irisMat = new THREE.MeshStandardMaterial({ color: '#3b2a20', roughness: .2 });
// Đồ thể thao: 'cloth' là khoảng cách có dấu (mm) tới mép vải, nên mép luôn sắc nét
const tone = { value: new THREE.Color('#ffffff') };     // nhân với ảnh da
const makeSkin = (shirt = '#e9eef0', shorts = '#2f4a5c', map = null) => { const skinMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, map, roughness: .55, side: THREE.DoubleSide, ...(map && { sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color('#ff9d86') }) }); skinMat.onBeforeCompile = s => {
  s.uniforms.uTone = tone;
  s.uniforms.uFabric = { value: new THREE.Color(shorts) }; s.uniforms.uShirt = { value: new THREE.Color(shirt) };
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cloth, shirt; varying float vCloth, vShirt; varying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth = cloth; vShirt = shirt; vRest = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uFabric, uShirt, uTone; varying float vCloth, vShirt; varying vec3 vRest;')
    .replace('#include <map_fragment>', map ? 'vec3 photo = texture2D(map, vMapUv).rgb;' : '')
    .replace('#include <color_fragment>', `float aa = max(fwidth(vCloth), .05), onCloth = smoothstep(-aa, aa, vCloth);
      float sa = max(fwidth(vShirt), .05), onShirt = smoothstep(-sa, sa, vShirt), hem = min(abs(vCloth - 14.), abs(vShirt - 14.));
      vec3 fab = mix(uFabric * (1. - .4 * smoothstep(-7., 0., vShirt)), uShirt, onShirt) * (1. - .22 * smoothstep(1.2 + aa, 1.2, hem) * step(aa, 6.)); fab = mix(vColor.rgb, fab, .25 + .75 * vColor.a);
      vec3 bare = ${map ? 'mix(vColor.rgb * clamp(dot(photo, vec3(.5, .6, .4)), .35, 1.15), photo * uTone, vColor.a)' : 'vColor.rgb'}, skin = bare * (1. - .3 * smoothstep(-5., 0., vCloth));
      diffuseColor.rgb *= mix(skin, fab, onCloth);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .92, onCloth);')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_SHEEN\nmaterial.sheenColor *= 1. - onCloth;\n#endif');
}; return skinMat; };
function makeEye() { const e = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), eyeMat), k = new THREE.Mesh(new THREE.SphereGeometry(1.02, 24, 12, 0, 7, 0, .4), irisMat); k.rotation.x = Math.PI / 2; e.add(k); return e; }
// ảnh da, tóc, lông mày, lông mi, mắt do họa sĩ của MakeHuman làm
const loader = new THREE.TextureLoader(), texture = async u => { const t = await loader.loadAsync(u); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// chia mỗi tam giác tóc thành bốn, điểm giữa cạnh phồng theo pháp tuyến để tóc tròn đều
function refine(o, uv) { const g = o.mesh.geometry, n = o.at.length, key = new Map(), E = [], T = [], mid = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; if (!key.has(k)) { key.set(k, n + E.length); E.push([a, b]); } return key.get(k); };
  for (let f = 0; f < o.t.length; f += 3) { const [a, b, c] = o.t.subarray(f, f + 3), x = mid(a, b), y = mid(b, c), z = mid(c, a); T.push(a, x, z, x, b, y, z, y, c, x, y, z); }
  const N = n + E.length, U = new Float32Array(N * 2); for (let i = 0; i < n * 2; i++) U[i] = uv[i] / 65535; E.forEach(([a, b], i) => { for (let c = 0; c < 2; c++) U[(n + i) * 2 + c] = (U[a * 2 + c] + U[b * 2 + c]) / 2; });
  o.edges = E; o.si = new Uint8Array(N * 4); o.sw = new Float32Array(N * 4); const set = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(a, s)); set('position', new Float32Array(N * 3), 3); set('normal', new Float32Array(N * 3), 3); set('uv', U, 2); set('skinIndex', o.si, 4); set('skinWeight', o.sw, 4); g.setIndex(T);
  o.fill = () => { const p = g.attributes.position.array, q = g.attributes.normal.array; E.forEach(([a, b], i) => { const k = (n + i) * 3; a *= 3; b *= 3; let da = 0, db = 0, l = 0; for (let c = 0; c < 3; c++) { da += (p[b + c] - p[a + c]) * q[a + c]; db += (p[a + c] - p[b + c]) * q[b + c]; }
    for (let c = 0; c < 3; c++) { p[k + c] = (p[a + c] + p[b + c]) / 2 - .19 * (da * q[a + c] + db * q[b + c]); q[k + c] = q[a + c] + q[b + c]; l += q[k + c] ** 2; } l = Math.sqrt(l) || 1; for (let c = 0; c < 3; c++) q[k + c] /= l; for (let c = 0; c < 4; c++) { o.si[(n + i) * 4 + c] = o.si[c]; o.sw[(n + i) * 4 + c] = (o.sw[a / 3 * 4 + c] + o.sw[b / 3 * 4 + c]) / 2; } }); }; }
const partMat = { hair: map => new THREE.MeshStandardMaterial({ map, roughness: .62, envMapIntensity: .7, side: THREE.DoubleSide, alphaTest: .4, alphaToCoverage: true }),
  brow: map => new THREE.MeshStandardMaterial({ map, roughness: .9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  lash: map => new THREE.MeshStandardMaterial({ map, roughness: .9, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  eye: map => new THREE.MeshPhysicalMaterial({ map, roughness: .35, clearcoat: 1, clearcoatRoughness: .04 }) };
const getJSON = async u => { const q = await fetch(u); if (!q.ok) throw Error(u + ' ' + q.status); return q.json(); };
// Hình nam từ ảnh cộng hưởng từ, không chỉnh được
async function buildMRI() {
  const d = await getJSON('data/body.json'), p = new Uint16Array(bytes(d.pos)), idx = new Uint32Array(bytes(d.idx)), reg = new Uint8Array(bytes(d.reg));
  const n = p.length / 3, pos = new Float32Array(p.length), S = d.max.map((m, i) => (m - d.min[i]) / 65535);
  for (let i = 0; i < n; i++) { // mm, z lên trên -> mét, y lên trên, mặt hướng +z
    pos[i * 3] = (p[i * 3] * S[0] + d.min[0]) / 1000; pos[i * 3 + 1] = p[i * 3 + 2] * S[2] / 1000; pos[i * 3 + 2] = -(p[i * 3 + 1] * S[1] + d.min[1] + 90) / 1000;
  }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('cloth', new THREE.BufferAttribute(Float32Array.from(new Int8Array(bytes(d.cloth)), x => x / 2), 1)); g.setAttribute('shirt', new THREE.BufferAttribute(new Float32Array(n).fill(-60), 1)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); g = g.toNonIndexed();
  const P = g.attributes.position.array, side = new Int8Array(reg.length);
  for (let f = 0; f < reg.length; f++) side[f] = P[f * 9] + P[f * 9 + 3] + P[f * 9 + 6] > 0 ? 1 : -1;
  const group = new THREE.Group(), mesh = new THREE.Mesh(g, makeSkin()); group.add(mesh);
  for (const x of [.0273, -.0286]) { const e = makeEye(); e.scale.setScalar(.0155); e.position.set(x, 1.5408, .0681); group.add(e); }
  return { group, mesh, reg, side, names: d.names, height: 1.655 };
}
// Hình MakeHuman chỉnh được: hình gốc cộng các độ lệch, rồi chia nhỏ Catmull-Clark một lần
let rigData;
async function buildParam(sex) {
  const [d, rig, skinMap, ...maps] = await Promise.all([getJSON(`data/${sex}.json`), rigData ??= getJSON('data/rig.json'), texture(`data/skin_${sex}.jpg`), ...['hair', 'brow', 'lash'].map(n => texture(`data/${n}_${sex}.webp`)), texture('data/eye.webp')]), i16 = t => new Int16Array(bytes(t)), u16 = t => new Uint16Array(bytes(t));
  const base = i16(d.pos), quad = u16(d.quad), edge = u16(d.edge), fe = u16(d.fe), sub = new Uint8Array(bytes(d.reg)), morph = Object.fromEntries(Object.entries(d.morph).map(([k, v]) => [k, i16(v)]));
  const { nv, ne } = d, nq = quad.length / 4, N = nv + ne + nq, sc = d.scale / 1000, P = new Float32Array(base.length), T = new Float32Array(N * 3), M = new Float32Array(N * 3), F = new Float32Array(nv * 3), G = new Float32Array(nv * 3), val = new Uint8Array(nv);
  for (const v of quad) val[v]++;
  const order = new Uint32Array(nq * 24), reg = new Uint8Array(nq * 8);
  for (let q = 0, o = 0; q < nq; q++) for (let j = 0; j < 4; j++) { const a = quad[q * 4 + j], b = nv + fe[q * 4 + j], c = nv + ne + q, e = nv + fe[q * 4 + (j + 3) % 4]; reg[q * 8 + j * 2] = reg[q * 8 + j * 2 + 1] = sub[q * 4 + j]; for (const v of [a, b, c, a, c, e]) order[o++] = v; }
  const pos = new Float32Array(order.length * 3), nor = new Float32Array(order.length * 3), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  for (const name of ['cloth', 'shirt']) { const c = new Int8Array(bytes(d[name])), C = new Float32Array(N), out = new Float32Array(order.length); for (let v = 0; v < nv; v++) C[v] = c[v] / 2; for (let e = 0; e < ne; e++) C[nv + e] = (C[edge[e * 2]] + C[edge[e * 2 + 1]]) / 2; for (let q = 0; q < nq; q++) C[nv + ne + q] = (C[quad[q * 4]] + C[quad[q * 4 + 1]] + C[quad[q * 4 + 2]] + C[quad[q * 4 + 3]]) / 4; order.forEach((v, o) => out[o] = C[v]); g.setAttribute(name, new THREE.BufferAttribute(out, 1)); }
  { const u = u16(rig.uv), c = u16(rig.quv), uv = new Float32Array(order.length * 2); let o = 0; // chia đều ảnh da theo lưới đã chia nhỏ
    for (let q = 0; q < nq; q++) { const w = [0, 1, 2, 3].map(j => [u[c[q * 4 + j] * 2] / 65535, u[c[q * 4 + j] * 2 + 1] / 65535]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], m = [(w[0][0] + w[1][0] + w[2][0] + w[3][0]) / 4, (w[0][1] + w[1][1] + w[2][1] + w[3][1]) / 4];
      for (let j = 0; j < 4; j++) { const b = mid(w[j], w[(j + 1) % 4]), e = mid(w[(j + 3) % 4], w[j]); for (const v of [w[j], b, m, w[j], m, e]) { uv[o++] = v[0]; uv[o++] = v[1]; } } }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  const group = new THREE.Group(), mesh = new THREE.SkinnedMesh(g, makeSkin(...(sex === 'male' ? ['#2f7f86', '#2b3440'] : ['#cfd8dc', '#2f4a5c']), skinMap)); mesh.receiveShadow = true;
  { const a = new Uint8Array(bytes(rig.idx)), w = new Uint8Array(bytes(rig.wt)), A = new Uint8Array(order.length * 4), W = new Uint8Array(order.length * 4); order.forEach((v, o) => { for (let k = 0; k < 4; k++) { A[o * 4 + k] = a[v * 4 + k]; W[o * 4 + k] = w[v * 4 + k]; } }); g.setAttribute('skinIndex', new THREE.BufferAttribute(A, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); var skin = { a, w }; }
  const bones = rig.joints.map(() => new THREE.Bone()), rest = bones.map(() => new THREE.Vector3()), JB = (nv + d.eye[0] + d.eye[1]) * 3, head = rig.joints.indexOf('head'); rig.parent.forEach((p, i) => (p < 0 ? group : bones[p]).add(bones[i]));
  mesh.frustumCulled = false; group.add(mesh); mesh.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  // lưới thô chỉ để đổ bóng, nhẹ hơn lưới da nhiều lần
  const cg = new THREE.BufferGeometry(), cp = new THREE.BufferAttribute(new Float32Array(nv * 3), 3), ci = new Uint32Array(nq * 6); for (let q = 0; q < nq; q++) ci.set([0, 1, 2, 0, 2, 3].map(j => quad[q * 4 + j]), q * 6);
  cg.setAttribute('position', cp); cg.setIndex(new THREE.BufferAttribute(ci, 1)); cg.setAttribute('skinIndex', new THREE.BufferAttribute(skin.a.slice(0, nv * 4), 4)); cg.setAttribute('skinWeight', new THREE.BufferAttribute(skin.w.slice(0, nv * 4), 4, true));
  const caster = new THREE.SkinnedMesh(cg, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); caster.castShadow = true; caster.frustumCulled = false; group.add(caster); caster.bind(mesh.skeleton, new THREE.Matrix4());
  // tóc, lông mày, lông mi, mắt
  let at0 = JB / 3 + rig.joints.length; const neck = rig.joints.indexOf('neck'), chest = rig.joints.indexOf('chest'), parts = d.parts.map((q, i) => {
    const at = u16(q.at), t = u16(q.tri), g = new THREE.BufferGeometry(), n = at.length, m = new THREE.SkinnedMesh(g, partMat[q.name](maps[i])), o = { name: q.name, mesh: m, at, t, n: q.n, from: at0, si: new Uint8Array(n * 4), sw: new Float32Array(n * 4) }; at0 += q.n;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(u16(q.uv), x => x / 65535), 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(o.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(o.sw, 4)); g.setIndex(new THREE.BufferAttribute(t, 1));
    m.frustumCulled = false; m.receiveShadow = q.name !== 'lash'; m.castShadow = q.name === 'hair'; if (q.name === 'hair') refine(o, u16(q.uv)); m.renderOrder = q.name === 'lash' ? 2 : q.name === 'brow' ? 1 : 0; group.add(m); m.bind(mesh.skeleton, new THREE.Matrix4());
    if (o.edges) { const f = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ map: maps[i], roughness: .62, envMapIntensity: .7, side: THREE.DoubleSide, transparent: true, depthWrite: false })); f.frustumCulled = false; f.receiveShadow = true; f.renderOrder = 3; group.add(f); f.bind(mesh.skeleton, new THREE.Matrix4()); o.soft = f; } // lượt hai vẽ đầu sợi tóc mềm
    return o; });
  const placeParts = () => { for (const o of parts) { const A = o.mesh.geometry.attributes, p = A.position.array, N = new Float32Array(o.n * 3), jaw = P[JB + neck * 3 + 1] + .06, base = P[JB + chest * 3 + 1] + .12;
    for (let i = 0; i < o.at.length; i++) { const k = (o.from + o.at[i]) * 3; p[i * 3] = P[k]; p[i * 3 + 1] = P[k + 1]; p[i * 3 + 2] = P[k + 2]; const h = o.name === 'hair' ? Math.min(1, Math.max(0, (P[k + 1] - base) / (jaw - base))) : 1; o.si.set([head, chest, 0, 0], i * 4); o.sw.set([h, 1 - h, 0, 0], i * 4); }
    for (let f = 0; f < o.t.length; f += 3) { const [a, b, c] = [0, 1, 2].map(j => o.t[f + j] * 3), ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (let j = 0; j < 3; j++) for (let c = 0; c < 3; c++) N[o.at[o.t[f + j]] * 3 + c] += n[c]; }
    const q = A.normal.array; for (let i = 0; i < o.at.length; i++) { const k = o.at[i] * 3, l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; for (let c = 0; c < 3; c++) q[i * 3 + c] = N[k + c] / l; }
    o.fill?.(); for (const k in A) A[k].needsUpdate = true; } };
  const me = { group, mesh, parts, reg, side: new Int8Array(reg.length), names: d.names, height: 0, kg: 0, sex, bones, jointNames: rig.joints, parent: rig.parent, root: group, feet: [], shape: { cm: sex === 'female' ? 158 : 170, weight: 0, muscle: 0, build: 'mix' } };
  const extent = t => { const a = morph.minheight, b = morph.maxheight; let lo = 1e9, hi = -1e9; for (let i = 1; i < nv * 3; i += 3) { const y = P[i] + (t < 0 ? -t * a[i] : t * b[i]); if (y < lo) lo = y; if (y > hi) hi = y; } return [(hi - lo) * sc, lo]; };
  me.update = () => {
    const s = me.shape, tri = (n, v) => n === 'min' ? Math.max(0, -v) : n === 'max' ? Math.max(0, v) : 1 - Math.abs(v), add = (m, w) => { if (w) for (let i = 0; i < P.length; i++) P[i] += m[i] * w; };
    P.set(base); if (s.build !== 'mix') add(morph[s.build], 1);
    for (const m of ['min', 'average', 'max']) for (const w of ['min', 'average', 'max']) if (morph[`${m}-${w}`]) add(morph[`${m}-${w}`], tri(m, s.muscle) * tri(w, s.weight));
    let a = -1, b = 1; for (let k = 0; k < 14; k++) { const c = (a + b) / 2; if (extent(c)[0] * 100 < s.cm) a = c; else b = c; }
    const t = (a + b) / 2, [h, lo] = extent(t); add(t < 0 ? morph.minheight : morph.maxheight, Math.abs(t)); me.height = h;
    let zc = 0; for (let i = 2; i < nv * 3; i += 3) zc += P[i]; zc /= nv;
    for (let i = 0; i < P.length; i += 3) { P[i] *= sc; P[i + 1] = (P[i + 1] - lo) * sc; P[i + 2] = (P[i + 2] - zc) * sc; }
    // Catmull-Clark
    T.fill(0); F.fill(0); G.fill(0); const E0 = nv * 3, C0 = (nv + ne) * 3;
    for (let q = 0; q < nq; q++) for (let c = 0; c < 3; c++) { let f = 0; for (let j = 0; j < 4; j++) f += P[quad[q * 4 + j] * 3 + c]; f /= 4; T[C0 + q * 3 + c] = f; for (let j = 0; j < 4; j++) { T[E0 + fe[q * 4 + j] * 3 + c] += f; F[quad[q * 4 + j] * 3 + c] += f; } }
    for (let e = 0; e < ne; e++) { const u = edge[e * 2] * 3, v = edge[e * 2 + 1] * 3; for (let c = 0; c < 3; c++) { const m = P[u + c] + P[v + c]; T[E0 + e * 3 + c] = (T[E0 + e * 3 + c] + m) / 4; G[u + c] += m / 2; G[v + c] += m / 2; } }
    for (let v = 0; v < nv; v++) { const n = val[v]; for (let c = 0; c < 3; c++) { const i = v * 3 + c; T[i] = (F[i] / n + 2 * G[i] / n + (n - 3) * P[i]) / n; } }
    M.fill(0); let vol = 0;
    for (let o = 0; o < order.length; o += 3) { const a = order[o] * 3, b = order[o + 1] * 3, c = order[o + 2] * 3, ux = T[b] - T[a], uy = T[b + 1] - T[a + 1], uz = T[b + 2] - T[a + 2], vx = T[c] - T[a], vy = T[c + 1] - T[a + 1], vz = T[c + 2] - T[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; vol += T[a] * x + T[a + 1] * y + T[a + 2] * z; for (const k of [a, b, c]) { M[k] += x; M[k + 1] += y; M[k + 2] += z; } }
    me.kg = vol / 6 * 1000; // coi khối lượng riêng trung bình của cơ thể là 1 kg/lít
    for (let i = 0; i < M.length; i += 3) { const l = Math.hypot(M[i], M[i + 1], M[i + 2]) || 1; M[i] /= l; M[i + 1] /= l; M[i + 2] /= l; }
    for (let o = 0; o < order.length; o++) for (let c = 0, v = order[o] * 3; c < 3; c++) { pos[o * 3 + c] = T[v + c]; nor[o * 3 + c] = M[v + c]; }
    for (let f = 0; f < reg.length; f++) me.side[f] = pos[f * 9] + pos[f * 9 + 3] + pos[f * 9 + 6] > 0 ? 1 : -1;
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox();
    for (let i = 0; i < nv * 3; i++) cp.array[i] = T[i] - .005 * M[i]; cp.needsUpdate = true; placeParts();
    bones.forEach((b, i) => { rest[i].fromArray(P, JB + i * 3); b.position.copy(rest[i]); if (rig.parent[i] >= 0) b.position.sub(rest[rig.parent[i]]); mesh.skeleton.boneInverses[i].makeTranslation(-rest[i].x, -rest[i].y, -rest[i].z); });
    // điểm chạm đất: gót, mũi và ức bàn chân
    me.feet = []; for (const s of 'LR') for (const n of ['foot', 'toes']) { const b = rig.joints.indexOf(n + s); let z0 = null, z1 = null, y0 = null; for (let v = 0; v < nv; v++) if (skin.a[v * 4] === b && T[v * 3 + 1] < .03) { if (!z0 || T[v * 3 + 2] < z0.z) z0 = new THREE.Vector3().fromArray(T, v * 3); if (!z1 || T[v * 3 + 2] > z1.z) z1 = new THREE.Vector3().fromArray(T, v * 3); if (!y0 || T[v * 3 + 1] < y0.y) y0 = new THREE.Vector3().fromArray(T, v * 3); } for (const p of [z0, z1, y0]) if (p) me.feet.push({ bone: b, z: p.z, at: p.sub(rest[b]) }); }
    dirty = true;
  };
  // vị trí các đỉnh ở tư thế hiện tại, để chạm và bay tới vùng đúng chỗ
  const cur = new Float32Array(N * 3);
  me.pose = () => { group.updateMatrixWorld(true); const E = bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, mesh.skeleton.boneInverses[i]).elements); cur.fill(0);
    for (let v = 0; v < N; v++) { const x = T[v * 3], y = T[v * 3 + 1], z = T[v * 3 + 2]; for (let k = 0; k < 4; k++) { const w = skin.w[v * 4 + k] / 255; if (!w) continue; const e = E[skin.a[v * 4 + k]]; cur[v * 3] += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); cur[v * 3 + 1] += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); cur[v * 3 + 2] += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); } }
    return { V: cur, I: order }; };
  me.update(); return me;
}
const V3 = () => new THREE.Vector3(), flat = {};
const posed = () => model.pose ? model.pose() : (flat.V = body.geometry.attributes.position.array, flat);
function hitFace(ray) { const { V, I } = posed(), a = V3(), b = V3(), c = V3(), p = V3(); let best = 1e9, f = -1; for (let i = 0; i < faceReg.length; i++) { const at = j => (I ? I[i * 3 + j] : i * 3 + j) * 3; a.fromArray(V, at(0)); b.fromArray(V, at(1)); c.fromArray(V, at(2)); if (ray.intersectTriangle(a, b, c, false, p)) { const d = p.distanceToSquared(ray.origin); if (d < best) { best = d; f = i; } } } return f; }
const models = {}; let model, wanted, bald = false;
const syncHair = () => { for (const m of Object.values(models)) for (const o of m.parts ?? []) if (o.name === 'hair') { o.mesh.visible = !bald; if (o.soft) o.soft.visible = !bald; } dirty = true; };
async function use(k) {
  wanted = k; document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === k));
  if (!models[k]) card.replaceChildren(el('p', 'Đang tải mô hình…'));
  try { models[k] ??= await (k === 'mri' ? buildMRI() : buildParam(k)); } catch (e) { console.error(e); if (wanted === k) card.replaceChildren(el('p', 'Không tải được mô hình. Anh chị kiểm tra mạng rồi chọn lại.')); return; }
  if (wanted !== k) return; const first = !model;
  if (model) layers.skin.remove(model.group); model = models[k]; kind = k; ({ mesh: body, reg: faceReg, side: faceSide, names, height: H } = model); layers.skin.add(model.group);
  colored(model); syncHair();
  $('shape').hidden = $('move').hidden = k === 'mri'; if (move) rest(); if (!$('moves').hidden) $('move').click(); if (k === 'mri') $('panel').hidden = true; else syncPanel();
  picked = null; paintBody(); view('front', first); if (first) buildList(); if (ask) next(); else idle();
}
const MID = new Set(['nasalis', 'oralis', 'mentalis', 'frontalis', 'occipitalis', 'colli_ant', 'colli_post', 'presternalis', 'epigastrica', 'umbilicalis', 'hypogastrica', 'urogenitalis', 'vertebralis', 'sacralis', 'suprahyoidea']);
const colored = m => { m.mesh.geometry.attributes.color ?? m.mesh.geometry.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(m.reg.length * 12), 4, true)); return m; };
const paintOne = (m, region) => { const old = [body, faceReg, faceSide, names, picked, showMap]; ({ mesh: body, reg: faceReg, side: faceSide, names } = colored(m)); picked = region ? { i: names.indexOf(region), side: 0 } : null; showMap = false; paintBody(); [body, faceReg, faceSide, names, picked, showMap] = old; };
function paintBody() {
  const A = body.geometry.attributes.color, a = A.array, c = new THREE.Color();
  const cols = names.map((_, i) => (showMap ? tint(i) : SKIN).clone().convertLinearToSRGB()), sel = (picked?.ok ? GOOD : PICK).clone().convertLinearToSRGB();
  for (let f = 0, o = 0; f < faceReg.length; f++) {
    const hit = picked && names[picked.i] !== 'urogenitalis' && faceReg[f] === picked.i && (!picked.side || faceSide[f] === picked.side), k = hit ? sel : cols[faceReg[f]];
    c.copy(k).convertSRGBToLinear(); const r = c.r * 255, gg = c.g * 255, b = c.b * 255;
    for (let j = 0; j < 3; j++) { a[o++] = r; a[o++] = gg; a[o++] = b; a[o++] = hit || showMap ? 0 : 255; }
  }
  A.needsUpdate = true; dirty = true;
}
// ---- góc nhìn
const VIEWS = { front: [0, 1], back: [0, -1], left: [1, 0], right: [-1, 0], head: [.25, 1] };
let fly = null;
function frame(t, dir, dist, now) { const to = { t, p: t.clone().addScaledVector(dir.normalize(), dist) }; if (now || matchMedia('(prefers-reduced-motion:reduce)').matches) { orbit.target.copy(to.t); camera.position.copy(to.p); orbit.update(); dirty = true; } else fly = { ...to, k: 0, t0: orbit.target.clone(), p0: camera.position.clone() }; }
function view(n, now) { const [dx, dz] = VIEWS[n], y = n === 'head' ? H - .155 : H / 2, tall = n === 'head' ? .42 : H + .1, h = 2 * Math.tan(camera.fov * Math.PI / 360), free = .66, wide = n === 'head' ? .3 : .86;
  const dist = Math.min(5.6, Math.max(tall / h / free, wide / h / camera.aspect)); frame(new THREE.Vector3(0, y - dist * h * .07, 0), new THREE.Vector3(dx, .04, dz), dist, now); }
document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => view(b.dataset.v));
function focus(i, side) { // bay tới một vùng
  const { V, I } = posed(), b = new THREE.Box3(), n = V3(), v = V3(), t = [V3(), V3(), V3()];
  for (let f = 0; f < faceReg.length; f++) if (faceReg[f] === i && (!side || faceSide[f] === side)) { t.forEach((p, j) => b.expandByPoint(p.fromArray(V, (I ? I[f * 3 + j] : f * 3 + j) * 3))); n.add(t[1].sub(t[0]).cross(t[2].sub(t[0]))); }
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(v).length(); n.y *= .4; if (n.length() < 1e-3) n.set(0, 0, 1); const dist = Math.max(.6, Math.min(4, s * 2.6)); c.y -= dist * .06; frame(c, n, dist);
}
// ---- thẻ thông tin, câu hỏi
const card = $('card'), el = (t, s, ...k) => { const e = document.createElement(t); if (s) e.textContent = s; e.append(...k); return e; };
const sideName = s => s > 0 ? ' trái' : s < 0 ? ' phải' : '';
const idle = () => card.replaceChildren(el('p', 'Chạm vào cơ thể để xem tên vùng. Kéo để xoay, chụm hai ngón để phóng to.'), el('p', kind === 'mri' ? 'Đây là cơ thể của một người nam, dựng từ ảnh cộng hưởng từ, không đại diện cho mọi vóc dáng.' : 'Đây là hình minh họa chỉnh được, không phải số đo của một người thật.'));
function select(i, side, ok) { const k = names[i]; picked = i == null ? null : { i, side: MID.has(k) ? 0 : side, ok }; paintBody(); }
function show(i, side) {
  select(i, side); const r = REGIONS[names[i]], h = el('h2', r[0]); if (picked.side) h.append(el('small', ' bên' + sideName(side)));
  card.replaceChildren(h, el('p', '', el('i', r[1]), ', ' + r[2]), el('p', r[3]));
}
let ask = null, score = [0, 0];
function next() { let i; do i = Math.floor(Math.random() * names.length); while (names[i] === 'urogenitalis' || ask && i === ask.i); ask = { i, tries: 0 }; select(null);
  const r = REGIONS[names[i]]; card.replaceChildren(el('h2', 'Tìm: ' + r[0]), el('p', '', el('i', r[1])), el('p', `Đúng ${score[0]} trên ${score[1]} câu. Chạm vào cơ thể để trả lời.`)); }
function answer(i, side) {
  if (ask.done) return; const r = REGIONS[names[ask.i]], ok = i === ask.i; ask.tries++;
  if (!ok && ask.tries < 2) { select(i, side); card.replaceChildren(el('h2', 'Tìm: ' + r[0]), el('p', '', el('b', 'Chưa đúng. '), `Đó là ${REGIONS[names[i]][0].toLowerCase()}. Anh chị thử lại một lần nữa.`)); return; }
  ask.done = true; score[1]++; if (ok) score[0]++; select(ask.i, ok ? side : 1, true); if (!ok) focus(ask.i, picked.side);
  const b = el('button', 'Câu tiếp theo'); b.style.cssText = 'margin-top:10px;background:#0f4c5c;color:#fff'; b.onclick = () => { if (!move) view('front'); next(); };
  card.replaceChildren(el('h2', ok ? 'Đúng rồi' : 'Vị trí đúng ở đây'), el('p', `${r[0]}. ${r[3]}`), b);
}
$('quiz').onclick = e => { closePanel(); const on = !ask; e.currentTarget.setAttribute('aria-pressed', on); score = [0, 0]; if (on) { showMap = false; $('map').setAttribute('aria-pressed', false); next(); } else { ask = null; select(null); idle(); } };
$('map').onclick = e => { showMap = !showMap; e.currentTarget.setAttribute('aria-pressed', showMap); paintBody(); };
// ---- chạm
let down = null; const ray = new THREE.Raycaster(), touches = new Set();
canvas.addEventListener('pointerdown', e => { touches.add(e.pointerId); down = touches.size > 1 ? null : [e.clientX, e.clientY, performance.now()]; fly = null; });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => touches.delete(e.pointerId));
canvas.addEventListener('pointerup', e => {
  if (talk.on || drive.on || !down || !body || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8 || performance.now() - down[2] > 600) return;
  ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
  closePanel(); const h = hitFace(ray.ray); if (h >= 0) (ask ? answer : show)(faceReg[h], faceSide[h]); else if (!ask) { select(null); idle(); }
});
// ---- danh sách
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
function buildList() {
  const groups = {}; for (const [k, r] of Object.entries(REGIONS)) if (names.includes(k)) (groups[r[4]] ??= []).push([k, r]);
  $('items').replaceChildren(...Object.entries(groups).map(([g, l]) => el('section', '', el('h3', g), ...l.map(([k, r]) => { const b = el('button', r[0], el('i', r[1])); b.dataset.s = plain(r.slice(0, 3).join(' ')); b.onclick = () => { $('list').close(); closePanel(); if (ask) $('quiz').click(); const i = names.indexOf(k); show(i, 1); k === 'urogenitalis' ? view('front') : focus(i, picked.side); }; return b; }))));
}
$('q').oninput = e => { const q = plain(e.target.value.trim()); for (const s of $('items').children) { let any = false; for (const b of s.querySelectorAll('button')) { b.hidden = !b.dataset.s.includes(q); b.style.display = b.hidden ? 'none' : ''; any ||= !b.hidden; } s.hidden = !any; } };
$('find').onclick = () => $('list').showModal(); $('about').onclick = () => $('info').showModal();
// ---- vẽ, chỉ khi có thay đổi
function size() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); dirty = true; }
addEventListener('resize', size); size(); orbit.addEventListener('change', () => dirty = true);
const box3 = new THREE.Box3(new THREE.Vector3(-.5, .02, -.4), new THREE.Vector3(.5, 2.05, .4)); let last = 0;
let slow = 0, ratio = Math.min(devicePixelRatio, 2); // máy yếu: hạ độ nét khi chuyển động để đỡ giật
renderer.setAnimationLoop(t => {
  if (last && dirty && t - last < 400) { slow += t - last > 30 ? 1 : -1; slow = Math.max(0, slow); if (slow > 45 && ratio > 1) { ratio = Math.max(1, ratio - .35); slow = 0; renderer.setPixelRatio(ratio); size(); } }
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  if (fly) { fly.k = Math.min(1, fly.k + dt / .7); const e = 1 - (1 - fly.k) ** 3; orbit.target.lerpVectors(fly.t0, fly.t, e); camera.position.lerpVectors(fly.p0, fly.p, e);
    const r = fly.p0.distanceTo(fly.t0) * (1 - e) + fly.p.distanceTo(fly.t) * e, o = camera.position.clone().sub(orbit.target); if (o.length() < .05) o.set(1, 0, 0); camera.position.copy(orbit.target).addScaledVector(o.normalize(), r); if (fly.k === 1) fly = null; }
  else if (!talk.on && !drive.on) box3.clampPoint(orbit.target, orbit.target);
  if (talk.on) { talk.tick(dt, t / 1000); dirty = true; } else if (drive.on) { drive.tick(dt, t / 1000); dirty = true; } else if (move && kind !== 'mri') animate(dt);
  orbit.update(); if (dirty) { dirty = false; for (const m of boardParts) m.visible = camera.position.z > -3.9;
    { const c = camera.position, o = orbit.target, dx = o.x - c.x, dz = o.z - c.z, l = dx * dx + dz * dz || 1; for (const t of tables) { const k = Math.min(1, Math.max(0, ((t.x - c.x) * dx + (t.z - c.z) * dz) / l)); t.set.visible = Math.hypot(c.x + dx * k - t.x, c.z + dz * k - t.z) > .95; } } // bàn che tầm nhìn thì ẩn đi
    renderer.render(scene, camera); }
});
document.fonts?.ready.then(() => dirty = true);
// ---- vóc dáng
const LEVEL = { weight: ['rất gầy', 'gầy', 'trung bình', 'nặng', 'rất nặng'], muscle: ['rất ít cơ', 'ít cơ', 'trung bình', 'nhiều cơ', 'rất nhiều cơ'] };
function syncPanel() {
  const s = model.shape, f = model.sex === 'female'; $('cm').min = f ? 140 : 150; $('cm').max = f ? 185 : 200; $('cm').value = s.cm; $('weight').value = s.weight; $('muscle').value = s.muscle; $('build').value = s.build; readout();
}
function readout() { const s = model.shape, k = v => Math.round(v * 2) + 2, m = model.height; $('cmv').textContent = s.cm + ' cm'; for (const n of ['weight', 'muscle']) $(n + 'v').textContent = LEVEL[n][k(s[n])]; $('est').textContent = `Ước chừng ${Math.round(model.kg)} kg, BMI ${(model.kg / m / m).toFixed(1).replace('.', ',')} (tính từ thể tích của hình).`; }
let queued = false;
for (const n of ['cm', 'weight', 'muscle', 'build']) $(n).oninput = e => { model.shape[n] = n === 'build' ? e.target.value : +e.target.value; if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (kind === 'mri') return; model.update(); H = model.height; readout(); }); } };
$('shape').onclick = () => { const on = $('panel').hidden; if (on && !$('moves').hidden) $('move').click(); $('panel').hidden = !on; card.hidden = on; $('shape').setAttribute('aria-pressed', on); if (on) view('front'); };
$('skin').onchange = e => { tone.value.set(e.target.value); dirty = true; };
$('hair').onclick = e => { const off = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', off); e.currentTarget.textContent = off ? 'Hiện tóc' : 'Ẩn tóc'; bald = off; syncHair(); };
$('reset').onclick = () => { Object.assign(model.shape, { cm: model.sex === 'female' ? 158 : 170, weight: 0, muscle: 0, build: 'mix' }); model.update(); H = model.height; syncPanel(); };
const closePanel = () => { if (!$('panel').hidden) $('shape').click(); if (!$('moves').hidden) $('move').click(); };
// ---- cử động
let move = null, moveT = 0, playing = true, angle = 0;
{ const g = {}; for (const [k, m] of Object.entries(MOVES)) (g[m[0]] ??= []).push([k, m]); $('which').append(...Object.entries(g).map(([n, l]) => { const o = el('optgroup', '', ...l.map(([k, m]) => { const e = el('option', m[1]); e.value = k; return e; })); o.label = n; return o; })); }
const rest = () => { move = null; $('stop').hidden = true; if (model?.bones) setPose(model); dirty = true; };
function start(k) { const m = MOVES[k]; move = k; moveT = 0; angle = 0; playing = true; $('which').value = k; $('stop').hidden = false; $('angleRow').hidden = !m[3]; $('ang').max = m[3]; $('play').textContent = 'Tạm dừng';
  $('moveNote').replaceChildren(el('i', m[2]), m[4] ? `. Tầm vận động tham khảo: ${m[4]}. ` : '. ', m[5]); const [dx, dz] = m[7], h = 2 * Math.tan(camera.fov * Math.PI / 360), up = /raise|sh_flex|sh_abd/.test(k) ? .38 : 0, dist = Math.min(5.6, Math.max((H + .1 + up) / h / .6, 1.1 / h / camera.aspect)); frame(new THREE.Vector3(0, (H + up) / 2 - dist * h * .1, 0), new THREE.Vector3(dx, .04, dz), dist); }
function animate(dt) { const m = MOVES[move]; if (playing) { moveT += dt; dirty = true; } if (!dirty) return;
  if (m[3] && playing) { angle = m[3] * (1 - Math.cos(moveT * 2 * Math.PI / 4.5)) / 2; $('ang').value = angle; }
  if (m[3]) $('angv').textContent = Math.round(angle) + '°';
  const f = p => move === 'walk' ? walk(p, moveT / 1.15) : move === 'breathe' ? breathe(p, moveT) : m[6](p, angle); f.plant = move === 'squat'; setPose(model, f); }
$('which').onchange = e => start(e.target.value);
$('play').onclick = () => { playing = !playing; if (playing && MOVES[move][3]) moveT = Math.acos(1 - 2 * angle / MOVES[move][3]) * 4.5 / 2 / Math.PI; $('play').textContent = playing ? 'Tạm dừng' : 'Chạy tiếp'; };
$('ang').oninput = e => { playing = false; $('play').textContent = 'Chạy tiếp'; angle = +e.target.value; dirty = true; };
$('stop').onclick = $('stop2').onclick = () => { rest(); if (!$('moves').hidden) $('move').click(); view('front'); };
$('move').onclick = () => { const on = $('moves').hidden; if (on && !$('panel').hidden) $('shape').click(); $('moves').hidden = !on; card.hidden = on; $('move').setAttribute('aria-pressed', on); if (on && !move) start('raise'); };
document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { if (b.dataset.m === 'mri') { $('panel').hidden = true; card.hidden = false; $('shape').setAttribute('aria-pressed', false); } use(b.dataset.m); });
// ---- hai nhân vật trò chuyện
const load = async k => models[k] ??= await buildParam(k);
const talk = createTalk({ $, el, scene, camera, frame, load, paint: paintOne,
  onOpen() { closePanel(); if (ask) $('quiz').click(); if (move) rest(); model?.group.removeFromParent(); for (const m of stage) m.visible = false; document.body.classList.add('talking'); $('talkBox').hidden = false; },
  onClose() { for (const m of stage) m.visible = true; document.body.classList.remove('talking'); $('talkBox').hidden = true; use('female'); } });
$('talk').onclick = () => talk.open().catch(e => { console.error(e); $('talkState').textContent = 'Không tải được hai nhân vật. Anh chị kiểm tra mạng rồi thử lại.'; }); $('talkClose').onclick = () => talk.close();
// ---- điều khiển nhân vật
const blocks = [[3.76, -1.5, .26, 1.54]]; for (const { x, z } of tables) blocks.push([x, z, .6, .3], [x + .25, z + .55, .17, .17]);
const drive = createDrive({ $, el, scene, camera, orbit, sun, blocks, load, attach(m) { paintOne(m); models[m.sex] = m; syncHair(); return m; },
  onOpen() { fly = null; closePanel(); if (ask) $('quiz').click(); if (move) rest(); model?.group.removeFromParent(); for (const m of stage) m.visible = false; document.body.classList.add('driving'); $('drive').hidden = false; orbit.enablePan = false; orbit.zoomToCursor = false; },
  onClose(k) { for (const m of stage) m.visible = true; document.body.classList.remove('driving'); $('drive').hidden = true; orbit.enablePan = true; orbit.zoomToCursor = true; use(k); } });
$('go').onclick = () => drive.open(kind === 'male' ? 'male' : 'female').catch(e => { console.error(e); drive.close(); }); $('driveClose').onclick = () => drive.close();
if (new URLSearchParams(location.search).has('code')) finishConnect().catch(e => console.error(e)).then(() => $('talk').click()); else use('female');
if (location.hash === '#test') Object.assign(window, { T: { start, setPose, view, camera, orbit, talk, drive, get model() { return model; }, still(k, u) { start(k); fly = null; playing = false; if (MOVES[k][3]) angle = u * MOVES[k][3]; else moveT = u; dirty = true; } } });
