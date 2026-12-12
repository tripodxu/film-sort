import { useCallback, useEffect, useRef, useState } from "react";
import type { MediaCollection, MediaKind } from "../data/mediaKinds";
import { dedupeByTitle } from "./profile";

export interface CloudCollectionsDeps {
  accountToken: string;
  setNotice: (msg: string) => void;
  t: (zh: string, en: string) => string;
}

export type CloudCollection = MediaCollection & { remoteId: number };

export function useCloudCollections(deps: CloudCollectionsDeps) {
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const { accountToken } = deps;

  const [snapshot, setSnapshot] = useState<{ token: string; lists: CloudCollection[] } | null>(
    null,
  );
  const generation = useRef(0);
  const activeRead = useRef<AbortController | null>(null);

  const loadCloudCollections = useCallback(async () => {
    const token = accountToken;
    if (!token || token !== depsRef.current.accountToken) return;
    activeRead.current?.abort();
    const controller = new AbortController();
    activeRead.current = controller;
    try {
      const response = await fetch("/api/account/collections", {
        headers: { authorization: `Bearer ${token}` },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
      });
      if (!response.ok) throw new Error();
      const data = (await response.json()) as {
        collections?: Array<{
          id: number;
          kind: MediaKind;
          title: string;
          description: string;
          items: MediaCollection["works"];
        }>;
      };
      if (controller.signal.aborted || token !== depsRef.current.accountToken) return;
      if (!Array.isArray(data.collections)) throw new Error();
      // 云端清单也要过一遍去重：历史清单里可能已经存了重复曲目（本轮事故的来源），
      // 载入时合并，避免用户点进来又保存一次同样的坏数据。
      setSnapshot({
        token,
        lists: data.collections.map((item) => {
          const works = dedupeByTitle(item.items ?? []);
          return {
            remoteId: item.id,
            id: `cloud-${item.id}`,
            kind: item.kind,
            source: "custom",
            title: item.title,
            description: item.description,
            topN: Math.min(10, works.length),
            works,
          };
        }),
      });
    } catch {
      // 刷新失败保留当前账号的上次快照，切换账号时由 effect 清空。
      if (controller.signal.aborted || token !== depsRef.current.accountToken) return;
      const d = depsRef.current;
      d.setNotice(
        d.t("读取云端清单失败，请稍后重试。", "Could not load cloud lists. Please retry."),
      );
    } finally {
      if (activeRead.current === controller) activeRead.current = null;
    }
  }, [accountToken]);

  async function saveCollectionCloud(collectionToSave: MediaCollection) {
    const token = accountToken;
    if (!token || token !== depsRef.current.accountToken) return;
    const session = generation.current;
    try {
      // 云端清单也按同一口径去重后再上传：历史清单里可能已经存了重复曲目
      // （本轮事故的来源），顺手把库里那份也洗干净。
      const items = dedupeByTitle(collectionToSave.works);
      const response = await fetch("/api/account/collections", {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({
          kind: collectionToSave.kind,
          title: collectionToSave.title,
          description: collectionToSave.description,
          items,
        }),
      });
      if (response.ok && session === generation.current) void loadCloudCollections();
    } catch {
      /* */
    }
  }

  async function deleteCloudCollection(item: CloudCollection) {
    const d = depsRef.current;
    if (!accountToken || d.accountToken !== accountToken) return;
    const session = generation.current;
    const current = () =>
      session === generation.current && accountToken === depsRef.current.accountToken;
    try {
      const response = await fetch(`/api/account/collections/${item.remoteId}`, {
        method: "DELETE",
        signal: AbortSignal.timeout(20000),
        headers: { authorization: `Bearer ${d.accountToken}` },
      });
      if (!current()) return;
      if (!response.ok) throw new Error();
      activeRead.current?.abort();
      setSnapshot((prev) =>
        prev?.token === accountToken
          ? {
              token: accountToken,
              lists: prev.lists.filter((entry) => entry.remoteId !== item.remoteId),
            }
          : prev,
      );
      d.setNotice(d.t("云端清单已移除。", "Cloud list removed."));
    } catch {
      if (!current()) return;
      d.setNotice(
        d.t("无法移除云端清单，请稍后重试。", "Could not remove the cloud list. Please retry."),
      );
    }
  }

  // Load cloud collections on token change (login, logout)
  useEffect(() => {
    setSnapshot(null);
    void loadCloudCollections();
    return () => {
      generation.current += 1;
      activeRead.current?.abort();
    };
  }, [loadCloudCollections]);

  return {
    cloudCollections: snapshot?.token === accountToken ? snapshot.lists : [],
    saveCollectionCloud,
    loadCloudCollections,
    deleteCloudCollection,
  };
}
