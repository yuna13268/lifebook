'use strict';
// Fictional, memory-only demo. Never reads or writes production customer data.
// 모든 이름·번호·이야기는 가상입니다. 새로고침하면 처음 상태로 돌아갑니다.
if (new URLSearchParams(location.search).get('demo') === '1') {
  const now = () => new Date().toISOString();
  const ago = h => new Date(Date.now() - h * 3600e3).toISOString();
  const kst = ts => ts ? new Date(new Date(ts).getTime() + 9 * 3600e3).toISOString().slice(0, 19).replace('T', ' ') : '';
  const later = d => new Date(Date.now() + d * 864e5).toISOString();
  const consentItems = ['개인정보 수집·이용', '음성 녹음과 보관', 'AI 처리 위탁(국외 이전 포함)', '책 제작 업체에 원고 제공', '오픈·진행 안내 수신'];
  const agreed = n => consentItems.map((item, i) => ({ item, agreed: i < n, agreed_on: i < n ? '2026-11-01' : null }));

  const c = {
    id: 1, code: 'DEMO-001', source: 'signup',
    guardian_name: '가상 자녀', guardian_contact: '010-1234-5678', guardian_gender: '여성', guardian_birthday: '1986-05-20',
    parent_name: '가상 부모님', parent_phone: '010-2345-6789', parent_gender: '여성', parent_birthday: '1951-03-14', parent_birth: '1951',
    hometown: '이야기 마을', job: '', family: '', notes: '서비스를 둘러보기 위한 창작 예시입니다. 실제 사람이 아닙니다.',
    status: '원고 작성', owner_id: 'demo', owner_name: '체험 담당자', delete_after: '2099-12-31',
    consents: agreed(3),
    plans: [
      { id: 1, week: 1, question_id: null, stage: 2, text: '학교가 끝나면 주로 어디에서 노셨어요?', status: '답변 도착', sent_at: ago(240) },
      { id: 2, week: 2, question_id: null, stage: 3, text: '처음으로 월급을 받던 날을 기억하세요?', status: '답변 도착', sent_at: ago(100) },
      { id: 3, week: 3, question_id: null, stage: 4, text: '결혼식 날 가장 기억에 남는 장면은 무엇인가요?', status: '답변 도착', sent_at: ago(60) },
      { id: 4, week: 4, question_id: null, stage: 5, text: '자녀가 태어났을 때 어떤 마음이셨어요?', status: '답변 도착', sent_at: ago(30) },
      { id: 7, week: 5, question_id: null, stage: 1, text: '어릴 때 살던 동네는 어떤 모습이었나요?', status: '승인' },
      { id: 8, week: 5, question_id: null, stage: 6, text: '마흔 무렵 가장 바빴던 일은 무엇이었나요?', status: '승인' },
      { id: 5, week: 5, question_id: null, stage: null, text: '가장 좋아하던 노래와 그 노래에 얽힌 이야기가 있나요?', status: '초안' },
      { id: 6, week: 5, question_id: null, stage: 2, text: '냇가에는 주로 누구와 함께 가셨어요?', status: '초안', source: 'ai', reason: '"친구랑 냇가로 갔어"라는 말씀 → 함께 간 사람과 그 친구 이야기가 비어 있음', from_transcript_id: 1 },
    ],
    transcripts: [
      { id: 1, title: '학교가 끝나면 외 1개 질문', plan_id: 1, status: '확정', created: kst(ago(30)),
        raw: '학교가 끝나면 친구랑 냇가로 갔어. 다리 밑에 앉아서 발을 담그곤 했지. 집에 돌아오면 어머니가 저녁 먹으라고 부르셨어.',
        audio_name: '자녀 녹음 2026-11-23 19:12', audio_path: 'demo/child-1.wav', has_audio: true, stt_status: '완료', loop_status: '완료', loop_attempts: 0,
        versions: [{ id: 101, clean: '학교가 끝나면 친구와 냇가로 갔습니다. 다리 밑에 앉아 발을 물에 담그곤 했지요. 집에 돌아오면 어머니께서 저녁 먹으라고 부르셨습니다.', created: kst(ago(29)), editor: 'AI 초안', ai: true }],
        marks: [{ plan_id: 1, at: 0, text: '학교가 끝나면 주로 어디에서 노셨어요?' }, { plan_id: 2, at: 48, text: '처음으로 월급을 받던 날을 기억하세요?' }] },
      { id: 2, title: '처음으로 월급을 받던 날을 기억하세요?', plan_id: 2, status: '녹취 도착', created: kst(ago(5)),
        raw: '[AI 0:00] 안녕하세요, 어머님. 모아온 AI예요. 오늘은 처음 월급 받던 날 이야기를 여쭤봐도 될까요?\n\n[어머님 0:09] 아이고, 그럼요. 그게 벌써 오십 년도 넘었네.\n\n[AI 0:15] 그날 월급봉투를 받고 제일 먼저 무엇을 하셨어요?\n\n[어머님 0:21] 시장에 가서 어머니 드릴 내복을 샀지. 빨간 내복. 그거 들고 집에 가는데 발걸음이 그렇게 가벼울 수가 없었어.\n\n[AI 0:38] 정말 뿌듯하셨겠어요. 어머님께서는 뭐라고 하셨나요?\n\n[어머님 0:44] 아무 말씀 안 하시고 그냥 한참을 만지작거리시더라고.',
        audio_name: 'AI 대화(링크) 2026-11-24 10:05', audio_path: 'demo/ai-2.wav', has_audio: true, stt_status: '건너뜀', stt_note: 'AI 대화 기록이 이미 글로 들어와 있습니다.', loop_status: '완료', loop_attempts: 0,
        versions: [{ id: 201, clean: '첫 월급을 받던 날, 저는 시장에 가서 어머니께 드릴 빨간 내복을 샀습니다. 그것을 들고 집에 가는데 발걸음이 그렇게 가벼울 수가 없었습니다.\n\n어머니는 아무 말씀 없이 한참을 만지작거리셨습니다.', created: kst(ago(4)), editor: 'AI 초안', ai: true }],
        marks: [{ plan_id: 2, at: 0, text: '처음으로 월급을 받던 날을 기억하세요?' }] },
      { id: 3, title: '결혼식 날 가장 기억에 남는 장면은 무엇인가요?', plan_id: 3, status: '녹취 도착', created: kst(ago(2)), raw: '',
        audio_name: '부모님 녹음 2026-11-24 13:40', audio_path: 'demo/parent-3.wav', has_audio: true, versions: [],
        stt_status: '실패', stt_note: '말소리가 너무 작아 글로 옮기지 못했습니다. 음성을 들어 보고 직접 옮기거나 다시 시도해 주세요.', loop_status: '실패', loop_note: '음성을 글로 옮기지 못해 정리를 멈췄습니다.', loop_attempts: 0,
        marks: [{ plan_id: 3, at: 0, text: '결혼식 날 가장 기억에 남는 장면은 무엇인가요?' }] },
      { id: 4, title: '자녀가 태어났을 때 어떤 마음이셨어요?', plan_id: 4, status: '녹취 도착', created: kst(ago(0.05)), raw: '',
        audio_name: '자녀 녹음 2026-11-26 09:10', audio_path: 'demo/child-4.wav', has_audio: true, versions: [], stt_status: '진행 중', loop_status: '대기', loop_attempts: 0,
        marks: [{ plan_id: 4, at: 0, text: '자녀가 태어났을 때 어떤 마음이셨어요?' }] },
    ],
    clips: [
      { id: 1, customer_id: 1, story_id: 1, transcript_id: 1, title: '냇가에서 보낸 오후', audio_path: '1/clip-demo-1.wav', start_sec: 0, end_sec: 48, duration_secs: 48, token: 'DemoToken-Demo_Token01', created_at: ago(20), revoked_at: null, play_count: 3, last_played_at: ago(3) },
      { id: 2, customer_id: 1, story_id: 1, transcript_id: 1, title: '냇가 (처음 자른 것)', audio_path: '1/clip-demo-0.wav', start_sec: 0, end_sec: 60, duration_secs: 60, token: 'DemoToken-Demo_Token00', created_at: ago(30), revoked_at: ago(21), play_count: 0, last_played_at: null },
    ],
    stories: [
      { id: 1, title: '냇가에서 보낸 오후', body: '학교가 끝나면 친구랑 냇가로 갔어. 다리 밑에 앉아서 발을 담그곤 했지. 집에 돌아오면 어머니가 저녁 먹으라고 부르셨어.', status: '확정', stage: 2, era: '학창 시절', tags: '', sensitive_note: '', updated: now(), transcript_id: 1, booked_at: ago(20) },
      { id: 2, title: '감나무가 있던 집', body: '제가 태어난 집 마당에는 큰 감나무가 한 그루 있었습니다. 가을이면 동생들과 장대를 들고 감을 땄습니다.\n\n할머니는 제일 높은 가지의 감은 까치밥이라며 남겨 두라고 하셨습니다. 그 말이 지금도 귀에 선합니다.', status: '확정', stage: 1, era: '어린 시절', tags: '', sensitive_note: '', updated: now(), transcript_id: null },
      { id: 3, title: '버스 차장으로 일하던 날들', body: '열아홉 살에 처음 일을 시작했습니다. 버스 문 옆에 서서 "오라이" 하고 외치는 일이었습니다.\n\n하루 종일 서 있느라 다리가 퉁퉁 부었지만, 월말에 봉투를 받으면 그렇게 뿌듯할 수가 없었습니다.', status: '확정', stage: 3, era: '청년 시절', tags: '', sensitive_note: '', updated: now(), transcript_id: null },
      { id: 4, title: '시장 골목에서 만난 사람', body: '그이를 처음 본 곳은 시장 골목이었습니다. 제가 떨어뜨린 보따리를 주워 주었는데, 얼굴이 빨개져서 말도 제대로 못 하더군요.\n\n그다음 장날에도, 또 그다음 장날에도 그 골목에 서 있었습니다.', status: '확정', stage: 4, era: '만남', tags: '', sensitive_note: '', updated: now(), transcript_id: null },
      { id: 5, title: '아이를 업고 걷던 밤길', body: '첫아이가 밤마다 울어서 업고 동네를 한 바퀴씩 돌았습니다. 달이 밝은 날이면 아이도 금방 잠이 들었습니다.\n\n그때는 힘든 줄만 알았는데, 지금 생각하면 그 밤길이 참 고요하고 좋았습니다.', status: '확정', stage: 5, era: '아이를 키우던 시절', tags: '', sensitive_note: '', updated: now(), transcript_id: null },
      { id: 6, title: '작은 가게를 열던 해', body: '마흔이 되던 해에 동네 어귀에 작은 국숫집을 열었습니다. 첫날 손님은 다섯 명이었습니다.\n\n그래도 한 그릇 한 그릇 정성껏 말았더니, 단골이 하나둘 생겼습니다.', status: '확정', stage: 6, era: '중년', tags: '', sensitive_note: '', updated: now(), transcript_id: null },
      { id: 7, title: '요즘 나의 하루', body: '요즘은 아침마다 공원을 한 바퀴 걷고, 오후에는 손주들 사진을 들여다봅니다.\n\n이렇게 지난 이야기를 하다 보니, 잊고 지낸 얼굴들이 하나씩 떠오릅니다.', status: '초안', stage: 7, era: '지금', tags: '', sensitive_note: '', updated: now(), transcript_id: null },
    ],
    links: [
      { id: 3, audience: 'parent', created_at: ago(30), expires_at: later(88), revoked_at: null, last_used_at: ago(2), upload_count: 1 },
      { id: 2, audience: 'child', created_at: ago(200), expires_at: later(80), revoked_at: null, last_used_at: ago(30), upload_count: 1 },
      { id: 1, audience: 'child', created_at: ago(400), expires_at: later(70), revoked_at: ago(210), last_used_at: null, upload_count: 0 },
    ],
    ai_sessions: [
      { id: 'demo-s3', customer_id: 1, channel: 'web', plan_ids: [2], status: '완료', created_at: ago(5), ended_at: ago(4.9), duration_secs: 312, failure: null, transcript_id: 2, audio_pending: false, safety_note: '체험용 예시: 요즘 잠을 잘 못 주무신다고 하셨습니다. 보호자께 안부 확인을 권해 주세요.' },
      { id: 'demo-s2', customer_id: 1, channel: 'web', plan_ids: [2, 3], status: '실패', created_at: ago(26), ended_at: ago(26), duration_secs: 14, failure: '부모님 말씀이 기록되지 않았습니다 (바로 닫힘)', transcript_id: null, audio_pending: false },
      { id: 'demo-s1', customer_id: 1, channel: 'web', plan_ids: [1], status: '준비', created_at: ago(50), ended_at: null, duration_secs: null, failure: null, transcript_id: null, audio_pending: false },
    ],
  };
  const c2 = {
    id: 2, code: 'DEMO-002', source: 'manual', guardian_name: '가상 아들', guardian_contact: '010-3456-7890', guardian_gender: '남성', guardian_birthday: null,
    parent_name: '가상 아버님', parent_phone: '', parent_gender: '남성', parent_birthday: null, parent_birth: '1947',
    hometown: '바닷가 마을', job: '', family: '', notes: '', status: '동의 완료', owner_id: 'demo', owner_name: '체험 담당자', delete_after: later(20).slice(0, 10),
    clips: [], consents: agreed(2), plans: [{ id: 21, week: 1, question_id: null, text: '어린 시절 살던 집은 어떤 모습이었나요?', status: '승인' }], transcripts: [], stories: [], links: [], ai_sessions: [], book: null,
  };
  const customers = [c, c2];
  let usageCap = 20, memoryOn = true;
  const memory = {
    1: { customer_id: 1, enabled: true, summary: '학창 시절 냇가에서 친구들과 놀던 이야기를 해 주셨다. 함께 간 친구가 누구였는지, 그 친구와 지금도 연락하는지는 아직 듣지 못했다.', confirmed_at: ago(48), confirmed_by: 'demo',
      draft: '첫 월급으로 어머니께 빨간 내복을 사 드린 이야기를 해 주셨다. 그때 어머니가 하신 말씀과, 월급을 받던 일터가 어떤 곳이었는지는 아직 듣지 못했다.', draft_from: [2], draft_at: ago(4),
      forget_note: '시댁 식구 이야기는 기억하지 말아 달라고 하셨습니다.', forget_at: ago(5) },
  };
  const memView = id => { const m = memory[id] || { customer_id: +id, enabled: true, summary: null, draft: null, draft_from: [], forget_note: null };
    return { ...m, global: memoryOn, exists: !!memory[id], confirmed: kst(m.confirmed_at), confirmed_name: m.confirmed_by ? '체험 담당자' : '', draft_when: kst(m.draft_at), forget_when: kst(m.forget_at) }; };
  const templates = {
    message_template: '{보호자}님, 안녕하세요. 모아온입니다.\n이번 주에 {부모님}님께 드리는 질문이에요.\n\n{질문}\n\n{링크}\n\n편하게 말씀하시듯 녹음해서 보내 주세요. 길지 않아도 괜찮습니다.',
    parent_message_template: '{부모님}님, 안녕하세요. 모아온입니다.\n이번 주에 여쭙고 싶은 이야기예요.\n\n{질문}\n\n{링크}\n\n편하신 때에 말씀하시듯 답해 주시면 됩니다.',
  };
  const byId = id => customers.find(x => x.id === +id);
  /* ---- 녹음 카드 (after-rec recording_cards의 kind 표를 그대로 흉내 낸다. 체험에서는 '자동'이 켜져 있다고 본다) ---- */
  const STAGE_NAMES = { 1: '태어남·어린 시절', 2: '학창 시절', 3: '청년·첫 일', 4: '만남·결혼', 5: '자녀를 키우던 시절', 6: '중년의 일과 가족', 7: '지금과 앞으로' };
  const STEP_LABELS = { 1: '녹음 도착', 2: '글로 옮기기', 3: '읽기 좋게 다듬기', 4: '확인하고 책에 넣기', 5: '책에 들어감' };
  const findT = id => { let r = null; customers.forEach(x => x.transcripts.forEach(t => { if (t.id === +id) r = [t, x]; })); if (!r) throw new Error('녹음을 찾을 수 없어요.'); return r; };
  const latestOf = t => (t.versions || []).find(v => String(v.clean || '').trim()) || null;
  const stageOfT = (t, x) => { const p = x.plans.find(q => q.id === t.plan_id); return (p && p.stage) || null; };
  // 체험용 '자동 처리': 기다리는 녹음은 몇 초 뒤 저절로 글로 옮겨지고 다듬어진다
  const SAMPLE = { 3: '결혼식 날은 아침부터 비가 왔어. 다들 비 오는 날 결혼하면 잘 산다고 하더라. 사진 찍을 때 신발이 다 젖어서 웃음이 났지.', 4: '첫아이를 안았을 때는 손이 덜덜 떨렸어. 이렇게 작은 게 숨을 쉬는구나 싶어서 한참을 들여다봤지.' };
  const POLISH = { 3: '결혼식 날은 아침부터 비가 왔습니다. 다들 비 오는 날 결혼하면 잘 산다고 했습니다. 사진을 찍을 때 신발이 다 젖어서 웃음이 났습니다.', 4: '첫아이를 안았을 때는 손이 덜덜 떨렸습니다. 이렇게 작은 것이 숨을 쉬는구나 싶어 한참을 들여다보았습니다.' };
  const AUTO_SECS = 12;
  c.transcripts.find(t => t.id === 4)._since = Date.now();
  function tick() {
    customers.forEach(x => x.transcripts.forEach(t => {
      if (!t._since || Date.now() - t._since < AUTO_SECS * 1000) return;
      if (!String(t.raw || '').trim() && ['대기', '진행 중'].includes(t.stt_status)) { t.raw = SAMPLE[t.id] || '(체험용) 자동으로 옮긴 글입니다.'; t.stt_status = '완료'; t.loop_status = '대기'; t._since = Date.now(); return; }
      if (['대기', '교정', '정리'].includes(t.loop_status)) { if (!latestOf(t)) t.versions.unshift({ id: Date.now(), clean: POLISH[t.id] || String(t.raw).replace(/했어|했지/g, '했습니다'), created: kst(now()), editor: 'AI 초안', ai: true }); t.loop_status = '완료'; t._since = null; }
    }));
  }
  function cardOf(t, x) {
    const hasRaw = !!String(t.raw || '').trim(), latest = latestOf(t);
    const story = x.stories.find(s => s.transcript_id === t.id && s.booked_at), stage = stageOfT(t, x);
    const base = { transcript_id: t.id, customer_id: x.id, title: t.title, created_at: t.created, has_audio: !!t.has_audio, story_id: story ? story.id : null, story_status: story ? story.status : null,
      stage, stage_label: stage ? STAGE_NAMES[stage] : null, text_from: latest ? (latest.ai ? 'ai' : 'human') : hasRaw ? 'raw' : null, waiting: false, eta_min: null,
      action: null, action_label: null, alt_action: null, alt_label: null, detail: t.stt_note || t.loop_note || null };
    const K = (kind, step, o) => ({ ...base, kind, step, step_label: STEP_LABELS[step], ...o });
    if (t.status === '확정') return K('in_book', 5, { note: "책에 들어갔어요. '책 만들기'에 자동으로 담겨요." });
    if (!hasRaw) {
      if (t.stt_status === '대기') return K('arrived', 1, { waiting: true, eta_min: 3, note: '녹음이 도착했어요. 곧 자동으로 글로 옮겨요.' });
      if (t.stt_status === '진행 중') return K('stt_wait', 2, { waiting: true, eta_min: 2, note: '자동으로 글로 옮기는 중이에요.' });
      if (t.stt_status === '실패') return K('stt_failed', 2, { action: 'retry', action_label: '다시 시도', alt_action: 'transcribe', alt_label: '받아 적기', note: '글로 옮기지 못했어요. 다시 시도하거나 직접 받아 적어 주세요.' });
      return K('need_typing', 2, { action: 'transcribe', action_label: '받아 적기', note: '녹음을 들으며 직접 받아 적어 주세요.' });
    }
    if (!latest && ['대기', '교정', '정리'].includes(t.loop_status)) return K('polish_wait', 3, { waiting: true, eta_min: 3, note: '자동으로 읽기 좋게 다듬는 중이에요.' });
    return K('review', 4, { action: 'to_book', action_label: story ? '다시 책에 넣기' : '확인하고 책에 넣기', ...(t.loop_status === '실패' ? { alt_action: 'retry', alt_label: '다시 다듬기' } : {}),
      note: latest ? (latest.ai ? 'AI가 다듬은 초안이에요. 녹음을 들으며 읽고 고칠 곳을 고쳐 주세요.' : '담당자가 고친 글이에요. 녹음을 들으며 마지막으로 읽어 주세요.') : '자동으로 다듬지 못해 받아 적은 글 그대로예요.' });
  }
  const nextStoryId = () => customers.reduce((m, x) => Math.max(m, ...x.stories.map(s => s.id)), 0) + 1;
  const users = [{ id: 'demo', name: '체험 담당자', role: 'admin', email: '가상 계정', created: kst(ago(500)) }, { id: '00000000-0000-4000-8000-000000000002', name: '가상 팀원', role: 'staff', email: '가상 계정 2', created: kst(ago(300)) }];
  const destroyLog = [{ code: 'DEMO-000', destroyed_on: '2026-10-01', by_name: '체험 담당자' }];
  const activity = [{ id: 2, ts: kst(ago(1)), user_name: '체험 담당자', action: '고객 조회', target: 'DEMO-001', detail: '' }, { id: 1, ts: kst(ago(3)), user_name: '체험 담당자', action: '질문 승인', target: '', detail: '2개' }];
  const logAct = (action, target = '', detail = '') => activity.unshift({ id: Date.now(), ts: kst(now()), user_name: '체험 담당자', action, target: String(target), detail });
  let bank = null;
  const bankList = async () => bank || (bank = (await catalog)[1].map((q, i) => ({ ...q, id: i + 1, era: '', sort: i + 1, active: true, stage: q.stage || null })));
  let book = { customer_id: 1, title: '내가 기억하기 전의 이야기', subtitle: '학교가 끝나면 시작되던 작은 모험', author: '가상 부모님', dedication: '엄마의 이야기를 함께 듣는 이 시간이 오래 남기를.', story_ids: [1, 2, 3, 4, 5, 6], revision: 1, parent_agreed: true, ai_agreed: false, consent_name: '가상 부모님', consent_evidence: '체험용 가상 동의 기록', consent_at: now(), share_scope: '가족 비공개', print_checks: {} }, runs = [], approved = false;
  const clone = x => JSON.parse(JSON.stringify(x));
  const meta = { customerStatus: ['신청', '동의 완료', '인터뷰 중', '원고 작성', '고객 확인', '인쇄', '배송', '보관'], planStatus: ['초안', '승인', '보냄', '답변 도착', '건너뜀'], transcriptStatus: ['녹취 도착', '정리 중', '정리 완료', '고객 확인', '확정'], storyStatus: ['초안', '고객 확인', '확정'], consentItems, today: kst(now()).slice(0, 10) };
  const catalog = Promise.all([fetch('skills.json').then(r => r.json()), fetch('questions.json').then(r => r.json()), import('./engine.mjs')]);
  // 체험용 무음 음성 (2분). 재생 위치 이동을 시험할 수 있게 길이만 있는 파일을 만든다.
  const silent = {};
  const silence = (secs = 120) => {
    if (silent[secs]) return silent[secs];
    const rate = 8000, n = rate * secs, buf = new DataView(new ArrayBuffer(44 + n));
    const str = (o, s) => [...s].forEach((ch, i) => buf.setUint8(o + i, ch.charCodeAt(0)));
    str(0, 'RIFF'); buf.setUint32(4, 36 + n, true); str(8, 'WAVEfmt '); buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true);
    buf.setUint32(24, rate, true); buf.setUint32(28, rate, true); buf.setUint16(32, 1, true); buf.setUint16(34, 8, true); str(36, 'data'); buf.setUint32(40, n, true);
    for (let i = 0; i < n; i++) buf.setUint8(44 + i, 128);
    return (silent[secs] = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
  };
  const withC = (r, x) => ({ ...r, customer_id: x.id, code: x.code, parent_name: x.parent_name, guardian_name: x.guardian_name });
  const SOURCES = ['자녀 녹음', '부모님 녹음', 'AI 전화', 'AI 대화(링크)'];

  window.MOAON_DEMO = {
    audioUrl(path) { let cl = null; customers.forEach(x => x.clips.forEach(k => { if (k.audio_path === path) cl = k; })); return silence(cl ? Math.max(1, Math.round(cl.duration_secs)) : 120); },
    async createClip(cid, meta, blob) {
      const x = byId(cid), id = Date.now(), token = 'Demo' + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
      x.clips.push({ id, customer_id: x.id, ...meta, duration_secs: Math.round(meta.duration_secs), audio_path: `${x.id}/clip-${id}.wav`, token, created_at: now(), revoked_at: null, play_count: 0, last_played_at: null, size: blob.size });
      return { id, token };
    },
    async interview(b) {
      // 체험에서는 설정이 끝난 상태를 보여 주되, 실제로 전화를 걸지는 않는다
      if (b.action === 'config') return { key: true, agent: true, phone: false, webhook: true, policy: true, telephony: 'twilio', web_ready: true, phone_ready: false };
      const x = byId(b.customer_id);
      if (!x) throw new Error('고객을 찾을 수 없습니다.');
      if (b.action === 'call') {
        if (b.confirm !== true) throw new Error('부모님께 AI 전화가 간다는 것을 미리 알렸는지 확인해 주세요.');
        if (!x.parent_phone) throw new Error("'정보' 탭에 부모님 휴대폰 번호를 입력해 주세요.");
        x.ai_sessions.unshift({ id: 'demo-' + Date.now(), customer_id: x.id, channel: 'phone', plan_ids: (b.plan_ids || []).slice(0, 3), status: '거는 중', created_at: now(), ended_at: null, duration_secs: null, failure: null, transcript_id: null, audio_pending: false });
        return { ok: true, session_id: x.ai_sessions[0].id };
      }
      if (b.action === 'fetch_audio') {
        const s = x.ai_sessions.find(s => s.id === b.session_id);
        if (!s || !s.transcript_id) throw new Error('다시 가져올 녹음이 없습니다.');
        const t = x.transcripts.find(t => t.id === s.transcript_id);
        t.audio_path = 'demo/ai-' + s.id + '.wav'; t.has_audio = true; s.audio_pending = false;
        return { ok: true };
      }
      throw new Error('알 수 없는 요청입니다.');
    },
    async agent(b) {
      if (b.action === 'loop_restart') {
        let t = null; customers.forEach(x => x.transcripts.forEach(k => { if (k.id === +b.transcript_id) t = k; }));
        if (!t) throw new Error('이 고객의 녹취를 선택해 주세요.');
        const hasRaw = !!String(t.raw || '').trim(), redo = b.redo_stt === true || !hasRaw;
        if (redo && !t.has_audio) throw new Error('글로 옮길 음성 파일이 없습니다. 원문을 직접 입력해 주세요.');
        if (redo && hasRaw && b.confirm !== true) return { need_confirm: true, message: '지금 원문을 지우고 음성을 다시 글로 옮길까요? 지운 원문은 되살릴 수 없습니다.' };
        Object.assign(t, { loop_status: '대기', loop_note: null, loop_attempts: 0 }, redo ? { raw: '', stt_status: '대기', stt_note: null } : {});
        return { ok: true };
      }
      const [skills, questions, engine] = await catalog;
      if (b.action === 'config') return { version: engine.VERSION, ai_enabled: false, key_configured: false, policy_confirmed: false, skills, questions };
      if (b.action === 'workspace') return clone({ book, runs, stories: book.story_ids.map(id => c.stories.find(s => s.id === id)).filter(Boolean), approval_current: approved, expired: false });
      if (b.action === 'run') {
        if (!book.parent_agreed) throw new Error('부모님 참여 동의를 기록해 주세요.');
        const sources = b.transcript_id ? c.transcripts.map(t => ({ id: t.id, type: 'transcript', title: t.title, body: t.raw })) : b.use_stories ? c.stories.map(s => ({ ...s, type: 'story' })) : [];
        if (b.skill !== 'interview' && !sources.length) throw new Error('작업할 자료를 선택해 주세요.');
        const r = { id: crypto.randomUUID(), customer_id: 1, skill: b.skill, mode: 'local', created_at: now(), result: engine.localRun(b.skill, sources, questions), source_refs: sources.map(s => ({ id: s.id, type: s.type })) }; runs.unshift(r); return clone({ run: r });
      }
      if (b.action === 'save_result') { if (b.target === 'clean') { c.transcripts[0].versions.unshift({ id: Date.now(), clean: b.body, created: kst(now()), editor: '체험 담당자' }); } else { c.stories.push({ id: c.stories.length + 1, title: b.title, body: b.body, status: '초안', era: '', tags: '', sensitive_note: '', updated: now() }); } return { ok: true }; }
      if (b.action === 'consent') { book = { ...book, parent_agreed: b.parent_agreed, ai_agreed: b.ai_agreed, consent_name: b.name, consent_evidence: b.evidence, share_scope: b.share_scope }; approved = false; }
      if (b.action === 'save_book') { book = { ...book, title: b.title, subtitle: b.subtitle, author: b.author, dedication: b.dedication, story_ids: b.story_ids }; approved = false; }
      if (b.action === 'approve') { if (book.story_ids.some(id => c.stories.find(s => s.id === id)?.status !== '확정')) throw new Error('이야기를 먼저 확정해 주세요.'); book = { ...book, review_name: b.name, review_evidence: b.evidence, approved_at: now() }; approved = true; }
      if (b.action === 'print_ready') { if (!approved || Object.values(b.checks).some(v => !v)) throw new Error('원고 승인과 확인 항목을 완료해 주세요.'); book = { ...book, print_checks: b.checks, print_requested_at: now() }; }
      book.revision++; return clone({ book });
    },
    async call(method, path, b = {}) {
      let m;
      if (path === '/state') return { loggedIn: true, needsSetup: false };
      if (path === '/me') return { id: 'demo', name: '체험 담당자', role: 'admin' };
      if (path === '/meta') return meta;
      if (path === '/team') return clone(users.filter(u => u.role !== 'pending'));
      if (path === '/users' && method === 'GET') return clone(users);
      if (path === '/users' && method === 'POST') { if (!b.name || !b.email) throw new Error('이름과 이메일을 넣어 주세요.'); users.push({ id: crypto.randomUUID(), name: b.name, email: b.email, role: b.role === 'admin' ? 'admin' : 'staff', created: kst(now()) }); logAct('팀원 추가', b.name); return { ok: true }; }
      if ((m = path.match(/^\/users\/([0-9a-f-]{36}|demo)$/)) && method === 'PUT') { const u = users.find(x => x.id === m[1]); if (u && b.role) u.role = b.role; return { ok: true }; }
      if (path === '/logout') { location.href = './'; return {}; }
      if (path === '/dashboard') {
        const byStatus = {}; customers.forEach(x => { byStatus[x.status] = (byStatus[x.status] || 0) + 1; });
        return { total: customers.length, byStatus, soon: [], readyToSend: customers.reduce((n, x) => n + x.plans.filter(p => p.status === '승인').length, 0), draftPlans: 1, newTranscripts: c.transcripts.filter(t => t.status === '녹취 도착').length, unassigned: 0 };
      }
      if (path === '/customers' && method === 'GET') { tick(); return clone(customers.map(x => ({ ...x, book: x.id === 1 ? book : null }))); }
      if (method === 'POST' && path === '/customers') {
        const id = Math.max(2, ...customers.map(k => k.id), ...destroyLog.map(l => +String(l.code).slice(5) || 0)) + 1, x ={ ...b, id, code: 'DEMO-' + String(id).padStart(3, '0'), status: '신청', owner_id: 'demo', owner_name: '체험 담당자', delete_after: null, consents: agreed(0), plans: [], transcripts: [], stories: [], links: [], ai_sessions: [], book: null };
        ['guardian_gender', 'parent_gender', 'guardian_birthday', 'parent_birthday'].forEach(k => { if (!x[k]) x[k] = null; });
        customers.push(x); return { id, code: x.code };
      }
      if ((m = path.match(/^\/customers\/(\d+)$/))) {
        const x = byId(m[1]); if (!x) throw new Error('고객을 찾을 수 없습니다.');
        if (method === 'GET') { tick(); return clone({ ...x, memory: memView(x.id), book: x.id === 1 ? book : x.book, transcripts: x.transcripts.map(t => ({ ...t, card: cardOf(t, x) })), ai_sessions: x.ai_sessions.map(s => ({ ...s, created: kst(s.created_at), ended: kst(s.ended_at) })) }); }
        if (method === 'PUT') { Object.entries(b).forEach(([k, v]) => { x[k] = v === '' && /gender|birthday|delete_after|delivered_at/.test(k) ? null : v; }); return { ok: true }; }
      }
      if ((m = path.match(/^\/customers\/(\d+)\/consents$/)) && method === 'PUT') { byId(m[1]).consents = b.consents.map(r => ({ ...r, agreed_on: r.agreed ? (r.agreed_on || meta.today) : null })); return { ok: true }; }
      if (path === '/questions' && method === 'GET') return clone(await bankList());
      if (path === '/questions' && method === 'POST') { const L = await bankList(); if (!String(b.text || '').trim()) throw new Error('질문 문장을 입력해 주세요.'); L.push({ id: L.reduce((n, q) => Math.max(n, q.id), 0) + 1, topic: b.topic || '', era: '', text: b.text.trim(), sort: L.length + 1, active: true, stage: b.stage ? +b.stage : null }); return { ok: true }; }
      if ((m = path.match(/^\/questions\/(\d+)$/))) {
        const L = await bankList(), q = L.find(x => x.id === +m[1]); if (!q) throw new Error('질문이 없습니다.');
        if (method === 'PUT') { ['topic', 'text'].forEach(k => { if (k in b) q[k] = b[k]; }); if ('active' in b) q.active = !!b.active; if ('stage' in b) q.stage = b.stage ? +b.stage : null; return { ok: true }; }
        if (method === 'DELETE') { if (customers.some(x => x.plans.some(p => p.question_id === q.id))) { q.active = false; return { ok: true, note: '이미 담긴 질문이라 지우지 않고 쓰지 않게 했어요.' }; } L.splice(L.indexOf(q), 1); return { ok: true }; }
      }
      if ((m = path.match(/^\/questions\/(\d+)\/move$/))) { const L = await bankList(), i = L.findIndex(x => x.id === +m[1]), j = i + (b.direction === 'up' ? -1 : 1); if (i >= 0 && j >= 0 && j < L.length) [L[i], L[j]] = [L[j], L[i]]; return { ok: true }; }
      if ((m = path.match(/^\/customers\/(\d+)\/plans\/bulk$/))) {
        const x = byId(m[1]), bank = await bankList();
        const used = new Set(x.plans.map(p => p.question_id).filter(Boolean)), week = x.plans.reduce((w, p) => Math.max(w, p.week), 0) + 1;
        const add = bank.filter(q => b.question_ids.includes(q.id) && !used.has(q.id));
        add.forEach((q, i) => x.plans.push({ id: Date.now() + i, week, question_id: q.id, text: q.text, status: '초안', stage: q.stage || null }));
        return { ok: true, count: add.length, skipped: b.question_ids.length - add.length };
      }
      if (path === '/settings' && method === 'GET') return clone(templates);
      if (path === '/settings' && method === 'PUT') { Object.keys(templates).forEach(k => { if (k in b) templates[k] = b[k]; }); return { ok: true }; }
      if (path === '/queue') {
        const live = (x, aud) => x.links.filter(l => (l.audience || 'child') === aud && !l.revoked_at && l.expires_at > now()).sort((p, q) => (p.expires_at < q.expires_at ? 1 : -1))[0] || null;
        const list = customers.map(x => ({ id: x.id, code: x.code, guardian_name: x.guardian_name, guardian_contact: x.guardian_contact, parent_name: x.parent_name, parent_phone: x.parent_phone, parent_gender: x.parent_gender,
          drafts: x.plans.filter(p => p.status === '초안'), ready: x.plans.filter(p => p.status === '승인'), links: { child: live(x, 'child'), parent: live(x, 'parent') } })).filter(x => x.drafts.length || x.ready.length);
        return clone({ templates, customers: list });
      }
      if (path === '/queue/sent') { let n = 0; customers.forEach(x => x.plans.forEach(p => { if (b.plan_ids.includes(p.id) && p.status === '승인') { p.status = '보냄'; p.sent_at = now(); n++; } })); return { ok: true, count: n }; }
      if (path === '/activity') return clone(activity);
      if (path === '/settings/memory') { if (method === 'PUT') memoryOn = !!b.enabled; return { enabled: memoryOn }; }
      if ((m = path.match(/^\/customers\/(\d+)\/memory$/))) {
        const mm = memory[m[1]] = memory[m[1]] || { customer_id: +m[1], enabled: true, summary: null, draft: null, draft_from: [], forget_note: null };
        if ('summary' in b) { mm.summary = b.summary || null; mm.confirmed_at = mm.summary ? now() : null; mm.confirmed_by = mm.summary ? 'demo' : null; }
        if ('draft' in b) { mm.draft = null; mm.draft_from = []; mm.draft_at = null; }
        if ('enabled' in b) mm.enabled = !!b.enabled;
        return { ok: true };
      }
      if (path.startsWith('/usage')) {
        const mon = back => { const d = new Date(Date.now() + 9 * 3600e3); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - back); return d.toISOString().slice(0, 7); };
        if (path === '/usage/cap') { usageCap = Math.round(+b.cap * 100) / 100; if (!(usageCap >= 1)) throw new Error('상한은 1달러에서 10,000달러 사이로 적어 주세요.'); return { ok: true, cap: usageCap }; }
        const m0 = mon(0), m1 = mon(1), m2 = mon(2);
        const rows = [
          { month: m0, customer_id: 1, kind: 'llm', calls: 42, input_tokens: 310000, output_tokens: 96000, seconds: 0, cost_usd: 4.10 },
          { month: m0, customer_id: 1, kind: 'stt', calls: 6, input_tokens: 0, output_tokens: 0, seconds: 2460, cost_usd: 1.60 },
          { month: m0, customer_id: 1, kind: 'voice', calls: 3, input_tokens: 0, output_tokens: 0, seconds: 1320, cost_usd: 7.30 },
          { month: m0, customer_id: 2, kind: 'llm', calls: 11, input_tokens: 80000, output_tokens: 21000, seconds: 0, cost_usd: 1.20 },
          { month: m0, customer_id: null, kind: 'stt', calls: 4, input_tokens: 0, output_tokens: 0, seconds: 4800, cost_usd: 3.00 },
          { month: m1, customer_id: 1, kind: 'llm', calls: 20, input_tokens: 150000, output_tokens: 40000, seconds: 0, cost_usd: 6.40 },
          { month: m2, customer_id: 1, kind: 'llm', calls: 4, input_tokens: 30000, output_tokens: 9000, seconds: 0, cost_usd: 0.90 },
        ].map(r => ({ ...r, code: (byId(r.customer_id) || {}).code || '', parent_name: (byId(r.customer_id) || {}).parent_name || '' }));
        if (path === '/usage/summary') return { spend: rows.filter(r => r.month === m0).reduce((x, r) => x + r.cost_usd, 0), cap: usageCap, cap_set: true };
        return clone({ month: m0, months: [m0, m1, m2], cap: usageCap, cap_set: true, rows });
      }
      if (path === '/today') {
        tick();
        const proposals = [], recordings = []; let running = 0;
        const week = Date.now() - 7 * 864e5, sessions = [];
        customers.forEach(x => {
          const who = { code: x.code, parent_name: x.parent_name, parent_gender: x.parent_gender, customer_id: x.id };
          x.plans.filter(p => p.status === '초안').forEach(p => { const f = x.transcripts.find(t => t.id === p.from_transcript_id); proposals.push({ ...p, ...who, source: p.source || 'staff', from: f ? { title: f.title, created: f.created } : null }); });
          x.transcripts.forEach(t => {
            const k = cardOf(t, x), v = latestOf(t);
            if (k.waiting) running++;
            if (k.action) recordings.push({ ...t, ...who, draft: v ? v.clean : '', draft_ai: !!(v && v.ai), card: k });
          });
          x.ai_sessions.filter(s => s.audio_pending || (s.safety_note && new Date(s.created_at).getTime() > week)).forEach(s => sessions.push({ ...s, ...who, created: kst(s.created_at) }));
        });
        return clone({ proposals, recordings, running, sessions });
      }
      if ((m = path.match(/^\/transcripts\/(\d+)\/to-book$/))) {
        const [t, x] = findT(m[1]), v = latestOf(t), body = String(v ? v.clean : t.raw || '').trim();
        if (!body) throw new Error("아직 글이 없어 책에 넣을 수 없어요. 먼저 '받아 적기'를 해 주세요.");
        const stage = stageOfT(t, x);
        let st = x.stories.find(s => s.transcript_id === t.id && s.booked_at); const created = !st;
        if (st && st._edited && st.body !== body && b.force !== true) return { need_confirm: true, story_id: st.id, message: '책에 넣은 뒤 이야기 글을 따로 고친 적이 있어요. 지금 녹음 글로 바꾸면 고친 내용이 사라져요. 바꿀까요?' };
        if (!st) { st = { id: nextStoryId(), title: String(t.title || '').replace(/ 외 \d+개 질문$/, '').replace(/\s*\(\d+\/\d+\)$/, ''), body, status: '확정', stage, era: stage ? STAGE_NAMES[stage] : '', tags: '', sensitive_note: '', updated: now(), transcript_id: t.id, booked_at: now() }; x.stories.push(st); }
        else Object.assign(st, { body, status: '확정', stage: stage || st.stage, updated: now(), _edited: false });
        t.status = '확정';
        if (x.id === 1 && !book.story_ids.includes(st.id)) book.story_ids = [...book.story_ids, st.id];
        approved = false; logAct('책에 넣기', t.id);
        return { story_id: st.id, status: '확정', stage, created, text_from: v ? (v.ai ? 'ai' : 'human') : 'raw', kept_edits: false };
      }
      if ((m = path.match(/^\/transcripts\/(\d+)\/retry$/))) {
        const [t] = findT(m[1]);
        if (!String(t.raw || '').trim()) Object.assign(t, { stt_status: '대기', stt_note: null }); else Object.assign(t, { loop_status: '대기', loop_note: null });
        t._since = Date.now(); return { ok: true, step: String(t.raw || '').trim() ? 3 : 2 };
      }
      if (path === '/plans/approve') { let n = 0; customers.forEach(x => x.plans.forEach(p => { const it = b.items.find(i => i.id === p.id); if (it && p.status === '초안') { p.status = '승인'; if (it.text) p.text = it.text; n++; } })); return { ok: true, count: n }; }
      if ((m = path.match(/^\/transcripts\/(\d+)\/confirm$/))) { logAct('정리본 확인', m[1]); customers.forEach(x => x.transcripts.forEach(t => { if (t.id === +m[1]) { t.versions.unshift({ id: Date.now(), clean: b.clean, created: kst(now()), editor: '체험 담당자', ai: false }); t.status = '정리 완료'; } })); return { ok: true }; }
      if (path === '/destruction') { const lim = later(30).slice(0, 10); return clone({ due: customers.filter(x => x.delete_after && x.delete_after <= lim).map(x => ({ id: x.id, code: x.code, delete_after: x.delete_after, status: x.status, overdue: x.delete_after < meta.today })), log: destroyLog }); }
      if ((m = path.match(/^\/customers\/(\d+)\/destroy$/))) {
        const x = byId(m[1]); if (!x) throw new Error('고객을 찾을 수 없습니다.');
        if (String(b.confirm || '').trim() !== x.code) throw new Error('고객 번호가 맞지 않아요. 다시 확인해 주세요.');
        customers.splice(customers.indexOf(x), 1); destroyLog.unshift({ code: x.code, destroyed_on: meta.today, by_name: '체험 담당자' }); logAct('파기', x.code); return { ok: true };
      }
      if (path === '/recordings') {
        const arrivals = [], links = [], sessions = [];
        customers.forEach(x => {
          x.transcripts.forEach(t => { const source = SOURCES.find(k => (t.audio_name || '').startsWith(k)); if (source) arrivals.push({ ...withC(t, x), source, created_at: t.created }); });
          x.links.forEach(l => links.push(withC(l, x)));
          x.ai_sessions.forEach(s => sessions.push({ ...withC(s, x), created: kst(s.created_at) }));
        });
        arrivals.sort((p, q) => (q.created > p.created ? 1 : -1));
        return clone({ arrivals, links, sessions });
      }
      if ((m = path.match(/^\/customers\/(\d+)\/links$/))) {
        const x = byId(m[1]);
        if (method === 'GET') return clone(x.links);
        const l = { id: Date.now(), audience: b.audience === 'parent' ? 'parent' : 'child', created_at: now(), expires_at: later(90), revoked_at: null, last_used_at: null, upload_count: 0 };
        x.links.unshift(l);
        return { id: l.id, url: 'https://example.invalid/r/#k=체험용-가상-링크-실제로-열리지-않습니다', expires_at: l.expires_at, audience: l.audience };
      }
      if ((m = path.match(/^\/clips\/(\d+)\/revoke$/))) { customers.forEach(x => x.clips.forEach(cl => { if (cl.id === +m[1]) cl.revoked_at = now(); })); return { ok: true }; }
      if ((m = path.match(/^\/links\/(\d+)\/revoke$/))) { customers.forEach(x => x.links.forEach(l => { if (l.id === +m[1]) l.revoked_at = now(); })); return { ok: true }; }
      if ((m = path.match(/^\/plans\/(\d+)$/)) && method === 'PUT') { customers.forEach(x => x.plans.forEach(p => { if (p.id === +m[1]) Object.assign(p, b); })); return { ok: true }; }
      if ((m = path.match(/^\/customers\/(\d+)\/plans$/)) && method === 'POST') {
        const x = byId(m[1]), q = b.question_id ? (await bankList()).find(k => k.id === +b.question_id) : null, text = String(b.text || (q && q.text) || '').trim();
        if (!text) throw new Error('질문을 고르거나 직접 입력해 주세요.');
        x.plans.push({ id: Date.now(), week: +b.week || x.plans.length + 1, question_id: q ? q.id : null, text, status: '초안', stage: q ? q.stage || null : null }); return { ok: true };
      }
      if ((m = path.match(/^\/plans\/(\d+)$/)) && method === 'DELETE') { let ok = false; customers.forEach(x => { const i = x.plans.findIndex(p => p.id === +m[1] && ['초안', '승인', '건너뜀'].includes(p.status)); if (i >= 0) { x.plans.splice(i, 1); ok = true; } }); if (!ok) throw new Error("이미 보낸 질문은 지울 수 없어요. '빼기'를 눌러 주세요."); return { ok: true }; }
      if ((m = path.match(/^\/customers\/(\d+)\/stories$/)) && method === 'POST') { const x = byId(m[1]); x.stories.push({ title: '', body: '', sensitive_note: '', era: '', tags: '', ...b, id: nextStoryId(), status: '초안', updated: now() }); approved = false; return { ok: true }; }
      if ((m = path.match(/^\/stories\/(\d+)$/))) {
        let x0 = null, st = null; customers.forEach(x => x.stories.forEach(s => { if (s.id === +m[1]) { x0 = x; st = s; } }));
        if (!st) throw new Error('이야기를 찾을 수 없어요.');
        if (method === 'PUT') { if ('body' in b && b.body !== st.body && st.booked_at) st._edited = true; Object.assign(st, b, { updated: now() }); approved = false; return { ok: true }; }
        if (method === 'DELETE') { x0.stories.splice(x0.stories.indexOf(st), 1); book.story_ids = book.story_ids.filter(id => id !== st.id); approved = false; return { ok: true }; }
      }
      if ((m = path.match(/^\/customers\/(\d+)\/transcripts$/)) && method === 'POST') {
        const x = byId(m[1]), id = Date.now(), raw = String(b.raw || '').trim();
        x.transcripts.unshift({ id, plan_id: b.plan_id || null, title: b.title || '직접 추가한 녹음', raw, status: '녹취 도착', created: kst(now()), audio_name: null, audio_path: null, has_audio: false, versions: [], stt_status: raw ? '건너뜀' : null, loop_status: null, loop_attempts: 0, marks: [] });
        x.plans.forEach(p => { if (p.id === b.plan_id && p.status === '보냄') p.status = '답변 도착'; }); return { id };
      }
      if ((m = path.match(/^\/transcripts\/(\d+)$/))) {
        const [t, x] = findT(m[1]);
        if (method === 'PUT') {
          const hadRaw = !!String(t.raw || '').trim(); Object.assign(t, b);
          // 받아 적기(after-rec 1-3): 글을 처음 채우면 '건너뜀'으로, 자동 다듬기가 켜져 있으면 ③부터 다시
          if (!hadRaw && String(b.raw || '').trim()) Object.assign(t, { stt_status: '건너뜀', stt_note: '담당자가 직접 받아 적었어요.', loop_status: '대기', _since: Date.now() });
          return { ok: true };
        }
        if (method === 'DELETE') { x.transcripts.splice(x.transcripts.indexOf(t), 1); return { ok: true }; }
      }
      if ((m = path.match(/^\/transcripts\/(\d+)\/versions$/)) && method === 'POST') { const [t] = findT(m[1]); t.versions.unshift({ id: Date.now(), clean: b.clean, created: kst(now()), editor: '체험 담당자', ai: false }); return { ok: true }; }
      if ((m = path.match(/^\/customers\/(\d+)\/export$/))) return { path: '체험에서는 파일을 만들지 않습니다' };
      throw new Error('이 기능은 실제 관리자로 로그인한 뒤 사용할 수 있습니다.');
    },
  };
}
