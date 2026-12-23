"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  DBQ_DATA_FORMATS,
  DBQ_DATA_FORMAT_LABELS,
  DBQ_EXAM_FORMATS,
  DBQ_EXAM_FORMAT_LABELS,
  DBQ_EXAM_FORMAT_SPECS,
  DBQ_SKILLS,
  DBQ_SKILL_META,
  DBQ_SUB_SKILLS,
  DBQ_SUB_SKILL_LABELS,
  type DbqDataFormat,
  type DbqExamFormat,
  type DbqPromptListItem,
  type DbqPromptPublic,
  type DbqSkill,
  type DbqStage,
  type DbqSubSkill,
} from "@/lib/dbq-types";
import { api, getLearnerId } from "@/lib/api-client";
import { SENIOR_SECONDARY_LEVEL, type TutorWebSupplementStatus } from "@/lib/types";
import { ALL_CURRICULUM_TOPICS } from "@/server/seed/curriculum";

interface DbqAiCapabilities {
  verifiedMediaCountsByTopic: Record<string, number>;
  webSourcesEnabled: boolean;
}

interface DbqPromptsResponse {
  defaultStage: DbqStage;
  prompts: DbqPromptListItem[];
  aiCapabilities?: DbqAiCapabilities;
}

interface DbqGenerationMeta {
  matchedVerifiedMediaCount: number;
  webSourcesCount: number;
  webSourcesStatus: TutorWebSupplementStatus;
}

interface GenerateStudentDbqResponse {
  prompt: DbqPromptPublic;
  usedDemoFallback: boolean;
  warnings: string[];
  meta?: DbqGenerationMeta;
}

type DbqGradeBand = "s1" | "s2" | "s3" | "senior";

const GRADE_BAND_META: { key: DbqGradeBand; label: string; stage: DbqStage }[] = [
  { key: "s1", label: "中一（課題 1–4）", stage: "junior" },
  { key: "s2", label: "中二（課題 5–8）", stage: "junior" },
  { key: "s3", label: "中三（課題 9–12）", stage: "junior" },
  { key: "senior", label: "高中 DSE（中四至中六）", stage: "senior" },
];

const SENIOR_TOPICS = ALL_CURRICULUM_TOPICS.filter(
  (t) => t.level === SENIOR_SECONDARY_LEVEL,
);

const JUNIOR_TOPICS = ALL_CURRICULUM_TOPICS.filter(
  (t) => t.level !== SENIOR_SECONDARY_LEVEL,
);

function getTopicNumber(topicId: string): number | null {
  const match = /(\d+)$/.exec(topicId);
  return match ? Number(match[1]) : null;
}

function getGradeBandForTopic(topicId: string): DbqGradeBand | null {
  if (topicId.startsWith("hs-topic-")) return "senior";
  const num = getTopicNumber(topicId);
  if (num === null) return null;
  if (num >= 1 && num <= 4) return "s1";
  if (num >= 5 && num <= 8) return "s2";
  if (num >= 9 && num <= 12) return "s3";
  return null;
}

function initialGradeBand(
  initialStage?: DbqStage,
  initialJuniorLevel?: 1 | 2 | 3 | null,
): DbqGradeBand {
  if (initialStage === "junior") {
    if (initialJuniorLevel === 1) return "s1";
    if (initialJuniorLevel === 2) return "s2";
    if (initialJuniorLevel === 3) return "s3";
    return "s1";
  }
  return "senior";
}

function topicsForGrade(band: DbqGradeBand) {
  if (band === "senior") return SENIOR_TOPICS;
  const level = band === "s1" ? 1 : band === "s2" ? 2 : 3;
  return JUNIOR_TOPICS.filter((t) => t.level === level);
}

function formatTopicBadge(item: DbqPromptListItem): string {
  const num = getTopicNumber(item.topicId);
  if (item.stage === "senior") {
    return num !== null ? `高中 · 課題 ${num}` : "高中課程";
  }
  const band = getGradeBandForTopic(item.topicId);
  const gradeLabel =
    band === "s1" ? "中一" : band === "s2" ? "中二" : band === "s3" ? "中三" : "初中";
  return num !== null ? `${gradeLabel} · 課題 ${num}` : gradeLabel;
}

export function DbqHubView({
  initialStage,
  initialJuniorLevel = null,
}: {
  initialStage?: DbqStage;
  initialJuniorLevel?: 1 | 2 | 3 | null;
}) {
  const [gradeBand, setGradeBand] = useState<DbqGradeBand>(() =>
    initialGradeBand(initialStage, initialJuniorLevel),
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string>("all");
  const [skillFilter, setSkillFilter] = useState<DbqSkill | "all">("all");
  const [originFilter, setOriginFilter] = useState<"all" | "curated" | "ai">("all");
  const [showAiPanel, setShowAiPanel] = useState(false);

  const [prompts, setPrompts] = useState<DbqPromptListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [aiFocus, setAiFocus] = useState("");
  const [aiTopicId, setAiTopicId] = useState<string>("");
  const [aiSkillType, setAiSkillType] = useState<DbqSkill>("source-and-knowledge");
  const [aiSectionIds, setAiSectionIds] = useState<string[]>([]);
  const [aiSubSkills, setAiSubSkills] = useState<DbqSubSkill[]>([]);
  const [aiExamFormat, setAiExamFormat] = useState<DbqExamFormat>("junior-exam");
  const [aiDataFormat, setAiDataFormat] = useState<DbqDataFormat>("auto");
  const [preferNonText, setPreferNonText] = useState(true);
  const [useWebSources, setUseWebSources] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [generatedPrompt, setGeneratedPrompt] = useState<{
    prompt: DbqPromptPublic;
    warnings: string[];
    meta?: DbqGenerationMeta;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const learnerId = getLearnerId();
    api
      .get<DbqPromptsResponse>(`/api/dbq/prompts?learnerId=${encodeURIComponent(learnerId)}`)
      .then((data) => {
        if (!active) return;
        setPrompts(data.prompts);
        const params = new URLSearchParams(window.location.search);
        const urlStage = params.get("stage");
        const urlTopic = params.get("topic");
        const urlSkill = params.get("skill");

        let nextBand: DbqGradeBand = initialGradeBand(
          initialStage ?? data.defaultStage,
          initialJuniorLevel,
        );
        let nextTopic = "all";

        if (urlTopic) {
          const topicBand = getGradeBandForTopic(urlTopic);
          if (topicBand) {
            nextBand = topicBand;
            nextTopic = urlTopic;
          }
        } else if (urlStage === "senior") {
          nextBand = "senior";
        } else if (urlStage === "junior") {
          nextBand =
            initialJuniorLevel === 2 ? "s2" : initialJuniorLevel === 3 ? "s3" : "s1";
        }

        setGradeBand(nextBand);
        setSelectedTopicId(nextTopic);

        if (urlSkill && DBQ_SKILLS.includes(urlSkill as DbqSkill)) {
          setSkillFilter(urlSkill as DbqSkill);
        }
        if (params.get("ai") === "1") {
          setShowAiPanel(true);
        }

        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "無法載入資料回應題清單");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialStage, initialJuniorLevel]);

  const stage: DbqStage = gradeBand === "senior" ? "senior" : "junior";
  const stageExamFormats = DBQ_EXAM_FORMATS.filter(
    (fmt) => DBQ_EXAM_FORMAT_SPECS[fmt].stage === stage,
  );
  const effectiveExamFormat = stageExamFormats.includes(aiExamFormat)
    ? aiExamFormat
    : stageExamFormats[0];
  const effectiveAiTopicId = selectedTopicId !== "all" ? selectedTopicId : aiTopicId;
  const effectiveAiSkillType: DbqSkill =
    skillFilter !== "all" ? skillFilter : aiSkillType;
  const gradeTopicOptions = useMemo(() => topicsForGrade(gradeBand), [gradeBand]);
  const selectedTopic = useMemo(
    () => gradeTopicOptions.find((topic) => topic.id === effectiveAiTopicId) ?? null,
    [gradeTopicOptions, effectiveAiTopicId],
  );
  const practiceRangeSections = useMemo(
    () =>
      selectedTopic?.sections.flatMap((section) =>
        section.children?.length ? section.children : [section],
      ) ?? [],
    [selectedTopic],
  );

  const baseMatched = useMemo(() => {
    return prompts.filter((p) => {
      if (p.stage !== stage) return false;
      if (gradeBand !== "senior" && getGradeBandForTopic(p.topicId) !== gradeBand) return false;
      if (selectedTopicId !== "all" && p.topicId !== selectedTopicId) return false;
      if (skillFilter !== "all" && p.skillType !== skillFilter) return false;
      return true;
    });
  }, [prompts, stage, gradeBand, selectedTopicId, skillFilter]);

  const filtered = useMemo(() => {
    return baseMatched.filter((p) => {
      if (originFilter === "curated" && p.isPersonalAi) return false;
      if (originFilter === "ai" && !p.isPersonalAi) return false;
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

  const stageCount = useMemo(
    () => prompts.filter((p) => p.stage === stage).length,
    [prompts, stage],
  );

  const practicedCount = useMemo(
    () => prompts.filter((p) => p.stage === stage && p.versionCount > 0).length,
    [prompts, stage],
  );

  const canGenerateAi = effectiveAiTopicId !== "";

  function handleGradeChange(nextBand: DbqGradeBand) {
    setGradeBand(nextBand);
    setSelectedTopicId("all");
    setAiTopicId("");
    setAiSectionIds([]);
    setOriginFilter("all");
    setGeneratedPrompt(null);
    setGenError(null);
  }

  function handleTopicChange(nextTopicId: string) {
    setSelectedTopicId(nextTopicId);
    setAiTopicId(nextTopicId === "all" ? "" : nextTopicId);
    setAiSectionIds([]);
    setGeneratedPrompt(null);
    setGenError(null);
  }

  function handleToggleAiPanel() {
    setShowAiPanel((prev) => !prev);
  }

  function toggleAiSection(sectionId: string) {
    setAiSectionIds((current) =>
      current.includes(sectionId)
        ? current.filter((id) => id !== sectionId)
        : [...current, sectionId],
    );
    setGeneratedPrompt(null);
    setGenError(null);
  }

  async function handleStudentGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!canGenerateAi) {
      setGenError("請先選擇課題。");
      return;
    }
    setGenerating(true);
    setGenError(null);
    setGeneratedPrompt(null);
    try {
      const learnerId = getLearnerId();
      const res = await api.post<GenerateStudentDbqResponse>("/api/dbq/generate", {
        stage,
        topicId: effectiveAiTopicId,
        ...(aiSectionIds.length > 0 ? { sectionIds: aiSectionIds } : {}),
        skillType: effectiveAiSkillType,
        examFormat: effectiveExamFormat,
        ...(aiSubSkills.length > 0 ? { subSkills: aiSubSkills } : {}),
        ...(aiDataFormat !== "auto" ? { preferredDataFormat: aiDataFormat } : {}),
        preferNonTextFromLibrary: preferNonText,
        useWebSources,
        customFocus: aiFocus.trim() || undefined,
        learnerId,
      });
      const listItem: DbqPromptListItem = {
        ...res.prompt,
        isPersonalAi: true,
        latestScore: null,
        versionCount: 0,
        statusLabel: "尚未作答",
      };
      setPrompts((prev) => [listItem, ...prev]);
      setGeneratedPrompt({ prompt: res.prompt, warnings: res.warnings, meta: res.meta });
      setAiFocus("");
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "AI 即時出題失敗，請稍後再試");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="card space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              📚 資料回應題庫（{stage === "senior" ? "高中 DSE" : "初中"} · {stageCount} 題）
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-success">已練：{practicedCount} 題</span>
            <Link href="/study" className="btn btn-sm">
              📚 課題筆記
            </Link>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">年級</span>
            <select
              className="input"
              value={gradeBand}
              onChange={(e) => handleGradeChange(e.target.value as DbqGradeBand)}
            >
              {GRADE_BAND_META.map((item) => (
                <option key={item.key} value={item.key}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">課題</span>
            <select
              className="input"
              value={selectedTopicId}
              onChange={(e) => handleTopicChange(e.target.value)}
            >
              <option value="all">全部課題（{gradeTopicOptions.length}）</option>
              {gradeTopicOptions.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">技能</span>
            <select
              className="input"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value as DbqSkill | "all")}
            >
              <option value="all">全部技能</option>
              {DBQ_SKILLS.map((sk) => (
                <option key={sk} value={sk}>
                  {DBQ_SKILL_META[sk].label}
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
            {personalAiCount > 0 && (
              <button
                type="button"
                className={`chip ${originFilter === "ai" ? "chip--selected" : ""}`}
                onClick={() => setOriginFilter("ai")}
              >
                ✨ 我的 AI 題目（{personalAiCount}）
              </button>
            )}
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleToggleAiPanel}
          >
            {showAiPanel ? "收起 AI 出題" : "✨ AI 自訂出題"}
          </button>
        </div>
      </section>

      {showAiPanel && (
        <form onSubmit={handleStudentGenerate} className="card card--accent space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">✨ AI 自訂出題</h3>
            {!canGenerateAi && <span className="text-meta">選擇課題後即可立即生成</span>}
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2">
            {selectedTopicId === "all" && (
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">選擇課題</span>
                <select
                  className="input text-xs"
                  value={aiTopicId}
                  onChange={(e) => {
                    setAiTopicId(e.target.value);
                    setAiSectionIds([]);
                    setGeneratedPrompt(null);
                    setGenError(null);
                  }}
                >
                  <option value="">請選擇課題…</option>
                  {gradeTopicOptions.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block space-y-1">
              <span className="font-semibold text-slate-700">主訓技能</span>
              <select
                className="input text-xs"
                value={effectiveAiSkillType}
                onChange={(e) => {
                  const nextSkill = e.target.value as DbqSkill;
                  setAiSkillType(nextSkill);
                  if (skillFilter !== "all") setSkillFilter(nextSkill);
                }}
              >
                {DBQ_SKILLS.map((sk) => (
                  <option key={sk} value={sk}>
                    {DBQ_SKILL_META[sk].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {canGenerateAi && (
            <div className="space-y-3 text-xs">
              {practiceRangeSections.length > 0 && (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-slate-700">練習範圍（選填）</span>
                    <button
                      type="button"
                      className="chip"
                      data-selected={aiSectionIds.length === 0}
                      aria-pressed={aiSectionIds.length === 0}
                      disabled={generating}
                      onClick={() => {
                        setAiSectionIds([]);
                        setGeneratedPrompt(null);
                        setGenError(null);
                      }}
                    >
                      全部範圍（預設）
                    </button>
                    {practiceRangeSections.map((section) => {
                      const selected = aiSectionIds.includes(section.id);
                      return (
                        <button
                          key={section.id}
                          type="button"
                          className="chip"
                          data-selected={selected}
                          aria-pressed={selected}
                          disabled={generating}
                          onClick={() => toggleAiSection(section.id)}
                        >
                          {section.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">自訂焦點（選填）</span>
                <textarea
                  rows={2}
                  className="input min-h-[64px] w-full text-sm leading-relaxed"
                  placeholder={
                    stage === "senior"
                      ? "例如：冷戰緩和、戰後香港公屋、改革開放"
                      : "例如：工業革命、文藝復興、香港開埠"
                  }
                  value={aiFocus}
                  onChange={(e) => setAiFocus(e.target.value)}
                />
              </label>

              <details className="rounded-lg border border-slate-200 bg-white/80 px-3 py-2">
                <summary className="cursor-pointer font-semibold text-slate-700">
                  更多選項（規格・技能・數據・來源）
                </summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">擬卷規格</span>
                    <select
                      className="input text-xs"
                      value={effectiveExamFormat}
                      onChange={(e) => setAiExamFormat(e.target.value as DbqExamFormat)}
                    >
                      {stageExamFormats.map((fmt) => (
                        <option key={fmt} value={fmt}>
                          {DBQ_EXAM_FORMAT_LABELS[fmt]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">數據呈現</span>
                    <select
                      className="input text-xs"
                      value={aiDataFormat}
                      onChange={(e) => setAiDataFormat(e.target.value as DbqDataFormat)}
                    >
                      {DBQ_DATA_FORMATS.map((fmt) => (
                        <option key={fmt} value={fmt}>
                          {DBQ_DATA_FORMAT_LABELS[fmt]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="mt-2 space-y-1">
                  <span className="font-semibold text-slate-700">題型能力</span>
                  <div className="flex flex-wrap gap-1.5">
                    {DBQ_SUB_SKILLS.map((sub) => {
                      const selected = aiSubSkills.includes(sub);
                      return (
                        <button
                          key={sub}
                          type="button"
                          className={`chip ${selected ? "chip--selected" : ""}`}
                          onClick={() =>
                            setAiSubSkills((prev) =>
                              prev.includes(sub)
                                ? prev.filter((item) => item !== sub)
                                : [...prev, sub],
                            )
                          }
                        >
                          {DBQ_SUB_SKILL_LABELS[sub]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap gap-3 text-slate-700">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={preferNonText}
                      onChange={(e) => setPreferNonText(e.target.checked)}
                    />
                    <span>優先使用已核實圖像／數據史料</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={useWebSources}
                      onChange={(e) => setUseWebSources(e.target.checked)}
                    />
                    <span>參考權威官網文字</span>
                  </label>
                </div>
              </details>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!canGenerateAi || generating}
            >
              {generating
                ? "生成中…"
                : !canGenerateAi
                  ? "請先選擇課題"
                  : "✨ 生成新題"}
            </button>
          </div>

          {genError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {genError}
            </div>
          )}

          {generatedPrompt && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-950">
              <div className="space-y-1">
                <p className="font-bold">已生成：{generatedPrompt.prompt.title}</p>
                {generatedPrompt.warnings.length > 0 && (
                  <p className="text-xs text-emerald-800">{generatedPrompt.warnings.join("；")}</p>
                )}
              </div>
              <Link href={`/dbq/${generatedPrompt.prompt.id}`} className="btn btn-primary btn-sm">
                開始作答 →
              </Link>
            </div>
          )}
        </form>
      )}

      {error && (
        <section className="card border-red-200 bg-red-50 text-sm text-red-800">{error}</section>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card skeleton h-40" />
          <div className="card skeleton h-40" />
        </div>
      ) : filtered.length === 0 ? (
        <section className="card empty-state">
          <p className="font-semibold">沒有符合條件的題目。</p>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const meta = DBQ_SKILL_META[item.skillType];
            return (
              <article key={item.id} className="card flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="badge">{formatTopicBadge(item)}</span>
                      <span className="badge badge-accent">{meta.shortLabel}</span>
                      {item.isPersonalAi ? (
                        <span className="badge">✨ AI 自訂</span>
                      ) : (
                        <span className="badge badge-success">🏛️ 平台精選</span>
                      )}
                    </div>
                    <span className="badge">
                      {item.sources.length} 則史料 · {item.subQuestions.length} 分題 · 滿分{" "}
                      {item.maxMarks} 分
                    </span>
                  </div>
                  <h2 className="text-base font-bold">{item.title}</h2>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`badge ${
                        item.versionCount > 0 ? "badge-success" : "badge-warning"
                      }`}
                    >
                      {item.statusLabel}
                    </span>
                    {item.latestScore !== null && (
                      <span className="font-semibold text-emerald-700">
                        最新：{item.latestScore} / {item.maxMarks} 分（V{item.versionCount}）
                      </span>
                    )}
                  </div>
                  <Link href={`/dbq/${item.id}`} className="btn btn-primary btn-sm">
                    {item.versionCount > 0 ? "繼續修訂作答" : "開始作答"}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
