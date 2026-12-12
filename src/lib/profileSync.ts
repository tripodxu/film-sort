// 画像云同步的纯语义层（findings DATA-03/DATA-04）：
//  - 批注的「未提供」与「显式空」必须分开——否则用户清空批注后永远同步不到云端；
//  - 异步响应只有属于当前会话代际才允许落地——旧响应覆盖新会话是跨账户数据污染的入口。
import type { ArtisticProfile } from "./profile";

export interface ProfileSyncBody {
  profile: ArtisticProfile;
  notes?: Record<string, string>;
}

/**
 * 组装画像同步 PUT 请求体。
 * includeNotes=false：整个 notes 字段缺省，服务端语义 = 保留云端旧批注；
 * includeNotes=true：即使空对象也显式携带，服务端语义 = 整体替换（可清空）。
 */
export function buildProfileSyncBody(
  profile: ArtisticProfile,
  notes: Record<string, string>,
  includeNotes: boolean,
): ProfileSyncBody {
  return includeNotes ? { profile, notes } : { profile };
}

/** 会话代际校验：current 是当前代际，received 是发起请求时捕获的代际。 */
export function isCurrentGeneration(current: number, received: number): boolean {
  return current === received;
}

/** 每次成功核对云端才创建一条队列。读新会话、退出或卸载时关闭旧队列。 */
export function createProfileWriter(
  snapshot: () => ProfileSyncBody | null,
  put: (body: string, keepalive: boolean, signal: AbortSignal) => Promise<boolean>,
  status: (value: "saving" | "saved" | "error") => void,
  initial?: ProfileSyncBody,
) {
  const controller = new AbortController();
  let saved = initial && JSON.stringify(initial);
  let running: Promise<boolean> | null = null;
  let pending = false;
  let keepalive = false;
  let manual = false;

  async function drain() {
    // 一次微任务合并同一事件循环的重复触发，并先登记 running。
    await Promise.resolve();
    try {
      let ok = false;
      do {
        const background = keepalive;
        const force = manual;
        pending = keepalive = manual = false;
        const current = snapshot();
        if (!current || controller.signal.aborted) return false;
        const body = JSON.stringify(current);
        if (!force && body === saved) {
          ok = true;
          continue;
        }
        status("saving");
        // 网络失败并不代表服务端没有写入，后续请求须重新确认。
        saved = undefined;
        try {
          ok = await put(body, background, controller.signal);
        } catch {
          ok = false;
        }
        if (controller.signal.aborted) return false;
        if (ok) saved = body;
      } while (pending);
      status(ok ? "saved" : "error");
      return ok;
    } finally {
      running = null;
    }
  }

  return {
    save(mode: "auto" | "background" | "manual" = "auto") {
      if (controller.signal.aborted) return Promise.resolve(false);
      pending = true;
      keepalive ||= mode === "background";
      manual ||= mode === "manual";
      return (running ??= drain());
    },
    close: () => controller.abort(),
  };
}
