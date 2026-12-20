"use client";

import { useMemo, useState } from "react";

import {
  composeGuidedParagraph,
  ESSAY_PARAGRAPH_GUIDES,
} from "@/lib/essay-paragraph-guides";
import {
  ESSAY_PARAGRAPH_KIND_LABELS,
  type EssayParagraphKind,
} from "@/lib/essay-types";

export interface EssayParagraphGuidePanelProps {
  /**
   * `workbench`：階段三寫作時邊學邊填；`thinking`：階段二論綱的 PEEL 分析與思考；
   * `reference`：純參考教學。
   */
  mode: "workbench" | "reference" | "thinking";
  kind?: EssayParagraphKind;
  availableKinds?: readonly EssayParagraphKind[];
  currentParagraphText?: string;
  onInsertSnippet?: (snippet: string) => void;
  onApplyComposedText?: (text: string, applyMode: "replace" | "append") => void;
}

const DEFAULT_REFERENCE_KINDS: readonly EssayParagraphKind[] = [
  "peel",
  "rebuttal-comparison",
  "intro",
];

const SHORT_KIND_TAB_LABELS: Record<EssayParagraphKind, string> = {
  peel: "PEEL 正論段",
  "rebuttal-comparison": "反方駁論＋比較段",
  intro: "引言立論段",
  "junior-short-4-7": "初中短論述 (4–7 分)",
  "junior-structured-8-10": "初中結構化論述 (8–10 分)",
  "empathy-writing": "歷史代入寫作",
};

export function EssayParagraphGuidePanel({
  mode,
  kind = "peel",
  availableKinds = DEFAULT_REFERENCE_KINDS,
  currentParagraphText = "",
  onInsertSnippet,
  onApplyComposedText,
}: EssayParagraphGuidePanelProps) {
  const [guideOpen, setGuideOpen] = useState(true);
  const [exampleOpen, setExampleOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [applyConfirmOpen, setApplyConfirmOpen] = useState(false);
  const [referenceKind, setReferenceKind] = useState<EssayParagraphKind>(
    availableKinds[0] ?? kind,
  );
  const [stepValuesByKind, setStepValuesByKind] = useState<
    Partial<Record<EssayParagraphKind, string[]>>
  >({});

  const isGuideMode = mode === "reference" || mode === "thinking";
  const activeKind: EssayParagraphKind = isGuideMode
    ? availableKinds.includes(referenceKind)
      ? referenceKind
      : (availableKinds[0] ?? kind)
    : kind;

  const guide = ESSAY_PARAGRAPH_GUIDES[activeKind];

  const currentStepValues = useMemo(() => {
    const saved = stepValuesByKind[activeKind];
    return guide.steps.map((_, idx) => saved?.[idx] ?? "");
  }, [stepValuesByKind, activeKind, guide.steps]);

  const composedPreview = useMemo(
    () => composeGuidedParagraph(currentStepValues, guide.joinMode),
    [currentStepValues, guide.joinMode],
  );

  const updateStepValue = (stepIndex: number, value: string) => {
    setStepValuesByKind((prev) => {
      const nextList = guide.steps.map((_, idx) => prev[activeKind]?.[idx] ?? "");
      nextList[stepIndex] = value;
      return { ...prev, [activeKind]: nextList };
    });
    setApplyConfirmOpen(false);
  };

  const handleAppendStarterToStep = (stepIndex: number, starter: string) => {
    const existing = currentStepValues[stepIndex] ?? "";
    const trimmed = existing.trim();
    const updated = trimmed ? `${existing}${starter}` : starter;
    updateStepValue(stepIndex, updated);
  };

  const handleApplyComposed = () => {
    if (!composedPreview || !onApplyComposedText) return;
    if (currentParagraphText.trim().length === 0) {
      onApplyComposedText(composedPreview, "replace");
      setApplyConfirmOpen(false);
    } else {
      setApplyConfirmOpen((open) => !open);
    }
  };

  const renderWorkedExample = () => (
    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5 text-xs">
      <p className="font-semibold text-slate-900">
        🔍 {guide.workedExample.sampleQuestion}
      </p>
      <div className="grid gap-2.5 md:grid-cols-2">
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 space-y-1.5">
          <p className="font-bold text-amber-950">❌ 常見弱寫示範（易失分寫法）</p>
          <p className="text-slate-800 leading-relaxed">
            {guide.workedExample.weakVersion}
          </p>
          <p className="text-amber-900 leading-relaxed">
            <strong>問題診斷：</strong>
            {guide.workedExample.weakDiagnosis}
          </p>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 space-y-1.5">
          <p className="font-bold text-emerald-950">✅ 高分結構示範（逐句拆解）</p>
          <div className="space-y-1.5 leading-relaxed text-slate-800">
            {guide.workedExample.strongSegments.map((seg) => (
              <p key={seg.badge}>
                <span className="inline-block rounded bg-emerald-700 px-1.5 py-0.5 text-[11px] font-semibold text-white mr-1.5">
                  {seg.badge}
                </span>
                {seg.text}
              </p>
            ))}
          </div>
          <p className="text-emerald-900 leading-relaxed">
            <strong>得分關鍵：</strong>
            {guide.workedExample.strongTakeaway}
          </p>
        </div>
      </div>
    </div>
  );

  const renderBodyContent = () => (
    <div className="space-y-3">
      {/* 口訣與建議篇幅 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-white/90 px-3 py-2 text-xs">
        <p className="text-slate-800 leading-relaxed">
          <strong className="text-emerald-950">寫作口訣：</strong>
          {guide.oneLineSummary}
        </p>
        <span className="badge badge-accent">{guide.targetLength}</span>
      </div>

      {/* 操作切換按鈕列（工作台模式） */}
      {mode === "workbench" ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            className={`chip ${exampleOpen ? "chip--selected" : ""}`}
            onClick={() => setExampleOpen((open) => !open)}
          >
            {exampleOpen ? "▾ 收起弱寫 vs 高分示範" : "🔍 查看弱寫 vs 高分示範"}
          </button>
          <button
            type="button"
            className={`chip ${builderOpen ? "chip--selected" : ""}`}
            onClick={() => setBuilderOpen((open) => !open)}
          >
            {builderOpen ? "▾ 收起步驟填空組裝器" : "🪜 開啟步驟填空組裝器（邊學邊寫）"}
          </button>
        </div>
      ) : null}

      {mode === "workbench" && exampleOpen ? renderWorkedExample() : null}

      {/* 步驟拆解卡片 */}
      <div className="grid gap-2.5 md:grid-cols-2">
        {guide.steps.map((step, idx) => (
          <div
            key={`${activeKind}-${step.code}`}
            className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs space-y-1.5"
          >
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-white">
                {step.code}
              </span>
              <span className="font-bold text-slate-900">{step.title}</span>
            </div>
            <p className="text-slate-700 leading-relaxed">{step.explanation}</p>
            <p className="text-amber-900 leading-relaxed">
              <strong>避雷：</strong>
              {step.pitfall}
            </p>
            {step.sentenceStarters.length > 0 ? (
              <div className="space-y-1 pt-0.5">
                <p className="text-[11px] font-semibold text-slate-500">
                  {mode === "workbench"
                    ? builderOpen
                      ? "點擊插入此步填空框："
                      : "點擊插入正文草稿："
                    : "常用起筆句式："}
                </p>
                <div className="flex flex-wrap gap-1">
                  {step.sentenceStarters.map((starter) =>
                    mode === "workbench" ? (
                      <button
                        key={starter}
                        type="button"
                        className="rounded border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-left text-[11px] text-emerald-950 hover:bg-emerald-100 cursor-pointer"
                        onClick={() => {
                          if (builderOpen) {
                            handleAppendStarterToStep(idx, starter);
                          } else {
                            onInsertSnippet?.(starter);
                          }
                        }}
                      >
                        ＋ {starter}
                      </button>
                    ) : (
                      <span
                        key={starter}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                      >
                        {starter}
                      </span>
                    ),
                  )}
                </div>
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* 步驟填空組裝器（僅工作台模式開啟時顯示） */}
      {mode === "workbench" && builderOpen ? (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-indigo-950">
                🪜 步驟填空組裝器（按上方 {guide.steps.length} 步逐格填寫，一鍵組裝成自然段落）
              </p>
              <p className="text-slate-600">
                系統只會順暢連接你輸入的句子（自動補上句號，不加人工標籤），組裝後仍可在下方作答框自由修改。
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setStepValuesByKind((prev) => ({
                  ...prev,
                  [activeKind]: guide.steps.map(() => ""),
                }));
                setApplyConfirmOpen(false);
              }}
            >
              清空步驟格
            </button>
          </div>

          <div className="grid gap-2">
            {guide.steps.map((step, idx) => (
              <label key={`${activeKind}-input-${step.code}`} className="flex flex-col gap-1">
                <span className="font-semibold text-indigo-950">
                  {step.code}｜{step.title}
                </span>
                <textarea
                  rows={2}
                  className="input text-xs min-h-[56px] leading-relaxed bg-white"
                  placeholder={step.placeholder}
                  value={currentStepValues[idx] ?? ""}
                  onChange={(e) => updateStepValue(idx, e.target.value)}
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-slate-600">
              {guide.joinMode === "paragraph"
                ? "此類寫作將按各步自動分段（雙換行）填入。"
                : "此類寫作將按 PEEL／駁論步驟組合成連貫單段填入。"}
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!composedPreview}
              onClick={handleApplyComposed}
            >
              ✨ 組裝成段落填入下方作答框
            </button>
          </div>

          {applyConfirmOpen && composedPreview ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-indigo-200 bg-white p-2">
              <span className="text-slate-700">
                下方作答框已有文字，請選擇如何填入組裝結果：
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    onApplyComposedText?.(composedPreview, "replace");
                    setApplyConfirmOpen(false);
                  }}
                >
                  覆蓋下方草稿
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    onApplyComposedText?.(composedPreview, "append");
                    setApplyConfirmOpen(false);
                  }}
                >
                  附加於文末
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setApplyConfirmOpen(false)}
                >
                  取消
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* 動筆後快速自檢清單 */}
      <div className="rounded-lg border border-slate-200 bg-white/90 p-2.5 text-xs space-y-1">
        <p className="font-semibold text-slate-900">✅ 提交 AI 診斷前快速自檢：</p>
        <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
          {guide.selfChecklist.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      {isGuideMode ? renderWorkedExample() : null}
    </div>
  );

  if (mode === "thinking") {
    return (
      <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 text-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-indigo-950">🧠 PEEL 分析與思考</p>
            <p className="text-slate-600">
              先想清楚 P → E → E → L，再把要點填入下方論點卡（主題句、史實、推論與扣題）。
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setGuideOpen((open) => !open)}
          >
            {guideOpen ? "收起" : "展開 PEEL 思考"}
          </button>
        </div>
        {guideOpen ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              {availableKinds.map((tabKind) => (
                <button
                  key={tabKind}
                  type="button"
                  className={`chip ${activeKind === tabKind ? "chip--selected" : ""}`}
                  onClick={() => setReferenceKind(tabKind)}
                >
                  {SHORT_KIND_TAB_LABELS[tabKind] ?? ESSAY_PARAGRAPH_KIND_LABELS[tabKind]}
                </button>
              ))}
            </div>
            {renderBodyContent()}
          </>
        ) : null}
      </div>
    );
  }

  if (mode === "reference") {
    return (
      <details className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs">
        <summary className="cursor-pointer font-bold text-emerald-950">
          📖 寫作教學：甚麼是 PEEL 與駁論比較段？（附步驟公式與高分對照範例）
        </summary>
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {availableKinds.map((tabKind) => (
              <button
                key={tabKind}
                type="button"
                className={`chip ${activeKind === tabKind ? "chip--selected" : ""}`}
                onClick={() => setReferenceKind(tabKind)}
              >
                {SHORT_KIND_TAB_LABELS[tabKind] ?? ESSAY_PARAGRAPH_KIND_LABELS[tabKind]}
              </button>
            ))}
          </div>
          {renderBodyContent()}
        </div>
      </details>
    );
  }

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-emerald-950">
            📖 {guide.title}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setGuideOpen((open) => !open)}
        >
          {guideOpen ? "收起教學" : "展開寫法教學"}
        </button>
      </div>
      {guideOpen ? renderBodyContent() : null}
    </div>
  );
}
