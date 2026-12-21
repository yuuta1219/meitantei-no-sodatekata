/**
 * ログ（読んだ行）を、章ごとに残す（12/22。β版の感想「選択肢を選んだら、選ぶ前のログが消える」「ログを1章・2章ごとに見たい」）。
 * 紙芝居が切りかわっても消えない。localStorage の smaho.log に残すので、「つづきから」・ロードでも前の章が読める。
 * 「はじめから」で消す（App.tsx）。紙芝居は、行を出すたびに pushLog（同じ行は2回入れない）。
 */
import { useSyncExternalStore } from 'react';
import type { StoryLine } from './script';

export interface LogChapter {
  name: string;
  lines: StoryLine[];
  /** 入れた行のしるし（同じ行を2回入れない）。「<紙芝居のしるし>:<ページ>:<行>」 */
  seen: string[];
}

const KEY = 'smaho.log';
/** 残す行の上限（古い章から消す） */
const MAX_LINES = 6000;

function load(): LogChapter[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
let log: LogChapter[] | null = null;
const listeners = new Set<() => void>();
const all = () => (log ??= load());
let saveTimer = 0;
function changed() {
  log = [...all()];
  listeners.forEach((f) => f());
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(all()));
    } catch {
      /* 残せなくても、このあいだは読める */
    }
  }, 400);
}

/** 1行入れる。chapter = 章の名前（同じ名前の章があれば、そこへ足す。ロードで前の章にもどっても、章のタブがふえない）、mark = 同じ行を2回入れないためのしるし */
export function pushLog(chapter: string, line: StoryLine, mark: string): void {
  const cs = all();
  let c = cs.find((x) => x.name === chapter);
  if (!c) {
    c = { name: chapter, lines: [], seen: [] };
    cs.push(c);
  }
  lastName = chapter;
  if (c.seen.includes(mark)) return;
  c.seen.push(mark);
  c.lines.push(line);
  let n = cs.reduce((a, x) => a + x.lines.length, 0);
  while (n > MAX_LINES && cs.length > 1) n -= cs.shift()!.lines.length;
  changed();
}

/** いちばん最近、行を出した章の名前（ログを開いたとき、その章のタブを出す） */
let lastName = '';
export const lastChapter = (): string => lastName;

export function clearLog(): void {
  log = [];
  changed();
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const useLog = (): LogChapter[] => useSyncExternalStore(subscribe, all, all);
