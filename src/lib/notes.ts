import type { ArtisticProfile, RankingExport } from "./profile";
import { NOTES_KEY } from "./storageKeys";

export type NoteScope = "profile" | "ranking" | "work";

export function noteKey(scope: NoteScope, ...parts: string[]): string {
  return `${scope}:${parts.join(":")}`;
}

/** 单榜分享、比较和公开发布共用同一批注范围，作品 ID 可能含冒号。 */
export function notesForRanking(
  ranking: Pick<RankingExport, "kind" | "collectionTitle" | "items">,
  notes: Record<string, string>,
): Record<string, string> {
  const keys = [
    noteKey("ranking", ranking.kind, ranking.collectionTitle),
    ...ranking.items.map((work) => noteKey("work", ranking.kind, work.id)),
  ];
  const result: Record<string, string> = {};
  for (const key of keys) {
    if (typeof notes[key] === "string" && notes[key].trim()) result[key] = notes[key];
  }
  return result;
}

/** 合并或导入画像时，批注跟随新画像 ID 和重名后的榜单名称，保留目标已有批注。 */
export function mergeProfileNotes(
  source: ArtisticProfile,
  merged: ArtisticProfile,
  incoming: Record<string, string>,
  existing: Record<string, string>,
) {
  const result = { ...existing };
  const copy = (key: string, target = key) => {
    if (incoming[key]?.trim() && !result[target]) result[target] = incoming[key];
  };
  copy(noteKey("profile", source.profileId), noteKey("profile", merged.profileId));
  for (const ranking of source.rankings) {
    const added = merged.rankings.find((candidate) => candidate.items === ranking.items);
    if (!added) continue;
    copy(
      noteKey("ranking", ranking.kind, ranking.collectionTitle),
      noteKey("ranking", added.kind, added.collectionTitle),
    );
    for (const item of ranking.items) copy(noteKey("work", ranking.kind, item.id));
  }
  return result;
}

/** 请求发出后用户做的修改（包括删除）优先，原先同键的分歧由用户决定。 */
export function reconcileCloudNotes(
  before: Record<string, string>,
  current: Record<string, string>,
  cloud: Record<string, string>,
) {
  const notes = { ...cloud, ...current };
  let conflict = false;
  for (const [key, value] of Object.entries(before)) {
    if (!Object.hasOwn(current, key)) delete notes[key];
    else if (current[key] === value && Object.hasOwn(cloud, key) && cloud[key] !== value)
      conflict = true;
  }
  return { notes, conflict };
}

export function readNotes(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(NOTES_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function writeNotes(notes: Record<string, string>) {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch {
    /* quota */
  }
}

export function setNote(
  notes: Record<string, string>,
  key: string,
  text: string,
): Record<string, string> {
  const next = { ...notes };
  if (text.trim()) next[key] = text.trim();
  else delete next[key];
  return next;
}

export function hasNote(notes: Record<string, string>, key: string): boolean {
  return !!notes[key]?.trim();
}
