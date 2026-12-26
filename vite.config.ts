import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * 一枚絵の描きなおしの見くらべ（12/23 本人「今の絵と新しい絵を見比べられるように。新しい絵にするかは、その画面で見て決める」）。
 * 開発サーバーの /remake/ だけで使う（本番には出ない）。art/remake/ の新しい絵の一覧と、本人が選んだ結果（art/remake/choices.json）を読み書きする
 */
function remake(): Plugin {
  const dir = resolve(import.meta.dirname, 'art/remake');
  const file = resolve(dir, 'choices.json');
  const read = (): Record<string, unknown> => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});
  const PICKS = ['new', 'keep', 'redo', ''];
  return {
    name: 'remake-choices',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__remake', (req, res) => {
        res.setHeader('content-type', 'application/json');
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (c) => (body += c));
          req.on('end', () => {
            try {
              // cand = 「新しい絵にする」で選んだ案（art/remake のファイル名。2回目・3回目など、案がいくつかあるので）
              const { key, pick, memo, file: cand = '' } = JSON.parse(body || '{}');
              const okCand = typeof cand === 'string' && (cand === '' || /^[a-z0-9-]+(\.[a-z0-9]+)?\.png$/.test(cand));
              if (typeof key !== 'string' || !/^(?:[a-z0-9]+\/cg-[a-z0-9-]+|bg\/[a-z0-9-]+|sprite\/[a-z0-9-]+)$/.test(key) || !PICKS.includes(pick) || typeof memo !== 'string' || !okCand) {
                res.statusCode = 400;
                res.end('{}');
                return;
              }
              const all = read();
              if (!pick && !memo) delete all[key];
              else all[key] = { pick, file: pick === 'new' ? cand : '', memo, at: new Date().toISOString() };
              writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
              res.end(JSON.stringify(all));
            } catch (e) {
              // 書けなくても、開発サーバーは落とさない
              res.statusCode = 500;
              res.end(JSON.stringify({ error: String(e) }));
            }
          });
          return;
        }
        const files = existsSync(dir)
          ? readdirSync(dir)
              .filter((f) => f.endsWith('.png') && !f.startsWith('ref-') && !f.startsWith('old-'))
              .map((f) => ({ name: f, t: Math.round(statSync(resolve(dir, f)).mtimeMs) }))
          : [];
        // 背景（public/story/bg）と立ち絵（public/sprite）の一覧も（一枚絵の一覧は、ゲームのコードの ALL_CG から）
        const names = (d: string, ext: string) => readdirSync(resolve(import.meta.dirname, d)).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length)).sort();
        res.end(JSON.stringify({ files, choices: read(), bgs: names('public/story/bg', '.jpg'), sprites: names('public/sprite', '.webp') }));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), remake()],
  // 相対パスで出力して、dist/ をどこに置いても（静的ホスティングでも）動くようにする
  base: './',
  server: { port: 5173 },
  build: {
    // ページは3つ: /play/ = ゲーム本体、/lp/ = LP（紹介ページ）、ルート = /play/ へ飛ばすだけ（本番は vercel.json の redirects が先に飛ばす）
    // 12/25 本人「root を紹介告知にしたせいで 54% が root で帰ってる。root に飛んだ瞬間 play に飛ぶように。いまある root は /lp に」
    // 作業用のページ（/check/ など）は入れない＝開発サーバーだけ。public/ に置いたものは全部本番に出るので、作業用のファイルは public/ に置かない
    rollupOptions: {
      input: {
        root: resolve(__dirname, 'index.html'),
        lp: resolve(__dirname, 'lp/index.html'),
        play: resolve(__dirname, 'play/index.html'),
      },
    },
  },
});
