// Cử động: mỗi động tác là hàm của góc (độ), xoay quanh các trục của tư thế giải phẫu.
// Trục: x sang trái của cơ thể, y lên trên, z ra trước. Bên phải đối xứng với bên trái.
import { Euler, Quaternion, Vector3 } from 'three';
const RAD = Math.PI / 180, E = new Euler(), ID = new Quaternion();
class Pose {
  constructor() { this.q = {}; }
  one(j, x = 0, y = 0, z = 0) { (this.q[j] ??= new Quaternion()).multiply(new Quaternion().setFromEuler(E.set(x * RAD, y * RAD, z * RAD))); }
  side(s, j, x = 0, y = 0, z = 0) { s === 'L' ? this.one(j + 'L', x, y, z) : this.one(j + 'R', x, -y, -z); }
  both(j, x, y, z) { this.side('L', j, x, y, z); this.side('R', j, x, y, z); }
}
// Cánh tay lên cao thì đai vai cùng tham gia
const shoulder = (p, s, x, z) => { const a = Math.max(0, Math.hypot(x, z) - 30) / 150, c = 32 * a * a * (1.6 - .6 * a); p.side(s, 'clav', 0, 0, c); const k = z ? 1 - c / Math.abs(z) : 1; p.side(s, 'uarm', x, 0, z * k); };
const pronate = (p, s, a) => { p.side(s, 'farm', 0, -a * .2, 0); p.side(s, 'twist', 0, -a * .45, 0); p.side(s, 'hand', 0, -a * .35, 0); };
const fist = (p, s, k) => { for (let f = 2; f < 6; f++) { p.side(s, `f${f}1`, -75 * k); p.side(s, `f${f}2`, -95 * k); p.side(s, `f${f}3`, -60 * k); } p.side(s, 'f11', -10 * k, 0, -32 * k); p.side(s, 'f12', -8 * k, 0, -35 * k); p.side(s, 'f13', 0, 0, -45 * k); };
const arms = f => (p, a) => { f(p, 'L', a); f(p, 'R', a); };
const relax = (p, k = 1) => { for (const s of 'LR') { p.side(s, 'uarm', 2 * k, 10 * k, 1 * k); p.side(s, 'farm', -14 * k); pronate(p, s, 85 * k); for (let f = 2; f < 6; f++) { p.side(s, `f${f}1`, -16 * k); p.side(s, `f${f}2`, -20 * k); p.side(s, `f${f}3`, -10 * k); } } };
// Dáng đi: góc khớp theo phần trăm chu kỳ, gần với đường cong thường gặp ở người khỏe
const GAIT = { hip: [[0, 28], [.12, 24], [.3, 5], [.5, -10], [.62, 2], [.75, 25], [.87, 32]], knee: [[0, 4], [.13, 17], [.38, 5], [.5, 10], [.62, 38], [.73, 60], [.86, 28], [.96, 3]], ankle: [[0, 0], [.07, -6], [.2, 3], [.45, 10], [.62, -16], [.75, -2], [.87, 1]] };
const curve = (k, u) => { u -= Math.floor(u); const n = k.length, i = k.findLastIndex(e => e[0] <= u), at = j => { const m = (j % n + n) % n; return [k[m][0] + Math.floor(j / n), k[m][1]]; }, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], h = c[0] - b[0], t = (u - b[0]) / h, m0 = (c[1] - a[1]) / (c[0] - a[0]) * h, m1 = (d[1] - b[1]) / (d[0] - b[0]) * h; return (2 * t ** 3 - 3 * t * t + 1) * b[1] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * c[1] + (t ** 3 - t * t) * m1; };
export function walk(p, u, k = 1) { // k: 0 đứng yên, 1 đi đủ bước
  relax(p);
  for (const [s, o] of [['L', 0], ['R', .5]]) { const h = curve(GAIT.hip, u + o), n = curve(GAIT.knee, u + o), a = curve(GAIT.ankle, u + o); p.side(s, 'thigh', -h * k, 0, -1.5 * k); p.side(s, 'shin', n * k); p.side(s, 'foot', -a * k); p.side(s, 'toes', -Math.max(0, 22 * Math.sin((u + o - .42) * Math.PI / .22)) * ((u + o) % 1 > .42 && (u + o) % 1 < .64) * k);
    const sw = Math.cos((u + o) * 2 * Math.PI); p.side(s, 'uarm', 20 * sw * k); p.side(s, 'farm', (8 * sw - 8) * k); }
  const c = Math.cos(u * 2 * Math.PI) * k; p.one('hips', 2 * k, -5 * c, 0); p.one('spine', 0, 4 * c, 0); p.one('chest', 0, 7 * c, 0); p.one('neck', -1 * k, -6 * c, 0);
}
export function breathe(p, t) { const b = (1 - Math.cos(t * 2 * Math.PI / 4.2)) / 2; p.one('chest', -1.6 * b); p.one('neck', 1.3 * b); p.both('clav', 0, 0, 1.8 * b); p.both('uarm', 0, 0, -1.2 * b); }
const L = f => (p, a) => f(p, 'L', a);
const front = [.45, 1], side = [1, .35];
// [nhóm, tên Việt, tên Anh, góc tối đa minh họa, tầm vận động tham khảo, ghi chú, hàm, hướng nhìn]
export const MOVES = {
  breathe: ['Toàn thân', 'Đứng thở nhẹ', 'Quiet breathing', 0, '', 'Khi hít vào, lồng ngực nâng lên. Cơ hoành là cơ hít vào chính.', null, front],
  walk: ['Toàn thân', 'Đi bộ tại chỗ', 'Walking', 0, '', 'Một chu kỳ dáng đi gồm thì chống, khoảng 60%, và thì lăng, khoảng 40%.', null, side],
  raise: ['Toàn thân', 'Giơ hai tay', 'Raising both arms', 165, '', 'Khớp vai và xương vai cùng tham gia khi đưa tay lên cao.', arms((p, s, a) => { shoulder(p, s, 0, a); p.side(s, 'uarm', 0, 0, 0); }), front],
  squat: ['Toàn thân', 'Ngồi xuống, đứng lên', 'Squat', 100, '', 'Háng, gối và cổ chân cùng gấp. Khi đứng lên, cơ tứ đầu đùi và cơ mông lớn hoạt động mạnh.', (p, a) => { p.one('hips', a * .32); p.one('neck', -a * .22); p.both('thigh', -a * 1.1, 0, a * .1); p.both('shin', a * 1.08, 0, 0); p.both('foot', -a * .3); p.both('uarm', -a * .95 - a * .32 * .3, 0, 0); }, side],
  sh_flex: ['Khớp vai', 'Gấp vai', 'Shoulder flexion', 160, '0 đến 180°', 'Đưa cánh tay ra trước rồi lên trên. Có phần trước cơ delta và cơ ngực lớn.', arms((p, s, a) => { p.side(s, 'clav', 0, 0, a * .1); p.side(s, 'uarm', -a); }), side],
  sh_ext: ['Khớp vai', 'Duỗi vai', 'Shoulder extension', 50, '0 đến 60°', 'Đưa cánh tay ra sau. Có cơ lưng rộng, cơ tròn lớn và phần sau cơ delta.', arms((p, s, a) => p.side(s, 'uarm', a)), side],
  sh_abd: ['Khớp vai', 'Dạng vai', 'Shoulder abduction', 160, '0 đến 180°', 'Đưa cánh tay ra xa thân. Cơ trên gai khởi đầu, cơ delta tiếp tục.', arms((p, s, a) => shoulder(p, s, 0, a)), front],
  sh_lat: ['Khớp vai', 'Xoay ngoài vai', 'Lateral rotation of shoulder', 70, '0 đến 90°', 'Khuỷu gấp 90° để dễ thấy. Có cơ dưới gai và cơ tròn bé.', arms((p, s, a) => { p.side(s, 'uarm', 0, a, 0); p.side(s, 'farm', -90); }), front],
  sh_med: ['Khớp vai', 'Xoay trong vai', 'Medial rotation of shoulder', 55, '0 đến 70°', 'Khuỷu gấp 90° để dễ thấy. Có cơ dưới vai, cơ ngực lớn và cơ lưng rộng.', arms((p, s, a) => { p.side(s, 'uarm', 0, -a, 0); p.side(s, 'farm', -90); }), front],
  el_flex: ['Khuỷu và cẳng tay', 'Gấp khuỷu', 'Elbow flexion', 135, '0 đến 150°', 'Có cơ cánh tay, cơ nhị đầu cánh tay và cơ cánh tay quay. Trở lại là động tác duỗi khuỷu, do cơ tam đầu.', arms((p, s, a) => p.side(s, 'farm', -a)), side],
  pron: ['Khuỷu và cẳng tay', 'Sấp cẳng tay', 'Pronation', 150, 'khoảng 80° mỗi chiều, tính từ tư thế trung gian', 'Xương quay xoay quanh xương trụ. Có cơ sấp tròn và cơ sấp vuông. Trở lại là ngửa cẳng tay.', arms(pronate), front],
  wr_flex: ['Cổ tay và bàn tay', 'Gấp cổ tay', 'Wrist flexion', 70, '0 đến 80°', 'Có cơ gấp cổ tay quay và cơ gấp cổ tay trụ.', arms((p, s, a) => p.side(s, 'hand', -a)), side],
  wr_ext: ['Cổ tay và bàn tay', 'Duỗi cổ tay', 'Wrist extension', 60, '0 đến 70°', 'Có các cơ duỗi cổ tay quay và cơ duỗi cổ tay trụ.', arms((p, s, a) => p.side(s, 'hand', a)), side],
  wr_rad: ['Cổ tay và bàn tay', 'Dạng cổ tay (nghiêng quay)', 'Radial deviation', 20, '0 đến 20°', 'Bàn tay nghiêng về phía ngón cái.', arms((p, s, a) => p.side(s, 'hand', 0, 0, a)), front],
  wr_uln: ['Cổ tay và bàn tay', 'Khép cổ tay (nghiêng trụ)', 'Ulnar deviation', 30, '0 đến 30°', 'Bàn tay nghiêng về phía ngón út.', arms((p, s, a) => p.side(s, 'hand', 0, 0, -a)), front],
  fist: ['Cổ tay và bàn tay', 'Gấp các ngón tay', 'Finger flexion', 90, 'khớp bàn đốt 0 đến 90°', 'Cơ gấp các ngón nông gấp khớp gian đốt gần, cơ gấp các ngón sâu gấp khớp gian đốt xa.', arms((p, s, a) => { p.side(s, 'farm', -70); fist(p, s, a / 90); }), front],
  hip_flex: ['Khớp háng', 'Gấp háng', 'Hip flexion', 100, '0 đến 120°', 'Cơ thắt lưng chậu là cơ gấp chính. Gối gấp theo để chân lên cao hơn.', L((p, s, a) => { p.side(s, 'thigh', -a); p.side(s, 'shin', a * .9); }), side],
  hip_ext: ['Khớp háng', 'Duỗi háng', 'Hip extension', 20, '0 đến 20°', 'Có cơ mông lớn và các cơ đùi sau.', L((p, s, a) => { p.side(s, 'thigh', a); p.side(s, 'foot', a * .4); }), side],
  hip_abd: ['Khớp háng', 'Dạng háng', 'Hip abduction', 40, '0 đến 45°', 'Có cơ mông nhỡ và cơ mông bé.', L((p, s, a) => { p.side(s, 'thigh', 0, 0, a); }), front],
  hip_lat: ['Khớp háng', 'Xoay ngoài háng', 'Lateral rotation of hip', 40, '0 đến 45°', 'Bàn chân hướng ra ngoài. Có các cơ xoay ngoài ngắn và cơ mông lớn.', L((p, s, a) => p.side(s, 'thigh', 0, a, 0)), front],
  hip_med: ['Khớp háng', 'Xoay trong háng', 'Medial rotation of hip', 35, '0 đến 45°', 'Bàn chân hướng vào trong. Có phần trước cơ mông nhỡ và cơ mông bé.', L((p, s, a) => p.side(s, 'thigh', 0, -a, 0)), front],
  kn_flex: ['Khớp gối', 'Gấp gối', 'Knee flexion', 120, '0 đến 135°', 'Có các cơ đùi sau. Trở lại là duỗi gối, do cơ tứ đầu đùi.', L((p, s, a) => p.side(s, 'shin', a)), side],
  an_dor: ['Cổ chân', 'Gấp mu chân', 'Dorsiflexion', 20, '0 đến 20°', 'Mu chân đưa về phía cẳng chân. Có cơ chày trước.', L((p, s, a) => { p.side(s, 'thigh', -25); p.side(s, 'foot', -a); }), side],
  an_pla: ['Cổ chân', 'Gấp gan chân', 'Plantar flexion', 45, '0 đến 50°', 'Mũi chân hướng xuống. Có cơ bụng chân và cơ dép.', L((p, s, a) => { p.side(s, 'thigh', -25); p.side(s, 'foot', a); }), side],
  ne_flex: ['Cổ và thân', 'Gấp cổ', 'Neck flexion', 45, '0 đến 45°', 'Cằm đưa về phía ngực. Có cơ ức đòn chũm hai bên và các cơ dài cổ.', (p, a) => { p.one('neck', a * .5); p.one('head', a * .5); }, side],
  ne_rot: ['Cổ và thân', 'Xoay đầu sang trái', 'Neck rotation', 70, '0 đến 80°', 'Khớp đội trục góp khoảng một nửa. Cơ ức đòn chũm bên phải co làm mặt quay sang trái.', (p, a) => { p.one('neck', 0, a * .45); p.one('head', 0, a * .55); }, front],
  tr_flex: ['Cổ và thân', 'Gấp thân', 'Trunk flexion', 70, 'thay đổi nhiều giữa người với người', 'Phần lớn là ở cột sống thắt lưng và khớp háng.', (p, a) => { p.one('hips', a * .4); p.both('thigh', -a * .4); p.one('spine', a * .35); p.one('chest', a * .25); }, side],
  tr_lat: ['Cổ và thân', 'Nghiêng thân sang trái', 'Lateral flexion of trunk', 30, 'khoảng 0 đến 35°', 'Có cơ chéo bụng, cơ vuông thắt lưng và cơ dựng sống cùng bên.', (p, a) => { p.one('spine', 0, 0, -a * .5); p.one('chest', 0, 0, -a * .5); }, front],
};
/** Đặt khung xương vào tư thế. u: 0..1 theo góc, t: giây. */
export function setPose(model, build, k = 1) {
  const p = new Pose(); build?.(p); const { bones, jointNames, feet, root } = model;
  bones.forEach((b, i) => b.quaternion.slerp(p.q[jointNames[i]] ?? ID, k));
  root.position.y = 0; bones[0].updateMatrix(); let lo = 1e9; const v = new Vector3(); // giữ bàn chân thấp nhất trên mặt sàn
  const M = bones.map(() => null); bones.forEach((b, i) => { b.updateMatrix(); M[i] = b.matrix.clone(); if (model.parent[i] >= 0) M[i].premultiply(M[model.parent[i]]); });
  for (const f of feet) lo = Math.min(lo, v.copy(f.at).applyMatrix4(M[f.bone]).y); root.position.y = -lo;
  let dz = 0; if (build?.plant) for (const f of feet) dz += (v.copy(f.at).applyMatrix4(M[f.bone]).z - f.z) / feet.length; root.position.z = -dz;
}

// ---- cử chỉ khi trò chuyện, t: giây, k: mức 0..1
export function stand(p, t, seed = 0) { relax(p); breathe(p, t + seed); p.one('spine', 0, 1.6 * Math.sin(t * .5 + seed), .9 * Math.sin(t * .37 + seed)); p.one('head', 1.2 * Math.sin(t * .6 + seed), 2.5 * Math.sin(t * .43 + seed * 2), 0); }
const beat = (t, a, b = 0) => Math.sin(t * a + b) * .6 + Math.sin(t * a * 1.7 + b * 2) * .4;
export const GESTURES = {
  explain: (p, t, k) => { for (const [s, b] of [['L', 0], ['R', 2.1]]) { p.side(s, 'uarm', -14 * k, 14 * k, 6 * k); p.side(s, 'farm', (-52 - 16 * beat(t, 2.6, b)) * k); pronate(p, s, -45 * k); p.side(s, 'hand', 8 * beat(t, 3.1, b) * k); } p.one('head', 3 * beat(t, 2.2) * k); },
  point: (p, t, k) => { p.side('R', 'uarm', -48 * k, 0, 4 * k); p.side('R', 'farm', (-28 - 5 * beat(t, 3)) * k); for (const f of [3, 4, 5]) { p.side('R', `f${f}1`, -55 * k); p.side('R', `f${f}2`, -70 * k); } p.one('head', 2 * beat(t, 2.4) * k); },
  think: (p, t, k) => { p.side('R', 'uarm', -38 * k, -22 * k, 0); p.side('R', 'farm', -112 * k); p.side('L', 'uarm', -14 * k, -34 * k, 0); p.side('L', 'farm', -72 * k); p.one('head', 7 * k, 6 * beat(t, 1) * k, 4 * k); },
  wave: (p, t, k) => { p.side('R', 'clav', 0, 0, 8 * k); p.side('R', 'uarm', 0, 0, 58 * k); p.side('R', 'uarm', 0, 80 * k, 0); p.side('R', 'farm', -95 * k); p.side('R', 'hand', 0, 0, 22 * Math.sin(t * 8) * k); },
  nod: (p, t, k) => { p.one('neck', 5 * (1 - Math.cos(t * 6)) * k); p.one('head', 5 * (1 - Math.cos(t * 6)) * k); },
  shake: (p, t, k) => { p.one('head', 0, 14 * Math.sin(t * 5) * k, 0); },
  laugh: (p, t, k) => { p.one('chest', (3 + 2 * Math.sin(t * 13)) * k); p.one('head', -7 * k); p.both('clav', 0, 0, (3 + 2 * Math.sin(t * 13)) * k); p.both('farm', -24 * k); },
  shrug: (p, t, k) => { p.both('clav', 0, 0, 13 * k); p.both('uarm', 0, 26 * k, 6 * k); p.both('farm', -66 * k); for (const s of 'LR') pronate(p, s, -60 * k); p.one('head', 0, 0, 6 * k); },
};
