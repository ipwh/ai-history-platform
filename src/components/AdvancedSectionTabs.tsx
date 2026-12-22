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
  essayLabel = "論述題",
}: AdvancedSectionTabsProps) {
  return (
    <section className="advanced-header mb-4">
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
          <span className="advanced-switcher-card__title">資料回應題（DBQ）</span>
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
            <span className="advanced-switcher-card__title">{essayLabel}</span>
          </Link>
        ) : null}
      </nav>
    </section>
  );
}
