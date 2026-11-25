/**
 * 孤島ミステリー（仮版）の中身。画面は index.html。
 * 主人公は犯人。3人のうち誰が フー／ハウ／ホワイ が得意かを見ぬいて、
 * 合う手がかりを調べさせる。自分の分野の手がかりを3つ正しく集めた人が「真の探偵」になる。
 */
(function (root) {
  const TYPE_NAME = { who: 'フーダニット（誰が）', how: 'ハウダニット（どうやって）', why: 'ホワイダニット（なぜ）' };
  const SCAPEGOAT = '黒田';
  const DETECTIVE = '神楽坂';

  const PEOPLE = [
    { id: 'makabe', name: '真壁', job: '医師・48歳', type: 'why', lens: (c) => `「${c}」……${SCAPEGOAT}さんにも、鷹宮さんを恨む理由があったのかもしれない。` },
    { id: 'shiraishi', name: '白石', job: 'ミステリー作家・35歳', type: 'who', lens: (c) => `「${c}」を残したのは${SCAPEGOAT}くんだ。そう考えると全部つながる！` },
    { id: 'hinata', name: '陽向', job: '大学生・20歳', type: 'how', lens: (c) => `「${c}」も、なにかの仕掛けの一部っすよ。……でも、どうつながるのか全然わかんない。` },
  ];

  /** react: 話題にしたときの3人の反応 / memo: 得意な人が調べたときの推理メモ */
  const CLUES = [
    { id: 'tea', place: '食堂', name: '冷めた紅茶', desc: '21時の食堂。わたしの席の紅茶だけ、口をつけないまま冷めていた。', type: 'who',
      memo: '21時、秘書さんの席だけ空いていた。みんな「全員いた」と思いこんでいる。',
      react: { makabe: '紅茶ですか。冷めてしまうと、香りが飛びますね。', shiraishi: '……あの時間、この席は本当に埋まっていたかな。', hinata: 'へー。紅茶とか飲まないんで、わかんないっす。' } },
    { id: 'towel', place: '洗面所', name: '香水のタオル', desc: '洗面所のぬれたタオル。かすかに、わたしの香水のにおいがする。', type: 'who',
      memo: 'タオルに残った香水。この島でこの香りをつけているのは、ひとりだけだ。',
      react: { makabe: '洗面所は、皆さんが使いますからね。', shiraishi: '……この香り、たしかに嗅いだことがある。誰のだったか。', hinata: 'タオル？ふつうに誰かが手ふいただけじゃないすか。' } },
    { id: 'boots', place: '玄関', name: '泥の長靴', desc: '玄関の長靴に、乾ききらない砂浜の泥。', type: 'who',
      memo: '陽向くんは昼に長靴を返している。夜にもう一度はいた人がいる。足のサイズが合うのは……',
      react: { makabe: '夜の浜辺は冷えますから。出歩く人がいたのでしょうね。', shiraishi: '……陽向くんが返したあと、これをはいたのは誰だろう。', hinata: 'あっ、それ俺が借りたやつ！いや、ちゃんと返しましたよ！？昼に！' } },
    { id: 'pills', place: '医務室', name: '減った睡眠薬', desc: '医務室の睡眠薬が、1回ぶんだけ減っている。', type: 'who',
      memo: '医務室の鍵の場所を知っていたのは、真壁先生と、それを聞いていた秘書さんだけ。',
      react: { makabe: '私の薬です！誰が勝手に……管理は厳重にしていたはずだ！', shiraishi: '……鍵の場所を知っていた人は、何人いたんだろうね。', hinata: '睡眠薬とかこわ。俺は飲んでないっすよ。' } },

    { id: 'tide', place: '船着き場', name: '潮見表', desc: '船着き場の潮見表。今夜の干潮は21時。', type: 'how',
      memo: '21時に潮が引けば、浜から書斎の下の洞窟まで歩ける。食堂から10分で往復できる。',
      react: { makabe: '海とともに暮らす島ですね。鷹宮さんは、海が嫌いだったそうですが。', shiraishi: '干潮！満ち引きのトリック、古典だねえ！ぼくの三作目でも使った！', hinata: '……21時に引くんだ。そのとき、どこまで歩けるんだろ。' } },
    { id: 'clock', place: '書斎', name: '進んだ置き時計', desc: '書斎の置き時計が、ちょうど1時間進んでいる。', type: 'how',
      memo: '時計を1時間進めておけば、死んだ時刻が1時間ずれて見える。みんなのアリバイもずれる。',
      react: { makabe: '几帳面な方でしたから、時計が狂っているなんて珍しい。', shiraishi: '時計が狂っている！時刻の偽装か！？ワクワクするねえ！', hinata: '……裏のネジ、最近まわした跡がある。' } },
    { id: 'cellar', place: '地下', name: 'ぬれたワインセラー', desc: '地下のワインセラーの床だけ、海水でぬれている。', type: 'how',
      memo: 'セラーの奥の壁は、洞窟につながっている。潮が引いていれば、外から館に入れる。',
      react: { makabe: '湿気はワインの敵ですが……。', shiraishi: '秘密の通路！館ものには欠かせないね！', hinata: '……しょっぱい。これ海水っす。どこから入ってきたんだ。' } },
    { id: 'rope', place: '物置', name: 'ロープの切れはし', desc: '物置に、新しく切られたロープの切れはし。', type: 'how',
      memo: 'ロープは洞窟の段差をのぼるため。この長さは、ちょうど人ひとりぶんの段差だ。',
      react: { makabe: '物置は、使用人の方の場所ですね。', shiraishi: 'ロープ！絞殺か！？……いや、首に跡はなかったか。残念！', hinata: '……この長さ、なんかちょうどいいっすね。何にちょうどいいんだろ。' } },

    { id: 'news', place: '書斎の引き出し', name: '古い新聞の切りぬき', desc: '10年前の海難事故の記事。鷹宮の会社の船が沈み、少女がひとり亡くなった。', type: 'why',
      memo: '鷹宮さんは、10年もこの記事を捨てられなかった。罪の意識があったんだ。',
      react: { makabe: '……10年、捨てずに持っていたんですね。', shiraishi: 'この事故！ぼくのデビュー作のモデルだよ！取材で遺族にも会った！', hinata: '10年前とか、俺まだ小学生っすね。' } },
    { id: 'diary', place: '寝室', name: '破られた日記', desc: '鷹宮の日記。事故の日のページだけ、破りとられている。', type: 'why',
      memo: '破った人は、きっとあのページを何度も読んだ。鷹宮さんの言いわけを、許せなかったんだ。',
      react: { makabe: '……破った人は、このページを何度も読んだのでしょうね。', shiraishi: '破られたページ！そこに真相が！定番だねえ！', hinata: '日記とか書くタイプだったんすね、あの人。' } },
    { id: 'photo', place: 'わたしの部屋', name: '少女の写真', desc: 'わたしの手帳にはさんである、妹の写真。', type: 'why',
      memo: '写真の少女は、記事の少女と同じ顔。秘書さんの……妹さん？',
      react: { makabe: '……ご家族ですか。いい笑顔だ。', shiraishi: 'かわいらしいお嬢さんだね！どなた？', hinata: 'え、これ誰っすか？' } },
    { id: 'deal', place: '金庫', name: '示談書', desc: '鷹宮の金庫の示談書。事故の遺族に、口止め料を払っていた。', type: 'why',
      memo: 'お金で口をふさがれた遺族がいる。その人が、この島に来ているとしたら。',
      react: { makabe: '……お金で片づけられる悲しみなんて、ないんですよ。', shiraishi: '示談書！金の匂いがするねえ！', hinata: 'うわ、金額やば。' } },
  ];

  const HOURS = ['20:00', '21:00', '22:00', '23:00', '0:00', '1:00', '2:00', '3:00', '4:00'];
  const DETECTIVE_LINES = [
    `犯人は${SCAPEGOAT}くん！なぜなら、彼だけ夕食のパンを残したからです！`,
    'パンを残す人間は、心に闇がある。これは統計です。',
    `${SCAPEGOAT}くんの部屋の前を通ったら、いびきが聞こえなかった。起きていた証拠です！`,
    `${SCAPEGOAT}くんを物置にとじこめました。みなさん、安心して眠ってください。`,
    '……ぼくの推理、完璧すぎて自分でもこわい。',
    `船が来たら、${SCAPEGOAT}くんを警察に引き渡します。`,
    `${SCAPEGOAT}くん、自白したら罪が軽くなるよ〜。`,
    'あと1時間で船が来ます！',
  ];
  const NEED = 3; // 自分の分野の手がかりを3つ
  const DRIFT_OUT = 2; // ズレが2回で、黒田犯人説に染まる

  function newGame() {
    return {
      hour: 0,
      used: {}, // clueId → 'talk' | personId
      people: Object.fromEntries(PEOPLE.map((p) => [p.id, { correct: [], drift: [], memo: [], lost: false }])),
      winner: null, over: false,
    };
  }
  const person = (id) => PEOPLE.find((p) => p.id === id);
  const clue = (id) => CLUES.find((c) => c.id === id);

  /** 会話ターン: 手がかりを話題にする。3人の反応を返す */
  function talk(g, clueId) {
    const c = clue(clueId);
    g.used[clueId] = 'talk';
    const out = PEOPLE.map((p) => ({ who: p, text: g.people[p.id].lost ? `（${SCAPEGOAT}犯人説で頭がいっぱいで、聞いていない）` : c.react[p.id] }));
    endHour(g);
    return out;
  }

  /** 誘導ターン: assign = { personId: clueId } */
  function guide(g, assign) {
    const out = [];
    for (const p of PEOPLE) {
      const cid = assign[p.id];
      if (!cid) continue;
      const st = g.people[p.id];
      const c = clue(cid);
      g.used[cid] = p.id;
      if (c.type === p.type) {
        st.correct.push(cid);
        st.memo.push({ ok: true, text: c.memo });
      } else {
        st.drift.push(cid);
        st.memo.push({ ok: false, text: p.lens(c.name) });
        if (st.drift.length >= DRIFT_OUT) st.lost = true;
      }
      out.push({ who: p, clue: c, memo: st.memo[st.memo.length - 1].text, lost: st.lost });
    }
    const win = PEOPLE.find((p) => !g.people[p.id].lost && g.people[p.id].correct.length >= NEED);
    if (win) { g.winner = win.id; g.over = true; return out; }
    endHour(g);
    return out;
  }

  function endHour(g) {
    g.hour++;
    if (g.hour >= HOURS.length - 1 || PEOPLE.every((p) => g.people[p.id].lost)) g.over = true;
  }

  const ENDINGS = {
    who: (n) => [`${n}「21時、食堂にいなかった人がひとりいます。香水、長靴、睡眠薬……全部、同じ人を指している」`, `${n}は、まっすぐにわたしを見た。「犯人は、あなたですね」`],
    how: (n) => [`${n}「時計は1時間進められていた。本当の犯行は21時、潮が引いた洞窟を通って書斎へ」`, `${n}「そのあいだ食堂を抜けられたのは……秘書さん、あなただけっす」`],
    why: (n) => [`${n}「10年前に亡くなった少女。破られた日記。お金でふさがれた遺族の口」`, `${n}「あなたは、妹さんのことを、誰かにちゃんと知ってほしかったんですね」`],
  };

  root.Mystery = { TYPE_NAME, SCAPEGOAT, DETECTIVE, PEOPLE, CLUES, HOURS, DETECTIVE_LINES, NEED, DRIFT_OUT, ENDINGS, newGame, talk, guide, person, clue };
})(typeof window !== 'undefined' ? window : globalThis);
