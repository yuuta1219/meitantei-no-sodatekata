/**
 * 調査パートの1時間。決めることは1つだけ:
 *   【連れていく】人 → 手がかり   または   【話をふる】手がかり
 * やったあとは結果を見せて、「次の時間へ」で親に返す。
 */
import { useState } from 'react';
import { CLUES, PEOPLE, type Person } from '../game/content';
import { HOURS, TURNS, canGuide, canUse, clue, guide, person, talk, type GameState } from '../game/mystery';

type Mode = 'guide' | 'talk';
interface Result {
  title: string;
  lines: { who?: string; text: string; bad?: boolean }[];
}

export function Investigate({ game, hour, loop, onNext }: { game: GameState; hour: number; loop: number; onNext: () => void }) {
  const [mode, setMode] = useState<Mode>('guide');
  const [who, setWho] = useState<Person['id'] | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const left = TURNS - hour;

  const reset = (m: Mode) => {
    setMode(m);
    setWho(null);
    setPick(null);
  };

  const act = () => {
    if (!pick) return;
    const at = HOURS[hour];
    if (mode === 'talk') {
      const r = talk(game, pick);
      setResult({ title: `${at}　「${clue(pick).name}」の話をふった`, lines: r.map((x) => ({ who: x.who.name, text: x.text })) });
    } else if (who) {
      const r = guide(game, who, pick);
      const p = person(who);
      setResult({
        title: `${at}　${p.name}を${r.clue.place}へ連れていった`,
        lines: [
          { who: p.name, text: r.memo },
          ...(r.lost ? [{ text: `${p.name}は、黒田さんが犯人だと思いこんでしまった。`, bad: true }] : []),
        ],
      });
    }
  };

  const prompt =
    mode === 'talk'
      ? pick
        ? `「${clue(pick).name}」の話を、三人にふる？`
        : '三人にふる手がかりを、一つえらぶ'
      : !who
        ? '連れていく人を、一人えらぶ'
        : pick
          ? `${person(who).name}を、${clue(pick).place}へ連れていく？`
          : `${person(who).name}を、どこへ連れていく？`;

  return (
    <div className="inv">
      <div className="inv-head">
        <div className="inv-time">🕗 {HOURS[hour]}</div>
        <div className="inv-left">⛴ 船が来るまで あと{left}時間</div>
        <div className="inv-loop">{loop}周目</div>
      </div>

      <div className="inv-people">
        {PEOPLE.map((p) => {
          const st = game.people[p.id];
          const can = mode === 'guide' && canGuide(game, p.id) && !result;
          return (
            <button
              key={p.id}
              className={`inv-p ${who === p.id ? 'sel' : ''} ${st.lost ? 'lost' : ''}`}
              disabled={!can}
              onClick={() => {
                setWho(who === p.id ? null : p.id);
                setPick(null);
              }}
            >
              <div className="nm">{p.name}</div>
              <div className="jb">{p.job}</div>
              <div className="memo">
                {st.lost && <div className="lostline">黒田さんが犯人だと思いこんでいる</div>}
                {st.memo.length ? st.memo.map((m, i) => <div key={i}>📝 {m.text}</div>) : <div className="none">まだ推理メモはない</div>}
              </div>
            </button>
          );
        })}
      </div>

      {result ? (
        <div className="inv-result">
          <div className="t">{result.title}</div>
          {result.lines.map((l, i) => (
            <div key={i} className={l.bad ? 'bad' : ''}>
              {l.who && <b>{l.who}「</b>}
              {l.text}
              {l.who && <b>」</b>}
            </div>
          ))}
          <div className="center">
            <button className="inv-go" onClick={onNext}>
              {game.over ? '七時へ ▶' : '次の時間へ ▶'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="inv-modes">
            <button className={mode === 'guide' ? 'on' : ''} onClick={() => reset('guide')}>
              🚶 連れていく
            </button>
            <button className={mode === 'talk' ? 'on' : ''} onClick={() => reset('talk')}>
              💬 話をふる
            </button>
          </div>
          <div className="inv-prompt">{prompt}</div>
          <div className="center">
            <button className="inv-go" disabled={!pick || (mode === 'guide' && !who)} onClick={act}>
              これで一時間つかう
            </button>
          </div>
          <div className="inv-clues">
            {CLUES.map((c) => {
              const u = game.used[c.id];
              const off = !canUse(game, c.id) || (mode === 'guide' && !who);
              return (
                <button key={c.id} className={`inv-c ${pick === c.id ? 'sel' : ''} ${u ? 'used' : ''}`} disabled={off} onClick={() => setPick(pick === c.id ? null : c.id)}>
                  <div className="pl">📍 {c.place}</div>
                  <div className="cn">{c.name}</div>
                  <div className="cd">{c.desc}</div>
                  {u && <div className="tag">{u === 'talk' ? '話をふった' : `${person(u).name}が調べた`}</div>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
