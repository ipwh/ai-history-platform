"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { api, getLearnerId } from "@/lib/api-client";
import {
  ESSAY_BRIDGE_STAGES,
  isStageAllowedInMode,
  type EssayMode,
} from "@/lib/essay-access";
import {
  ESSAY_GRADE_BAND_META,
  ESSAY_STAGE_SHORT_LABELS,
  ESSAY_STAGES,
  ESSAY_THEME_SCOPE_LABELS,
  ESSAY_TYPE_LABELS,
  ESSAY_TYPES,
  type EssayGradeBand,
  type EssayPromptPublic,
  type EssayThemeScope,
  type EssayType,
} from "@/lib/essay-types";
import { SENIOR_CURRICULUM_TOPICS } from "@/server/seed/senior-curriculum";
import { EssayRubricPanel } from "@/components/EssayRubricPanel";
import { EmptyState, ErrorNotice, Loading, Notice } from "@/components/ui";

interface EssayPromptWithProgress extends EssayPromptPublic {
  progress: {
    completedStages: string[];
    draftStages: string[];
    latestUpdatedAt: string | null;
    latestBand: EssayGradeBand | null;
  };
}

interface PromptsPayload {
  staffPreview: boolean;
  essayMode?: EssayMode;
  prompts: EssayPromptWithProgress[];
}

const SENIOR_TOPIC_MAP = new Map(
  SENIOR_CURRICULUM_TOPICS.map((topic) => [topic.id, topic.title]),
);

export function EssayHubView({
  staffPreview = false,
  essayMode = "full",
}: {
  staffPreview?: boolean;
  essayMode?: EssayMode;
}) {
  const [data, setData] = useState<PromptsPayload | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [themeFilter, setThemeFilter] = useState<EssayThemeScope | "all">("all");
  const [topicFilter, setTopicFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<EssayType | "all">("all");

  // 學生端 AI 即時生成論述題
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiTopicId, setAiTopicId] = useState<string>(SENIOR_CURRICULUM_TOPICS[0]?.id ?? "hs-topic-1");
  const [aiSecondaryTopicId, setAiSecondaryTopicId] = useState<string>("");
  const [aiEssayType, setAiEssayType] = useState<EssayType>("factor-weighing");
  const [aiFocus, setAiFocus] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<unknown>(null);
  const [generatedEssay, setGeneratedEssay] = useState<{
    prompt: EssayPromptPublic;
    warnings: string[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const learnerId = getLearnerId();
    api
      .get<PromptsPayload>(`/api/essay/prompts?learnerId=${encodeURIComponent(learnerId)}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const prompts = data?.prompts ?? [];
    return prompts.filter((item) => {
      if (themeFilter !== "all" && item.curriculumTheme !== themeFilter) return false;
      if (topicFilter !== "all" && !item.topicIds.includes(topicFilter)) return false;
      if (typeFilter !== "all" && item.essayType !== typeFilter) return false;
      return true;
    });
  }, [data, themeFilter, topicFilter, typeFilter]);

  if (error) return <ErrorNotice error={error} />;
  if (!data) return <Loading label="正在載入高中 DSE 論述題庫…" />;

  const effectiveMode: EssayMode =
    essayMode === "s3-bridge" || data.essayMode === "s3-bridge" ? "s3-bridge" : "full";
  const isS3Bridge = effectiveMode === "s3-bridge";
  const visibleStages = isS3Bridge ? ESSAY_BRIDGE_STAGES : ESSAY_STAGES;
  const completedCount = data.prompts.filter(
    (p) => p.progress.completedStages.some((st) => isStageAllowedInMode(st, effectiveMode)),
  ).length;
  const fullCompletedCount = data.prompts.filter((p) =>
    p.progress.completedStages.includes("full"),
  ).length;

  async function handleAiGenerateEssay(e: React.FormEvent) {
    e.preventDefault();
    setAiGenerating(true);
    setAiError(null);
    setGeneratedEssay(null);
    try {
      const learnerId = getLearnerId();
      const topicIds =
        aiSecondaryTopicId && aiSecondaryTopicId !== aiTopicId
          ? [aiTopicId, aiSecondaryTopicId]
          : [aiTopicId];
      const res = await api.post<{
        prompt: EssayPromptPublic;
        usedDemoFallback: boolean;
        warnings: string[];
      }>("/api/essay/generate", {
        topicIds,
        essayType: aiEssayType,
        customFocus: aiFocus.trim() || undefined,
        learnerId,
      });
      const withProgress: EssayPromptWithProgress = {
        ...res.prompt,
        isPersonalAi: true,
        progress: {
          completedStages: [],
          draftStages: [],
          latestUpdatedAt: null,
          latestBand: null,
        },
      };
      setData((prev) =>
        prev
          ? {
              ...prev,
              prompts: [withProgress, ...prev.prompts],
            }
          : prev,
      );
      setGeneratedEssay({ prompt: res.prompt, warnings: res.warnings });
      setAiFocus("");
    } catch (caught: unknown) {
      setAiError(caught);
    } finally {
      setAiGenerating(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="card flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold" style={{ color: "var(--accent)" }}>
              {isS3Bridge
                ? "中三升高中銜接專區 ・ 審題拆解 ＋ PEEL 單段精練（Beta）"
                : "中四至中六中文組專區 ・ HKDSE 歷史科試卷二（25 分制校準・Beta）"}
            </p>
            <h1 className="text-2xl font-bold mt-1">
              {isS3Bridge
                ? "🌱 中三論述銜接工作坊 (Beta)"
                : "✍️ DSE 歷史科論述自學工作坊 (Beta)"}
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              {isS3Bridge
                ? "開放「審題拆解 → PEEL 單段」兩階練習（不設 DSE 等級評定）。"
                : "四階鷹架練習（審題 → 論綱 → 單段 → 完整論述）；全文達 350 字附參考等級區間。"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowAiPanel((prev) => !prev)}
            >
              {showAiPanel ? "收起 AI 出題" : "✨ AI 即時生成論述題"}
            </button>
            <Link href="/records?tab=essay" className="btn">
              📄 我的論述記錄與 PDF 匯出
            </Link>
            <Link href="/tutor" className="btn">
              🏛️ 問學伴查史實
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="badge badge-accent">已開放題目：{data.prompts.length} 題</span>
          <span className="badge badge-success">曾練習題目：{completedCount} 題</span>
          {!isS3Bridge ? (
            <span className="badge">完成完整論述：{fullCompletedCount} 題</span>
          ) : null}
        </div>

        {!isS3Bridge ? <EssayRubricPanel /> : null}

        {staffPreview || data.staffPreview ? (
          <Notice tone="info">
            教職員預覽模式（不影響學生統計）。
            <Link href="/teacher/essays" className="underline ml-2 font-semibold">
              前往教師端管理題目 →
            </Link>
          </Notice>
        ) : null}
      </section>

      {showAiPanel ? (
        <form
          onSubmit={handleAiGenerateEssay}
          className="card flex flex-col gap-3"
          style={{ borderColor: "var(--accent)" }}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-bold text-base">✨ AI 個人化 DSE 論述題即時生成</h2>
              <p className="text-xs text-gray-600">
                按課題與題型即時生成原創論述題與審題提示（僅你本人可見）。
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold">主要課題</span>
              <select
                className="input"
                value={aiTopicId}
                onChange={(e) => setAiTopicId(e.target.value)}
              >
                {SENIOR_CURRICULUM_TOPICS.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold">跨課題配搭（選填）</span>
              <select
                className="input"
                value={aiSecondaryTopicId}
                onChange={(e) => setAiSecondaryTopicId(e.target.value)}
              >
                <option value="">單一課題練習</option>
                {SENIOR_CURRICULUM_TOPICS.filter((t) => t.id !== aiTopicId).map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold">DSE 卷二題型</span>
              <select
                className="input"
                value={aiEssayType}
                onChange={(e) => setAiEssayType(e.target.value as EssayType)}
              >
                {ESSAY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {ESSAY_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs">
            <span className="font-semibold">想聚焦的事件、人物或時期（選填）</span>
            <input
              className="input"
              placeholder="例如：1950–1980 年代香港工業化、冷戰緩和政策、日本大正民主"
              value={aiFocus}
              onChange={(e) => setAiFocus(e.target.value)}
            />
          </label>

          {aiError ? <ErrorNotice error={aiError} /> : null}

          {generatedEssay ? (
            <Notice tone="info">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold">已為你生成：{generatedEssay.prompt.title}</p>
                  <p className="text-xs mt-0.5">{generatedEssay.prompt.promptText}</p>
                  {generatedEssay.warnings.length > 0 ? (
                    <p className="text-xs text-amber-800 mt-1">
                      {generatedEssay.warnings.join("；")}
                    </p>
                  ) : null}
                </div>
                <Link href={`/essay/${generatedEssay.prompt.id}`} className="btn btn-primary text-xs">
                  立即進入工作坊練習 →
                </Link>
              </div>
            </Notice>
          ) : null}

          <div className="flex justify-end gap-2">
            <button type="button" className="btn text-xs" onClick={() => setShowAiPanel(false)}>
              關閉
            </button>
            <button type="submit" className="btn btn-primary text-xs" disabled={aiGenerating}>
              {aiGenerating ? "正在生成論述題與審題提示…" : "✨ 立即生成論述題"}
            </button>
          </div>
        </form>
      ) : null}

      <section className="card flex flex-col gap-3">
        <h2 className="font-semibold text-sm">篩選論述題</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-gray-600">高中課程主題</span>
            <select
              className="input"
              value={themeFilter}
              onChange={(event) => setThemeFilter(event.target.value as EssayThemeScope | "all")}
            >
              <option value="all">全部主題</option>
              <option value="A">{ESSAY_THEME_SCOPE_LABELS.A}</option>
              <option value="B">{ESSAY_THEME_SCOPE_LABELS.B}</option>
              <option value="AB">{ESSAY_THEME_SCOPE_LABELS.AB}</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-gray-600">高中課題</span>
            <select
              className="input"
              value={topicFilter}
              onChange={(event) => setTopicFilter(event.target.value)}
            >
              <option value="all">全部 5 個高中課題</option>
              {SENIOR_CURRICULUM_TOPICS.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="font-medium text-gray-600">DSE 卷二題型</span>
            <select
              className="input"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as EssayType | "all")}
            >
              <option value="all">全部題型</option>
              {ESSAY_TYPES.map((type) => (
                <option key={type} value={type}>
                  {ESSAY_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          icon="📝"
          title="找不到符合篩選條件的論述題"
          action={
            <button
              type="button"
              className="btn"
              onClick={() => {
                setThemeFilter("all");
                setTopicFilter("all");
                setTypeFilter("all");
              }}
            >
              重設篩選條件
            </button>
          }
        >
          可放寬主題、課題或題型篩選，或由歷史科教師在教師端新增與發布更多論述題。
        </EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((prompt) => {
            const bandMeta = prompt.progress.latestBand
              ? ESSAY_GRADE_BAND_META[prompt.progress.latestBand]
              : null;
            return (
              <article key={prompt.id} className="card flex flex-col justify-between gap-3">
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="badge badge-accent">
                      {prompt.curriculumTheme === "AB"
                        ? "跨主題"
                        : prompt.curriculumTheme === "A"
                          ? "主題甲"
                          : "主題乙"}
                    </span>
                    <span className="badge">{ESSAY_TYPE_LABELS[prompt.essayType]}</span>
                    {prompt.isPersonalAi ? <span className="badge">✨ AI 自訂練習</span> : null}
                    {prompt.timeSpan ? (
                      <span className="badge">時期：{prompt.timeSpan}</span>
                    ) : null}
                  </div>

                  <h2 className="text-base font-bold leading-snug">{prompt.title}</h2>
                  <p className="text-sm text-gray-700 leading-relaxed">{prompt.promptText}</p>

                  <div className="flex flex-wrap gap-1 text-xs text-gray-500">
                    {prompt.topicIds.map((topicId) => (
                      <span key={topicId} className="badge">
                        {SENIOR_TOPIC_MAP.get(topicId) ?? topicId}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-gray-500">階段進度：</span>
                    {visibleStages.map((stage) => {
                      const done = prompt.progress.completedStages.includes(stage);
                      const inDraft = prompt.progress.draftStages.includes(stage);
                      return (
                        <span
                          key={stage}
                          className={`badge ${
                            done ? "badge-success" : inDraft ? "badge-warning" : ""
                          }`}
                        >
                          {done ? "✓ " : inDraft ? "✎ " : ""}
                          {ESSAY_STAGE_SHORT_LABELS[stage]}
                        </span>
                      );
                    })}
                    {!isS3Bridge && bandMeta ? (
                      <span className="badge badge-accent ml-auto" title={bandMeta.rubricTier}>
                        參考區間：{bandMeta.label}（{bandMeta.dseRange}）
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={`/essay/${prompt.id}`}
                      className="btn btn-primary text-sm"
                    >
                      {prompt.progress.completedStages.some((st) =>
                        isStageAllowedInMode(st, effectiveMode),
                      ) ||
                      prompt.progress.draftStages.some((st) =>
                        isStageAllowedInMode(st, effectiveMode),
                      )
                        ? "繼續練習 →"
                        : "開始練習 →"}
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
