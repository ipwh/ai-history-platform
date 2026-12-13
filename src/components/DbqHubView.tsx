"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  DBQ_SKILLS,
  DBQ_SKILL_META,
  type DbqPromptListItem,
  type DbqPromptPublic,
  type DbqSkill,
  type DbqStage,
} from "@/lib/dbq-types";
import { api, getLearnerId } from "@/lib/api-client";
import { SENIOR_SECONDARY_LEVEL } from "@/lib/types";
import { ALL_CURRICULUM_TOPICS } from "@/server/seed/curriculum";

interface DbqPromptsResponse {
  defaultStage: DbqStage;
  prompts: DbqPromptListItem[];
}

interface GenerateStudentDbqResponse {
  prompt: DbqPromptPublic;
  usedDemoFallback: boolean;
  warnings: string[];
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
  const [onlyPersonalAi, setOnlyPersonalAi] = useState(false);

  const [prompts, setPrompts] = useState<DbqPromptListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [aiFocus, setAiFocus] = useState("");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [generatedPrompt, setGeneratedPrompt] = useState<{
    prompt: DbqPromptPublic;
    warnings: string[];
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

  const filtered = useMemo(() => {
    return prompts.filter((p) => {
      if (p.stage !== stage) return false;
      if (gradeBand !== "senior" && getGradeBandForTopic(p.topicId) !== gradeBand) return false;
      if (selectedTopicId !== "all" && p.topicId !== selectedTopicId) return false;
      if (onlyPersonalAi && !p.isPersonalAi) return false;
      if (skillFilter !== "all" && p.skillType !== skillFilter) return false;
      return true;
    });
  }, [prompts, stage, gradeBand, selectedTopicId, onlyPersonalAi, skillFilter]);

  const personalAiCount = useMemo(
    () =>
      prompts.filter(
        (p) =>
          p.stage === stage &&
          p.isPersonalAi &&
          (gradeBand === "senior" || getGradeBandForTopic(p.topicId) === gradeBand),
      ).length,
    [prompts, stage, gradeBand],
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
    setOnlyPersonalAi(false);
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
      setGeneratedPrompt({ prompt: res.prompt, warnings: res.warnings });
      setAiFocus("");
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "AI 即時出題失敗，請稍後再試");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleStudentGenerate} className="card space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge badge-accent">
              {stage === "senior" ? "高中 DSE 雙資料 15 分" : "初中精簡 6 分"} · 開放 {stageCount} 題
            </span>
            <span className="badge badge-success">曾提交批改：{practicedCount} 題</span>
          </div>
          <Link href="/study" className="btn btn-sm">
            📚 課題脈絡與雙語詞彙
          </Link>
        </div>

        {/* 步驟 1：單行三欄選擇 年級 → 課題 → 技能 */}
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
            <span className="font-semibold text-slate-700">② 課題</span>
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
            <span className="font-semibold text-slate-700">③ 專項技能</span>
            <select
              className="input"
              value={skillFilter}
              onChange={(e) => setSkillFilter(e.target.value as DbqSkill | "all")}
            >
              <option value="all">全部技能（AI 出題自動挑選）</option>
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

        {/* 步驟 2：精簡行動列 */}
        <div className="guided-action-bar">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-slate-900">
              平台題組：{filtered.length} 題
            </span>
            {personalAiCount > 0 && (
              <button
                type="button"
                className={`chip ${onlyPersonalAi ? "chip--selected" : ""}`}
                onClick={() => setOnlyPersonalAi((prev) => !prev)}
              >
                ✨ 只看我的 AI 題目（{personalAiCount}）
              </button>
            )}
            {!canGenerateAi && (
              <span className="text-meta">
                可直接於下方作答，或選定單一課題後按右側 AI 出新題
              </span>
            )}
          </div>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!canGenerateAi || generating}
          >
            {generating ? "正在根據教材出題…" : "✨ 按以上條件 AI 出新題"}
          </button>
        </div>

        {canGenerateAi && (
          <details className="text-xs">
            <summary className="cursor-pointer font-semibold text-slate-600">
              ▸ 進階自訂焦點（選填）
            </summary>
            <div className="mt-2">
              <input
                className="input"
                placeholder={
                  stage === "senior"
                    ? "想聚焦的事件或主題，例如：冷戰緩和、戰後香港公屋、改革開放"
                    : "想聚焦的事件或主題，例如：工業革命、文藝復興、香港開埠"
                }
                value={aiFocus}
                onChange={(e) => setAiFocus(e.target.value)}
              />
            </div>
          </details>
        )}

        {genError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {genError}
          </div>
        )}

        {generatedPrompt && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-950">
            <div>
              <p className="font-bold">已為你生成：{generatedPrompt.prompt.title}</p>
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
                      {item.isPersonalAi && <span className="badge">✨ AI 自訂</span>}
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
