import Link from "next/link";

interface AdvancedSectionTabsProps {
  active: "dbq" | "essay";
  showEssay: boolean;
  essayLabel?: string;
}

/**
 * 進階訓練共用頂部分頁列：讓資料回應題（DBQ）與歷史論述集中於同一專區，
 * 不與日常選擇題／填充題混在同一頁面，並維持 /dbq 與 /essay 獨立網址可用。
 */
export function AdvancedSectionTabs({
  active,
  showEssay,
  essayLabel = "歷史論述 (Beta)",
}: AdvancedSectionTabsProps) {
  return (
    <section className="advanced-header mb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">進階訓練</p>
          <p className="text-meta">
            精練史料分析（DBQ）與歷史論述寫作，適合先完成基礎練習後進一步提升。
          </p>
        </div>
        <nav className="level-tabs" aria-label="進階訓練項目">
          <Link
            href="/dbq"
            className="level-tab advanced-tab-link"
            data-active={active === "dbq" ? "true" : "false"}
            aria-current={active === "dbq" ? "page" : undefined}
          >
            📜 資料回應題（DBQ）
          </Link>
          {showEssay ? (
            <Link
              href="/essay"
              className="level-tab advanced-tab-link"
              data-active={active === "essay" ? "true" : "false"}
              aria-current={active === "essay" ? "page" : undefined}
            >
              ✍️ {essayLabel}
            </Link>
          ) : null}
        </nav>
      </div>
    </section>
  );
}
