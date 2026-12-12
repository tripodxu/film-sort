import { describe, expect, it } from "vitest";
import { buildProfileSyncBody, createProfileWriter, isCurrentGeneration } from "./profileSync";
import type { ArtisticProfile } from "./profile";

const profile = {
  version: 2,
  profileId: "p",
  profileName: "n",
  updatedAt: "2026-09-25T00:00:00.000Z",
  rankings: [],
} as unknown as ArtisticProfile;

describe("buildProfileSyncBody", () => {
  it("omits the notes field entirely when not included", () => {
    const body = buildProfileSyncBody(profile, {}, false);
    expect(Object.hasOwn(body, "notes")).toBe(false);
    expect(body.profile).toBe(profile);
  });

  it("includes an explicit empty notes object when requested", () => {
    const body = buildProfileSyncBody(profile, {}, true);
    expect(Object.hasOwn(body, "notes")).toBe(true);
    expect(body.notes).toEqual({});
  });

  it("carries the notes map through when included", () => {
    const body = buildProfileSyncBody(profile, { "work-1": "批注" }, true);
    expect(body.notes).toEqual({ "work-1": "批注" });
  });
});

describe("isCurrentGeneration", () => {
  it("accepts only the exact current generation", () => {
    expect(isCurrentGeneration(3, 3)).toBe(true);
    expect(isCurrentGeneration(3, 2)).toBe(false);
    expect(isCurrentGeneration(3, 4)).toBe(false);
  });
});

describe("画像同步队列", () => {
  it("慢 PUT 期间只补发最新画像和批注，保留后台保存要求", async () => {
    let state = buildProfileSyncBody(profile, { a: "初稿" }, true);
    const calls: Array<[string, boolean]> = [];
    let release!: () => void;
    const first = new Promise<void>((resolve) => {
      release = resolve;
    });
    const writer = createProfileWriter(
      () => state,
      async (body, keepalive) => {
        calls.push([body, keepalive]);
        await first;
        return true;
      },
      () => {},
    );
    const result = writer.save();
    await Promise.resolve();
    state = buildProfileSyncBody(profile, { a: "改动" }, true);
    writer.save("background");
    state = buildProfileSyncBody({ ...profile, profileName: "新版" }, {}, true);
    writer.save();
    release();
    expect(await result).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual([JSON.stringify(state), true]);
    await writer.save();
    expect(calls).toHaveLength(2);
  });

  it("关闭旧会话后，即使请求没有遵守 abort 也不再重试或报告成功", async () => {
    const statuses: string[] = [];
    let finish!: (ok: boolean) => void;
    const writer = createProfileWriter(
      () => ({ profile }),
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
      (s) => statuses.push(s),
    );
    const result = writer.save();
    await Promise.resolve();
    writer.save();
    writer.close();
    finish(true);
    expect(await result).toBe(false);
    expect(await writer.save()).toBe(false);
    expect(statuses).toEqual(["saving"]);
  });

  it("已恢复的快照不重复上传，写失败后相同内容可以重试", async () => {
    const initial = { profile, notes: {} };
    let current = initial;
    let attempts = 0;
    const writer = createProfileWriter(
      () => current,
      async () => ++attempts > 1,
      () => {},
      initial,
    );
    expect(await writer.save()).toBe(true);
    expect(attempts).toBe(0);
    current = { profile, notes: { a: "新批注" } };
    expect(await writer.save()).toBe(false);
    expect(await writer.save()).toBe(true);
    expect(attempts).toBe(2);
    expect(await writer.save("manual")).toBe(true);
    expect(attempts).toBe(3);
  });
});
