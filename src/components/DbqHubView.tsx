"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  DBQ_SKILLS,
  DBQ_SKILL_META,
  DBQ_STAGE_LABELS,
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

type JuniorBandFilter = "all" | "s1" | "s2" | "s3";

const JUNIOR_TOPIC_OPTIONS = ALL_CURRICULUM_TOPICS.filter(
  (t) => t.level !== SENIOR_SECONDARY_LEVEL,
).map((t) => ({ id: t.id, title: t.title }));

const SENIOR_TOPIC_OPTIONS = ALL_CURRICULUM_TOPICS.filter(
  (t) => t.level === SENIOR_SECONDARY_LEVEL,
).map((t) => ({ id: t.id, title: t.title }));

function getTopicNumber(topicId: string): number | null {
  const match = /(\d+)$/.exec(topicId);
  return match ? Number(match[1]) : null;
}

function getJuniorBand(topicId: string): JuniorBandFilter | null {
  const num = getTopicNumber(topicId);
  if (num === null) return null;
  if (num >= 1 && num <= 4) return "s1";
  if (num >= 5 && num <= 8) return "s2";
  if (num >= 9 && num <= 12) return "s3";
  return null;
}

function formatTopicBadge(item: DbqPromptListItem): string {
  const num = getTopicNumber(item.topicId);
  if (item.stage === "senior") {
    return num !== null ? `高中 · 課題 ${num}` : "高中課程";
  }
  const band = getJuniorBand(item.topicId);
  const gradeLabel = band === "s1" ? "中一" : band === "s2" ? "中二" : band === "s3" ? "中三" : "初中";
  return num !== null ? `${gradeLabel} · 課題 ${num}` : gradeLabel;
}

export function DbqHubView({ initialStage }: { initialStage?: DbqStage }) {
  const [stage, setStage] = useState<DbqStage>(initialStage ?? "senior");
  const [skillFilter, setSkillFilter] = useState<DbqSkill | "all">("all");
  const [juniorBandFilter, setJuniorBandFilter] = useState<JuniorBandFilter>("all");
  const [seniorTopicFilter, setSeniorTopicFilter] = useState<string>("all");
  const [prompts, setPrompts] = useState<DbqPromptListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 學生端 AI 即時出題狀態（預設展開，方便師生直接進入 AI 出題）
  const [showAiPanel, setShowAiPanel] = useState(true);
  const [onlyPersonalAi, setOnlyPersonalAi] = useState(false);
  const [aiTopicId, setAiTopicId] = useState<string>(
    (initialStage ?? "senior") === "senior"
      ? (SENIOR_TOPIC_OPTIONS[0]?.id ?? "hs-topic-1")
      : (JUNIOR_TOPIC_OPTIONS[0]?.id ?? "topic-1"),
  );
  const [aiSkill, setAiSkill] = useState<DbqSkill>("clue-inference");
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
        const urlAi = params.get("ai");
        if (urlAi === "1") {
          setShowAiPanel(true);
        }
        if (urlStage === "junior" || urlStage === "senior") {
          setStage(urlStage);
          const opts = urlStage === "senior" ? SENIOR_TOPIC_OPTIONS : JUNIOR_TOPIC_OPTIONS;
          setAiTopicId(
            urlTopic && opts.some((t) => t.id === urlTopic)
              ? urlTopic
              : (opts[0]?.id ?? (urlStage === "senior" ? "hs-topic-1" : "topic-1")),
          );
        } else if (urlTopic && SENIOR_TOPIC_OPTIONS.some((t) => t.id === urlTopic)) {
          setStage("senior");
          setAiTopicId(urlTopic);
        } else if (urlTopic && JUNIOR_TOPIC_OPTIONS.some((t) => t.id === urlTopic)) {
          setStage("junior");
          setAiTopicId(urlTopic);
        } else if (!initialStage) {
          setStage(data.defaultStage);
          setAiTopicId(
            data.defaultStage === "senior"
              ? (SENIOR_TOPIC_OPTIONS[0]?.id ?? "hs-topic-1")
              : (JUNIOR_TOPIC_OPTIONS[0]?.id ?? "topic-1"),
          );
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
  }, [initialStage]);

  const filtered = useMemo(() => {
    return prompts.filter((p) => {
      if (p.stage !== stage) return false;
      if (onlyPersonalAi && !p.isPersonalAi) return false;
      if (skillFilter !== "all" && p.skillType !== skillFilter) return false;
      if (stage === "junior" && juniorBandFilter !== "all") {
        if (getJuniorBand(p.topicId) !== juniorBandFilter) return false;
      }
      if (stage === "senior" && seniorTopicFilter !== "all") {
        if (p.topicId !== seniorTopicFilter) return false;
      }
      return true;
    });
  }, [prompts, stage, onlyPersonalAi, skillFilter, juniorBandFilter, seniorTopicFilter]);

  const personalAiCount = useMemo(
    () => prompts.filter((p) => p.stage === stage && p.isPersonalAi).length,
    [prompts, stage],
  );

  const practicedCount = useMemo(
    () => prompts.filter((p) => p.stage === stage && p.versionCount > 0).length,
    [prompts, stage],
  );

  function handleStageChange(nextStage: DbqStage) {
    setStage(nextStage);
    setOnlyPersonalAi(false);
    setJuniorBandFilter("all");
    setSeniorTopicFilter("all");
    setAiTopicId(
      nextStage === "senior"
        ? (SENIOR_TOPIC_OPTIONS[0]?.id ?? "hs-topic-1")
        : (JUNIOR_TOPIC_OPTIONS[0]?.id ?? "topic-1"),
    );
    setGeneratedPrompt(null);
    setGenError(null);
  }

  function handleJuniorBandChange(bandKey: JuniorBandFilter) {
    setJuniorBandFilter(bandKey);
    if (bandKey === "s1") setAiTopicId("topic-1");
    else if (bandKey === "s2") setAiTopicId("topic-5");
    else if (bandKey === "s3") setAiTopicId("topic-9");
  }

  function handleSeniorTopicFilterChange(topicKey: string) {
    setSeniorTopicFilter(topicKey);
    if (topicKey !== "all") {
      setAiTopicId(topicKey);
    }
  }

  async function handleStudentGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setGenError(null);
    setGeneratedPrompt(null);
    try {
      const learnerId = getLearnerId();
      const res = await api.post<GenerateStudentDbqResponse>("/api/dbq/generate", {
        stage,
        topicId: aiTopicId,
        skillType: aiSkill,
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
      if (skillFilter !== "all" && skillFilter !== res.prompt.skillType) {
        setSkillFilter("all");
      }
      if (stage === "junior" && juniorBandFilter !== "all") {
        const genBand = getJuniorBand(res.prompt.topicId);
        if (genBand !== juniorBandFilter) setJuniorBandFilter("all");
      }
      if (stage === "senior" && seniorTopicFilter !== "all" && seniorTopicFilter !== res.prompt.topicId) {
        setSeniorTopicFilter("all");
      }
      setGeneratedPrompt({ prompt: res.prompt, warnings: res.warnings });
      setAiFocus("");
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "AI 即時出題失敗，請稍後再試");
    } finally {
      setGenerating(false);
    }
  }

  const aiTopicOptions = stage === "senior" ? SENIOR_TOPIC_OPTIONS : JUNIOR_TOPIC_OPTIONS;

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <p className="eyebrow">DBQ 資料回應題</p>
          <h1 className="page-title">📜 資料回應題（DBQ）工作坊</h1>
          <p className="page-sub">
            左欄細閱史料、右欄逐題作答，提交後取得 AI 逐項給分與改進建議。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowAiPanel((prev) => !prev)}
          >
            {showAiPanel ? "收起 AI 出題" : "✨ AI 即時出題練習"}
          </button>
          <Link href="/study" className="btn">
            📚 課題脈絡與雙語詞彙
          </Link>
          <Link href="/tutor" className="btn">
            🏛️ 問學伴查史實
          </Link>
        </div>
      </div>

      {showAiPanel && (
        <form onSubmit={handleStudentGenerate} className="card card--accent space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="card__title">✨ AI 個人化 DBQ 即時出題</h2>
              <p className="text-meta">
                按所選課題與技能即時擬定全新練習題（僅你本人可見）。
              </p>
            </div>
            <span className="badge badge-accent">
              {stage === "senior" ? "高中 DSE 雙資料 15 分" : "初中精簡 6 分"}
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="font-semibold">練習課題</span>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                value={aiTopicId}
                onChange={(e) => setAiTopicId(e.target.value)}
              >
                {aiTopicOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">訓練技能</span>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                value={aiSkill}
                onChange={(e) => setAiSkill(e.target.value as DbqSkill)}
              >
                {DBQ_SKILLS.map((sk) => (
                  <option key={sk} value={sk}>
                    {DBQ_SKILL_META[sk].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">想重點練習的主題（選填）</span>
              <input
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                placeholder={stage === "senior" ? "例如：冷戰緩和、戰後香港公屋" : "例如：工業革命、文藝復興"}
                value={aiFocus}
                onChange={(e) => setAiFocus(e.target.value)}
              />
            </label>
          </div>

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

          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setShowAiPanel(false)}>
              關閉
            </button>
            <button type="submit" className="btn btn-primary" disabled={generating}>
              {generating ? "正在根據校本教材出題…" : "✨ 立即生成練習題"}
            </button>
          </div>
        </form>
      )}

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="level-tabs" role="tablist" aria-label="資料題階段">
            {(["senior", "junior"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={stage === s}
                className={`level-tab ${stage === s ? "level-tab--active" : ""}`}
                onClick={() => handleStageChange(s)}
              >
                {DBQ_STAGE_LABELS[s]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="badge badge-accent">
              開放題組：{prompts.filter((p) => p.stage === stage).length} 題
            </span>
            <span className="badge badge-success">曾提交批改：{practicedCount} 題</span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-meta font-semibold">
            {stage === "junior" ? "按年級與課題範圍篩選：" : "按高中課題篩選："}
          </p>
          {stage === "junior" ? (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["all", "全部初中（課題 1–12）"],
                  ["s1", "中一（課題 1–4）"],
                  ["s2", "中二（課題 5–8）"],
                  ["s3", "中三（課題 9–12）"],
                ] as const
              ).map(([bandKey, bandLabel]) => (
                <button
                  key={bandKey}
                  type="button"
                  className={`chip ${juniorBandFilter === bandKey ? "chip--selected" : ""}`}
                  onClick={() => handleJuniorBandChange(bandKey)}
                >
                  {bandLabel}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["all", "全部高中課題"],
                  ["hs-topic-1", "課題 1：香港"],
                  ["hs-topic-2", "課題 2：中國"],
                  ["hs-topic-3", "課題 3：日本"],
                  ["hs-topic-4", "課題 4：衝突與和平"],
                  ["hs-topic-5", "課題 5：協作與繁榮"],
                ] as const
              ).map(([topicKey, topicLabel]) => (
                <button
                  key={topicKey}
                  type="button"
                  className={`chip ${seniorTopicFilter === topicKey ? "chip--selected" : ""}`}
                  onClick={() => handleSeniorTopicFilterChange(topicKey)}
                >
                  {topicLabel}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-meta font-semibold">按專項技能篩選：</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`chip ${skillFilter === "all" && !onlyPersonalAi ? "chip--selected" : ""}`}
              onClick={() => {
                setSkillFilter("all");
                setOnlyPersonalAi(false);
              }}
            >
              全部技能
            </button>
            {personalAiCount > 0 && (
              <button
                type="button"
                className={`chip ${onlyPersonalAi ? "chip--selected" : ""}`}
                onClick={() => setOnlyPersonalAi((prev) => !prev)}
              >
                ✨ 我的 AI 題目（{personalAiCount}）
              </button>
            )}
            {DBQ_SKILLS.map((sk) => (
              <button
                key={sk}
                type="button"
                className={`chip ${skillFilter === sk ? "chip--selected" : ""}`}
                onClick={() => setSkillFilter(sk)}
              >
                {DBQ_SKILL_META[sk].shortLabel}
              </button>
            ))}
          </div>
          {skillFilter !== "all" && (
            <p className="text-meta rounded-lg bg-slate-50 px-3 py-2">
              <strong>{DBQ_SKILL_META[skillFilter].label}：</strong>
              {DBQ_SKILL_META[skillFilter].dseFocus}
            </p>
          )}
        </div>
      </section>

      {error && (
        <section className="card border-red-200 bg-red-50 text-sm text-red-800">{error}</section>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card skeleton h-44" />
          <div className="card skeleton h-44" />
        </div>
      ) : filtered.length === 0 ? (
        <section className="card empty-state">
          <p className="font-semibold">此篩選條件下暫時沒有資料回應題。</p>
          <p className="text-meta">可切換其他篩選，或點擊上方「AI 即時出題練習」。</p>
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
