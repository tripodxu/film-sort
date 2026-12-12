/**
 * UI 焕新回归绊线（P3c「断言覆盖已修项」）——把 P0-P3 已修的关键事实固化为断言：
 * 任何未来改动若悄悄回退（重新引入 jellyBounce、8/9px 字号、散落 hex、奖牌 emoji、
 * text-3 比例漂移、误触守卫移除），这里先红。
 *
 * 纯字符串/正则断言，node 环境即可跑（与既有 19 个纯函数测试同法）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readMainStyles } from "./lib/readStyles";

const css = readMainStyles();
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? walk(join(dir, e.name))
      : /\.(ts|tsx)$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );

describe("P0/P0.9 修复绊线", () => {
  it("jellyBounce 已删除且不再挂载", () => {
    expect(css).not.toContain("jellyBounce");
  });
  it("弹簧曲线 cubic-bezier(.34,1.56,.64,1) 不复存在", () => {
    expect(css).not.toContain("34,1.56");
  });
  it("8px/9px 字号清零", () => {
    expect(css).not.toMatch(/font-size:\s*8px/);
    expect(css).not.toMatch(/font-size:\s*9px/);
  });
  it("奖牌 emoji 全站零残留（5 处含 exportPng；正则用转义防自指）", () => {
    const medal = /\u{1F947}|\u{1F948}|\u{1F949}/u;
    for (const f of walk("src")) {
      const s = readFileSync(f, "utf8");
      expect(medal.test(s), f).toBe(false);
    }
  });
});

describe("P1a/P1a.5 token 与对比度绊线", () => {
  it("散落 hex 归零（hex 只允许出现在 token 定义层）", () => {
    const stripped = css.replace(/--[^:;{}]+:\s*#[0-9a-fA-F]{3,8}/g, "");
    expect(stripped).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
  it("--text-3 混合比锁定 78%（P1a.5 L1 定案）", () => {
    expect(css).toMatch(/--text-3:color-mix\(in srgb,var\(--text\) 78%,var\(--bg\)\)/);
  });
  it("L1/L2 token 已并入顶部 token 段且样板块不重复声明", () => {
    expect(css).toContain("--t-micro:10px");
    expect(css.match(/--t-micro:10px/g)!.length).toBe(1);
  });
});

describe("P1b/P2/P3 收敛绊线", () => {
  it("阴影两级：--ev-2 就位且发光层不复活", () => {
    expect(css).toContain("var(--ev-2)");
  });
  it("玻璃两级：贵级 16px+saturate / 普级 8px", () => {
    expect(css).toMatch(/\.glass-capsule\{backdrop-filter:blur\(16px\) saturate\(1\.2\)/);
    expect(css).toMatch(/\.topbar\{backdrop-filter:blur\(8px\)/);
  });
  it("note-reader 基准表面受 §9 保护（blur28+saturate170 原样）", () => {
    expect(css).toContain("backdrop-filter:blur(28px) saturate(170%)");
  });
  it("Sorting 简介区内滚误触守卫在位（§0 第七类）", () => {
    const sv = readFileSync("src/views/SortingView.tsx", "utf8");
    expect(sv).toMatch(
      /className="artwork-info" onClick=\{\(event\) => event\.stopPropagation\(\)\}/,
    );
  });
  it("help 入口已迁 topbar（§0 第六类），hero 浮钮不复活", () => {
    const home = readFileSync("src/views/HomeView.tsx", "utf8");
    expect(home).not.toContain("guide-help-btn");
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain(
      '<IconButton title={t("使用说明", "Guide")} onClick={() => setShowGuide(true)}>',
    );
  });
  it("hover 浮起分级：行级/页签级浮起不复活（卡片级如 plaza-sticker 合法保留）", () => {
    expect(css).not.toMatch(/\.collection-row:hover\{[^}]*translateY/);
    expect(css).not.toMatch(/\.dim-chip:hover\{[^}]*translateY/);
    expect(css).not.toMatch(/\.medium-item:hover\{[^}]*translateY/);
    expect(css).not.toMatch(/\.custom-suggestion:hover\{[^}]*transform/);
  });
  it("骨架屏节奏 token 化（--dur-pulse）且内滚 fade 在位", () => {
    expect(css).toContain("--dur-pulse:1.5s");
    expect(css).toMatch(/\.artwork-info,\.candidate-scroll\{[^}]*mask-image/);
  });
  it("dialog 面板 role/aria-modal 覆盖不回退（9 份外壳已收敛到 <Modal>，覆盖强度不降）", () => {
    const modalFiles = [
      "src/App.tsx",
      "src/components/modals/CloudConflictModal.tsx",
      "src/components/modals/ShareExpiryModal.tsx",
      "src/components/modals/NoteModals.tsx",
      "src/components/modals/PeerCompareModals.tsx",
      "src/components/modals/AccountModal.tsx",
      "src/components/modals/GuideModal.tsx",
      "src/components/modals/TechModal.tsx",
    ];
    // 同 P4b：剥掉注释再扫，否则我写的解释性注释会把断言喂绿。
    const strip = (s: string) =>
      s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[^\S\n]*\/\/.*$/gm, "");
    const modal = strip(readFileSync("src/components/Modal.tsx", "utf8"));
    const allDialogCode = modalFiles.map((f) => strip(readFileSync(f, "utf8"))).join("\n");
    expect((allDialogCode.match(/<Modal\b/g) ?? []).length).toBeGreaterThanOrEqual(9);
    expect(allDialogCode).not.toContain('role="dialog"');
    expect(allDialogCode).not.toContain("aria-modal");
    // note-reader 的背景层多一个修饰类，走 backdropClassName 传值；这里按
    // 「谁的属性写的」判，允许它出现在 prop 值里，不允许出现在 className 里。
    expect(allDialogCode).not.toContain('className="modal-backdrop');
    // ARIA 三件套 + Esc / 背景点击 / 冒泡拦截，集中在 Modal 内部逐条点名
    for (const token of [
      'role="dialog"',
      'aria-modal="true"',
      "aria-labelledby={headingId}",
      "<FocusTrap onEscape={onClose}>",
      "onClick={onClose}",
      "event.stopPropagation()",
    ]) {
      expect(modal).toContain(token);
    }
    // Esc 必须真的接上：只声明 role 不接 pack = 键盘用户关不掉（ArtworkDetail 曾踩过）。
    // 2026-11-04：面板 inline onKeyDown 与 FocusTrap 的 document 监听会各调一次
    // onClose（关两次、副作用翻倍），Esc 收敛为 FocusTrap 单一归属。
    expect(modal).toContain("<FocusTrap onEscape={onClose}>");
    expect(modal).not.toMatch(/onKeyDown=\{\(event\) =>[\s\S]{0,80}Escape/);
    // 弹窗必须通过 createPortal 挂载到 document.body，防止被顶栏 .topbar 的 backdrop-filter 困住 fixed 定位；
    // 背景点击必须校验 pointerDown 也在背景层上，防止弹窗内拖拽/框选到外面松手时误关弹窗。
    const artworkDetail = strip(readFileSync("src/components/ArtworkDetail.tsx", "utf8"));
    for (const src of [modal, artworkDetail]) {
      expect(src).toContain("createPortal(");
      expect(src).toContain("onPointerDown");
      expect(src).toContain("event.target === event.currentTarget");
    }
  });
});

describe("P5a 主题人格绊线（非色彩差异 ≥2/主题）", () => {
  it("retro 旧式印刷所：直角 + 宋体栈 + 62ch 首行缩进 + 双线书眉", () => {
    expect(css).toContain("[data-theme=retro]{--r-xs:0");
    expect(css).toContain("Songti SC");
    expect(css).toContain("max-width:62ch;text-indent:2em");
    expect(css).toContain("[data-theme=retro] .topbar{border-bottom:3px double");
  });
  it("cyber 终端 HUD：mono 主导 + 人格发光（§5.1）+ 扫描线", () => {
    expect(css).toContain('body[data-theme=cyber]{font-family:"Cascadia Mono"');
    expect(css).toMatch(/\[data-theme=cyber\][^{]*\{[^}]*box-shadow:0 0 18px/);
    expect(css).toContain("[data-theme=cyber] .topbar nav button.active{text-shadow");
  });
  it("minimal 瑞士网格：全直角 + 字重对比 + 加长 hairline", () => {
    expect(css).toContain("[data-theme=minimal]{--r-xs:0;--r-sm:0;--r-md:0;--r-lg:0}");
    expect(css).toContain("[data-theme=minimal] .section-heading h2::before{width:32px");
    expect(css).toMatch(/\[data-theme=minimal\] h1,[^}]*font-weight:800/);
  });
  it("simple 亲和蓝：圆角升档 + 按钮胶囊 + 快节奏", () => {
    expect(css).toContain("[data-theme=simple]{--r-xs:4px;--r-sm:8px;--r-md:14px;--r-lg:22px");
    expect(css).toContain(
      "[data-theme=simple] .button,[data-theme=simple] .rank-pill{border-radius:var(--r-pill)}",
    );
  });
  it("classic 文学博物馆：衬线标题 + 双线框 + 印章红方块标头", () => {
    expect(css).toContain(
      "[data-theme=classic] .section-heading h2::before{width:10px;height:10px;background:var(--accent)}",
    );
    expect(css).toContain("[data-theme=classic] .section-heading{border-top:3px double");
    expect(css).toMatch(/\[data-theme=classic\] h1,[^}]*Songti SC/);
  });
  it("editorial 刊物画廊（PLAN-ui-modernization P1）：pill 按钮 + 序号导航 + 直角弹窗 + 页码进度", () => {
    expect(css).toMatch(/\[data-theme=editorial\]\{\s*--bg:#F4F1EA/);
    expect(css).toMatch(/\[data-theme=editorial-dark\]\{\s*--bg:#1A1A18/);
    expect(css).toMatch(
      /\[data-theme=editorial\] \.topbar nav button:before[^{]*\{content:"0" counter/,
    );
    expect(css).toMatch(/\[data-theme=editorial\] \.button,[^{]*\{border-radius:999px/);
    expect(css).toContain(".ed-round-mark{");
    expect(css).toMatch(/\[data-theme=editorial\] \.progress-track,[^{]*\{[^}]*height:2px/);
    // 进度尺规刻度（::after 覆盖层）与 mobile 轮播定位纪律
    expect(css).toMatch(
      /\[data-theme=editorial\] \.progress-track::after[^{]*\{[^}]*repeating-linear-gradient/,
    );
    expect(css).toContain("scroll-snap-type:x mandatory");
    // 移动端轮播归位纪律：桌面 .ed-stack-item:nth-child(N) 的 left/top/rotate
    // 特异性 (0,2,0) 高于同名类移动端覆写 (0,1,0)，必须用后代前缀+nth-child
    // 抬到 (0,3,0) 覆写，否则卡片按桌面绝对定位渲染（倾斜/推右/错位）。
    expect(css).toContain(
      ".ed-hero-inner .ed-stack-item:nth-child(n){left:auto;top:auto;transform:none}",
    );
    expect(css).toContain(
      ".ed-hero-inner .ed-stack:hover .ed-stack-item:nth-child(n){transform:none}",
    );
    // 移动端单列网格纪律：基座 .orb-hero-inner 的 grid-template-columns 位于本媒体查询
    // 之后（styles.css L846），同名类 (0,1,0) 后来者胜——.ed-hero-inner 单类覆写是死代码，
    // mobile 实际跑双轨 + 48px column-gap（实测轮播容器 438 = 486-48）。必须双类抬到 (0,2,0)。
    expect(css).toContain(".ed-hero-inner.ed-hero-inner{grid-template-columns:minmax(0,1fr)}");
  });
  it("editorial L3 分支：刊物家族才渲染海报堆叠与回合水印，classic 路径不变", () => {
    const home = readFileSync("src/views/HomeView.tsx", "utf8");
    expect(home).toContain('family === "editorial"');
    expect(home).toContain("ed-stack");
    const sv = readFileSync("src/views/SortingView.tsx", "utf8");
    expect(sv).toContain("ed-round-mark");
    expect(sv).toContain('useThemeFamily() === "editorial"');
  });
  it("纹理配额：主题人格纹 ≤3% 不透明度", () => {
    for (const m of css.matchAll(/opacity='\.(\d+)'\/>/g)) {
      expect(Number(m[1])).toBeLessThanOrEqual(5); // .05 = 信纸线纹（线纹例外）
    }
  });
});

describe("P2 aurora 极光主题绊线（PLAN-ui-modernization）", () => {
  const auroraBlock = css.slice(
    css.indexOf("[data-theme=aurora]{"),
    css.indexOf("}", css.indexOf("[data-theme=aurora]{")),
  );
  it("变量块在位：深夜蓝底 + 极光薄荷青/紫罗兰（对比度 AA 已过 ui-contrast）", () => {
    expect(css).toMatch(/\[data-theme=aurora\]\{\s*--bg:#070B16/);
    expect(css).toMatch(/\[data-theme=aurora\][^{]*\{[^}]*--accent:#45E3B0/);
    expect(auroraBlock).toContain("--accent-2:#8B7CFF");
    expect(auroraBlock).toContain("--scrim:rgba(4,6,18,.82)");
    // 卡角加大到 --r-lg（20px）：duel 卡辉光脉冲的配套
    expect(auroraBlock).toContain("--r-lg:20px");
  });
  it("--ev-1/2/3 全局就位（P4 重立基线，PITFALLS 4.20 清偿）：:root 三级公式，主题只覆写 --shadow-tint", () => {
    // 历史：2026-09-22 起 ~20 处引用但 :root 从未定义（=none），P1-P3 的 zero-diff
    // 基线均产出于该状态；P4 按计划全局补定义并重立基线——旧主题自此带景深阴影，
    // 此前各批 zero-diff 证据以各自 commit 为界。主题只许覆写 tint 色相，不改公式。
    const root = css.slice(css.indexOf(":root{"), css.indexOf("}", css.indexOf(":root{")));
    expect(root).toContain("--ev-1:0 1px 0");
    expect(root).toContain("--ev-2:0 16px 45px");
    expect(root).toContain("--ev-3:0 28px 80px");
    expect(root).toContain("--shadow-tint:#000");
    expect(css.match(/--ev-1:/g)?.length).toBe(1);
    expect(css.match(/--ev-2:/g)?.length).toBe(1);
    expect(css.match(/--ev-3:/g)?.length).toBe(1);
  });
  it("玻璃 2.0 三层表面（ev 底 + 1px 内高光 + 外柔光晕）", () => {
    expect(css).toMatch(
      /\[data-theme=aurora\] \.identity\.glass-capsule,\s*\[data-theme=aurora\] \.home-actions\.glass-capsule,\s*\[data-theme=aurora\] \.segmented\{\s*box-shadow:var\(--ev-2\),inset 0 1px 0/,
    );
    // 弹窗/菜单 ev-3 更深景深
    expect(css).toMatch(
      /\[data-theme=aurora\] :is\(\.account-dialog[^{]*\{\s*box-shadow:var\(--ev-3\)/,
    );
  });
  it("topbar 悬浮胶囊：sticky + 脱离子页面顶线 + 滚动态 class（App.tsx 挂监听）", () => {
    expect(css).toMatch(/\[data-theme=aurora\] \.topbar\{\s*position:sticky;top:0/);
    expect(css).toContain("[data-theme=aurora] .topbar.scrolled nav{");
    expect(css).toContain("[data-theme=aurora] .topbar nav button.active:after{display:none}");
    // 移动端降级：四导航项会胀破胶囊（PITFALLS 4.7），≤540px 去底板
    expect(css).toMatch(
      /@media\(max-width:540px\)\{[^@]*\[data-theme=aurora\] \.topbar nav\{[^}]*background:transparent/,
    );
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toContain('classList.toggle("scrolled", window.scrollY > 8)');
  });
  it("duel 卡：--r-lg 卡角 + 胜出辉光脉冲（reduced-motion 由全局 animation 禁令兜底）", () => {
    expect(css).toContain("[data-theme=aurora] .artwork-main{border-radius:var(--r-lg)");
    expect(css).toContain("@keyframes au-win-pulse");
    expect(css).toContain(
      "[data-theme=aurora] .artwork-card .artwork-main:active{animation:au-win-pulse",
    );
  });
  it("按钮 conic 渐变描边：@property 注册角度 + hover 流转 + quiet 不参与", () => {
    expect(css).toContain(
      '@property --au-angle{syntax:"<angle>";inherits:false;initial-value:0deg}',
    );
    expect(css).toContain("@keyframes au-border-flow");
    expect(css).toContain("conic-gradient(from var(--au-angle)");
    expect(css).toContain("[data-theme=aurora] .button:not(.quiet){");
    expect(css).toContain("[data-theme=aurora] .button.primary{");
  });
  it("进度条流光填充：渐变条 + 扫光头部 + reduced-motion 退化纯色", () => {
    expect(css).toContain("@keyframes au-flow");
    expect(css).toMatch(
      /\[data-theme=aurora\] \.progress-track>span\{\s*position:relative;border-radius:999px;overflow:hidden/,
    );
    expect(css).toMatch(
      /@media\(prefers-reduced-motion:reduce\)\{[^@]*\[data-theme=aurora\] \.progress-track>span\{background:var\(--accent\)/,
    );
  });
  it("主题菜单 dot 与 THEMES 注册（id 一经发布不改）", () => {
    expect(css).toContain(".theme-dot.theme-aurora{");
    const theme = readFileSync("src/lib/themeConstants.ts", "utf8");
    expect(theme).toContain('{ id: "aurora", zh: "极光", en: "Aurora" }');
  });
  it("orb 推荐默认：无持久化时 aurora→ribbon（registry 单测覆盖），宿主按推荐重挂", () => {
    const orbScene = readFileSync("src/components/OrbScene.tsx", "utf8");
    expect(orbScene).toContain("if (next !== currentEffectId)");
    const registry = readFileSync("src/lib/orbEffects/registry.ts", "utf8");
    expect(registry).toContain(
      'const RECOMMENDED_BY_THEME: Record<string, string> = { aurora: "ribbon" }',
    );
    const switcher = readFileSync("src/components/ThemeSwitcher.tsx", "utf8");
    // 切主题后菜单勾选跟随推荐（否则打开菜单看到过期的勾）
    const themeHook = readFileSync("src/lib/useTheme.ts", "utf8");
    expect(switcher).toContain("const orbEffect = useIntroId()");
    expect(themeHook).toContain('addEventListener("art-rank:theme-changed", onChange)');
    expect(themeHook).toContain('addEventListener("art-rank:orb-effect-changed", onChange)');
    expect(themeHook).toContain("useSyncExternalStore(subscribeIntro, readIntroId)");
  });
});

describe("P5c 布局模式绊线", () => {
  it("layout.ts 机制在位：archive 移除属性（零 diff 由机制保证）", () => {
    const lt = readFileSync("src/lib/layout.ts", "utf8");
    expect(lt).toContain('removeAttribute("data-layout")');
    expect(lt).toContain('LAYOUT_KEY = "art-rank:layout"');
    const main = readFileSync("src/main.tsx", "utf8");
    expect(main).toContain('document.documentElement.setAttribute("data-layout", layout)');
  });
  it("journey 胶片盘：snap/mask/chevron/触屏降级四项齐备", () => {
    expect(css).toContain("scroll-snap-type:x mandatory");
    expect(css).toContain("scroll-snap-type:x proximity");
    expect(css).toContain('[data-layout="journey"] .journey-rail{');
    expect(css).toContain(".journey-chevron{");
  });
  it("bento 零空洞纪律：仅首项扩格（禁 mod-3/dense 回潮）+ 自带 display:grid（.medium-grid{display:block} 会使其失效）", () => {
    expect(css).toContain(
      '[data-layout="bento"] .medium-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}',
    );
    expect(css).toContain(
      '[data-layout="bento"] .medium-grid>.medium-item:first-child{grid-column:span 2}',
    );
    expect(css).not.toContain("grid-auto-flow:dense");
    expect(css).not.toMatch(/:last-child:nth-child/);
  });
  it("journey 滚动尊重 prefers-reduced-motion（JS 行为层，CSS 豁免覆盖不到）", () => {
    const home = readFileSync("src/views/HomeView.tsx", "utf8");
    expect(home).toContain('matches ? "auto" : "smooth"');
  });
  it("journey 键盘专项：chevron 为原生 button（Tab 可达）且带 aria-label", () => {
    const home = readFileSync("src/views/HomeView.tsx", "utf8");
    expect((home.match(/className="journey-chevron/g) ?? []).length).toBe(2);
    expect(home).toContain('<button\n            className="journey-chevron journey-prev"');
    expect(home).toContain('<button\n            className="journey-chevron journey-next"');
    expect((home.match(/aria-label=\{t\("向(左|右)滚动"/g) ?? []).length).toBe(2);
  });
});

describe("P3 gallery 画廊主题绊线（PLAN-ui-modernization）", () => {
  const galleryStart = css.indexOf("[data-theme=gallery]{");
  const galleryBlock = css.slice(galleryStart, css.indexOf("}", galleryStart));
  it("变量块在位：冷白展厅 + 克莱因蓝 + 大圆角档（对比度 AA 由 ui-contrast 验收）", () => {
    expect(css).toMatch(/\[data-theme=gallery\]\{\s*--bg:#F7F7F4/);
    expect(galleryBlock).toContain("--accent:#1D4ED8");
    expect(galleryBlock).toContain("--accent-ink:#FFFFFF");
    expect(galleryBlock).toContain("--r-lg:24px");
  });
  it("不定义 --ev-*（PITFALLS 4.20：全站「被引用未定义=none」基线不可破坏；阴影显式书写）", () => {
    expect(galleryBlock).not.toContain("--ev-");
    // 阴影确实存在（用 --shadow-tint 显式 color-mix，而非 var(--ev-2)）
    expect(css).toMatch(
      /\[data-theme=gallery\] :is\(\.account-dialog[^{]*\{\s*border:0;border-radius:var\(--r-lg\)/,
    );
    expect(css).toContain("color-mix(in srgb,var(--shadow-tint) 26%,transparent)");
  });
  it("L3 Bento：显式 display:grid + grid-area 编排 + Top1 占 2×2 + 移动端单列重排", () => {
    expect(css).toMatch(
      /\.gl-bento\{\s*display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/,
    );
    expect(css).toMatch(/\.gl-cell-hero\{grid-area:hero\}/);
    expect(css).toMatch(/\.gl-bento\{[^}]*"hero hero radar"/);
    expect(css).toMatch(
      /@media\(max-width:800px\)\{\s*\.gl-bento\{grid-template-columns:minmax\(0,1fr\)/,
    );
  });
  it("L3 卡片墙：preserve-3d 翻转 + hover 用 media(hover:hover) 包裹（触屏粘滞）+ reduced-motion 平铺", () => {
    expect(css).toMatch(/\.gl-card-inner\{[^}]*transform-style:preserve-3d/);
    expect(css).toContain(
      "@media(hover:hover){.gl-card:hover .gl-card-inner{transform:rotateY(180deg)}}",
    );
    expect(css).toMatch(
      /@media\(prefers-reduced-motion:reduce\)\{[^@]*\.gl-card-inner\{height:auto;transform:none!important/,
    );
  });
  it("重排行守卫：gallery 的行式 grid 声明必须把 P6 的 flex 覆盖要回来（PITFALLS 4.19）", () => {
    expect(css).toContain(
      "[data-theme=gallery] .ranking-list.reorder-list>li{display:flex;gap:16px}",
    );
  });
  it("L3 分支：ProfileView/ShareView 仅 gallery 家族渲染 Bento 与卡片墙，classic 路径 DOM 不变", () => {
    const profile = readFileSync("src/views/ProfileView.tsx", "utf8");
    expect(profile).toContain('useThemeFamily() === "gallery"');
    expect(profile).toContain("<GalleryBento");
    expect(profile).toContain("<GalleryWall");
    // 铁律：classic 默认路径的维度页签行与行式榜单仍在
    expect(profile).toContain('className="profile-dimensions"');
    expect(profile).toContain('<ol className="ranking-list">');
    const share = readFileSync("src/views/ShareView.tsx", "utf8");
    expect(share).toContain('useThemeFamily() === "gallery"');
    expect(share).toContain("<GalleryBento");
  });
  it("数据侧：galleryStats 只读 profile 聚合（雷达/年代/坐标零数据层改动）", () => {
    const stats = readFileSync("src/lib/galleryStats.ts", "utf8");
    expect(stats).not.toMatch(/localStorage|fetch\(|sessionStorage/);
  });
  it("主题菜单 dot 与 THEMES 注册（id 一经发布不改）", () => {
    expect(css).toContain(".theme-dot.theme-gallery{");
    const theme = readFileSync("src/lib/themeConstants.ts", "utf8");
    expect(theme).toContain('{ id: "gallery", zh: "画廊", en: "Gallery" }');
  });
});

describe("P4 收尾绊线（PLAN-ui-modernization）", () => {
  it("主题菜单分「经典 / 新系列」两组（12 个平铺太长）；内置主题共 12 套", () => {
    const sw = readFileSync("src/components/ThemeSwitcher.tsx", "utf8");
    expect(sw).toContain("NEW_SERIES: ReadonlySet<string>");
    expect(sw).toContain('t("经典", "Classic")');
    expect(sw).toContain('t("新系列", "New Series")');
    const theme = readFileSync("src/lib/themeConstants.ts", "utf8");
    // 11 → 12：S4 按计划新增第 12 套内置主题 atlas（只增不改；旧 11 套的 id 与顺序由
    // src/theme-atlas.test.ts 逐项断言）。本行是「内置主题数量变化必须显式确认」的闸门。
    expect((theme.match(/id: "/g) ?? []).length).toBe(12);
  });
});

/**
 * 主题菜单收纳绊线（T-20261024-01）。
 *
 * 用户报「主题太多太杂乱」：单列菜单 ~27 行平铺（12 主题 + 4 特效 + 3 布局 + 导入 + 自定义），
 * 900px 视口下开场特效组都会被裁掉。修法 = 套用 settings-menu 已上线的「分组标签 +
 * settings-chip-grid 双列网格」，不删/不藏任何主题。本组绊线锁住三件事：
 * ① 四组都走网格、chip 保留 menuitemradio 语义（收纳不降语义）；
 * ② 导入/自定义删除/特效/布局功能一个不少；
 * ③ 样式只挂 .theme-menu-grid 作用域（SettingsMenu 面板也带 theme-menu 类，
 *    作用域泄漏会改坏设置菜单），且不新增第二条 .rank-menu button 共享规则。
 */
describe("主题菜单收纳绊线（T-20261024-01）", () => {
  const sw = readFileSync("src/components/ThemeSwitcher.tsx", "utf8");

  it("四个分组（经典/新系列/开场特效/布局）都是 settings-chip-grid 双列网格 + 命名 group", () => {
    expect((sw.match(/className="settings-chip-grid"/g) ?? []).length).toBe(4);
    expect((sw.match(/role="group"/g) ?? []).length).toBe(4);
    // 面板仍是玻璃 rank-menu（与设置/排名菜单同款），只叠加收纳作用域类
    expect(sw).toContain('className="rank-menu theme-menu theme-menu-grid" role="menu"');
  });

  it("chip 复用 settings-chip 且保留 menuitemradio / aria-checked 语义", () => {
    expect(sw).toContain('className={active ? "settings-chip active" : "settings-chip"}');
    expect(sw).toContain('role="menuitemradio"');
    expect(sw).toContain("aria-checked={active}");
  });

  it("功能零删减：导入主题包 / 自定义主题删除 / 开场特效 / 布局全在", () => {
    expect(sw).toContain("导入主题包");
    expect(sw).toContain("custom-theme-delete");
    expect(sw).toContain("listOrbEffects().map");
    expect(sw).toContain("LAYOUTS.map");
    // 布局组原先天生没有组名标签，收纳时补上（杂乱的一部分）
    expect(sw).toContain('t("布局", "Layout")');
  });

  it("菜单打开期间 Escape 关闭（键盘可达性，与外点关闭同一生命周期）", () => {
    expect(sw).toMatch(/addEventListener\("keydown"/);
    expect(sw).toContain('if (e.key === "Escape") setOpen(false);');
  });

  it("样式全部锁在 .theme-menu-grid 作用域，压过 .rank-menu button 共享行样式", () => {
    expect(css).toContain(".theme-menu-grid{min-width:296px");
    // (0,2,1) 特异性声明：.settings-chip 本体只有 (0,1,0)，会输给 .rank-menu button
    // 的 border:0 / background:none，chip 皮肤必须在此重申
    expect(css).toContain(".theme-menu-grid button.settings-chip{");
    expect(css).toContain(".theme-menu-grid button.settings-chip.active{");
    expect(css).toContain(".theme-menu-grid button.settings-chip .theme-name{");
    // 长名（Editorial Dark / Aurora Ribbon）在半宽 chip 内允许省略号收尾
    expect(css).toContain(".theme-menu-grid button.settings-chip .theme-name{min-width:0");
    // 窄屏防溢出
    expect(css).toContain(
      "@media(max-width:540px){.theme-menu-grid{max-width:calc(100vw - 24px)}}",
    );
  });

  it("不新增第二条 .rank-menu button 共享规则；SettingsMenu 不受作用域影响", () => {
    // ProfileView 排名菜单与设置菜单共用 .rank-menu button，改它 = 改三个菜单
    expect((css.match(/\.rank-menu button\{/g) ?? []).length).toBe(1);
    const settings = readFileSync("src/components/SettingsMenu.tsx", "utf8");
    expect(settings).not.toContain("theme-menu-grid");
  });
});

/**
 * 首页 identity 胶囊定位绊线（T-20261024-02）。
 *
 * 用户报「本地游客 / 登录·同步位置太偏下」：桌面端该胶囊被 v2 玻璃卡的
 * position:relative（0,2,0）拉回 hero 网格流（col2-row1，顶栏下方 ~104px），
 * 而移动端 P6 补丁与刊物家族又各有各的绝对定位——三处不一致。统一为全宽度
 * 右上绝对定位（top:14px，对齐顶栏图标右缘），并用 :not(.ed-hero) 排除刊物
 * 家族（其 DOM 分支自带 .ed-hero-inner 规则，top:0）。
 */
describe("首页 identity 胶囊定位绊线（T-20261024-02）", () => {
  it("全宽度统一右上绝对定位的规则在位，且不再包裹在 ≤800px 媒体查询里", () => {
    expect(css).toContain(
      ".orb-hero:not(.ed-hero) .identity.glass-capsule{position:absolute;top:14px;right:0;z-index:2;margin:0}",
    );
    // 旧的移动端专属补丁应被取代（避免两处规则漂移）
    expect(css).not.toContain(
      "@media(max-width:800px){\n  .orb-hero .identity.glass-capsule{position:absolute",
    );
  });

  it("刊物家族保持自有定位：.ed-hero-inner 规则在位且不被 :not(.ed-hero) 规则波及", () => {
    expect(css).toContain(".ed-hero-inner .identity.glass-capsule{position:absolute;top:0;right:0");
  });
});

/**
 * 首屏关键路径体积绊线（PLAN-BUNDLE-SPLIT.md）。
 *
 * Three.js 曾整块躺在主包里：`ThemeSwitcher` → `registry.ts` → 四个特效模块 → `three`，
 * 把首包从 440KB 顶到 963KB。`DeferredOrb` 的 `lazy()` + `requestIdleCallback`
 * 只推迟了渲染，没把 three 摘出关键路径 —— 这类"看起来已经优化过"的假象最容易复发，
 * 所以用源码扫描锁死依赖图：主包可达模块一律不得静态 import 特效模块或 three。
 */
describe("首屏依赖图绊线（PLAN-BUNDLE-SPLIT）", () => {
  const EFFECT_MODULES = ["plasma", "halo", "blackhole", "ribbon"] as const;

  it("registry.ts 只做纯数据：零 three、零特效模块的静态 import", () => {
    const registry = readFileSync("src/lib/orbEffects/registry.ts", "utf8");
    expect(registry).not.toMatch(/from\s+["']three["']/);
    for (const name of EFFECT_MODULES) {
      expect(registry).not.toMatch(new RegExp(`from\\s+["']\\./${name}["']`));
    }
    // 构造函数必须走动态 import
    expect(registry).toContain('await import("./orbEffectLoaders")');
  });

  it("主包可达模块不得静态 import 特效模块（否则 three 被拖回首包）", () => {
    // ThemeSwitcher 是首屏常驻组件，是这条依赖链的入口；锁它连带锁住整条链。
    const switcher = readFileSync("src/components/ThemeSwitcher.tsx", "utf8");
    for (const name of EFFECT_MODULES) {
      expect(switcher).not.toMatch(new RegExp(`orbEffects/${name}`));
    }
    // 只允许从注册表取元数据
    expect(switcher).toMatch(/from\s+["']\.\.\/lib\/orbEffects\/registry["']/);
  });

  it("loader 表逐个用字面量动态 import（vite 依赖分析入口，间接写会拆不出 chunk）", () => {
    const loaders = readFileSync("src/lib/orbEffects/orbEffectLoaders.ts", "utf8");
    for (const name of EFFECT_MODULES) {
      expect(loaders).toContain(`await import("./${name}")`);
    }
    expect(loaders).toMatch(/await loadOrbEffect|const factory = await loader\(\)/);
  });

  it("DeferredOrb 的省流/空闲短路仍在（推迟加载不该被当成摘出关键路径）", () => {
    const deferred = readFileSync("src/components/DeferredOrb.tsx", "utf8");
    expect(deferred).toContain("prefersLiteMode");
    expect(deferred).toContain("requestIdleCallback");
  });

  it("OrbScene 的挂载走 async + token 守卫（createOrbEffectById 已变异 async）", () => {
    const scene = readFileSync("src/components/OrbScene.tsx", "utf8");
    expect(scene).toContain("mountToken");
    expect(scene).toMatch(/const mountInstance = async \(\)/);
    expect(scene).toContain("if (token !== mountToken)");
  });
});

/**
 * 首屏依赖图绊线 第二批（PLAN-ROUTE-EAGER.md）。
 *
 * 迭代 1 把 three 摘出主包后定下的规矩是「非首屏的不进 index chunk」，但只被执行了一次：
 * `App.tsx` 里六个同步 import 的视图/弹窗一直没被复查，于是它们连同各自的 lucide 图标
 * 一直占着首包。这类"扫过一次就不再回看"的债务最容易复发，所以逐条锁死。
 */
describe("首屏依赖图绊线（PLAN-ROUTE-EAGER）", () => {
  // 必须 lazy 的非首屏模块（含 SortingView 与拆出的弹窗）。
  const MUST_BE_LAZY = [
    ["./components/AiConfigDialog", "AiConfigDialog", "src/App.tsx"],
    ["../RankingDetail", "RankingDetail", "src/components/modals/PeerCompareModals.tsx"],
    ["./components/SettingsMenu", "SettingsMenu", "src/App.tsx"],
    ["./views/SetupView", "SetupView", "src/App.tsx"],
    ["./views/PlazaView", "PlazaView", "src/App.tsx"],
    ["./views/SortingView", "SortingView", "src/App.tsx"],
  ] as const;
  // 必须保持同步的：落地视图。
  const MUST_STAY_EAGER = [["./views/HomeView", "HomeView"]] as const;

  const app = readFileSync("src/App.tsx", "utf8");
  // 剥掉注释后再扫描：解释性注释里会提到模块路径，按代码判定会误伤。
  const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[^\S\n]*\/\/.*$/gm, "");
  const code = strip(app);

  it("非首屏模块不得回到同步 import", () => {
    for (const [specifier, name, file] of MUST_BE_LAZY) {
      const targetCode = strip(readFileSync(file, "utf8"));
      expect(targetCode, `${name} 同步 import 会把它拖回首包`).not.toMatch(
        new RegExp(`^import[^;\\n]*from\\s+["']${specifier.replace(/[./]/g, "\\$&")}["']`, "m"),
      );
      expect(targetCode, `${name} 必须走 lazy(() => import(...))`).toContain(
        `lazy(() =>\n  import("${specifier}")`,
      );
      expect(targetCode).toContain(`default: module.${name}`);
    }
  });

  it("落地视图与排序主流程保持同步渲染（lazy 化会换来首屏一次闪烁，不划算）", () => {
    for (const [specifier, name] of MUST_STAY_EAGER) {
      expect(code).toMatch(
        new RegExp(
          `^import[^;\\n]*\\b${name}\\b[^;\\n]*from\\s+["']${specifier.replace(/[./]/g, "\\$&")}["']`,
          "m",
        ),
      );
      expect(code).not.toContain(`import("${specifier}")`);
    }
  });

  it("整棵路由树仍在同一个 Suspense 里（兜底不许被删）", () => {
    expect(app).toMatch(/className="route-loading"[\s\S]{0,60}aria-label="Loading"/);
    expect(app).toContain("<SkeletonRows rows={4} />");
    // ErrorBoundary 必须还在 Suspense 外层兜住懒加载失败
    expect(app).toContain('import { ErrorBoundary } from "./components/ErrorBoundary";');
  });

  it("挂载在 Suspense 之外的懒弹窗自带 fallback（首次点击不许白屏）", () => {
    // SettingsMenu 在顶栏、AiConfigDialog 与 RankingDetail 在弹层，三者都在 content 之外。
    expect(code).toContain("function LazySpot()");
    // LazySpot（懒弹窗 fallback）：role=status 让读屏播报，sr-only 给出加载文案——
    // 裸 aria-label 的 div 无 role 会被 AT 忽略（T-20261014-05 修法，锁死新写法）。
    expect(code).toContain('className="route-loading" role="status" aria-live="polite"');
    expect(code).toContain('className="sr-only"');
    const peerModalCode = strip(
      readFileSync("src/components/modals/PeerCompareModals.tsx", "utf8"),
    );
    expect(
      (code + peerModalCode).match(/<Suspense fallback=\{<LazySpot \/>\}>/g) ?? [],
    ).toHaveLength(2);
    // 顶栏那个不能露出布局空洞，用 null 兜底
    expect(code).toContain("<Suspense fallback={null}>");
  });
});

/**
 * 消歧出口 UI 绊线（PLAN-CHOICE-UI）。
 *
 * 迭代 2 建好了诊断端点但没人消费，迭代 5 补上消费方。这个 UI 最有价值的性质
 * 不是「长什么样」，而是**它知道什么时候不该出现**——线上抽样里 exact/strong 全判对、
 * weak 里有相当一部分 poolSize=0（zh-wiki 根本没这个条目）。一旦触发条件被放松，
 * 用户就会在最不该被打扰的地方被打扰，而且这种退化没有任何报错。
 */
describe("静态资源缓存策略绊线（PLAN-ASSET-CACHE）", () => {
  const source = readFileSync("worker/index.ts", "utf8");
  // 剥掉注释再扫：解释性注释里会原样引用这些字面量。
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[^\S\n]*\/\/.*$/gm, "");

  it("哈希产物的判定靠文件名形态，且不按目录一刀切", () => {
    expect(code).toContain("max-age=31536000, immutable");
    expect(code).toMatch(/const CONTENT_HASHED_ASSET = \/-\[A-Za-z0-9_-\]\{8,\}/);
    expect(code).toContain(
      'pathname.startsWith("/assets/") && CONTENT_HASHED_ASSET.test(pathname)',
    );
  });

  it("非哈希分支保留 must-revalidate：index.html 是部署切换的入口", () => {
    expect(code).toContain('"public, max-age=0, must-revalidate"');
    expect(code).toMatch(
      /immutable \? "public, max-age=31536000, immutable" : "public, max-age=0, must-revalidate"/,
    );
  });

  it("withSecurityHeaders 里绝不能出现 cache-control", () => {
    // 一旦把缓存头塞进安全头表，所有 json() 响应都会被钉成一年 —— API 数据会冻住。
    const httpCode = readFileSync("worker/http.ts", "utf8");
    const start = httpCode.indexOf("function withSecurityHeaders");
    expect(start).toBeGreaterThan(-1);
    const body = httpCode.slice(start, httpCode.indexOf("\n}", start) + 2);
    expect(body).not.toContain("cache-control");
    expect(body).toContain("SECURITY_HEADERS");
  });
});

describe("消歧出口 UI（PLAN-CHOICE-UI）", () => {
  const app = readFileSync("src/App.tsx", "utf8");
  const detail = readFileSync("src/components/ArtworkDetail.tsx", "utf8");
  const choice = readFileSync("src/components/CoverChoice.tsx", "utf8");
  const cssSource = readMainStyles();

  it("触发条件里 poolSize>=2 与 coverCount>0 都在（weak+pool=0 不许弹空列表）", () => {
    const lib = readFileSync("src/lib/coverChoice.ts", "utf8");
    expect(lib).toContain("export function shouldOfferChoice");
    expect(lib).toMatch(/poolSize < 2/);
    expect(lib).toMatch(/coverCount > 0/);
    // exact/strong 必须在第一道就被挡掉，不能靠后面的计数兜。
    const body = lib.slice(lib.indexOf("export function shouldOfferChoice"));
    expect(body).toMatch(/band !== "shaky" && input\.band !== "weak"/);
  });

  it("只挂在「其他」维度上（其余媒介没有同名异作问题）", () => {
    expect(detail).toContain("choiceAppliesToKind(detail.kind)");
    // 判定放在弹窗里而不是组件里：组件被别的维度复用时会顺手带上打扰。
    expect(detail).toMatch(/\{choiceAppliesToKind\(detail\.kind\) && onCoverChange && \(/);
    expect(choice).not.toContain("choiceAppliesToKind");
  });

  it("点击即生效：选择先落到弹窗的 work 上，写端点只是补一条云端记录", () => {
    // 视觉生效不依赖服务端——否则用户点了却要等一次网络往返才看到变化。
    expect(choice.indexOf("onPicked(")).toBeLessThan(choice.indexOf('cover-choice"'));
    expect(choice).toContain('method: "POST"');
    expect(choice).toContain('"/api/other/cover-choice"');
    // 匿名也必须能用：只是不落库。
    expect(choice).toContain("ACCOUNT_TOKEN_KEY");
    expect(readFileSync("src/lib/storageKeys.ts", "utf8")).toContain(
      'ACCOUNT_TOKEN_KEY = "art-rank:account-token"',
    );
    expect(choice).toMatch(/if \(!token\)/);
    expect(app).toContain("onCoverChange={(url) =>");
  });

  it("缩略图地址仍走维基白名单，CSS 类名全部有定义", () => {
    expect(choice).toContain("isWikiImageUrl(url)");
    const classes = [...choice.matchAll(/className="(cover-choice[^"]*)"/g)].map((m) => m[1]);
    const alsoClasses = [...choice.matchAll(/className=\{`cover-choice\$\{[^}]*`\}/g)].map(
      () => "cover-choice is-active",
    );
    for (const name of [...classes, ...alsoClasses]) {
      expect(cssSource, `${name} 没有 CSS 定义`).toContain(`.${name.split(" ")[0]}`);
    }
    // 取图失败的候选不许被点：disabled 绑在「有没有拿到地址」上。
    expect(choice).toContain("disabled={!url ||");
  });
});

/**
 * 消歧记忆（PLAN-COVER-MEMORY）。
 *
 * 这份断言守的是一次「一次裁决只作用于一个对象」的回归：迭代 5 的
 * `onCoverChange` 只 patch `detailWork` 一个 React state，而「处处生效」
 * 意味着几十个各自持有 `work` 拷贝的对象。修复方式不是去改那几十处，
 * 而是把裁决记成一个**事实**，存在 `Poster.tsx` 构造候选数组的唯一收口处读。
 */
describe("消歧记忆绊线（PLAN-COVER-MEMORY）", () => {
  const poster = readFileSync("src/components/Poster.tsx", "utf8");
  const choice = readFileSync("src/components/CoverChoice.tsx", "utf8");
  const app = readFileSync("src/App.tsx", "utf8");
  const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[^\S\n]*\/\/.*$/gm, "");
  const posterCode = stripComments(poster);
  const choiceCode = stripComments(choice);

  it("事实存在唯一收口处：29 处 <Poster> 一行不改就全都生效", () => {
    // 判据必须在构造 urls 的那一行读记忆，而不是在 useState 初值里
    // （初值只在首帧跑一次，翻页后新挂载的实例读不到）。
    expect(posterCode).toMatch(/const urls = mergeCoverRecall\(/);
    expect(posterCode).toMatch(
      /const urls = mergeCoverRecall\(\s*\[\.\.\.new Set\(\[\.\.\.\(work\.posterUrls \?\? \[\]\)/,
    );
    // 记忆只接 other：其余三个维度的名字没有同名异作问题。
    expect(posterCode).toContain('if (mediaTypeForKind(kind) !== "other") return null;');
  });

  it("记事实先于视觉生效，且写入点只有一个", () => {
    // 记忆必须由**持有 work 对象**的那一层写（ArtworkDetail → Poster 的
    // rememberPickedCover），否则它拿不到与服务端同源的那个键。
    expect(readFileSync("src/components/ArtworkDetail.tsx", "utf8")).toMatch(
      /rememberPickedCover\(detail\.work, detail\.kind, url, wikiTitle\);\s*\n\s*onCoverChange\(url\);/,
    );
    // onPicked 把 wikiTitle 一并交出去：它是「这个名字指哪部作品」的一半。
    expect(choiceCode).toContain("onPicked(choice.url, choice.title)");
    // 视觉那条路不许被删掉：它是网络往返之前的第一枪。
    expect(app).toContain("onCoverChange={(url) =>");
    // 记忆不许被写进作品数据：它会跟着榜单导出 / profile 同步带去别处。
    expect(choice).not.toContain("rememberCoverChoice");
  });

  it("文案不许再承诺比机制更多的事（原句在页内是假话）", () => {
    // 原句「之后都用你选的这一张」在本页其实不成立（其余同名卡片不更新）。
    expect(choiceCode).not.toContain("之后都用你选的这一张");
    expect(choiceCode).toContain("这一页里所有《${title}》都用这一张");
    expect(choiceCode).toContain("on this page now uses this cover");
  });

  it("被裁决过的那一件不必再问上游（省一次维基回源）", () => {
    // 缺这一段时用户选的那张会被上游返回的同一答案挤到候选第二位：
    // 图还是对的，但白烧一次配额，而 other 桶只有 20 次 / 10min。
    expect(posterCode).toContain("const userDecided = memorySuppliesCover(recalled)");
    expect(posterCode).toMatch(/!hasStoredPosters &&\s*!userDecided &&/);
    // 依赖数组必须跟着变，否则 userDecided 翻转后 effect 不会重跑。
    expect(posterCode).toMatch(
      /\}, \[work\.id, work\.title, kind, large, hasStoredPosters, userDecided\]\)/,
    );
  });

  it("纪律：非破坏闸与安全阀不许被摘掉", () => {
    const lib = readFileSync("src/lib/coverMemory.ts", "utf8");
    // 继承只填空格（urls 非空时原样返回）——不许改成无条件覆盖。
    expect(lib).toMatch(/return urls\.length \? \[\.\.\.urls\] : \[recalled\.url\]/);
    // 安全阀仍是迭代 5 那道：exact/strong 根本不会产生记忆。
    expect(readFileSync("src/lib/coverChoice.ts", "utf8")).toMatch(
      /band !== "shaky" && input\.band !== "weak"/,
    );
    // 记忆地址仍走维基白名单：sessionStorage 不是可信输入。
    expect(lib).toContain("isWikiImageUrl(url)");
  });
});

/**
 * 空封面三态（PLAN-EMPTY-COVER-STATE）。
 *
 * 这份断言守的是一次「信息在服务端算好、却在最后半米被丢掉」的回归：
 * `/api/posters/batch` 一直返回 outcomes（found/absent/throttled），
 * 路由却只发 results + keys，前端于是把「确实没有」和「暂时取不到」
 * 渲染成同一个静默图标。这三处一旦回退，用户就永远卡在空格子。
 */
describe("空封面三态绊线（PLAN-EMPTY-COVER-STATE）", () => {
  const mediaRoutes = readFileSync("worker/routes/mediaRoutes.ts", "utf8");
  const poster = readFileSync("src/components/Poster.tsx", "utf8");
  const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[^\S\n]*\/\/.*$/gm, "");
  // Poster 的三态断言一律扫**剥掉注释后**的源码：否则我写的解释性注释
  // 本身就会把断言喂绿（PITFALLS：断言被注释喂绿 = 假绿）。
  const posterCode = stripComments(poster);
  const batchRoute = stripComments(mediaRoutes).slice(
    stripComments(mediaRoutes).indexOf("/api/posters/batch"),
  );

  it("批次响应必须带上服务端算好的 outcomes（不发出去就没有三态）", () => {
    expect(batchRoute).toMatch(/json\(\s*\{\s*results,\s*keys,\s*outcomes\s*\}/);
    // 反向断言：老形状 json({ results, keys }) 不许悄悄回来。
    expect(batchRoute).not.toMatch(/json\(\s*\{\s*results,\s*keys\s*\}/);
  });

  it("前端真的接住了分类，并且只对 throttled 给重试", () => {
    expect(posterCode).toContain("outcomes?: Record<string, PosterOutcome>");
    expect(posterCode).toContain("outcomes[key]");
    // 判据集中在纯函数里，组件不得自己再写一套三态判断。
    expect(posterCode).toMatch(/emptyPosterState\(\s*urls\.filter/);
    expect(posterCode).toContain('const retryable = emptyState === "degraded"');
  });

  it("重试入口必须可访问：用真 button、带可访问名、点击不外泄", () => {
    expect(posterCode).toContain('className="cover-retry"');
    expect(posterCode).toContain("aria-label={readRetryLabel()}");
    // .collection-row 的整卡是 <button>，冒泡出去会把「重试」变成「打开详情」。
    expect(posterCode).toContain("event.stopPropagation()");
    // 触控目标不小于 44px。
    expect(css).toMatch(/\.cover-retry\{[^}]*min-height:44px/);
    // 光秃秃一个按钮是「只有视觉变化」——必须有一行能解释「为什么是空的」，
    // 且它得能被读屏播报（ui-ux-pro-max：错误消息不许只靠视觉）。
    expect(posterCode).toMatch(/<p className="cover-retry-hint" role="status">/);
    expect(posterCode).toContain("{retryable && large && (");
    expect(css).toMatch(/\.poster-small \.cover-retry-hint\{display:none\}/);
  });

  it("重试按钮在小格子与贴纸卡里不渲染（44px 塞不进去也不该塞）", () => {
    expect(css).toMatch(/\.poster-small \.cover-retry\{display:none\}/);
    expect(css).toMatch(/\.collection-row \.cover-retry\{display:none\}/);
  });

  it("「重试」必须真的重试：逐条目 retry 标记要走到 dispatchBatch 的 retry 判定", () => {
    expect(posterCode).toContain(
      "const retry = batch.some((entry) => entry.retry) || !firstBatchDispatched",
    );
    expect(posterCode).toContain("void resolve(work, kind, { retry: true })");
    expect(posterCode).toContain("retry: opts?.retry === true");
  });

  it("空态判据喂的是过滤掉加载失败之后的候选（拿到地址但没画出来 ≠ 上游没有）", () => {
    // 一张加载失败的图若被算进「有图」，emptyPosterState 就返回 null，
    // 这一格永远不会有重试入口——而它恰恰最需要重试。
    expect(posterCode).toMatch(
      /emptyPosterState\(\s*urls\.filter\(\(candidate\) => !failed\.has\(candidate\)\)/,
    );
  });

  it("文案跟随 <html lang>，不为两句提示给 29 处调用点加 t", () => {
    // <Poster> 有 29 处调用点，一处都没传 t；语言真相在 document.documentElement.lang。
    expect(posterCode).toContain('document.documentElement.lang === "en"');
    // 反向断言：别把 <Poster> 又挂回需要 t 的形状。
    expect(posterCode).not.toMatch(/t:\s*\(zh:\s*string,\s*en:\s*string\)\s*=>\s*string/);
  });
});

/**
 * 作品详情弹窗的可访问性与字段翻译（PLAN-DETAIL-DIALOG-A11Y）。
 *
 * 这份断言守两件相邻的事：
 * 1. `role="dialog" aria-modal="true"` 是写给 AT 的一行**声明**，声明不产生行为。
 *    FocusTrap 已经把 Esc / Tab 循环 / 首焦点都实现了，这个弹窗是全站唯一
 *    漏接的模态——接线一旦被摘掉，键盘用户就再也关不掉它。
 * 2. 「后端返回了什么」不等于「界面该显示什么」。2026-10-02 线上实测，这个弹窗
 *    把 44 字符的内部缓存键、150 字符的裸 URL、389 字符的作者生平一起印成了表格行。
 */
describe("详情弹窗可访问性与字段翻译（PLAN-DETAIL-DIALOG-A11Y）", () => {
  const detail = readFileSync("src/components/ArtworkDetail.tsx", "utf8");
  const lib = readFileSync("src/lib/detailFields.ts", "utf8");
  const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[^\S\n]*\/\/.*$/gm, "");
  // 一律扫剥掉注释后的源码：我写的解释性注释本身会把断言喂绿。
  const code = stripComments(detail);

  it("焦点与键盘：模态必须真的接上 FocusTrap（不是只声明 role=dialog）", () => {
    // Esc 能关、Tab 出不去、焦点有落点——这三件事 FocusTrap 全都实现了。
    expect(code).toMatch(/<FocusTrap onEscape=\{onClose\}>/);
    // FocusTrap 必须在 <section role="dialog"> **外层**，包住整个弹窗；
    // 写在里层的话背景上的元素仍可被 Tab 到。
    const trap = code.indexOf("<FocusTrap onEscape={onClose}>");
    const dialog = code.indexOf('role="dialog"');
    expect(trap).toBeGreaterThan(-1);
    expect(dialog).toBeGreaterThan(trap);
    // 反向断言：声明不许单独存在（这正是本轮之前的状态）。
    expect(code).not.toMatch(/^\s*<div className="modal-backdrop"[\s\S]{0,80}role="dialog"/m);
  });

  it("<audio> 必须有可访问名称（裸控件对读屏用户只是一个「控件」）", () => {
    expect(code).toMatch(/<audio[\s\S]{0,200}aria-label=\{t\(/);
  });

  it("表格不再直接打印后端键名：走 detailFields 翻译层", () => {
    // 反向断言是这个断言的主体：老实现 `Object.entries(detail.data)` + `slice(0, 8)`
    // 一旦回来，44 字符内部键和 150 字符裸 URL 就又回到界面上了。
    expect(code).not.toContain("Object.entries(detail.data)");
    expect(code).not.toContain("slice(0, 8)");
    expect(code).toContain("splitDetailFields(detailFields(detail.data, t))");
  });

  it("内部键有逐条理由，且 title 不许被弄丢（旧实现也在 SKIP 里）", () => {
    // 用「键出现在 INTERNAL_KEYS 的声明块里」而不是「键出现在整个文件里」断言：
    // 注释里逐条解释理由是这份清单的价值所在，不能因为剥注释就丢掉覆盖。
    const block = lib.slice(
      lib.indexOf("const INTERNAL_KEYS"),
      lib.indexOf("]);", lib.indexOf("const INTERNAL_KEYS")),
    );
    for (const key of [
      "id",
      "title",
      "poster_url",
      "detail_url",
      "matchedTitle",
      "content_intro",
      "content_source",
      "rating",
    ]) {
      expect(block).toContain(`"${key}"`);
    }
    // 每个内部键都必须有理由注释，否则下一个人会顺手把它删掉。
    // 数的是**键**不是理由条数：`pic` / `imgs` 共用一条理由是合理的合并。
    const reasonLines = (lib.match(/ \* - `/g) ?? []).length;
    const keyLines = (block.match(/^ {2}"[a-zA-Z_]+",$/gm) ?? []).length;
    expect(keyLines).toBeGreaterThanOrEqual(9);
    expect(reasonLines).toBeGreaterThanOrEqual(7);
  });

  it("判空在 stringify 之前（String(null) 是 'null'，先转再判会漏到界面上）", () => {
    // 本模块第一版真实踩过：先 stringify 再 `!text.trim()` 判空，
    // 结果 null / undefined 以字面量出现在详情表格里。
    expect(code).not.toContain("Object.entries(detail.data)");
    expect(lib).toContain("if (!isPresent(value)) continue;");
    expect(lib).toMatch(/if \(value === null \|\| value === undefined\) return false;/);
  });

  it("纪律：不许自己重写第二份焦点陷阱，也不许为了「统一」删掉已有组件", () => {
    // 全站三处已有调用点（App 引导、AI 配置、主题导入）都依赖同一份实现，
    // 复制第二份会让三处行为开始漂移。
    const trap = readFileSync("src/components/FocusTrap.tsx", "utf8");
    expect(trap).toContain('e.key === "Escape"');
    expect(trap).toMatch(/document\.activeElement === last/);
    expect(detail).toContain('import { FocusTrap } from "./FocusTrap";');
  });
});

/**
 * 懒加载失败与迟到响应守卫（回归审查 2026-10，评审出 1 高 + 4 中）。
 *
 * 五个缺陷的共性：都在「不常走的路径」上——chunk 加载失败只在发版换代/弱网时
 * 显形，迟到响应只在用户手速快过 30s 详情链时显形，候选取图重复只烧后台配额
 * 不报错。这类缺陷没有绊线就一定会复发。
 */
describe("懒加载失败与迟到响应守卫（回归审查 2026-10）", () => {
  const stripComments = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[^\S\n]*\/\/.*$/gm, "");
  const app = readFileSync("src/App.tsx", "utf8");
  const code = stripComments(app);

  it("界外三处 Suspense 必须各自包着静默 ErrorBoundary（chunk 失败不许白屏整站）", () => {
    const peerModalCode = stripComments(
      readFileSync("src/components/modals/PeerCompareModals.tsx", "utf8"),
    );
    const checks: Array<[string, string]> = [
      ["SettingsMenu", code],
      ["AiConfigDialog", code],
      ["RankingDetail", peerModalCode],
    ];
    for (const [name, src] of checks) {
      const lazyAt = src.indexOf(`<${name}`);
      expect(lazyAt, `${name} 必须以 JSX 挂载`).toBeGreaterThan(-1);
      const boundaryAt = src.lastIndexOf("<ErrorBoundary fallback={null}>", lazyAt);
      expect(boundaryAt, `${name} 外层必须先有 ErrorBoundary`).toBeGreaterThan(-1);
      const closeAt = src.indexOf("</ErrorBoundary>", lazyAt);
      expect(closeAt, `${name} 的 ErrorBoundary 必须包住它`).toBeGreaterThan(lazyAt);
    }
  });

  it("openArtworkDetail 落结果必须是条件更新（迟到响应不许顶掉用户后来的选择/重开已关弹窗）", () => {
    // 缺陷形态：三处无条件 setDetailWork——开着 A 关掉再开 B，A 的 30s
    // 迟到响应把整个弹窗换成 A。守卫必须比对「当前弹窗仍是这一部」。
    expect(code).toContain("current.work.id !== work.id");
    expect(code).not.toMatch(/setDetailWork\(\{ work: (merged|work), kind: detailKind, data/);
    // 等待期间用户经 CoverChoice 换过的封面也是用户动作，守卫必须保住它。
    expect(code).toContain("current.work.posterUrls?.length");
  });

  it("FocusTrap 的焦点与监听只挂在挂载时（onEscape 换身份不许再抢焦点）", () => {
    const trap = stripComments(readFileSync("src/components/FocusTrap.tsx", "utf8"));
    expect(trap).toContain("onEscapeRef");
    // 监听 effect 必须是挂载一次：依赖里出现 onEscape 就会每次重跑并重新 focus。
    // 监听必须挂 document：焦点落在 trap 外（activeElement=body）时，
    // 挂在 el 上的监听收不到 keydown，Tab 圈不住、Escape 也失效。
    // S5-2（T-20261024-04）起清理函数还负责焦点归还（previouslyFocused），
    // 绊线随之升级为锁定新形状：先摘监听、再归还焦点。
    expect(trap).toMatch(
      /document\.addEventListener\("keydown", handleKeyDown\);[\s\S]{0,200}return \(\) =>\s*\{\s*document\.removeEventListener\("keydown", handleKeyDown\);\s*if \(previouslyFocused && previouslyFocused\.isConnected\) previouslyFocused\.focus\(\);[\s\S]{0,120}\};\s*\}, \[\]\);/,
    );
    // 焦点在 trap 外时 Tab 必须圈回来（el.contains 守卫不许被摘）
    expect(trap).toMatch(/!el!\.contains\(document\.activeElement\)/);
  });

  it("CoverChoice 候选取图按 ref 记账（covers 不许再出现在该 effect 依赖里）", () => {
    // 缺陷形态：注释说「covers 故意不进依赖」，依赖数组却写着 [memo, year, covers]
    // ——每个候选被重复请求 2-3 次，白烧与主链路共享的 other 限流桶。
    const choice = stripComments(readFileSync("src/components/CoverChoice.tsx", "utf8"));
    expect(choice).toContain("requestedRef");
    expect(choice).toMatch(/\}, \[memo, year\]\);/);
  });

  it("OrbScene 特效加载失败有兜底，卸载时作废在途挂载", () => {
    const scene = stripComments(readFileSync("src/components/OrbScene.tsx", "utf8"));
    // chunk 失败退回 CSS 兜底背景，不许 unhandled rejection / 透明空洞。
    expect(scene).toMatch(/try \{[\s\S]{0,200}await createOrbEffectById/);
    expect(scene).toMatch(/catch \{[\s\S]{0,200}orb-scene-fallback/);
    // 卸载竞态：cleanup 必须递增 token，让在途 mount 的迟到结果走 dispose 分支。
    expect(scene).toMatch(/return \(\) => \{\s*mountToken \+= 1;/);
  });

  it("DeferredOrb 自带静默边界（装饰组件的失败半径不许波及路由）", () => {
    const deferred = readFileSync("src/components/DeferredOrb.tsx", "utf8");
    expect(deferred).toContain("getDerivedStateFromError");
    expect(deferred).toMatch(/<SilentChunkBoundary fallback=\{placeholder\}>/);
  });

  it("ErrorBoundary 必须区分「没传 fallback」与「fallback=null」（?? 会把 null 求值成默认UI）", () => {
    // E2E 抓到的真 bug：`this.props.fallback ?? 默认UI` 在调用方显式传
    // fallback={null}（失败渲染空）时仍然渲染默认报错块——顶栏会出现
    // 一段 "Something went wrong."。语义必须是 undefined 才走默认。
    const boundary = readFileSync("src/components/ErrorBoundary.tsx", "utf8");
    expect(boundary).toContain("this.props.fallback !== undefined");
    expect(boundary).not.toMatch(/this\.props\.fallback\s*\?\?/);
  });

  it("分享页 fetch 必须带超时，失败必须落页内错误态（不许无限「正在加载」）", () => {
    // F1（2026-10-05 线上实测）：DNS 污染/代理中断把连接黑洞掉时，无超时的
    // fetch 既不 resolve 也不 reject——页面永远停在「正在加载分享内容…」，
    // toast 就算弹过也会消失，访问者没有任何持久反馈。
    expect(code).toMatch(
      /fetch\(`\/api\/share\/\$\{code\}`, \{ signal: AbortSignal\.timeout\(15000\) \}\)/,
    );
    // legacy 比较载荷路径同一类挂起，超时不许只修一半
    expect(code).toMatch(
      /fetch\(`\/api\/share\/\$\{payload\}`, \{ signal: AbortSignal\.timeout\(15000\) \}\)/,
    );
    expect(code).toContain("const [shareError, setShareError]");
    // 两条 catch 都要落 shareError（只弹 toast 不算落）
    expect(code.match(/setShareError\(true\)/g) ?? []).toHaveLength(2);
    // 占位分支必须按 shareError 分叉出可重试的错误态
    expect(code).toMatch(/shareError \? \(/);
    expect(code).toMatch(/onClick=\{\(\) => location\.reload\(\)\}/);
  });
});

describe("打磨批 T-20261024-06：内联圆角归 token + segmented.inline", () => {
  const POLISH_FILES = [
    "src/views/ProfileView.tsx",
    "src/views/ShareView.tsx",
    "src/views/PlazaPostView.tsx",
    "src/views/PlazaView.tsx",
    "src/views/CompareView.tsx",
    "src/components/AiInsightCard.tsx",
  ];

  it("六个视图的内联 borderRadius 全部走主题 token（retro 等方角主题不再被像素值甩下）", () => {
    // ROADMAP 登记项：内联像素圆角绕过 --r-* token，主题改圆角时这些组件掉队。
    // 归 token 后圆角随主题走（"50%" 圆点与字符串 token 不受此限）。
    for (const f of POLISH_FILES) {
      const code = readFileSync(f, "utf8");
      expect(code, f).not.toMatch(/borderRadius:\s*\d+(?:px)?,/);
    }
  });

  it("styles.css 提供 .segmented.inline 修饰类（行内用法不再逐处手写 marginBottom:0）", () => {
    expect(css).toMatch(/\.segmented\.inline\{margin-bottom:0\}/);
    const compare = readFileSync("src/views/CompareView.tsx", "utf8");
    expect(compare.match(/className="segmented inline"/g) ?? []).toHaveLength(2);
    expect(compare).not.toMatch(/className="segmented"[\s\S]{0,120}marginBottom: 0/);
    const insight = readFileSync("src/components/AiInsightCard.tsx", "utf8");
    expect(insight).toContain('className="segmented inline"');
  });

  it("广场回复按钮触控高度提到 36px（与 text-button 基线一致）", () => {
    const commentsTree = readFileSync("src/views/plaza/PlazaCommentsTree.tsx", "utf8");
    expect(commentsTree).not.toContain("minHeight: 32, fontSize: 12, paddingInline: 12");
    expect(commentsTree).toContain("minHeight: 36, fontSize: 12, paddingInline: 12");
  });

  it("小号海报兜底只留媒介图标（9px 标题在小格子里会被挤成孤立单字）", () => {
    // 2026-10-27 线上截图：26×38 / 42×60 的格子里塞 9px 标题，实际只渲染出 1 个字符
    // 贴在左上角、其余留白，读起来像「图片加载失败」。改为图标 + title 提示。
    // 历史：更早的 gap:32px 会把它挤出格子底边（T-20261024-06 已修）。
    const poster = readFileSync("src/components/Poster.tsx", "utf8");
    expect(poster).toContain('cover-fallback${large ? "" : " cover-fallback-slim"}');
    expect(poster).toContain("{large && <span>{work.title}</span>}");
    expect(poster).toContain("title={work.title}");
    expect(css).toMatch(/\.cover-fallback-slim svg\{display:block/);
  });

  it("首页引语开启 text-wrap:pretty（末行不再只剩「个。」孤字）", () => {
    expect(css).toMatch(/\.home-heading p\{[^}]*text-wrap:pretty/);
  });
});

describe("打磨第二轮 T-20261025-01（ROADMAP §二 A/B/C/D）", () => {
  it("28px 密集行按钮挂透明命中区 .hit-expand（ProfileView 3 处 + SortableWorkList 3 处）", () => {
    expect(css).toMatch(/\.hit-expand::after\{content:"";position:absolute;inset:-4px\}/);
    const profileN = (
      readFileSync("src/views/ProfileView.tsx", "utf8").match(/icon-button hit-expand/g) ?? []
    ).length;
    const listN = (
      readFileSync("src/components/SortableWorkList.tsx", "utf8").match(
        /icon-button hit-expand/g,
      ) ?? []
    ).length;
    expect(profileN).toBe(3);
    expect(listN).toBe(3);
    expect(readFileSync("src/views/PlazaPostView.tsx", "utf8")).toContain("<SortableWorkList");
  });

  it("11px 文本按钮（AI 点评取消/复制）挂 .hit-expand-sm，命中区补到 ≥32px", () => {
    expect(css).toMatch(/\.hit-expand-sm\{position:relative\}/);
    expect(css).toMatch(/\.hit-expand-sm::after\{content:"";position:absolute;inset:-8px\}/);
    const card = readFileSync("src/components/AiInsightCard.tsx", "utf8");
    expect((card.match(/className="text-button hit-expand-sm"/g) ?? []).length).toBe(2);
  });

  it("广场回复输入 ≥36px（原 minHeight:auto 实高仅 ~33px）", () => {
    const commentsTree = readFileSync("src/views/plaza/PlazaCommentsTree.tsx", "utf8");
    expect(commentsTree).toMatch(/padding: "6px 10px", minHeight: 36/);
    expect(commentsTree).not.toContain('minHeight: "auto"');
  });

  it("着色横幅抽 .notice-banner（warn 墨色 color-mix 可读性 + accent 态）", () => {
    expect(css).toMatch(/\.notice-banner\{display:flex/);
    expect(css).toMatch(
      /\.notice-banner-warn\{[^}]*color:color-mix\(in srgb,var\(--warn\) 55%,var\(--text\)\)/,
    );
    const post = readFileSync("src/views/PlazaPostView.tsx", "utf8");
    expect(post).toContain('className="notice-banner notice-banner-warn"');
    expect(post).not.toMatch(/background: "color-mix\(in srgb,var\(--warn\) 6%/);
    const profile = readFileSync("src/views/ProfileView.tsx", "utf8");
    expect(profile).toContain("notice-banner notice-banner-accent");
  });

  it("RankingDetail 高亮行走 .ranking-hit（内联三件套删除，值逐字相同）", () => {
    expect(css).toMatch(
      /\.ranking-hit\{background:color-mix\(in srgb,var\(--accent\) 8%,transparent\);border-left:3px solid var\(--accent\);padding-left:14px\}/,
    );
    const rd = readFileSync("src/components/RankingDetail.tsx", "utf8");
    expect(rd).toContain('className={isHit ? "ranking-hit" : undefined}');
    expect(rd).not.toContain("borderLeft:");
  });

  it("共识分解行抽 .consensus-factor，110px 定宽改 auto（英文标签不折行）", () => {
    expect(css).toMatch(
      /\.consensus-factor\{display:grid;grid-template-columns:auto minmax\(0,1fr\) 64px/,
    );
    const compare = readFileSync("src/views/CompareView.tsx", "utf8");
    expect(compare).toContain('className="consensus-factor"');
    expect(compare).not.toContain('gridTemplateColumns: "110px 1fr 64px"');
  });

  it("死装饰删除：metrics-wide 的 --metric-pct 下划线不再存在", () => {
    expect(css).not.toMatch(/\.metrics-wide>div::after/);
  });

  it("广场贴纸卡：标题链 stretched-link 替代整卡 role=button（无嵌套交互）", () => {
    const plaza = readFileSync("src/views/PlazaView.tsx", "utf8");
    expect(plaza).not.toMatch(/plaza-sticker [^>]*role="button"/);
    expect(plaza).toContain('className="plaza-sticker-link"');
    expect(css).toMatch(
      /\.plaza-sticker-link::after\{content:"";position:absolute;inset:0;z-index:1/,
    );
    expect(css).toMatch(/\.plaza-sticker-actions\{position:relative;z-index:2\}/);
  });

  it("比较页共识表：行改 div + 真实按钮（海报+标题一格、名次两格），无嵌套 span 点击", () => {
    const compare = readFileSync("src/views/CompareView.tsx", "utf8");
    expect(compare).toContain('<div className="comparison-row"');
    expect(compare).toContain('className="comparison-open"');
    expect(compare).not.toMatch(/<button\s+className="comparison-row"/);
    expect((compare.match(/className="rank-clickable"/g) ?? []).length).toBe(2);
  });

  it("嵌套回复缩进第 3 层起封顶", () => {
    const commentsTree = readFileSync("src/views/plaza/PlazaCommentsTree.tsx", "utf8");
    expect(commentsTree).toMatch(/marginLeft: depth < 3 \? 24 : 0/);
  });

  it("比较页对端导入输入恢复 44px，busy 态显示「导入中…」", () => {
    const compare = readFileSync("src/views/CompareView.tsx", "utf8");
    expect(compare).toMatch(/flex: 1, minHeight: 44, fontSize: 13/);
    expect(compare).toContain('t("导入中…", "Importing…")');
    expect(compare).not.toContain('? "…"');
  });

  it("重排/编辑行海报统一包 .ranking-card-poster（与只读行同尺寸）", () => {
    const profile = readFileSync("src/views/ProfileView.tsx", "utf8");
    const post = readFileSync("src/views/PlazaPostView.tsx", "utf8");
    const sortable = readFileSync("src/components/SortableWorkList.tsx", "utf8");
    expect(profile).toMatch(/ranking-card-poster/);
    expect(sortable).toMatch(/ranking-card-poster/);
    expect(profile).toContain("<SortableWorkList");
    expect(post).toContain("<SortableWorkList");
    expect(css).toMatch(/\.reorder-item \.ranking-card-poster\{cursor:default\}/);
  });
});

describe("打磨第三小轮 T-20261025-02：漏网 <36px 触控目标全数挂透明命中区", () => {
  it("比较页 sort-swap(22px) 与全部 metric-help(16px) 挂 hit-expand", () => {
    const compare = readFileSync("src/views/CompareView.tsx", "utf8");
    // 同 P4b / dialog 绊线：剥掉注释再扫，否则解释性注释会把断言喂绿。
    const strip = (s: string) =>
      s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[^\S\n]*\/\/.*$/gm, "");
    const help = strip(readFileSync("src/components/MetricHelp.tsx", "utf8"));
    expect(compare).toContain('className="sort-swap hit-expand"');
    // 10 个「?」已收敛成 <MetricHelp>：覆盖改用「调用点全部走组件」来锁，
    // 反向断言 CompareView 里不许再出现那个 class —— 否则第 11 个最易漏的就是
    // tabIndex / hit-expand 这两条看不见的要求。
    expect((compare.match(/<MetricHelp\b/g) ?? []).length).toBe(10);
    expect(compare).not.toContain("metric-help");
    expect(help).toContain('className="metric-help hit-expand"');
    expect(help).toContain("tabIndex={0}");
    expect(help).toContain("data-tip={tip}");
  });

  it("广场贴纸按钮（32/26/28px）挂 hit-expand 且有定位锚点", () => {
    const plaza = readFileSync("src/views/PlazaView.tsx", "utf8");
    expect((plaza.match(/className="plaza-sticker-btn hit-expand"/g) ?? []).length).toBe(2);
    expect(css).toMatch(/\.plaza-sticker-btn\{position:relative\}/);
  });

  it("HomeView 布局切换(28px) 与重命名/删除圆点(22px) 挂 hit-expand", () => {
    const home = readFileSync("src/views/HomeView.tsx", "utf8");
    expect(home).toMatch(/className="hit-expand"[\s\S]{0,200}aria-pressed/);
    expect((home.match(/className="hit-expand"/g) ?? []).length).toBe(3);
    expect((home.match(/position: "relative",/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });
});

describe("2026-10-27 视觉审查批（线上真机截图驱动）", () => {
  it("换页聚焦 <main> 不再给整页套 2px 描边", () => {
    // useRouter 每次换视图都 main.focus()，:focus-visible 会把整页框起来；
    // 首页满宽被裁到视口外才看不见，其余路由全部露馅（/myself /plaza /plaza/:id）。
    expect(css).toMatch(/\.main:focus,\s*\.main:focus-visible\{outline:none\}/);
  });

  it("榜单卡头部窄屏独占一行、按钮文字不折行", () => {
    const profile = readFileSync("src/views/ProfileView.tsx", "utf8");
    expect(profile).toContain('className="section-heading rank-heading"');
    expect(css).toMatch(/\.rank-pill\{white-space:nowrap\}/);
    expect(css).toMatch(/\.rank-heading>h2,\.rank-heading>\.rank-actions\{flex:1 1 100%\}/);
  });

  it("名次 04 起墨色 52%（原 30% 读起来像禁用态）", () => {
    expect(css).toMatch(/\.row-number\{color:color-mix\(in srgb,var\(--text\) 52%,transparent\)\}/);
  });

  it("广场列数切换在单列宽度（≤800px）隐藏", () => {
    expect(css).toMatch(/@media\(max-width:800px\)\{\.plaza-toolbar-right\{display:none\}\}/);
  });

  it("深链空态视口内居中", () => {
    expect(readFileSync("src/App.tsx", "utf8")).toContain(
      'className="empty-state empty-state-standalone"',
    );
    expect(css).toMatch(/\.empty-state-standalone\{[^}]*justify-content:center/);
  });

  it("帖子详情不再重复渲染同名标题", () => {
    expect(readFileSync("src/components/RankingDetail.tsx", "utf8")).toContain(
      "{!hideTitle && <h2>{collectionTitle}</h2>}",
    );
    expect(readFileSync("src/views/PlazaPostView.tsx", "utf8")).toMatch(
      /<RankingDetail[\s\S]{0,400}hideTitle/,
    );
  });
});

describe("2026-10-27 视觉审查批（续）", () => {
  it("/depth 空态动作行与居中标题对齐", () => {
    expect(css).toMatch(/\.depth-view \.empty-state \.action-row\{justify-content:center\}/);
  });
});

describe("2026-11-25 R3 审计批（写请求超时 / busy 守卫 / 焦点锚点 / 遗留绊线）", () => {
  const strip = (source: string) =>
    source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const app = strip(readFileSync("src/App.tsx", "utf8"));
  const block = (start: string, end: string) => app.slice(app.indexOf(start), app.indexOf(end));
  const writeBlocks: Array<[string, string]> = [
    ["async function syncPlazaPost", "function clearAllData"],
    ["async function shareSingleRanking", "async function publishToPlaza"],
    ["async function publishToPlaza", "async function publishProfileToPlaza"],
    ["async function publishProfileToPlaza", "async function share()"],
    ["async function share()", "function openShareModal"],
    ["async function generateShareLink", "let content: ReactNode"],
  ];

  it("六个写请求全部带 20 秒超时（黑洞网络不得把全局 busy 永久锁死）", () => {
    for (const [start, end] of writeBlocks) {
      expect(block(start, end), start).toContain("AbortSignal.timeout(20000)");
    }
  });

  it("分享 / 发布入口都有 busy 防重入守卫，「复制比较链接」按钮已 disabled", () => {
    for (const [start, end] of writeBlocks) {
      expect(block(start, end), start).toMatch(/busy\) return;/);
    }
    const profile = readFileSync("src/views/ProfileView.tsx", "utf8");
    expect(profile).toMatch(
      /<button className="button secondary" disabled=\{busy\} onClick=\{share\}>/,
    );
  });

  it("busy 释放也受代际守卫：迟到的旧请求不得解开新请求的 busy", () => {
    for (const [start, end] of [
      ["async function share()", "function openShareModal"],
      ["async function generateShareLink", "let content: ReactNode"],
    ] as const) {
      expect(block(start, end), start).toMatch(
        /finally \{\s*if \(generation === shareGenRef\.current\) setBusy\(false\);\s*\}/,
      );
    }
  });

  it("对决页略过/暂放后焦点移到对决区锚点，键盘用户不掉回 body", () => {
    const sv = strip(readFileSync("src/views/SortingView.tsx", "utf8"));
    expect(sv).toMatch(/className="duel-grid"\s*ref=\{duelGridRef\}\s*tabIndex=\{-1\}/);
    expect(sv.match(/focusDuelAnchor\(\);/g)?.length).toBe(2);
    expect(sv).toMatch(
      /requestAnimationFrame\(\(\) => duelGridRef\.current\?\.focus\(\{ preventScroll: true \}\)\)/,
    );
    // 两处 blur 必须都跟着锚点接管；裸 blur 会让 Enter 操作后焦点掉回 body。
    expect(sv.match(/\.blur\(\);/g)?.length).toBe(2);
  });

  it("搜索无结果 / 异常时旧候选必须清空（N-06 遗留绊线）", () => {
    const source = strip(readFileSync("src/views/SourceView.tsx", "utf8"));
    const b = source.slice(
      source.indexOf("async function handleCustomSearch"),
      source.indexOf("function pickSuggestion"),
    );
    expect(b.match(/setSuggestions\(\[\]\);/g)?.length).toBe(2);
    expect(b).toMatch(/\} else \{\s*setSuggestions\(\[\]\);\s*setSearchFallback\(query\);/);
    expect(b).toMatch(/catch \{\s*setSuggestions\(\[\]\);\s*setSearchFallback\(query\);/);
  });

  it("AI 配置三个输入变更即清除表单报错（N-07 遗留绊线）", () => {
    const code = strip(readFileSync("src/components/AiConfigDialog.tsx", "utf8"));
    expect(code).toMatch(/setBaseUrl\(event\.target\.value\);\s*setFormError\(null\);/);
    expect(code).toMatch(/setApiKey\(event\.target\.value\);\s*setFormError\(null\);/);
    expect(code).toMatch(/setModel\(event\.target\.value\);\s*setFormError\(null\);/);
  });

  it("年鉴链路只有一个动态入口：wrapped 走 exportPng re-export，App 不再直导", () => {
    expect(app).not.toContain('import("./lib/wrapped")');
    expect(app).toMatch(
      /const \{ renderWrappedPng, wrappedFileName, readDraftLike, draftInsight \} =\s*await import\("\.\/lib\/exportPng"\);/,
    );
    const exportPng = readFileSync("src/lib/exportPng.ts", "utf8");
    expect(exportPng).toContain('export { readDraftLike, draftInsight } from "./wrapped";');
  });
});
