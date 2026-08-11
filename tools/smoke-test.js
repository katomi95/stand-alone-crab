#!/usr/bin/env node
/**
 * 起動 → 全ステージ通過 → エンディング到達までを自動で確認するスモークテスト。
 *
 *   npm i -D playwright-core   (または playwright)
 *   npm run smoke
 *
 * 目標地点へのテレポート、ハック、撃破をスクリプトから直接叩くので、
 * 「進行不能（ソフトロック）が発生していないか」と「例外が出ていないか」を短時間で確認できます。
 * ヘッドレスのソフトウェアレンダリングでは数 fps しか出ないため、
 * フレームレートの評価には使えません。
 */
const path = require('path');
const FILE = 'file://' + path.join(__dirname, '..', 'index.html');

let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch (e) {
  try { ({ chromium } = require('playwright')); }
  catch (e2) {
    console.error('playwright-core が見つかりません:  npm i -D playwright-core');
    process.exit(1);
  }
}

(async () => {
  const launchOpts = {
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'],
  };
  if (process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH;

  const browser = await chromium.launch(launchOpts);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push('[pageerror] ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('[console] ' + m.text()); });

  await page.goto(FILE);
  await page.waitForTimeout(2500);
  await page.click('#startBtn');
  await page.waitForTimeout(1200);
  await page.click('#skipBtn').catch(() => { });
  await page.waitForFunction(() => window.__G.state === 'play', null, { timeout: 60000 });
  console.log('▸ ゲーム開始');

  const seen = new Set();
  for (let i = 0; i < 90; i++) {
    const s = await page.evaluate(() => ({
      stage: window.__G.stage, phase: window.__L.phase, state: window.__G.state,
      marker: window.__L.marker ? [window.__L.marker.x, window.__L.marker.z, window.__L.marker.label] : null,
    }));
    const key = `${s.stage}/${s.phase}/${s.state}`;
    if (!seen.has(key)) { seen.add(key); console.log('  ', key, s.marker ? JSON.stringify(s.marker) : ''); }
    if (s.state === 'ending') { console.log('▸ エンディング到達'); break; }
    if (s.state !== 'play') { await page.waitForTimeout(2000); continue; }

    if (s.marker) {
      await page.evaluate(([x, z]) => {
        window.__P.pos.set(x, 0, z); window.__P.camTarget.set(x, 0, z);
      }, [s.marker[0], s.marker[1]]);
    }
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      window.__H.list.slice().forEach(h => { if (!h.done && h.onHack) { h.done = true; h.onHack(h); } });
    });
    await page.waitForTimeout(600);
    await page.evaluate(() => window.__E.list.forEach(e => { if (!e.dead) window.__kill(e); }));
    await page.waitForTimeout(1800);
  }

  // クライマックス演出を待つ
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate(() => window.__G.state) === 'ending') break;
    await page.waitForTimeout(3000);
  }
  const finalState = await page.evaluate(() => window.__G.state);
  await browser.close();

  console.log('最終状態:', finalState);
  console.log('エラー:', errors.length ? '\n' + errors.join('\n') : 'なし');
  process.exit(finalState === 'ending' && errors.length === 0 ? 0 : 1);
})();
