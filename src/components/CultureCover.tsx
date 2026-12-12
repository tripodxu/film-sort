import { ArrowRight, Blend, ChevronDown, Orbit, Play } from "lucide-react";
import { listOrbEffects, selectIntro } from "../lib/orbEffects/registry";
import { useIntroId } from "../lib/useTheme";
import { useAppEnv } from "../contexts/AppEnvContext";
import { DeferredOrb } from "./DeferredOrb";
import { HeroBackdrop } from "./HeroBackdrop";

interface CoverProps {
  t: (zh: string, en: string) => string;
  start: () => void;
  compare: () => void;
  resume?: () => void;
}

const covers = [{ id: "collage", name: { zh: "艺术拼贴", en: "Collage" } }, ...listOrbEffects()];

// 手绘字标，确保不同设备的斜线、字距和字重保持一致。
function CoverTitle() {
  const a = "M0 82 30 0H53L83 82H61L56 66H26L21 82ZM31 50H51L41 19Z";
  const r =
    "M0 82V0H38C60 0 71 10 71 27Q71 46 54 52L74 82H50L33 55H21V82ZM21 38H37C46 38 50 34 50 27S46 17 37 17H21Z";
  return (
    <svg
      className="cover-type"
      aria-hidden="true"
      viewBox="0 0 590 96"
      fill="currentColor"
      fillRule="evenodd"
    >
      <g transform="translate(0 7)">
        <path d={a} />
        <path d={r} transform="translate(86)" />
        <path d="M158 0H229V18H204V82H183V18H158Z" />
        <path fill="var(--accent)" d="M222 89 257 -7H275L240 89Z" />
        <path d={r} transform="translate(274)" />
        <path d={a} transform="translate(347)" />
        <path d="M433 82V0H453L485 48V0H505V82H485L453 34V82Z" />
        <path d="M513 82V0H534V33L562 0H587L555 36L590 82H564L541 50L534 58V82Z" />
      </g>
    </svg>
  );
}

export function CultureCover({ t, start, compare, resume }: CoverProps) {
  const intro = useIntroId();
  const { locale, setNotice } = useAppEnv();
  return (
    <section className="orb-hero studio-cover" aria-labelledby="culture-title">
      <HeroBackdrop />
      <div className="cover-spread">
        <div className="cover-copy">
          <div className="cover-kicker" aria-hidden="true">
            Personal Culture Index
          </div>
          <h1 id="culture-title" aria-label="ART/RANK">
            <CoverTitle />
          </h1>
          <h2>{t("我的艺术人格", "My artistic profile")}</h2>
          <p>
            {t(
              "在一次次二选一中，排出属于你的作品榜单。",
              "Choose between two works at a time to build your own ranking.",
            )}
          </p>
          <div className="cover-actions">
            <button className="button primary" onClick={resume ?? start}>
              {resume ? <Play size={16} /> : null}
              {resume ? t("继续上次进度", "Resume") : t("开始排序", "Start ranking")}
              <ArrowRight size={18} />
            </button>
            <button className="button secondary" onClick={compare}>
              <Blend size={18} />
              {t("开始相遇", "Compare tastes")}
            </button>
          </div>
        </div>
        <div className="cover-art">
          {intro === "collage" ? (
            <div className="cover-print" aria-hidden="true" />
          ) : (
            <DeferredOrb />
          )}
          <label className="cover-picker">
            <Orbit size={16} aria-hidden="true" />
            <span>{t("开场特效", "Intro effect")}</span>
            <ChevronDown size={13} aria-hidden="true" />
            <select
              aria-label={t("开场特效", "Intro effect")}
              value={intro}
              onChange={(e) => {
                if (!selectIntro(e.currentTarget.value)) {
                  setNotice(t("无法保存开场设置。", "Could not save intro settings."));
                }
              }}
            >
              {covers.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name[locale]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </section>
  );
}
