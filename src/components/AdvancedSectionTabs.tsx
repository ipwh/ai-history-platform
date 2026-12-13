import Link from "next/link";

interface AdvancedSectionTabsProps {
  active: "dbq" | "essay";
  showEssay: boolean;
  essayLabel?: string;
}

/**
 * 進階訓練共用頂部分頁列：讓資料回應題（DBQ）與歷史論述集中於同一專區，
 * 以大型清晰分頁卡作主要入口，不與日常選擇題／填充題混在同一頁面，
 * 並維持 /dbq 與 /essay 獨立網址可用。
 */
export function AdvancedSectionTabs({
  active,
  showEssay,
  essayLabel = "歷史論述 (Beta)",
}: AdvancedSectionTabsProps) {
  return (
    <section className="advanced-header mb-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">進階訓練專區</p>
          <p className="text-meta">
            精練史料分析（DBQ）與歷史論述寫作，建議先選取年級、課題及專項技能再開始練習。
          </p>
        </div>
      </div>
      <nav
        className="advanced-switcher-grid"
        data-single={!showEssay ? "true" : "false"}
        aria-label="進階訓練項目"
      >
        <Link
          href="/dbq"
          className="advanced-switcher-card"
          data-active={active === "dbq" ? "true" : "false"}
          aria-current={active === "dbq" ? "page" : undefined}
        >
          <span className="advanced-switcher-card__icon" aria-hidden="true">
            📜
          </span>
          <span className="advanced-switcher-card__body">
            <span className="advanced-switcher-card__title-row">
              <span className="advanced-switcher-card__title">資料回應題（DBQ）</span>
              {active === "dbq" ? (
                <span className="advanced-switcher-card__pill">目前項目</span>
              ) : null}
            </span>
            <span className="advanced-switcher-card__desc">
              史料分析、比較異同與 DSE 卷一訓練
            </span>
          </span>
        </Link>
        {showEssay ? (
          <Link
            href="/essay"
            className="advanced-switcher-card"
            data-active={active === "essay" ? "true" : "false"}
            aria-current={active === "essay" ? "page" : undefined}
          >
            <span className="advanced-switcher-card__icon" aria-hidden="true">
              ✍️
            </span>
            <span className="advanced-switcher-card__body">
              <span className="advanced-switcher-card__title-row">
                <span className="advanced-switcher-card__title">{essayLabel}</span>
                {active === "essay" ? (
                  <span className="advanced-switcher-card__pill">目前項目</span>
                ) : null}
              </span>
              <span className="advanced-switcher-card__desc">
                審題拆解、結構大綱與歷史論述寫作
              </span>
            </span>
          </Link>
        ) : null}
      </nav>
    </section>
  );
}
