// 책 미리보기(iframe) 안에서만 쓰는 Paged.js 설정. 인라인 스크립트를 막는 보안 규칙(CSP) 때문에 파일로 둔다.
// 쪽 나누기가 끝나면 부모 화면에 쪽수만 알리고(내용은 보내지 않음), 화면 폭에 맞게 펼친 쪽을 줄여 보여 준다.
'use strict';
(function () {
  function fit() {
    var pages = document.querySelector('.pagedjs_pages'), one = document.querySelector('.pagedjs_page');
    if (!pages || !one) return;
    pages.style.zoom = '';
    var z = Math.min(1, (window.innerWidth - 24) / (one.getBoundingClientRect().width * 2 + 8));
    pages.style.zoom = String(Math.max(0.3, z));
  }
  // 쪽 나누기가 끝난 뒤에만 붙이는 화면용 모양(인쇄에는 쓰이지 않음): 왼쪽·오른쪽 두 쪽씩 펼쳐 보인다.
  var SCREEN = '@media screen{' +
    'html{background:#d9d6ce}' +
    'html body .pagedjs_pages{display:flex!important;flex-direction:row;flex-wrap:wrap;width:calc(var(--pagedjs-width) * 2);margin:14px auto}' +
    'html body .pagedjs_page{background:#fff;flex:none;margin:0 0 14px;box-shadow:0 1px 4px rgba(0,0,0,.18)}' +
    'html body .pagedjs_first_page{margin-left:var(--pagedjs-width)}}' +
    '@media print{html body .pagedjs_pages{zoom:1!important}}';
  window.PagedConfig = {
    auto: true,
    after: function (flow) {
      var n = (flow && flow.total) || document.querySelectorAll('.pagedjs_page').length;
      var st = document.createElement('style'); st.textContent = SCREEN; document.head.appendChild(st);
      document.documentElement.classList.add('paged-done');
      fit();
      window.addEventListener('resize', fit);
      try { window.parent.postMessage({ moaonBook: 'paged', pages: n }, '*'); } catch (e) { /* 미리보기 밖에서 열린 경우 */ }
    }
  };
  window.addEventListener('error', function (e) {
    try { window.parent.postMessage({ moaonBook: 'error', message: String(e.message || '') .slice(0, 200) }, '*'); } catch (x) { /* 무시 */ }
  });
})();
