/**
 * 討論パートの試作（/debate/。開発サーバーでだけ開く）。画面は Debate.tsx。
 *   ?d=n … 小さな討論「にんじん消失事件」（1章の夕食。12/25）／?d=0 … 練習の討論「やにかわの推理」（やにかわになって、黒田を犯人にする。1章の見本）／?d=1 … 討論1「地下の密室」／?d=3 … 最後の討論「三人の答え」（真エンド）／?d=4 … 「雨宮の答え」／?d=5 … 「月城の答え」／なし … 討論2「やにかわの説を崩す」
 *   ?lack=E3,E5 … 探索で渡せていないもの（その論点は、はじめに氷室の「だれも、気づいていない話だ」が出て、赤い言葉なしで流れる。1周したら氷室が言ってしまう）
 *   ?out=kiryu … 真の探偵になれない探偵（討論1で氷室が言ってしまった・探索で渡せていない）
 */
import { createRoot } from 'react-dom/client';
import type { Det } from './data';
import { Debate } from './Debate';

const q = new URLSearchParams(location.search);
const list = (k: string) => (q.get(k) ?? '').split(',').filter(Boolean);

createRoot(document.getElementById('root')!).render(<Debate debate={q.get('d') === 'n' ? 'dn' : q.get('d') === '0' ? 'd0' : q.get('d') === '1' ? 'd1' : q.get('d') === '3' ? 'd3' : q.get('d') === '4' ? 'd4' : q.get('d') === '5' ? 'd5' : 'd2'} lack={list('lack')} out={list('out') as Det[]} />);
