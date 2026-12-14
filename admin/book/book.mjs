// 확정된 이야기로 인쇄용 책(A5) HTML을 만든다. 외부로 아무것도 보내지 않는다.
// 사용: const B = await import('./book/book.mjs');  B.bookHTML({...})  → iframe.srcdoc 에 넣으면 Paged.js가 쪽을 나눈다.
// 화면의 보안 규칙(CSP: script-src 'self')을 지키려고 iframe 안에는 인라인 스크립트를 넣지 않는다(설정은 preview.js).
import { sanitizeSvg } from './svg-safe.mjs';

export const STAGES = [
  { n: 1, name: '태어남·어린 시절' }, { n: 2, name: '학창 시절' }, { n: 3, name: '청년·첫 일' }, { n: 4, name: '만남·결혼' },
  { n: 5, name: '자녀를 키우던 시절' }, { n: 6, name: '중년의 일과 가족' }, { n: 7, name: '지금과 앞으로' }, { n: 0, name: '그 밖의 이야기' },
];
export const stageName = n => STAGES.find(s => s.n === n)?.name || '그 밖의 이야기';
// stories.stage(1~7)가 없을 때만 '시기(era)' 글에서 짐작한다. 짐작도 안 되면 맨 뒤 '그 밖의 이야기'.
const ERA_HINTS = [[1, /태어|어린|유년|아기|어릴/], [2, /학교|학창|국민학교|초등|중학|고등|소학/], [3, /청년|첫 ?일|첫 ?직장|군대|취직|스무/], [4, /만남|연애|결혼|신혼|시집|장가/], [5, /자녀|아이|육아|키우/], [6, /중년|직장|사업|가족/], [7, /지금|요즘|앞으로|노년|손주|은퇴/]];
export function stageOf(s) {
  const n = Number(s?.stage);
  if (s?.stage != null && Number.isInteger(n) && n >= 1 && n <= 7) return n;
  const era = String(s?.era || '');
  for (const [k, rx] of ERA_HINTS) if (rx.test(era)) return k;
  return 0;
}
export const isConfirmed = s => s?.status === '확정' && String(s.body || '').trim();
// 확정된 이야기만, 인생 단계 1→7 순서, 단계 없는 이야기는 맨 뒤. 같은 단계 안에서는 만든 순서(id).
export function chapters(stories) {
  const list = (stories || []).filter(isConfirmed).slice().sort((a, b) => (a.id || 0) - (b.id || 0));
  return STAGES.map(st => ({ ...st, stories: list.filter(s => stageOf(s) === st.n) })).filter(c => c.stories.length);
}

const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const paras = body => String(body || '').replace(/\r/g, '').split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p>${E(x)}</p>`).join('');
const u = p => new URL(p, import.meta.url).href;

// 기본 그림(직접 그린 SVG). 한 번 읽어 두고, 읽을 때도 정화를 거친다.
let ART = null;
export async function loadArt() {
  if (ART) return ART;
  const names = ['cover', ...STAGES.map(s => 'stage-' + s.n)];
  const got = await Promise.all(names.map(n => fetch(u(`./art/${n}.svg`)).then(r => r.ok ? r.text() : '').catch(() => '')));
  ART = Object.fromEntries(names.map((n, i) => [n, sanitizeSvg(got[i]) || '']));
  return ART;
}

// 쪽수 짐작(Paged.js가 실제로 나누기 전, 또는 Paged.js를 못 불렀을 때). A5·본문 10.5pt 기준 한 쪽 약 620자.
export function estimatePages({ chapters: chs, newPage = false, fontPt = 10.5, pictures = {}, dedication = '' }) {
  const perPage = Math.round(620 * (10.5 / fontPt) ** 2);
  let pages = 2; // 표지, 차례
  if (String(dedication).trim()) pages += 0.3;
  for (const c of chs) {
    const chars = c.stories.reduce((n, s) => n + String(s.body).length + 60, 0);
    const pics = c.stories.filter(s => pictures[s.id]).length * 0.3;
    pages += newPage ? Math.ceil(chars / perPage + 0.45 + pics) : chars / perPage + 0.3 + pics;
  }
  return Math.max(4, Math.ceil(pages + 1)); // + 끝 쪽
}

/* opts: { title, subtitle, author, dedication, chapters, clips: {story_id: [{url, title}]}, pictures: {story_id: svg},
           art, newPage, fontPt(10|10.5), qr(url)=>svg, made('YYYY-MM-DD'), paged(true면 Paged.js로 쪽 나누기) } */
export function bookHTML(o) {
  const fontPt = o.fontPt === 10 ? 10 : 10.5; // 10pt 아래로는 줄이지 않는다(어르신 독자)
  const art = o.art || {};
  const pic = id => { const s = sanitizeSvg(o.pictures?.[id]); return s ? `<figure class="scene">${s}</figure>` : ''; };
  const qrs = id => (o.clips?.[id] || []).slice(0, 2).map(cl => {
    const svg = o.qr ? o.qr(cl.url) : '';
    return svg ? `<div class="qr">${svg}<small>찍으면<br>목소리가<br>나와요</small></div>` : '';
  }).join('');
  const story = s => `<article class="story" id="st-${s.id}"><div class="story-head"><h3>${E(s.title) || '제목 없는 이야기'}</h3>${qrs(s.id)}</div>${pic(s.id)}<div class="text">${paras(s.body)}</div></article>`;
  const chs = o.chapters || [];
  const toc = chs.map((c, i) => `<li class="toc-ch"><a href="#ch-${c.n}"><span>${i + 1}장 ${E(c.name)}</span></a><ol>${c.stories.map(s => `<li><a href="#st-${s.id}"><span>${E(s.title) || '제목 없는 이야기'}</span></a></li>`).join('')}</ol></li>`).join('');
  const body = chs.map((c, i) => `<section class="chapter" id="ch-${c.n}"><header class="ch-head"><div class="ch-art">${art['stage-' + c.n] || ''}</div><p class="ch-no">${i + 1}장</p><h2 class="ch-title">${E(c.name)}</h2></header>${c.stories.map(story).join('')}</section>`).join('');
  const total = chs.reduce((n, c) => n + c.stories.length, 0), voices = chs.reduce((n, c) => n + c.stories.filter(s => o.clips?.[s.id]?.length).length, 0);
  const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${E(o.title)}</title>
<link rel="stylesheet" href="${u('./book.css')}"><style>:root{--fs:${fontPt}pt}</style>
${o.paged === false ? '' : `<script src="${u('./preview.js')}"></script><script src="${u('../vendor/pagedjs-0.4.3/paged.polyfill.min.js')}"></script>`}`;
  return `<!doctype html><html lang="ko"><head>${head}</head><body class="${o.newPage ? 'ch-newpage' : 'ch-flow'}">
<section class="cover"><div class="cover-art">${art.cover || ''}</div><h1>${E(o.title) || '나의 이야기'}</h1>${o.subtitle ? `<p class="subtitle">${E(o.subtitle)}</p>` : ''}<p class="author">${E(o.author) || ''}${o.author ? ' 이야기' : ''}</p><p class="brand">모아온</p></section>
<section class="front">${String(o.dedication || '').trim() ? `<div class="dedication">${paras(o.dedication)}</div>` : ''}<h2 class="toc-title">차례</h2><ol class="toc">${toc}</ol></section>
${body}
<section class="colophon"><div class="end-art">${art['stage-0'] || ''}</div><p class="end-title">${E(o.title) || '나의 이야기'}</p>
<p>${E(o.author) || '부모님'}께서 목소리로 들려주신 이야기 ${total}편을 모아 엮었습니다.${voices ? `<br>QR이 있는 이야기 ${voices}편은 휴대폰 카메라로 찍으면 그때 하신 말씀을 직접 들을 수 있습니다.` : ''}</p>
<p class="small">만든 날 ${E(o.made || '')} · 모아온<br>이 책의 글과 목소리는 가족만 보도록 만든 것입니다.</p></section>
</body></html>`;
}
