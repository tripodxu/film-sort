import { describe, expect, it } from "vitest";
import worker, { type Env } from "./index";

async function send(event: string, payload: Record<string, string | number>) {
  const origin = "https://sort.logicc.top";
  const request = new Request(`${origin}/api/events`, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ event_name: event, session_id: "fixture-session-id", payload }),
  });
  return worker.fetch(request, {} as Env, { waitUntil() {} } as unknown as ExecutionContext);
}

describe("首页与排序入口的匿名事件", () => {
  it("接受客户端现有的访问和开始排序请求，无数据库时返回可用性状态", async () => {
    const visit = await send("visit", { lang: "zh", app_version: "2.0.0" });
    expect(visit.status).toBe(202);
    expect(await visit.json()).toMatchObject({ stored: false, reason: "analytics_unavailable" });
    const start = await send("sorting_started", {
      mode: "film",
      item_count: 16,
      top_k: 10,
      rank_mode: "classic",
    });
    expect(start.status).toBe(202);
  });

  it("入口字段隔离，作品标题和未知事件继续被拒绝", async () => {
    for (const event of ["visit", "sorting_started", "ranking_completed"]) {
      const response = await send(event, { title: "private" });
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ error: "private_payload_field" });
    }
    expect((await send("visit", { mode: "book" })).status).toBe(400);
    expect((await send("ranking_completed", { lang: "zh" })).status).toBe(400);
    expect((await send("unknown", {})).status).toBe(400);
  });
});
