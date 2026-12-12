import { useState, useEffect, useRef, useCallback } from "react";
import {
  canAddRankings,
  mergeProfiles,
  rankingLimitMessage,
  parseProfile,
  type ArtisticProfile,
} from "./profile";
import { mergeProfileNotes, reconcileCloudNotes, writeNotes } from "./notes";
import { buildProfileSyncBody, createProfileWriter, isCurrentGeneration } from "./profileSync";
import { ACCOUNT_TOKEN_KEY, clearUserSessionStorage, stored } from "./storageKeys";

/** 账号请求超时：弱网/上游挂起时不能永久 pending（前端存量缺陷收口 2026-10-29）。 */
const AUTH_TIMEOUT_MS = 20_000;
function authFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const signal = init.signal
    ? AbortSignal.any([AbortSignal.timeout(AUTH_TIMEOUT_MS), init.signal])
    : AbortSignal.timeout(AUTH_TIMEOUT_MS);
  return fetch(input, { ...init, signal });
}

/** Dependencies that useAuth needs from the outside — passed as callbacks to avoid stale closures. */
export interface AuthDeps {
  /** Current profile (may be null for guests). */
  getProfile: () => ArtisticProfile | null;
  /** Current profile snapshot, refreshed each render — needed for the auto-sync effect dependency array. */
  profile: ArtisticProfile | null;
  /** Current notes snapshot, refreshed each render — needed so note edits/clears trigger auto-sync. */
  notes?: Record<string, string>;
  /** Current notes map. */
  getNotes: () => Record<string, string>;
  /** Build a named copy of the current profile. */
  namedProfile: () => ArtisticProfile | null;
  /** Persist a profile to React state + localStorage. */
  persist: (p: ArtisticProfile) => void;
  /** Update notes in React state. */
  setNotes: (n: Record<string, string>) => void;
  /** Update profile in React state. */
  setProfile: (p: ArtisticProfile | null) => void;
  /** Update peer in React state. */
  setPeer: (p: ArtisticProfile | null) => void;
  /** Update draft in React state. */
  setDraft: (d: unknown) => void;
  /** Show a toast notice. */
  setNotice: (n: string) => void;
  /** i18n helper. */
  t: (zh: string, en: string) => string;
}

export function useAuth(deps: Omit<AuthDeps, "setDraft"> & { setDraft?: (d: unknown) => void }) {
  const depsRef = useRef(deps);
  depsRef.current = deps;
  const { profile, notes } = deps;
  // setDraft may be set lazily via updateSetDraft() to break circular dependency
  const setDraftRef = useRef<(d: unknown) => void>(() => {});
  if (deps.setDraft) setDraftRef.current = deps.setDraft;

  const [accountOpen, setAccountOpen] = useState(
    new URLSearchParams(location.search).has("account"),
  );
  const [accountEmail, setAccountEmail] = useState("");
  const [accountNickname, setAccountNickname] = useState("");
  const [accountToken, setAccountToken] = useState(() => stored(ACCOUNT_TOKEN_KEY) ?? "");
  const tokenRef = useRef(accountToken);
  tokenRef.current = accountToken;
  const [authMode, setAuthMode] = useState<"login" | "register" | "reset">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authNickname, setAuthNickname] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [codeCooldown, setCodeCooldown] = useState(0);
  const [authError, setAuthError] = useState("");
  const [needNickname, setNeedNickname] = useState(false);
  const [editingNickname, setEditingNickname] = useState(false);
  const [editNicknameValue, setEditNicknameValue] = useState("");
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [busy, setBusy] = useState(false);
  const [cloudConflict, setCloudConflict] = useState<{
    profile: ArtisticProfile;
    notes: Record<string, string>;
    generation: number;
    beforeNotes: Record<string, string>;
  } | null>(null);
  const sessionGeneration = useRef(0);
  const activeHydration = useRef<AbortController | null>(null);
  const retryRead = useRef(false);
  const loggingOut = useRef(false);
  // 只有成功读取且完成冲突处理的当前账号才有写队列。事件监听器也必须经过这里。
  const writerRef = useRef<ReturnType<typeof createProfileWriter> | null>(null);
  const [readyToken, setReadyToken] = useState("");

  const stopSync = useCallback(() => {
    writerRef.current?.close();
    writerRef.current = null;
    activeHydration.current?.abort();
    retryRead.current = false;
    setReadyToken("");
    setCloudConflict(null);
    setSyncStatus("idle");
  }, []);

  const enableSync = useCallback(
    (token: string, cloud: ArtisticProfile | null, cloudNotes: Record<string, string>) => {
      const generation = sessionGeneration.current;
      const current = () =>
        token === tokenRef.current && isCurrentGeneration(sessionGeneration.current, generation);
      writerRef.current = createProfileWriter(
        () => {
          const d = depsRef.current;
          const next = d.namedProfile();
          return next && current() ? buildProfileSyncBody(next, d.getNotes(), true) : null;
        },
        async (body, keepalive, signal) =>
          (
            await authFetch("/api/account/profile", {
              method: "PUT",
              headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
              body,
              keepalive,
              signal,
            })
          ).ok,
        (status) => {
          if (current()) setSyncStatus(status);
        },
        cloud ? buildProfileSyncBody(cloud, cloudNotes, true) : undefined,
      );
      setReadyToken(token);
    },
    [],
  );

  const accountLoad = useCallback(
    async (autoApply: boolean) => {
      const token = tokenRef.current;
      if (!token || loggingOut.current) return;
      const generation = ++sessionGeneration.current;
      stopSync();
      const controller = new AbortController();
      activeHydration.current = controller;
      const current = () =>
        !controller.signal.aborted &&
        token === tokenRef.current &&
        isCurrentGeneration(sessionGeneration.current, generation);
      const before = depsRef.current;
      if (!autoApply) setBusy(true);
      try {
        const response = await authFetch("/api/account/profile", {
          headers: { authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!current()) return;
        if (response.status === 401) {
          setAccountToken("");
          setAccountEmail("");
          setAccountNickname("");
          try {
            localStorage.removeItem(ACCOUNT_TOKEN_KEY);
          } catch {}
          return;
        }
        if (!response.ok) throw new Error();
        const data = (await response.json()) as {
          email: string;
          nickname?: string;
          profile: unknown;
          notes?: Record<string, string>;
          updatedAt?: string | null;
        };
        if (!current()) return;
        // 只有显式空画像且无已保存记录才代表新账号。异常响应不能授权覆盖。
        if (
          typeof data?.email !== "string" ||
          !data.email ||
          (data.profile === null && data.updatedAt) ||
          (data.notes !== undefined &&
            (!data.notes ||
              typeof data.notes !== "object" ||
              Array.isArray(data.notes) ||
              Object.values(data.notes).some((v) => typeof v !== "string")))
        )
          throw new Error();
        // 账号信息可独立展示，画像无法解析时仍允许用户重试或退出。
        setAccountEmail(data.email);
        setAccountNickname(data.nickname ?? data.email.split("@")[0]);
        const cloud = data.profile === null ? null : parseProfile(data.profile);
        const cloudNotes = data.notes ?? {};
        const d = depsRef.current;
        const local = d.getProfile();
        const changed = before.profile !== d.profile || before.notes !== d.notes;
        if (changed && !local && before.profile) throw new Error();
        const beforeNotes = before.getNotes();
        const reconciled = reconcileCloudNotes(beforeNotes, d.getNotes(), cloudNotes);
        if (
          cloud &&
          local &&
          (autoApply || changed) &&
          (JSON.stringify(local) !== JSON.stringify(cloud) || reconciled.conflict)
        ) {
          // 未选择前两份批注也必须各自保留。
          setCloudConflict({ profile: cloud, notes: cloudNotes, generation, beforeNotes });
          return;
        }
        if (cloud && (!local || !autoApply)) {
          d.persist(cloud);
          d.setNotice(d.t("已从云端恢复画像和批注。", "Profile and notes restored from cloud."));
        }
        if (cloud) {
          const restored = !autoApply && !changed ? cloudNotes : reconciled.notes;
          d.setNotes(restored);
          writeNotes(restored);
        }
        enableSync(token, cloud, cloudNotes);
      } catch {
        if (!current()) return;
        retryRead.current = true;
        setSyncStatus("error");
        const d = depsRef.current;
        d.setNotice(
          d.t(
            "读取云端失败，已暂停同步。请在账号菜单重试。",
            "Cloud read failed. Sync paused. Retry in the account menu.",
          ),
        );
      } finally {
        if (current() && !autoApply) setBusy(false);
      }
    },
    [enableSync, stopSync],
  );

  const resolveCloudConflict = useCallback(
    (choice: "cloud" | "merge" | "cancel") => {
      if (!cloudConflict || cloudConflict.generation !== sessionGeneration.current) return;
      const d = depsRef.current;
      const local = d.getProfile();
      const cloud = cloudConflict.profile;
      if (choice === "cancel") {
        setCloudConflict(null);
        d.setNotice(
          d.t("已暂停同步。可在账号菜单重新选择。", "Sync paused. Retry in the account menu."),
        );
        return;
      }
      const merge = choice === "merge" && local !== null;
      const append = merge && JSON.stringify(local) !== JSON.stringify(cloud);
      if (append && !canAddRankings(cloud, local.rankings.length)) {
        d.setNotice(rankingLimitMessage(d.t));
        return;
      }
      const next = append ? mergeProfiles(cloud, local) : cloud;
      const nextNotes = append
        ? mergeProfileNotes(local, next, d.getNotes(), cloudConflict.notes)
        : merge
          ? reconcileCloudNotes(cloudConflict.beforeNotes, d.getNotes(), cloudConflict.notes).notes
          : cloudConflict.notes;
      d.persist(next);
      d.setNotes(nextNotes);
      writeNotes(nextNotes);
      setCloudConflict(null);
      enableSync(tokenRef.current, cloud, cloudConflict.notes);
      d.setNotice(
        merge
          ? d.t("已合并，正在同步到云端。", "Merged. Syncing to cloud.")
          : d.t("已使用云端数据。", "Cloud data applied."),
      );
    },
    [cloudConflict, enableSync],
  );

  const accountSave = useCallback(async () => {
    if (loggingOut.current) return;
    const writer = writerRef.current;
    // 取消冲突或读取失败后，手动重试先取回云端，不能直接用本地覆盖。
    if (!writer) return accountLoad(true);
    setBusy(true);
    const ok = await writer.save("manual");
    if (writer !== writerRef.current || loggingOut.current) return;
    setBusy(false);
    const d = depsRef.current;
    d.setNotice(
      ok
        ? d.t("画像已保存到云端。", "Profile saved to cloud.")
        : d.t(
            "同步失败，本地画像仍然保留。",
            "Sync failed. Your local profile is still available.",
          ),
    );
  }, [accountLoad]);

  // 验证码下发（注册/修改密码共用）——60s 倒计时防连点
  useEffect(() => {
    if (codeCooldown <= 0) return;
    const timer = window.setTimeout(() => setCodeCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [codeCooldown]);

  const sendAuthCode = useCallback(async () => {
    const d = depsRef.current;
    setAuthError("");
    if (!authEmail.trim()) {
      setAuthError(d.t("请填写邮箱", "Please enter your email"));
      return;
    }
    if (codeCooldown > 0 || busy) return;
    setBusy(true);
    try {
      const purpose = authMode === "register" ? "register" : "reset";
      const response = await authFetch("/api/account/send-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: authEmail, purpose }),
      });
      const data = (await response.json()) as { error?: string; msg?: string };
      if (!response.ok) {
        setAuthError(data.msg ?? data.error ?? d.t("发送失败", "Failed"));
        return;
      }
      setCodeCooldown(60);
      d.setNotice(d.t("验证码已发送，请查收邮箱。", "Verification code sent."));
    } catch {
      setAuthError(d.t("网络错误", "Network error"));
    } finally {
      setBusy(false);
    }
  }, [authEmail, authMode, codeCooldown, busy]);

  const accountAuth = useCallback(
    async (mode: "login" | "register" | "reset") => {
      const d = depsRef.current;
      setAuthError("");
      setBusy(true);
      try {
        if (mode === "register" && !authNickname.trim()) {
          setAuthError(d.t("请填写昵称", "Please enter a nickname"));
          setBusy(false);
          return;
        }
        if (mode !== "login" && !authCode.trim()) {
          setAuthError(d.t("请填写邮箱验证码", "Please enter the email code"));
          setBusy(false);
          return;
        }
        if (mode === "reset") {
          const response = await authFetch("/api/account/change-password", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ email: authEmail, code: authCode, password: authPassword }),
          });
          const data = (await response.json()) as { error?: string; msg?: string };
          if (!response.ok) {
            setAuthError(data.msg ?? data.error ?? d.t("操作失败", "Failed"));
            return;
          }
          d.setNotice(d.t("密码已修改，请用新密码登录。", "Password changed. Sign in with it."));
          setAuthMode("login");
          setAuthCode("");
          setAuthPassword("");
          return;
        }
        const response = await authFetch(`/api/account/${mode}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            email: authEmail,
            password: authPassword,
            nickname: authNickname || undefined,
            ...(mode === "register" ? { code: authCode } : {}),
          }),
        });
        const data = (await response.json()) as {
          token?: string;
          email?: string;
          nickname?: string;
          error?: string;
          msg?: string;
        };
        if (!response.ok || !data.token) {
          setAuthError(data.msg ?? data.error ?? d.t("操作失败", "Failed"));
          return;
        }
        setAccountToken(data.token);
        setAccountEmail(data.email ?? authEmail);
        setAccountNickname(data.nickname ?? "");
        setAuthEmail("");
        setAuthPassword("");
        setAuthNickname("");
        setAuthCode("");
        try {
          localStorage.setItem(ACCOUNT_TOKEN_KEY, data.token);
        } catch {}
        d.setNotice(d.t("登录成功！", "Signed in!"));
        // 云端画像/批注的水合由 accountToken 驱动的 effect 统一处理：
        // 登录、OAuth 回调与刷新恢复共用同一条带代际与中止的路径。
      } catch {
        setAuthError(d.t("网络错误", "Network error"));
      } finally {
        setBusy(false);
      }
    },
    [authEmail, authPassword, authNickname, authCode],
  );

  const saveNickname = useCallback(async () => {
    const d = depsRef.current;
    const name = editingNickname ? editNicknameValue.trim() : authNickname.trim();
    const token = tokenRef.current;
    if (!name || !token || loggingOut.current) return;
    const generation = sessionGeneration.current;
    setBusy(true);
    try {
      const response = await authFetch("/api/account/nickname", {
        method: "PUT",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ nickname: name }),
      });
      if (generation !== sessionGeneration.current || token !== tokenRef.current) return;
      if (response.ok) {
        setAccountNickname(name);
        setNeedNickname(false);
        setEditingNickname(false);
        setAuthNickname("");
        setEditNicknameValue("");
        d.setNotice(d.t("昵称已更新！", "Nickname updated!"));
      }
    } catch {
    } finally {
      if (generation === sessionGeneration.current) setBusy(false);
    }
  }, [editingNickname, editNicknameValue, authNickname]);

  const accountLogout = useCallback(async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    setBusy(true);
    const token = tokenRef.current;
    const generation = sessionGeneration.current;
    const before = depsRef.current;
    // 仅已核对的会话允许最终保存，复用同一队列，避免并发 PUT 乱序。
    const saved = await writerRef.current?.save();
    if (generation !== sessionGeneration.current || token !== tokenRef.current) return;
    const latest = depsRef.current;
    const confirmed = saved && before.profile === latest.profile && before.notes === latest.notes;
    if (
      latest.getProfile() &&
      !confirmed &&
      !window.confirm(
        latest.t(
          "本地画像尚未确认同步。退出会清除本机画像、批注和草稿。确定退出吗？可取消并先导出备份。",
          "Sync is unconfirmed. Sign out and clear this device’s profile, notes and draft? Cancel to export a backup first.",
        ),
      )
    ) {
      loggingOut.current = false;
      setBusy(false);
      return;
    }
    ++sessionGeneration.current;
    stopSync();
    if (token) {
      void authFetch("/api/account/logout", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    const d = depsRef.current;
    setAccountToken("");
    setAccountEmail("");
    setAccountNickname("");
    setEditingNickname(false);
    d.setProfile(null);
    d.setNotes({});
    d.setPeer(null);
    setDraftRef.current(null);
    clearUserSessionStorage();
    setBusy(false);
  }, [stopSync]);

  useEffect(() => {
    loggingOut.current = false;
    setBusy(false);
    if (accountToken) void accountLoad(true);
    else stopSync();
    return () => {
      sessionGeneration.current += 1;
      activeHydration.current?.abort();
      writerRef.current?.close();
      writerRef.current = null;
      retryRead.current = false;
    };
  }, [accountToken, accountLoad, stopSync]);

  useEffect(() => {
    if (accountOpen && retryRead.current) void accountLoad(true);
  }, [accountOpen, accountLoad]);

  useEffect(() => {
    if (!accountToken || accountToken !== readyToken || !profile) return;
    const writer = writerRef.current;
    const timer = window.setTimeout(() => {
      void writer?.save();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [profile, notes, accountToken, readyToken]);

  useEffect(() => {
    const flush = () => {
      void writerRef.current?.save("background");
    };
    const online = () => {
      if (retryRead.current) void accountLoad(true);
      else void writerRef.current?.save();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("online", online);
    };
  }, [accountLoad]);

  return {
    // State
    accountOpen,
    setAccountOpen,
    accountEmail,
    setAccountEmail,
    accountNickname,
    setAccountNickname,
    accountToken,
    setAccountToken,
    authMode,
    setAuthMode,
    authEmail,
    setAuthEmail,
    authPassword,
    setAuthPassword,
    authNickname,
    setAuthNickname,
    authError,
    setAuthError,
    needNickname,
    setNeedNickname,
    editingNickname,
    setEditingNickname,
    editNicknameValue,
    setEditNicknameValue,
    syncStatus,
    cloudConflict,
    resolveCloudConflict,
    busy,
    setBusy,
    // Functions
    accountAuth,
    sendAuthCode,
    authCode,
    setAuthCode,
    codeCooldown,
    accountSave,
    accountLoad,
    saveNickname,
    accountLogout,
    /** Update the setDraft callback (used to break circular dependency with useSorting). */
    updateSetDraft: (fn: (d: unknown) => void) => {
      setDraftRef.current = fn;
    },
  };
}
