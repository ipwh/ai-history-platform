"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  DBQ_DATA_FORMATS,
  DBQ_DATA_FORMAT_LABELS,
  DBQ_SKILLS,
  DBQ_SKILL_META,
  DBQ_SUB_SKILLS,
  DBQ_SUB_SKILL_LABELS,
  type DbqDataFormat,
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
  const [aiSubSkills, setAiSubSkills] = useState<DbqSubSkill[]>([]);
  const [aiDataFormat, setAiDataFormat] = useState<DbqDataFormat>("auto");
  const [preferNonText, setPreferNonText] = useState(true);
  const [useWebSources, setUseWebSources] = useState(true);
  const [aiCapabilities, setAiCapabilities] = useState<DbqAiCapabilities | null>(null);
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
        if (data.aiCapabilities) {
          setAiCapabilities(data.aiCapabilities);
        }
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
  const gradeTopicOptions = useMemo(() => topicsForGrade(gradeBand), [gradeBand]);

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

  const canGenerateAi = selectedTopicId !== "all";

  function handleGradeChange(nextBand: DbqGradeBand) {
    setGradeBand(nextBand);
    setSelectedTopicId("all");
    setOriginFilter("all");
    setGeneratedPrompt(null);
    setGenError(null);
  }

  async function handleStudentGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!canGenerateAi) return;
    setGenerating(true);
    setGenError(null);
    setGeneratedPrompt(null);
    const chosenSkill: DbqSkill =
      skillFilter !== "all"
        ? skillFilter
        : DBQ_SKILLS[prompts.length % DBQ_SKILLS.length];
    try {
      const learnerId = getLearnerId();
      const res = await api.post<GenerateStudentDbqResponse>("/api/dbq/generate", {
        stage,
        topicId: selectedTopicId,
        skillType: chosenSkill,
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
              📚 平台精選資料回應題庫（{stage === "senior" ? "高中 DSE 雙資料 15 分" : "初中標準三階 12 分"} · 共 {stageCount} 題）
            </h2>
            <p className="text-meta">
              無須等候 AI，直接在下方點選平台題組即可作答及取得逐點批改。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-success">曾提交批改：{practicedCount} 題</span>
            <Link href="/study" className="btn btn-sm">
              📚 課題脈絡與雙語詞彙
            </Link>
          </div>
        </div>

        {/* 步驟 1：單行三欄篩選 年級 → 課題 → 技能 */}
        <div className="grid gap-3 md:grid-cols-3">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">① 年級／課程階段</span>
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
            <span className="font-semibold text-slate-700">② 課題篩選</span>
            <select
              className="input"
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
            >
              <option value="all">全部本級課題（{gradeTopicOptions.length} 個）</option>
              {gradeTopicOptions.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-slate-700">③ 專項技能篩選</span>
            <select
              className="input"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value as DbqSkill | "all")}
            >
              <option value="all">全部專項技能</option>
              {DBQ_SKILLS.map((sk) => (
                <option key={sk} value={sk}>
                  {DBQ_SKILL_META[sk].label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {skillFilter !== "all" && (
          <p className="text-meta rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
            <strong>{DBQ_SKILL_META[skillFilter].shortLabel}重點：</strong>
            {DBQ_SKILL_META[skillFilter].dseFocus}
          </p>
        )}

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
            onClick={() => setShowAiPanel((prev) => !prev)}
          >
            {showAiPanel ? "收起 AI 自訂出題面板" : "✨ 找不到合適題目？按此用 AI 自訂出新題"}
          </button>
        </div>
      </section>

      {showAiPanel && (
        <form onSubmit={handleStudentGenerate} className="card card--accent space-y-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              ✨ AI 自訂加開資料回應題（選填・按上方所選年級與課題即時生成）
            </h3>
            <p className="text-meta">
              {canGenerateAi
                ? "請先填寫以下選項（可留空），再按下方按鈕即時生成題組。"
                : "請先於上方「② 課題篩選」選定單一課題，方可使用 AI 即時出題。"}
            </p>
          </div>

          {canGenerateAi && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-white/80 p-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">進階自訂焦點（選填：想聚焦的事件、人物或時期）</span>
                <textarea
                  rows={2}
                  className="input min-h-[76px] w-full text-sm leading-relaxed"
                  placeholder={
                    stage === "senior"
                      ? "例如：冷戰緩和、戰後香港公屋、改革開放"
                      : "例如：工業革命、文藝復興、香港開埠"
                  }
                  value={aiFocus}
                  onChange={(e) => setAiFocus(e.target.value)}
                />
              </label>

              <div className="space-y-1">
                <span className="font-semibold text-slate-700">題型能力偏向（選填・可多選）</span>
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
                            prev.includes(sub) ? prev.filter((item) => item !== sub) : [...prev, sub],
                          )
                        }
                      >
                        {DBQ_SUB_SKILL_LABELS[sub]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">數據呈現方式（選填）</span>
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

              <div className="space-y-2 text-slate-700">
                <label className="flex cursor-pointer flex-wrap items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={preferNonText}
                    onChange={(e) => setPreferNonText(e.target.checked)}
                  />
                  <span>優先配對校本已核實圖像／漫畫／數據史料</span>
                  {aiCapabilities && (
                    <span className="text-[11px] text-slate-500">
                      （{(aiCapabilities.verifiedMediaCountsByTopic[selectedTopicId] ?? 0) > 0
                        ? `本課題已有 ${aiCapabilities.verifiedMediaCountsByTopic[selectedTopicId]} 件已核實史料`
                        : "本課題暫無已核實真實圖片，將由 AI 繪製漫畫／統計圖表"}）
                    </span>
                  )}
                </label>
                <label className="flex cursor-pointer flex-wrap items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={useWebSources}
                    onChange={(e) => setUseWebSources(e.target.checked)}
                  />
                  <span>參考權威官網歷史資料（如已啟用）</span>
                  {aiCapabilities && (
                    <span className="text-[11px] text-slate-500">
                      （{aiCapabilities.webSourcesEnabled
                        ? "已啟用・僅補充白名單官網文字摘錄，不含外部圖片"
                        : "目前未啟用外部網站搜尋"}）
                    </span>
                  )}
                </label>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!canGenerateAi || generating}
            >
              {generating ? "正在根據教材出題…" : "✨ 立即 AI 生成新題"}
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
                <p className="font-bold">已為你生成：{generatedPrompt.prompt.title}</p>
                {generatedPrompt.meta && (
                  <div className="flex flex-wrap gap-1.5 text-[11px] text-emerald-900">
                    <span className="badge">
                      校本已核實素材：{generatedPrompt.meta.matchedVerifiedMediaCount > 0 ? `已配對 ${generatedPrompt.meta.matchedVerifiedMediaCount} 件` : "未有本課題已核實素材"}
                    </span>
                    <span className="badge">
                      權威官網文字：{generatedPrompt.meta.webSourcesCount > 0 ? `已參考 ${generatedPrompt.meta.webSourcesCount} 則` : generatedPrompt.meta.webSourcesStatus === "disabled" ? "未啟用" : "未命中白名單摘錄"}
                    </span>
                  </div>
                )}
                {generatedPrompt.warnings.length > 0 && (
                  <p className="text-xs text-emerald-800">{generatedPrompt.warnings.join("；")}</p>
                )}
              </div>
              <Link href={`/dbq/${generatedPrompt.prompt.id}`} className="btn btn-primary btn-sm">
                立即前往作答 →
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
          <p className="font-semibold">此篩選條件下暫時沒有資料回應題。</p>
          <p className="text-meta">可切換其他課題／技能，或選定單一課題後按「✨ 按以上條件 AI 出新題」。</p>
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
