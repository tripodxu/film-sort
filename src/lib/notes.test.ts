import { describe, expect, it } from "vitest";
import { importCollection } from "./collections";
import { mergeRanking, parseProfile } from "./profile";
import { mergeProfileNotes, notesForRanking, reconcileCloudNotes } from "./notes";

describe("单榜批注范围", () => {
  it("仅带目标榜单和该媒介的榜内作品，排除画像、其他榜单和空批注", () => {
    const ranking = {
      kind: "film" as const,
      collectionTitle: "A:B",
      items: [
        { id: "x:1", title: "X", rank: 1 },
        { id: "y", title: "Y", rank: 2 },
      ],
    };
    const notes = {
      "profile:p": "画像",
      "ranking:film:A:B": "本榜",
      "ranking:film:A": "别榜",
      "work:film:x:1": "作品",
      "work:film:y": "  ",
      "work:film:x": "其他",
      "work:book:x:1": "其他媒介",
    };
    expect(notesForRanking(ranking, notes)).toEqual({
      "ranking:film:A:B": "本榜",
      "work:film:x:1": "作品",
    });
    expect(notes["profile:p"]).toBe("画像");
  });

  it("同类清单分别导入后，首项不会共用批注键", () => {
    const a = importCollection("film", "A,B");
    const b = importCollection("film", "C,D");
    expect(a.works[0].id).not.toBe(b.works[0].id);
  });
});

it("导入的画像和重名榜单批注跟随新键，不覆盖已有批注或混入未选作品", () => {
  const source = parseProfile({
    version: 1,
    profileId: "old",
    profileName: "影迷",
    kind: "film",
    collectionTitle: "A",
    createdAt: "2026-11-09",
    items: [{ id: "a", title: "A", rank: 1 }],
  });
  const base = mergeRanking(null, {
    ...source.rankings[0],
    items: [{ id: "b", title: "B", rank: 1 }],
  });
  const merged = mergeRanking(base, source.rankings[0]);
  const notes = mergeProfileNotes(
    source,
    merged,
    {
      "profile:old": "原画像",
      "ranking:film:A": "原批注",
      "work:film:a": "传入",
      "work:film:b": "无关",
    },
    { "ranking:film:A": "保留", "work:film:a": "已有" },
  );
  expect(notes).toEqual({
    [`profile:${merged.profileId}`]: "原画像",
    "ranking:film:A（2）": "原批注",
    "ranking:film:A": "保留",
    "work:film:a": "已有",
  });
});

it("读取期间修改、新增和删除的批注优先于迟到响应，最后一条也能删除", () => {
  const remote = { a: "旧", b: "待删", c: "来自云端" };
  const result = reconcileCloudNotes({ a: "原文", b: "待删" }, { a: "修改", d: "新增" }, remote);
  expect(result).toEqual({ notes: { a: "修改", c: "来自云端", d: "新增" }, conflict: false });
  expect(reconcileCloudNotes({ a: "之前" }, {}, { a: "之前" }).notes).toEqual({});
  expect(reconcileCloudNotes({ a: "本地" }, { a: "本地" }, { a: "云端" }).conflict).toBe(true);
});
