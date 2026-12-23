/**
 * 真エンドの ED の動画（12/21 本人「ページ32と33の間で、この ED 流せるといいね」）。
 * 真エンド（エンディング 三人の答え）の、船の一枚絵のページ（end/cg-true-end）のあと、最後の「TRUE END」の前に流す（App.tsx）。
 * 動画は public/ed/meitantei-ed2.mp4（12/23 本人「エンディングを kyozai-video/lessons/meitantei-ed2/out/meitantei-ed2-web.mp4 に書き換えて」。720p・頭から再生できる形のまま、コピーした。
 *   前の動画 meitantei-ed.mp4 は消した。ファイル名を変えたのは、配信やブラウザに前の動画が残って出ないように）。
 * - 終わったら、次へ。マウスを動かすと「スキップ」が出る（Esc でもとばせる）
 * - ブラウザが音つきの自動再生を止めたときは、「再生」のボタンを出す
 * - 動画が読めないときは、とばして次へ（止まったままにしない）
 * - 一度流れたら、タイトルの「記録」の「BGM」から、エンドロールとして何度でも見られる（Records.tsx。終わると記録にもどる）
 */
import { useEffect, useRef, useState } from 'react';
import { stopBgm } from '../story/bgm';
import { stopAllSfx } from '../story/script';
import { markEdSeen } from '../story/bgmRoom';
import { useSettings, volOf } from '../ui/settings';

const SRC = '../ed/meitantei-ed2.mp4';
const POSTER = '../story/end/cg-true-end.jpg';

export function EdMovie({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const [skip, setSkip] = useState(false);
  const hideAt = useRef(0);
  const done = useRef(false);
  // 動画の音量も設定にあわせる（全体の音量・音を止める）
  const settings = useSettings();
  useEffect(() => {
    if (ref.current) ref.current.volume = volOf('master');
  }, [settings]);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    ref.current?.pause();
    onDone();
  };

  useEffect(() => {
    markEdSeen(); // 記録の「エンドロール」を開く（src/story/bgmRoom.ts。12/23）
    stopBgm(); // ED の動画には歌が入っているので、紙芝居の曲は止める
    stopAllSfx(); // 直前のページの効果音（船のエンジン）も止める
    ref.current?.play().catch(() => setBlocked(true));
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(hideAt.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** マウスを動かしたら、「スキップ」を3秒だけ出す */
  const wake = () => {
    setSkip(true);
    window.clearTimeout(hideAt.current);
    hideAt.current = window.setTimeout(() => setSkip(false), 3000);
  };

  return (
    <div className="ed" onMouseMove={wake} onTouchStart={wake}>
      <video ref={ref} src={SRC} poster={POSTER} playsInline preload="auto" onEnded={finish} onError={finish} />
      {blocked && (
        <button
          className="ed-play"
          onClick={() => {
            setBlocked(false);
            ref.current?.play().catch(() => setBlocked(true));
          }}
        >
          ▶ エンディングを再生
        </button>
      )}
      <button className={`ed-skip${skip || blocked ? ' on' : ''}`} onClick={finish}>
        スキップ ▶▶
      </button>
    </div>
  );
}
