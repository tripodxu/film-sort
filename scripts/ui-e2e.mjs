#!/usr/bin/env node
/**
 * 浏览器级冒烟（node scripts/ui-e2e.mjs [baseUrl]）。
 *
 * 起因：台账上「无驱动浏览器」连续留红四次（迭代 7/9/11/回归审查修复）——
 * 焦点陷阱与懒加载兜底这类行为只有真浏览器验得了。本脚本对线上跑只读交互，
 * 不登录、不写任何服务端状态；首选用法：
 *
 *   npx playwright install chromium   # 首次；浏览器装在 %LOCALAPPDATA%\ms-playwright
 *   npm run e2e                       # 默认打 sort.logicc.top
 *   node scripts/ui-e2e.mjs http://127.0.0.1:8787   # 或本地 wrangler dev
 *
 * 用例与修复的对应关系（回归审查 2026-10）：
 *  T1 首页加载 + 顶栏 SettingsMenu 懒 chunk 就位、菜单开合
 *  T2 拦掉 SettingsMenu chunk ⇒ 页面不许白屏（ErrorBoundary 兜底，修复#1）
 *  T3 拦掉 OrbScene chunk ⇒ 装饰组件失败不许拖死首页（修复#5）
 *  T4 广场帖子点作品 ⇒ 详情弹窗数据到达后焦点不许被抢回关闭按钮（修复#2/#3）
 *     —— 仅广场确实为空时记 SKIP，元素定位或焦点检查失败均报错。
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const base = (process.argv[2] ?? "https://sort.logicc.top").replace(/\/+$/, "");
const shotDir = ".tmp/ui-e2e";
mkdirSync(shotDir, { recursive: true });

const results = [];
function record(name, status, note = "") {
  results.push({ name, status });
  const mark = status === "pass" ? "✅" : status === "skip" ? "⏭️ " : "❌";
  console.log(`${mark} ${name}${note ? ` — ${note}` : ""}`);
}

async function shot(page, name) {
  await page.screenshot({ path: `${shotDir}/${name}.png`, fullPage: false }).catch(() => {});
}

/** 首次访问会弹引导层（挡住整页点击），每个新 context 都要先点掉。 */
async function dismissGuide(page) {
  // domcontentloaded 时 React 可能尚未挂载，立刻 count() 会得到 0 并漏关引导。
  const guideDialog = page.locator('[role="dialog"][aria-labelledby="guide-heading"]');
  await guideDialog.waitFor({ state: "attached", timeout: 2500 }).catch(() => {});
  if ((await guideDialog.count()) === 0) return;
  const gotIt = guideDialog.locator("button", { hasText: /知道了|Got it/ }).first();
  // 长引导在 1280x720 内是滚动容器：底部按钮被裁剪时 isVisible() 为 false。
  // 先滚进可视区再判断，否则会静默跳过关闭，让 backdrop 拦住后续所有点击。
  await gotIt.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
  if (!(await gotIt.isVisible().catch(() => false))) return;
  await gotIt.click({ timeout: 3000 });
  await gotIt.waitFor({ state: "hidden", timeout: 3000 }).catch(() => {});
}

// 下载失败的常见替代：Windows 自带的 Edge 就是 Chromium 内核（channel 名是
// "msedge"），启动不需要任何浏览器下载。顺序：playwright 自带 chromium →
// 本地残留的旧版 chromium（若有）→ 系统 Edge → 系统 Chrome。
let lastLaunchError = null;
const browser = await (async () => {
  const leftover = `${process.env.LOCALAPPDATA ?? ""}\\ms-playwright\\chromium-1223\\chrome-win64\\chrome.exe`;
  for (const options of [
    undefined,
    { executablePath: leftover },
    { channel: "msedge" },
    { channel: "chrome" },
  ]) {
    try {
      return await chromium.launch(options);
    } catch (error) {
      lastLaunchError = error;
    }
  }
  throw lastLaunchError;
})();

// ── T1：正常加载 + 顶栏懒菜单 ────────────────────────────────────────────
try {
  const page = await browser.newPage();
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await dismissGuide(page);
  const settings = page
    .locator('button.icon-button[title="设置"], button.icon-button[title="Settings"]')
    .first();
  await settings.waitFor({ state: "visible", timeout: 25000 });
  record("T1a 首页加载，SettingsMenu 懒 chunk 就位（齿轮可见）", "pass");

  // 关闭欢迎引导后焦点落在 main，浏览器会把页头滚出视口；Playwright 的可见
  // 判定只要求非空盒，不会替我们保证命中点。点击前显式滚回按钮。
  await settings.scrollIntoViewIfNeeded();
  await settings.click();
  const menu = page.locator('[role="menu"]').first();
  await menu.waitFor({ state: "visible", timeout: 8000 });
  record("T1b 设置菜单打开", "pass");
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden", timeout: 5000 }).catch(async () => {
    await page.mouse.click(10, 300);
    await menu.waitFor({ state: "hidden", timeout: 3000 });
  });
  record("T1c 菜单关闭（Esc 或点外）", "pass");
  await page.close();
} catch (error) {
  record("T1 首页加载/设置菜单", "fail", String(error).split("\n")[0]);
}

// ── T2/T3：chunk 加载失败被边界兜住（拦截产物请求模拟发版换代 404）─────────
for (const [name, chunkPattern, mustStay] of [
  ["T2 SettingsMenu chunk 失败不白屏", /\/assets\/SettingsMenu-[^/]+\.js$/, "footer"],
  ["T3 OrbScene chunk 失败不拖死首页", /\/assets\/OrbScene-[^/]+\.js$/, "footer"],
]) {
  try {
    const context = await browser.newContext();
    let intercepted = false;
    await context.route(chunkPattern, (route) => {
      intercepted = true;
      return route.abort("failed");
    });
    const page = await context.newPage();
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
    if (name.startsWith("T3")) {
      await page.locator(".cover-print").waitFor({ state: "visible" });
      await page.locator(".cover-picker select").selectOption("plasma");
      await page.locator(".orb-scene-fallback").waitFor({ state: "visible" });
    }
    await page.waitForTimeout(4000); // 给懒加载失败留出抛错窗口
    const bodyText = await page.evaluate(() => document.body.innerText);
    const footerVisible = await page
      .locator("footer")
      .isVisible()
      .catch(() => false);
    const blank = bodyText.trim().length < 100;
    const errored = /Something went wrong/.test(bodyText);
    if (!intercepted) {
      record(name, "fail", "没有拦截到目标模块请求");
    } else if (!footerVisible || blank || errored) {
      await shot(page, name.replace(/\s/g, "_"));
      record(name, "fail", `footer=${footerVisible} blank=${blank} errorPage=${errored}`);
    } else {
      record(name, "pass", mustStay === "footer" ? "页脚仍在、无报错页" : "");
    }
    await context.close();
  } catch (error) {
    record(name, "fail", String(error).split("\n")[0]);
  }
}

// ── T4：键盘打开作品详情，响应到达时不抢焦点，关闭后归还给原作品 ──────
const focusCheck = "T4 详情弹窗初始焦点、异步更新与关闭归还";
const focusPage = await browser.newPage({ serviceWorkers: "block" });
try {
  await focusPage.goto(`${base}/plaza`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await dismissGuide(focusPage);
  // 加载中的骨架也有 .plaza-sticker，真正的帖子才有标题按钮。
  const post = focusPage.locator(".plaza-sticker-link").first();
  const empty = focusPage
    .locator(".empty-state")
    .filter({ hasText: /广场还没有内容|The plaza is empty/ });
  await post.or(empty).first().waitFor({ state: "visible", timeout: 20000 });
  if (await empty.isVisible()) {
    record(focusCheck, "skip", "广场暂无帖子");
  } else {
    await post.click();
    await focusPage.waitForURL(/\/plaza\/\d+/, { timeout: 10000 });
    const poster = focusPage
      .locator('.plaza-post-detail .ranking-card-poster[role="button"]')
      .first();
    const dialog = focusPage.locator(".detail-dialog");
    const close = dialog.getByRole("button", { name: /^(关闭|Close)$/ });
    // 先移开焦点再放行真实的详情请求，避免缓存命中时错过重渲染。
    const release = Promise.withResolvers();
    const detailUrl = /\/api\/[^/]+\/detail\?/;
    await focusPage.route(detailUrl, async (route) => {
      await release.promise;
      await route.continue();
    });
    try {
      await Promise.all([
        focusPage.waitForRequest(detailUrl, { timeout: 20000 }),
        poster.press("Enter", { timeout: 15000 }),
      ]);
      await close.and(focusPage.locator(":focus")).waitFor({ timeout: 5000 });
      await close.blur();
      if (await close.evaluate((button) => document.activeElement === button)) {
        throw new Error("无法在详情请求期间移开关闭按钮的焦点");
      }
    } finally {
      release.resolve();
    }
    const meta = dialog.locator(".detail-meta");
    const noData = dialog.getByText(/暂时没有更多资料|No additional details were found/);
    await meta.or(noData).first().waitFor({ state: "visible", timeout: 35000 });
    if (await close.evaluate((button) => document.activeElement === button)) {
      throw new Error("详情更新后焦点被抢回关闭按钮");
    }
    const loaded = await meta.isVisible();
    await focusPage.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden", timeout: 3000 });
    await poster.and(focusPage.locator(":focus")).waitFor({ timeout: 3000 });
    record(focusCheck, "pass", loaded ? "详情数据已到达" : "已显示无资料提示");
  }
} catch (error) {
  record(focusCheck, "fail", String(error).split("\n")[0]);
} finally {
  await focusPage.close();
}

// ── T5：离线 app shell（PWA Phase 8：预缓存产物后，没访问过的路由也要能开）──
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${base}/`, { waitUntil: "load", timeout: 30000 });
  // 种一份最小画像：离线时 /myself 要能渲染出来，而不是兜底报错页。
  await page.evaluate(() => {
    const now = new Date().toISOString();
    const items = ["花样年华", "蓝色", "一一"].map((title, index) => ({
      id: `e2e-off-${index + 1}`,
      title,
      rank: index + 1,
    }));
    localStorage.setItem(
      "art-rank:library:v2",
      JSON.stringify({
        version: 2,
        profileId: "e2e-offline",
        profileName: "离线用例",
        updatedAt: now,
        rankings: [
          {
            version: 1,
            profileId: "e2e-offline",
            profileName: "离线用例",
            collectionTitle: "离线用例清单",
            kind: "film",
            createdAt: now,
            items,
          },
        ],
      }),
    );
  });
  // main.tsx 在本机禁用自动注册。仅在隔离的本地测试上下文注册构建产物。
  await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) throw new Error("浏览器不支持 Service Worker");
    if (["127.0.0.1", "localhost"].includes(location.hostname)) {
      await navigator.serviceWorker.register("/sw.js");
    }
  });
  // 等待 sw.js 在激活后通过 clients.claim() 接管当前页。使用同步谓词，
  // 避免 waitForFunction 在异步查询返回 Promise 时就提前结束等待。
  await page.waitForFunction(
    () => navigator.serviceWorker.controller?.state === "activated",
    undefined,
    { timeout: 30000 },
  );
  await page.reload({ waitUntil: "load", timeout: 30000 });
  // 本机资源加载很快，等首页懒加载稳定后再模拟断网，避免打断下一次导航。
  // 官网有持续请求，不能把全站网络空闲作为离线用例的前提。
  await page.waitForTimeout(2500);
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));

  await context.setOffline(true);
  const response = await page.goto(`${base}/myself`, {
    waitUntil: "domcontentloaded",
    timeout: 20000,
  });
  const status = response?.status() ?? 0;
  await page.getByText("离线用例").first().waitFor({ state: "visible", timeout: 10000 });
  const text = await page.evaluate(() => document.body.innerText);
  const ok =
    controlled && status === 200 && !/Something went wrong/.test(text) && /离线用例/.test(text);
  if (!ok) await shot(page, "T5_offline_failed");
  record(
    "T5 离线打开未访问过的路由（/myself）",
    ok ? "pass" : "fail",
    `sw=active controlled=${controlled} status=${status} 画像可见=${/离线用例/.test(text)}`,
  );
  await context.setOffline(false);
  await context.close();
} catch (error) {
  record("T5 离线 app shell", "fail", String(error).split("\n")[0]);
}

await browser.close();

const failed = results.filter((r) => r.status === "fail");
console.log(
  `\n${results.filter((r) => r.status === "pass").length} passed / ` +
    `${results.filter((r) => r.status === "skip").length} skipped / ${failed.length} failed` +
    (failed.length ? `（失败截图在 ${shotDir}/）` : ""),
);
process.exit(failed.length ? 1 : 0);
