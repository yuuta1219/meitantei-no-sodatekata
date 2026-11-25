/**
 * デスゲーム経営（仮版）の計算だけ。画面は index.html。
 * node でも動く（proto/bot.mjs がバランスを確かめる）。
 * お金の単位は「万円」、視聴者は「万人」。
 */
(function (root) {
  const GAMES = [
    { id: 'daruma', name: 'だるまさんがころんだ', danger: 0.10, thrill: 1.0, unlock: 1 },
    { id: 'isu', name: '椅子取りゲーム', danger: 0.14, thrill: 1.1, unlock: 1 },
    { id: 'cake', name: '毒入りケーキ当て', danger: 0.18, thrill: 1.25, unlock: 3 },
    { id: 'tsuna', name: '綱渡り', danger: 0.22, thrill: 1.35, unlock: 5 },
    { id: 'oni', name: '鬼ごっこ（鬼は本物）', danger: 0.20, thrill: 1.5, unlock: 8 },
  ];
  const VENUES = [
    { id: 'school', name: '廃校', cost: 300, viewers: 1.0, unlock: 1 },
    { id: 'park', name: '閉園した遊園地', cost: 700, viewers: 1.3, unlock: 4 },
    { id: 'ship', name: '豪華客船', cost: 1500, viewers: 1.7, unlock: 7 },
  ];
  /** ゲーム×会場の相性（書いていない組み合わせは 1.0） */
  const COMBO = {
    'daruma-school': 1.3, 'isu-ship': 1.4, 'oni-park': 1.5, 'cake-ship': 1.3, 'tsuna-park': 1.3, 'oni-school': 1.2,
  };
  const STAFF = [
    { id: 'mc', name: '司会者', desc: '視聴者の満足 +12%／Lv', cost: 500, salary: 60 },
    { id: 'cleaner', name: 'お掃除係', desc: '警察の目の上がり方 -25%／Lv', cost: 400, salary: 50 },
    { id: 'scout', name: 'スカウト', desc: '参加者の仕入れ値 -20%／Lv', cost: 400, salary: 50 },
  ];
  const DANGER_MUL = [0, 0.35, 0.65, 1.0, 1.45, 2.0]; // 危険度 1〜5
  const PRIZES = [100, 300, 500, 1000];
  const ROUNDS = 3;
  const WEEKS = 12;
  const GOAL = 45000; // 12週目の終わりに 4億5000万円
  const REVIEW_PER_HEAD = 6; // 生還者1人あたり、参加者の評判にどれだけ効くか

  const SEI = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '松本', '井上', '木村', '林', '清水', '森', '池田', '橋本'];
  const MEI = ['健太', '美咲', '翔', '陽菜', '大輔', '結衣', '拓海', 'さくら', '亮', '真央', '悠斗', '葵', '誠', '玲奈', '剛', '舞', '蓮', '千尋', '修', '凛'];
  const WHY = ['借金', '借金', '借金', '妹の手術代', '店の立て直し', 'ギャンブル', '奨学金', '慰謝料', '夢のため', 'なんとなく'];

  function rngFrom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (rng, a) => a[Math.floor(rng() * a.length)];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function newState(seed = Date.now()) {
    return {
      seed, week: 1, money: 3000,
      fame: 30, // 視聴者人気（お客さん1）
      rep: 50, // 参加者の評判（お客さん2）
      police: 0, // 警察の目
      staff: { mc: 0, cleaner: 0, scout: 0 },
      regulars: [], // 常連（生きのびて、ファンがついた参加者）
      history: [],
      over: null, // 'raid' | 'bankrupt' | 'clear' | 'fail'
    };
  }

  const unlocked = (list, week) => list.filter((x) => x.unlock <= week);
  const applicants = (st, prize) => Math.floor(st.rep / 8 + prize / 150);
  const headCost = (st) => Math.round(60 * (2.2 - 1.6 * st.rep / 100) * (1 - 0.2 * st.staff.scout));
  const salary = (st) => STAFF.reduce((a, s) => a + s.salary * st.staff[s.id], 0);
  const staffCost = (st, id) => STAFF.find((s) => s.id === id).cost * (st.staff[id] + 1);

  /** 企画: { game, venue, danger(1-5), newcomers, regulars:[id], prize } → 参加者リスト */
  function recruit(st, plan, rng) {
    const people = [];
    for (const id of plan.regulars) {
      const r = st.regulars.find((x) => x.id === id);
      if (r) people.push({ ...r, regular: true, alive: true, near: 0 });
    }
    for (let i = 0; i < plan.newcomers; i++) {
      people.push({
        id: `p${st.week}-${i}-${Math.floor(rng() * 1e6)}`,
        name: pick(rng, SEI) + pick(rng, MEI), why: pick(rng, WHY), debt: Math.round(100 + rng() * 2900),
        fans: 0, shows: 0, regular: false, alive: true, near: 0,
      });
    }
    return people;
  }

  /** 1ラウンド進める。mode: 'normal' | 'happening'（危険が増す）| 'rescue'（1人だけこっそり助ける） */
  function playRound(show, mode, rng) {
    const { game, danger } = show.plan;
    let p = game.danger * DANGER_MUL[danger] * (mode === 'happening' ? 1.6 : 1);
    const events = [];
    let rescueLeft = mode === 'rescue' ? 1 : 0;
    for (const x of show.people) {
      if (!x.alive) continue;
      const r = rng();
      if (r < p) {
        if (rescueLeft > 0) { rescueLeft--; x.near++; events.push({ who: x, kind: 'rescued' }); continue; }
        x.alive = false; events.push({ who: x, kind: 'dead' });
      } else if (r < p * 2.2) {
        x.near++; events.push({ who: x, kind: 'near' });
      } else {
        events.push({ who: x, kind: 'safe' });
      }
    }
    show.round++;
    show.rounds.push({ mode, events });
    if (mode === 'happening') show.happenings++;
    if (mode === 'rescue') show.rescues++;
    return events;
  }

  function startShow(st, plan, rng) {
    return { plan, people: recruit(st, plan, rng), headCost: headCost(st), round: 0, rounds: [], happenings: 0, rescues: 0 };
  }

  /** 放送が終わったあとの決算。st を書き換えて、明細を返す */
  function settle(st, show, rng) {
    const { game, venue, danger, prize } = show.plan;
    const n = show.people.length;
    const dead = show.people.filter((x) => !x.alive);
    const alive = show.people.filter((x) => x.alive);
    const near = show.people.reduce((a, x) => a + x.near, 0);
    const deadRegulars = dead.filter((x) => x.regular);
    const combo = COMBO[`${game.id}-${venue.id}`] || 1;

    // お客さん1: 視聴者。死とギリギリが見たい。でも全滅だと「勝者なし」で冷める
    const drama = (dead.length * 3 + near * 2 + deadRegulars.length * 6) / Math.max(1, n);
    // 同じゲームが続くと飽きる（直近3週に何回やったか）
    const recent = st.history.slice(-3).filter((h) => h.plan.game === game.name).length;
    const novelty = 1 - 0.18 * recent;
    let sat = 100 * (1 - Math.exp(-drama * 0.55)) * game.thrill * combo * novelty * (1 + 0.12 * st.staff.mc);
    if (alive.length === 0) sat *= 0.6;
    if (dead.length === 0) sat *= 0.7;
    sat = clamp(Math.round(sat), 0, 100);
    const fanBonus = Math.min(1.5, 1 + 0.04 * show.people.filter((x) => x.regular).reduce((a, x) => a + Math.min(3, x.shows), 0));
    const viewers = Math.round((10 + st.fame * 1.2) * venue.viewers * fanBonus * Math.sqrt(n / 8) * (0.4 + sat / 100));

    // お客さん2: 参加者。生きて賞金がほしい。生還者がレビューを書く
    const fear = danger * 0.6 + show.happenings * 1.2 + dead.length / Math.max(1, n) * 3;
    const reviews = alive.map((x) => {
      const stars = clamp(Math.round(3 + (prize - 300) / 250 - (fear - 2) * 0.6 + x.near * 0.4 + (rng() - 0.5)), 1, 5);
      return { who: x, stars, text: reviewText(stars, rng) };
    });
    const avgStars = reviews.length ? reviews.reduce((a, r) => a + r.stars, 0) / reviews.length : 0;

    // お金
    const income = Math.round(viewers * 60);
    const prizePaid = alive.length * prize;
    const recruitCost = show.people.filter((x) => !x.regular).length * show.headCost;
    const rescueCost = show.rescues * 200;
    const pay = salary(st);
    const net = income - venue.cost - prizePaid - recruitCost - rescueCost - pay;

    // 数字の動き
    const before = { fame: st.fame, rep: st.rep, police: st.police };
    st.money += net;
    st.fame = clamp(Math.round(st.fame + clamp((sat - 55) / 5, -8, 6) + deadRegulars.length * 4), 0, 100);
    const revDelta = reviews.length ? (avgStars - 3) * REVIEW_PER_HEAD * Math.min(1, reviews.length / 4) : -8;
    st.rep = clamp(Math.round(st.rep + revDelta - dead.length / Math.max(1, n) * 12 - deadRegulars.length * 6), 0, 100);
    st.police = clamp(Math.round(st.police + dead.length * 4 * (1 - 0.25 * st.staff.cleaner) + show.happenings * 2 - 4), 0, 100);

    // 常連: 生きのびて ★4以上をつけた人は、次も出てくれる（ファンがつく）
    const regIds = new Set(show.people.filter((x) => x.regular).map((x) => x.id));
    st.regulars = st.regulars.filter((r) => !regIds.has(r.id));
    for (const r of reviews) {
      const x = r.who;
      if (x.regular || r.stars >= 4) {
        st.regulars.push({ id: x.id, name: x.name, why: x.why, debt: x.debt, shows: x.shows + 1, fans: x.fans + Math.round(x.near * 3 + 2) });
      }
    }
    st.regulars = st.regulars.slice(-5);

    const report = {
      week: st.week, plan: { game: game.name, venue: venue.name, danger, prize, n }, combo,
      dead: dead.length, alive: alive.length, near, deadRegulars: deadRegulars.map((x) => x.name),
      sat, viewers, reviews, avgStars,
      money: { income, venue: venue.cost, prizePaid, recruitCost, rescueCost, pay, net },
      before, after: { fame: st.fame, rep: st.rep, police: st.police },
    };
    st.history.push(report);

    if (st.police >= 100) st.over = 'raid';
    else if (st.money < 0) st.over = 'bankrupt';
    else if (st.week >= WEEKS) st.over = st.money >= GOAL ? 'clear' : 'fail';
    st.week++;
    return report;
  }

  function reviewText(stars, rng) {
    const t = {
      1: ['二度と来ない。', '隣の人がいなくなった。', '説明と違う。'],
      2: ['賞金のわりに怖すぎる。', 'スタッフの笑顔が怖い。'],
      3: ['まあ、生きてるので。', '借金は減った。'],
      4: ['死ぬかと思った。でも賞金で借金が返せた。', 'またギリギリを味わいたい。'],
      5: ['人生が変わった！また出ます！', '司会の人が最高。友達にもすすめたい。'],
    }[stars];
    return pick(rng, t);
  }

  /** 実況コメント（視聴者の声） */
  function comments(ev, rng) {
    const t = {
      dead: ['うわああ', 'まじか', 'ｷﾀ━━━', '推しが…', 'これは数字取れる', '8888', 'えぐい'],
      near: ['あっぶねえ', 'ギリギリｗｗ', '心臓に悪い', 'いまの神回避', '息止まった'],
      rescued: ['ん？今なんか', '運よすぎだろ', 'やらせ？'],
      safe: ['退屈', 'はよ', 'ふつうにクリアしてて草', 'もっと盛り上げろ'],
    }[ev.kind];
    return pick(rng, t);
  }

  root.Sim = {
    GAMES, VENUES, COMBO, STAFF, DANGER_MUL, PRIZES, ROUNDS, WEEKS, GOAL,
    rngFrom, newState, unlocked, applicants, headCost, salary, staffCost, startShow, playRound, settle, comments,
  };
})(typeof window !== 'undefined' ? window : globalThis);
