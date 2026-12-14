// 책 그림(SVG 선화)을 안전하게 거른다. 브라우저와 서버 함수(book-agent)가 같은 코드를 쓴다.
// 원본은 이 파일이고, supabase/functions/book-agent/svg-safe.mjs는 똑같은 복사본이다(시험이 같은지 확인한다).
// 방식: 허용 목록. 허용한 도형 요소와 속성만 다시 써서 내보내고, 나머지는 버린다.
//  - script·style·foreignObject·a·image·use·text 같은 요소는 안쪽까지 통째로 버린다.
//  - on*로 시작하는 이벤트 속성, href, style, class, id 속성은 버린다(외부 링크·스크립트 통로).
//  - 속성 값은 숫자·경로·색 형식만 받는다. url(…), javascript:, & 같은 문자가 들어가면 그 속성을 버린다.
//  - 형식이 깨졌거나(여닫는 태그가 맞지 않음) 너무 크면 null을 돌려준다 → 부르는 쪽은 기본 그림을 쓴다.
export const SVG_MAX_INPUT = 60000;
const MAX_ELEMENTS = 600;
const SHAPES = new Set(['svg', 'g', 'path', 'line', 'polyline', 'polygon', 'circle', 'ellipse', 'rect']);
const NUM = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?(px)?$/i;
const NUMS = /^[-\d.,\se]+$/i;
const COLOR = /^(none|currentColor|transparent|#[0-9a-f]{3}|#[0-9a-f]{6}|[a-z]{3,20})$/i;
const OK = {
  viewBox: v => /^-?[\d.]+([\s,]+-?[\d.]+){3}$/.test(v),
  d: v => /^[MmLlHhVvCcSsQqTtAaZz\d.,\s\-e]+$/.test(v) && v.length <= 8000,
  points: v => NUMS.test(v) && v.length <= 4000,
  transform: v => /^(\s*(translate|scale|rotate|matrix|skewX|skewY)\s*\([-\d.,\se]+\)\s*)+$/.test(v),
  fill: v => COLOR.test(v), stroke: v => COLOR.test(v),
  'stroke-linecap': v => /^(butt|round|square)$/.test(v),
  'stroke-linejoin': v => /^(miter|round|bevel)$/.test(v),
  'fill-rule': v => /^(nonzero|evenodd)$/.test(v),
  'stroke-dasharray': v => v === 'none' || NUMS.test(v),
};
for (const k of ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'stroke-width', 'opacity', 'fill-opacity', 'stroke-opacity', 'stroke-miterlimit']) OK[k] = v => NUM.test(v);

// 성공하면 정리된 SVG 문자열, 실패하면 null.
export function sanitizeSvg(input) {
  let s = String(input ?? '');
  if (!s || s.length > SVG_MAX_INPUT) return null;
  s = s.replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*<\?xml[^>]*\?>/, '').trim();
  if (/<!|<\?/.test(s)) return null; // DOCTYPE·ENTITY·CDATA·처리 지시는 받지 않는다
  const tag = /<\s*(\/?)\s*([a-zA-Z][\w:.-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)\s*>/g;
  const out = [], stack = []; let skip = 0, last = 0, count = 0, m;
  while ((m = tag.exec(s))) {
    if (s.slice(last, m.index).includes('<')) return null; // 태그처럼 생겼지만 읽을 수 없는 조각
    last = tag.lastIndex;
    const [, close, rawName, attrs, self] = m, name = rawName.toLowerCase();
    if (close) {
      if (stack.pop() !== name) return null;
      if (skip) { if (stack.length < skip) skip = 0; continue; }
      out.push(`</${name}>`); continue;
    }
    if (++count > MAX_ELEMENTS) return null;
    const root = !stack.length;
    if (root !== (name === 'svg') || (root && out.length)) return null; // 맨 바깥은 svg 하나뿐, svg 안의 svg 금지
    if (!self) stack.push(name);
    if (skip) continue;
    if (!SHAPES.has(name)) { if (!self) skip = stack.length; continue; } // 이 요소와 그 안쪽을 통째로 버린다
    const kept = [];
    for (const a of attrs.matchAll(/([^\s=>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      const k = a[1], v = (a[2] ?? a[3] ?? a[4] ?? '').trim();
      if (name === 'svg' && k === 'xmlns') continue; // 아래에서 정해진 값으로 다시 붙인다
      if (!Object.hasOwn(OK, k) || !OK[k](v)) continue;
      if (name === 'svg' && !['viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'].includes(k)) continue;
      kept.push(`${k}="${v}"`);
    }
    if (name === 'svg') {
      if (!kept.some(x => x.startsWith('viewBox='))) kept.unshift('viewBox="0 0 400 300"');
      kept.unshift('xmlns="http://www.w3.org/2000/svg"');
    }
    out.push(`<${name}${kept.length ? ' ' + kept.join(' ') : ''}${self ? '/' : ''}>`);
  }
  if (stack.length || s.slice(last).trim() || !out.length || !out[0].startsWith('<svg')) return null;
  if (!out.some(x => /^<(path|line|polyline|polygon|circle|ellipse|rect)\b/.test(x))) return null; // 빈 그림
  return out.join('');
}
