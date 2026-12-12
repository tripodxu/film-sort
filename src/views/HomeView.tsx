import { useMemo } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Columns3,
  Film,
  Library,
  Music2,
  PencilLine,
  Play,
  Rows3,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";
import { getCollectionsByKind, mediaLabels, type Artwork, type MediaKind } from "../data/media";
import { DeferredOrb } from "../components/DeferredOrb";
import { HeroBackdrop } from "../components/HeroBackdrop";
import { Poster } from "../components/Poster";
import { themeFamily, useTheme } from "../lib/useTheme";
import { CultureCover } from "../components/CultureCover";
import { RINGS_LAYOUT_KEY } from "../lib/storageKeys";
import { fileInput } from "./helpers";
import type { HomeViewProps } from "./types";

const icons: Record<string, React.ComponentType<{ size?: number }>> = {
  film: Film,
  book: BookOpen,
  music: Music2,
  other: Library,
};
const kinds = Object.keys(mediaLabels) as MediaKind[];
const printTitles = { film: "Film", book: "Books", music: "Music", other: "Other" };
// P5c 门禁「reduced-motion 专项」：scroll-behavior 仅按钮触发且尊重系统减动效开关（§5.2）
const railScroll = (el: Element | null | undefined, dx: number) =>
  el?.scrollBy({
    left: dx,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });

export function HomeView({
  locale,
  t,
  accountEmail,
  setAccountOpen,
  kind,
  chooseKind,
  navigateTo,
  draft,
  resume,
  profile,
  label,
  setRingsLayout,
  ringsLayout,
  clearAllData,
  editingRankIdx,
  setEditingRankIdx,
  editingRankTitle,
  setEditingRankTitle,
  renameRank,
  deleteRank,
  setActiveKind,
  importProfile,
}: HomeViewProps) {
  const theme = useTheme();
  const modern = theme === "modern";
  // 「每个维度随机挑一件作品当封面」必须在顶层算好：原先它写在 kinds.map()
  // 的回调里，等于在循环中调用 Hook——今天只因 kinds 是模块级常量、长度恒定
  // 才没出错，一旦它变成动态长度（按权限/媒体类型裁剪）就会破坏 Hook 顺序。
  const sampleByKind = useMemo(() => {
    if (modern) return null;
    const table = {} as Record<MediaKind, Artwork | null>;
    for (const item of kinds) {
      const works = getCollectionsByKind(item).flatMap((collection) => collection.works);
      table[item] = works.length > 0 ? works[Math.floor(Math.random() * works.length)] : null;
    }
    return table;
  }, [modern]);

  // L3 条件渲染（PLAN-ui-modernization）：刊物家族换「杂志封面」hero，
  // classic（旧主题与自定义包）走下方既有 DOM，一字节不变。
  const family = themeFamily(theme);
  const isEditorial = family === "editorial";

  return (
    <>
      {modern ? (
        <CultureCover
          t={t}
          start={() => chooseKind(kind)}
          compare={() => navigateTo("compare")}
          resume={draft ? resume : undefined}
        />
      ) : (
        <section className={`orb-hero${isEditorial ? " ed-hero" : ""}`}>
          {!isEditorial && <DeferredOrb />}
          {!isEditorial && <HeroBackdrop />}
          <div className={`orb-hero-inner${isEditorial ? " ed-hero-inner" : " md-hero-inner"}`}>
            <div className="home-heading">
              <div>
                <span className="eyebrow">
                  {isEditorial
                    ? t("第一期 · 你的私人文化索引", "ISSUE 01 — YOUR PERSONAL CULTURE INDEX")
                    : "YOUR PERSONAL CULTURE INDEX"}
                </span>
                {isEditorial ? (
                  <h1 className="ed-title">
                    <span>{t("你的品味，值得", "Your taste deserves")}</span>
                    <em>{t("一次郑重的排列。", "a deliberate arrangement.")}</em>
                  </h1>
                ) : (
                  <h1>
                    ART<span>/</span>RANK<small>{t("我的艺术人格", "My Artistic Profile")}</small>
                  </h1>
                )}
                <p>
                  {isEditorial
                    ? t(
                        "连续 1v1 取舍，排出属于你的 Top N，生成一份可保存、可分享的艺术人格画像。",
                        "Rank your Top N through 1v1 choices and get a shareable artistic profile.",
                      )
                    : t(
                        "在两件作品之间，找到你真正想留下的那一个。",
                        "Choose between two works and reveal what stays with you.",
                      )}
                </p>
              </div>
            </div>
            {isEditorial && (
              <div className="ed-stack" aria-hidden="true">
                {kinds.slice(0, 4).map((item) => {
                  // 槽位与维度一一对应：空维度由 CSS 占位色块补齐（ed-stack-blank），
                  // 不过滤——过滤会让第 N 槽显示第 N+1 个维度的海报，与占位色配色矛盾。
                  const work = sampleByKind?.[item];
                  return (
                    <div className="ed-stack-item" key={item}>
                      {work ? <Poster work={work} kind={item} /> : <i className="ed-stack-blank" />}
                    </div>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              className="identity glass-capsule"
              onClick={() => setAccountOpen(true)}
            >
              <UserRound size={15} />
              <span>{accountEmail || t("本地游客", "Local guest")}</span>
              <span className="text-button">
                {t("登录 / 同步", "Sign in / Sync")}
                <ArrowRight size={13} />
              </span>
            </button>
            <div className="home-actions glass-capsule">
              <button className="button primary" onClick={() => chooseKind(kind)}>
                <Play size={16} />
                {t("开始准备", "Start preparing")}
              </button>
              <button className="button secondary" onClick={() => navigateTo("compare")}>
                <Users size={16} />
                {t("开始相遇", "Start encounter")}
              </button>
              {draft && (
                <button className="button quiet" onClick={resume}>
                  <Play size={16} />
                  {t("继续上次进度", "Resume")}
                </button>
              )}
            </div>
            <div className="orb-index" aria-hidden="true">
              <span>01</span>
              <i />
              <span>∞</span>
            </div>
          </div>
        </section>
      )}
      <section className="medium-section">
        <div className="section-heading">
          <h2>{t("选择一个维度", "Choose a medium")}</h2>
          {modern ? (
            <span className="section-index" aria-hidden="true">
              01 — 04
            </span>
          ) : (
            <span>01 / 04</span>
          )}
        </div>
        <div className="journey-rail">
          <button
            className="journey-chevron journey-prev"
            aria-label={t("向左滚动", "Scroll left")}
            onClick={(e) =>
              railScroll(e.currentTarget.parentElement?.querySelector(".medium-grid"), -360)
            }
          >
            ‹
          </button>
          <div className="medium-grid">
            {kinds.map((item) => {
              const Icon = icons[item];
              const saved = profile?.rankings.filter((entry) => entry.kind === item) ?? [];
              const count = saved.reduce((n, ranking) => n + ranking.items.length, 0);
              const stats = `${saved.length} ${t("个榜单", saved.length === 1 ? "list" : "lists")} · ${count} ${t("件作品", count === 1 ? "work" : "works")}`;
              const latest = saved[0];
              const randomWork = sampleByKind?.[item];
              if (modern) {
                return (
                  <button
                    className={`medium-item medium-${item} medium-print${saved.length ? " has-stats" : ""}`}
                    key={item}
                    onClick={() => chooseKind(item)}
                  >
                    <span className="medium-art" aria-hidden="true" />
                    <span className="medium-id" aria-hidden="true">
                      {mediaLabels[item].symbol}
                    </span>
                    <span className="medium-caption">
                      <strong>{label(item)}</strong>
                      <small>
                        {saved.length ? stats : locale === "zh" ? printTitles[item] : "New ranking"}
                      </small>
                    </span>
                    <ArrowUpRight size={21} aria-hidden="true" />
                  </button>
                );
              }
              return (
                <button
                  className={`medium-item medium-${item}`}
                  key={item}
                  onClick={() => chooseKind(item)}
                >
                  <span className="medium-number">{mediaLabels[item].symbol}</span>
                  {latest ? (
                    <Poster work={latest.items[0]} kind={item} />
                  ) : randomWork ? (
                    <Poster work={randomWork} kind={item} />
                  ) : (
                    <Icon size={20} />
                  )}
                  <strong>{label(item)}</strong>
                  <small>
                    {saved.length > 0
                      ? `${saved.length} ${t("个榜单", saved.length === 1 ? "list" : "lists")} / ${count} ${t("件", "works")}`
                      : t(mediaLabels[item].description, "New ranking")}
                  </small>
                  <ArrowRight size={16} />
                </button>
              );
            })}
          </div>
          <button
            className="journey-chevron journey-next"
            aria-label={t("向右滚动", "Scroll right")}
            onClick={(e) =>
              railScroll(e.currentTarget.parentElement?.querySelector(".medium-grid"), 360)
            }
          >
            ›
          </button>
        </div>
      </section>
      <section className="profile-overview">
        <div className="section-heading">
          <h2>{t("品味年轮", "Taste Rings")}</h2>
          <div className="u-row">
            {profile && (
              <button className="text-button" onClick={() => navigateTo("profile")}>
                {t("我的文化索引", "My Cultural Index")}
                <ArrowRight size={15} />
              </button>
            )}
            {profile && (
              <div style={{ display: "flex", gap: 4 }}>
                {(
                  [
                    ["row", Rows3],
                    ["col", Columns3],
                  ] as const
                ).map(([m, Icon]) => (
                  <button
                    key={m}
                    className="hit-expand"
                    aria-label={
                      m === "row" ? t("行式布局", "Row layout") : t("列式布局", "Column layout")
                    }
                    aria-pressed={ringsLayout === m}
                    onClick={() => {
                      setRingsLayout(m as "row" | "col");
                      try {
                        localStorage.setItem(RINGS_LAYOUT_KEY, m);
                      } catch {}
                    }}
                    style={{
                      position: "relative",
                      width: 28,
                      height: 28,
                      borderRadius: 6,
                      border:
                        ringsLayout === m ? "1px solid var(--accent)" : "1px solid var(--line)",
                      background:
                        ringsLayout === m
                          ? "color-mix(in srgb,var(--accent) 10%,transparent)"
                          : "transparent",
                      color: ringsLayout === m ? "var(--accent)" : "var(--muted)",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon size={14} />
                  </button>
                ))}
              </div>
            )}
            {profile && (
              <button
                className="button quiet"
                onClick={clearAllData}
                style={{
                  fontSize: 11,
                  padding: "4px 10px",
                  borderRadius: 8,
                  border: "1px solid var(--line)",
                  color: "var(--muted)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Trash2 size={13} />
                {t("清除数据", "Clear")}
              </button>
            )}
          </div>
        </div>
        {profile ? (
          <div className="coordinate-grid" data-layout={ringsLayout}>
            {kinds
              .map((kind) => {
                const entries = profile.rankings
                  .map((r, i) => ({ ...r, _idx: i }))
                  .filter((r) => r.kind === kind);
                if (entries.length === 0) return null;
                return (
                  <div className="coordinate-col" key={kind}>
                    <div className="coordinate-kind">{label(kind as MediaKind)}</div>
                    <div className="coordinate-rail">
                      {entries.map((entry) => {
                        const idx = entry._idx;
                        const isActive = editingRankIdx === idx;
                        const RankBody = isActive ? "div" : "button";
                        return (
                          <div
                            key={`${entry.kind}-${entry.collectionTitle}-${idx}`}
                            className="coordinate"
                            style={{
                              position: "relative",
                              flex: ringsLayout === "row" ? "0 0 auto" : "none",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                gap: 2,
                                position: "absolute",
                                top: 0,
                                right: 0,
                                zIndex: 2,
                              }}
                            >
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingRankIdx(idx);
                                  setEditingRankTitle(entry.collectionTitle);
                                }}
                                title={t("重命名", "Rename")}
                                aria-label={t("重命名", "Rename")}
                                className="hit-expand"
                                style={{
                                  position: "relative",
                                  width: 22,
                                  height: 22,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                  padding: 0,
                                  background: "none",
                                  border: "none",
                                }}
                              >
                                {modern ? (
                                  <PencilLine size={13} aria-hidden="true" />
                                ) : (
                                  <span
                                    style={{
                                      width: 10,
                                      height: 10,
                                      borderRadius: "50%",
                                      background: "var(--status-warn)",
                                      border:
                                        "1px solid color-mix(in srgb,var(--status-warn) 70%,black)",
                                      display: "block",
                                    }}
                                  />
                                )}
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteRank(idx);
                                }}
                                title={t("删除", "Delete")}
                                aria-label={t("删除", "Delete")}
                                className="hit-expand"
                                style={{
                                  position: "relative",
                                  width: 22,
                                  height: 22,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  cursor: "pointer",
                                  padding: 0,
                                  background: "none",
                                  border: "none",
                                }}
                              >
                                {modern ? (
                                  <Trash2 size={13} aria-hidden="true" />
                                ) : (
                                  <span
                                    style={{
                                      width: 10,
                                      height: 10,
                                      borderRadius: "50%",
                                      background: "var(--status-danger)",
                                      border:
                                        "1px solid color-mix(in srgb,var(--status-danger) 75%,black)",
                                      display: "block",
                                    }}
                                  />
                                )}
                              </button>
                            </div>
                            <RankBody
                              onClick={
                                isActive
                                  ? undefined
                                  : () => {
                                      setActiveKind(`${entry.kind}-${idx}`);
                                      navigateTo("profile");
                                    }
                              }
                              style={{
                                display: "flex",
                                gap: 12,
                                alignItems: "center",
                                flex: 1,
                                background: "none",
                                border: "none",
                                color: "inherit",
                                cursor: "pointer",
                                padding: 0,
                                textAlign: "left",
                              }}
                            >
                              <Poster work={entry.items[0]} kind={entry.kind} />
                              <div>
                                {isActive ? (
                                  <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                                    <input
                                      type="text"
                                      aria-label={t("榜单名称", "Ranking title")}
                                      maxLength={160}
                                      value={editingRankTitle}
                                      onChange={(e) => setEditingRankTitle(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter") renameRank(idx);
                                        if (e.key === "Escape") setEditingRankIdx(null);
                                      }}
                                      style={{
                                        fontSize: 12,
                                        padding: "2px 6px",
                                        minHeight: "auto",
                                        width: "100%",
                                      }}
                                      autoFocus
                                    />
                                    <button
                                      className="text-button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        renameRank(idx);
                                      }}
                                      aria-label={t("确认重命名", "Confirm rename")}
                                      style={{
                                        color: "var(--accent)",
                                        padding: "0 4px",
                                      }}
                                    >
                                      <Check size={14} />
                                    </button>
                                  </div>
                                ) : (
                                  <h3>{entry.collectionTitle}</h3>
                                )}
                                <small>
                                  {entry.items.length} {t("件作品", "works")}
                                </small>
                              </div>
                            </RankBody>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
              .filter(Boolean)}
          </div>
        ) : (
          <div className="empty-profile">
            {modern ? (
              <div className="empty-rings" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
            ) : (
              <div className="sample-covers" aria-hidden="true">
                {getCollectionsByKind("film")[1]
                  ?.works.filter((work) => work.posterUrls?.length)
                  .slice(0, 3)
                  .map((work) => (
                    <Poster key={work.id} work={work} kind="film" />
                  ))}
              </div>
            )}
            <div>
              <h3>
                {modern
                  ? t("你的第一份榜单会出现在这里", "Your first ranking will appear here")
                  : t("还没有完成的画像", "No completed profile yet")}
              </h3>
              <span>
                {modern
                  ? t(
                      "从上方选择一个维度，或导入已有画像。",
                      "Pick a medium above or import a saved profile.",
                    )
                  : t("电影 · 书籍 · 音乐 · 其他", "Films · Books · Music · Other")}
              </span>
            </div>
            {fileInput("own", t("导入我的画像", "Import my profile"), importProfile)}
          </div>
        )}
      </section>
    </>
  );
}
