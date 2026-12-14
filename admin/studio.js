'use strict';
/* 책 만들기 화면 (#/studio). 버튼 하나 '책 만들기' → 확정된 이야기를 인생 단계 순서로 장을 나눠 그림 있는 A5 책을 만든다.
   책 조판·그림·인쇄 양식은 book/ 폴더(book.mjs, book.css, art/*.svg, svg-safe.mjs)에 있다. 화면 모양은 book/studio.css.
   예전 제작 도구(동의 기록, AI 편집, 부모님 최종 확인, 인쇄 전 확인)는 아래 접힌 칸으로 남겨 둔다. */
const Studio = (() => {
  let engine=null, B=null, cfg, customer, ws, picked='interview', result=null, busy=false, chosenSource='', chosenMode='local';
  let made=null; // 방금 만든 책: {frame, pages, estimate, done, note}
  const opts={newPage:false,fontPt:10.5,ai:true};
  const E = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const call = body => API.agent(body);
  const skillName = id => cfg?.skills.find(s=>s.id===id)?.name || id;
  const button = (label,act,extra='')=>`<button type="button" class="btn sub-btn small" data-st="${act}" ${extra}>${label}</button>`;
  const SOURCE='https://docs.google.com/document/d/15kdoje7Na4k2ST8BTHoIg7W0CL5r5opaJSEOQOuS3ME/edit?tab=t.xroqalvzuxf4';
  async function config(){if(!cfg)cfg=await call({action:'config'});return cfg;}
  const AI_CONSENT='AI 처리 위탁(국외 이전 포함)';
  function css(){if(document.getElementById('book-studio-css'))return;const l=document.createElement('link');l.id='book-studio-css';l.rel='stylesheet';l.href='book/studio.css';document.head.appendChild(l);}
  const confirmedOf=c=>(c.stories||[]).filter(s=>s.status==='확정'&&String(s.body||'').trim());
  async function page(id){
    css();
    await config();
    B=B||await import('./book/book.mjs');
    if(!id){
      const customers=await API.call('GET','/customers');
      return `<header class="bk-head"><div><p class="eyebrow">책 만들기</p><h1>누구의 책을 만들까요?</h1><p class="bk-lead">이름을 누르면 그 분의 책을 만들 수 있어요.</p></div></header>
      <div class="bk-people">${customers.map(c=>{const n=(c.stories||[]).filter(s=>s.status==='확정').length;return `<a class="bk-person" href="#/studio/${c.id}"><span class="bk-person-book" aria-hidden="true">📖</span><b>${E(c.parent_name)||'이름 없음'}</b><span class="${n?'bk-ok':'bk-no'}">${n?`✓ 책에 넣은 이야기 ${n}편`:'✕ 책에 넣은 이야기 없음'}</span></a>`;}).join('')||'<p class="bk-lead">아직 고객이 없어요. <a href="#/customers">고객</a>에서 먼저 등록해 주세요.</p>'}</div>`;
    }
    engine=engine||await import('./engine.mjs'); // 원고 점검표(외부 호출 없음)
    const record=await API.call('GET','/customers/'+Number(id));
    const workspace=await call({action:'workspace',customer_id:record.id});
    if(!location.hash.startsWith('#/studio/'+id))return '';
    if(customer?.id!==record.id){chosenSource='';chosenMode='local';}
    made=null; // 화면을 새로 그리면 미리보기도 새로 만든다
    customer=record;ws=workspace;
    if(result?.customer_id!==customer.id)result=null;
    return `<header class="bk-head"><div><p class="eyebrow">책 만들기 · ${E(customer.code)}</p><h1>${E(customer.parent_name)||'부모님'}의 책</h1></div><a class="btn sub-btn" href="#/customer/${customer.id}">고객 화면</a></header>
    ${window.MOAON_DEMO?'<div class="demo-banner">체험 공간 · 모든 이름과 이야기는 가상이며, 새로고침하면 처음으로 돌아갑니다.</div>':''}
    <div id="bk-main">${main()}</div>
    ${consentBox()}
    <details class="card bk-fold"><summary>부모님 최종 확인 · 인쇄 전 확인</summary>${review()}</details>
    <details class="card bk-fold"><summary>고급: 글 다듬기 도구 (AI 편집)</summary><div id="studio-content">${agent()}</div></details>`;
  }
  // 준비 상태. 막히는 것은 '무엇을 하면 되는지' 한 줄로 알려 준다.
  function ready(){
    const b=ws.book||{}, chs=B.chapters(customer.stories), n=chs.reduce((k,c)=>k+c.stories.length,0);
    const aiConsent=(customer.consents||[]).some(x=>x.item===AI_CONSENT&&x.agreed);
    const aiReady=!!(cfg.ai_enabled&&b.ai_agreed&&aiConsent);
    const voiced=new Set((customer.clips||[]).filter(cl=>!cl.revoked_at&&cl.story_id).map(cl=>cl.story_id));
    const voices=chs.reduce((k,c)=>k+c.stories.filter(s=>voiced.has(s.id)).length,0);
    const blocks=[];
    if(!n)blocks.push(['책에 넣은 이야기가 아직 없어요.',`고객 화면에서 녹음을 듣고 <b>'책에 넣기'</b>를 눌러 주세요.`,`#/customer/${customer.id}`]);
    if(!b.parent_agreed)blocks.push(['부모님 동의가 아직 없어요.',`아래 <b>'부모님 동의 적기'</b>를 열어 적어 주세요.`,'#bk-consent']);
    if(ws.expired)blocks.push(['보관 기한이 없어요.',`고객 화면의 정보에서 <b>보관 기한</b>을 정해 주세요.`,`#/customer/${customer.id}`]);
    const aiWhy=!cfg.ai_enabled?'AI 설정이 아직 없어요':!b.ai_agreed||!aiConsent?'AI 동의가 없어요':'';
    return {chs,n,aiReady,aiWhy,voices,blocks,ok:!blocks.length};
  }
  function main(){
    const r=ready(), b=ws.book||{};
    const line=(ok,text,sub='')=>`<li class="${ok?'bk-ok':'bk-no'}"><span class="bk-mark" aria-hidden="true">${ok?'✓':'✕'}</span><span><b>${text}</b>${sub?`<small>${sub}</small>`:''}</span></li>`;
    const chapterList=r.chs.map((c,i)=>`${i+1}장 ${E(c.name)} ${c.stories.length}편`).join(' · ');
    const checks=[
      r.n?line(true,`책에 넣은 이야기 ${r.n}편`,chapterList):'',
      b.parent_agreed?line(true,'부모님 동의 받음'):'',
      ...r.blocks.map(([t,how,href])=>`<li class="bk-no"><span class="bk-mark" aria-hidden="true">✕</span><span><b>${t}</b><small>${how} ${href.startsWith('#bk')?'<button type="button" class="bk-link" data-st="open-consent">열기</button>':`<a href="${href}">바로 가기</a>`}</small></span></li>`),
      `<li class="bk-info"><span class="bk-mark" aria-hidden="true">🎨</span><span><b>${r.aiReady?'AI가 이야기마다 장면 그림을 그려요':'장마다 기본 그림을 넣어요'}</b><small>${r.aiReady?'이름과 연락처는 가리고 보내요. 못 그리면 기본 그림을 써요.':`${r.aiWhy} → AI 그림 대신 미리 그려 둔 그림을 써요.`}</small></span></li>`,
      `<li class="bk-info"><span class="bk-mark" aria-hidden="true">🔊</span><span><b>${r.voices?`목소리 QR ${r.voices}편`:'목소리 QR 없음'}</b><small>${r.voices?'QR을 찍으면 부모님 목소리가 나와요.':'고객 화면의 목소리 QR에서 만들면 책에 들어가요.'}</small></span></li>`].join('');
    const est=r.n?B.estimatePages({chapters:r.chs,newPage:opts.newPage,fontPt:opts.fontPt,dedication:b.dedication}):0;
    return `<section class="card bk-card"><h2 class="bk-h2">준비됐나요?</h2><ul class="bk-checks">${checks}</ul></section>
    <section class="card bk-card"><h2 class="bk-h2">어떻게 만들까요?</h2>
      <form id="bk-form" class="bk-form">
        <label class="bk-field">책 제목<input name="title" maxlength="200" value="${E(b.title)||'내가 기억하기 전의 이야기'}"></label>
        <fieldset class="bk-choice"><legend>쪽 나누기</legend>
          <label><input type="radio" name="newPage" value="0" ${opts.newPage?'':'checked'}><span><b>이어 쓰기</b><small>종이를 아껴요 (추천)</small></span></label>
          <label><input type="radio" name="newPage" value="1" ${opts.newPage?'checked':''}><span><b>장마다 새 쪽</b><small>장 그림이 커져요</small></span></label></fieldset>
        <fieldset class="bk-choice"><legend>글자 크기</legend>
          <label><input type="radio" name="fontPt" value="10.5" ${opts.fontPt===10?'':'checked'}><span><b>보통</b><small>10.5pt (추천)</small></span></label>
          <label><input type="radio" name="fontPt" value="10" ${opts.fontPt===10?'checked':''}><span><b>촘촘하게</b><small>10pt · 쪽수가 줄어요</small></span></label></fieldset>
        ${r.aiReady?`<label class="bk-check"><input type="checkbox" name="ai" ${opts.ai?'checked':''}> AI 장면 그림 넣기 <small>(이야기마다 1장, 비용이 조금 들어요)</small></label>`:''}
        <details class="bk-more"><summary>부제·책 앞에 전할 말 (안 써도 돼요)</summary>
          <label class="bk-field">부제<input name="subtitle" maxlength="300" value="${E(b.subtitle)}" placeholder="예: 엄마가 들려준, 내가 몰랐던 날들"></label>
          <label class="bk-field">책 앞에 전할 말<textarea name="dedication" maxlength="3000" placeholder="가족이 직접 적은 한마디">${E(b.dedication)}</textarea></label></details>
      </form>
      <p class="bk-est" id="bk-est">${r.n?`예상 쪽수 <b>약 ${est}쪽</b> · A5 · 본문 ${opts.fontPt}pt`:''}</p>
      <button type="button" class="bk-big" data-st="make" ${r.ok?'':'disabled aria-disabled="true"'}><span aria-hidden="true">📖</span> 책 만들기</button>
      ${r.ok?'':`<p class="bk-why">✕ ${E(r.blocks[0][0])} 위의 ✕ 줄을 먼저 해결해 주세요.</p>`}
    </section>
    <div id="bk-result" aria-live="polite">${made?resultBar():''}</div>`;
  }
  function resultBar(){
    if(!made)return '';
    const exact=made.done&&made.pages, n=exact?made.pages:made.estimate, four=Math.ceil(n/4)*4;
    return `<section class="card bk-card bk-made"><div class="bk-bar"><div><p class="bk-pages">${exact?'쪽수':'예상 쪽수'} <b>${n}쪽</b><small>${exact?`인쇄소에 맡길 때는 4쪽 단위로 맞춰 ${four}쪽이 돼요.`:'쪽을 나누는 중이에요…'}</small></p><p class="bk-meta">A5 · 본문 ${made.fontPt}pt · ${made.newPage?'장마다 새 쪽':'이어 쓰기'} · 이야기 ${made.count}편${made.pics?` · AI 그림 ${made.pics}장`:''}</p></div>
      <button type="button" class="bk-big bk-pdf" data-st="pdf" ${made.done||made.failed?'':'disabled'}><span aria-hidden="true">🖨</span> PDF로 저장</button></div>
      ${made.note?`<p class="bk-why">${E(made.note)}</p>`:''}
      <p class="hint">PDF로 저장을 누르면 인쇄 창이 열려요. '대상'을 <b>PDF로 저장</b>으로 고르고, 머리글·바닥글은 끄세요. 용지는 A5로 자동으로 맞춰져요.</p></section>`;
  }
  function consentBox(){const b=ws.book||{};return `<details class="card bk-fold" id="bk-consent" ${b.parent_agreed?'':'open'}><summary>부모님 동의 적기</summary><p class="hint">부모님께 직접 안내하고 받은 동의를 담당자가 기록합니다. 자동 서명이나 전자 동의 수집 기능은 아닙니다.</p><form data-st-form="consent"><label>동의한 부모님 성함<input name="name" required value="${E(b.consent_name)}"></label><label>확인 방법·일자<textarea name="evidence" required placeholder="예: 11월 19일 전화로 제작 목적·보관 기간을 안내하고 동의 확인">${E(b.consent_evidence)}</textarea></label><label>공유 범위<select name="share_scope">${['가족 비공개','부모님만','별도 지정한 가족'].map(v=>`<option ${b.share_scope===v?'selected':''}>${v}</option>`).join('')}</select></label><label class="check-line"><input name="parent_agreed" type="checkbox" ${b.parent_agreed?'checked':''}>부모님이 기록 참여에 동의함</label><label class="check-line"><input name="ai_agreed" type="checkbox" ${b.ai_agreed?'checked':''}>외부 AI 처리 범위를 안내하고 동의받음</label><p class="hint">외부 AI 동의 없이 기본 편집은 가능합니다. 철회하면 제작 에이전트 실행이 중지됩니다.</p><button class="btn" type="submit">동의 기록 저장</button></form></details>`;}
  function agent(){
    return `<section class="card"><div class="section-heading"><div><p class="eyebrow">함께 만드는 편집자</p><h2>지금 어떤 도움이 필요한가요?</h2></div><span class="pill gray">스킬 ${cfg.skills.length}개</span></div><div class="skill-grid">${cfg.skills.map((s,i)=>`<button class="skill-choice ${picked===s.id?'selected':''}" data-st="skill" data-skill="${s.id}" aria-pressed="${picked===s.id}"><span class="skill-icon">${['말','듣','글','편','책','보','검'][i]}</span><b>${E(s.name)}</b><small>${E(s.description)}</small></button>`).join('')}</div>
    <form data-st-form="run"><label for="source">작업할 자료</label><select id="source" name="source"><option value="">자료 없이 질문부터 시작</option>${customer.transcripts.map(t=>`<option value="t:${t.id}">녹취 · ${E(t.title)||'제목 없음'}</option>`).join('')}${customer.stories.length?'<option value="stories">저장된 이야기 전체</option>':''}</select><div class="row fill"><div><label for="mode">실행 방식</label><select id="mode" name="mode"><option value="local">기본 편집 · 외부 전송 없음</option><option value="ai" ${cfg.ai_enabled?'':'disabled'}>AI 맞춤 편집${cfg.ai_enabled?'':' · 연결 필요'}</option></select></div><div class="run-action"><button class="btn" type="submit" ${ws.expired?'disabled':''}>${E(skillName(picked))} 실행</button></div></div><p class="hint">기본 편집은 규칙과 문서의 질문을 사용합니다. AI 맞춤 편집은 선택한 자료만 서버를 통해 처리합니다.</p></form></section>
    <div id="agent-result" aria-live="polite">${result?resultHTML(result):'<div class="studio-welcome"><span class="leaf-mark" aria-hidden="true">✳</span><h2>이야기를 기다리고 있어요</h2><p>스킬을 고르고 자료를 선택해 주세요.<br>결과를 검토한 뒤 정리본이나 이야기 초안으로 저장할 수 있어요.</p></div>'}</div>
    <details class="card"><summary>최근 작업 ${ws.runs.length}건</summary>${ws.runs.map(r=>`<button type="button" class="run-history" data-st="history" data-id="${r.id}"><span>${E(skillName(r.skill))} <small>${r.mode==='ai'?'AI':'기본 편집'}</small></span><time>${new Date(r.created_at).toLocaleString('ko-KR')}</time></button>`).join('')||'<p class="hint">아직 실행한 작업이 없습니다.</p>'}</details>
    <details class="card"><summary>문서의 질문 은행</summary><p class="hint"><a href="${SOURCE}" target="_blank" rel="noopener">책 제작용 질문 리스트(안정환)</a>의 원문입니다.</p>${cfg.questions.map(q=>`<div class="question-source"><small>${E(q.topic)}</small><p>${E(q.text)}</p><p class="hint">이어 묻기 · ${E(q.followup)}</p></div>`).join('')}</details>`;
  }
  function resultHTML(r){
    const v=r.result;
    return `<section class="card result-card"><div class="section-heading"><h2>${E(skillName(r.skill))} 결과</h2><span class="pill">${r.mode==='ai'?'AI 초안':'기본 편집 결과'}</span></div><p class="hint">작업 버전 ${E(r.version||cfg.version)} · ${new Date(r.created_at).toLocaleString('ko-KR')}</p>${r.source_refs?.some(s=>s.type==='transcript')?`<details class="source-compare"><summary>원문과 대조하기</summary><p class="msg">${E(customer.transcripts.find(t=>t.id===r.source_refs.find(s=>s.type==='transcript').id)?.raw||'원문이 삭제되었습니다.')}</p></details>`:''}<label for="result-title">제목</label><input id="result-title" value="${E(v.title)}"><label for="result-body">검토·수정할 내용</label><textarea id="result-body" class="prose tall">${E(v.body)}</textarea>${v.questions.length?`<div class="result-questions"><h3>이어갈 질문</h3>${v.questions.map((q,i)=>`<div class="question-action"><p>${E(q)}</p>${button('질문 계획에 추가','add-question',`data-index="${i}"`)}</div>`).join('')}</div>`:''}${v.outline.length?`<h3>차례 제안</h3><ol>${v.outline.map(q=>`<li>${E(q)}</li>`).join('')}</ol>`:''}${v.flags.length?`<div class="review-flags"><h3>사람이 확인할 내용</h3><ul>${v.flags.map(q=>`<li>${E(q)}</li>`).join('')}</ul></div>`:''}<div class="row">${button('내용 복사','copy-result')}${r.skill==='clean'&&r.source_refs?.some(s=>s.type==='transcript')?button('정리본 새 버전으로 저장','save-clean'):''}${['clean','story'].includes(r.skill)?'<button type="button" class="btn" data-st="save-story">이야기 초안으로 저장</button>':''}</div><small class="hint">결과는 기존 원문을 덮어쓰지 않습니다. 저장 후 이야기 탭에서 수정·확정할 수 있습니다.</small></section>`;
  }
  // 원고 점검표: 책에 담은 이야기마다 문체 규칙을 자동으로 살핀다. 연결된 녹취 원문이 있으면 원문과도 대조한다.
  function checklist(){
    const stories=ws.stories||[];
    const head='<p class="eyebrow">원고 점검</p><h2>원고 점검표</h2>';
    if(!engine?.checkManuscript)return '';
    if(!stories.length)return `<section class="card">${head}<p class="hint">책 만들기에서 이야기를 담고 저장하면 점검 결과가 나옵니다.</p></section>`;
    const rows=stories.map(st=>{const src=customer.transcripts.find(t=>t.id===st.transcript_id)?.raw||'';return {st,src,f:engine.checkManuscript(st.body,src)};});
    const fix=rows.reduce((n,r)=>n+r.f.filter(x=>x.level==='고칠 것').length,0),look=rows.reduce((n,r)=>n+r.f.filter(x=>x.level!=='고칠 것').length,0);
    const mark=l=>l==='고칠 것'?'✕ 고칠 것':'⚠ 확인할 것';
    return `<section class="card"><div class="section-heading"><div>${head}</div><span class="pill ${fix?'warn':'gray'}">${fix?`✕ 고칠 것 ${fix}개`:'✓ 고칠 것 없음'}${look?` · ⚠ 확인할 것 ${look}개`:''}</span></div>
    <p class="hint">문체 규칙(1인칭 합니다체, 따옴표 안은 말씀 그대로, 연도·배경·감정·교훈 보충 금지, 질문하는 사람의 말 빼기)을 자동으로 살핀 결과입니다. 점검 결과는 '확인해 볼 곳'을 알려 주는 안내일 뿐 저장이나 최종 확인 기록을 막지 않습니다. 자동 점검은 놓치는 것도, 잘못 짚는 것도 있으니 최종 판단은 사람이 원문과 대조해 합니다.</p>
    ${rows.map(({st,src,f})=>{const n=f.filter(x=>x.level==='고칠 것').length,m=f.length-n;return `<details ${n?'open':''}><summary>${E(st.title)||'제목 없는 이야기'} — ${f.length?`${n?`✕ 고칠 것 ${n}개`:''}${n&&m?' · ':''}${m?`⚠ 확인할 것 ${m}개`:''}`:'✓ 지적 없음'} · ${src?'원문과 대조함':'원문 없음(대조 안 함)'}</summary><p class="hint">${src?'연결된 녹취 원문과 대조했습니다.':'이 이야기에는 연결된 녹취 원문이 없어 원문 대조(따옴표 안 말, 연도·숫자)는 하지 않았습니다. 보충 표현은 원문 없이 살핀 것이라 더 꼼꼼히 확인해 주세요.'}</p>${f.length?`<ul>${f.map(x=>`<li><strong>${mark(x.level)} · ${E(x.rule)}</strong><br>“${E(x.quote)}”<br><span class="hint">${E(x.hint)}</span></li>`).join('')}</ul>`:''}</details>`;}).join('')}</section>`;
  }
  function review(){
    const b=ws.book||{}, current=ws.approval_current;
    return `<p class="hint">책을 만든 뒤, 부모님께 읽어 드리고 확인받은 사실을 적어 두는 곳이에요. 책 내용이 바뀌면 다시 확인해야 해요.</p><p><span class="pill ${current?'':'warn'}">${current?'✓ 지금 원고 확인됨':'⚠ 아직 확인 전'}</span> ${button('원고 글만 내려받기 (.md)','download')}</p>
    ${checklist()}
    <form class="card" data-st-form="approve"><h3>부모님 최종 확인 기록</h3><p class="hint">담당자가 실제 확인 사실을 기록합니다. 책 내용이나 공유 범위를 바꾸면 다시 확인해야 합니다.</p><label>최종 확인한 부모님 성함<input name="name" value="${E(b.review_name)}" required></label><label>확인 날짜·방법·수정 의견<textarea name="evidence" required>${E(b.review_evidence)}</textarea></label><button class="btn" type="submit">현재 원고 확인 기록</button>${b.approved_at?`<p class="hint">마지막 기록 ${new Date(b.approved_at).toLocaleString('ko-KR')}</p>`:''}</form>
    <form class="card" data-st-form="print-ready"><h3>인쇄 전 확인</h3>${[['names','인명·날짜·지명과 문장 오탈자 확인'],['rights','사진·인용·제3자 정보 사용 범위 확인'],['layout','PDF의 페이지·차례·잘림·빈 페이지 확인'],['scope','부모님의 최종 원고와 공유 범위 확인'],['delivery','권수·납기·배송·수정 범위 확인']].map(([k,v])=>`<label class="check-line"><input name="${k}" type="checkbox" ${b.print_checks?.[k]?'checked':''}>${v}</label>`).join('')}<p><button class="btn" type="submit" ${current?'':'disabled'}>인쇄 준비 완료로 기록</button></p>${b.print_requested_at&&current?'<p class="success-note">인쇄 준비 완료 · 인쇄소에 자동 발주되지는 않습니다.</p>':''}</form>`;
  }
  async function skills(){await config();return `<header class="page-head"><p class="eyebrow">제작 스킬</p><h1>일관된 기록을 위한 제작 스킬</h1><p class="sub">질문부터 최종 검수까지, 같은 편집 원칙으로 작업합니다. 버전 ${E(cfg.version)}</p></header><div class="grid g2">${cfg.skills.map(s=>`<article class="card"><span class="pill">${E(s.id)}</span><h2>${E(s.name)}</h2><p>${E(s.description)}</p></article>`).join('')}</div><div class="card"><h2>모든 스킬이 지키는 원칙</h2><p>원문에 없는 사실과 감정을 만들지 않습니다. 원음·원문·편집본을 구분합니다. 결과는 검토용 초안이며, 부모님 확인을 대신하지 않습니다.</p><a href="${SOURCE}" target="_blank" rel="noopener">질문·편집 기준이 담긴 원문</a></div>`;}
  async function security(){await config();return `<header class="page-head"><p class="eyebrow">자료와 개인정보</p><h1>이야기는 고객의 것입니다</h1><p class="sub">실제 연결 상태와 처리 범위를 확인하세요.</p></header><div class="card"><h2>현재 운영 상태</h2><dl class="studio-facts"><div><dt>기본 편집</dt><dd>외부 AI 전송 없음</dd></div><div><dt>외부 AI</dt><dd>${cfg.ai_enabled?'사용 가능':'연결 대기'}</dd></div><div><dt>서버 API 키</dt><dd>${cfg.key_configured?'설정됨':'미설정'}</dd></div><div><dt>운영자 데이터 정책 확인</dt><dd>${cfg.policy_confirmed?'기록됨':'설정 필요'}</dd></div></dl></div><div class="grid g2"><article class="card"><h2>외부 AI로 보내는 자료</h2><p>실행할 때 선택한 고객의 녹취 또는 이야기만 전달합니다. 프로필의 성함·연락처는 첨부하지 않으며, 본문 속 일부 식별정보를 규칙으로 가립니다. 문맥 속 제3자 실명은 완전히 가리지 못할 수 있으므로 사전 검토가 필요합니다.</p></article><article class="card"><h2>학습과 보관</h2><p>외부 AI는 Anthropic(Claude) API를 기본으로 쓰고, 설정하면 OpenAI API도 쓸 수 있습니다. 두 제공사의 상업용 API 약관은 고객 입력을 모델 학습에 쓰지 않는다고 정하지만, 안전·법적 목적의 일정 기간 보관은 별개이며 무보관 계약이 아닙니다. 요청에는 이름·연락처 등을 가린 선택 자료만 보냅니다.</p><a href="https://www.anthropic.com/legal/commercial-terms" target="_blank" rel="noopener">Anthropic 상업용 약관</a></article><article class="card"><h2>고객별 접근 권한</h2><p>관리자는 전체, 담당자는 배정받은 고객만 접근합니다. 서버와 DB 양쪽에서 권한을 확인합니다. AI 결과도 고객별로 보관되며 고객 파기 시 함께 삭제됩니다.</p></article><article class="card"><h2>화면에서 지키는 것</h2><p>30분 동안 조작이 없으면 자동으로 로그아웃합니다. 로그아웃하면 화면에 남은 고객 정보를 지웁니다. 고객 요약의 연락처는 가운데 숫자를 가리고 '보기'를 눌러야 전체가 보입니다. 파일로 내려받기 전에는 개인정보가 담겼다고 다시 알립니다.</p></article><article class="card"><h2>자료를 남기는 기간</h2><p>고객별 보관 기한이 없거나 지났다면 새 제작 작업을 막습니다. 녹음은 비공개 저장소에서 짧게 유효한 링크로 재생합니다. 내려받은 파일과 외부 백업은 담당자가 별도로 관리해야 합니다.</p></article></div><div class="card"><h2>외부 AI 연결</h2><p>운영자가 Supabase Edge Function의 비밀값에 ANTHROPIC_API_KEY(OpenAI를 쓰면 AI_PROVIDER=openai와 OPENAI_API_KEY)를 설정하고, 제공사 약관과 보관 기간을 확인한 뒤 AI_DATA_POLICY_CONFIRMED=true를 설정합니다. 키는 이 웹사이트에 입력하거나 저장하지 않습니다.</p><a href="https://supabase.com/dashboard/project/pxfwsjipjxvafefmgdbk/functions/secrets" target="_blank" rel="noopener">서버 비밀값 설정 열기</a></div>`;}
  function mount(){css();}
  function rerender(){const s=document.getElementById('source'),m=document.getElementById('mode');if(s)chosenSource=s.value;if(m)chosenMode=m.value;const box=document.getElementById('studio-content');if(box)box.innerHTML=agent();const s2=document.getElementById('source'),m2=document.getElementById('mode');if(s2)s2.value=chosenSource;if(m2)m2.value=chosenMode;}
  async function refresh(){ws=await call({action:'workspace',customer_id:customer.id});customer=await API.call('GET','/customers/'+customer.id);await route();}
  function outputBody(){return document.getElementById('result-body')?.value||'';}
  function readForm(){
    const f=document.getElementById('bk-form');if(!f)return;
    opts.newPage=f.elements.newPage.value==='1';opts.fontPt=f.elements.fontPt.value==='10'?10:10.5;if(f.elements.ai)opts.ai=f.elements.ai.checked;
    return {title:f.elements.title.value.trim()||'내가 기억하기 전의 이야기',subtitle:f.elements.subtitle.value.trim(),dedication:f.elements.dedication.value.trim()};
  }
  // AI 장면 그림: 서버가 이야기 몇 편씩 그리고 남은 수를 알려 준다. 이미 그린 것은 서버가 다시 그리지 않는다.
  async function illustrate(ids,say){
    const pics={};
    for(let i=0;i<30;i++){
      const req={action:'illustrate',customer_id:customer.id,story_ids:ids};
      let r=await call(req);
      if(r.need_cap_confirm){if(!window.confirm(`${r.message}\n\n그래도 그림을 그릴까요?`))break;r=await call({...req,over_cap_ok:true});}
      for(const p of r.pictures||[])pics[p.story_id]=p.svg;
      say(`그림 그리는 중… ${r.done||0} / ${r.total||ids.length}`);
      if(!r.remaining)break;
    }
    return pics;
  }
  async function make(btn){
    const r=ready();if(!r.ok)throw new Error(r.blocks[0][0]+' '+r.blocks[0][1].replace(/<[^>]+>/g,''));
    const form=readForm(),b=ws.book||{},ids=r.chs.flatMap(c=>c.stories.map(s=>s.id));
    const say=t=>{btn.innerHTML=`<span aria-hidden="true">⏳</span> ${E(t)}`;};
    say('책을 엮는 중…');
    // 책에 담을 이야기(확정된 것, 장 순서)와 제목이 바뀌었으면 저장한다. 바뀌면 부모님 최종 확인은 다시 해야 한다.
    if(JSON.stringify(b.story_ids||[])!==JSON.stringify(ids)||(b.title||'')!==form.title||(b.subtitle||'')!==form.subtitle||(b.dedication||'')!==form.dedication){
      const res=await call({action:'save_book',customer_id:customer.id,revision:b.revision||0,...form,author:b.author||customer.parent_name||'',story_ids:ids});
      ws.book=res.book;ws.approval_current=false;
    }
    let pictures={},note='';
    if(r.aiReady&&opts.ai){try{pictures=await illustrate(ids,say);}catch(e){note='AI 그림을 그리지 못해 기본 그림으로 만들었어요. ('+e.message+')';}}
    say('쪽을 나누는 중…');
    const [art,qr]=await Promise.all([B.loadArt(),import('./qr.mjs')]);
    const base=typeof VOICE_PAGE==='string'?VOICE_PAGE:'';
    const clips={};
    if(base)for(const cl of customer.clips||[])if(!cl.revoked_at&&cl.story_id&&cl.token)(clips[cl.story_id]||=[]).push({url:base+'#'+cl.token,title:cl.title});
    const bk=ws.book||{};
    const html=B.bookHTML({title:form.title,subtitle:form.subtitle,author:bk.author||customer.parent_name,dedication:form.dedication,chapters:r.chs,clips,pictures,art,newPage:opts.newPage,fontPt:opts.fontPt,qr:u=>qr.qrSvg(u,{ecl:'Q',border:2}),made:new Date(Date.now()+9*3600e3).toISOString().slice(0,10)});
    made={estimate:B.estimatePages({chapters:r.chs,newPage:opts.newPage,fontPt:opts.fontPt,pictures,dedication:form.dedication}),pages:0,done:false,failed:false,note,newPage:opts.newPage,fontPt:opts.fontPt,count:ids.length,pics:Object.keys(pictures).length};
    document.getElementById('bk-main').innerHTML=main();
    const box=document.getElementById('bk-result');
    box.insertAdjacentHTML('beforeend','<iframe class="bk-frame" title="A5 책 미리보기 (펼친 쪽)"></iframe>');
    const frame=box.querySelector('iframe');made.frame=frame;frame.srcdoc=html;
    const mine=made;setTimeout(()=>{if(made===mine&&!mine.done){mine.failed=true;mine.note=(mine.note?mine.note+' ':'')+'쪽 나누기가 늦어 대략 계산한 쪽수예요. PDF는 그대로 저장할 수 있어요.';paintBar();}},30000);
    box.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function paintBar(){const box=document.getElementById('bk-result');if(!box||!made)return;const old=box.querySelector('.bk-made');if(old)old.outerHTML=resultBar();}
  window.addEventListener('message',e=>{
    if(!made?.frame||e.source!==made.frame.contentWindow||!e.data)return;
    if(e.data.moaonBook==='paged'){made.done=true;made.pages=Number(e.data.pages)||made.estimate;paintBar();}
    if(e.data.moaonBook==='error'&&!made.done){console.warn('book preview',e.data.message);}
  });
  async function action(el){
    const act=el.dataset.st;
    if(act==='make'){if(el.disabled)return;busy=true;el.disabled=true;try{await make(el);}finally{busy=false;const b=document.querySelector('[data-st="make"]');if(b&&b===el){b.disabled=false;b.innerHTML='<span aria-hidden="true">📖</span> 책 만들기';}}return;}
    if(act==='open-consent'){const d=document.getElementById('bk-consent');if(d){d.open=true;d.scrollIntoView({behavior:'smooth',block:'start'});}return;}
    if(act==='pdf'){if(!made?.frame)return;made.frame.contentWindow.focus();made.frame.contentWindow.print();return;}
    if(act==='skill'){picked=el.dataset.skill;rerender();return;}
    if(act==='history'){const r=ws.runs.find(r=>r.id===el.dataset.id);result={...r,customer_id:customer.id};rerender();return;}
    if(act==='add-question'){const question=result.result.questions[+el.dataset.index];if(!question)return;await API.call('POST',`/customers/${customer.id}/plans`,{text:question});el.disabled=true;el.textContent='계획에 추가됨';toast('질문 계획 초안에 추가했습니다. 발송 전 승인이 필요합니다.');return;}
    if(act==='copy-result'){await navigator.clipboard.writeText(outputBody());toast('내용을 복사했습니다.');return;}
    if(act==='save-clean'){
      const ref=result.source_refs.find(s=>s.type==='transcript');
      await call({action:'save_result',customer_id:customer.id,run_id:result.id,target:'clean',body:outputBody()});toast('정리본 새 버전으로 저장했습니다.');return;
    }
    if(act==='save-story'){
      await call({action:'save_result',customer_id:customer.id,run_id:result.id,target:'story',title:document.getElementById('result-title').value,body:outputBody()});toast('이야기 초안으로 저장했습니다.');await refresh();return;
    }
    if(act==='download'){
      ws=await call({action:'workspace',customer_id:customer.id});
      if(!ws.book?.story_ids?.length)throw new Error('먼저 책 만들기를 눌러 주세요.');
      const b=ws.book;saveFile(`${customer.code}-원고.md`,[`# ${b.title}`,b.subtitle,b.author,b.dedication,...ws.stories.map(s=>`## ${s.title}\n\n${s.body}`)].join('\n\n'),'text/markdown');return;
    }
  }
  function saveFile(name,data,type){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type:type+';charset=utf-8'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);}
  async function submit(f){
    const data=Object.fromEntries(new FormData(f)),base={customer_id:customer.id,revision:ws.book?.revision||0};
    const kind=f.dataset.stForm;
    if(kind==='consent')await call({...base,action:'consent',...data,parent_agreed:f.elements.parent_agreed.checked,ai_agreed:f.elements.ai_agreed.checked});
    if(kind==='approve')await call({...base,action:'approve',...data});
    if(kind==='print-ready')await call({...base,action:'print_ready',checks:Object.fromEntries(['names','rights','layout','scope','delivery'].map(k=>[k,f.elements[k].checked]))});
    if(kind==='run'){
      const source=data.source,activeCustomer=customer.id;chosenSource=source;chosenMode=data.mode;
      const req={...base,action:'run',skill:picked,mode:data.mode,transcript_id:source.startsWith('t:')?+source.slice(2):null,use_stories:source==='stories'};
      let r=await call(req);
      // 이번 달 AI 비용 상한에 닿으면 서버가 관리자에게만 확인을 요청한다(팀원은 서버가 거절 안내를 보낸다).
      if(r.need_cap_confirm){if(!window.confirm(`${r.message}\n\n그래도 이번 실행을 진행할까요?`)){toast('실행하지 않았습니다.');return;}r=await call({...req,over_cap_ok:true});}
      if(customer.id!==activeCustomer||!location.hash.startsWith('#/studio/'+activeCustomer))return;
      result={...r.run,customer_id:activeCustomer};ws.runs.unshift(r.run);rerender();toast('결과를 검토해 주세요.');return;
    }
    toast('저장했습니다.');await refresh();
  }
  document.addEventListener('submit',e=>{if(e.target.id==='bk-form')e.preventDefault();});
  // 쪽 나누기·글자 크기를 바꾸면 예상 쪽수를 바로 다시 계산한다.
  document.addEventListener('change',e=>{
    if(!e.target.closest?.('#bk-form'))return;readForm();
    const est=document.getElementById('bk-est');const r=ready();
    if(est&&r.n)est.innerHTML=`예상 쪽수 <b>약 ${B.estimatePages({chapters:r.chs,newPage:opts.newPage,fontPt:opts.fontPt,dedication:ws.book?.dedication})}쪽</b> · A5 · 본문 ${opts.fontPt}pt`;
  });
  document.addEventListener('click',async e=>{const el=e.target.closest('[data-st]');if(!el)return;e.preventDefault();if(busy)return;try{await action(el);}catch(e){toast(e.message);}});
  document.addEventListener('submit',async e=>{const f=e.target.closest('form[data-st-form]');if(!f)return;e.preventDefault();if(busy)return;busy=true;const b=f.querySelector('button[type=submit]'),old=b.textContent;b.disabled=true;b.textContent='작업 중…';try{await submit(f);}catch(e){toast(e.message);}finally{busy=false;if(b.isConnected){b.disabled=false;b.textContent=old;}}});
  return {page,skills,security,mount};
})();
