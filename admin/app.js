'use strict';
/* 모아온 관리자 화면 (2026-11-26 새로 만듦).
   메뉴는 넷: 오늘 할 일 / 고객 / 책 만들기 / 설정(관리자만).
   원칙: 쉬운 말, 상태는 색+아이콘+글자, 한 카드에 할 일 하나, 지금 눌러야 할 큰 버튼 하나.
   사용자가 입력한 값은 모두 esc()를 거쳐 화면에 넣습니다. */
const root = document.getElementById('app');
let ME = null, META = null, TEAM = [], QUESTIONS = [], CUR = null;
const RECS = {};   // 녹음 카드가 쓰는 자료 (녹음 번호 → 자료)
try { history.scrollRestoration = 'manual'; } catch (e) {}
let QUEUE = {};    // 질문 보내기 카드 상태 (고객 번호 → 자료)

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, el) => (el || document).querySelector(sel);
// 날짜 글자 그대로 1년 더한다 (Date로 바꾸면 시간대 때문에 하루 일찍 나왔다). 2월 29일은 다음 해 2월 28일로.
const addYear = d => { const [y, m, day] = String(d).split('-'); return `${+y + 1}-${m}-${m === '02' && day === '29' ? '28' : day}`; };
const isAdmin = () => ME && ME.role === 'admin';

async function api(method, path, body) {
  try {
    return await API.call(method, path, body);
  } catch (e) {
    if (e.status === 401 && !/login|setup|state/.test(path)) { ME = null; boot(); }
    throw e;
  }
}

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };

/* ---------- 시작 ---------- */
async function boot() {
  const st = await api('GET', '/state');
  if (st.needsSetup) return renderAuth(true);
  if (!st.loggedIn) return renderAuth(false);
  if (st.pending) return renderPending();
  ME = await api('GET', '/me');
  META = await api('GET', '/meta');
  TEAM = await api('GET', '/team');
  route();
}

function renderAuth(setup) {
  let idle = false; try { idle = sessionStorage.getItem('moaon-idle') === '1'; sessionStorage.removeItem('moaon-idle'); } catch (e) {}
  root.innerHTML = `<div class="login card"><div class="login-brand" aria-hidden="true"></div><h1>모아온 관리자</h1>${idle ? '<p class="box warn">30분 동안 쓰지 않아서 자동으로 나갔어요. 다시 들어와 주세요.</p>' : ''}
    <p class="sub">${setup ? '처음 실행이에요. 설정 코드로 관리자 계정을 만들어 주세요.' : '이메일과 비밀번호를 넣어 주세요.'}</p>
    <form data-form="${setup ? 'setup' : 'login'}">
      ${setup ? '<label for="sc">설정 코드</label><input id="sc" name="code" type="text" required autocomplete="off"><label for="sn">이름</label><input id="sn" name="name" type="text" required autocomplete="name">' : ''}
      <label for="e">이메일</label><input id="e" name="email" type="email" required autocomplete="username">
      <label for="p">비밀번호${setup ? ' (6자 이상)' : ''}</label><input id="p" name="password" type="password" required autocomplete="${setup ? 'new-password' : 'current-password'}">
      <p><button class="btn big" type="submit">${setup ? '계정 만들기' : '들어가기'}</button></p>
    </form>
    <p class="muted">계정은 관리자가 만들어 줍니다. 허가된 팀원만 쓸 수 있어요.</p><p><a class="btn sub-btn" href="?demo=1#/">가상 고객으로 둘러보기 (체험)</a></p></div>`;
}

function renderPending() {
  root.innerHTML = `<div class="login card"><h1>승인을 기다리고 있어요</h1>
    <p class="sub">로그인은 되었지만 아직 관리자가 역할을 정하지 않았어요. 관리자에게 승인을 부탁해 주세요.</p>
    <p class="row"><button class="btn sub-btn" data-act="reload">다시 확인</button><button class="btn sub-btn" data-act="logout">나가기</button></p></div>`;
}

/* 비밀번호 칸마다 '보기' 버튼을 붙인다 */
new MutationObserver(() => {
  document.querySelectorAll('input[type=password]').forEach(i => {
    if (i.dataset.pw) return;
    i.dataset.pw = '1';
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn small sub-btn pw-btn'; b.dataset.act = 'pw-toggle';
    b.textContent = '보기'; b.setAttribute('aria-label', '비밀번호 보기');
    i.insertAdjacentElement('afterend', b);
  });
}).observe(document.getElementById('app'), { childList: true, subtree: true });

/* ---------- 라우팅 ----------
   예전 주소(#/queue, #/recordings, #/questions …)도 새 위치로 보낸다. */
const OLD_TAB = { overview: 'progress', tr: 'progress', story: 'progress', plan: 'questions', consent: 'info' };
const OLD_PAGE = { queue: '', recordings: '', questions: 'settings/bank', destruction: 'settings/destroy', team: 'settings/team', activity: 'settings/activity', usage: 'settings/ai', skills: 'settings/help', security: 'settings/help' };
window.addEventListener('hashchange', () => { if (ME) route(); });
let routeSeq = 0;
function route() {
  const seq = ++routeSeq;
  // 주소 끝의 '#send'처럼 붙은 자리(anchor)는 화면을 그린 뒤 그 칸을 열어 보여 준다
  const [path, anchor] = (location.hash || '#/').slice(1).split('#');
  const paint = (html, active, focus) => { if (seq === routeSeq) view(html, active, anchor || focus); };
  const [a, b, c] = path.split('/').filter(Boolean);
  if (a in OLD_PAGE) { location.replace('#/' + OLD_PAGE[a]); return; }
  const go = guard(async () => {
    if (!a) return paint(await pageToday(), 'today');
    if (a === 'customers') { paint(await pageCustomers(), 'customers'); if (seq === routeSeq) restoreCustomers(); return; }
    if (a === 'customer') return paint(await pageCustomer(+b, OLD_TAB[c] || c || 'progress'), 'customers');
    if (a === 'studio') return paint(await Studio.page(b), 'studio');
    if (a === 'settings') return paint(await pageSettings(b), 'settings');
    paint('<p class="empty">없는 화면이에요. 위 메뉴에서 골라 주세요.</p>', '');
  });
  go();
}

let LAST_VIEW = '';
let SUBNAV = null;  // 화면 함수가 정하는 왼쪽 하위 목록 { title, items: [[주소, 이름, 아이콘, 지금 고른 것]] }
// 로고: 크림색 원 안에 펼친 책, 그 위에 소리 막대 (브랜드 참고 그림을 단순하게 다시 그림)
const LOGO = `<svg class="logo" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="23" fill="#FBF3E8" stroke="#E2CDB6"/>
  <g fill="#B5653A"><rect x="16" y="13" width="2.6" height="7" rx="1.3"/><rect x="20.2" y="9.5" width="2.6" height="10.5" rx="1.3"/><rect x="24.4" y="11.5" width="2.6" height="8.5" rx="1.3"/><rect x="28.6" y="14" width="2.6" height="6" rx="1.3"/></g>
  <path d="M10 25c5-2 10-1.5 14 1.5 4-3 9-3.5 14-1.5v11c-5-2-10-1.5-14 1.5-4-3-9-3.5-14-1.5z" fill="#7A4A2E"/><path d="M24 26.5v11" stroke="#FBF3E8" stroke-width="1.4"/></svg>`;
const MENU = [['today', '오늘 할 일', '#/', ''], ['customers', '고객', '#/customers', ''], ['studio', '책 만들기', '#/studio', ''], ['settings', '설정', '#/settings', '']];
function view(html, active, focus) {
  const admin = isAdmin();
  // 같은 화면을 다시 그릴 때(버튼을 누른 뒤)는 보던 자리와 열어 둔 칸을 그대로 둔다
  const key = (location.hash || '#/').split('#')[1], same = key === LAST_VIEW, y = window.scrollY;
  const wasOpen = same ? [...root.querySelectorAll('details[open][id]')].map(d => d.id) : [];
  LAST_VIEW = key;
  // 왼쪽 세로 메뉴. 고른 메뉴 아래에 그 화면 안에서 고르는 항목(고객 탭, 설정 칸)을 세로로 붙인다.
  const sub = SUBNAV; SUBNAV = null;
  const subOn = sub && sub.items.find(x => x[3]);
  const item = ([k, label, href, icon]) => (k === 'settings' && !admin) ? '' :
    `<li><a href="${href}" class="mitem${active === k ? ' on' : ''}"${active === k && !subOn ? ' aria-current="page"' : ''}><span class="mi" aria-hidden="true">${icon}</span><span>${label}</span></a>
      ${active === k && sub ? `<ul class="subnav" aria-label="${esc(sub.title)}"><li class="sub-title">${esc(sub.title)}</li>${sub.items.map(([href2, l2, ic2, on]) =>
        `<li><a href="${href2}" class="${on ? 'on' : ''}"${on ? ' aria-current="page"' : ''}><span class="mi" aria-hidden="true">${ic2}</span><span>${esc(l2)}</span>${on ? '<span class="sr">(지금 보는 곳)</span>' : ''}</a></li>`).join('')}</ul>` : ''}</li>`;
  const cur = MENU.find(m => m[0] === active);
  const where = [cur ? cur[1] : '', sub ? sub.title : '', subOn ? subOn[1] : ''].filter((x, i, a) => x && a.indexOf(x) === i).join(' › ');
  root.innerHTML = `<a class="skip" href="#main" data-act="skip">본문으로 건너뛰기</a>
    <div class="shell"><aside class="side">
      <div class="side-top"><a class="brand" href="#/">${LOGO}<span>모아온<small>관리자</small></span></a>
        <button type="button" class="btn sub-btn menu-btn" data-act="menu-toggle" aria-expanded="false" aria-controls="side-menu"><span aria-hidden="true">☰</span> 메뉴</button></div>
      <p class="where" aria-hidden="true">${esc(where)}</p>
      <nav class="menu" id="side-menu" aria-label="메뉴"><ul>${MENU.map(item).join('')}</ul>
        <div class="who"><span><b>${esc(ME.name)}</b> · ${admin ? '관리자' : '담당자'}</span><button type="button" class="link-btn" data-act="logout">나가기</button></div></nav>
    </aside><div class="main-col">
    ${window.MOAON_DEMO ? '<p class="demo-strip">체험 모드 · 모든 이름과 이야기는 가상이에요. 새로고침하면 처음으로 돌아가요.</p>' : ''}
    <main id="main" tabindex="-1" class="${active === 'studio' ? 'wide' : ''}">${html}</main></div></div>`;
  wasOpen.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; });
  labelTables();
  hydrateAudio(document);
  hydrateQR();
  lifeCount($('form[data-form=plan-bulk]'));
  document.querySelectorAll('.send-card').forEach(paintSend);
  if (active === 'studio' && Studio.mount) Studio.mount();
  if (same) window.scrollTo(0, y);
  else { window.scrollTo(0, 0); if (focus) openAnchor(focus); }
}
function openAnchor(id) {
  const t = document.getElementById(id); if (!t) return;
  if (t.tagName === 'DETAILS') t.open = true;
  t.scrollIntoView({ block: 'start' });
}

function hydrateAudio(scope) {
  (scope || document).querySelectorAll('audio[data-audio-path]').forEach(el => {
    if (el.src) return;
    API.signedUrl(el.dataset.audioPath).then(u => { el.src = u; }).catch(e => toast(e.message));
  });
}
/* 표의 칸 이름을 각 칸에 붙여 두면 좁은 화면에서 카드처럼 나눠 보인다 */
function labelTables() {
  document.querySelectorAll('main table').forEach(t => {
    const head = t.querySelector('tr:has(th)');
    if (!head) return;
    const names = [...head.children].map(th => th.textContent.trim());
    t.classList.add('stack');
    t.querySelectorAll('tr').forEach(tr => { if (tr !== head) [...tr.children].forEach((td, i) => { if (names[i]) td.dataset.label = names[i]; }); });
  });
}
const options = (list, cur, label) => list.map(v => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(label ? label(v) : v)}</option>`).join('');

/* ---------- 상태 표시: 색 + 아이콘 + 글자 ---------- */
const ICON = { done: '✓', now: '▶', wait: '…', warn: '!', todo: '○' };
const badge = (state, label) => `<span class="badge b-${state}"><i aria-hidden="true">${ICON[state]}</i>${esc(label)}</span>`;
const pill = (t, cls) => `<span class="pill ${cls || ''}">${esc(t)}</span>`;
/* DB 값은 그대로 두고 화면에서만 쉬운 말로 */
const PLAN_LABEL = { '초안': ['now', '승인 전'], '승인': ['done', '승인됨 · 보낼 준비'], '보냄': ['wait', '보냄 · 답 기다림'], '답변 도착': ['done', '답 옴'], '건너뜀': ['todo', '건너뜀'] };
const planBadge = s => badge(...(PLAN_LABEL[s] || ['todo', s]));
const TR_LABEL = { '녹취 도착': '새 녹음', '정리 중': '다듬는 중', '정리 완료': '다듬기 끝', '고객 확인': '가족 확인 중', '확정': '책에 넣음' };
const STORY_LABEL = { '초안': '고치는 중', '고객 확인': '가족 확인 중', '확정': '책에 넣음' };
const STORY_STATE = { '초안': 'now', '고객 확인': 'wait', '확정': 'done' };
const AI_STATE = { '준비': ['todo', '준비'], '거는 중': ['wait', '거는 중'], '완료': ['done', '끝남'], '실패': ['warn', '실패'] };
const aiBadge = st => badge(...(AI_STATE[st] || ['todo', st]));
const mmss = sec => { sec = Math.max(0, Math.round(+sec || 0)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
const lengthText = sec => sec ? (sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`) : '-';
const SOURCES = ['자녀 녹음', '부모님 녹음', 'AI 전화', 'AI 대화(링크)'];
const sourceOf = name => SOURCES.find(k => String(name || '').startsWith(k)) || '';
const SRC_ICON = { '자녀 녹음': '', '부모님 녹음': '', 'AI 전화': '', 'AI 대화(링크)': '' };
const srcPill = src => src ? `<span class="pill src"><span aria-hidden="true">${SRC_ICON[src] || ''}</span> ${esc(src)}</span>` : '';
const hasConsent = (c, item) => (c.consents || []).some(r => r.item === item && r.agreed);
/* 화면 노출을 줄이려고 연락처 가운데 숫자를 가린다. 전체 번호는 '보기'를 눌러야 나온다. */
const maskContact = s => { s = String(s || ''); const d = s.replace(/\D/g, ''); if (d.length < 7) return s; let i = 0; const keep = n => n < 3 || n >= d.length - 4; return s.replace(/\d/g, ch => keep(i++) ? ch : '*'); };
const maskedPhone = v => v ? `<span data-masked="${esc(v)}">${esc(maskContact(v))}</span> <button type="button" class="link-btn" data-act="reveal">보기</button>` : '<span class="warn-text">미입력</span>';
const daysLeft = d => d ? Math.round((new Date(d + 'T00:00:00') - new Date(META.today + 'T00:00:00')) / 864e5) : null;
const ageOf = d => { if (!d) return null; const b = new Date(d + 'T00:00:00'), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a >= 0 && a < 130 ? a : null; };
const personMeta = (gender, birthday, roughYear) => { const a = ageOf(birthday); return [gender, a != null ? `만 ${a}세` : roughYear ? `${roughYear}년생` : ''].filter(Boolean).join(' · '); };
const parentCall = c => c.parent_gender === '여성' ? '어머님' : c.parent_gender === '남성' ? '아버님' : '부모님';

/* ---------- 인생 단계 (stage 1~7) ---------- */
const STAGES = { 1: '태어남·어린 시절', 2: '학창 시절', 3: '청년·첫 일', 4: '만남·결혼', 5: '자녀를 키우던 시절', 6: '중년의 일과 가족', 7: '지금과 앞으로' };
const stageName = n => STAGES[n] || '';
const stagePill = n => STAGES[n] ? `<span class="pill stage">${n}. ${esc(STAGES[n])}</span>` : '';
const optionalQ = q => /원할 때만/.test(q.topic || '');
const hasStages = () => QUESTIONS.some(q => 'stage' in q);
/* 녹음 페이지와 같은 순서: stage → week → id (stage 없는 것은 뒤) */
const lifeOrder = (a, b) => ((a.stage || 99) - (b.stage || 99)) || (a.week - b.week) || (a.id - b.id);

/* ---------- 고객 진행 막대 5칸: 질문 → 녹음 → 확인 → 책 → 인쇄 ---------- */
const STEP5 = ['질문', '녹음', '확인', '책', '인쇄'];
function progress5(c) {
  const plans = c.plans || [], trs = c.transcripts || [], st = c.stories || [], b = c.book || {};
  const has = s => plans.some(p => p.status === s);
  const inBook = trs.filter(t => t.status === '확정').length;
  const fin = st.filter(s => s.status === '확정').length;
  const approved = !!(b.approved_hash || b.approved_at);
  const S = [];
  // 1. 질문: 담기 → 승인 → 보내기
  if (has('보냄') || has('답변 도착') || trs.length) S.push(['done', '보냄']);
  else if (has('승인')) S.push(['now', '보낼 차례']);
  else if (has('초안')) S.push(['now', '승인할 차례']);
  else S.push(['todo', '질문 없음']);
  // 2. 녹음
  S.push(trs.length ? ['done', `${trs.length}개 옴`] : has('보냄') ? ['wait', '기다리는 중'] : ['todo', '아직']);
  // 3. 확인 (녹음을 듣고 책에 넣기)
  // 고객 화면(녹음 자료가 다 있을 때)은 녹음 카드와 같은 기준으로 '확인할 것 / 막힘 / 기다리는 중'을 나눠 센다
  if (trs.length && inBook < trs.length && trs[0] && 'versions' in trs[0]) {
    const n = k => trs.filter(t => recState({ ...t, draft: (t.versions[0] || {}).clean || '' }).kind === k).length;
    const check = n('check'), stuck = n('stuck'), wait = n('wait');
    const label = [check && `확인할 것 ${check}`, stuck && `막힘 ${stuck}`, wait && `기다리는 중 ${wait}`].filter(Boolean).join(' · ') || '확인할 것 없음';
    S.push([check ? 'now' : stuck ? 'warn' : wait ? 'wait' : 'done', label]);
  } else S.push(!trs.length ? ['todo', '아직'] : inBook >= trs.length ? ['done', '모두 넣음'] : ['now', `${trs.length - inBook}개 남음`]);
  // 4. 책 (책 만들기 → 부모님 최종 확인)
  S.push(approved ? ['done', '확인 끝'] : fin ? ['now', `이야기 ${fin}편`] : ['todo', '아직']);
  // 5. 인쇄
  S.push(c.delivered_at ? ['done', '전달 끝'] : b.print_requested_at ? ['wait', '인쇄 중'] : approved ? ['now', '인쇄할 차례'] : ['todo', '아직']);
  const cur = S.findIndex(s => s[0] !== 'done');
  return S.map(([state, label], i) => ({ name: STEP5[i], state: (state === 'todo' && i === cur) ? 'now' : state, label, cur: i === cur }));
}
function bar5(c, compact) {
  const p = progress5(c);
  return `<ol class="bar5${compact ? ' compact' : ''}" aria-label="진행: ${p.map(s => `${s.name} ${s.label}`).join(', ')}">${p.map((s, i) =>
    `<li class="s-${s.state}${s.cur ? ' cur' : ''}"><span class="dot" aria-hidden="true">${ICON[s.state]}</span><b>${i + 1}. ${s.name}</b>${compact ? '' : `<small>${esc(s.label)}</small>`}</li>`).join('')}</ol>`
    + (compact ? '' : (c => c ? `<p class="bar5-now" aria-hidden="true">${badge(c.state, '지금')} ${esc(c.name)} · ${esc(c.label)}</p>` : '')(p.find(s => s.cur)));
}
/* 고객 한 명에게 지금 할 일 한 줄 (목록용) */
function nextOf(c) {
  const p = progress5(c), i = p.findIndex(s => s.cur), s = p[i];
  if (!s) return { text: '모두 끝났어요. 보관 기한만 확인해 주세요.', href: `#/customer/${c.id}/info` };
  const plans = c.plans || [];
  if (i === 0) return plans.some(x => x.status === '초안') ? { text: '질문을 승인해 주세요', href: `#/customer/${c.id}/questions` }
    : plans.some(x => x.status === '승인') ? { text: '질문을 보내 주세요', href: `#/customer/${c.id}/questions#send` } : { text: '질문을 담아 주세요', href: `#/customer/${c.id}/questions` };
  if (i === 1) return { text: '녹음이 오기를 기다리는 중', href: `#/customer/${c.id}/questions` };
  if (i === 2) return { text: `녹음 ${s.label} · 확인하고 책에 넣어 주세요`, href: `#/customer/${c.id}` };
  if (i === 3) return { text: '책을 만들어 부모님께 확인받아 주세요', href: `#/studio/${c.id}` };
  return { text: s.state === 'wait' ? '인쇄가 끝나면 전달한 날을 적어 주세요' : '인쇄를 준비해 주세요', href: s.state === 'wait' ? `#/customer/${c.id}/info` : `#/studio/${c.id}` };
}

/* ---------- 녹음 카드: ① 녹음 도착 → ② 글로 옮기기 → ③ 읽기 좋게 다듬기 → ④ 확인하고 책에 넣기 ----------
   담당자가 할 일은 ④ 하나. 자동 단계는 '기다리는 중'으로만 보이고, 카드마다 지금 눌러야 할 큰 버튼은 하나만. */
const STT_RUNNING = ['대기', '진행 중'], LOOP_RUNNING = ['대기', '교정', '정리'];
const parentOnly = raw => String(raw || '').split(/\n+/).map(l => l.match(/^\[(.+?) \d+:\d{2}\]\s*(.*)$/)).filter(m => m && m[1] !== 'AI').map(m => m[2]).join('\n\n');
/* 서버(after-rec recording_cards)가 계산한 카드가 있으면 그대로 쓴다: step 1~5, kind, waiting, action … */
const KIND_GROUP = { in_book: 'done', arrived: 'wait', stt_wait: 'wait', polish_wait: 'wait', stt_failed: 'stuck', need_typing: 'stuck', review: 'check' };
function cardState(k) {
  const kind = k.waiting ? 'wait' : KIND_GROUP[k.kind] || (k.action === 'to_book' ? 'check' : k.action ? 'stuck' : 'wait');
  const steps = [1, 2, 3, 4].map(i => {
    if (k.step > i || k.kind === 'in_book') return ['done', i === 3 && k.text_from === 'raw' ? '원문 그대로 씀' : i === 3 && k.text_from === 'ai' ? 'AI가 다듬음' : i === 4 ? '책에 넣음' : '끝'];
    if (k.step < i) return ['todo', '아직'];
    if (k.waiting) return ['wait', k.eta_min ? `약 ${k.eta_min}분` : '기다리는 중'];
    if (kind === 'stuck') return ['warn', '막힘'];
    return ['now', '지금 할 차례'];
  });
  return { steps, kind, card: k };
}
function recState(r) {
  if (r.card) return cardState(r.card);
  const hasRaw = !!String(r.raw || '').trim();
  const inBook = r.status === '확정' || !!r.in_book;
  const s = [['done', '도착']];
  if (hasRaw) s.push(['done', '글로 옮김']);
  else if (STT_RUNNING.includes(r.stt_status)) s.push(['wait', '옮기는 중']);
  else if (r.pending) s.push(['warn', '녹음 파일 아직 없음']);
  else s.push(['warn', r.has_audio ? '자동으로 못 옮김' : '글이 없음']);
  if (!hasRaw) s.push(['todo', '아직']);
  else if (r.draft) s.push(['done', r.draft_ai ? 'AI가 다듬음' : '다듬음']);
  else if (LOOP_RUNNING.includes(r.loop_status)) s.push(['wait', '다듬는 중']);
  else s.push(['done', '원문 그대로 씀']);
  const waiting = s.some(x => x[0] === 'wait');
  if (inBook) s.push(['done', '책에 넣음']);
  else if (hasRaw && !waiting) s.push(['now', '지금 할 차례']);
  else s.push(['todo', '아직']);
  const kind = inBook ? 'done' : waiting ? 'wait' : !hasRaw ? 'stuck' : 'check';
  return { steps: s, kind };
}
const FLOW = ['녹음 도착', '글로 옮기기', '읽기 좋게 다듬기', '확인하고 책에 넣기'];
function whyStuck(r) {
  if (r.pending) return 'AI 대화는 끝났지만 녹음 파일을 아직 받지 못했어요.';
  if (r.stt_status === '실패') return r.stt_note || '녹음을 글로 옮기지 못했어요.';
  if (r.stt_status === '건너뜀') return r.stt_note || '자동으로 글로 옮기지 않았어요.';
  if (!r.has_audio) return '녹음 파일도 글도 없어요. 녹음을 올리거나 직접 적어 주세요.';
  return '녹음은 있지만 아직 글로 옮기지 않았어요.';
}
function recCard(r, where) {
  RECS[r.id] = r;
  const st = recState(r), src = sourceOf(r.audio_name), k = st.card;
  let act;
  if (k) {
    // 서버가 정한 큰 버튼 하나(action)와 작은 보조 버튼(alt_action)
    const BTN = { to_book: ['rec-open', 'book', ''], transcribe: ['rec-open', 'write', ''], retry: ['rec-retry', '', ''] };
    const button = (a, label, big) => { const [act, mode, icon] = BTN[a] || []; return act ? `<button class="btn ${big ? 'big' : 'small sub-btn'}" data-act="${act}" data-mode="${mode}" data-tid="${r.id}" data-cid="${r.customer_id}">${big ? `<span aria-hidden="true">${icon}</span>` : ''}${esc(label)}</button>` : ''; };
    const note = k.note ? `<p class="${st.kind === 'stuck' ? 'box warn' : 'note-line'}">${st.kind === 'stuck' ? '<b>!</b> ' : ''}${esc(k.note)}</p>` : '';
    if (st.kind === 'done') act = `<p class="done-line">${badge('done', '책에 들어갔어요')} <a href="#/studio/${r.customer_id}">책 만들기에서 보기</a></p>`;
    else if (k.waiting) act = `<p class="wait-line">${badge('wait', k.eta_min ? `기다리는 중 (약 ${k.eta_min}분)` : '기다리는 중')} ${esc(k.note || 'AI가 자동으로 하고 있어요.')} 누를 것은 없어요.</p>`;
    else if (r.pending && !k.action) act = note + `<button class="btn big" data-act="ai-fetch" data-cid="${r.customer_id}" data-sid="${esc(r.pending)}">녹음 다시 가져오기</button>`;
    else act = note + `<div class="row">${button(k.action, k.action_label, true)}${k.alt_action ? button(k.alt_action, k.alt_label, false) : ''}</div>`;
  }
  else if (st.kind === 'done') act = `<p class="done-line">${badge('done', '책에 들어갔어요')} <a href="#/studio/${r.customer_id}">책 만들기에서 보기</a></p>`;
  else if (st.kind === 'wait') act = `<p class="wait-line">${badge('wait', '기다리는 중')} AI가 자동으로 하고 있어요. 보통 2~5분 걸려요. 누를 것은 없어요.</p>`;
  else if (st.kind === 'stuck') act = `<p class="box warn"><b>!</b> ${esc(whyStuck(r))}</p>` + (r.pending
    ? `<button class="btn big" data-act="ai-fetch" data-cid="${r.customer_id}" data-sid="${esc(r.pending)}">녹음 다시 가져오기</button>`
    : `<button class="btn big" data-act="rec-open" data-mode="write" data-tid="${r.id}"><span aria-hidden="true"></span>받아 적기</button>`);
  else act = `<button class="btn big" data-act="rec-open" data-mode="book" data-tid="${r.id}"><span aria-hidden="true"></span>확인하고 책에 넣기</button>`;
  const who = where === 'today' ? `<a href="#/customer/${r.customer_id}"><b>${esc(r.parent_name) || '(성함 미입력)'}</b></a> · ` : '';
  return `<section class="card rec k-${st.kind}" id="rec-${r.id}"><div class="rec-head"><h3>${who}${esc(r.title || '(제목 없음)')}</h3>
      <span class="rec-meta">${srcPill(src)} <span class="muted">${esc((r.created || '').slice(0, 16))}</span></span></div>
    <ol class="flow4" aria-label="녹음 처리 단계">${st.steps.map(([s, label], i) => `<li class="s-${s}"><span class="dot" aria-hidden="true">${ICON[s]}</span><b>${'①②③④'[i]} ${FLOW[i]}</b><small>${esc(label)}</small></li>`).join('')}</ol>
    <div class="rec-act">${act}</div><div class="rec-panel" hidden></div>
    ${where === 'customer' ? recDetails(r) : ''}</section>`;
}
/* '확인하고 책에 넣기' / '받아 적기'를 누르면 카드 안에 펼쳐지는 칸 */
function recPanel(r, mode) {
  const audio = r.has_audio ? `<p class="lead">녹음을 들으면서 ${mode === 'write' ? '말씀을 그대로 적어' : '글을 읽어'} 보세요.</p><audio controls preload="metadata" data-audio-path="${esc(r.audio_path)}"></audio>` : '';
  if (mode === 'write') return `${audio}<label for="rw_${r.id}">들은 말씀을 그대로 적어 주세요</label><textarea id="rw_${r.id}" class="prose tall" data-raw-text>${esc(r.raw || '')}</textarea>
    <p class="row"><button class="btn big" data-act="raw-save" data-tid="${r.id}">저장하기</button>${r.has_audio ? `<button class="btn sub-btn" data-act="${r.card ? 'rec-retry' : 'loop-stt'}" data-cid="${r.customer_id}" data-tid="${r.id}">자동으로 다시 해 보기</button>` : ''}<button class="btn sub-btn" data-act="rec-close">닫기</button></p>`;
  const isAI = sourceOf(r.audio_name).startsWith('AI');
  const text = r.draft || (isAI ? parentOnly(r.raw) || r.raw : r.raw);
  return `${audio}<div class="side-by-side"><div><h4>말씀 그대로 (원문)</h4><div class="raw-box">${esc(r.raw)}</div></div>
      <div><label for="bk_${r.id}">책에 들어갈 글 <span class="muted">(고쳐도 돼요)</span></label><textarea id="bk_${r.id}" class="prose tall" data-book-text>${esc(text)}</textarea></div></div>
    <label for="bt_${r.id}">이야기 제목</label><input id="bt_${r.id}" type="text" maxlength="200" data-book-title value="${esc(r.title || '')}">
    ${r.draft_ai ? '<p class="box info">AI가 다듬은 초안이에요. 원문과 다른 사실이 들어가지 않았는지 꼭 읽어 주세요.</p>' : r.draft ? '' : '<p class="muted">다듬은 글이 없어서 받아 적은 글 그대로예요.</p>'}
    <p class="row"><button class="btn big" data-act="to-book" data-tid="${r.id}"><span aria-hidden="true"></span>책에 넣기</button><button class="btn sub-btn" data-act="rec-close">닫기</button></p>`;
}
/* 고객 화면 녹음 카드의 '자세히': 원문 고치기, 음성 올리기, 다듬은 글 버전, 다시 시도, 지우기 */
function marksList(t, isAI) {
  const marks = Array.isArray(t.marks) ? t.marks : [];
  if (!marks.length) return '';
  if (isAI) return `<h4>이 대화에서 여쭌 질문</h4><ol class="marks">${marks.map(m => `<li><span>${esc(m.text)}</span></li>`).join('')}</ol>`;
  return `<h4>질문이 바뀐 시점 <span class="muted">(누르면 그 자리부터 들려요)</span></h4><ol class="marks">${marks.map(m => `<li>${t.has_audio
    ? `<button type="button" class="time-btn num" data-act="seek" data-aud="aud_${t.id}" data-at="${+m.at || 0}" aria-label="${mmss(m.at)}부터 듣기">${mmss(m.at)}</button>`
    : `<span class="time-btn num">${mmss(m.at)}</span>`}<span>${esc(m.text)}</span></li>`).join('')}</ol>`;
}
function dialogue(raw) {
  const lines = String(raw || '').split(/\n+/).map(l => l.match(/^\[(.+?) (\d+:\d{2})\]\s*(.*)$/)).filter(Boolean);
  if (!lines.length) return '';
  return `<details class="sub-box"><summary>대화로 보기 (${lines.length}마디)</summary><ol class="talk">${lines.map(([, who, at, text]) =>
    `<li class="${who === 'AI' ? 'ai' : 'pa'}"><span class="who">${esc(who)} <small class="num">${esc(at)}</small></span><p>${esc(text)}</p></li>`).join('')}</ol></details>`;
}
function recDetails(t) {
  const c = CUR, src = sourceOf(t.audio_name), isAI = src.startsWith('AI');
  const vers = t.versions.length ? t.versions.map(v => `<details class="sub-box"><summary>${esc(v.created)} · ${esc(v.editor)}</summary><pre class="msg">${esc(v.clean)}</pre>
      <button class="btn small sub-btn" type="button" data-act="load-ver" data-tid="${t.id}" data-vid="${v.id}">이 글 불러오기</button></details>`).join('') : '<p class="muted">저장된 다듬은 글이 없어요.</p>';
  const audio = t.has_audio ? `<audio id="aud_${t.id}" controls preload="none" data-audio-path="${esc(t.audio_path)}"></audio><p class="muted">${esc(t.audio_name)}</p>` : '<p class="muted">올린 녹음 파일이 없어요.</p>';
  const latest = t.versions[0];
  return `<details class="more" id="more-${t.id}"><summary>자세히 보기 · 고치기</summary><div class="more-body">
    <h4>녹음</h4>${audio}${marksList(t, isAI)}${isAI ? dialogue(t.raw) : ''}
    <label for="tra_${t.id}">녹음 파일 ${t.has_audio ? '바꾸기' : '올리기'} <span class="muted">(m4a, mp3, wav 등 · 50MB까지)</span></label><input id="tra_${t.id}" type="file" accept="audio/*,.m4a,.amr" data-audio="${t.id}">
    <form data-form="tr-raw" data-id="${t.id}"><div class="row fill"><div><label for="trt_${t.id}">제목</label><input id="trt_${t.id}" name="title" type="text" value="${esc(t.title)}"></div>
      <div><label for="trs_${t.id}">상태</label><select id="trs_${t.id}" name="status">${options(META.transcriptStatus, t.status, v => TR_LABEL[v] || v)}</select></div></div>
      <label for="trr_${t.id}">원문 <span class="muted">(말씀 그대로 보관해요)</span></label><textarea id="trr_${t.id}" name="raw" class="prose tall">${esc(t.raw)}</textarea>
      <p class="row"><button class="btn" type="submit">원문 저장</button></p></form>
    <form data-form="tr-clean" data-id="${t.id}"><label for="clean_${t.id}">다듬은 글 ${latest && latest.ai ? badge('now', 'AI 초안 · 확인 전') : ''}</label><textarea id="clean_${t.id}" name="clean" class="prose tall">${esc(latest ? latest.clean : isAI ? parentOnly(t.raw) || t.raw : t.raw)}</textarea>
      <p class="row"><button class="btn" type="submit">새 글로 저장</button><span class="muted">저장할 때마다 이전 글이 남아요.</span></p></form>
    <details class="sub-box"><summary>이전에 저장한 글 ${t.versions.length}개</summary>${vers}</details>
    <h4>자동 처리 다시 하기</h4><p class="row">${t.has_audio ? `<button class="btn small sub-btn" data-act="loop-stt" data-cid="${c.id}" data-tid="${t.id}">녹음을 다시 글로 옮기기</button>` : ''}<button class="btn small sub-btn" data-act="loop-again" data-cid="${c.id}" data-tid="${t.id}">다시 다듬기</button></p>
    <p class="muted">'다시 다듬기'는 지금 원문으로 다듬은 글과 다음 질문 초안을 다시 만들어요.</p>
    <p class="row"><button class="btn danger small" type="button" data-act="tr-del" data-id="${t.id}">이 녹음 지우기</button></p></div></details>`;
}

/* ---------- 오늘 할 일 ----------
   처리할 것만 위에서부터: 확인할 녹음(④) → 승인할 질문 → 보낼 질문 → 막힌 녹음 → 주의 표시 → 파기할 고객. */
const whoLine = r => `<a href="#/customer/${r.customer_id}"><b>${esc(r.parent_name) || '(성함 미입력)'}</b></a> <span class="code">${esc(r.code)}</span>`;
function proposalCards(list) {
  const admin = isAdmin(), groups = {};
  list.forEach(p => { const k = p.customer_id + ':' + (p.from_transcript_id || 0); (groups[k] = groups[k] || []).push(p); });
  return Object.values(groups).sort((a, b) => (b[0].source === 'ai') - (a[0].source === 'ai')).map(g => {
    const f = g[0];
    return `<section class="card loop-card"><div class="rec-head"><h3>${whoLine(f)} · 다음 질문 ${g.length}개</h3>
        <span class="muted">${f.from ? `${f.source === 'ai' ? 'AI가 이 녹음을 듣고 제안' : '출처'}: ${esc(f.from.title || '녹음')}` : f.source === 'ai' ? 'AI가 제안' : '팀원이 담음'}</span></div>
      <ol class="proposals">${g.map(p => `<li data-pid="${p.id}"><div>
          <label class="sr" for="pt_${p.id}">질문</label>
          <input id="pt_${p.id}" type="text" maxlength="500" value="${esc(p.text)}" data-orig="${esc(p.text)}" data-prop-text>
          ${p.reason ? `<p class="reason"><b>왜 이 질문?</b> ${esc(p.reason)}</p>` : ''}
          <span class="muted">${p.stage ? stagePill(p.stage) + ' ' : ''}고친 뒤 승인하면 고친 문장으로 저장돼요</span></div>
        <div class="prop-act">${admin ? `<button class="btn small" data-act="prop-ok" data-id="${p.id}">승인</button>` : ''}<button class="btn small sub-btn" data-act="plan-status" data-id="${p.id}" data-status="건너뜀">빼기</button></div></li>`).join('')}</ol>
      ${admin ? `<button class="btn big" data-act="prop-all"><span aria-hidden="true"></span>${g.length > 1 ? `${g.length}개 모두 승인` : '승인하기'}</button>`
        : `<p class="box info">승인은 관리자만 할 수 있어요. 관리자에게 승인을 부탁해 주세요.</p>`}</section>`;
  }).join('');
}
const SECTION = (icon, title, n, body, id) => `<section class="today-sec"${id ? ` id="${id}"` : ''}><h2>${title} <span class="count">${n}</span></h2>${body}</section>`;
const usd = v => '$' + (Number(v) || 0).toFixed(2);
async function pageToday() {
  const admin = isAdmin();
  const [t, list, usage] = await Promise.all([api('GET', '/today'), api('GET', '/customers'), admin ? api('GET', '/usage/summary').catch(() => null) : null]);
  const sess = t.sessions || [];
  const recs = (t.recordings || []).map(r => ({ ...r, pending: (sess.find(s => s.transcript_id === r.id && s.audio_pending) || {}).id || null }));
  const kinds = k => recs.filter(r => recState(r).kind === k);
  const check = kinds('check'), stuck = kinds('stuck'), running = t.running != null ? t.running : kinds('wait').length;
  const P = t.proposals || [];
  const send = list.filter(c => (c.plans || []).some(p => p.status === '승인'));
  const week = Date.now() - 7 * 864e5;
  const careful = sess.filter(s => s.safety_note && new Date(s.created_at).getTime() > week);
  const soon = admin ? list.filter(c => { const d = daysLeft(c.delete_after); return d !== null && d <= 30; }) : [];
  const pct = usage && !usage.hidden && usage.cap ? usage.spend / usage.cap * 100 : 0;
  const total = check.length + Object.keys(P.reduce((m, p) => (m[p.customer_id + ':' + (p.from_transcript_id || 0)] = 1, m), {})).length + send.length + stuck.length + careful.length + soon.length;
  const head = `<header class="page-head"><h1>오늘 할 일</h1><p class="sub">${esc(META.today)} · ${admin ? '모든 고객' : '내가 맡은 고객'} ${list.length}명 · ${total ? `할 일 <b>${total}개</b>` : '할 일 없음'}</p></header>
    ${pct >= 80 ? `<p class="box warn"><b>! AI 비용이 이번 달 상한의 ${Math.round(pct)}%예요</b> (추정 ${usd(usage.spend)} / 상한 ${usd(usage.cap)}). ${pct >= 100 ? '상한에 닿아 AI 자동 처리가 멈췄어요.' : '상한에 닿으면 AI 자동 처리가 멈춰요.'} <a href="#/settings/ai">비용 보기</a></p>` : ''}
    ${running ? `<p class="box info">${badge('wait', '자동 처리 중')} AI가 녹음 ${running}개를 글로 옮기고 다듬는 중이에요. 끝나면 아래에 나타나요.</p>` : ''}`;
  if (!total) return `${head}<div class="all-done"><div aria-hidden="true"></div><h2>오늘 할 일 끝!</h2><p>새 녹음이 오거나 AI가 질문을 제안하면 여기에 나타나요.</p><a class="btn sub-btn" href="#/customers">고객 보기</a></div>`;
  const sendCards = send.map(c => { const n = c.plans.filter(p => p.status === '승인').length;
    return `<section class="card task"><div class="rec-head"><h3><a href="#/customer/${c.id}"><b>${esc(c.parent_name) || '(성함 미입력)'}</b></a> <span class="code">${esc(c.code)}</span></h3>${badge('now', `보낼 질문 ${n}개`)}</div>
      <p>승인된 질문을 가족에게 보내 주세요. 문안을 복사해서 카카오톡이나 문자로 보내면 돼요.</p><a class="btn big" href="#/customer/${c.id}/questions#send"><span aria-hidden="true"></span>질문 보내기</a></section>`; }).join('');
  const carefulCards = careful.map(s => `<section class="card task careful"><div class="rec-head"><h3>${whoLine(s)} · AI 대화 중 걱정되는 말</h3>${badge('warn', '주의 · 확인 필요')}</div>
      <p class="note">${esc(s.safety_note)}</p><p class="muted">${esc((s.created || '').slice(0, 16))} AI 대화에서 남긴 메모예요. 보호자께 안부 확인을 권해 주세요.</p>
      <a class="btn big" href="#/customer/${s.customer_id}/questions#ai">대화 기록 보기</a></section>`).join('');
  const soonCards = soon.map(c => { const d = daysLeft(c.delete_after);
    return `<section class="card task"><div class="rec-head"><h3><a href="#/customer/${c.id}"><b>${esc(c.parent_name) || '(성함 미입력)'}</b></a> <span class="code">${esc(c.code)}</span></h3>${badge('warn', d < 0 ? `${-d}일 지남` : `${d}일 남음`)}</div>
      <p>보관 기한(${esc(c.delete_after)})이 ${d < 0 ? '지났어요. 파기해 주세요.' : '다가와요. 파기하거나 기한을 늘려 주세요.'}</p><a class="btn big" href="#/customer/${c.id}/manage"><span aria-hidden="true"></span>파기 화면으로</a></section>`; }).join('');
  return `${head}
    ${check.length ? SECTION('', '확인하고 책에 넣을 녹음', check.length, `<p class="sec-help">녹음을 듣고 글을 읽은 뒤 '책에 넣기'를 누르면 책 만들기에 바로 들어가요.</p>${check.map(r => recCard(r, 'today')).join('')}`) : ''}
    ${P.length ? SECTION('', '승인할 질문', P.length, proposalCards(P)) : ''}
    ${send.length ? SECTION('', '보낼 질문', send.length, sendCards) : ''}
    ${stuck.length ? SECTION('!', '막힌 녹음', stuck.length, stuck.map(r => recCard(r, 'today')).join('')) : ''}
    ${careful.length ? SECTION('', '주의 표시', careful.length, carefulCards) : ''}
    ${soon.length ? SECTION('', '보관 기한이 다가온 고객', soon.length, soonCards) : ''}`;
}

/* ---------- 고객 목록 ---------- */
function customerItem(c) {
  const q = [c.code, c.guardian_name, c.parent_name, c.hometown].join(' ').toLowerCase();
  const d = daysLeft(c.delete_after), n = nextOf(c), p = progress5(c);
  const warn = d === null || d <= 30;
  return `<li class="cust" data-q="${esc(q)}" data-status="${esc(c.status)}" data-owner="${c.owner_id || ''}" data-soon="${warn ? 1 : 0}" data-now="${p.some(s => s.state === 'now') ? 1 : 0}">
    <a class="cust-link" href="#/customer/${c.id}"><span class="cust-name"><b>${esc(c.parent_name) || '(성함 미입력)'}</b> <span class="muted">${esc(personMeta(c.parent_gender, c.parent_birthday, c.parent_birth))}</span></span>
      <span class="muted cust-sub">${esc(c.code)} · 보호자 ${esc(c.guardian_name) || '-'} · 담당 ${esc(c.owner_name) || '미배정'}</span>
      ${bar5(c, true)}
      <span class="cust-next">${badge(p.some(s => s.state === 'now') ? 'now' : p.some(s => s.state === 'wait') ? 'wait' : 'done', '지금')} ${esc(n.text)}</span>
      ${d === null ? `<span class="warn-text">! 보관 기한 미설정</span>` : d <= 30 ? `<span class="warn-text">! 보관 기한 ${d < 0 ? `${-d}일 지남` : `${d}일 남음`}</span>` : ''}</a></li>`;
}
async function pageCustomers() {
  const list = await api('GET', '/customers');
  return `<header class="page-head row between"><div><h1>고객</h1><p class="sub">모두 ${list.length}명 · 이름을 누르면 그 고객 화면이 열려요.</p></div></header>
    <details class="card" id="new-cust"><summary>＋ 새 고객 등록</summary><form data-form="cust-new">${customerFields({})}<p><button class="btn big" type="submit">등록하기</button></p></form></details>
    <div class="filters card"><div><label for="fq">찾기</label><input id="fq" type="search" data-filter placeholder="이름, 번호, 고향"></div>
      <div><label for="fd">보기</label><select id="fd" data-filter><option value="">모두</option><option value="now">내가 할 일이 있는 고객</option><option value="soon">보관 기한 확인</option></select></div>
      <div><label for="fs">진행 상태</label><select id="fs" data-filter><option value="">모두</option>${options(META.customerStatus)}</select></div>
      <div><label for="fsort">정렬</label><select id="fsort" data-filter><option value="">할 일이 있는 고객 먼저</option><option value="name">부모님 성함 가나다순</option><option value="due">보관 기한 가까운 순</option></select></div>
      ${isAdmin() ? `<div><label for="fo">담당자</label><select id="fo" data-filter><option value="">모두</option>${TEAM.map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join('')}</select></div>` : ''}</div>
    <p class="muted" id="fcount" aria-live="polite"></p>
    ${list.length ? `<ul class="cust-list" id="clist">${list.map((c, i) => customerItem(c).replace('<li class="cust"', `<li class="cust" data-i="${i}" data-name="${esc(c.parent_name || '')}" data-due="${daysLeft(c.delete_after) ?? 99999}"`)).join('')}</ul>` : '<p class="empty">아직 고객이 없어요. 위에서 등록해 주세요.</p>'}`;
}
function customerFields(c) {
  const f = (name, label, type, hint, extra) => `<div><label for="c_${name}">${label}</label><input id="c_${name}" name="${name}" type="${type || 'text'}" value="${esc(c[name])}"${extra || ''}>${hint ? `<small class="hint">${hint}</small>` : ''}</div>`;
  const tel = (name, label, hint) => f(name, label, 'tel', hint, ' inputmode="tel" autocomplete="off" placeholder="010-0000-0000" pattern="[0-9+\\(\\) \\-]{9,20}" title="숫자와 - 만 입력해 주세요"');
  const g = name => `<div><label for="c_${name}">성별</label><select id="c_${name}" name="${name}"><option value="">선택 안 함</option>${['여성', '남성', '기타'].map(v => `<option${c[name] === v ? ' selected' : ''}>${v}</option>`).join('')}</select></div>`;
  const day = name => f(name, '생년월일', 'date', '', ` min="1900-01-01" max="${esc(META.today)}"`);
  return `<h3 class="fs">보호자 (신청한 자녀)</h3><div class="row fill">${f('guardian_name', '이름')}${tel('guardian_contact', '휴대폰 번호')}${g('guardian_gender')}${day('guardian_birthday')}</div>
    <h3 class="fs">부모님</h3><div class="row fill">${f('parent_name', '성함')}${tel('parent_phone', '휴대폰 번호', 'AI 전화를 이 번호로 걸어요')}${g('parent_gender')}${day('parent_birthday')}</div>
    <div class="row fill">${f('parent_birth', '태어난 해 (날짜를 모를 때)', 'text', '예: 1948')}${f('hometown', '고향')}${f('job', '직업')}</div>
    ${f('family', '가족 관계')}
    <label for="c_notes">메모</label><textarea id="c_notes" name="notes">${esc(c.notes)}</textarea>`;
}

/* ---------- 고객 한 명: 맨 위 5칸 막대 + 탭 4개 ---------- */
const TABS = [['progress', '진행', ''], ['questions', '질문', ''], ['info', '정보·동의', ''], ['manage', '내려받기·파기', '']];
async function pageCustomer(id, tab) {
  if (!TABS.some(([k]) => k === tab)) tab = 'progress';
  CUR = await api('GET', '/customers/' + id);
  QUESTIONS = await api('GET', '/questions');
  const c = CUR;
  let body;
  if (tab === 'questions') {
    const [links, ai, tpl] = await Promise.all([api('GET', `/customers/${id}/links`).catch(() => null), API.interview({ action: 'config' }).catch(e => ({ error: e.message })), api('GET', '/settings').catch(() => null)]);
    c.links = links; c.ai = ai; c.tpl = tpl;
    body = tabQuestions(c);
  } else body = tab === 'info' ? tabInfo(c) : tab === 'manage' ? tabManage(c) : tabProgress(c);
  SUBNAV = { title: c.parent_name || c.code, items: TABS.map(([k, l, ic]) => [`#/customer/${id}/${k}`, l, ic, tab === k]) };
  const d = daysLeft(c.delete_after);
  const warn = d !== null && d < 0 ? `<p class="box warn"><b>!</b> 보관 기한(${esc(c.delete_after)})이 지났어요. '내려받기·파기' 탭에서 파기해 주세요.</p>` : '';
  return `<nav class="crumb" aria-label="위치"><a href="#/customers">고객</a> <span aria-hidden="true">›</span> ${esc(c.parent_name || c.code)}</nav>
    <header class="page-head cust-head"><div><h1>${esc(c.parent_name) || '(성함 미입력)'} <span class="code">${esc(c.code)}</span></h1>
      <p class="sub">보호자 ${esc(c.guardian_name) || '-'} · 담당 ${esc(c.owner_name) || '<b class="warn-text">미배정</b>'} · ${pill(c.status)}</p></div>
      <a class="btn sub-btn" href="#/studio/${id}"><span aria-hidden="true"></span>이 고객 책 만들기</a></header>
    ${bar5(c)}${warn}
    <h2 class="tab-title">${esc((TABS.find(x => x[0] === tab) || [])[1])}</h2>${body}`;
}

/* 진행 탭: 지금 할 일 하나 → 녹음 카드 → 책에 들어간 이야기 → QR 음성 */
function custRecs(c) {
  const sess = c.ai_sessions || [];
  return c.transcripts.map(t => {
    const v = t.versions[0];
    return { ...t, customer_id: c.id, code: c.code, parent_name: c.parent_name, draft: v ? v.clean : '', draft_ai: !!(v && v.ai),
      in_book: c.stories.some(s => s.transcript_id === t.id && s.status === '확정'), pending: (sess.find(s => s.transcript_id === t.id && s.audio_pending) || {}).id || null };
  });
}
function nowCard(c, recs) {
  const check = recs.filter(r => recState(r).kind === 'check'), stuck = recs.filter(r => recState(r).kind === 'stuck');
  let title, text, btn;
  if (check.length) [title, text, btn] = [`녹음 ${check.length}개를 확인하고 책에 넣어 주세요`, '녹음을 들으며 글을 읽고 \'책에 넣기\'를 누르면 끝이에요.', `<button class="btn big" data-act="jump" data-target="rec-${check[0].id}"><span aria-hidden="true"></span>첫 녹음으로</button>`];
  else if (stuck.length) [title, text, btn] = [`막힌 녹음이 ${stuck.length}개 있어요`, '자동으로 글로 옮기지 못했어요. 녹음을 듣고 받아 적어 주세요.', `<button class="btn big" data-act="jump" data-target="rec-${stuck[0].id}"><span aria-hidden="true"></span>막힌 녹음으로</button>`];
  else {
    const n = nextOf(c);
    title = n.text; text = '';
    btn = `<a class="btn big" href="${n.href}">${n.href.startsWith('#/studio') ? '<span aria-hidden="true"></span>책 만들기로' : '<span aria-hidden="true"></span>하러 가기'}</a>`;
  }
  return `<section class="now-card"><p class="eyebrow">지금 할 일</p><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${btn}</section>`;
}
function tabProgress(c) {
  const recs = custRecs(c);
  const order = { check: 0, stuck: 1, wait: 2, done: 3 };
  const sorted = recs.slice().sort((a, b) => (order[recState(a).kind] - order[recState(b).kind]) || (b.id - a.id));
  const planOpts = c.plans.map(p => `<option value="${p.id}">${esc(p.text.slice(0, 40))}</option>`).join('');
  return `${nowCard(c, recs)}
    <h2 class="sec">받은 녹음 <span class="count">${recs.length}</span></h2>
    ${recs.length ? sorted.map(r => recCard(r, 'customer')).join('') : `<p class="empty">아직 받은 녹음이 없어요. <a href="#/customer/${c.id}/questions#send">질문 탭</a>에서 녹음 링크를 보내 주세요.</p>`}
    <details class="card"><summary>＋ 녹음 직접 추가 <span class="muted">(전화로 받은 녹음 파일 등)</span></summary><form data-form="tr-new" data-id="${c.id}">
      <div class="row fill"><div><label for="trn_t">제목</label><input id="trn_t" name="title" type="text" maxlength="200"></div>
      <div><label for="trn_p">어떤 질문의 답인가요</label><select id="trn_p" name="plan_id"><option value="">선택 안 함</option>${planOpts}</select></div></div>
      <label for="trn_a">녹음 파일 (선택)</label><input id="trn_a" type="file" name="audio" accept="audio/*,.m4a,.amr">
      <label for="trn_r">들은 말씀 (적어 둔 것이 있으면)</label><textarea id="trn_r" name="raw"></textarea>
      <p><button class="btn" type="submit">추가하기</button></p></form></details>
    ${storiesSection(c)}${clipsCard(c)}`;
}

/* 책에 들어간 이야기 */
function storiesSection(c) {
  const st = c.stories.slice().sort((a, b) => ((a.stage || 99) - (b.stage || 99)) || (a.id - b.id));
  const withStage = c.stories.some(s => 'stage' in s);
  const trOpts = c.transcripts.map(t => `<option value="${t.id}">${esc(t.title || '녹음 ' + t.id)}</option>`).join('');
  const stageSel = (v, id) => withStage ? `<div><label for="${id}">인생 단계 <span class="muted">(책의 장)</span></label><select id="${id}" name="stage"><option value="">정하지 않음</option>${Object.entries(STAGES).map(([n, t]) => `<option value="${n}"${+n === +v ? ' selected' : ''}>${n}. ${esc(t)}</option>`).join('')}</select></div>` : '';
  const form = (s, isNew) => `<form data-form="${isNew ? 'story-new' : 'story-edit'}" data-id="${isNew ? c.id : s.id}">
    <div class="row fill"><div><label for="sti_${s.id || 'n'}">제목</label><input id="sti_${s.id || 'n'}" name="title" type="text" value="${esc(s.title)}"></div>${stageSel(s.stage, 'sts_' + (s.id || 'n'))}
    ${isNew ? `<div><label for="stt_n">바탕이 된 녹음</label><select id="stt_n" name="transcript_id"><option value="">선택 안 함</option>${trOpts}</select></div>` : `<div><label for="stu_${s.id}">상태</label><select id="stu_${s.id}" name="status">${options(META.storyStatus, s.status, v => STORY_LABEL[v] || v)}</select></div>`}</div>
    <label for="stb_${s.id || 'n'}">본문</label><textarea id="stb_${s.id || 'n'}" name="body" class="tall prose">${esc(s.body)}</textarea>
    <label for="stn_${s.id || 'n'}">가릴 내용 메모 <span class="muted">(건강, 다른 사람 실명 등)</span></label><textarea id="stn_${s.id || 'n'}" name="sensitive_note">${esc(s.sensitive_note)}</textarea>
    <p class="row"><button class="btn" type="submit">${isNew ? '추가하기' : '저장하기'}</button>${isNew ? '' : `<button class="btn danger small" type="button" data-act="story-del" data-id="${s.id}">이 이야기 지우기</button>`}</p></form>`;
  const qrCount = s => (c.clips || []).filter(cl => cl.story_id === s.id && !cl.revoked_at).length;
  return `<h2 class="sec">책에 들어갈 이야기 <span class="count">${c.stories.length}</span></h2>
    <p class="sec-help">녹음 카드에서 '책에 넣기'를 누르면 여기에 생겨요. 인생 단계 순서대로 책의 장이 돼요.</p>
    ${st.length ? st.map(s => `<details class="card story" id="story-${s.id}"><summary><span class="story-title"><b>${esc(s.title || '(제목 없음)')}</b> ${stagePill(s.stage)}</span>
        <span>${badge(STORY_STATE[s.status] || 'todo', STORY_LABEL[s.status] || s.status)}${s.sensitive_note ? ' ' + badge('warn', '가릴 내용 있음') : ''}${qrCount(s) ? ' ' + pill('QR ' + qrCount(s), 'src') : ''}</span></summary>
        <div class="more-body">${form(s)}${clipMaker(c, s)}</div></details>`).join('') : '<p class="empty">아직 책에 넣은 이야기가 없어요.</p>'}
    <details class="card"><summary>＋ 이야기 직접 추가</summary>${form({}, true)}</details>`;
}

/* ---------- 책 QR 음성 ----------
   이야기마다 원본 녹음에서 한 토막을 잘라 클립으로 저장하고, 클립마다 QR을 만든다.
   QR을 찍으면 공개 재생 페이지(VOICE_PAGE)에서 그 클립만 들을 수 있다. */
const clipUrl = cl => VOICE_PAGE + '#' + cl.token;
const parseTime = v => { v = String(v || '').trim(); if (!v) return null; const m = v.match(/^(\d+):([0-5]?\d)$/); if (m) return +m[1] * 60 + +m[2]; return /^\d+(\.\d+)?$/.test(v) ? +v : NaN; };
function clipState(c, cl) {
  if (cl.revoked_at) return badge('todo', '멈춤');
  if (!c.delete_after || c.delete_after < META.today) return badge('warn', '보관 기한 지남 · 재생 안 됨');
  return badge('done', '들을 수 있음');
}
function clipTile(c, cl) {
  const story = (c.stories || []).find(s => s.id === cl.story_id);
  return `<article class="clip"><div class="qr" data-qr="${esc(clipUrl(cl))}" data-label="${esc(cl.title)}" aria-hidden="${cl.revoked_at ? 'true' : 'false'}"></div>
    <div class="clip-body"><b>${esc(cl.title) || '(제목 없음)'}</b> ${clipState(c, cl)}
      <span class="sub-line">${story ? '이야기: ' + esc(story.title || '(제목 없음)') + ' · ' : ''}길이 ${lengthText(cl.duration_secs)} · 들은 횟수 ${cl.play_count || 0}번${cl.last_played_at ? ' · 마지막 ' + esc(cl.last_played_at.slice(0, 10)) : ''}</span>
      <audio controls preload="none" data-audio-path="${esc(cl.audio_path)}" aria-label="${esc(cl.title)} 미리 듣기"></audio>
      ${cl.revoked_at ? '' : `<p class="row"><button class="btn small" data-act="clip-svg" data-id="${cl.id}">인쇄용 SVG</button><button class="btn small sub-btn" data-act="clip-png" data-id="${cl.id}">PNG</button>
        <button class="btn small sub-btn" data-act="copy-text" data-text="${esc(clipUrl(cl))}">주소 복사</button><button class="btn small sub-btn" data-act="clip-revoke" data-id="${cl.id}">멈추기</button></p>`}</div></article>`;
}
function clipsCard(c) {
  if (!c.clips) return '';
  const clips = c.clips, live = clips.filter(cl => !cl.revoked_at);
  return `<h2 class="sec" id="qr">책에 넣을 QR 음성 <span class="count">${live.length}</span></h2>
    <p class="sec-help">이야기마다 부모님 목소리 한 토막을 잘라 QR로 책에 넣어요. QR을 찍으면 <b>잘라 둔 그 토막만</b> 들려요. 위 이야기를 열고 'QR 음성 만들기'에서 만드세요.</p>
    <p class="box warn"><b>!</b> 보관 기한이 지나면 QR이 재생되지 않아요. 책에 남는 음성을 얼마나 보관할지 정해지기 전이니, 인쇄 전에 꼭 확인해 주세요.</p>
    ${live.length ? `<p class="row"><button class="btn sub-btn" data-act="clip-sheet">QR 모아서 인쇄하기</button></p>` : ''}
    ${clips.length ? `<div class="clip-grid">${clips.slice().sort((x, y) => (!!x.revoked_at - !!y.revoked_at) || (y.id - x.id)).map(cl => clipTile(c, cl)).join('')}</div>` : '<p class="empty">아직 만든 QR 음성이 없어요.</p>'}`;
}
function clipMaker(c, s) {
  const srcs = (c.transcripts || []).filter(t => t.has_audio);
  const mine = (c.clips || []).filter(cl => cl.story_id === s.id && !cl.revoked_at);
  if (!srcs.length) return `<div class="clip-maker"><h4>QR 음성 만들기</h4><p class="muted">녹음 파일이 있는 녹음이 아직 없어요. 녹음이 오면 여기서 한 토막을 잘라 QR을 만들 수 있어요.</p></div>`;
  const def = srcs.find(t => t.id === s.transcript_id) || srcs[0];
  const chips = srcs.map(t => {
    const ms = Array.isArray(t.marks) ? t.marks : [];
    if (!ms.length) return '';
    return `<div class="chips" data-tid="${t.id}"${t.id === def.id ? '' : ' hidden'}><span class="muted">질문으로 구간 채우기:</span>${ms.map((m, i) => `<button type="button" class="chip" data-act="clip-mark" data-start="${+m.at || 0}" data-end="${ms[i + 1] ? +ms[i + 1].at : ''}">${mmss(m.at)} ${esc(String(m.text || '').slice(0, 24))}</button>`).join('')}</div>`;
  }).join('');
  return `<div class="clip-maker" data-story="${s.id}" data-cid="${c.id}"><h4>QR 음성 만들기 ${mine.length ? `<span class="muted">이 이야기에 ${mine.length}개</span>` : ''}</h4>
    <div class="row fill"><div style="flex:3 1 240px"><label for="cs_${s.id}">원본 녹음</label><select id="cs_${s.id}" data-clip-src>${srcs.map(t => `<option value="${t.id}"${t.id === def.id ? ' selected' : ''}>${esc(t.title || '녹음 ' + t.id)} · ${esc(t.created.slice(0, 10))}</option>`).join('')}</select></div>
      <div style="flex:1 1 120px"><label for="ca_${s.id}">시작 (분:초)</label><input id="ca_${s.id}" type="text" inputmode="numeric" data-clip-start value="0:00" placeholder="0:00"></div>
      <div style="flex:1 1 120px"><label for="cb_${s.id}">끝 (분:초)</label><input id="cb_${s.id}" type="text" inputmode="numeric" data-clip-end placeholder="비우면 끝까지"></div></div>
    ${chips}
    <label for="ct_${s.id}">QR 제목 (들을 때 화면에 보여요)</label><input id="ct_${s.id}" type="text" maxlength="200" data-clip-title value="${esc(s.title)}">
    <audio controls preload="none" data-clip-audio aria-label="원본 녹음 미리 듣기"></audio>
    <p class="row"><button type="button" class="btn sub-btn" data-act="clip-preview">이 구간 미리 듣기</button><button type="button" class="btn" data-act="clip-make">잘라서 QR 만들기</button>
      <span class="muted">10분까지. 이 컴퓨터에서 잘라 올려요.</span></p></div>`;
}
/* 원본 녹음을 브라우저에서 읽어 [시작, 끝] 구간만 22.05kHz 모노 WAV로 만든다 */
async function cutClip(srcUrl, start, end) {
  const buf = await (await fetch(srcUrl)).arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
  let audio;
  try { audio = await ctx.decodeAudioData(buf); } catch (e) { throw new Error('이 녹음 형식은 브라우저에서 자를 수 없어요. m4a·mp3·wav로 바꿔 올려 주세요.'); } finally { ctx.close(); }
  const s = Math.max(0, start), e = Math.min(audio.duration, end == null ? audio.duration : end);
  if (!(e - s >= 1)) throw new Error('구간이 너무 짧아요. 시작과 끝을 확인해 주세요.');
  if (e - s > 600) throw new Error('QR 음성은 10분까지 만들 수 있어요.');
  const rate = 22050, off = new OfflineAudioContext(1, Math.ceil((e - s) * rate), rate);
  const node = off.createBufferSource(); node.buffer = audio; node.connect(off.destination); node.start(0, s, e - s);
  const d = (await off.startRendering()).getChannelData(0);
  const fade = Math.min(d.length / 2, rate * 0.04);
  for (let i = 0; i < fade; i++) { d[i] *= i / fade; d[d.length - 1 - i] *= i / fade; }
  const v = new DataView(new ArrayBuffer(44 + d.length * 2)), str = (o, t) => [...t].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 0x7fff, true);
  return { blob: new Blob([v], { type: 'audio/wav' }), start: s, end: e, duration: e - s };
}
let QR_MOD = null;
const qrLib = () => QR_MOD || (QR_MOD = import('./qr.mjs'));
function hydrateQR() {
  const els = document.querySelectorAll('[data-qr]');
  if (!els.length) return;
  qrLib().then(q => els.forEach(el => { el.innerHTML = q.qrSvg(el.dataset.qr, { label: el.dataset.label }); })).catch(e => toast('QR을 그리지 못했어요: ' + e.message));
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const clipFileName = (cl, ext) => `QR-${CUR.code}-${String(cl.title || cl.id).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40)}.${ext}`;

/* ---------- 질문 탭: 질문 목록·승인 → 질문 보내기 → 녹음 받는 방법(링크·AI 대화) → 지난 이야기 요약 → 질문 더 담기 ---------- */
function tabQuestions(c) {
  const admin = isAdmin();
  const plans = c.plans.slice().sort(lifeOrder);
  const drafts = plans.filter(p => p.status === '초안');
  const item = p => {
    const act = [];
    if (p.status === '초안' && admin) act.push(`<button class="btn small" data-act="plan-status" data-id="${p.id}" data-status="승인">승인</button>`);
    if (p.status === '보냄') act.push(`<button class="btn small sub-btn" data-act="plan-status" data-id="${p.id}" data-status="답변 도착">답 왔어요</button>`);
    if (['초안', '승인', '보냄'].includes(p.status)) act.push(`<button class="btn small sub-btn" data-act="plan-status" data-id="${p.id}" data-status="건너뜀">빼기</button>`);
    if (['초안', '승인', '건너뜀'].includes(p.status)) act.push(`<button class="btn small sub-btn" data-act="plan-del" data-id="${p.id}">지우기</button>`);
    return `<li class="q-item s-${(PLAN_LABEL[p.status] || ['todo'])[0]}"><div class="q-main"><span class="q-text">${esc(p.text)}</span>
      <span class="q-meta">${planBadge(p.status)} ${stagePill(p.stage)} ${p.source === 'ai' ? pill('AI 제안', 'src') : ''}${p.sent_at ? ` <span class="muted">보낸 날 ${esc(p.sent_at.slice(0, 10))}</span>` : ''}</span>
      ${p.reason ? `<p class="reason"><b>왜 이 질문?</b> ${esc(p.reason)}</p>` : ''}</div><div class="q-act">${act.join('')}</div></li>`;
  };
  const approveAll = drafts.length ? (admin
    ? `<button class="btn big" data-act="plans-approve-all"><span aria-hidden="true"></span>승인 전 질문 ${drafts.length}개 모두 승인</button>`
    : `<p class="box info">승인 전 질문 ${drafts.length}개가 관리자 승인을 기다려요. 관리자에게 부탁해 주세요.</p>`) : '';
  return `<h2 class="sec">질문 목록 <span class="count">${plans.length}</span></h2>
    <p class="sec-help">살아온 순서대로 놓여 있어요. 녹음 링크에서도 이 순서로 하루 5개까지 나와요. <b>승인된 질문만</b> 가족에게 보여요.</p>
    ${approveAll}
    ${plans.length ? `<ul class="q-list">${plans.map(item).join('')}</ul>` : '<p class="empty">아직 담은 질문이 없어요. 아래 \'질문 더 담기\'에서 담아 주세요.</p>'}
    ${sendCard(c)}
    <h2 class="sec">녹음 받는 방법</h2>
    <details class="card" id="sec-links"${c.links && c.links.some(l => !l.revoked_at) ? '' : ' open'}><summary>녹음 링크 <span class="muted">(가족이 휴대폰으로 녹음)</span></summary>${recordLinkCard(c)}</details>
    <details class="card" id="ai"><summary>AI 대화 · AI 전화 <span class="muted">(AI가 대신 여쭤봐요)</span></summary>${aiCard(c)}</details>
    ${c.memory ? `<details class="card" id="memory"><summary>지난 이야기 요약 <span class="muted">(AI 이어 듣기)</span>${c.memory.draft ? ' ' + badge('now', '확인할 초안 있음') : ''}</summary>${memoryCard(c)}</details>` : ''}
    <h2 class="sec">＋ 질문 더 담기</h2>
    ${lifeCard(c)}${planAddCard(c)}
    <dialog id="list-dialog" aria-labelledby="list-dialog-title"></dialog><dialog id="ai-dialog" aria-labelledby="ai-dialog-title"></dialog>`;
}
function planAddCard(c) {
  const used = new Set(c.plans.map(p => p.question_id).filter(Boolean));
  const avail = QUESTIONS.filter(q => q.active && !used.has(q.id));
  const nextWeek = c.plans.reduce((m, p) => Math.max(m, p.week), 0) + 1;
  return `<details class="card"><summary>질문 하나 직접 넣기</summary><form data-form="plan-add" data-id="${c.id}">
    <label for="p_q">질문 은행에서 고르기</label><select id="p_q" name="question_id"><option value="">직접 쓰기</option>${avail.map(q => `<option value="${q.id}">${esc(q.topic ? '[' + q.topic + '] ' : '')}${esc(q.text)}</option>`).join('')}</select>
    <label for="p_t">질문 문장 <span class="muted">(고르면 채워져요. 고쳐도 돼요)</span></label><input id="p_t" name="text" type="text" maxlength="500">
    <input type="hidden" name="week" value="${nextWeek}">
    <p class="row"><button class="btn" type="submit">담기</button><span class="muted">담으면 '승인 전'이에요. 관리자가 승인해야 가족에게 보여요.</span></p></form></details>`;
}
function lifeCard(c) {
  const used = new Set(c.plans.map(p => p.question_id).filter(Boolean));
  const head = `<details class="card" id="life"><summary>살아온 순서대로 질문 담기</summary>`;
  if (!hasStages() || !QUESTIONS.some(q => q.stage)) return `${head}<p class="muted">질문 은행에 인생 단계가 아직 없어요.</p></details>`;
  const byStage = Object.keys(STAGES).map(Number).map(n => ({ n, all: QUESTIONS.filter(q => q.stage === n && q.active), left: QUESTIONS.filter(q => q.stage === n && q.active && !used.has(q.id)) }));
  const left = byStage.reduce((x, g) => x + g.left.length, 0);
  if (!left) return `${head}<p class="muted">질문 은행의 단계별 질문을 모두 담았어요.</p></details>`;
  const firstOpen = byStage.find(g => g.left.length);
  return `${head}<p>어린 시절부터 지금까지 순서대로 질문을 담아요. 이미 담은 질문은 빠져요.</p>
    <p class="box info"><b>'원할 때만' 질문은 처음에 빼 두었어요.</b> 힘든 기억일 수 있어요. 부모님과 가족이 괜찮다고 할 때만 골라 주세요.</p>
    <form data-form="plan-bulk" data-id="${c.id}">
      <p class="row"><button type="button" class="btn small sub-btn" data-act="life-pick" data-mode="safe">'원할 때만' 빼고 모두</button><button type="button" class="btn small sub-btn" data-act="life-pick" data-mode="all">모두</button><button type="button" class="btn small sub-btn" data-act="life-pick" data-mode="none">하나도 안 고름</button></p>
      ${byStage.map(g => `<details class="sub-box"${g === firstOpen ? ' open' : ''}><summary><b>${g.n}. ${esc(STAGES[g.n])}</b> <span class="muted" data-stage-count="${g.n}"></span></summary>
        ${g.left.length ? g.left.map(q => `<label class="check-line"><input type="checkbox" name="q" value="${q.id}" data-life data-stage="${g.n}"${optionalQ(q) ? ' data-optional' : ' checked'}><span>${esc(q.text)}${optionalQ(q) ? ' <span class="pill warn">원할 때만</span>' : ''}</span></label>`).join('')
          : '<p class="muted">이 시절 질문은 모두 담았어요.</p>'}
        ${g.all.length - g.left.length ? `<p class="muted">이미 담은 질문 ${g.all.length - g.left.length}개</p>` : ''}</details>`).join('')}
      <p class="row"><button class="btn big" type="submit">고른 질문 <span data-life-total>0</span>개 담기</button><span class="muted">담으면 '승인 전'이에요.</span></p></form></details>`;
}
function lifeCount(form) {
  if (!form) return;
  const boxes = [...form.querySelectorAll('[data-life]')];
  form.querySelectorAll('[data-stage-count]').forEach(el => { const mine = boxes.filter(b => b.dataset.stage === el.dataset.stageCount); el.textContent = mine.length ? `고른 ${mine.filter(b => b.checked).length} / 남은 ${mine.length}` : '모두 담음'; });
  $('[data-life-total]', form).textContent = boxes.filter(b => b.checked).length;
}

/* 질문 보내기 (예전 '발송 대기열'): 보낼 질문 고르기 → 받는 사람 → 링크 → 문안 복사 → '보냈어요'.
   링크 주소는 만든 순간에만 알 수 있으므로, 사용 중인 링크가 있으면 '받은 링크를 다시 열어 주세요'로 안내한다. */
const AUD = { child: { name: '자녀용', to: '보호자(자녀)에게' }, parent: { name: '부모님용', to: '부모님께' } };
const audOf = a => AUD[a] || AUD.child;
const fillTpl = (tpl, v) => { let t = tpl; Object.entries(v).forEach(([k, x]) => { t = t.split(`{${k}}`).join(x); }); return t; };
const questionText = qs => qs.length === 1 ? qs[0] : qs.map((q, i) => `${i + 1}. ${q}`).join('\n');
function linkText(aud, url, active) {
  if (url) return aud === 'parent' ? `아래 링크를 누르시면 질문이 보이고, 말씀하시면 녹음됩니다.\n${url}` : `아래 링크를 부모님 곁에서 열어 녹음해 주세요.\n${url}`;
  if (active) return aud === 'parent' ? '지난번에 받으신 링크를 다시 누르시면 이번 질문이 먼저 나옵니다.' : '지난번에 보내 드린 녹음 링크를 다시 열면 이번 질문이 맨 앞에 보입니다.';
  return '[링크 자리: 위에서 새 링크를 만들어 주세요]';
}
function sendCard(c) {
  const ready = c.plans.filter(p => p.status === '승인').sort(lifeOrder);
  const head = `<h2 class="sec" id="send">질문 보내기 <span class="count">${ready.length}</span></h2>`;
  if (!ready.length) return `${head}<p class="empty">보낼 질문이 없어요. 위에서 질문을 승인하면 여기서 보낼 수 있어요.</p>`;
  if (!c.tpl || c.links === null) return `${head}<p class="box warn">문안이나 링크 정보를 불러오지 못했어요. 새로고침해 주세요.</p>`;
  const now = new Date().toISOString();
  const live = aud => (c.links || []).filter(l => (l.audience || 'child') === aud && !l.revoked_at && l.expires_at > now).sort((a, b) => (a.expires_at < b.expires_at ? 1 : -1))[0] || null;
  const links = { child: live('child'), parent: live('parent') };
  QUEUE[c.id] = { c: { ...c, ready, links }, tpl: c.tpl, url: {} };
  const aud0 = links.parent && !links.child ? 'parent' : 'child';
  const who = (aud, label, name, phone) => `<label class="check-line"><input type="radio" name="aud_${c.id}" value="${aud}" data-q-aud${aud === aud0 ? ' checked' : ''}><span><b>${label}</b> ${esc(name) || ''} <small>${phone ? `<span data-masked="${esc(phone)}">${esc(maskContact(phone))}</span> <button type="button" class="link-btn" data-act="reveal">보기</button>` : '휴대폰 번호 미입력'}</small></span></label>`;
  return `${head}<section class="card send-card" data-cid="${c.id}">
    <ol class="steps3"><li><b>1</b> 보낼 질문과 받는 사람을 골라요</li><li><b>2</b> 문안을 복사해서 카카오톡·문자로 보내요</li><li><b>3</b> '보냈어요'를 눌러요</li></ol>
    <div class="send-grid"><div>
      <fieldset class="picks"><legend>보낼 질문</legend>${ready.map((p, i) => `<label class="check-line"><input type="checkbox" value="${p.id}" data-q-pick${i < 3 ? ' checked' : ''}><span>${esc(p.text)}</span></label>`).join('')}</fieldset>
      <fieldset class="picks"><legend>받는 사람</legend>${who('child', '보호자(자녀)', c.guardian_name, c.guardian_contact)}${who('parent', '부모님', c.parent_name, c.parent_phone)}</fieldset>
      <div class="link-line" data-link-line></div></div>
    <div><label for="msg_${c.id}">보낼 문안 <span class="muted">(고쳐도 돼요)</span></label><textarea id="msg_${c.id}" class="msg-edit" data-msg rows="11"></textarea>
      <p class="row"><button class="btn" data-act="q-copy"><span aria-hidden="true"></span>문안 복사</button><button class="btn big" data-act="q-sent"><span aria-hidden="true"></span>보냈어요</button></p></div></div></section>`;
}
function paintSend(card) {
  const st = QUEUE[card.dataset.cid]; if (!st || !$('[data-msg]', card)) return;
  const c = st.c, aud = ($('[data-q-aud]:checked', card) || {}).value || 'child', A = audOf(aud);
  const qs = [...card.querySelectorAll('[data-q-pick]:checked')].map(i => c.ready.find(p => p.id === +i.value).text);
  const active = c.links[aud], url = st.url[aud];
  $('[data-link-line]', card).innerHTML = url ? `<p class="box ok">새 ${A.name} 링크를 문안에 넣었어요. 이 화면을 벗어나면 링크 주소를 다시 볼 수 없어요.</p>`
    : active ? `<p>${badge('done', `${A.name} 링크 사용 중`)} <span class="muted">${esc(active.expires_at.slice(0, 10))}까지</span><br><span class="muted">문안에 '받은 링크를 다시 열어 달라'는 안내가 들어가요.</span> <button type="button" class="link-btn" data-act="q-newlink">링크를 잃어버렸다면 새로 만들기</button></p>`
    : `<p class="box warn">사용 중인 ${A.name} 링크가 없어요. <button type="button" class="btn small" data-act="q-newlink">새 ${A.name} 링크 넣기</button></p>`;
  const tpl = st.tpl[aud === 'parent' ? 'parent_message_template' : 'message_template'];
  const link = linkText(aud, url, active);
  const nm = v => String(v || '').trim().replace(/님$/, '');
  let msg = fillTpl(tpl, { 보호자: nm(c.guardian_name) || '보호자', 부모님: nm(c.parent_name) || '부모', 질문: qs.length ? questionText(qs) : '[보낼 질문을 골라 주세요]', 링크: link });
  if (!tpl.includes('{링크}')) msg += '\n\n' + link;
  $('[data-msg]', card).value = msg;
}

/* 녹음 링크: 자녀용(자녀가 부모님 곁에서 녹음)과 부모님용(부모님이 직접 녹음) */
const linkState = (l, now) => l.revoked_at ? badge('todo', '멈춤') : l.expires_at < now ? badge('todo', '기한 지남') : badge('done', '쓰는 중');
function recordLinkCard(c) {
  if (c.links === null) return '<p class="box warn">링크 목록을 불러오지 못했어요.</p>';
  const consent = hasConsent(c, '음성 녹음과 보관');
  const ready = c.plans.filter(p => ['승인', '보냄'].includes(p.status)).length;
  const now = new Date().toISOString();
  const rows = (c.links || []).map(l => `<tr><td><b>${audOf(l.audience).name}</b></td><td class="num">${esc(l.created_at.slice(0, 10))}</td><td class="num">${esc(l.expires_at.slice(0, 10))}</td>
    <td class="num">${l.upload_count}개${l.last_used_at ? `<span class="sub-line">마지막 ${esc(l.last_used_at.slice(0, 10))}</span>` : ''}</td><td>${linkState(l, now)}</td>
    <td>${!l.revoked_at && l.expires_at >= now ? `<button class="btn small sub-btn" data-act="link-revoke" data-id="${l.id}">멈추기</button>` : ''}</td></tr>`).join('');
  return `<section id="links-body"><p>링크를 휴대폰에서 열면 <b>승인한 질문</b>을 보며 녹음해 보낼 수 있어요. 보낸 녹음은 '진행' 탭에 새 녹음으로 들어와요. 링크로는 녹음 올리기만 되고 다른 정보는 볼 수 없어요.</p>
    ${consent ? '' : `<p class="box warn"><b>!</b> '정보·동의' 탭에서 <b>음성 녹음과 보관</b> 동의를 먼저 체크해야 링크로 녹음을 보낼 수 있어요.</p>`}
    <p>지금 녹음할 수 있는 질문 <b>${ready}개</b></p>
    <div class="choice-grid">
      <div class="choice"><h4>자녀용 링크</h4><p>보호자(자녀)가 부모님 곁에서 질문을 읽어 드리고, 대답을 녹음해요.</p><button class="btn" data-act="link-new" data-id="${c.id}" data-aud="child">자녀용 링크 만들기</button></div>
      <div class="choice"><h4>부모님용 링크</h4><p>부모님이 직접 링크를 열어 큰 글자로 질문을 보고 녹음해요. AI 대화도 이 링크에서 해요.</p><button class="btn" data-act="link-new" data-id="${c.id}" data-aud="parent">부모님용 링크 만들기</button></div>
    </div>
    <div class="new-link" aria-live="polite"></div>
    <p class="muted">링크는 90일 동안 쓸 수 있고, 주소는 만든 순간에만 보여요. 잃어버리면 새로 만들고 이전 링크는 멈춰 주세요.</p>
    ${rows ? `<table><tr><th>받는 사람</th><th>만든 날</th><th>쓸 수 있는 날</th><th>받은 녹음</th><th>상태</th><th></th></tr>${rows}</table>` : ''}</section>`;
}

/* AI 인터뷰: 서버 함수 interview 의 config · call · fetch_audio */
const AI_CONSENTS = ['음성 녹음과 보관', 'AI 처리 위탁(국외 이전 포함)'];
const AI_SETUP = [['key', 'ElevenLabs API 키'], ['agent', 'AI 인터뷰 에이전트'], ['phone', '발신 전화번호 연결'], ['webhook', '통화 결과 받기 (웹훅 서명 키)'], ['policy', '통화 운영 정책 확인 (사전 안내 · 녹음 고지)']];
const checkItem = (ok, label, fix) => `<li>${ok ? badge('done', '됨') : badge('warn', '필요')}<span>${label}${!ok && fix ? `<small>${fix}</small>` : ''}</span></li>`;
function aiSessionRows(sessions) {
  return sessions.map(s => {
    const stale = s.status === '거는 중' && Date.now() - new Date(s.created_at).getTime() > 30 * 60e3;
    const result = s.status === '실패' ? `<span class="warn-text">${esc(s.failure || '이유가 기록되지 않았어요')}</span>`
      : stale ? '<span class="warn-text">30분이 지나도 결과가 오지 않았어요. 웹훅 설정을 확인해 주세요.</span>'
      : s.status === '거는 중' ? '<span class="muted">연결을 확인하는 중이에요. 바로 다시 걸지 말고 몇 분 뒤 새로고침해 주세요.</span>'
      : s.transcript_id ? `<a href="#/customer/${s.customer_id}">녹음 보기</a>` : `<span class="muted">${s.channel === 'phone' ? '통화' : '대화'}가 끝나면 녹음이 들어와요</span>`;
    const fetchBtn = s.audio_pending ? `<span class="sub-line">녹음 파일을 아직 받지 못했어요</span><button class="btn small sub-btn" data-act="ai-fetch" data-cid="${s.customer_id}" data-sid="${esc(s.id)}">녹음 다시 가져오기</button>` : '';
    const safety = s.safety_note ? `<div class="safety">${badge('warn', '주의 · 확인 필요')}<p>${esc(s.safety_note)}</p></div>` : '';
    return `<tr><td>${s.channel === 'phone' ? 'AI 전화' : 'AI 대화'}<span class="sub-line">질문 ${(s.plan_ids || []).length}개</span></td><td class="num">${esc((s.created || '').slice(0, 16))}</td>
      <td class="num">${lengthText(s.duration_secs)}</td><td>${aiBadge(s.status)}</td><td>${safety}${result}${fetchBtn}</td></tr>`;
  }).join('');
}
function aiCard(c) {
  const cfg = c.ai;
  if (!cfg) return '';
  const admin = isAdmin(), sessions = c.ai_sessions || [];
  const history = `<h4>AI 대화 기록</h4>${sessions.length ? `<table><tr><th>방식</th><th>시작</th><th>길이</th><th>상태</th><th>결과</th></tr>${aiSessionRows(sessions)}</table>` : '<p class="muted">아직 AI 대화 기록이 없어요.</p>'}`;
  const plans = c.plans.filter(p => ['승인', '보냄'].includes(p.status));
  const consentOk = AI_CONSENTS.every(i => hasConsent(c, i));
  const keepOk = c.delete_after && c.delete_after >= META.today;
  const webOk = !cfg.error && cfg.web_ready && consentOk && plans.length && keepOk;
  const top = `<section class="ai-card"><p>부모님용 링크를 보내 드리면, 부모님이 휴대폰에서 <b>AI와 대화하며</b> 승인된 질문에 답하실 수 있어요. 대화가 끝나면 '진행' 탭에 <b>AI 대화</b> 녹음으로 들어와요.</p>
    <p class="row"><button class="btn" data-act="link-new" data-id="${c.id}" data-aud="parent">부모님용 링크 만들기</button>${webOk ? badge('done', 'AI 대화 가능') : badge('warn', 'AI 대화 준비 필요')}</p>
    <div class="new-link" aria-live="polite"></div>
    <p class="muted">대화는 ElevenLabs(국외)에서 처리돼요. 기본 설정에서는 음성을 우리 저장소로 옮긴 뒤 ElevenLabs 쪽 대화 기록을 지워요.</p>`;
  if (cfg.error) return `${top}<p class="box warn">AI 인터뷰 서버에 연결하지 못했어요. ${esc(cfg.error)}<br>링크는 지금도 만들 수 있지만, 그동안은 부모님이 직접 녹음하는 화면만 보여요.</p>${history}</section>`;
  const setupList = `<ul class="checklist">${AI_SETUP.filter(([k]) => k !== 'phone').map(([k, label]) => checkItem(!!cfg[k], label)).join('')}</ul>`;
  const guide = admin ? `<div class="box info"><b>AI 대화를 쓰려면 먼저 설정이 필요해요.</b><ol>
      <li>ElevenLabs에서 AI 인터뷰 에이전트를 만들고, 웹훅 주소로 <code>${esc(SUPABASE_URL + '/functions/v1/interview')}</code> 를 등록해요.</li>
      <li>Supabase 대시보드 → Edge Functions → Secrets 에 <code>ELEVENLABS_API_KEY</code>, <code>ELEVENLABS_AGENT_ID</code>, <code>ELEVENLABS_WEBHOOK_SECRET</code> 를 넣어요. 키는 채팅이나 문서에 붙여 넣지 마세요.</li>
      <li>통화 첫머리 녹음 안내 문구를 정한 뒤 <code>AI_CALL_POLICY_CONFIRMED</code> 를 <code>true</code> 로 넣어요.</li></ol></div>`
    : `<p class="box info">AI 대화가 아직 설정되지 않았어요. 관리자에게 부탁해 주세요. 그동안 부모님용 링크로는 직접 녹음만 할 수 있어요.</p>`;
  const setup = `<h4>AI 설정 ${cfg.web_ready ? badge('done', '설정 끝') : badge('warn', '설정 필요')}</h4>
    ${cfg.web_ready ? `<details class="sub-box"><summary>설정 항목 보기</summary>${setupList}</details>` : setupList + guide}
    ${cfg.web_ready && !cfg.webhook ? '<p class="box warn">웹훅 서명 키가 없어 대화가 끝나도 녹음이 들어오지 않아요. 관리자에게 알려 주세요.</p>' : ''}`;
  const cust = `<h4>이 고객 준비</h4><ul class="checklist">
    ${AI_CONSENTS.map(i => checkItem(hasConsent(c, i), `동의: ${esc(i)}`, `<a href="#/customer/${c.id}/info">'정보·동의' 탭에서 체크하기</a>`)).join('')}
    ${checkItem(plans.length, `승인된 질문 ${plans.length}개`, '위 질문 목록에서 승인해 주세요')}
    ${checkItem(keepOk, '보관 기한 안에 있음', `<a href="#/customer/${c.id}/info">'정보·동의' 탭에서 보관 기한 확인하기</a>`)}</ul>`;
  let phone;
  if (!cfg.phone_ready) phone = '<p class="muted later-note">AI 전화 걸기는 나중에 켤 예정이에요 (발신용 전화번호 필요).</p>';
  else {
    const phoneOk = /^(\+[1-9][0-9]{7,14}|0[0-9]{8,10})$/.test(String(c.parent_phone || '').replace(/[^0-9+]/g, ''));
    const canCall = consentOk && phoneOk && plans.length && keepOk;
    phone = `<details class="sub-box"><summary>AI 전화 걸기</summary>
      <ul class="checklist">${checkItem(phoneOk, `부모님 휴대폰 ${phoneOk ? maskedPhone(c.parent_phone) : ''}`, `<a href="#/customer/${c.id}/info">'정보·동의' 탭에서 ${c.parent_phone ? '번호 확인하기' : '넣기'}</a>`)}</ul>
      ${plans.length ? `<form data-form="ai-call" data-id="${c.id}"><fieldset class="picks"><legend>여쭐 질문 <span class="muted">(3개까지)</span></legend>
        ${plans.map((p, i) => `<label class="check-line"><input type="checkbox" name="plan" value="${p.id}" data-ai-pick${i < 3 ? ' checked' : ''}><span>${esc(p.text)}</span></label>`).join('')}</fieldset>
        <p class="row"><button class="btn" type="submit"${canCall ? '' : ' disabled'}>부모님께 AI 전화 걸기</button><span class="muted">${canCall ? '한 고객에게 하루 3번까지 걸 수 있어요.' : '위 준비를 모두 마치면 걸 수 있어요.'}</span></p></form>` : ''}
      </details>`;
  }
  return `${top}<div class="ai-grid"><div>${setup}</div><div>${cust}</div></div>${phone}${history}</section>`;
}

/* 지난 이야기 요약 (AI 이어 듣기). AI 초안은 담당자가 확인해야 요약이 되고, 확인된 요약만 다음 AI 대화에 전달된다. */
function memoryCard(c) {
  const m = c.memory;
  if (!m) return '';
  const tr = id => (c.transcripts || []).find(t => t.id === id);
  const basis = (m.draft_from || []).map(id => { const t = tr(id); return t ? `${esc(t.title || '녹음 ' + id)} <small class="muted">${esc(t.created.slice(0, 10))}</small>` : `<span class="muted">녹음 ${id} (지워짐)</span>`; });
  const box = (text, label) => `<label for="mem_${c.id}">${label} <span class="muted" data-mem-count>${String(text || '').length}/600자</span></label><textarea id="mem_${c.id}" maxlength="600" rows="5" data-mem-text>${esc(text || '')}</textarea>`;
  return `<div class="row between"><p>${m.enabled ? badge('done', '이 고객 켜짐') : badge('todo', '이 고객 꺼짐')}</p><button class="btn small sub-btn" data-act="mem-toggle" data-cid="${c.id}" data-on="${m.enabled ? 0 : 1}">${m.enabled ? '이 고객 이어 듣기 끄기' : '이 고객 이어 듣기 켜기'}</button></div>
    ${m.global ? '' : `<p class="box warn"><b>이어 듣기는 아직 꺼져 있어요.</b> 법률 검토가 끝나면 관리자가 설정에서 켜요. 꺼져 있는 동안에는 요약이 AI에 전달되지 않아요.</p>`}
    <p class="muted">AI 대화를 시작할 때 지난번 이야기를 짧게 기억해 이어서 여쭤요. <b>확인한 요약만</b> 다음 대화에 전달돼요. 건강·돈·가족 갈등·다른 사람 실명·연락처는 넣지 마세요.</p>
    ${m.forget_note ? `<p class="box warn"><b>!</b> 부모님이 기억하지 말라고 하셨어요${m.forget_when ? ` <small>(${esc(m.forget_when.slice(0, 16))})</small>` : ''}: <span class="forget-text">${esc(m.forget_note)}</span><br><small>요약과 초안에 이 내용을 넣지 마세요.</small></p>` : ''}
    ${m.draft ? `<div class="mem-block draft"><h4>${badge('now', 'AI 초안 · 확인 전')} <span class="muted">${esc((m.draft_when || '').slice(0, 16))}</span></h4>
        ${basis.length ? `<p><b>바탕이 된 녹음</b> ${basis.join(' · ')}</p>` : ''}
        ${box(m.draft, '고칠 곳을 고친 뒤 확인해 주세요')}
        <p class="row"><button class="btn" data-act="mem-confirm" data-cid="${c.id}">고쳐서 확인</button><button class="btn sub-btn" data-act="mem-drop" data-cid="${c.id}">초안 버리기</button></p></div>` : ''}
    <div class="mem-block"><h4>확인된 요약 ${m.summary ? badge('done', '다음 대화에 씀') : ''}</h4>
      ${m.summary ? `<div class="raw-box">${esc(m.summary)}</div><p class="muted">${esc(m.confirmed_name || '담당자')} 확인 · ${esc((m.confirmed || '').slice(0, 16))}</p>` : '<p class="muted">아직 확인된 요약이 없어요. AI 대화는 "처음 이야기 나누는 날"로 시작해요.</p>'}
      ${m.draft ? '' : `<details class="sub-box"${m.summary ? '' : ' open'}><summary>${m.summary ? '요약 고치기' : '요약 직접 쓰기'}</summary>${box(m.summary, '요약')}<p class="row"><button class="btn" data-act="mem-confirm" data-cid="${c.id}">저장하고 확인</button></p></details>`}
      ${m.summary ? `<p><button class="btn small danger" data-act="mem-clear" data-cid="${c.id}">요약 지우기</button></p>` : ''}</div>`;
}

/* ---------- 정보·동의 탭 ---------- */
function tabInfo(c) {
  const admin = isAdmin(), d = daysLeft(c.delete_after);
  const map = Object.fromEntries(c.consents.map(r => [r.item, r]));
  const agreedN = META.consentItems.filter(i => (map[i] || {}).agreed).length;
  const rows = META.consentItems.map((item, i) => {
    const r = map[item] || {};
    return `<label class="consent-line"><input type="checkbox" name="agree_${i}"${r.agreed ? ' checked' : ''}><span>${esc(item)}</span>
      <input type="date" name="date_${i}" value="${esc(r.agreed_on)}" aria-label="${esc(item)} 동의한 날"></label>`;
  }).join('');
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  return `<section class="card"><h2 class="card-title">한눈에</h2><dl class="summary">
      ${row('부모님', (esc(c.parent_name) || '<span class="warn-text">미입력</span>') + ` <span class="muted">${esc(personMeta(c.parent_gender, c.parent_birthday, c.parent_birth))}</span>`)}${row('부모님 휴대폰', maskedPhone(c.parent_phone))}
      ${row('보호자', (esc(c.guardian_name) || '-') + ` <span class="muted">${esc(personMeta(c.guardian_gender, c.guardian_birthday))}</span>`)}${row('보호자 휴대폰', maskedPhone(c.guardian_contact))}
      ${row('고향', esc(c.hometown) || '-')}${row('담당자', esc(c.owner_name) || '<span class="warn-text">미배정</span>')}
      ${row('보관 기한', c.delete_after ? `${esc(c.delete_after)} <span class="${d <= 30 ? 'warn-text' : 'muted'}">(${d < 0 ? -d + '일 지남' : d + '일 남음'})</span>` : '<span class="warn-text">! 미설정</span>')}
      ${row('신청 경로', c.source === 'signup' ? '사전 예약 페이지' : '직접 등록')}${c.notes ? row('메모', `<span class="pre">${esc(c.notes)}</span>`) : ''}</dl></section>
    <form class="card" data-form="consents" data-id="${c.id}"><h2 class="card-title">동의 <span class="count">${agreedN}/${META.consentItems.length}</span></h2>
      <p class="muted">동의서를 받은 날짜를 적어 주세요. 비워 두고 체크하면 오늘 날짜로 저장돼요.</p>${rows}
      <p><button class="btn big" type="submit">동의 저장</button></p></form>
    <details class="card"><summary>정보 고치기</summary><form data-form="cust-info" data-id="${c.id}">${customerFields(c)}
      <h3 class="fs">진행과 보관</h3><div class="row fill"><div><label for="c_status">진행 상태</label><select id="c_status" name="status">${options(META.customerStatus, c.status)}</select></div>
      ${admin ? `<div><label for="c_owner">담당자</label><select id="c_owner" name="owner_id"><option value=""${c.owner_id ? '' : ' selected'}>미배정</option>${TEAM.map(u => `<option value="${u.id}"${u.id === c.owner_id ? ' selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div>` : ''}
      <div><label for="c_delivered">책 전달한 날</label><input id="c_delivered" name="delivered_at" type="date" value="${esc(c.delivered_at)}"></div>
      <div><label for="c_delete">보관 기한 (파기할 날)</label><input id="c_delete" name="delete_after" type="date" value="${esc(c.delete_after)}"></div></div>
      <p class="row"><button class="btn sub-btn" type="button" data-act="year-rule">전달한 날 + 1년으로 보관 기한 채우기</button></p>
      <p><button class="btn big" type="submit">저장하기</button></p></form></details>`;
}

/* ---------- 내려받기·파기 탭 ---------- */
function tabManage(c) {
  const admin = isAdmin();
  return `<section class="card"><h2 class="card-title">파일로 내려받기</h2><p>이 고객의 정보, 동의, 질문, 녹음 글, 이야기를 파일 하나(<code>${esc(c.code)}.md</code>)로 내려받아요. 녹음 파일은 들어가지 않아요. 내려받은 파일은 작업이 끝나면 지워 주세요. 내려받은 기록이 남아요.</p>
    <p><button class="btn" data-act="export" data-id="${c.id}">내려받기</button></p></section>
    <section class="card danger-zone"><h2 class="card-title">파기</h2>
    ${admin ? `<p>고객 정보, 녹음, 글, 이야기, 질문, 올려 둔 녹음 파일을 <b>모두 지워요. 되돌릴 수 없어요.</b> 고객 번호와 파기한 날, 담당자만 파기 기록에 남아요. 따로 내려받은 파일도 직접 지워 주세요.</p>
    <form data-form="destroy" data-id="${c.id}"><label for="dc">확인을 위해 고객 번호 <b>${esc(c.code)}</b> 를 적어 주세요</label><input id="dc" name="confirm" type="text" autocomplete="off">
    <p><button class="btn danger big" type="submit">파기하기</button></p></form>` : '<p class="box info">파기는 관리자만 할 수 있어요. 관리자에게 부탁해 주세요.</p>'}</section>`;
}

/* ---------- 설정 (관리자만): 팀원 · AI 설정·비용 · 질문 은행 · 파기 대기 · 활동 기록 · 도움말 ---------- */
const KIND = { llm: '글 다듬기 (Claude)', stt: '녹음 → 글', voice: 'AI 음성 대화' };
function capMeter(spend, cap) {
  const pct = cap ? spend / cap * 100 : 0, w = Math.min(100, pct);
  const st = pct >= 100 ? ['warn', '상한 도달'] : pct >= 80 ? ['warn', '상한 가까움'] : ['done', '여유 있음'];
  return `<div class="meter-tile"><div class="meter-head"><span class="meter-num">${usd(spend)}</span><span class="muted">/ 상한 ${usd(cap)}</span> ${badge(...st)}</div>
    <div class="meter" role="meter" aria-valuemin="0" aria-valuemax="${cap}" aria-valuenow="${spend.toFixed(2)}" aria-label="이번 달 추정 비용 ${usd(spend)}, 상한 ${usd(cap)}의 ${Math.round(pct)}%"><i class="${pct >= 80 ? 'hot' : ''}" style="width:${w}%"></i><b style="left:80%" aria-hidden="true"></b></div>
    <p class="muted">상한의 ${Math.round(pct)}% 사용 · 80%를 넘으면 '오늘 할 일'에 알림이 떠요. 상한에 닿으면 AI 자동 처리가 멈춰요.</p></div>`;
}
function usageBlock(d) {
  const capForm = `<form data-form="usage-cap"><div class="row fill"><div style="flex:0 1 240px"><label for="cap">한 달 상한 (달러)</label><input id="cap" name="cap" type="number" min="1" max="10000" step="1" value="${esc(d.cap)}" inputmode="decimal"></div></div>
    ${d.cap_set ? '' : `<p class="muted">상한을 따로 정하지 않아 기본값 ${usd(d.cap)}가 쓰이고 있어요.</p>`}<p><button class="btn" type="submit">상한 저장</button></p></form>`;
  if (d.missing) return `<p class="box warn">AI 사용 기록 표가 아직 없어요. 사용량 기록이 배포되면 여기에 비용이 나타나요.</p>${capForm}`;
  const now = d.rows.filter(r => r.month === d.month), spend = now.reduce((s, r) => s + r.cost_usd, 0);
  const byKind = Object.keys(KIND).map(k => { const rs = now.filter(r => r.kind === k); return { k, calls: rs.reduce((s, r) => s + (+r.calls || 0), 0), secs: rs.reduce((s, r) => s + r.seconds, 0), tok: rs.reduce((s, r) => s + (+r.input_tokens || 0) + (+r.output_tokens || 0), 0), cost: rs.reduce((s, r) => s + r.cost_usd, 0) }; });
  const cust = {};
  now.forEach(r => { const k = r.customer_id || 0, x = cust[k] = cust[k] || { id: r.customer_id, code: r.code, name: r.parent_name, llm: 0, stt: 0, voice: 0, total: 0 }; x[r.kind] = (x[r.kind] || 0) + r.cost_usd; x.total += r.cost_usd; });
  const custRows = Object.values(cust).sort((a, b) => b.total - a.total);
  const monthTotals = d.months.map(m => [m, d.rows.filter(r => r.month === m).reduce((s, r) => s + r.cost_usd, 0)]);
  const amount = k => k.k === 'llm' ? `${k.tok.toLocaleString()} 토큰` : `${Math.round(k.secs / 60).toLocaleString()}분`;
  return `<p class="muted">${esc(d.month)} (한국 시간) · 가격표로 계산한 <b>추정 비용</b>이에요. 실제 금액은 Anthropic·ElevenLabs 청구서에서 확인해 주세요.</p>${capMeter(spend, d.cap)}${capForm}
    <details class="sub-box"><summary>종류별 · 고객별 · 최근 석 달 보기</summary>
    <h4>종류별</h4><table><tr><th>종류</th><th>호출</th><th>사용량</th><th>추정 비용</th></tr>${byKind.map(k => `<tr><td>${KIND[k.k]}</td><td class="num">${k.calls.toLocaleString()}번</td><td class="num">${amount(k)}</td><td class="num"><b>${usd(k.cost)}</b></td></tr>`).join('')}</table>
    <h4>고객별</h4>${custRows.length ? `<table><tr><th>고객</th><th>글 다듬기</th><th>녹음 → 글</th><th>AI 음성 대화</th><th>합계</th></tr>${custRows.map(x => `<tr><td>${x.id ? `<a href="#/customer/${x.id}"><b>${esc(x.name) || '(성함 미입력)'}</b></a><span class="sub-line">${esc(x.code)}</span>` : '<span class="muted">파기한 고객</span>'}</td>
      <td class="num">${usd(x.llm)}</td><td class="num">${usd(x.stt)}</td><td class="num">${usd(x.voice)}</td><td class="num"><b>${usd(x.total)}</b></td></tr>`).join('')}</table>` : '<p class="muted">이번 달 AI 사용 기록이 없어요.</p>'}
    <h4>최근 석 달</h4><table><tr><th>달</th><th>추정 비용</th></tr>${monthTotals.map(([m, v]) => `<tr><td class="num">${esc(m)}</td><td class="num">${usd(v)}</td></tr>`).join('')}</table></details>`;
}
function bankBlock(tpl) {
  const st = hasStages();
  const stageSel = (v, label, id) => st ? `<select name="stage" aria-label="${label}"${id ? ` id="${id}"` : ''}><option value="">단계 없음</option>${Object.entries(STAGES).map(([n, t]) => `<option value="${n}"${+n === v ? ' selected' : ''}>${n}. ${esc(t)}</option>`).join('')}</select>` : '';
  const byStage = [...Object.keys(STAGES).map(Number), null].map(n => ({ n, qs: QUESTIONS.filter(q => (q.stage || null) === n) })).filter(g => g.qs.length);
  const row = q => `<li><form data-form="q-edit" data-id="${q.id}" class="bank-row">
      <input name="text" type="text" value="${esc(q.text)}" aria-label="질문">
      <div class="row">${stageSel(q.stage, '인생 단계')}<input name="topic" type="text" value="${esc(q.topic)}" aria-label="주제" placeholder="주제">
      <button class="btn small" type="submit">저장</button>
      <button class="btn small sub-btn" type="button" data-act="q-move" data-id="${q.id}" data-dir="up" aria-label="위로">↑</button>
      <button class="btn small sub-btn" type="button" data-act="q-move" data-id="${q.id}" data-dir="down" aria-label="아래로">↓</button>
      <button class="btn small sub-btn" type="button" data-act="q-toggle" data-id="${q.id}" data-on="${q.active ? 0 : 1}">${q.active ? '쓰지 않기' : '다시 쓰기'}</button>
      <button class="btn small sub-btn" type="button" data-act="q-del" data-id="${q.id}">지우기</button>${q.active ? '' : ' ' + badge('todo', '쓰지 않음')}</div></form></li>`;
  return `<p class="muted">고객에게 여쭐 질문을 살아온 순서대로 모아 둬요. 주제에 '원할 때만'이 붙은 질문은 담을 때 처음에는 빠져요.</p>
    <form data-form="q-new" class="sub-box"><h4>질문 추가</h4><div class="row fill">${st ? `<div style="flex:0 1 200px"><label for="qn_stage">인생 단계</label>${stageSel(null, '인생 단계', 'qn_stage')}</div>` : ''}<div style="flex:0 1 160px"><label for="qn_topic">주제</label><input id="qn_topic" name="topic" type="text" placeholder="어린 시절"></div>
      <div style="flex:3 1 280px"><label for="qn_text">질문 문장</label><input id="qn_text" name="text" type="text" maxlength="500" required></div></div>
      <p><button class="btn" type="submit">추가하기</button></p></form>
    ${byStage.map(g => `<details class="sub-box"><summary><b>${g.n ? `${g.n}. ${esc(STAGES[g.n])}` : '단계 없음'}</b> <span class="muted">${g.qs.length}개</span></summary><ul class="bank">${g.qs.map(row).join('')}</ul></details>`).join('')}
    ${tpl ? `<details class="sub-box"><summary><b>보내는 문안</b> <span class="muted">(질문 보내기에서 쓰여요)</span></summary><form data-form="tpl"><p class="muted"><code>{보호자}</code> <code>{부모님}</code> <code>{질문}</code> <code>{링크}</code> 자리에 고객 정보, 고른 질문, 링크 안내가 들어가요.</p>
      <label for="tpl_c">보호자(자녀)에게 보낼 때</label><textarea id="tpl_c" name="message_template" rows="8">${esc(tpl.message_template)}</textarea>
      <label for="tpl_p">부모님께 직접 보낼 때</label><textarea id="tpl_p" name="parent_message_template" rows="8">${esc(tpl.parent_message_template)}</textarea>
      <p><button class="btn" type="submit">문안 저장</button></p></form></details>` : ''}`;
}
function teamBlock(users) {
  const label = r => r === 'admin' ? '관리자' : r === 'staff' ? '담당자' : '승인 대기';
  const pending = users.filter(u => u.role === 'pending').length;
  return `<p class="muted">담당자는 자기에게 맡겨진 고객만 볼 수 있어요. 새 계정은 관리자가 여기서 만들어요.</p>
    ${pending ? `<p class="box warn">승인 대기 계정이 ${pending}개 있어요. 직접 만든 계정이 아니라면 역할을 정하지 말고 그대로 두세요.</p>` : ''}
    <ul class="team">${users.map(u => `<li><div><b>${esc(u.name)}</b> ${badge(u.role === 'pending' ? 'warn' : 'done', label(u.role))}<span class="sub-line">${esc(u.email)}</span></div>
      <form data-form="user-edit" data-id="${esc(u.id)}" class="row"><input name="password" type="password" placeholder="새 비밀번호" autocomplete="new-password" aria-label="${esc(u.name)} 새 비밀번호">
      <select name="role" aria-label="${esc(u.name)} 역할"><option value="staff"${u.role === 'staff' ? ' selected' : ''}>담당자</option><option value="admin"${u.role === 'admin' ? ' selected' : ''}>관리자</option><option value="pending"${u.role === 'pending' ? ' selected' : ''}>쓰지 않음(승인 대기)</option></select>
      <button class="btn small" type="submit">저장</button></form></li>`).join('')}</ul>
    <form data-form="user-new" class="sub-box"><h4>팀원 추가</h4><div class="row fill"><div><label for="un_n">이름</label><input id="un_n" name="name" type="text" required></div>
      <div><label for="un_e">이메일</label><input id="un_e" name="email" type="email" required autocomplete="off"></div>
      <div><label for="un_p">임시 비밀번호 (6자 이상)</label><input id="un_p" name="password" type="password" required autocomplete="new-password"></div>
      <div><label for="un_r">역할</label><select id="un_r" name="role"><option value="staff">담당자</option><option value="admin">관리자</option></select></div></div>
      <p><button class="btn" type="submit">추가하기</button></p></form>`;
}
const SET = [['team', '', '팀원'], ['ai', '', 'AI 설정·비용'], ['bank', '', '질문 은행·문안'], ['destroy', '', '파기 대기'], ['activity', '', '활동 기록'], ['help', '', '도움말']];
async function pageSettings(sec) {
  if (!isAdmin()) return `<header class="page-head"><h1>설정</h1></header><p class="box info">설정은 관리자만 볼 수 있어요.</p>`;
  if (!SET.some(x => x[0] === sec)) sec = 'team';
  SUBNAV = { title: '설정', items: SET.map(([k, ic, l]) => [`#/settings/${k}`, l, ic, k === sec]) };
  const [ , icon, title] = SET.find(x => x[0] === sec);
  let body;
  if (sec === 'team') body = `<section class="card">${teamBlock(await api('GET', '/users'))}</section>`;
  else if (sec === 'ai') {
    const [usage, mem] = await Promise.all([api('GET', '/usage').catch(e => ({ error: e.message })), api('GET', '/settings/memory').catch(() => ({ enabled: false }))]);
    body = `<section class="card"><div class="row between"><h3>인터뷰 이어 듣기 <span class="muted">(모든 고객 스위치)</span></h3>${mem.enabled ? badge('done', '켜짐') : badge('todo', '꺼짐')}</div>
      <p>켜면 AI 대화·전화가 지난번에 확인한 이야기 요약을 기억해 이어서 여쭙고, AI가 새 요약 초안을 만들어요. 고객별 끄기와 요약 확인은 고객 '질문'에서 해요.</p>
      <p class="box warn"><b>법률 검토 뒤에 켜 주세요.</b> 개인정보 처리방침과 동의서에 반영한 뒤 켜야 해요.</p>
      <p><button class="btn${mem.enabled ? ' sub-btn' : ''}" data-act="mem-global" data-on="${mem.enabled ? 0 : 1}">${mem.enabled ? '이어 듣기 끄기' : '이어 듣기 켜기'}</button></p></section>
      <section class="card"><h3>이번 달 AI 비용</h3>${usage.error ? `<p class="box warn">${esc(usage.error)}</p>` : usageBlock(usage)}</section>`;
  } else if (sec === 'bank') {
    const [qs, tpl] = await Promise.all([api('GET', '/questions'), api('GET', '/settings').catch(() => null)]);
    QUESTIONS = qs; body = `<section class="card">${bankBlock(tpl)}</section>`;
  } else if (sec === 'destroy') {
    const des = await api('GET', '/destruction').catch(() => ({ due: [], log: [] }));
    body = `<section class="card"><h3>보관 기한이 30일 안인 고객</h3>${des.due.length ? `<ul class="plain-list">${des.due.map(c => `<li><span><b>${esc(c.code)}</b> · ${esc(c.delete_after)}까지 ${c.overdue ? badge('warn', '기한 지남') : badge('now', '30일 안')}</span><a class="btn small" href="#/customer/${c.id}/manage">파기 화면으로</a></li>`).join('')}</ul>` : '<p class="muted">보관 기한이 30일 안으로 다가온 고객이 없어요.</p>'}</section>
      <section class="card"><h3>파기 기록</h3>${des.log.length ? `<table><tr><th>고객 번호</th><th>파기한 날</th><th>담당자</th></tr>${des.log.map(l => `<tr><td>${esc(l.code)}</td><td>${esc(l.destroyed_on)}</td><td>${esc(l.by_name)}</td></tr>`).join('')}</table>` : '<p class="muted">아직 없어요.</p>'}</section>`;
  } else if (sec === 'activity') {
    const act = await api('GET', '/activity').catch(() => []);
    body = `<section class="card">${act.length ? `<p class="muted">최근 300건. 누가 무엇을 열고 고쳤는지 남아요.</p><table><tr><th>시각</th><th>사람</th><th>한 일</th><th>대상</th><th>내용</th></tr>${act.map(r => `<tr><td class="num">${esc(r.ts)}</td><td>${esc(r.user_name)}</td><td>${esc(r.action)}</td><td>${esc(r.target)}</td><td>${esc(r.detail)}</td></tr>`).join('')}</table>` : '<p class="muted">기록이 없어요.</p>'}</section>`;
  } else {
    const help = typeof Studio.skills === 'function' ? await Promise.all([Studio.skills().catch(() => ''), typeof Studio.security === 'function' ? Studio.security().catch(() => '') : '']) : ['', ''];
    body = `<div class="help">${help[0] || ''}${help[1] || ''}</div>` || '<p class="muted">도움말이 없어요.</p>';
  }
  return `<header class="page-head"><p class="eyebrow">설정 · 관리자만</p><h1><span aria-hidden="true">${icon}</span> ${title}</h1></header>${body}`;
}

/* ---------- 폼 처리 ---------- */
const fd = form => Object.fromEntries(new FormData(form).entries());
const FORMS = {
  async setup(f) { await api('POST', '/setup', fd(f)); await boot(); },
  async login(f) { await api('POST', '/login', fd(f)); await boot(); },
  async 'cust-new'(f) { const r = await api('POST', '/customers', fd(f)); toast(r.code + ' 등록했어요.'); location.hash = '#/customer/' + r.id + '/info'; },
  async 'cust-info'(f) { await api('PUT', '/customers/' + f.dataset.id, fd(f)); toast('저장했어요.'); route(); },
  async consents(f) {
    const consents = META.consentItems.map((item, i) => ({ item, agreed: f.elements['agree_' + i].checked, agreed_on: f.elements['date_' + i].value }));
    await api('PUT', `/customers/${f.dataset.id}/consents`, { consents }); toast('동의를 저장했어요.'); route();
  },
  async 'plan-bulk'(f) {
    const ids = [...f.querySelectorAll('[data-life]:checked')].map(i => +i.value);
    if (!ids.length) return toast('담을 질문을 골라 주세요.');
    const r = await api('POST', `/customers/${f.dataset.id}/plans/bulk`, { question_ids: ids });
    toast(`질문 ${r.count}개를 담았어요.${r.skipped ? ` (이미 담긴 ${r.skipped}개는 뺐어요)` : ''} 승인해야 가족에게 보여요.`); route();
  },
  async 'plans-approve-go'(f) {
    const ids = JSON.parse(f.dataset.ids), btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    try { const r = await api('POST', '/plans/approve', { items: ids.map(id => ({ id })) }); f.closest('dialog').close(); toast(`${r.count}개를 승인했어요. 녹음 링크에 바로 나와요.`); route(); }
    finally { btn.disabled = false; }
  },
  async 'plan-add'(f) { const b = fd(f); b.question_id = b.question_id ? +b.question_id : null; await api('POST', `/customers/${f.dataset.id}/plans`, b); toast('담았어요. 승인해야 가족에게 보여요.'); route(); },
  async 'tr-new'(f) {
    const b = fd(f), file = f.elements.audio.files[0]; delete b.audio;
    b.plan_id = b.plan_id ? +b.plan_id : null;
    const r = await api('POST', `/customers/${f.dataset.id}/transcripts`, b);
    if (file) await API.uploadAudio(r.id, file);
    toast('녹음을 추가했어요.'); route();
  },
  async 'tr-raw'(f) { await api('PUT', '/transcripts/' + f.dataset.id, fd(f)); toast('저장했어요.'); route(); },
  async 'tr-clean'(f) { await api('POST', `/transcripts/${f.dataset.id}/versions`, fd(f)); toast('새 글로 저장했어요.'); route(); },
  async 'story-new'(f) { const b = fd(f); b.transcript_id = b.transcript_id ? +b.transcript_id : null; if ('stage' in b) b.stage = b.stage ? +b.stage : null; await api('POST', `/customers/${f.dataset.id}/stories`, b); toast('이야기를 추가했어요.'); route(); },
  async 'story-edit'(f) { const b = fd(f); if ('stage' in b) b.stage = b.stage ? +b.stage : null; await api('PUT', '/stories/' + f.dataset.id, b); toast('저장했어요.'); route(); },
  async 'q-new'(f) { await api('POST', '/questions', fd(f)); toast('질문을 추가했어요.'); route(); },
  async 'q-edit'(f) { await api('PUT', '/questions/' + f.dataset.id, fd(f)); toast('저장했어요.'); route(); },
  async tpl(f) { await api('PUT', '/settings', fd(f)); toast('문안을 저장했어요.'); },
  async 'user-new'(f) { await api('POST', '/users', fd(f)); toast('팀원을 추가했어요.'); route(); },
  async 'user-edit'(f) { const b = fd(f); if (!b.password) delete b.password; await api('PUT', '/users/' + f.dataset.id, b); toast('저장했어요.'); route(); },
  /* AI 전화: 질문을 고르면 먼저 '미리 알렸나요?' 확인 대화상자를 연다 */
  async 'ai-call'(f) {
    const ids = [...f.querySelectorAll('input[name=plan]:checked')].map(i => +i.value);
    if (!ids.length) return toast('여쭐 질문을 1개 이상 골라 주세요.');
    if (ids.length > 3) return toast('질문은 3개까지 고를 수 있어요.');
    const c = CUR, dlg = $('#ai-dialog'), qs = c.plans.filter(p => ids.includes(p.id));
    dlg.innerHTML = `<form data-form="ai-call-go" data-id="${c.id}" data-plans="${esc(JSON.stringify(ids))}">
      <h2 id="ai-dialog-title">부모님께 AI 전화가 간다고 미리 알렸나요?</h2>
      <p>모르는 번호로 AI가 전화하면 부모님이 놀라거나 받지 않으실 수 있어요. 보호자나 담당자가 <b>오늘 AI가 전화드린다</b>는 것을 먼저 알려 드려 주세요.</p>
      <dl class="summary"><div><dt>받는 분</dt><dd>${esc(c.parent_name) || '부모님'}</dd></div><div><dt>번호</dt><dd>${esc(maskContact(c.parent_phone))}</dd></div>
        <div><dt>여쭐 질문</dt><dd><ol class="plain-ol">${qs.map(p => `<li>${esc(p.text)}</li>`).join('')}</ol></dd></div></dl>
      <label class="check-line confirm-line"><input type="checkbox" name="told" required><span>네, 부모님께 AI 전화가 간다고 미리 알렸어요.</span></label>
      <p class="row"><button class="btn" type="submit">전화 걸기</button><button class="btn sub-btn" type="button" data-act="dialog-close">취소</button></p></form>`;
    dlg.showModal();
  },
  async 'ai-call-go'(f) {
    if (!f.elements.told.checked) return toast('부모님께 미리 알렸는지 체크해 주세요.');
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true; btn.textContent = '거는 중…';
    try {
      try { await API.interview({ action: 'call', customer_id: +f.dataset.id, plan_ids: JSON.parse(f.dataset.plans), confirm: true }); }
      catch (e) {
        if (e.status !== 504) throw e;
        f.closest('dialog').close(); toast('확인 중이에요. 바로 다시 걸지 말고 몇 분 뒤 대화 기록을 확인해 주세요.'); route(); return;
      }
      f.closest('dialog').close(); toast('전화를 걸고 있어요. 통화가 끝나면 진행 탭에 들어와요.'); route();
    } finally { btn.disabled = false; btn.textContent = '전화 걸기'; }
  },
  async 'usage-cap'(f) { const r = await api('PUT', '/usage/cap', fd(f)); toast(`월 상한을 ${usd(r.cap)}로 저장했어요.`); route(); },
  async destroy(f) {
    if (!confirm('정말 파기할까요? 되돌릴 수 없어요.')) return;
    await api('POST', `/customers/${f.dataset.id}/destroy`, fd(f)); toast('파기했어요.'); location.hash = '#/customers';
  },
};

/* book-agent loop_restart: 원문이 있는데 다시 글로 옮기면 서버가 need_confirm으로 한 번 더 묻는다 */
async function loopRestart(el, redo) {
  const body = { action: 'loop_restart', customer_id: +el.dataset.cid, transcript_id: +el.dataset.tid };
  if (redo) body.redo_stt = true;
  el.disabled = true;
  try {
    let r = await API.agent(body);
    if (r.need_confirm) { if (!confirm(r.message || '지금 원문을 지우고 다시 글로 옮길까요?')) return; r = await API.agent({ ...body, confirm: true }); }
    toast(redo ? '다시 글로 옮겨 달라고 했어요. 몇 분 뒤 결과가 나와요.' : '다시 다듬어 달라고 했어요. 몇 분 뒤 결과가 나와요.'); route();
  } finally { el.disabled = false; }
}

document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  guard(FORMS[f.dataset.form])(f);
});

/* ---------- 버튼 처리 ---------- */
const ACTS = {
  'pw-toggle'(el) {
    const i = el.previousElementSibling, show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    el.textContent = show ? '숨기기' : '보기';
    el.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 보기');
  },
  reload() { boot(); },
  'menu-toggle'(el) { const side = el.closest('.side'), open = !side.classList.contains('open'); side.classList.toggle('open', open); el.setAttribute('aria-expanded', String(open)); },
  jump(el) { const t = document.getElementById(el.dataset.target); if (t) { t.scrollIntoView({ block: 'start', behavior: 'smooth' }); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); } },
  skip() { const m = document.getElementById('main'); if (m) m.focus(); },
  /* 나가면 페이지를 새로 읽어 화면과 메모리에 남은 고객 정보를 모두 지운다 */
  async logout() { await api('POST', '/logout').catch(() => {}); ME = null; location.replace(location.pathname + location.search); },
  reveal(el) {
    const s = el.previousElementSibling; if (!s || !s.dataset.masked) return;
    const shown = el.textContent === '숨기기';
    s.textContent = shown ? maskContact(s.dataset.masked) : s.dataset.masked;
    el.textContent = shown ? '보기' : '숨기기';
  },
  'year-rule'() {
    const d = $('#c_delivered').value;
    if (!d) return toast('책 전달한 날을 먼저 넣어 주세요.');
    $('#c_delete').value = addYear(d); toast('채웠어요. 저장해야 반영돼요.');
  },
  /* 녹음 카드: 큰 버튼을 누르면 카드 안에 '책에 넣기' 또는 '받아 적기' 칸을 펼친다 */
  'rec-open'(el) {
    const card = el.closest('.rec'), r = RECS[el.dataset.tid], panel = $('.rec-panel', card);
    panel.innerHTML = recPanel(r, el.dataset.mode); panel.hidden = false;
    $('.rec-act', card).hidden = true;
    hydrateAudio(panel);
    const first = $('textarea', panel); if (first) first.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  },
  'rec-close'(el) { const card = el.closest('.rec'), panel = $('.rec-panel', card); panel.hidden = true; panel.innerHTML = ''; $('.rec-act', card).hidden = false; },
  /* 책에 넣기: 글을 고쳤으면 새 글(버전)로 먼저 저장하고, 서버가 최신 글로 이야기를 만든다(after-rec 1-1).
     책 쪽에서 이야기를 따로 고친 적이 있으면 서버가 need_confirm으로 묻는다 → 확인하면 force로 다시. */
  async 'to-book'(el) {
    const r = RECS[el.dataset.tid], card = el.closest('.rec');
    const text = $('[data-book-text]', card).value.trim(), title = $('[data-book-title]', card).value.trim();
    if (!text) return toast('책에 들어갈 글이 비어 있어요.');
    el.disabled = true; el.textContent = '넣는 중…';
    try {
      if (text !== String(r.draft || r.raw || '').trim()) await api('POST', `/transcripts/${r.id}/versions`, { clean: text });
      let res = await api('POST', `/transcripts/${r.id}/to-book`, {});
      if (res && res.need_confirm) {
        if (!confirm(res.message || '책 쪽에서 고친 내용이 있어요. 지금 글로 바꿀까요?')) { toast('바꾸지 않았어요.'); return; }
        res = await api('POST', `/transcripts/${r.id}/to-book`, { force: true });
      }
      if (res && res.story_id && title && title !== String(r.title || '').trim()) await api('PUT', '/stories/' + res.story_id, { title });
      toast(`책에 넣었어요${res && res.stage ? ` (인생 단계: ${stageName(res.stage)})` : ''}. 책 만들기에 바로 나와요.`); route();
    } finally { if (el.isConnected) { el.disabled = false; el.innerHTML = '<span aria-hidden="true"></span>책에 넣기'; } }
  },
  async 'rec-retry'(el) {
    el.disabled = true;
    try { await api('POST', `/transcripts/${el.dataset.tid}/retry`); toast('다시 해 달라고 했어요. 몇 분 뒤 결과가 나와요.'); route(); }
    finally { if (el.isConnected) el.disabled = false; }
  },
  async 'raw-save'(el) {
    const text = $('[data-raw-text]', el.closest('.rec')).value.trim();
    if (!text) return toast('들은 말씀을 적어 주세요.');
    await api('PUT', '/transcripts/' + el.dataset.tid, { raw: text }); toast('받아 적은 글을 저장했어요. 카드에 다음 할 일이 나와요.'); route();
  },
  async 'plan-status'(el) { await api('PUT', '/plans/' + el.dataset.id, { status: el.dataset.status }); toast(el.dataset.status === '건너뜀' ? '뺐어요.' : '바꿨어요.'); route(); },
  async 'plan-del'(el) { if (confirm('이 질문을 지울까요?')) { await api('DELETE', '/plans/' + el.dataset.id); toast('지웠어요.'); route(); } },
  async 'tr-del'(el) { if (confirm('이 녹음과 글, 올린 녹음 파일을 모두 지워요. 계속할까요?')) { await api('DELETE', '/transcripts/' + el.dataset.id); toast('지웠어요.'); route(); } },
  async 'story-del'(el) { if (confirm('이 이야기를 지울까요?')) { await api('DELETE', '/stories/' + el.dataset.id); toast('지웠어요.'); route(); } },
  'load-ver'(el) {
    const t = CUR.transcripts.find(x => x.id === +el.dataset.tid), v = t && t.versions.find(x => x.id === +el.dataset.vid);
    if (v) { $('#clean_' + t.id).value = v.clean; toast('불러왔어요. 저장하면 새 글이 돼요.'); }
  },
  async 'q-move'(el) { await api('POST', `/questions/${el.dataset.id}/move`, { direction: el.dataset.dir }); route(); },
  async 'q-toggle'(el) { await api('PUT', '/questions/' + el.dataset.id, { active: el.dataset.on === '1' }); route(); },
  async 'q-del'(el) { if (confirm('이 질문을 지울까요?')) { const r = await api('DELETE', '/questions/' + el.dataset.id); if (r.note) toast(r.note); route(); } },
  async export(el) {
    if (!confirm('이 파일에는 연락처와 녹음 글 같은 개인정보가 들어 있어요.\n공용 컴퓨터에 저장하지 말고, 작업이 끝나면 바로 지워 주세요.\n\n내려받을까요?')) return;
    const r = await api('POST', `/customers/${el.dataset.id}/export`, {}); toast('내려받았어요: ' + r.path);
  },
  async 'link-new'(el) {
    const aud = el.dataset.aud === 'parent' ? 'parent' : 'child', A = audOf(aud);
    const r = await api('POST', `/customers/${el.dataset.id}/links`, { days: 90, audience: aud });
    const box = el.closest('section').querySelector('.new-link');
    box.innerHTML = `<div class="box ok"><b>${A.name} 링크를 만들었어요.</b> 지금 복사해서 ${A.to} 보내 주세요. 이 화면을 벗어나면 다시 볼 수 없어요.
      <div class="msg" id="link-url-${r.id}">${esc(r.url)}</div><button class="btn small" data-act="copy" data-target="link-url-${r.id}">링크 복사</button></div>`;
    box.scrollIntoView({ block: 'nearest' });
    toast(`${A.name} 링크를 만들었어요. 복사해서 보내 주세요.`);
  },
  seek(el) {
    const a = document.getElementById(el.dataset.aud); if (!a) return;
    const go = () => { a.currentTime = +el.dataset.at || 0; a.play().catch(() => {}); };
    if (a.readyState >= 1) go(); else { a.preload = 'metadata'; a.addEventListener('loadedmetadata', go, { once: true }); a.load(); }
  },
  'dialog-close'(el) { el.closest('dialog').close(); },
  async 'ai-fetch'(el) {
    el.disabled = true;
    try { await API.interview({ action: 'fetch_audio', customer_id: +el.dataset.cid, session_id: el.dataset.sid }); toast('녹음을 가져왔어요.'); route(); }
    finally { el.disabled = false; }
  },
  async 'link-revoke'(el) { if (confirm('이 링크를 멈출까요? 멈추면 다시 쓸 수 없어요.')) { await api('POST', `/links/${el.dataset.id}/revoke`); toast('멈췄어요.'); route(); } },
  'life-pick'(el) {
    const form = el.closest('form'), mode = el.dataset.mode;
    form.querySelectorAll('[data-life]').forEach(b => { b.checked = mode === 'all' || (mode === 'safe' && !b.hasAttribute('data-optional')); });
    lifeCount(form);
  },
  /* 승인 전 질문 모두 승인: 승인할 목록을 대화상자로 먼저 보여 준다 */
  'plans-approve-all'() {
    const drafts = CUR.plans.filter(p => p.status === '초안').sort(lifeOrder), dlg = $('#list-dialog');
    dlg.innerHTML = `<form data-form="plans-approve-go" data-ids="${esc(JSON.stringify(drafts.map(p => p.id)))}"><h2 id="list-dialog-title">이 질문 ${drafts.length}개를 모두 승인할까요?</h2>
      <p>승인하면 녹음 링크에 이 순서대로 하루 5개까지 나와요. 빼고 싶은 질문이 있으면 취소하고 '빼기'를 눌러 주세요.</p>
      <ol class="approve-list">${drafts.map(p => `<li>${p.stage ? `<small>${p.stage}. ${esc(stageName(p.stage))}</small>` : ''}${esc(p.text)}${p.source === 'ai' ? ' ' + pill('AI 제안', 'src') : ''}</li>`).join('')}</ol>
      <p class="row"><button class="btn big" type="submit">${drafts.length}개 모두 승인</button><button class="btn sub-btn" type="button" data-act="dialog-close">취소</button></p></form>`;
    dlg.showModal();
  },
  async 'copy-text'(el) { await navigator.clipboard.writeText(el.dataset.text); toast('주소를 복사했어요.'); },
  'clip-mark'(el) {
    const box = el.closest('.clip-maker');
    $('[data-clip-start]', box).value = mmss(+el.dataset.start);
    $('[data-clip-end]', box).value = el.dataset.end ? mmss(+el.dataset.end) : '';
    toast('구간을 채웠어요. 미리 듣고 필요하면 고쳐 주세요.');
  },
  async 'clip-preview'(el) {
    const box = el.closest('.clip-maker'), t = CUR.transcripts.find(x => x.id === +$('[data-clip-src]', box).value);
    const a = $('[data-clip-audio]', box), start = parseTime($('[data-clip-start]', box).value) || 0, end = parseTime($('[data-clip-end]', box).value);
    if (Number.isNaN(start) || Number.isNaN(end)) return toast('시간은 1:05 처럼 분:초로 적어 주세요.');
    if (a.dataset.path !== t.audio_path) { a.src = await API.signedUrl(t.audio_path); a.dataset.path = t.audio_path; }
    const go = () => { a.currentTime = start; a.play().catch(() => {}); };
    a.ontimeupdate = end ? () => { if (a.currentTime >= end) { a.pause(); a.ontimeupdate = null; } } : null;
    if (a.readyState >= 1) go(); else a.addEventListener('loadedmetadata', go, { once: true });
  },
  async 'clip-make'(el) {
    const box = el.closest('.clip-maker'), t = CUR.transcripts.find(x => x.id === +$('[data-clip-src]', box).value);
    const start = parseTime($('[data-clip-start]', box).value) || 0, end = parseTime($('[data-clip-end]', box).value);
    if (Number.isNaN(start) || Number.isNaN(end)) return toast('시간은 1:05 처럼 분:초로 적어 주세요.');
    if (end != null && end <= start) return toast('끝 시각이 시작보다 뒤여야 해요.');
    const title = $('[data-clip-title]', box).value.trim();
    if (!title) return toast('QR 제목을 적어 주세요. 들을 때 화면에 보여요.');
    if (!confirm(`'${title}' 구간(${mmss(start)} ~ ${end == null ? '끝' : mmss(end)})을 잘라 QR을 만들어요.\nQR을 가진 사람은 누구나 이 구간을 들을 수 있어요. 계속할까요?`)) return;
    el.disabled = true; el.textContent = '자르는 중…';
    try {
      const cut = await cutClip(await API.signedUrl(t.audio_path), start, end);
      await API.createClip(CUR.id, { story_id: +box.dataset.story, transcript_id: t.id, title, start_sec: Math.round(cut.start * 10) / 10, end_sec: Math.round(cut.end * 10) / 10, duration_secs: cut.duration }, cut.blob);
      toast('QR 음성을 만들었어요.'); route();
    } finally { if (el.isConnected) { el.disabled = false; el.textContent = '잘라서 QR 만들기'; } }
  },
  async 'clip-svg'(el) {
    const cl = CUR.clips.find(x => x.id === +el.dataset.id), q = await qrLib();
    downloadBlob(new Blob([q.qrSvg(clipUrl(cl), { label: cl.title })], { type: 'image/svg+xml' }), clipFileName(cl, 'svg'));
  },
  async 'clip-png'(el) {
    const cl = CUR.clips.find(x => x.id === +el.dataset.id), m = (await qrLib()).qrMatrix(clipUrl(cl));
    const scale = 20, n = (m.length + 8) * scale, cv = document.createElement('canvas'); cv.width = cv.height = n;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.fillStyle = '#000';
    m.forEach((row, y) => row.forEach((dark, x) => { if (dark) g.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale); }));
    cv.toBlob(b => downloadBlob(b, clipFileName(cl, 'png')), 'image/png');
  },
  async 'clip-revoke'(el) {
    if (!confirm('이 QR을 멈출까요?\n이미 인쇄한 책의 QR도 더 이상 들리지 않고, 다시 켤 수 없어요.')) return;
    await api('POST', `/clips/${el.dataset.id}/revoke`); toast('멈췄어요.'); route();
  },
  /* QR 모아 인쇄: 새 창에 QR과 제목만 놓고 인쇄 대화상자를 연다 */
  async 'clip-sheet'() {
    const q = await qrLib(), live = CUR.clips.filter(cl => !cl.revoked_at);
    const w = window.open('', '_blank'); if (!w) return toast('팝업이 막혀 있어요. 이 사이트의 팝업을 허용해 주세요.');
    w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(CUR.code)} QR 모음</title><style>body{font:14px sans-serif;margin:16mm}h1{font-size:16px}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:10mm}figure{margin:0;text-align:center;break-inside:avoid}svg{width:35mm;height:35mm}figcaption{margin-top:2mm}</style>
      <h1>${esc(CUR.code)} · 책 QR 음성 ${live.length}개</h1><div class="g">${live.map(cl => `<figure>${q.qrSvg(clipUrl(cl), { label: cl.title })}<figcaption>${esc(cl.title)}</figcaption></figure>`).join('')}</div>`);
    w.document.close(); w.focus(); w.print();
  },
  async 'q-newlink'(el) {
    const card = el.closest('.send-card'), st = QUEUE[card.dataset.cid], aud = ($('[data-q-aud]:checked', card) || {}).value || 'child';
    const r = await api('POST', `/customers/${st.c.id}/links`, { days: 90, audience: aud });
    st.url[aud] = r.url; paintSend(card); toast(`${audOf(aud).name} 링크를 만들어 문안에 넣었어요.`);
  },
  async 'q-copy'(el) {
    const card = el.closest('.send-card'), msg = $('[data-msg]', card).value;
    if (/\[링크 자리|\[보낼 질문을/.test(msg) && !confirm('문안에 아직 채우지 않은 자리가 있어요. 그래도 복사할까요?')) return;
    await navigator.clipboard.writeText(msg); toast('문안을 복사했어요. 보낸 뒤 \'보냈어요\'를 눌러 주세요.');
  },
  async 'q-sent'(el) {
    const card = el.closest('.send-card'), ids = [...card.querySelectorAll('[data-q-pick]:checked')].map(i => +i.value);
    if (!ids.length) return toast('보낸 질문을 체크해 주세요.');
    const aud = ($('[data-q-aud]:checked', card) || {}).value;
    const r = await api('POST', '/queue/sent', { plan_ids: ids, audience: aud }); toast(`질문 ${r.count}개를 '보냄'으로 바꿨어요.`); route();
  },
  /* 오늘 할 일: 질문 승인(고친 문장 함께), 카드 모두 승인 */
  async 'prop-ok'(el) {
    const li = el.closest('li'), input = $('[data-prop-text]', li), text = input.value.trim();
    if (!text) return toast('질문 문장을 적어 주세요.');
    await api('POST', '/plans/approve', { items: [{ id: +el.dataset.id, text: text !== input.dataset.orig ? text : '' }] }); toast('승인했어요.'); route();
  },
  async 'prop-all'(el) {
    const lis = [...el.closest('.loop-card').querySelectorAll('li[data-pid]')];
    if (lis.some(li => !$('[data-prop-text]', li).value.trim())) return toast('비어 있는 질문이 있어요.');
    const items = lis.map(li => { const i = $('[data-prop-text]', li), t = i.value.trim(); return { id: +li.dataset.pid, text: t !== i.dataset.orig ? t : '' }; });
    const r = await api('POST', '/plans/approve', { items }); toast(`${r.count}개를 승인했어요.`); route();
  },
  async 'loop-stt'(el) { await loopRestart(el, true); },
  async 'loop-again'(el) { await loopRestart(el, false); },
  async 'mem-confirm'(el) {
    const t = $('[data-mem-text]', el.closest('.mem-block')).value.trim();
    if (!t) return toast('요약이 비어 있어요. 지우려면 \'요약 지우기\'를 눌러 주세요.');
    await api('PUT', `/customers/${el.dataset.cid}/memory`, { summary: t, draft: null }); toast('확인한 요약으로 저장했어요. 다음 AI 대화부터 쓰여요.'); route();
  },
  async 'mem-drop'(el) { if (!confirm('AI 초안을 버릴까요? 확인된 요약은 그대로 둬요.')) return; await api('PUT', `/customers/${el.dataset.cid}/memory`, { draft: null }); toast('초안을 버렸어요.'); route(); },
  async 'mem-clear'(el) { if (!confirm('확인된 요약을 지울까요? 다음 AI 대화는 처음 이야기 나누는 날처럼 시작해요.')) return; await api('PUT', `/customers/${el.dataset.cid}/memory`, { summary: null }); toast('요약을 지웠어요.'); route(); },
  async 'mem-toggle'(el) { const on = el.dataset.on === '1'; await api('PUT', `/customers/${el.dataset.cid}/memory`, { enabled: on }); toast(on ? '이 고객의 이어 듣기를 켰어요.' : '이 고객의 이어 듣기를 껐어요.'); route(); },
  async 'mem-global'(el) {
    const on = el.dataset.on === '1';
    if (on && !confirm('AI 이어 듣기를 모든 고객에게 켤까요?\n\n법률 검토(개인정보 처리방침·동의서 반영)가 끝났는지 먼저 확인해 주세요.')) return;
    await api('PUT', '/settings/memory', { enabled: on }); toast(on ? '이어 듣기를 켰어요.' : '이어 듣기를 껐어요.'); route();
  },
  async copy(el) { await navigator.clipboard.writeText(document.getElementById(el.dataset.target).textContent); toast('복사했어요.'); },
};

document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (a) { e.preventDefault(); const fn = ACTS[a.dataset.act]; if (fn) guard(fn)(a); return; }
  // 지금 주소와 같은 링크(#send 등)를 다시 누르면 hashchange가 없으니 직접 그 칸으로 간다
  const link = e.target.closest('a[href^="#/"]');
  if (link && link.getAttribute('href') === location.hash) { const an = location.hash.slice(1).split('#')[1]; if (an) { e.preventDefault(); openAnchor(an); } }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset && el.dataset.audio) {
    const file = el.files[0];
    if (file) guard(async () => { await API.uploadAudio(el.dataset.audio, file); toast('녹음 파일을 올렸어요.'); route(); })();
  }
  if (el.hasAttribute('data-filter')) applyFilter();
  if (el.hasAttribute('data-life')) lifeCount(el.closest('form'));
  if (el.hasAttribute('data-q-pick') || el.hasAttribute('data-q-aud')) paintSend(el.closest('.send-card'));
  if (el.hasAttribute('data-clip-src')) {
    const box = el.closest('.clip-maker');
    box.querySelectorAll('.chips').forEach(ch => { ch.hidden = ch.dataset.tid !== el.value; });
    $('[data-clip-start]', box).value = '0:00'; $('[data-clip-end]', box).value = '';
  }
  if (el.hasAttribute('data-ai-pick') && el.checked && el.form.querySelectorAll('input[data-ai-pick]:checked').length > 3) { el.checked = false; toast('질문은 3개까지 고를 수 있어요.'); }
  if (el.id === 'p_q') { const q = QUESTIONS.find(x => x.id === +el.value); $('#p_t').value = q ? q.text : ''; }
});
document.addEventListener('input', e => {
  if (e.target.hasAttribute('data-filter')) applyFilter();
  if (e.target.hasAttribute('data-mem-text')) { const n = e.target.closest('.mem-block, details').querySelector('[data-mem-count]'); if (n) n.textContent = e.target.value.length + '/600자'; }
});

function applyFilter() {
  const q = ($('#fq') || {}).value.trim().toLowerCase(), s = $('#fs').value, o = ($('#fo') || {}).value || '', d = $('#fd').value;
  let shown = 0, all = 0;
  document.querySelectorAll('#clist li[data-q]').forEach(li => {
    const ok = (!q || li.dataset.q.includes(q)) && (!s || li.dataset.status === s) && (!o || li.dataset.owner === o)
      && (!d || (d === 'now' ? li.dataset.now === '1' : li.dataset.soon === '1'));
    li.hidden = !ok; all++; if (ok) shown++;
  });
  const n = $('#fcount'); if (n) n.textContent = !all ? '' : !shown ? '찾는 조건에 맞는 고객이 없어요. 찾기 칸이나 필터를 바꿔 보세요.' : shown === all ? '' : `${all}명 중 ${shown}명을 보여 줘요.`;
  // 정렬: 기본은 서버 순서(할 일이 있는 고객 먼저)
  const sort = ($('#fsort') || {}).value || '', ul = $('#clist');
  if (ul) {
    const lis = [...ul.querySelectorAll('li[data-q]')];
    lis.sort((x, y) => sort === 'name' ? x.dataset.name.localeCompare(y.dataset.name, 'ko') : sort === 'due' ? (+x.dataset.due) - (+y.dataset.due) : (+x.dataset.i) - (+y.dataset.i));
    lis.forEach(li => ul.appendChild(li));
  }
  // 고객 화면을 보고 돌아왔을 때 같은 조건으로 보이게 저장
  try { sessionStorage.setItem('moaon-cfilter', JSON.stringify({ q: ($('#fq') || {}).value || '', s, o, d, sort })); } catch (e) { }
}
function restoreCustomers() {
  let f = null; try { f = JSON.parse(sessionStorage.getItem('moaon-cfilter') || 'null'); } catch (e) { }
  if (f) {
    [['#fq', f.q], ['#fs', f.s], ['#fo', f.o], ['#fd', f.d], ['#fsort', f.sort]].forEach(([sel, v]) => { const el = $(sel); if (el && v != null) el.value = v; });
    applyFilter();
  }
  const y = +(sessionStorage.getItem('moaon-cscroll') || 0); sessionStorage.removeItem('moaon-cscroll');
  if (y) requestAnimationFrame(() => window.scrollTo(0, y));
}
document.addEventListener('click', e => { if (e.target.closest('#clist a.cust-link')) try { sessionStorage.setItem('moaon-cscroll', String(window.scrollY)); } catch (er) { } }, true);

/* 30분 동안 아무 조작이 없으면 자동으로 나간다 (개인정보 화면을 켜 둔 채 자리를 비웠을 때를 위해) */
const IDLE_MS = 30 * 60e3, WARN_MS = 28 * 60e3;
let lastActive = Date.now(), idleWarned = false;
['click', 'keydown', 'pointermove', 'scroll', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { lastActive = Date.now(); idleWarned = false; }, { passive: true }));
setInterval(() => {
  if (!ME || window.MOAON_DEMO) return;
  const idle = Date.now() - lastActive;
  if (idle >= IDLE_MS) { try { sessionStorage.setItem('moaon-idle', '1'); } catch (e) {} ACTS.logout(); }
  else if (idle >= WARN_MS && !idleWarned) { idleWarned = true; toast('2분 뒤 자동으로 나가요. 계속하려면 화면을 눌러 주세요.'); }
}, 30e3);

boot().catch(e => { root.innerHTML = `<div class="login card"><p>서버에 연결할 수 없어요.</p><p class="muted">${esc(e.message)}</p></div>`; });
