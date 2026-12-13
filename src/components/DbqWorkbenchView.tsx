"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  DBQ_SKILL_META,
  DBQ_STAGE_LABELS,
  type DbqAttemptRecord,
  type DbqPromptPublic,
  type DbqSubmissionRecord,
} from "@/lib/dbq-types";
import { api, getLearnerId } from "@/lib/api-client";

interface DbqDetailResponse {
  prompt: DbqPromptPublic;
  attempt: DbqAttemptRecord;
  submissions: DbqSubmissionRecord[];
}

interface DbqFeedbackResponse {
  submission: DbqSubmissionRecord;
  attempt: DbqAttemptRecord;
  submissions: DbqSubmissionRecord[];
  provider?: "mock" | "llm" | "fallback";
}

export function DbqWorkbenchView({ promptId }: { promptId: string }) {
  const [prompt, setPrompt] = useState<DbqPromptPublic | null>(null);
  const [attempt, setAttempt] = useState<DbqAttemptRecord | null>(null);
  const [submissions, setSubmissions] = useState<DbqSubmissionRecord[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selectedVerIdx, setSelectedVerIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    const learnerId = getLearnerId();
    api
      .get<DbqDetailResponse>(
        `/api/dbq/prompts/${encodeURIComponent(promptId)}?learnerId=${encodeURIComponent(learnerId)}`,
      )
      .then((data) => {
        if (!active) return;
        setPrompt(data.prompt);
        setAttempt(data.attempt);
        setSubmissions(data.submissions);
        setAnswers(data.attempt.answers ?? {});
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "無法載入資料回應題");
        setLoading(false);
      });
    return () => {
      active = false;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [promptId]);

  const activeSubmission = submissions[selectedVerIdx] ?? null;

  const tutorHref = useMemo(() => {
    if (!prompt) return "/tutor";
    const returnTo = encodeURIComponent(`/dbq/${prompt.id}`);
    const prefill = encodeURIComponent(
      `我正在練習資料回應題「${prompt.title}」，請在不代寫答案的前提下，為我講解相關歷史背景與核心史實。`,
    );
    return `/tutor?from=dbq&topicId=${encodeURIComponent(prompt.topicId)}&essayTitle=${encodeURIComponent(prompt.title)}&returnTo=${returnTo}&prefill=${prefill}`;
  }, [prompt]);

  function handleAnswerChange(subId: string, value: string) {
    const next = { ...answers, [subId]: value };
    setAnswers(next);
    setSaveNotice("編輯中…");
    if (!attempt) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void persistDraft(attempt.id, next);
    }, 1800);
  }

  async function persistDraft(attemptId: string, nextAnswers: Record<string, string>) {
    setSaving(true);
    try {
      const learnerId = getLearnerId();
      await api.patch(`/api/dbq/attempts/${encodeURIComponent(attemptId)}`, {
        answers: nextAnswers,
        learnerId,
      });
      setSaveNotice("已自動儲存草稿");
    } catch {
      setSaveNotice("自動儲存失敗，請按提交或稍後再試");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    if (!attempt) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setError(null);
    setSubmitting(true);
    try {
      const learnerId = getLearnerId();
      const data = await api.post<DbqFeedbackResponse>(
        `/api/dbq/attempts/${encodeURIComponent(attempt.id)}/feedback`,
        { answers, learnerId },
      );
      setAttempt(data.attempt);
      setSubmissions(data.submissions);
      setSelectedVerIdx(0);
      setSaveNotice(`已完成 V${data.submission.versionNo} 批改`);
      setTimeout(() => {
        feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } catch (err) {
      setError(err instanceof Error ? err.message : "提交批改失敗，請稍後再試");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="card skeleton h-24" />
        <div className="dbq-split">
          <div className="card skeleton h-80" />
          <div className="card skeleton h-80" />
        </div>
      </div>
    );
  }

  if (!prompt || !attempt) {
    return (
      <section className="card space-y-3">
        <p className="font-semibold text-red-700">{error ?? "找不到指定的資料回應題"}</p>
        <Link href="/dbq" className="btn">
          返回 DBQ 工作坊
        </Link>
      </section>
    );
  }

  const skillMeta = DBQ_SKILL_META[prompt.skillType];

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/dbq" className="text-meta hover:underline">
                ← 返回 DBQ 題庫
              </Link>
              <span className="badge">{DBQ_STAGE_LABELS[prompt.stage]}</span>
              <span className="badge badge-accent">{skillMeta.label}</span>
            </div>
            <h1 className="page-title mt-1">{prompt.title}</h1>
            <p className="page-sub">{skillMeta.scaffoldTip}</p>
          </div>
          <Link href={tutorHref} className="btn">
            🏛️ 問學伴查史實（不代寫）
          </Link>
        </div>
      </div>

      {error && (
        <div className="card border-red-200 bg-red-50 text-sm text-red-800">{error}</div>
      )}

      <div className="dbq-split">
        {/* 左欄／手機上方可收合史料卡 */}
        <aside className="dbq-sources-pane space-y-3">
          <details className="card dbq-sources-details" open>
            <summary className="cursor-pointer font-bold">
              📄 細閱歷史資料（共 {prompt.sources.length} 則 · 點擊可收合）
            </summary>
            <div className="mt-3 space-y-4">
              {prompt.sources.map((src) => (
                <article key={src.label} className="source-box space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="badge badge-accent">{src.label}</span>
                    <span className="text-meta">{src.provenance}</span>
                  </div>
                  <h2 className="text-sm font-bold">{src.title}</h2>
                  <p className="whitespace-pre-line text-sm leading-relaxed">{src.content}</p>
                  {src.imageCaption && (
                    <p className="text-meta italic">圖說：{src.imageCaption}</p>
                  )}
                </article>
              ))}
            </div>
          </details>
        </aside>

        {/* 右欄：分題作答與回饋 */}
        <div className="space-y-4">
          <section className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="card__title">✏️ 分題作答區（滿分 {prompt.maxMarks} 分）</h2>
              <span className="text-meta">
                {saving ? "儲存中…" : saveNotice ?? "支援自動儲存草稿"}
              </span>
            </div>

            {prompt.subQuestions.map((sub) => {
              const val = answers[sub.id] ?? "";
              return (
                <div key={sub.id} className="space-y-2 rounded-xl border border-slate-200 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold leading-snug">
                      <span className="mr-1.5 text-blue-700">{sub.label}</span>
                      {sub.question}
                    </p>
                    <span className="badge shrink-0">{sub.marks} 分</span>
                  </div>

                  {sub.skillHint && (
                    <details className="text-meta">
                      <summary className="cursor-pointer font-medium text-blue-700">
                        💡 查看答題結構提示
                      </summary>
                      <p className="mt-1 rounded-lg bg-blue-50 px-3 py-2 text-slate-700">
                        {sub.skillHint}
                      </p>
                    </details>
                  )}

                  <textarea
                    rows={sub.marks >= 5 ? 5 : 3}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed focus:border-blue-600 focus:outline-none"
                    placeholder={`作答 ${sub.label}（引用資料線索並結合史實）…`}
                    value={val}
                    onChange={(e) => handleAnswerChange(sub.id, e.target.value)}
                  />
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>建議作答字數：{sub.marks * 25}–{sub.marks * 45} 字</span>
                    <span>已寫 {val.trim().length} 字</span>
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                className="btn"
                disabled={saving}
                onClick={() => void persistDraft(attempt.id, answers)}
              >
                儲存草稿
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting}
                onClick={() => void handleSubmit()}
              >
                {submitting
                  ? "正在批改中…"
                  : submissions.length > 0
                    ? `提交修訂版（V${submissions.length + 1}）批改`
                    : "提交作答並取得逐點批改"}
              </button>
            </div>
          </section>

          {activeSubmission && (
            <section ref={feedbackRef} className="card card--accent space-y-4">
              {(() => {
                const mode = activeSubmission.feedback.gradingMode;
                const isFallbackMode = mode === "fallback" || mode === "mock";
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="eyebrow">
                          {isFallbackMode
                            ? "系統規則引擎初步預估（非 AI 語意批改）"
                            : "AI 逐點批改與改進回饋"}
                        </p>
                        <h2 className="text-lg font-bold">
                          預估得分：{activeSubmission.totalScore} / {activeSubmission.maxScore} 分
                        </h2>
                      </div>
                      {submissions.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
                          {submissions.map((sub, idx) => (
                            <button
                              key={sub.id}
                              type="button"
                              className={`chip ${idx === selectedVerIdx ? "chip--selected" : ""}`}
                              onClick={() => setSelectedVerIdx(idx)}
                            >
                              V{sub.versionNo}（{sub.totalScore}分）
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {isFallbackMode && (
                      <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                        <strong>提示：</strong>
                        {mode === "fallback"
                          ? "AI 服務暫未能連線，本次為規則引擎初步預估，稍後可重新提交。"
                          : "目前為系統示範模式，僅提供初步參考預估。"}
                      </div>
                    )}
                  </>
                );
              })()}

              <p className="rounded-lg bg-white/80 p-3 text-sm font-medium">
                {activeSubmission.feedback.summary}
              </p>

              <div className="space-y-3">
                {activeSubmission.feedback.subFeedbacks.map((fb) => (
                  <div
                    key={fb.subQuestionId}
                    className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">分題 {fb.label}</span>
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {fb.clueScore !== undefined && (
                          <span className="badge">
                            {fb.knowledgeScore === undefined
                              ? `資料提取／線索推論：${fb.clueScore} 分`
                              : `線索推論：${fb.clueScore} 分`}
                          </span>
                        )}
                        {fb.knowledgeScore !== undefined && (
                          <span className="badge">個人史實：{fb.knowledgeScore} 分</span>
                        )}
                        <span className="badge badge-accent">
                          得分：{fb.score} / {fb.maxMarks} 分
                        </span>
                      </div>
                    </div>

                    {fb.strengths.length > 0 && (
                      <div className="text-sm text-emerald-800">
                        <strong>✓ 亮點：</strong>
                        {fb.strengths.join(" ")}
                      </div>
                    )}
                    {fb.gaps.length > 0 && (
                      <div className="text-sm text-amber-900">
                        <strong>△ 待補強：</strong>
                        {fb.gaps.join(" ")}
                      </div>
                    )}
                    {fb.suggestion && (
                      <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-900">
                        <strong>改寫建議：</strong>
                        {fb.suggestion}
                      </p>
                    )}
                    {fb.referencePoints.length > 0 && (
                      <details className="text-xs text-slate-600">
                        <summary className="cursor-pointer font-semibold">
                          展開參考評分要點（作修訂核對用）
                        </summary>
                        <ul className="mt-1 list-disc space-y-0.5 pl-5">
                          {fb.referencePoints.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                ))}
              </div>

              {activeSubmission.feedback.revisionTasks.length > 0 && (
                <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
                  <p className="font-bold">🎯 下一個版本（V{submissions.length + 1}）修改清單：</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {activeSubmission.feedback.revisionTasks.map((task, idx) => (
                      <li key={idx}>{task}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeSubmission.teacherNote && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
                  <strong>👩‍🏫 教師批註：</strong>
                  {activeSubmission.teacherNote}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <p className="text-meta">{activeSubmission.feedback.disclaimer}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Link href="/dbq" className="btn btn-sm">
                    ← 返回 DBQ 題庫
                  </Link>
                  <Link
                    href={`/dbq?ai=1&stage=${prompt.stage}&topic=${encodeURIComponent(prompt.topicId)}`}
                    className="btn btn-primary btn-sm"
                  >
                    ✨ AI 再出一題同課題 DBQ
                  </Link>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
