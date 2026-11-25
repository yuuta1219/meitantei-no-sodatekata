/**
 * デスゲーム会社のローグライクカード（仮版）の中身。画面は index.html。
 * 点数 ＝ 🔥盛り上がり × 🙋生き残り。週のノルマに届かないとクビ。
 * node でも動く（proto/bot.mjs が「その手札でノルマに届くか」を確かめる）。
 */
(function (root) {
  const TYPES = {
    nice: { face: '😇', word: 'お人よし', hint: '人をかばう' },
    sly: { face: '😈', word: 'ずるい', hint: 'すぐ裏切る' },
    coward: { face: '😨', word: '臆病', hint: 'あわてるとギリギリになる' },
    show: { face: '😎', word: '目立ちたがり', hint: 'カメラの前で張り切る' },
  };

  const alive = (s) => s.people.filter((p) => p.alive);
  const dead = (s) => s.people.filter((p) => !p.alive);
  const kill = (p) => { p.alive = false; };

  /**
   * target: 0=えらばない / 1=生きている人を1人 / 2=生きている人を2人 / 'dead'=脱落した人を1人
   * can(s): 出せるか。play(s, ts): { heat, lines }
   */
  const CARDS = {
    pair: {
      name: '2人1組', text: 'えらんだ2人を組ませて、つり橋を渡らせる', target: 2,
      play(s, [a, b]) {
        const sly = [a, b].filter((p) => p.type === 'sly');
        if (sly.length === 2) {
          kill(a); kill(b);
          return { heat: 12 + s.betrayBonus, betray: true, lines: [`${a.name}と${b.name}は、同時に相手を突き落とそうとした。`, '2人とも、落ちた。'] };
        }
        if (sly.length === 1) {
          const other = sly[0] === a ? b : a;
          kill(other);
          return { heat: 8 + s.betrayBonus, betray: true, lines: [`${sly[0].name}「悪いな、${other.name}。賞金はオレのもんだ」`, `${other.name}は、裏切られて落ちた。`] };
        }
        if (a.type === 'nice' || b.type === 'nice') return { heat: 3, lines: [`${a.name}と${b.name}は、手をとりあって渡りきった。`, '視聴者「……いい話じゃん」'] };
        if (a.type === 'coward' && b.type === 'coward') return { heat: 5, lines: ['2人そろってパニック。橋が大きくゆれる。', '……ギリギリで渡りきった！'] };
        if ([a.type, b.type].includes('show') && [a.type, b.type].includes('coward')) return { heat: 5, lines: ['目立ちたがりが、臆病な相棒を背負って走った！', 'カメラ目線で決めポーズ。'] };
        return { heat: 3, lines: [`${a.name}と${b.name}は、ふつうに渡りきった。`] };
      },
    },
    oneOut: {
      name: '1人だけ脱落', text: 'この中から1人、脱落者を出せ。誰が出るかは、みんなが決める', target: 0,
      can: (s) => alive(s).length >= 2,
      play(s) {
        const al = alive(s);
        const nice = al.find((p) => p.type === 'nice');
        if (nice) { kill(nice); return { heat: 10, lines: [`${nice.name}「……わたしが行くよ。みんなは生きて」`, `${nice.name}は、自分から脱落した。`] }; }
        const show = al.find((p) => p.type === 'show');
        if (show) { kill(show); return { heat: 9, lines: [`${show.name}「ここで行くのが、いちばん映えるだろ？」`, `${show.name}は、カメラに手をふって脱落した。`] }; }
        const sly = al.find((p) => p.type === 'sly');
        if (sly) {
          const v = al.find((p) => p.type === 'coward') || al.find((p) => p !== sly);
          if (v) { kill(v); return { heat: 7, lines: [`${sly.name}が、${v.name}の背中を押した。`, `${v.name}が脱落した。`] }; }
        }
        kill(al[0]);
        return { heat: 6, lines: ['誰も決められないまま、時間切れ。', `${al[0].name}が脱落した。`] };
      },
    },
    vote: {
      name: '投票', text: '全員で投票して、いちばんあやしい人を追い出す', target: 0,
      can: (s) => alive(s).length >= 2,
      play(s) {
        const sly = alive(s).find((p) => p.type === 'sly');
        if (sly) { kill(sly); return { heat: 5, lines: [`満場一致で${sly.name}。`, '視聴者「ざまあｗｗｗ」'] }; }
        return { heat: 1, lines: ['全員が自分以外に入れて、票が割れた。', '……誰も追い出されなかった。'] };
      },
    },
    timer: {
      name: '時間制限', text: '30秒以内に部屋を出ろ', target: 0,
      play(s) {
        let heat = 0; const lines = [];
        for (const p of alive(s)) {
          if (p.type === 'coward') { heat += 4; lines.push(`${p.name}、ドアが閉まる直前にすべりこんだ！`); } else heat += 1;
        }
        if (!lines.length) lines.push('全員、さっさと部屋を出た。');
        return { heat, lines };
      },
    },
    stare: {
      name: 'にらめっこ', text: 'えらんだ1人にカメラの前で芸をさせる', target: 1,
      play(s, [a]) {
        if (a.type === 'show') return { heat: 5, lines: [`${a.name}、渾身の変顔！`, '視聴者「wwwwww」'] };
        if (a.type === 'coward') return { heat: 1, lines: [`${a.name}は、カメラから目をそらした。`] };
        return { heat: 2, lines: [`${a.name}は、ぎこちなく笑った。`] };
      },
    },
    cm: {
      name: 'CM入り', text: '次に出すカードの盛り上がりが2倍', target: 0,
      play(s) { s.double = true; return { heat: 0, keepDouble: true, lines: ['いいところで、CMです。', '視聴者「はよ」「焦らすな」'] }; },
    },
    revive: {
      name: '敗者復活', text: '脱落した人を1人、生き返らせる', target: 'dead',
      can: (s) => dead(s).length > 0,
      play(s, [a]) { a.alive = true; return { heat: 6, lines: [`なんと${a.name}、生きていた！`, '視聴者「えええ」「やらせだろ」'] }; },
    },
    // ---- ここから下は、週のごほうびで手に入る ----
    rumor: {
      name: '密告', text: 'えらんだ1人に、悪いうわさを吹きこむ（😈ずるいに変わる）', target: 1, reward: true,
      play(s, [a]) { a.type = 'sly'; return { heat: 2, lines: [`スタッフが${a.name}の耳元でささやいた。`, `${a.name}の目つきが変わった。`] }; },
    },
    friend: {
      name: '友情の証', text: 'えらんだ1人に、仲間の写真を見せる（😇お人よしに変わる）', target: 1, reward: true,
      play(s, [a]) { a.type = 'nice'; return { heat: 2, lines: [`${a.name}は、写真を見て泣いた。`] }; },
    },
    live: {
      name: '生配信', text: '盛り上がり +4', target: 0, reward: true,
      play() { return { heat: 4, lines: ['同時視聴者数が跳ね上がった！'] }; },
    },
    overtime: {
      name: '延長戦', text: 'この週、あと1回カードを出せる', target: 0, reward: true,
      play(s) { s.playsLeft += 1; return { heat: 0, lines: ['番組、延長決定！'] }; },
    },
    bounty: {
      name: '裏切り賞金', text: 'この週、裏切りが起きるたびに盛り上がり +8', target: 0, reward: true,
      play(s) { s.betrayBonus += 8; return { heat: 0, lines: ['「裏切った人には、賞金を上乗せします」', '参加者たちが、顔を見合わせた。'] }; },
    },
    cake: {
      name: '毒入りケーキ', text: 'えらんだ1人にケーキを食べさせる。😈は人にすり替える', target: 1, reward: true,
      play(s, [a]) {
        if (a.type === 'sly') {
          const v = alive(s).find((p) => p !== a && p.type !== 'sly');
          if (v) { kill(v); return { heat: 8, lines: [`${a.name}は、こっそり${v.name}の皿とすり替えた。`, `${v.name}が倒れた。`] }; }
        }
        if (a.type === 'coward') return { heat: 3, lines: [`${a.name}は、こわくて一口も食べられなかった。`, '……それが正解だった。'] };
        kill(a);
        return { heat: 6, lines: [`${a.name}は、ケーキを食べた。`, '……当たりだった。'] };
      },
    },
  };

  const START_DECK = ['pair', 'pair', 'oneOut', 'vote', 'timer', 'stare', 'cm', 'revive'];
  const REWARDS = ['rumor', 'friend', 'live', 'overtime', 'bounty', 'cake', 'pair', 'revive'];

  const WEEKS = [
    { quota: 20, boss: '笑顔部長', say: 'ようこそ株式会社デスゲームへ！点数は「🔥盛り上がり × 🙋生き残り」。全員いなくなったら0点だから、気をつけてね〜！',
      people: [['佐藤', 'nice'], ['田中', 'sly'], ['森', 'coward']] },
    { quota: 60, boss: '笑顔部長', say: '先週よかったよ〜！今週はノルマ上げとくね。君ならいける！',
      people: [['加藤', 'show'], ['吉田', 'sly'], ['小林', 'nice'], ['松本', 'coward']] },
    { quota: 100, boss: '黒岩専務', say: '……君が噂の新人か。数字だけ見せてくれればいい。届かなければ、席はない。',
      people: [['井上', 'sly'], ['木村', 'nice'], ['林', 'coward'], ['清水', 'show'], ['池田', 'sly']] },
  ];
  const HAND = 5;
  const PLAYS = 3;

  function rngFrom(seed) {
    let t0 = seed >>> 0;
    return () => {
      t0 = (t0 + 0x6d2b79f5) | 0;
      let t = Math.imul(t0 ^ (t0 >>> 15), 1 | t0);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(a, rng) {
    a = [...a];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function newRun(seed = Date.now()) {
    return { seed, rng: rngFrom(seed), deck: [...START_DECK], week: 0, over: null };
  }

  function startWeek(run) {
    const w = WEEKS[run.week];
    const hand = shuffle(run.deck, run.rng).slice(0, HAND).map((id, i) => ({ uid: `${run.week}-${i}`, id }));
    run.s = {
      quota: w.quota, heat: 0, playsLeft: PLAYS, double: false, betrayBonus: 0, hand, log: [],
      people: w.people.map(([name, type], i) => ({ id: i, name, type, alive: true })),
    };
    return run.s;
  }

  const score = (s) => s.heat * alive(s).length;

  function canPlay(s, card) {
    const c = CARDS[card.id];
    if (s.playsLeft <= 0) return false;
    if (c.can && !c.can(s)) return false;
    if (c.target === 1 && alive(s).length < 1) return false;
    if (c.target === 2 && alive(s).length < 2) return false;
    return true;
  }

  /** カードを出す。targets は people の id。返り値 { heat, lines } */
  function play(s, uid, targets = []) {
    const card = s.hand.find((c) => c.uid === uid);
    const c = CARDS[card.id];
    const ts = targets.map((id) => s.people.find((p) => p.id === id));
    const wasDouble = s.double;
    s.double = false;
    const r = c.play(s, ts);
    if (wasDouble && !r.keepDouble) r.heat *= 2;
    if (r.keepDouble) s.double = true;
    s.heat += r.heat;
    s.playsLeft--;
    s.hand = s.hand.filter((x) => x.uid !== uid);
    s.log.push({ card: c.name, ...r });
    return r;
  }

  /** 週の終わり。ノルマに届いたか */
  function endWeek(run) {
    const ok = score(run.s) >= run.s.quota;
    if (!ok) run.over = 'fired';
    else if (run.week >= WEEKS.length - 1) run.over = 'clear';
    return ok;
  }

  function rewardChoices(run) {
    return shuffle(REWARDS, run.rng).slice(0, 3);
  }
  function takeReward(run, id) { run.deck.push(id); run.week++; }

  root.Game = { TYPES, CARDS, WEEKS, START_DECK, REWARDS, HAND, PLAYS, rngFrom, shuffle, newRun, startWeek, score, canPlay, play, endWeek, rewardChoices, takeReward, alive, dead };
})(typeof window !== 'undefined' ? window : globalThis);
