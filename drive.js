// Điều khiển nhân vật đi trong phòng: cần ảo và nút trên điện thoại, phím mũi tên hoặc WASD trên máy tính
import * as THREE from 'three';
import { MOVES, GESTURES, setPose, walk, stand } from './motion.js';
const ACTS = { wave: 'Vẫy tay', raise: 'Giơ tay', point: 'Chỉ tay', squat: 'Ngồi xổm' }, R = .27, FLOOR = -.08;
const KEY = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// vật cản: hình chữ nhật [x, z, nửa rộng, nửa sâu]
export function collide(p, blocks, half = 3.92) { // đẩy nhân vật ra khỏi vật cản, vẫn trượt được dọc theo mép
  for (let n = 0; n < 3; n++) for (const [x, z, w, d] of blocks) { const qx = Math.min(x + w, Math.max(x - w, p.x)), qz = Math.min(z + d, Math.max(z - d, p.z)), dx = p.x - qx, dz = p.z - qz, l = Math.hypot(dx, dz);
    if (l >= R) continue; if (l > 1e-6) { p.x = qx + dx / l * R; p.z = qz + dz / l * R; } else { const ex = w + R - Math.abs(p.x - x), ez = d + R - Math.abs(p.z - z); if (ex < ez) p.x += ex * (p.x < x ? -1 : 1); else p.z += ez * (p.z < z ? -1 : 1); } }
  p.x = Math.min(half - R, Math.max(R - half, p.x)); p.z = Math.min(half - R, Math.max(R - half, p.z)); return p;
}
export function createDrive({ $, el, scene, camera, orbit, sun, blocks, load, attach, onOpen, onClose }) {
  const pad = $('pad'), knob = $('knob'), keys = new Set(), stick = new THREE.Vector2(), node = new THREE.Group(), last = new THREE.Vector3(), sun0 = sun.position.clone(), aim0 = sun.target.position.clone();
  let model, sex = 'female', go = 0, u = 0, act = null, actT = 0, id = null, near = 0;
  const release = () => { id = null; stick.set(0, 0); knob.style.transform = ''; };
  const drag = e => { const b = pad.getBoundingClientRect(), r = b.width / 2, x = (e.clientX - b.left - r) / (r * .62), y = (e.clientY - b.top - r) / (r * .62), l = Math.max(1, Math.hypot(x, y)); stick.set(x / l, -y / l); knob.style.transform = `translate(${x / l * r * .62}px,${y / l * r * .62}px)`; };
  pad.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { pad.setPointerCapture(id); } catch {} drag(e); e.preventDefault(); });
  pad.addEventListener('pointermove', e => e.pointerId === id && drag(e)); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, e => e.pointerId === id && release());
  addEventListener('keydown', e => { if (!me.on || e.metaKey || e.ctrlKey || e.altKey) return; if (KEY[e.code]) { keys.add(e.code); e.preventDefault(); } const n = +e.key - 1; if (Object.keys(ACTS)[n]) doAct(Object.keys(ACTS)[n]); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); release(); });
  const doAct = k => { act = k; actT = 0; };
  $('acts').append(...Object.entries(ACTS).map(([k, n]) => { const b = el('button', n); b.dataset.act = k; b.onclick = () => doAct(k); return b; }));
  $('driveStop').onclick = () => { act = null; keys.clear(); release(); };
  $('driveSwap').onclick = () => put(sex === 'female' ? 'male' : 'female');
  async function put(k) { const m = await load(k); if (!me.on) return; model?.group.removeFromParent(); model = attach(m); sex = k; node.add(m.group); setPose(m); act = null; $('driveSwap').textContent = k === 'female' ? 'Đổi sang nam' : 'Đổi sang nữ'; }
  const me = { on: false, get at() { return node.position; }, get dir() { return node.rotation.y; },
    async open(k) { if (me.on) return; me.on = true; onOpen(); await put(k); if (!me.on) return; node.position.set(0, FLOOR, .4); node.rotation.y = Math.PI; go = 0; scene.add(node); near = innerWidth < innerHeight ? 3.8 : 3.2;
      orbit.target.set(0, model.height * .6, .4); camera.position.set(0, model.height * .6 + .75, .4 + near); last.copy(node.position); orbit.update(); },
    close() { if (!me.on) return; me.on = false; keys.clear(); release(); node.removeFromParent(); if (model) { model.group.removeFromParent(); setPose(model); } model = null; sun.position.copy(sun0); sun.target.position.copy(aim0); onClose(sex); },
    tick(dt, t) {
      if (!model) return; let x = stick.x, y = stick.y; for (const k of keys) { x += KEY[k][0]; y += KEY[k][1]; } let l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; l = 1; } if (l < .12) l = 0;
      const p = node.position; let want = 0, turn = 0;
      if (l) { const f = Math.atan2(orbit.target.x - camera.position.x, orbit.target.z - camera.position.z); want = f - Math.atan2(x, y); turn = wrap(want - node.rotation.y); node.rotation.y += turn * Math.min(1, dt * 9); if (act && actT > .3) act = null; }
      go += ((l && Math.abs(turn) < 1.4 ? .45 + .55 * l : 0) - go) * Math.min(1, dt * 8); const pace = .55 + .6 * go; u += dt * pace;    // bước dài và nhịp cùng tăng theo cần
      if (go > .02) { const v = .64 * model.height * go * pace * dt; p.x += Math.sin(node.rotation.y) * v; p.z += Math.cos(node.rotation.y) * v; collide(p, blocks); }
      actT += dt; const m = MOVES[act], len = m ? 4.5 : 3, k = act && actT < len ? Math.sin(Math.min(1, actT / .4, (len - actT) / .5) * Math.PI / 2) : 0; if (act && actT >= len) act = null;
      const f = q => { if (go > .1) return walk(q, u, go); if (m && k) return m[6](q, m[3] * (1 - Math.cos(actT / len * 2 * Math.PI)) / 2); stand(q, t); if (k && GESTURES[act]) GESTURES[act](q, actT, k); };
      f.plant = act === 'squat'; setPose(model, f, 1 - Math.exp(-dt * 10));
      // máy quay đi theo, từ từ vòng ra sau lưng khi đi, không chui qua tường
      const dx = p.x - last.x, dz = p.z - last.z; last.copy(p); orbit.target.x += dx; orbit.target.z += dz; camera.position.x += dx; camera.position.z += dz; orbit.target.x += (p.x - orbit.target.x) * Math.min(1, dt * 6); orbit.target.z += (p.z - orbit.target.z) * Math.min(1, dt * 6); orbit.target.y += (model.height * .6 - orbit.target.y) * Math.min(1, dt * 4);
      const o = camera.position.clone().sub(orbit.target), s = new THREE.Spherical().setFromVector3(o); if (l) s.theta += wrap(node.rotation.y + Math.PI - s.theta) * Math.min(1, dt * .9 * Math.max(0, y + .35) * go);
      s.radius += (near - s.radius) * Math.min(1, dt * 1.5); o.setFromSpherical(s); let c = 1; for (const a of ['x', 'z']) { const e = orbit.target[a] + o[a]; if (Math.abs(e) > 3.8) c = Math.min(c, Math.max(.25, (3.8 * Math.sign(e) - orbit.target[a]) / o[a])); } camera.position.copy(orbit.target).addScaledVector(o, c);
      sun.position.set(sun0.x + p.x, sun0.y, sun0.z + p.z); sun.target.position.set(aim0.x + p.x, aim0.y, aim0.z + p.z);
    } };
  return me;
}
