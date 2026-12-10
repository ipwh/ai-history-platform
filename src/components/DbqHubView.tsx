"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  DBQ_SKILLS,
  DBQ_SKILL_META,
  DBQ_STAGE_LABELS,
  type DbqPromptListItem,
  type DbqSkill,
  type DbqStage,
} from "@/lib/dbq-types";
import { api, getLearnerId } from "@/lib/api-client";

interface DbqPromptsResponse {
  defaultStage: DbqStage;
  prompts: DbqPromptListItem[];
}

export function DbqHubView({ initialStage }: { initialStage?: DbqStage }) {
  const [stage, setStage] = useState<DbqStage>(initialStage ?? "senior");
  const [skillFilter, setSkillFilter] = useState<DbqSkill | "all">("all");
  const [prompts, setPrompts] = useState<DbqPromptListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const learnerId = getLearnerId();
    api
      .get<DbqPromptsResponse>(`/api/dbq/prompts?learnerId=${encodeURIComponent(learnerId)}`)
      .then((data) => {
        if (!active) return;
        setPrompts(data.prompts);
        if (!initialStage) setStage(data.defaultStage);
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
      if (skillFilter !== "all" && p.skillType !== skillFilter) return false;
      return true;
    });
  }, [prompts, stage, skillFilter]);

  const practicedCount = useMemo(
    () => prompts.filter((p) => p.stage === stage && p.versionCount > 0).length,
    [prompts, stage],
  );

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <p className="eyebrow">DBQ 資料回應題專項訓練</p>
          <h1 className="page-title">📜 資料回應題（DBQ）工作坊</h1>
          <p className="page-sub">
            針對 DSE 卷一四大核心技能與初中資料線索訓練，左欄對照史料、右欄逐題作答，提交後取得逐項給分與改進建議。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/study" className="btn">
            📚 課題脈絡與雙語詞彙
          </Link>
          <Link href="/tutor" className="btn">
            🏛️ 問學伴查史實
          </Link>
        </div>
      </div>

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
                onClick={() => setStage(s)}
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
          <p className="text-meta font-semibold">按專項技能篩選：</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`chip ${skillFilter === "all" ? "chip--selected" : ""}`}
              onClick={() => setSkillFilter("all")}
            >
              全部技能
            </button>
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
          <p className="font-semibold">此篩選條件下暫時沒有已開放的資料回應題。</p>
          <p className="text-meta">可切換其他技能分類或切換至另一階段題組。</p>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const meta = DBQ_SKILL_META[item.skillType];
            return (
              <article key={item.id} className="card flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="badge badge-accent">{meta.shortLabel}</span>
                    <span className="badge">
                      {item.sources.length} 則史料 · {item.subQuestions.length} 分題 · 滿分{" "}
                      {item.maxMarks} 分
                    </span>
                  </div>
                  <h2 className="text-base font-bold">{item.title}</h2>
                  <p className="text-meta">{meta.dseFocus}</p>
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
