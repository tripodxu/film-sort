import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Env } from "./index";
import { plazaRoute } from "./plaza";

const { DatabaseSync } = createRequire(import.meta.url)(
  "node:sqlite",
) as typeof import("node:sqlite");
const token = "t".repeat(40);
const root = "https://example.com/api/plaza/posts";
let raw: InstanceType<typeof DatabaseSync>;

// 执行路由实际生成的 SQL 和 D1 batch 的事务边界，避免仅检查占位符序号。
const db = {
  prepare(sql: string) {
    return {
      bind(...args: never[]) {
        const stmt = raw.prepare(sql);
        return {
          first: async () => stmt.get(...args) ?? null,
          all: async () => ({ results: stmt.all(...args) }),
          run: async () => ({ meta: stmt.run(...args) }),
        };
      },
    };
  },
  async batch(statements: Array<{ run: () => Promise<unknown> }>) {
    raw.exec("BEGIN");
    try {
      const results = [];
      for (const stmt of statements) results.push(await stmt.run());
      raw.exec("COMMIT");
      return results;
    } catch (e) {
      raw.exec("ROLLBACK");
      throw e;
    }
  },
};
function request(path: string, method: string, body?: unknown) {
  return plazaRoute(
    new Request(root + path, {
      method,
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
    { DB: db } as unknown as Env,
  );
}

beforeEach(() => {
  raw = new DatabaseSync(":memory:");
  raw.exec(`
    CREATE TABLE user_accounts (id INTEGER PRIMARY KEY, email TEXT, nickname TEXT, disabled_at TEXT);
    CREATE TABLE user_sessions (token TEXT PRIMARY KEY, user_id INTEGER, expires_at TEXT);
    INSERT INTO user_accounts VALUES (1,'a@example.com','user',NULL);
    INSERT INTO user_sessions VALUES ('${token}',1,datetime('now','+1 hour'));
  `);
  for (const file of ["0011_plaza", "0012_plaza_description"])
    raw.exec(readFileSync(new URL(`../migrations/${file}.sql`, import.meta.url), "utf8"));
  raw
    .prepare(
      "INSERT INTO plaza_posts (user_id, post_type, collection_title, items, description, notes) VALUES (1, 'profile', 'A', ?, 'old', ?)",
    )
    .run(
      JSON.stringify(
        ["A", "B", "C", "D"].map((title) => ({ items: [{ title }, { title: "other" }] })),
      ),
      JSON.stringify({ "profile:p": "old" }),
    );
});
afterEach(() => raw.close());

describe("广场 SQL 契约", () => {
  const fields = () => raw.prepare("SELECT description, notes FROM plaza_posts WHERE id=1").get();
  it("只更新传入的列，明确清除描述和最后一条公开批注", async () => {
    const old = fields();
    expect((await request("/1", "PUT", { is_public: false })).ok).toBe(true);
    expect(fields()).toEqual(old);
    expect((await request("/1", "PUT", { description: null })).ok).toBe(true);
    expect(fields()).toEqual({ ...old, description: null });
    expect((await request("/1", "PUT", { notes: null })).ok).toBe(true);
    expect(fields()).toEqual({ description: null, notes: null });
    const notes = { "profile:p": "new" };
    expect((await request("/1", "PUT", { notes, description: "new" })).ok).toBe(true);
    expect(fields()).toEqual({ description: "new", notes: JSON.stringify(notes) });
    expect((await request("/1", "PUT", { notes: {}, description: "  " })).ok).toBe(true);
    expect(fields()).toEqual({ description: null, notes: null });
  });
  it("拒绝损坏的数据，不能把无效更新当作清空", async () => {
    const old = fields();
    for (const body of [
      { notes: [] },
      { notes: { x: 1 } },
      { notes: "{" },
      { description: 42 },
      { description: "a".repeat(501) },
      { items: Array.from({ length: 21 }, () => ({ items: [{ title: "X" }] })) },
    ]) {
      expect((await request("/1", "PUT", body)).status).toBe(400);
      expect(fields()).toEqual(old);
    }
  });
  it("画像取前三份榜单的第一件，普通帖子取前三件", async () => {
    raw
      .prepare(
        "INSERT INTO plaza_posts (user_id,post_type,collection_title,items) VALUES (1,'ranking','B',?)",
      )
      .run(JSON.stringify(["X", "Y", "Z", "extra"].map((title) => ({ title }))));
    const result = await request("", "GET");
    const { posts, limit } = (await result.json()) as {
      limit: number;
      posts: Array<{ id: number; top_items: unknown[] }>;
    };
    expect(limit).toBe(20);
    expect(posts.find((p) => p.id === 1)?.top_items).toEqual([
      { title: "A" },
      { title: "B" },
      { title: "C" },
    ]);
    expect(posts.find((p) => p.id === 2)?.top_items).toEqual([
      { title: "X" },
      { title: "Y" },
      { title: "Z" },
    ]);
  });
  it("重算计数失败时点赞行跟随事务回滚", async () => {
    raw.exec(
      "CREATE TRIGGER fail_count BEFORE UPDATE OF like_count ON plaza_posts BEGIN SELECT RAISE(ABORT, 'recount failed'); END",
    );
    await expect(request("/1/like", "POST")).rejects.toThrow("recount failed");
    expect(raw.prepare("SELECT COUNT(*) AS n FROM plaza_likes").get()?.n).toBe(0);
    raw.exec("DROP TRIGGER fail_count");
    for (const liked of [true, false]) {
      expect(await (await request("/1/like", "POST")).json()).toEqual({ liked });
      expect(raw.prepare("SELECT like_count FROM plaza_posts").get()?.like_count).toBe(
        Number(liked),
      );
    }
  });
});
