#!/usr/bin/env node
/** npm run build 后运行 node scripts/ui-data.mjs [站点 URL]。独立浏览器上下文，所有 API 均在浏览器本地拦截。 */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { preview } from "vite";

const server = process.argv[2] ? null : await preview({ preview: { host: "127.0.0.1", port: 0 } });
const base = new URL(process.argv[2] ?? server.resolvedUrls.local[0]).origin;
const browser = await chromium.launch().catch(() => chromium.launch({ channel: "msedge" }));
const stamp = "2026-01-01T00:00:00.000Z";
function profile(id) {
  return {
    version: 2,
    profileId: id,
    profileName: id,
    updatedAt: stamp,
    rankings: [
      {
        version: 1,
        profileId: id,
        profileName: id,
        kind: "film",
        collectionTitle: id,
        createdAt: stamp,
        items: [
          { id: id + "1", title: "A", rank: 1 },
          { id: id + "2", title: "B", rank: 2 },
        ],
      },
    ],
  };
}
const local = profile("local");
const cloud = profile("cloud");
const ownNotes = {
  "ranking:film:local": "list",
  "work:film:local1": "work",
  "profile:local": "own",
};
const cloudNotes = { "ranking:film:cloud": "other" };
const read = (page, key) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem("art-rank:" + k)), key);
const lifecycle = (page) =>
  page.evaluate(() => {
    window.dispatchEvent(new Event("pagehide"));
    window.dispatchEvent(new Event("online"));
  });
const button = (page, name) => page.getByRole("button", { name });
const account = (page) => page.locator("header button:has(.sync-dot)").first();
const event = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
async function scenario(
  label,
  { path = "/myself", initial = local, notes = ownNotes, signedIn = true, api },
  check,
) {
  const page = await browser.newPage({ serviceWorkers: "block", reducedMotion: "reduce" });
  page.setDefaultTimeout(10000);
  const errors = [];
  const writes = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    ({ initial, notes, signedIn }) => {
      localStorage.setItem("art-rank:guide-dismissed", "1");
      if (signedIn) localStorage.setItem("art-rank:account-token", "fixture");
      if (initial) localStorage.setItem("art-rank:library:v2", JSON.stringify(initial));
      localStorage.setItem("art-rank:notes", JSON.stringify(notes));
    },
    { initial, notes, signedIn },
  );
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    if (url.origin !== base) return route.abort();
    if (!url.pathname.startsWith("/api/"))
      return method === "GET" ? route.continue() : route.abort();
    const key = method + " " + url.pathname;
    if (key === "PUT /api/account/profile") writes.push(req.postDataJSON());
    const result = await api?.(key, req);
    const json =
      key === "GET /api/account/profile"
        ? { email: "test@example.com", profile: cloud, notes: cloudNotes }
        : { collections: [] };
    await route.fulfill(result ?? { json }).catch(() => {});
  });
  try {
    await page.goto(base + path, { waitUntil: "domcontentloaded" });
    await check(page, writes);
    assert.deepEqual(errors, []);
    console.log("PASS", label);
  } catch (e) {
    console.error(
      "FAIL",
      label,
      page.url(),
      (await page.locator("body").innerText()).slice(0, 380),
    );
    throw e;
  } finally {
    await page.close();
  }
}

try {
  await scenario("冲突待决、取消、切后台、重新联网和退出均不写云端", {}, async (page, writes) => {
    const cancel = button(page, /取消，各自保留|Cancel, keep both/);
    await cancel.waitFor();
    await lifecycle(page);
    await page.waitForTimeout(1100);
    assert.deepEqual(await read(page, "notes"), ownNotes);
    await cancel.click();
    await lifecycle(page);
    await account(page).click();
    const logout = button(page, /退出登录|Sign out$/).last();
    page.once("dialog", (dialog) => dialog.dismiss());
    await logout.click();
    assert.deepEqual(await read(page, "library:v2"), local);
    page.once("dialog", (dialog) => dialog.accept());
    await logout.click();
    await page.waitForFunction(() => !localStorage.getItem("art-rank:account-token"));
    assert.equal(writes.length, 0);
  });

  let reads = 0;
  await scenario(
    "首次读取失败，联网先重读，明确合并后仅上传一次",
    {
      api(key) {
        if (key === "GET /api/account/profile" && ++reads === 1) return { status: 503, json: {} };
      },
    },
    async (page, writes) => {
      await page.locator('.sync-dot[data-status="error"]').first().waitFor({ state: "attached" });
      await lifecycle(page);
      await button(page, /增量合并到云端|Merge to cloud/).waitFor();
      assert.equal(reads, 2);
      assert.equal(writes.length, 0);
      const saved = page.waitForResponse(
        (r) => r.url().endsWith("/api/account/profile") && r.request().method() === "PUT",
      );
      await button(page, /增量合并到云端|Merge to cloud/).click();
      await saved;
      assert.equal(writes.length, 1);
      assert.equal(writes[0].profile.rankings.length, 2);
      assert.equal(writes[0].notes["ranking:film:local"], "list");
      assert.equal(writes[0].notes["ranking:film:cloud"], "other");
    },
  );

  await scenario("使用云端数据时画像和批注一起替换", {}, async (page, writes) => {
    await button(page, /使用云端数据|Use cloud data/).click();
    await page.waitForFunction(
      () => JSON.parse(localStorage.getItem("art-rank:library:v2")).profileId === "cloud",
    );
    await lifecycle(page);
    assert.deepEqual(await read(page, "notes"), cloudNotes);
    assert.equal(writes.length, 0);
  });

  await scenario(
    "只有批注冲突时不重复追加榜单，手动保存真实请求云端",
    {
      api(key) {
        if (key === "GET /api/account/profile")
          return {
            json: {
              email: "test@example.com",
              profile: local,
              notes: { "profile:local": "remote" },
            },
          };
      },
    },
    async (page, writes) => {
      await button(page, /增量合并到云端|Merge to cloud/).click();
      await page.locator('.sync-dot[data-status="saved"]').first().waitFor({ state: "attached" });
      assert.equal(writes[0].profile.rankings.length, 1);
      assert.equal(writes[0].notes["profile:local"], "own");
      await account(page).click();
      const sent = page.waitForResponse(
        (r) => r.url().endsWith("/api/account/profile") && r.request().method() === "PUT",
      );
      await button(page, /同步到云端|Sync to cloud/).click();
      await sent;
      assert.equal(writes.length, 2);
    },
  );

  const delay = event();
  let puts = 0;
  await scenario(
    "慢写期间的下一次保存包含最新编辑",
    {
      api: async (key) => {
        if (key === "GET /api/account/profile")
          return { json: { email: "test@example.com", profile: null, notes: {} } };
        if (key === "PUT /api/account/profile" && ++puts === 1) await delay.promise;
      },
    },
    async (page, writes) => {
      await page.locator('.sync-dot[data-status="saving"]').first().waitFor({ state: "attached" });
      const name = page.locator("#profile-name");
      await name.fill("latest");
      await name.blur();
      await lifecycle(page);
      const saved = page.waitForResponse(
        (r) =>
          r.url().endsWith("/api/account/profile") &&
          r.request().postDataJSON()?.profile?.profileName === "latest",
      );
      delay.resolve();
      await saved;
      assert.deepEqual(
        writes.map((w) => w.profile.profileName),
        ["local", "latest"],
      );
    },
  );

  let share;
  await scenario(
    "单榜分享只发送当前榜单及作品的批注",
    {
      initial: { ...local, rankings: [...local.rankings, ...cloud.rankings] },
      signedIn: false,
      notes: { ...ownNotes, ...cloudNotes },
      api(key, req) {
        if (key === "POST /api/share") {
          share = req.postDataJSON();
          return { json: { url: base + "/share/12345678" } };
        }
      },
    },
    async (page) => {
      await page.locator(".rank-menu-wrap > button").click();
      await page.getByRole("menuitem", { name: /分享链接|Share link/ }).click();
      const done = page.waitForResponse((r) => r.url().endsWith("/api/share"));
      await button(page, /30 天|30 days/).click();
      await done;
      assert.equal(share.profile.rankings.length, 1);
      assert.deepEqual(share.notes, { "ranking:film:local": "list", "work:film:local1": "work" });
    },
  );

  const ai = event();
  await scenario(
    "手动保存重名榜后 AI 迟到不覆盖",
    {
      signedIn: false,
      api: async (key) => {
        if (key === "POST /api/ai/jev-rank") {
          await ai.promise;
          return { json: { ok: true, order: [1, 0], scores: [1, 0] } };
        }
      },
    },
    async (page) => {
      await page.locator(".rank-menu-wrap > button").click();
      await page.getByRole("menuitem", { name: /重新排序|Re-rank/ }).click();
      const sent = page.waitForRequest((r) => r.url().endsWith("/api/ai/jev-rank"));
      await button(page, /AI 快排|AI quick rank/).click();
      await sent;
      await button(page, /仅保存不排序|Save without sorting/).click();
      await page.waitForURL("**/myself");
      const reply = page.waitForResponse((r) => r.url().endsWith("/api/ai/jev-rank"));
      ai.resolve();
      await reply;
      await page.locator(".rank-heading").getByText("local（2）", { exact: true }).waitFor();
      const result = await read(page, "library:v2");
      assert.equal(result.rankings.length, 2);
      assert.equal(result.rankings[1].items[0].title, "A");
    },
  );

  const refresh = event();
  let collectionReads = 0;
  await scenario(
    "删除清单后旧刷新结果不能复活已删项",
    {
      path: "/catalog/source",
      initial: null,
      notes: {},
      api: async (key) => {
        if (key === "GET /api/account/profile")
          return { json: { email: "test@example.com", profile: null, notes: {} } };
        if (key === "GET /api/account/collections") {
          if (++collectionReads === 2) await refresh.promise;
          return {
            json: {
              collections: [
                { id: 5, title: "private-list", kind: "film", items: local.rankings[0].items },
              ],
            },
          };
        }
      },
    },
    async (page) => {
      await page.getByRole("tab", { name: /我的清单|My list/ }).click();
      const row = page.locator(".cloud-collection-row");
      await row.waitFor();
      const sent = page.waitForRequest((r) => r.url().endsWith("/api/account/collections"));
      await page.locator(".cloud-collections-heading button").click();
      await sent;
      await row.locator("button").last().click();
      await row.waitFor({ state: "detached" });
      refresh.resolve();
      await page.waitForTimeout(200);
      assert.equal(await row.count(), 0);
    },
  );
} finally {
  await browser.close();
  await server?.close();
}
