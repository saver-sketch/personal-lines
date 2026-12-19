(() => {
  'use strict';

  const D = window.PL_DATA || { units: [], q: [], sections: [], examWords: [], exam: { questions: 90, minutes: 135, pass: 54 } };
  const KEY = 'pl-study-v1';
  const $app = document.getElementById('app');
  const $sheet = document.getElementById('sheet');
  const TARGET = 0.75;
  // Every string placed in the page goes through esc(); the fragment parser keeps markup out of text nodes.
  const setHtml = (el, html) => el.replaceChildren(document.createRange().createContextualFragment(html));

  /* ---------- saved progress ---------- */
  const blank = () => ({
    v: 1, lang: 'ar', showAr: false, big: false, testDate: '', goal: 0,
    q: {}, read: {}, w: {}, days: {}, mocks: [], used: [], exam: null, ses: null, cards: null,
  });
  function load() {
    try {
      const r = JSON.parse(localStorage.getItem(KEY));
      if (r && r.v === 1) return Object.assign(blank(), r);
    } catch (e) { /* storage blocked: run in memory */ }
    return blank();
  }
  let S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* keep going in memory */ }
  }

  /* ---------- helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isAr = () => S.lang === 'ar';
  const side = () => (isAr() ? 'right' : 'left');
  const odir = () => (isAr() ? 'ltr' : 'rtl');
  const pad = (n) => String(n).padStart(2, '0');
  const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dnum = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pct = (x) => Math.round(x * 100);
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const clock = (sec) => {
    const s = Math.max(0, sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return (h ? h + ':' + pad(m) : String(m)) + ':' + pad(s % 60);
  };

  const Q = new Map(D.q.map((q) => [q.id, q]));
  const U = new Map(D.units.map((u) => [u.id, u]));
  const QU = new Map(D.units.map((u) => [u.id, []]));
  D.q.forEach((q) => QU.get(q.u) && QU.get(q.u).push(q));
  const secOf = (u) => D.sections.find((s) => s.id === u.sec);
  const LETTERS = ['A', 'B', 'C', 'D'];

  /* ---------- text (Arabic, English) ---------- */
  const TX = {
    appName: ['رخصة التأمين الشخصي', 'Personal Lines Exam'],
    appSub: ['اختبار كاليفورنيا • PSI', 'California • PSI'],
    today: ['اليوم', 'Today'],
    lessons: ['الدروس', 'Lessons'],
    exam: ['الاختبار', 'Exam'],
    words: ['الكلمات', 'Words'],
    readiness: ['الجاهزية للاختبار', 'Exam readiness'],
    readyLine: ['الهدف {0}% قبل يوم الاختبار', 'Goal: {0}% before test day'],
    statLine: ['أجبتِ عن {0} من {1} سؤالاً • {2}% صحيحة', '{0} of {1} questions answered • {2}% correct'],
    statNone: ['{0} سؤالاً بأسلوب الاختبار الحقيقي بانتظارك', '{0} exam-style questions are waiting'],
    streak: ['{0} أيام متتالية', '{0}-day streak'],
    startToday: ['بدء دراسة اليوم', "Start today's study"],
    contStudy: ['متابعة الدراسة', 'Continue studying'],
    moreStudy: ['جولة إضافية', 'One more round'],
    todayCount: ['اليوم: {0} من {1} سؤالاً', 'Today: {0} of {1} questions'],
    goalDone: ['أنجزتِ هدف اليوم', "Today's goal is done"],
    nextUp: ['{0} سؤالاً • {1}', '{0} questions • {1}'],
    stepOf: ['{0} من {1}', '{0} of {1}'],
    daysLeft: ['باقٍ {0} يوماً على الاختبار', '{0} days until the test'],
    dayLeft1: ['الاختبار غداً', 'The test is tomorrow'],
    dayLeft0: ['الاختبار اليوم، بالتوفيق', 'The test is today. Good luck'],
    datePast: ['مضى موعد الاختبار، حددي موعداً جديداً', 'That test date has passed. Set a new one'],
    whenTest: ['متى موعد الاختبار؟', 'When is the test?'],
    whenTestSub: ['نحسب لكِ عدد الأسئلة اليومي حسب الموعد', 'The daily goal is set from this date'],
    mistakes: ['تصحيح أخطائي', 'Fix my mistakes'],
    mistakesSub: ['{0} سؤالاً أخطأتِ فيها', '{0} questions you missed'],
    tips: ['كيف يعمل الاختبار', 'How the test works'],
    tipsSub: ['90 سؤالاً • 135 دقيقة • 54 للنجاح', '90 questions • 135 minutes • 54 to pass'],
    settings: ['الإعدادات', 'Settings'],
    listen: ['استماع', 'Listen'],
    showAr: ['الترجمة العربية', 'Arabic'],
    hideAr: ['إخفاء العربية', 'Hide Arabic'],
    next: ['التالي', 'Next'],
    prev: ['السابق', 'Previous'],
    finish: ['إنهاء', 'Finish'],
    correct: ['إجابة صحيحة', 'Correct'],
    wrong: ['إجابة خاطئة', 'Not correct'],
    rightIs: ['الإجابة الصحيحة: {0}', 'Correct answer: {0}'],
    again: ['سيعود هذا السؤال بعد قليل', 'This one will come back shortly'],
    readFirst: ['اقرئي أولاً', 'Read this first'],
    keyPoints: ['النقاط الأساسية', 'Key points'],
    startQs: ['بدء الأسئلة', 'Start the questions'],
    practiceUnit: ['تدريب على هذا الدرس', 'Practice this lesson'],
    nQuestions: ['{0} سؤالاً', '{0} questions'],
    unitWords: ['كلمات الدرس', 'Words in this lesson'],
    roundDone: ['انتهت الجولة', 'Round complete'],
    roundScore: ['إجابات صحيحة', 'correct'],
    backHome: ['العودة إلى الرئيسية', 'Back to home'],
    weight: ['{0}% من الاختبار', '{0}% of the exam'],
    realExam: ['الاختبار الحقيقي', 'The real exam'],
    realExamLine: ['90 سؤالاً • 135 دقيقة • النجاح من 54 إجابة صحيحة (60%)', '90 questions • 135 minutes • 54 correct to pass (60%)'],
    mockIntro: ['اختبار تجريبي بنفس التوزيع والوقت، بالإنجليزية فقط كما في الاختبار الحقيقي. الشرح بالعربية يظهر بعد الانتهاء.', 'A practice exam with the same mix and timing, in English only like the real one. Arabic explanations appear when you finish.'],
    startMock: ['بدء اختبار تجريبي كامل', 'Start a full practice exam'],
    startMockSub: ['{0} سؤالاً • {1} دقيقة', '{0} questions • {1} minutes'],
    contMock: ['متابعة الاختبار', 'Continue the exam'],
    contMockSub: ['السؤال {0} • الوقت المتبقي {1}', 'Question {0} • {1} left'],
    shortMock: ['اختبار قصير: 30 سؤالاً في 45 دقيقة', 'Short exam: 30 questions in 45 minutes'],
    quitMock: ['إلغاء هذا الاختبار', 'Discard this exam'],
    pastMocks: ['نتائجي السابقة', 'My past results'],
    noMocks: ['لا توجد نتائج بعد. أول اختبار تجريبي يحدد مستواكِ.', 'No results yet. Your first practice exam sets your baseline.'],
    qOf: ['السؤال {0} من {1}', 'Question {0} of {1}'],
    flag: ['علامة للمراجعة', 'Mark for review'],
    flagged: ['عليه علامة', 'Marked'],
    allQs: ['كل الأسئلة', 'All questions'],
    backToQ: ['العودة إلى السؤال', 'Back to the question'],
    finishExam: ['إنهاء الاختبار', 'Finish the exam'],
    unanswered: ['بقي {0} سؤالاً بلا إجابة. لا توجد عقوبة على التخمين، أجيبي عن كل الأسئلة.', '{0} questions have no answer. Guessing costs nothing, so answer every question.'],
    sureFinish: ['إنهاء الاختبار الآن؟', 'Finish the exam now?'],
    keepGoing: ['متابعة الاختبار', 'Keep going'],
    passed: ['ناجحة', 'PASS'],
    failed: ['لم تنجحي بعد', 'Not yet'],
    passMark: ['علامة النجاح {0} من {1}', 'Pass mark: {0} of {1}'],
    bySection: ['حسب قسم الاختبار', 'By exam section'],
    weakest: ['أضعف الدروس في هذا الاختبار', 'Weakest lessons in this exam'],
    reviewMiss: ['مراجعة أخطائي ({0})', 'Review my mistakes ({0})'],
    timeUsed: ['الوقت المستخدم {0}', 'Time used: {0}'],
    wordsLearned: ['{0} من {1} كلمة محفوظة', '{0} of {1} words learned'],
    studyWords: ['دراسة {0} كلمة', 'Study {0} words'],
    search: ['ابحثي عن كلمة', 'Search for a word'],
    showAll: ['عرض كل الكلمات', 'Show every word'],
    tapFlip: ['اضغطي لرؤية المعنى', 'Tap to see the meaning'],
    knew: ['عرفتها', 'I knew it'],
    didnt: ['لم أعرفها', "I didn't know it"],
    cardsDone: ['أحسنتِ، انتهت الكلمات', 'Well done, words finished'],
    testDate: ['موعد الاختبار', 'Test date'],
    dailyGoal: ['الهدف اليومي', 'Daily goal'],
    auto: ['تلقائي حسب الموعد', 'Automatic from the test date'],
    perDay: ['{0} سؤالاً في اليوم', '{0} questions a day'],
    bigText: ['خط أكبر', 'Larger text'],
    alwaysAr: ['إظهار العربية دائماً مع السؤال', 'Always show Arabic with the question'],
    alwaysArSub: ['الأفضل: حاولي بالإنجليزية أولاً', 'Better: try in English first'],
    language: ['لغة التطبيق', 'App language'],
    reset: ['مسح كل التقدم والبدء من جديد', 'Erase all progress and start over'],
    resetSure: ['سيُمسح كل تقدمكِ. هل أنتِ متأكدة؟', 'All your progress will be erased. Are you sure?'],
    yesReset: ['نعم، امسحي', 'Yes, erase'],
    cancel: ['إلغاء', 'Cancel'],
    close: ['إغلاق', 'Close'],
    empty: ['المحتوى قيد التحميل. حدّثي الصفحة بعد قليل.', 'Content is still loading. Refresh in a moment.'],
    source: ['الأسئلة مبنية على المنهج الرسمي لولاية كاليفورنيا لهذا الاختبار', "Questions follow California's official outline for this exam"],
    install: ['وضع التطبيق على الشاشة الرئيسية', 'Put this app on your home screen'],
    installSub: ['يفتح بضغطة واحدة ويعمل بدون إنترنت', 'Opens with one tap and works offline'],
    installIos: ['على iPhone: افتحي هذه الصفحة في Safari، اضغطي زر المشاركة (المربع مع السهم)، ثم «إضافة إلى الشاشة الرئيسية».', 'On iPhone: open this page in Safari, tap the Share button (the square with an arrow), then "Add to Home Screen".'],
    installAndroid: ['على Android: في Chrome اضغطي النقاط الثلاث ثم «إضافة إلى الشاشة الرئيسية».', 'On Android: in Chrome tap the three dots, then "Add to Home screen".'],
    installNote: ['بعد الإضافة، افتحي التطبيق دائماً من الأيقونة حتى يبقى تقدمكِ محفوظاً في مكان واحد.', 'After adding it, always open the app from the icon so your progress stays in one place.'],
  };
  const t = (k, ...a) => {
    const e = TX[k];
    let s = e ? e[isAr() ? 0 : 1] : k;
    a.forEach((v, i) => { s = s.replace('{' + i + '}', v); });
    return s;
  };
  const uName = (u) => (isAr() ? u.ar : u.en);
  const uOther = (u) => (isAr() ? u.en : u.ar);
  const sName = (s) => (isAr() ? s.ar : s.en);

  const TIPS = [
    ['الاختبار 90 سؤالاً في 135 دقيقة. تنجحين بـ 54 إجابة صحيحة (60%).', 'The exam has 90 questions in 135 minutes. You pass with 54 correct (60%).'],
    ['قد تظهر حتى 10 أسئلة تجريبية إضافية لا تُحسب في النتيجة. لا يمكن تمييزها، فأجيبي عن كل سؤال بجدية.', 'Up to 10 extra trial questions may appear. They do not count, but you cannot tell which they are, so answer every question seriously.'],
    ['لا توجد عقوبة على الإجابة الخاطئة. لا تتركي أي سؤال فارغاً.', 'A wrong answer costs nothing. Never leave a question blank.'],
    ['لديكِ نحو دقيقة ونصف لكل سؤال. إذا تعثرتِ: اختاري أفضل تخمين، ضعي علامة، وانتقلي.', 'You have about 90 seconds a question. If stuck: pick your best guess, mark it, move on.'],
    ['اقرئي آخر جملة في السؤال أولاً: هي التي تخبركِ بالمطلوب.', 'Read the last sentence of the question first: it tells you what is being asked.'],
    ['الكلمتان EXCEPT و NOT بالأحرف الكبيرة تعنيان: ثلاثة خيارات صحيحة والمطلوب هو الخاطئ.', 'EXCEPT and NOT in capital letters mean: three options are true, and you want the false one.'],
    ['احذفي خيارين خاطئين بوضوح، ثم اختاري بين الاثنين الباقيين.', 'Cross out two clearly wrong options, then choose between the two left.'],
    ['65% من الاختبار عن تأمين المنازل والسيارات. امنحي هذه الدروس أكثر وقتكِ.', '65% of the exam is home and auto insurance. Give those lessons most of your time.'],
    ['الاختبار بالإنجليزية فقط. لا قاموس ولا هاتف. يعطونكِ ورقاً وقلماً للحساب.', 'The exam is in English only. No dictionary, no phone. They give you scratch paper and a pencil.'],
    ['احضري قبل الموعد بـ 30 دقيقة مع هوية حكومية سارية فيها صورة وتوقيع، والاسم مطابق للتسجيل.', 'Arrive 30 minutes early with a valid government photo ID with signature; the name must match your registration.'],
    ['الشرح التعليمي قبل الاختبار (حتى 15 دقيقة) لا يُحسب من وقتكِ. استعمليه لتهدئي وتتعرفي على الشاشة.', 'The tutorial before the exam (up to 15 minutes) does not use your exam time. Use it to settle in and learn the screen.'],
    ['النتيجة تظهر على الشاشة فور الانتهاء.', 'Your result shows on the screen as soon as you finish.'],
  ];

  /* ---------- learning engine ---------- */
  const GAP = [0, 1, 3, 7, 16];
  const MAST = [0, 0.5, 0.8, 0.95, 1];
  const mast = (id) => { const r = S.q[id]; return r ? MAST[r.b] : 0; };

  function grade(id, ok) {
    const n = dnum();
    const r = S.q[id] || (S.q[id] = { b: 0, n: 0, c: 0, d: n, l: 0 });
    const first = r.n === 0;
    r.n++;
    if (ok) { r.c++; r.b = first ? 2 : Math.min(4, r.b + 1); } else { r.b = 0; }
    r.l = ok ? 1 : 0;
    r.d = n + GAP[r.b];
    r.t = Date.now();
    const k = dkey();
    const day = S.days[k] || (S.days[k] = { n: 0, c: 0 });
    day.n++;
    if (ok) day.c++;
  }

  function readiness() {
    let tot = 0;
    let ws = 0;
    for (const s of D.sections) {
      const qs = D.q.filter((q) => U.get(q.u).sec === s.id);
      if (!qs.length) continue;
      tot += s.w * (qs.reduce((a, q) => a + mast(q.id), 0) / qs.length);
      ws += s.w;
    }
    return ws ? tot / ws : 0;
  }
  function totals() {
    let seen = 0;
    let n = 0;
    let c = 0;
    for (const id in S.q) { if (Q.has(id)) { seen++; n += S.q[id].n; c += S.q[id].c; } }
    return { seen, acc: n ? c / n : 0 };
  }
  function streak() {
    let k = 0;
    const d = new Date();
    if (!(S.days[dkey(d)] && S.days[dkey(d)].n)) d.setDate(d.getDate() - 1);
    while (S.days[dkey(d)] && S.days[dkey(d)].n) { k++; d.setDate(d.getDate() - 1); }
    return k;
  }
  function daysLeft() {
    if (!S.testDate) return null;
    const p = S.testDate.split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return null;
    return dnum(new Date(p[0], p[1] - 1, p[2])) - dnum();
  }
  const doneToday = () => (S.days[dkey()] ? S.days[dkey()].n : 0);
  function autoGoal() {
    const dl = daysLeft();
    if (dl === null || dl < 0) return 40;
    const unseen = D.q.filter((q) => !S.q[q.id]).length;
    const per = Math.ceil(unseen / Math.max(1, dl - 1)) + 10;
    return clamp(Math.ceil(per / 10) * 10, 30, 120);
  }
  const goalToday = () => S.goal || autoGoal();
  function dueIds() {
    const n = dnum();
    return D.q.filter((q) => { const r = S.q[q.id]; return r && r.b < 4 && r.d <= n; })
      .sort((a, b) => S.q[a.id].b - S.q[b.id].b || S.q[a.id].d - S.q[b.id].d)
      .map((q) => q.id);
  }
  const missedIds = () => D.q.filter((q) => S.q[q.id] && S.q[q.id].b === 0)
    .sort((a, b) => (S.q[b.id].t || 0) - (S.q[a.id].t || 0)).map((q) => q.id);
  function unitStat(id) {
    const qs = QU.get(id) || [];
    let seen = 0;
    let m = 0;
    qs.forEach((q) => { if (S.q[q.id]) seen++; m += mast(q.id); });
    return { n: qs.length, seen, m: qs.length ? m / qs.length : 0 };
  }
  const nextUnit = () => D.units.find((u) => QU.get(u.id).some((q) => !S.q[q.id]));
  const roundSize = () => { const left = goalToday() - doneToday(); return left > 0 ? clamp(left, 10, 20) : 15; };

  /* ---------- study sessions ---------- */
  function buildToday() {
    const size = roundSize();
    const due = dueIds();
    const rev = shuffle(due.slice(0, Math.ceil(size * 0.4)));
    const steps = rev.map((id) => ({ t: 'q', id }));
    let room = size - rev.length;
    let added = 0;
    for (const u of D.units) {
      // one new lesson per round; open a second only when the first had just a few questions left
      if (room <= 0 || added >= 6) break;
      const fresh = QU.get(u.id).filter((q) => !S.q[q.id]).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
      if (!fresh.length) continue;
      if (!S.read[u.id]) steps.push({ t: 'l', u: u.id });
      fresh.slice(0, room).forEach((q) => steps.push({ t: 'q', id: q.id }));
      added += Math.min(room, fresh.length);
      room -= Math.min(room, fresh.length);
    }
    if (added) room = 0;
    if (room > 0) {
      const have = new Set(steps.filter((s) => s.t === 'q').map((s) => s.id));
      const more = due.filter((id) => !have.has(id));
      const rest = D.q.map((q) => q.id).filter((id) => !have.has(id) && !more.includes(id)).sort((a, b) => mast(a) - mast(b));
      more.concat(shuffle(rest.slice(0, 60))).slice(0, room).forEach((id) => steps.push({ t: 'q', id }));
    }
    return { kind: 'today', steps, i: 0, ok: 0, n: 0 };
  }
  function buildUnit(uid) {
    const rank = (q) => { const r = S.q[q.id]; return !r ? 0 : r.b === 0 ? 1 : 2 + r.b; };
    const qs = QU.get(uid).slice().sort((a, b) => rank(a) - rank(b) || a.d - b.d || (a.id < b.id ? -1 : 1)).slice(0, 15);
    return { kind: 'unit', u: uid, steps: qs.map((q) => ({ t: 'q', id: q.id })), i: 0, ok: 0, n: 0 };
  }
  const buildList = (ids, kind) => ({ kind, steps: ids.slice(0, 25).map((id) => ({ t: 'q', id })), i: 0, ok: 0, n: 0 });

  function startSession(ses) {
    if (!ses.steps.length) return;
    S.ses = ses;
    save();
    go('study');
  }

  /* ---------- practice exam ---------- */
  function startExam(kind) {
    const total = Math.min(kind === 'full' ? D.exam.questions : 30, D.q.length);
    const used = new Set(S.used);
    let ids = [];
    const wsum = D.sections.reduce((a, s) => a + s.n, 0);
    D.sections.forEach((s) => {
      const pool = D.q.filter((q) => U.get(q.u).sec === s.id).map((q) => q.id);
      const want = Math.max(pool.length ? 1 : 0, Math.round((s.n / wsum) * total));
      const fresh = shuffle(pool.filter((id) => !used.has(id)));
      const old = shuffle(pool.filter((id) => used.has(id)));
      ids = ids.concat(fresh.concat(old).slice(0, want));
    });
    if (ids.length > total) ids = ids.slice(0, total);
    if (ids.length < total) {
      const have = new Set(ids);
      ids = ids.concat(shuffle(D.q.map((q) => q.id).filter((id) => !have.has(id))).slice(0, total - ids.length));
    }
    ids = shuffle(ids);
    const ord = {};
    ids.forEach((id) => { ord[id] = shuffle([0, 1, 2, 3]); });
    const secs = Math.round((D.exam.minutes * 60 * ids.length) / D.exam.questions);
    S.exam = { kind, ids, ord, ans: {}, flag: {}, i: 0, left: secs, total: secs, grid: false };
    save();
    go('run');
  }
  // drop questions that no longer exist after a content update
  const cleanExam = (ex) => { ex.ids = ex.ids.filter((id) => Q.has(id)); ex.i = clamp(ex.i, 0, Math.max(0, ex.ids.length - 1)); };
  function finishExam() {
    const ex = S.exam;
    if (!ex) return;
    cleanExam(ex);
    const sec = {};
    const units = {};
    const wrong = [];
    let c = 0;
    ex.ids.forEach((id) => {
      const q = Q.get(id);
      const u = U.get(q.u);
      const picked = ex.ans[id];
      const ok = picked !== undefined && ex.ord[id][picked] === q.a;
      (sec[u.sec] = sec[u.sec] || [0, 0])[1]++;
      (units[u.id] = units[u.id] || [0, 0])[1]++;
      if (ok) { c++; sec[u.sec][0]++; units[u.id][0]++; } else wrong.push(id);
      if (picked !== undefined) grade(id, ok);
    });
    const n = ex.ids.length;
    S.mocks.push({ t: Date.now(), kind: ex.kind, n, c, need: Math.ceil(n * 0.6), sec, units, wrong, secs: ex.total - ex.left });
    S.used = Array.from(new Set(S.used.concat(ex.ids))).slice(-400);
    S.exam = null;
    save();
    hideSheet();
    go('result/' + (S.mocks.length - 1));
  }

  /* ---------- words ---------- */
  const WORDS = [];
  D.examWords.forEach((g, i) => WORDS.push({ k: 'x:' + i, g, u: null }));
  const seenTerm = new Set(D.examWords.map((g) => g.t.toLowerCase()));
  D.units.forEach((u) => u.gloss.forEach((g, i) => {
    const key = g.t.toLowerCase();
    if (seenTerm.has(key)) return;
    seenTerm.add(key);
    WORDS.push({ k: u.id + ':' + i, g, u: u.id });
  }));
  const WK = new Map(WORDS.map((w) => [w.k, w]));
  const wordsLearned = () => WORDS.filter((w) => S.w[w.k] && S.w[w.k].b >= 2).length;
  function buildCards() {
    const n = dnum();
    const due = WORDS.filter((w) => S.w[w.k] && S.w[w.k].b < 4 && S.w[w.k].d <= n).sort((a, b) => S.w[a.k].b - S.w[b.k].b);
    const open = new Set(D.units.filter((u) => S.read[u.id] || unitStat(u.id).seen).map((u) => u.id));
    const first = nextUnit();
    if (first) open.add(first.id);
    let fresh = WORDS.filter((w) => !S.w[w.k] && (w.u === null || open.has(w.u)));
    if (fresh.length < 12) fresh = fresh.concat(WORDS.filter((w) => !S.w[w.k] && !fresh.includes(w)));
    const chosen = due.slice(0, 6).concat(fresh).slice(0, 12);
    return { ks: chosen.map((w) => w.k), i: 0, flip: false, ok: 0 };
  }
  function gradeWord(k, ok) {
    const n = dnum();
    const r = S.w[k] || (S.w[k] = { b: 0, d: n });
    r.b = ok ? Math.min(4, Math.max(2, r.b + 1)) : 0;
    r.d = n + GAP[r.b];
  }

  /* glossary terms are tappable inside English question text */
  const TERMS = new Map();
  WORDS.forEach((w) => w.g.t.split(/\s*\/\s*/).forEach((v) => {
    const k = v.replace(/\(.*?\)/g, '').trim().toLowerCase();
    if (k.length >= 4 && !/\d/.test(k) && !TERMS.has(k)) TERMS.set(k, w.g);
  }));
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const TERM_RE = TERMS.size
    ? new RegExp('(^|[^A-Za-z])(' + Array.from(TERMS.keys()).sort((a, b) => b.length - a.length).map(reEsc).join('|') + ')(?![A-Za-z])', 'gi')
    : null;
  function linkTerms(text) {
    if (!TERM_RE) return esc(text);
    const used = new Set();
    let out = '';
    let last = 0;
    for (const m of text.matchAll(TERM_RE)) {
      const k = m[2].toLowerCase();
      const start = m.index + m[1].length;
      if (used.has(k)) continue;
      used.add(k);
      out += esc(text.slice(last, start)) + `<button class="term" data-a="term" data-k="${esc(k)}">${esc(m[2])}</button>`;
      last = start + m[2].length;
    }
    return out + esc(text.slice(last));
  }

  /* ---------- speech ---------- */
  const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  function speak(text) {
    if (!canSpeak) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.85;
      window.speechSynthesis.speak(u);
    } catch (e) { /* no voice available */ }
  }
  const hush = () => { if (canSpeak) { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } } };

  const standalone = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

  /* ---------- routing ---------- */
  function parse() {
    const h = location.hash.replace(/^#\/?/, '');
    const i = h.indexOf('/');
    return { name: (i < 0 ? h : h.slice(0, i)) || 'home', p: i < 0 ? '' : h.slice(i + 1) };
  }
  let route = parse();
  let wordQuery = '';
  let wordsAll = false;
  function go(to) {
    if (location.hash === '#/' + to) { route = parse(); render(); window.scrollTo(0, 0); } else location.hash = '#/' + to;
  }
  window.addEventListener('hashchange', () => { route = parse(); hush(); hideSheet(); render(); window.scrollTo(0, 0); });

  /* ---------- small view pieces ---------- */
  const ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 21V5"/><path d="M9 8h6"/></svg>',
    exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2"/><path d="M9 2h6"/></svg>',
    words: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18l5-12 5 12"/><path d="M5 14h6"/><path d="M15 12h6"/><path d="M18 9v9"/></svg>',
  };
  const bar = (v, cls = '', mark = null) =>
    `<div class="bar ${cls}"><i style="width:${clamp(pct(v), 0, 100)}%"></i>${mark === null ? '' : `<b style="left:calc(${pct(mark)}% - 1px)"></b>`}</div>`;
  const pair = (a, b) => `<div class="small" style="display:flex;justify-content:space-between;gap:12px;font-weight:650"><span>${a}</span><span dir="ltr">${b}</span></div>`;
  function navBar(on) {
    const tab = (id, to, label) => `<button data-a="go" data-to="${to}" class="${on === id ? 'on' : ''}">${ICON[id]}<span>${label}</span></button>`;
    return `<nav class="nav"><div>${tab('home', 'home', t('today'))}${tab('book', 'lessons', t('lessons'))}${tab('exam', 'exam', t('exam'))}${tab('words', 'words', t('words'))}</div></nav>`;
  }
  const top = (title, sub, back) => `<div class="top">${back ? `<button class="icon-btn" data-a="go" data-to="${back}" aria-label="${t('close')}">${isAr() ? '→' : '←'}</button>` : ''}<h1>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</h1><button class="chip" data-a="lang">${isAr() ? 'English' : 'العربية'}</button></div>`;
  const todayCard = () => {
    const done = doneToday();
    const goal = goalToday();
    return `<div class="card" style="padding:14px 18px">${pair(done >= goal ? t('goalDone') : t('todayCount', done, goal), `${Math.min(done, goal)} / ${goal}`)}${bar(goal ? done / goal : 0, 'thin ok')}</div>`;
  };

  /* ---------- views ---------- */
  function vHome() {
    if (!D.q.length) return `<div class="wrap">${top(t('appName'), t('appSub'))}<div class="card">${t('empty')}</div></div>`;
    const r = readiness();
    const tt = totals();
    const dl = daysLeft();
    const done = doneToday();
    const ses = S.ses && S.ses.i < S.ses.steps.length ? S.ses : null;
    const nu = nextUnit();
    const st = streak();
    let dayLine = '';
    if (dl !== null) dayLine = dl > 1 ? t('daysLeft', dl) : dl === 1 ? t('dayLeft1') : dl === 0 ? t('dayLeft0') : t('datePast');
    let label = t('startToday');
    let sub = nu ? t('nextUp', roundSize(), uName(nu)) : '';
    if (ses) {
      label = t('contStudy');
      sub = t('stepOf', ses.i + 1, ses.steps.length);
    } else if (done >= goalToday()) {
      label = t('moreStudy');
    }
    const miss = missedIds().length;
    const statLine = tt.seen ? t('statLine', tt.seen, D.q.length, pct(tt.acc)) : t('statNone', D.q.length);
    return `<div class="wrap">
      ${top(t('appName'), dayLine || t('appSub'))}
      ${S.testDate ? '' : `<div class="card"><label class="field" style="margin:0"><span>${t('whenTest')}</span><input type="date" data-c="date" min="${dkey()}"><span class="muted small" style="font-weight:400;margin-top:6px">${t('whenTestSub')}</span></label></div>`}
      <div class="card hero">
        <div class="label">${t('readiness')}</div>
        <div class="num">${pct(r)}<small>%</small></div>
        ${bar(r, '', TARGET)}
        <div class="line">${t('readyLine', pct(TARGET))}</div>
        <div class="line" style="margin-top:6px">${statLine}${st > 1 ? ' • ' + t('streak', st) : ''}</div>
      </div>
      <button class="primary" data-a="today">${label}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</button>
      <div style="height:14px"></div>
      ${todayCard()}
      <div class="rows">
        ${miss ? `<button class="row" data-a="mistakes"><span class="grow"><span class="t1">${t('mistakes')}</span><span class="t2">${t('mistakesSub', miss)}</span></span><span class="badge no">${miss}</span></button>` : ''}
        <button class="row" data-a="go" data-to="tips"><span class="grow"><span class="t1">${t('tips')}</span><span class="t2">${t('tipsSub')}</span></span><span class="chev">›</span></button>
        ${standalone ? '' : `<button class="row" data-a="install"><span class="grow"><span class="t1">${t('install')}</span><span class="t2">${t('installSub')}</span></span><span class="chev">›</span></button>`}
        <button class="row" data-a="go" data-to="settings"><span class="grow"><span class="t1">${t('settings')}</span></span><span class="chev">›</span></button>
      </div>
      <p class="muted small center">${t('source')}</p>
    </div>${navBar('home')}`;
  }

  function vLessons() {
    let h = `<div class="wrap">${top(t('lessons'), '')}`;
    for (const s of D.sections) {
      const us = D.units.filter((u) => u.sec === s.id);
      if (!us.length) continue;
      h += `<div class="sect"><span>${esc(sName(s))}</span><span>${t('weight', s.w)}</span></div><div class="rows">`;
      for (const u of us) {
        const st = unitStat(u.id);
        h += `<button class="row" data-a="go" data-to="unit/${u.id}"><span class="grow"><span class="t1">${esc(uName(u))}</span><span class="t2" dir="${odir()}" style="text-align:${side()}">${esc(uOther(u))}</span>${bar(st.m, 'thin')}</span><span class="end" dir="ltr">${st.seen} / ${st.n}</span></button>`;
      }
      h += '</div>';
    }
    return h + `</div>${navBar('book')}`;
  }

  const pointsHtml = (u) => u.points.map((p, i) => `<div class="pt"><div class="en" dir="ltr" lang="en"><span class="n">${i + 1}</span>${esc(p.en)}</div><div class="ar" dir="rtl" lang="ar">${esc(p.ar)}</div></div>`).join('');

  function vUnit(id) {
    const u = U.get(id);
    if (!u) return vLessons();
    const st = unitStat(id);
    if (!S.read[id]) { S.read[id] = Date.now(); save(); }
    const gl = u.gloss.map((g) => `<div class="gl"><div class="w"><b>${esc(g.t)}</b><span dir="rtl" lang="ar">${esc(g.ar)}</span></div><div class="d" dir="ltr" lang="en" style="text-align:left">${esc(g.de)}</div><div class="d" dir="rtl" lang="ar" style="text-align:right">${esc(g.da)}</div></div>`).join('');
    return `<div class="wrap">
      ${top(uName(u), uOther(u), 'lessons')}
      <div class="card" style="padding:14px 18px">${pair(esc(sName(secOf(u))), `${st.seen} / ${st.n}`)}${bar(st.m, 'thin')}</div>
      <button class="primary" data-a="unit" data-u="${id}">${t('practiceUnit')}<span class="sub">${t('nQuestions', Math.min(15, st.n))}</span></button>
      <div class="sect"><span>${t('keyPoints')}</span></div>
      <div class="card">${pointsHtml(u)}</div>
      <div class="sect"><span>${t('unitWords')}</span></div>
      <div class="card">${gl}</div>
    </div>${navBar('book')}`;
  }

  function optionsHtml(q, ord, o) {
    return `<div class="opts">${ord.map((oi, pos) => {
      let cls = 'opt';
      if (o.reveal) {
        if (oi === q.a) cls += ' right';
        else if (o.picked === pos) cls += ' wrong';
      } else if (o.picked === pos) cls += ' sel';
      return `<button class="${cls}" data-a="${o.action}" data-pos="${pos}" ${o.lock ? 'disabled' : ''}><span class="L">${LETTERS[pos]}</span><span class="otxt"><span class="oen" dir="ltr" lang="en">${esc(q.o[oi])}</span>${o.showAr ? `<span class="oar" dir="rtl" lang="ar">${esc(q.oa[oi])}</span>` : ''}</span></button>`;
    }).join('')}</div>`;
  }

  function vStudy() {
    const ses = S.ses;
    if (!ses) return vHome();
    const total = ses.steps.length;
    const head = `<div class="prog"><button class="icon-btn" data-a="go" data-to="home" aria-label="${t('close')}">✕</button>${bar(total ? ses.i / total : 1, 'ok')}<span class="count">${Math.min(ses.i + 1, total)} / ${total}</span></div>`;
    if (ses.i >= total) {
      const more = ses.kind === 'today' && doneToday() < goalToday();
      const good = ses.n && ses.ok / ses.n >= 0.6;
      return `<div class="wrap focus">
        <div class="card hero" style="margin-top:24px">
          <div class="label">${t('roundDone')}</div>
          <div class="num">${ses.ok}<small> / ${ses.n}</small></div>
          ${bar(ses.n ? ses.ok / ses.n : 0, good ? 'ok' : 'no')}
          <div class="line">${t('roundScore')}</div>
        </div>
        ${todayCard()}
        <div class="stack">
          ${more ? `<button class="primary" data-a="today" data-fresh="1">${t('startToday')}</button><button class="quiet" data-a="endses">${t('backHome')}</button>` : `<button class="primary" data-a="endses">${t('backHome')}</button><button class="quiet" data-a="today" data-fresh="1">${t('moreStudy')}</button>`}
        </div>
      </div>`;
    }
    const step = ses.steps[ses.i];
    if (step.t === 'l') {
      const u = U.get(step.u);
      if (!u) { ses.i++; save(); return vStudy(); }
      return `<div class="wrap focus">${head}
        <div class="qmeta"><span class="badge gold">${t('readFirst')}</span></div>
        <h1 style="font-size:1.3rem">${esc(uName(u))}</h1><p class="muted" dir="${odir()}" style="text-align:${side()}">${esc(uOther(u))}</p>
        <div class="card" style="margin-top:14px">${pointsHtml(u)}</div>
        <div class="sticky"><button class="primary" data-a="lessonok">${t('startQs')}</button></div>
      </div>`;
    }
    const q = Q.get(step.id);
    if (!q) { ses.i++; save(); return vStudy(); }
    if (!step.ord) { step.ord = shuffle([0, 1, 2, 3]); save(); }
    const u = U.get(q.u);
    const answered = step.pick !== undefined;
    const showAr = S.showAr || step.ar || answered;
    const ok = answered && step.ord[step.pick] === q.a;
    let fb = '';
    if (answered) {
      fb = `<div class="fb ${ok ? 'ok' : 'no'}">
        <div class="verdict">${ok ? '✓ ' + t('correct') : '✗ ' + t('wrong') + ' • ' + t('rightIs', LETTERS[step.ord.indexOf(q.a)])}</div>
        <div class="xen" dir="ltr" lang="en">${esc(q.x)}</div>
        <div class="xar" dir="rtl" lang="ar">${esc(q.xa)}</div>
        ${!ok && !step.re ? `<div class="small muted" style="margin-top:8px">${t('again')}</div>` : ''}
      </div>
      <div class="sticky"><button class="primary" data-a="next">${ses.i + 1 >= total ? t('finish') : t('next')}</button></div>`;
    }
    return `<div class="wrap focus">${head}
      <div class="qmeta"><span>${esc(uName(u))}</span></div>
      <div class="qtext" dir="ltr" lang="en">${linkTerms(q.q)}</div>
      ${showAr ? `<div class="qar" dir="rtl" lang="ar">${esc(q.qa)}</div>` : ''}
      <div class="tools">
        ${canSpeak ? `<button class="tool" data-a="say">🔊 ${t('listen')}</button>` : ''}
        ${answered || S.showAr ? '' : `<button class="tool ${step.ar ? 'on' : ''}" data-a="ar">${step.ar ? t('hideAr') : 'ع ' + t('showAr')}</button>`}
      </div>
      ${optionsHtml(q, step.ord, { picked: step.pick, reveal: answered, showAr, lock: answered, action: 'pick' })}
      ${fb}
    </div>`;
  }

  const dateText = (ms, long) => new Date(ms).toLocaleDateString(isAr() ? 'ar' : 'en-US', { month: long ? 'long' : 'short', day: 'numeric' });

  function vExam() {
    const ex = S.exam;
    const past = S.mocks.map((m, idx) => {
      const pass = m.c >= m.need;
      return `<button class="row" data-a="go" data-to="result/${idx}"><span class="grow"><span class="t1" dir="ltr" style="text-align:${side()}">${m.c} / ${m.n}</span><span class="t2">${dateText(m.t)}</span>${bar(m.c / m.n, 'thin ' + (pass ? 'ok' : 'no'), 0.6)}</span><span class="badge ${pass ? 'ok' : 'no'}">${pass ? t('passed') : t('failed')}</span></button>`;
    }).reverse().join('');
    const n = Math.min(D.exam.questions, D.q.length);
    const mins = Math.round((D.exam.minutes * n) / D.exam.questions);
    return `<div class="wrap">${top(t('exam'), '')}
      <div class="card"><h2>${t('realExam')}</h2><p>${t('realExamLine')}</p><p class="muted small" style="margin-top:8px">${t('mockIntro')}</p></div>
      ${ex
        ? `<button class="primary" data-a="go" data-to="run">${t('contMock')}<span class="sub">${t('contMockSub', ex.i + 1, clock(ex.left))}</span></button><div class="center"><button class="linkish" data-a="quitmock">${t('quitMock')}</button></div>`
        : `<button class="primary" data-a="mock" data-kind="full" ${D.q.length < 30 ? 'disabled' : ''}>${t('startMock')}<span class="sub">${t('startMockSub', n, mins)}</span></button><div class="center"><button class="linkish" data-a="mock" data-kind="short">${t('shortMock')}</button></div>`}
      <div class="sect"><span>${t('pastMocks')}</span></div>
      ${past ? `<div class="rows">${past}</div>` : `<div class="card muted">${t('noMocks')}</div>`}
    </div>${navBar('exam')}`;
  }

  function vRun() {
    const ex = S.exam;
    if (!ex) return vExam();
    cleanExam(ex);
    if (!ex.ids.length) { S.exam = null; save(); return vExam(); }
    const n = ex.ids.length;
    const answered = Object.keys(ex.ans).length;
    const timer = `<span class="timer ${ex.left < 300 ? 'low' : ''}" id="timer">${clock(ex.left)}</span>`;
    if (ex.grid) {
      const cells = ex.ids.map((id, i) => `<button class="cell ${ex.ans[id] !== undefined ? 'done' : ''} ${i === ex.i ? 'cur' : ''} ${ex.flag[id] ? 'flag' : ''}" data-a="jump" data-i="${i}">${i + 1}</button>`).join('');
      return `<div class="wrap focus">
        <div class="examtop"><b>${answered} / ${n}</b>${timer}</div>
        <div class="card"><div class="grid">${cells}</div></div>
        <div class="stack"><button class="quiet" data-a="grid">${t('backToQ')}</button><button class="primary" data-a="askfinish">${t('finishExam')}</button></div>
      </div>`;
    }
    const id = ex.ids[ex.i];
    const q = Q.get(id);
    return `<div class="wrap focus">
      <div class="examtop"><b dir="${isAr() ? 'rtl' : 'ltr'}">${t('qOf', ex.i + 1, n)}</b>${timer}</div>
      ${bar(answered / n, 'thin')}
      <div class="qtext" dir="ltr" lang="en" style="margin-top:16px">${esc(q.q)}</div>
      ${optionsHtml(q, ex.ord[id], { picked: ex.ans[id], reveal: false, showAr: false, lock: false, action: 'xpick' })}
      <div class="tools"><button class="tool ${ex.flag[id] ? 'on' : ''}" data-a="xflag">⚑ ${ex.flag[id] ? t('flagged') : t('flag')}</button><button class="tool" data-a="grid">▦ ${t('allQs')}</button></div>
      <div class="two" style="margin-top:12px" dir="ltr">
        <button class="quiet" data-a="xprev" ${ex.i === 0 ? 'disabled' : ''}>← ${t('prev')}</button>
        ${ex.i + 1 < n ? `<button class="primary" data-a="xnext">${t('next')} →</button>` : `<button class="primary" data-a="grid">${t('allQs')}</button>`}
      </div>
    </div>`;
  }

  function vResult(p) {
    const m = S.mocks[Number(p)];
    if (!m) return vExam();
    const pass = m.c >= m.need;
    const secRows = D.sections.filter((s) => m.sec[s.id]).map((s) => {
      const c = m.sec[s.id][0];
      const n = m.sec[s.id][1];
      return `<div style="margin-top:12px">${pair(esc(sName(s)), `${c} / ${n}`)}${bar(n ? c / n : 0, 'thin ' + (n && c / n >= 0.6 ? 'ok' : 'no'), 0.6)}</div>`;
    }).join('');
    const weak = Object.keys(m.units)
      .filter((id) => U.has(id) && m.units[id][1] >= 2 && m.units[id][0] / m.units[id][1] < 0.6)
      .sort((a, b) => m.units[a][0] / m.units[a][1] - m.units[b][0] / m.units[b][1])
      .slice(0, 6)
      .map((id) => `<button class="row" data-a="go" data-to="unit/${id}"><span class="grow"><span class="t1">${esc(uName(U.get(id)))}</span><span class="t2" dir="${odir()}" style="text-align:${side()}">${esc(uOther(U.get(id)))}</span></span><span class="end" dir="ltr">${m.units[id][0]} / ${m.units[id][1]}</span></button>`)
      .join('');
    const wrong = m.wrong.filter((id) => Q.has(id));
    return `<div class="wrap">${top(t('exam'), dateText(m.t, true), 'exam')}
      <div class="card hero">
        <div class="label"><span class="badge ${pass ? 'ok' : 'no'}">${pass ? t('passed') : t('failed')}</span></div>
        <div class="num">${m.c}<small> / ${m.n}</small></div>
        ${bar(m.c / m.n, pass ? 'ok' : 'no', 0.6)}
        <div class="line">${t('passMark', m.need, m.n)} • ${t('timeUsed', clock(m.secs))}</div>
      </div>
      ${wrong.length ? `<button class="primary" data-a="review" data-m="${Number(p)}">${t('reviewMiss', wrong.length)}</button>` : ''}
      <div class="card" style="margin-top:14px"><h2>${t('bySection')}</h2>${secRows}</div>
      ${weak ? `<div class="sect"><span>${t('weakest')}</span></div><div class="rows">${weak}</div>` : ''}
    </div>${navBar('exam')}`;
  }

  function wordRows() {
    const qy = wordQuery.trim().toLowerCase();
    const list = qy ? WORDS.filter((w) => w.g.t.toLowerCase().includes(qy) || w.g.ar.includes(wordQuery.trim())) : WORDS;
    const shown = qy || wordsAll ? list : list.slice(0, 40);
    const rows = shown.map((w) => `<button class="row" data-a="word" data-k="${w.k}"><span class="grow"><span class="t1" dir="ltr" style="text-align:${side()}">${esc(w.g.t)}</span><span class="t2" dir="rtl" lang="ar" style="text-align:${side()}">${esc(w.g.ar)}</span></span>${S.w[w.k] && S.w[w.k].b >= 2 ? '<span class="badge ok">✓</span>' : ''}</button>`).join('');
    const more = !qy && !wordsAll && list.length > 40 ? `<button class="quiet" data-a="allwords">${t('showAll')} (${list.length})</button>` : '';
    return (rows ? `<div class="rows">${rows}</div>` : '') + more;
  }
  function vWords() {
    return `<div class="wrap">${top(t('words'), t('wordsLearned', wordsLearned(), WORDS.length))}
      <button class="primary" data-a="cards">${t('studyWords', Math.min(12, WORDS.length))}</button>
      <label class="field" style="margin-top:14px"><input type="search" data-i="wq" placeholder="${t('search')}" value="${esc(wordQuery)}" autocomplete="off"></label>
      <div id="wordrows">${wordRows()}</div>
    </div>${navBar('words')}`;
  }

  function vCards() {
    const c = S.cards;
    if (!c) return vWords();
    const total = c.ks.length;
    const head = `<div class="prog"><button class="icon-btn" data-a="go" data-to="words" aria-label="${t('close')}">✕</button>${bar(total ? c.i / total : 1, 'ok')}<span class="count">${Math.min(c.i + 1, total)} / ${total}</span></div>`;
    if (c.i >= total) {
      return `<div class="wrap focus"><div class="card hero" style="margin-top:24px"><div class="label">${t('cardsDone')}</div><div class="num">${c.ok}<small> / ${total}</small></div>${bar(total ? c.ok / total : 0, 'ok')}</div>
        <div class="stack"><button class="primary" data-a="cards">${t('studyWords', 12)}</button><button class="quiet" data-a="go" data-to="home">${t('backHome')}</button></div></div>`;
    }
    const w = WK.get(c.ks[c.i]);
    if (!w) { c.i++; save(); return vCards(); }
    return `<div class="wrap focus">${head}
      <button class="card flash" data-a="flip" style="width:100%">
        <span class="w">${esc(w.g.t)}</span>
        ${c.flip ? `<span class="a" dir="rtl" lang="ar">${esc(w.g.ar)}</span><span class="d" dir="ltr" lang="en">${esc(w.g.de)}</span><span class="d" dir="rtl" lang="ar">${esc(w.g.da)}</span>` : `<span class="muted small">${t('tapFlip')}</span>`}
      </button>
      ${canSpeak ? `<div class="center"><button class="tool" data-a="sayword">🔊 ${t('listen')}</button></div>` : ''}
      ${c.flip ? `<div class="stack" style="margin-top:14px"><button class="primary" data-a="card" data-ok="1">${t('knew')}</button><button class="quiet" data-a="card" data-ok="0">${t('didnt')}</button></div>` : ''}
    </div>`;
  }

  function vTips() {
    const a = isAr() ? 0 : 1;
    const rows = TIPS.map((p, i) => `<div class="pt"><div dir="${isAr() ? 'rtl' : 'ltr'}" style="font-weight:550;text-align:${side()}"><span class="n">${i + 1}</span>${esc(p[a])}</div><div class="muted" dir="${odir()}" style="margin-top:4px;text-align:${isAr() ? 'left' : 'right'}">${esc(p[1 - a])}</div></div>`).join('');
    return `<div class="wrap">${top(t('tips'), t('tipsSub'), 'home')}<div class="card">${rows}</div></div>${navBar('home')}`;
  }

  function vSettings() {
    const goals = [0, 20, 30, 40, 60, 80, 100];
    return `<div class="wrap">${top(t('settings'), '', 'home')}
      <div class="card">
        <label class="field"><span>${t('testDate')}</span><input type="date" data-c="date" value="${esc(S.testDate)}"></label>
        <label class="field"><span>${t('dailyGoal')}</span><select data-c="goal">${goals.map((g) => `<option value="${g}" ${S.goal === g ? 'selected' : ''}>${g ? t('perDay', g) : t('auto') + ' (' + autoGoal() + ')'}</option>`).join('')}</select></label>
        <label class="field" style="margin-bottom:4px"><span>${t('language')}</span><select data-c="lang"><option value="ar" ${isAr() ? 'selected' : ''}>العربية</option><option value="en" ${isAr() ? '' : 'selected'}>English</option></select></label>
        <label class="switch"><span>${t('bigText')}</span><input type="checkbox" data-c="big" ${S.big ? 'checked' : ''}></label>
        <label class="switch"><span>${t('alwaysAr')}<span class="muted small" style="display:block">${t('alwaysArSub')}</span></span><input type="checkbox" data-c="showar" ${S.showAr ? 'checked' : ''}></label>
      </div>
      <div class="center"><button class="linkish" style="color:var(--no)" data-a="askreset">${t('reset')}</button></div>
    </div>${navBar('home')}`;
  }

  /* ---------- render ---------- */
  const VIEWS = { lessons: vLessons, unit: vUnit, study: vStudy, exam: vExam, run: vRun, result: vResult, words: vWords, cards: vCards, tips: vTips, settings: vSettings };
  function render() {
    const root = document.documentElement;
    root.lang = S.lang;
    root.dir = isAr() ? 'rtl' : 'ltr';
    root.classList.toggle('big', !!S.big);
    setHtml($app, (VIEWS[route.name] || vHome)(route.p));
  }

  /* ---------- bottom sheet ---------- */
  function showSheet(html) { setHtml($sheet, `<div class="panel">${html}</div>`); $sheet.hidden = false; }
  function hideSheet() { $sheet.hidden = true; $sheet.replaceChildren(); }
  $sheet.addEventListener('click', (e) => { if (e.target === $sheet) hideSheet(); });
  const termSheet = (g) => showSheet(`<div class="w">${esc(g.t)}</div><div class="a" dir="rtl" lang="ar">${esc(g.ar)}</div><p dir="ltr" lang="en" style="text-align:left">${esc(g.de)}</p><p dir="rtl" lang="ar" style="text-align:right" class="muted">${esc(g.da)}</p><div class="stack" style="margin-top:14px">${canSpeak ? `<button class="quiet" data-a="sayterm" data-t="${esc(g.t)}">🔊 ${t('listen')}</button>` : ''}<button class="primary" data-a="closesheet">${t('close')}</button></div>`);
  const confirmSheet = (title, note, yes, yesAct, no, yesFirst) => {
    const y = `<button class="${yesFirst ? 'primary' : 'quiet'}" data-a="${yesAct}">${yes}</button>`;
    const n = `<button class="${yesFirst ? 'quiet' : 'primary'}" data-a="closesheet">${no}</button>`;
    showSheet(`<p style="font-weight:700;font-size:1.1rem">${title}</p>${note ? `<p class="muted" style="margin-top:6px">${note}</p>` : ''}<div class="stack" style="margin-top:14px">${yesFirst ? y + n : n + y}</div>`);
  };

  /* ---------- actions ---------- */
  const rerender = (scroll) => { save(); render(); if (scroll) window.scrollTo(0, 0); };
  const ACT = {
    go: (d) => go(d.to),
    lang: () => { S.lang = isAr() ? 'en' : 'ar'; rerender(); },
    today: (d) => {
      if (!d.fresh && S.ses && S.ses.i < S.ses.steps.length) return go('study');
      return startSession(buildToday());
    },
    unit: (d) => startSession(buildUnit(d.u)),
    mistakes: () => startSession(buildList(missedIds(), 'miss')),
    review: (d) => { const m = S.mocks[Number(d.m)]; if (m) startSession(buildList(m.wrong.filter((id) => Q.has(id)), 'review')); },
    endses: () => { S.ses = null; save(); go('home'); },
    lessonok: () => { const s = S.ses.steps[S.ses.i]; S.read[s.u] = Date.now(); S.ses.i++; rerender(true); },
    ar: () => { const s = S.ses.steps[S.ses.i]; s.ar = !s.ar; rerender(); },
    say: () => {
      const s = S.ses.steps[S.ses.i];
      const q = Q.get(s.id);
      speak(q.q + ' ... ' + s.ord.map((oi, pos) => LETTERS[pos] + '. ' + q.o[oi]).join(' ... '));
    },
    pick: (d) => {
      const ses = S.ses;
      const s = ses.steps[ses.i];
      if (s.pick !== undefined) return;
      const q = Q.get(s.id);
      s.pick = Number(d.pos);
      const ok = s.ord[s.pick] === q.a;
      grade(s.id, ok);
      ses.n++;
      if (ok) ses.ok++;
      else if (!s.re) ses.steps.splice(Math.min(ses.i + 4, ses.steps.length), 0, { t: 'q', id: s.id, re: 1 });
      hush();
      rerender();
      const fb = document.querySelector('.fb');
      if (fb && fb.scrollIntoView) fb.scrollIntoView({ behavior: 'smooth', block: 'center' });
    },
    next: () => { S.ses.i++; hush(); rerender(true); },
    term: (d) => { const g = TERMS.get(d.k); if (g) termSheet(g); },
    word: (d) => { const w = WK.get(d.k); if (w) termSheet(w.g); },
    sayterm: (d) => speak(d.t.replace(/\s*\/\s*/g, ', ')),
    closesheet: () => hideSheet(),
    allwords: () => { wordsAll = true; render(); },
    cards: () => { S.cards = buildCards(); save(); go('cards'); },
    flip: () => { S.cards.flip = !S.cards.flip; render(); },
    sayword: () => { const w = WK.get(S.cards.ks[S.cards.i]); if (w) speak(w.g.t.replace(/\s*\/\s*/g, ', ')); },
    card: (d) => {
      const c = S.cards;
      const ok = d.ok === '1';
      gradeWord(c.ks[c.i], ok);
      if (ok) c.ok++;
      c.i++;
      c.flip = false;
      rerender();
    },
    mock: (d) => startExam(d.kind),
    quitmock: () => confirmSheet(t('quitMock') + (isAr() ? '؟' : '?'), '', t('quitMock'), 'quitmockyes', t('keepGoing'), false),
    quitmockyes: () => { S.exam = null; hideSheet(); rerender(); },
    xpick: (d) => { const ex = S.exam; ex.ans[ex.ids[ex.i]] = Number(d.pos); rerender(); },
    xflag: () => { const ex = S.exam; const id = ex.ids[ex.i]; if (ex.flag[id]) delete ex.flag[id]; else ex.flag[id] = 1; rerender(); },
    xnext: () => { const ex = S.exam; if (ex.i + 1 < ex.ids.length) ex.i++; rerender(true); },
    xprev: () => { const ex = S.exam; if (ex.i > 0) ex.i--; rerender(true); },
    grid: () => { S.exam.grid = !S.exam.grid; rerender(true); },
    jump: (d) => { S.exam.i = Number(d.i); S.exam.grid = false; rerender(true); },
    askfinish: () => {
      const ex = S.exam;
      const blankN = ex.ids.length - Object.keys(ex.ans).length;
      confirmSheet(t('sureFinish'), blankN ? t('unanswered', blankN) : '', t('finishExam'), 'finishexam', t('keepGoing'), !blankN);
    },
    finishexam: () => finishExam(),
    install: () => showSheet(`<p style="font-weight:700;font-size:1.1rem">${t('install')}</p><p style="margin-top:10px">${t('installIos')}</p><p style="margin-top:10px">${t('installAndroid')}</p><p class="muted" style="margin-top:10px">${t('installNote')}</p><div class="stack" style="margin-top:14px"><button class="primary" data-a="closesheet">${t('close')}</button></div>`),
    askreset: () => confirmSheet(t('resetSure'), '', t('yesReset'), 'reset', t('cancel'), false),
    reset: () => { const lang = S.lang; S = blank(); S.lang = lang; save(); hideSheet(); go('home'); },
  };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    const fn = ACT[el.dataset.a];
    if (fn) { e.preventDefault(); fn(el.dataset, el); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    const c = el.dataset && el.dataset.c;
    if (!c) return;
    if (c === 'date') S.testDate = el.value || '';
    else if (c === 'goal') S.goal = Number(el.value) || 0;
    else if (c === 'lang') S.lang = el.value === 'en' ? 'en' : 'ar';
    else if (c === 'big') S.big = el.checked;
    else if (c === 'showar') S.showAr = el.checked;
    rerender();
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!(el.dataset && el.dataset.i === 'wq')) return;
    wordQuery = el.value;
    const box = document.getElementById('wordrows');
    if (box) setHtml(box, wordRows());
  });

  /* exam clock: runs only while the exam screen is open and visible */
  setInterval(() => {
    const ex = S.exam;
    if (!ex || route.name !== 'run' || document.hidden) return;
    ex.left--;
    const el = document.getElementById('timer');
    if (el) { el.textContent = clock(ex.left); el.classList.toggle('low', ex.left < 300); }
    if (ex.left % 15 === 0) save();
    if (ex.left <= 0) finishExam();
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); hush(); } });

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is optional */ });
  }

  render();
})();
