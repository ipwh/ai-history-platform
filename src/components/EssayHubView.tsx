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
  ESSAY_TYPE_LABELS,
  ESSAY_TYPES,
  type EssayGradeBand,
  type EssayPromptPublic,
  type EssayPromptStage,
  type EssayType,
} from "@/lib/essay-types";
import { ALL_CURRICULUM_TOPICS, CURRICULUM_TOPICS } from "@/server/seed/curriculum";
import { SENIOR_CURRICULUM_TOPICS } from "@/server/seed/senior-curriculum";
import { EssayParagraphGuidePanel } from "@/components/EssayParagraphGuidePanel";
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
  canSwitchStage?: boolean;
  essayMode?: EssayMode;
  studentLevel?: number | null;
  prompts: EssayPromptWithProgress[];
}

type EssayGradeChoice = "s1" | "s2" | "s3" | "senior";

const GRADE_CHOICES: { key: EssayGradeChoice; label: string; stage: EssayPromptStage }[] = [
  { key: "s1", label: "中一（課題 1–4）", stage: "junior" },
  { key: "s2", label: "中二（課題 5–8）", stage: "junior" },
  { key: "s3", label: "中三（課題 9–12）", stage: "junior" },
  { key: "senior", label: "高中 DSE（中四至中六）", stage: "senior" },
];

const ALL_TOPIC_MAP = new Map(
  ALL_CURRICULUM_TOPICS.map((topic) => [topic.id, topic.title]),
);

const JUNIOR_TOPIC_OPTIONS = [...CURRICULUM_TOPICS].sort(
  (a, b) => a.level - b.level || a.order - b.order,
);

function getTopicNumber(topicId: string | undefined): number | null {
  if (!topicId) return null;
  const match = /(\d+)$/.exec(topicId);
  return match ? Number(match[1]) : null;
}

function getGradeChoiceForTopic(topicId: string | undefined): EssayGradeChoice | null {
  if (!topicId) return null;
  if (topicId.startsWith("hs-topic-")) return "senior";
  const num = getTopicNumber(topicId);
  if (num === null) return null;
  if (num >= 1 && num <= 4) return "s1";
  if (num >= 5 && num <= 8) return "s2";
  if (num >= 9 && num <= 12) return "s3";
  return null;
}

function gradeChoiceForLevel(
  level: number | null | undefined,
  mode: EssayMode,
): EssayGradeChoice {
  if (mode === "s3-bridge") {
    if (level === 2) return "s2";
    if (level === 3) return "s3";
    return "s1";
  }
  if (level === 1) return "s1";
  if (level === 2) return "s2";
  if (level === 3) return "s3";
  return "senior";
}

function topicsForGrade(grade: EssayGradeChoice) {
  if (grade === "senior") return SENIOR_CURRICULUM_TOPICS;
  const level = grade === "s1" ? 1 : grade === "s2" ? 2 : 3;
  return JUNIOR_TOPIC_OPTIONS.filter((t) => t.level === level);
}

function formatJuniorBadge(topicId: string | undefined): string {
  const band = getGradeChoiceForTopic(topicId);
  const num = getTopicNumber(topicId);
  const label =
    band === "s3" ? "中三" : band === "s2" ? "中二" : band === "s1" ? "中一" : "初中";
  return num !== null ? `${label} · 課題 ${num}` : label;
}

export function EssayHubView({
  staffPreview = false,
  canSwitchStage = false,
  essayMode = "full",
  initialJuniorLevel = null,
}: {
  staffPreview?: boolean;
  canSwitchStage?: boolean;
  essayMode?: EssayMode;
  initialJuniorLevel?: number | null;
}) {
  const [data, setData] = useState<PromptsPayload | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [gradeChoice, setGradeChoice] = useState<EssayGradeChoice>(() =>
    gradeChoiceForLevel(initialJuniorLevel, essayMode),
  );
  const [topicFilter, setTopicFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<EssayType | "all">("all");
  const [originFilter, setOriginFilter] = useState<"all" | "curated" | "ai">("all");
  const [showAiPanel, setShowAiPanel] = useState(false);

  const [aiSecondaryTopicId, setAiSecondaryTopicId] = useState<string>("");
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
        if (cancelled) return;
        setData(res);
        const params = new URLSearchParams(window.location.search);
        const urlStage = params.get("stage");
        const urlBand = params.get("band");
        const urlTopic = params.get("topic");
        const urlType = params.get("type");

        const resolvedMode: EssayMode =
          essayMode === "s3-bridge" || res.essayMode === "s3-bridge" ? "s3-bridge" : "full";
        const canSwitch =
          resolvedMode !== "s3-bridge" &&
          Boolean(canSwitchStage || res.canSwitchStage || staffPreview || res.staffPreview);
        const resolvedLevel = initialJuniorLevel ?? res.studentLevel ?? null;

        let nextGrade: EssayGradeChoice =
          resolvedMode === "s3-bridge"
            ? gradeChoiceForLevel(resolvedLevel, "s3-bridge")
            : canSwitch && urlStage === "junior"
              ? gradeChoiceForLevel(resolvedLevel ?? 1, "s3-bridge")
              : "senior";

        if (urlBand === "s1" || urlBand === "s2" || urlBand === "s3") {
          nextGrade = urlBand;
        } else if (urlBand === "senior" && resolvedMode !== "s3-bridge") {
          nextGrade = "senior";
        }

        let nextTopic = "all";
        if (urlTopic) {
          const matchedGrade = getGradeChoiceForTopic(urlTopic);
          if (
            matchedGrade &&
            (matchedGrade !== "senior" || resolvedMode !== "s3-bridge") &&
            (matchedGrade === "senior" || resolvedMode === "s3-bridge" || canSwitch)
          ) {
            nextGrade = matchedGrade;
            nextTopic = urlTopic;
          }
        }

        setGradeChoice(nextGrade);
        setTopicFilter(nextTopic);

        if (urlType && ESSAY_TYPES.includes(urlType as EssayType)) {
          setTypeFilter(urlType as EssayType);
        }

        setError(null);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught);
      });
    return () => {
      cancelled = true;
    };
  }, [essayMode, canSwitchStage, staffPreview, initialJuniorLevel]);

  const effectiveMode: EssayMode =
    essayMode === "s3-bridge" || data?.essayMode === "s3-bridge" ? "s3-bridge" : "full";
  const isS3Bridge = effectiveMode === "s3-bridge";
  const stageSwitchAllowed =
    !isS3Bridge && (canSwitchStage || data?.canSwitchStage || staffPreview || data?.staffPreview);

  const effectiveGrade: EssayGradeChoice = isS3Bridge
    ? gradeChoice === "senior"
      ? "s1"
      : gradeChoice
    : stageSwitchAllowed
      ? gradeChoice
      : "senior";
  const currentStage: EssayPromptStage = effectiveGrade === "senior" ? "senior" : "junior";

  const visibleGradeChoices = isS3Bridge
    ? GRADE_CHOICES.filter((g) => g.stage === "junior")
    : stageSwitchAllowed
      ? GRADE_CHOICES
      : GRADE_CHOICES.filter((g) => g.stage === "senior");

  const topicOptions = useMemo(() => topicsForGrade(effectiveGrade), [effectiveGrade]);

  const stagePrompts = useMemo(() => {
    const prompts = data?.prompts ?? [];
    return prompts.filter((item) => (item.stage ?? "senior") === currentStage);
  }, [data, currentStage]);

  const baseMatched = useMemo(() => {
    return stagePrompts.filter((item) => {
      if (
        effectiveGrade !== "senior" &&
        getGradeChoiceForTopic(item.topicIds[0]) !== effectiveGrade
      ) {
        return false;
      }
      if (topicFilter !== "all" && !item.topicIds.includes(topicFilter)) return false;
      if (typeFilter !== "all" && item.essayType !== typeFilter) return false;
      return true;
    });
  }, [stagePrompts, effectiveGrade, topicFilter, typeFilter]);

  const filtered = useMemo(() => {
    return baseMatched.filter((item) => {
      if (originFilter === "curated" && item.isPersonalAi) return false;
      if (originFilter === "ai" && !item.isPersonalAi) return false;
      return true;
    });
  }, [baseMatched, originFilter]);

  const curatedMatchedCount = useMemo(
    () => baseMatched.filter((p) => !p.isPersonalAi).length,
    [baseMatched],
  );

  const personalAiCount = useMemo(
    () => baseMatched.filter((p) => Boolean(p.isPersonalAi)).length,
    [baseMatched],
  );

  if (error) return <ErrorNotice error={error} />;
  if (!data) {
    return (
      <Loading
        label={
          currentStage === "junior"
            ? "正在載入初中論述自學（初中課題）題庫…"
            : "正在載入高中 DSE 論述題庫…"
        }
      />
    );
  }

  const visibleStages = isS3Bridge ? ESSAY_BRIDGE_STAGES : ESSAY_STAGES;
  const completedCount = stagePrompts.filter((p) =>
    p.progress.completedStages.some((st) => isStageAllowedInMode(st, effectiveMode)),
  ).length;
  const fullCompletedCount = stagePrompts.filter((p) =>
    p.progress.completedStages.includes("full"),
  ).length;

  const canGenerateAi = topicFilter !== "all";
  const showGradeSelect = visibleGradeChoices.length > 1;

  function handleGradeSelect(nextGrade: EssayGradeChoice) {
    setGradeChoice(nextGrade);
    setTopicFilter("all");
    setAiSecondaryTopicId("");
    setOriginFilter("all");
    setGeneratedEssay(null);
    setAiError(null);
  }

  async function handleAiGenerateEssay(e: React.FormEvent) {
    e.preventDefault();
    if (!canGenerateAi) return;
    setAiGenerating(true);
    setAiError(null);
    setGeneratedEssay(null);
    const chosenType: EssayType =
      typeFilter !== "all"
        ? typeFilter
        : ESSAY_TYPES[stagePrompts.length % ESSAY_TYPES.length];
    try {
      const learnerId = getLearnerId();
      const topicIds =
        aiSecondaryTopicId && aiSecondaryTopicId !== topicFilter
          ? [topicFilter, aiSecondaryTopicId]
          : [topicFilter];
      const res = await api.post<{
        prompt: EssayPromptPublic;
        usedDemoFallback: boolean;
        warnings: string[];
      }>("/api/essay/generate", {
        stage: currentStage,
        topicIds,
        essayType: chosenType,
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

  const secondaryTopicPool = currentStage === "junior" ? JUNIOR_TOPIC_OPTIONS : SENIOR_CURRICULUM_TOPICS;
  const seniorThemeATopics = SENIOR_CURRICULUM_TOPICS.filter((t) => Number(getTopicNumber(t.id)) <= 3);
  const seniorThemeBTopics = SENIOR_CURRICULUM_TOPICS.filter((t) => Number(getTopicNumber(t.id)) >= 4);

  return (
    <div className="space-y-4">
      {staffPreview || data.staffPreview ? (
        <Notice tone="info">
          教職員預覽模式（可切換中一至中三及高中 DSE 論述題庫，不影響學生統計）。
          <Link href="/teacher/essays" className="underline ml-2 font-semibold">
            前往教師端管理題目 →
          </Link>
        </Notice>
      ) : null}

      <section className="card space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              📚 平台精選歷史論述題庫（{isS3Bridge || currentStage === "junior" ? "初中論述" : "高中 DSE 論述"} · 共 {stagePrompts.length} 題）
            </h2>
            <p className="text-meta">
              無須等候 AI，直接在下方點選題目「📝 直接作答」或「🧭 分階段練習」。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="badge badge-success">曾練習：{completedCount} 題</span>
            {!isS3Bridge && currentStage === "senior" ? (
              <span className="badge">完成完整論述：{fullCompletedCount} 題</span>
            ) : null}
            <Link href="/records?tab=essay" className="btn btn-sm">
              📄 我的論述記錄與 PDF 匯出
            </Link>
          </div>
        </div>

        {/* 步驟 1：單行篩選條件列 */}
        <div className={`grid gap-3 ${showGradeSelect ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {showGradeSelect ? (
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">① 年級／課程階段</span>
              <select
                className="input"
                value={effectiveGrade}
                onChange={(e) => handleGradeSelect(e.target.value as EssayGradeChoice)}
              >
                {visibleGradeChoices.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">
              {showGradeSelect ? "② 課題篩選" : "① 高中 DSE 課題篩選"}
            </span>
            <select
              className="input"
              value={topicFilter}
              onChange={(e) => {
                setTopicFilter(e.target.value);
                if (aiSecondaryTopicId === e.target.value) setAiSecondaryTopicId("");
              }}
            >
              <option value="all">全部本級課題（{topicOptions.length} 個）</option>
              {effectiveGrade === "senior" ? (
                <>
                  <optgroup label="主題甲：二十世紀亞洲的現代化與蛻變">
                    {seniorThemeATopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="主題乙：二十世紀世界的衝突與合作">
                    {seniorThemeBTopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </optgroup>
                </>
              ) : (
                topicOptions.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title}
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">
              {showGradeSelect ? "③ " : "② "}
              {currentStage === "junior" ? "論述題型篩選" : "DSE 卷二題型篩選"}
            </span>
            <select
              className="input"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as EssayType | "all")}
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

        <div className="guided-action-bar">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={`chip ${originFilter === "all" ? "chip--selected" : ""}`}
              onClick={() => setOriginFilter("all")}
            >
              全部題組（{baseMatched.length}）
            </button>
            <button
              type="button"
              className={`chip ${originFilter === "curated" ? "chip--selected" : ""}`}
              onClick={() => setOriginFilter("curated")}
            >
              🏛️ 平台精選題庫（{curatedMatchedCount}）
            </button>
            {personalAiCount > 0 ? (
              <button
                type="button"
                className={`chip ${originFilter === "ai" ? "chip--selected" : ""}`}
                onClick={() => setOriginFilter("ai")}
              >
                ✨ 我的 AI 題目（{personalAiCount}）
              </button>
            ) : null}
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowAiPanel((prev) => !prev)}
          >
            {showAiPanel ? "收起 AI 自訂出題面板" : "✨ 找不到合適題目？按此用 AI 自訂出新題"}
          </button>
        </div>
      </section>

      <EssayParagraphGuidePanel
        mode="reference"
        availableKinds={
          isS3Bridge || currentStage === "junior"
            ? (["peel", "junior-short-4-7", "junior-structured-8-10", "empathy-writing"] as const)
            : (["peel", "rebuttal-comparison", "intro"] as const)
        }
      />

      {showAiPanel ? (
        <form onSubmit={handleAiGenerateEssay} className="card card--accent space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                ✨ AI 自訂加開論述新題（選填・按上方所選課題與題型生成）
              </h3>
              <p className="text-meta">
                {canGenerateAi
                  ? "可附加跨課題配搭或聚焦關鍵事件。"
                  : "請先於上方「課題篩選」選定單一課題，方可使用 AI 即時出題。"}
              </p>
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!canGenerateAi || aiGenerating}
            >
              {aiGenerating ? "正在生成論述題…" : "✨ 立即 AI 生成新題"}
            </button>
          </div>

          {canGenerateAi ? (
            <div className="grid gap-3 rounded-lg border border-slate-200 bg-white/80 p-3 text-xs sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-slate-700">跨課題配搭（選填）</span>
                <select
                  className="input"
                  value={aiSecondaryTopicId}
                  onChange={(e) => setAiSecondaryTopicId(e.target.value)}
                >
                  <option value="">單一課題練習</option>
                  {secondaryTopicPool
                    .filter((t) => t.id !== topicFilter)
                    .map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-semibold text-slate-700">進階自訂焦點（選填：事件、人物或時期）</span>
                <textarea
                  rows={2}
                  className="input min-h-[76px] w-full text-sm leading-relaxed"
                  placeholder={
                    currentStage === "junior"
                      ? "例如：一次大戰成因、冷戰起源、文藝復興"
                      : "例如：戰後香港工業化、冷戰緩和、大正民主"
                  }
                  value={aiFocus}
                  onChange={(e) => setAiFocus(e.target.value)}
                />
              </label>
            </div>
          ) : null}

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
                <div className="flex flex-wrap gap-2">
                  <Link href={`/essay/${generatedEssay.prompt.id}?mode=direct`} className="btn btn-primary btn-sm">
                    📝 直接作答
                  </Link>
                  <Link href={`/essay/${generatedEssay.prompt.id}`} className="btn btn-sm">
                    🧭 分階段練習
                  </Link>
                </div>
              </div>
            </Notice>
          ) : null}
        </form>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          icon="📝"
          title="找不到符合篩選條件的論述題"
          action={
            <button
              type="button"
              className="btn"
              onClick={() => {
                setTopicFilter("all");
                setTypeFilter("all");
                setOriginFilter("all");
              }}
            >
              重設篩選條件
            </button>
          }
        >
          可放寬課題或題型篩選，或選定單一課題後按「✨ 按以上條件 AI 出新題」。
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
                      {prompt.stage === "junior"
                        ? formatJuniorBadge(prompt.topicIds[0])
                        : prompt.curriculumTheme === "AB"
                          ? "跨主題"
                          : prompt.curriculumTheme === "A"
                            ? "主題甲"
                            : "主題乙"}
                    </span>
                    <span className="badge">{ESSAY_TYPE_LABELS[prompt.essayType]}</span>
                    {prompt.isPersonalAi ? (
                      <span className="badge">✨ AI 自訂練習</span>
                    ) : (
                      <span className="badge badge-success">🏛️ 平台精選</span>
                    )}
                    {prompt.timeSpan ? (
                      <span className="badge">時期：{prompt.timeSpan}</span>
                    ) : null}
                  </div>

                  <h2 className="text-base font-bold leading-snug">{prompt.title}</h2>
                  <p className="text-sm leading-relaxed text-slate-700">{prompt.promptText}</p>

                  <div className="flex flex-wrap gap-1 text-xs text-slate-500">
                    {prompt.topicIds.map((topicId) => (
                      <span key={topicId} className="badge">
                        {ALL_TOPIC_MAP.get(topicId) ?? topicId}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-meta">階段進度：</span>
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

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/essay/${prompt.id}?mode=direct`}
                      className="btn btn-primary text-sm"
                    >
                      📝 直接作答 →
                    </Link>
                    <Link
                      href={`/essay/${prompt.id}`}
                      className="btn text-sm"
                    >
                      🧭 分階段引導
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
