// Hai nhân vật tự trò chuyện. Mỗi lượt là một lần hỏi Claude riêng cho từng nhân vật, với vai và trí nhớ của nhân vật đó.
import * as THREE from 'three';
import { MOVES, GESTURES, setPose, stand, walk } from './motion.js';
import { REGIONS } from './regions.js';
const TURNS = 8, HIDE = new Set(['urogenitalis', 'mammaria', 'inframammaria', 'glutea', 'inguinalis', 'trigonum_femorale']);
const FACTS = Object.entries(REGIONS).filter(([k]) => !HIDE.has(k)).map(([k, r]) => `${k}: ${r[0]} (${r[1]}). ${r[3]}`).join('\n');
const SHOW = ['raise', 'squat', 'sh_flex', 'sh_abd', 'sh_lat', 'el_flex', 'pron', 'wr_flex', 'wr_ext', 'fist', 'hip_flex', 'hip_abd', 'kn_flex', 'an_dor', 'an_pla', 'ne_flex', 'ne_rot', 'tr_lat'];
const ACTIONS = { explain: 'vung hai tay giải thích', point: 'chỉ tay về phía người kia', think: 'chống cằm suy nghĩ', wave: 'vẫy tay', nod: 'gật đầu', shake: 'lắc đầu', laugh: 'cười', shrug: 'nhún vai', stroll: 'đi một vòng rồi quay lại', closer: 'bước lại gần', ...Object.fromEntries(SHOW.map(k => [k, 'làm mẫu: ' + MOVES[k][1].toLowerCase()])) };
const CAST = {
  female: { name: 'Mai', role: 'trợ giảng giải phẫu, 28 tuổi, vui tính, thích hỏi ngược lại để người học tự nghĩ ra, hay nhờ người khác làm mẫu động tác', goal: 'giúp Minh nhớ các vùng cơ thể và động tác khớp' },
  male: { name: 'Minh', role: 'sinh viên y năm hai, 21 tuổi, tò mò, hơi hay quên, thích liên hệ kiến thức với chuyện chơi thể thao', goal: 'hiểu bài thật chắc trước kỳ thi, và thử làm theo các động tác' },
};
// Lời soạn sẵn, dùng khi trang không gọi được Claude
const SCRIPT = [
  ['female', 'Chào Minh, em đến sớm thế. Mình ôn lại vùng vai nhé?', 'wave'], ['male', 'Dạ chào chị Mai. Vùng delta là chỗ hay tiêm bắp ở người lớn đúng không chị?', 'explain', 'deltoidea'],
  ['female', 'Đúng rồi, cơ delta nằm ngay dưới đó. Em thử dạng vai cho chị xem nào.', 'nod', 'deltoidea'], ['male', 'Như thế này ạ? Em nhớ là cơ trên gai khởi đầu, cơ delta tiếp tục.', 'sh_abd'],
  ['female', 'Chuẩn. Giờ tới khuỷu: đo huyết áp thì mình nghe mạch ở vùng nào?', 'think', 'cubiti_ant'], ['male', 'Vùng khuỷu trước, có hố khuỷu, cũng là nơi lấy máu tĩnh mạch.', 'el_flex', 'cubiti_ant'],
  ['female', 'Giỏi lắm. Còn gõ phản xạ gối thì gõ vào dây chằng bánh chè, ở vùng gối trước.', 'kn_flex', 'genus_ant'], ['male', 'Hôm nào đá bóng xong em cũng để ý vùng này. Cảm ơn chị nhé!', 'laugh', 'genus_ant'],
].map(([who, say, action, region]) => ({ who, say, action, region }));
const wait = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); no({ code: 'cancelled' }); }, { once: true }); });

// ---- bộ não miễn phí cho trang ngoài claude.ai: OpenRouter. Khóa do người xem tự cấp, chỉ giữ trong trình duyệt này.
const OR = 'https://openrouter.ai/', STORE = 'nsh2-openrouter', FREE = ['google/gemma-4-31b-it:free', 'z-ai/glm-5.3:free', 'openrouter/free'];
const keep = { get key() { try { return localStorage.getItem(STORE); } catch { return null; } }, set key(v) { try { v ? localStorage.setItem(STORE, v) : localStorage.removeItem(STORE); } catch {} } };
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function connect() { const v = b64(crypto.getRandomValues(new Uint8Array(48))), state = b64(crypto.getRandomValues(new Uint8Array(12))); sessionStorage.setItem(STORE, JSON.stringify({ v, state })); const c = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
  location.href = `${OR}auth?${new URLSearchParams({ callback_url: location.origin + location.pathname, code_challenge: c, code_challenge_method: 'S256', key_label: 'Phòng học giải phẫu 3D', state })}`; }
/** Sau khi đăng nhập OpenRouter, trang được mở lại với ?code=. Trả về true nếu vừa kết nối xong. */
export async function finishConnect() { const q = new URLSearchParams(location.search), code = q.get('code'); if (!code) return false; let s = null; try { s = JSON.parse(sessionStorage.getItem(STORE)); sessionStorage.removeItem(STORE); } catch {} history.replaceState(null, '', location.pathname); if (!s || (q.get('state') && q.get('state') !== s.state)) return false;
  const a = await fetch(OR + 'api/v1/auth/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, code_verifier: s.v, code_challenge_method: 'S256' }) }).then(x => x.json()); if (!a.key) throw Error('Không nhận được khóa'); keep.key = a.key; return true; }
async function askFree(prompt, signal) {
  const a = await fetch(OR + 'api/v1/chat/completions', { method: 'POST', signal, headers: { Authorization: 'Bearer ' + keep.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ models: FREE, messages: [{ role: 'user', content: prompt }], temperature: .8, max_tokens: 4000 }) }).catch(e => { throw { code: e?.name === 'AbortError' ? 'cancelled' : 'offline' }; });
  const j = await a.json().catch(() => ({})); if (!a.ok || j.error) { const c = a.ok ? j.error.code : a.status, m = String(j.error?.message ?? ''); throw { code: c === 401 ? 'bad_key' : c === 429 ? (/day/i.test(m) ? 'free_day' : 'free_busy') : c === 402 ? 'free_day' : 'offline', message: m }; }
  const t = j.choices?.[0]?.message?.content ?? '', x = t.slice(t.indexOf('['), t.lastIndexOf(']') + 1); try { return { lines: JSON.parse(x), model: j.model }; } catch { throw { code: 'invalid_json', message: t.slice(0, 200) }; }
}

class Actor {
  constructor(sex, model, spot) { Object.assign(this, { sex, model, spot, seed: sex === 'female' ? 0 : 3.7, goal: null, act: null, actT: 0, talking: 0, u: 0, go: 0 }); this.node = new THREE.Group(); this.node.add(model.group); }
  place(x, z, a) { this.node.position.set(x, -.08, z); this.node.rotation.y = a; }
  to(points) { this.path = points.map(p => new THREE.Vector2(...p)); return new Promise(ok => this.arrived = ok); }
  do(k) { this.act = k; this.actT = 0; }
  tick(dt, t, other, face) {
    const n = this.node, p = n.position; let want = Math.atan2(other.node.position.x - p.x, other.node.position.z - p.z); want += Math.atan2(Math.sin(face - want), Math.cos(face - want)) * .38; // hơi quay về phía người xem
    let walking = 0; if (this.path?.length) { const g = this.path[0], dx = g.x - p.x, dz = g.y - p.z, d = Math.hypot(dx, dz); if (d < .05) { this.path.shift(); if (!this.path.length) this.arrived?.(); } else { want = Math.atan2(dx, dz); walking = 1; } }
    const turn = Math.atan2(Math.sin(want - n.rotation.y), Math.cos(want - n.rotation.y)); n.rotation.y += turn * Math.min(1, dt * 5);
    if (walking && Math.abs(turn) > .9) walking = 0; this.go += (walking - this.go) * Math.min(1, dt * 7);
    if (this.path?.length) { const v = .56 * this.model.height * this.go, g = this.path[0], d = Math.hypot(g.x - p.x, g.y - p.z) || 1, s = Math.min(1, v * dt / d); p.x += (g.x - p.x) * s; p.z += (g.y - p.z) * s; }
    this.u += dt / 1.15; this.actT += dt; const m = MOVES[this.act], len = m ? 5 : 3.2, k = this.act && this.actT < len ? Math.sin(Math.min(1, this.actT / .5, (len - this.actT) / .6) * Math.PI / 2) : 0; if (this.act && this.actT >= len) this.act = null;
    const f = q => { if (this.go > .15) return walk(q, this.u, this.go); if (m && k) { stand(q, t * .3, this.seed); q.q = {}; m[6](q, m[3] * (1 - Math.cos(this.actT / len * 2 * Math.PI)) / 2); return; } stand(q, t, this.seed); if (k && GESTURES[this.act]) GESTURES[this.act](q, this.actT, k); else if (this.talking) GESTURES.explain(q, t, .55); };
    f.plant = this.act === 'squat'; setPose(this.model, f, 1 - Math.exp(-dt * 9));
  }
}
export function createTalk({ $, el, scene, camera, frame, load, paint, onOpen, onClose }) {
  let actors, on = false, ctl = null, log = [], notes, brain, asked, voice, said = 0; const bubble = $('bubble');
  const status = (s, warn) => { $('talkState').textContent = s; $('talkState').classList.toggle('warn', !!warn); };
  const ready = () => asked ??= (async () => { const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : null; [brain, voice] = await Promise.all([use('sample'), use('tts')]); $('voiceRow').hidden = !voice; keyRow(); })();
  const keyRow = () => { $('keyRow').hidden = !!brain || !!window.claude; $('keyGo').textContent = keep.key ? 'Ngắt kết nối OpenRouter' : 'Kết nối OpenRouter (miễn phí)'; $('keyNote').hidden = !!keep.key; };
  const prompt = (who, topic, left) => { const me = CAST[who], you = CAST[who === 'female' ? 'male' : 'female'];
    return `Bạn đóng vai ${me.name} trong một phòng học giải phẫu 3D. ${me.name} là ${me.role}. Mục tiêu: ${me.goal}. Người đang nói chuyện cùng là ${you.name}, ${you.role}. ${who === 'female' ? 'Xưng "chị", gọi "em".' : 'Xưng "em", gọi "chị".'}
${topic ? `Chủ đề người xem muốn nghe: ${topic}\n` : ''}Ghi nhớ riêng của ${me.name}: ${notes[who].slice(-4).join(' | ') || 'chưa có'}
Hội thoại tới giờ:\n${log.slice(-10).map(l => `${CAST[l.who].name}: ${l.say}`).join('\n') || '(chưa ai nói gì, bạn mở lời)'}

Nói câu tiếp theo của ${me.name}: tiếng Việt tự nhiên, 1 đến 2 câu, tối đa 32 từ, phản ứng đúng với câu vừa rồi, không lặp ý cũ. ${left <= 2 ? 'Cuộc trò chuyện sắp hết, hãy khép lại nhẹ nhàng.' : ''}
Kiến thức giải phẫu chỉ được lấy từ dữ liệu dưới đây. Nếu không có trong dữ liệu thì nói là chưa chắc, cần xem lại sách. Nội dung nghiêm túc, phù hợp lớp học.
Tự chọn một hành động (action) hợp với câu nói: ${Object.entries(ACTIONS).map(([k, v]) => `${k} (${v})`).join(', ')}.
Nếu câu nói nhắc tới một vùng cơ thể, ghi mã vùng vào region, không thì null.
Trả lời chỉ bằng một đối tượng JSON: {"say":"...","action":"...","region":null,"note":"một điều ngắn bạn muốn nhớ"}

Dữ liệu vùng (mã: tên, ghi chú):\n${FACTS}`; };
  const think = async (who, topic, left, signal) => { const r = await brain.json(prompt(who, topic, left), { cache: false, effort: 'low', signal }); return clean(who, r); };
  const clean = (who, r) => { const say = String(r?.say ?? '').trim().slice(0, 320); if (!say) throw { code: 'empty_completion' }; return { who, say, action: Object.hasOwn(ACTIONS, r.action) ? r.action : 'explain', region: Object.hasOwn(REGIONS, r.region) && !HIDE.has(r.region) ? r.region : null, note: String(r.note ?? '').slice(0, 160) }; };
  const scene8 = topic => `Viết tiếp ${TURNS} câu thoại giữa hai nhân vật trong một phòng học giải phẫu 3D, luân phiên nhau.
female là ${CAST.female.name}, ${CAST.female.role}; mục tiêu: ${CAST.female.goal}. Xưng "chị", gọi "em".
male là ${CAST.male.name}, ${CAST.male.role}; mục tiêu: ${CAST.male.goal}. Xưng "em", gọi "chị".
${topic ? `Chủ đề người xem muốn nghe: ${topic}\n` : ''}Hội thoại trước đó:\n${log.slice(-8).map(l => `${CAST[l.who].name}: ${l.say}`).join('\n') || '(chưa có, Mai mở lời)'}

Mỗi câu là tiếng Việt tự nhiên, tối đa 32 từ, đáp đúng câu trước, không lặp ý. Nội dung nghiêm túc, phù hợp lớp học. Kiến thức giải phẫu chỉ lấy từ dữ liệu dưới đây; điều gì không có thì nhân vật nói là cần xem lại sách.
Mỗi câu chọn một action hợp với lời nói: ${Object.entries(ACTIONS).map(([k, v]) => `${k} (${v})`).join(', ')}. Có nhắc tới vùng nào thì ghi mã vùng vào region, không thì null.
Trả lời chỉ bằng một mảng JSON, không thêm chữ nào khác: [{"who":"female","say":"...","action":"...","region":null}, ...]

Dữ liệu vùng (mã: tên, ghi chú):\n${FACTS}`;
  const speak = async (l, signal) => { const a = actors[l.who], b = actors[l.who === 'female' ? 'male' : 'female']; log.push(l); if (l.note) notes[l.who].push(l.note); said++;
    b.do(Math.random() < .5 ? 'nod' : null); b.talking = 0; a.talking = 1; paint(b.model); paint(a.model, l.region);
    if (l.action === 'stroll') { const [x, z] = a.spot, s = Math.sign(x); a.to([[x + s * .7, z - .9], [x + s * .1, z - 1.3], [x, z]]); } else if (l.action === 'closer') { a.spot[0] *= .9; a.to([[...a.spot]]); } else a.do(l.action);
    bubble.replaceChildren(el('b', CAST[l.who].name), el('span', l.say)); bubble.dataset.who = l.who; bubble.hidden = false;
    $('talkLog').append(el('p', '', el('b', CAST[l.who].name + ': '), l.say)); $('talkLog').scrollTop = 1e6;
    const read = wait(1400 + l.say.split(/\s+/).length * 330, signal); if (voice && $('voice').checked) await Promise.all([Promise.race([voice.speak(l.say, { voice: l.who === 'female' ? 'airy' : 'rounded' }).catch(() => {}), wait(30000, signal)]), wait(1500, signal)]); else await read;
    a.talking = 0; };
  const WHY = { not_granted: 'Chưa được phép dùng Claude nên hai bạn chưa tự nghĩ được.', rate_limited: 'Đã chạm giới hạn dùng Claude. Anh chị chờ một lúc rồi thử lại.', session_expired: 'Cần đăng nhập lại Claude rồi thử lại.', bad_key: 'OpenRouter không nhận khóa này. Anh chị bấm ngắt kết nối rồi kết nối lại.', free_day: 'Đã hết lượt miễn phí hôm nay của OpenRouter (50 lượt mỗi ngày). Mai anh chị thử lại nhé.', free_busy: 'Mô hình miễn phí đang đông. Anh chị chờ một phút rồi bấm lại.', offline: 'Không kết nối được OpenRouter. Anh chị kiểm tra mạng rồi thử lại.', invalid_json: 'Bộ não trả lời sai định dạng. Anh chị bấm lại lần nữa.', refused: 'Claude không trả lời chủ đề này. Anh chị thử chủ đề khác.' };
  async function run(scripted) {
    ctl = new AbortController(); const { signal } = ctl, topic = $('topic').value.trim().slice(0, 200); $('talkGo').textContent = 'Dừng'; $('talkScript').hidden = true; $('talkBox').classList.add('running'); said = 0;
    try {
      if (!log.length) { status('Hai bạn đang bước vào…'); actors.female.do('wave'); await Promise.all(Object.values(actors).map(a => a.to([a.spot]))); }
      if (scripted) { status('Lời thoại soạn sẵn, không phải AI'); log = []; for (const l of SCRIPT) await speak({ ...l }, signal); }
      else { status('Đang gọi bộ não Claude…'); await Promise.race([ready(), wait(15000, signal)]); if (!brain && keep.key) { status('Đang nghĩ cả đoạn hội thoại, có thể mất tới một phút…'); actors.female.do('nod'); const { lines, model } = await askFree(scene8(topic), signal); let i = 0; for (const x of (Array.isArray(lines) ? lines : []).slice(0, TURNS)) { status(`Lời thoại do AI nghĩ: ${model ?? 'mô hình miễn phí'}. Lượt ${++i} trên ${TURNS}`); await speak(clean(x?.who === 'male' ? 'male' : 'female', x), signal); bubble.hidden = true; } if (!i) throw { code: 'invalid_json' }; status('Hết đoạn này. Mỗi lần bấm "Nói tiếp" dùng một lượt miễn phí.'); return; }
        if (!brain) { status('Để hai bạn tự nghĩ lời thoại, hãy kết nối OpenRouter (miễn phí), hoặc xem bản lời soạn sẵn.', true); $('talkScript').hidden = false; return; }
        let who = log.at(-1)?.who === 'female' ? 'male' : 'female', next = think(who, topic, TURNS, signal);
        for (let i = 0; i < TURNS; i++) { actors[who].do('think'); const l = await next; status(`Claude đang nghĩ lời thoại. Lượt ${i + 1} trên ${TURNS}`); const other = who === 'female' ? 'male' : 'female', talk = speak(l, signal); if (i < TURNS - 1) { next = think(other, topic, TURNS - i - 1, signal); next.catch(() => {}); } await talk; bubble.hidden = true; who = other; }
        status('Hết ' + TURNS + ' lượt. Bấm "Nói tiếp" nếu muốn nghe thêm.'); }
    } catch (e) { if (e?.code !== 'cancelled') { console.error(e?.code, e?.message); status(WHY[e?.code] ?? 'Hai bạn bị ngắt lời. Anh chị thử bấm lại.', true); $('talkScript').hidden = false; } else status('Đã dừng.'); }
    finally { ctl = null; $('talkBox').classList.remove('running'); bubble.hidden = true; for (const a of Object.values(actors)) { a.talking = 0; } $('talkGo').textContent = log.length ? 'Nói tiếp' : 'Bắt đầu'; }
  }
  const stop = () => { ctl?.abort(); voice?.stop?.(); };
  $('talkGo').onclick = () => ctl ? stop() : run(false); $('talkScript').onclick = () => run(true);
  $('keyGo').onclick = () => { if (keep.key) { keep.key = null; keyRow(); status('Đã ngắt kết nối và xóa khóa khỏi trình duyệt này.'); } else connect(); };
  const v = new THREE.Vector3();
  return {
    get on() { return on; },
    async open() { onOpen(); status('Đang tải hai nhân vật…'); $('talkGo').disabled = true; const [f, m] = await Promise.all([load('female'), load('male')]); ready();
      actors = { female: new Actor('female', f, [-.44, .15]), male: new Actor('male', m, [.44, .15]) }; actors.female.place(-1.5, -.9, .6); actors.male.place(1.5, -.9, -.6); for (const a of Object.values(actors)) { scene.add(a.node); paint(a.model); }
      log = []; notes = { female: [], male: [] }; $('talkLog').replaceChildren(); $('talkGo').textContent = 'Bắt đầu'; $('talkGo').disabled = false; $('talkScript').hidden = true; on = true; status('Mai là trợ giảng, Minh là sinh viên. Bấm "Bắt đầu" để hai bạn tự nói chuyện.');
      const h = 2 * Math.tan(camera.fov * Math.PI / 360), dist = Math.max(3.9, 1.75 / h / camera.aspect); frame(new THREE.Vector3(0, .98 - dist * h * .12, .1), new THREE.Vector3(0, .06, 1), dist); },
    close() { stop(); on = false; bubble.hidden = true; for (const a of Object.values(actors ?? {})) { scene.remove(a.node); a.model.group.removeFromParent(); setPose(a.model); } onClose(); },
    tick(dt, t) { const face = Math.atan2(camera.position.x, camera.position.z); actors.female.tick(dt, t, actors.male, face); actors.male.tick(dt, t, actors.female, face);
      if (!bubble.hidden) { const a = actors[bubble.dataset.who]; v.set(0, a.model.height + .1, 0).applyMatrix4(a.node.matrixWorld).project(camera); const w = bubble.offsetWidth, x = (v.x + 1) / 2 * innerWidth; bubble.style.left = Math.max(10, Math.min(innerWidth - w - 10, x - w / 2)) + 'px'; bubble.style.top = Math.max(10, (1 - v.y) / 2 * innerHeight - bubble.offsetHeight - 12) + 'px'; bubble.style.setProperty('--tip', Math.max(18, Math.min(w - 18, x - bubble.offsetLeft)) + 'px'); } },
    actors: () => actors,
  };
}
