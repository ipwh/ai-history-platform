"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  DBQ_IMAGE_TEXT_ROLE_LABELS,
  DBQ_SKILL_META,
  DBQ_SOURCE_TYPE_LABELS,
  DBQ_STAGE_LABELS,
  formatSourceProvenanceLine,
  type DbqAttemptRecord,
  type DbqPromptPublic,
  type DbqSubmissionRecord,
} from "@/lib/dbq-types";
import {
  resolveDbqImageTranslationDisplay,
  resolveDbqSourceAuthenticity,
  resolveDbqSourceDisplay,
} from "@/lib/dbq-source-display";
import { DBQ_STRATEGY_MICRO_CARDS } from "@/lib/history-scaffolds";
import { api, getLearnerId } from "@/lib/api-client";
import { DbqSourceChartView } from "@/components/DbqSourceChart";
import { HandwritingPhotoUploader } from "@/components/HandwritingPhotoUploader";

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
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    alt: string;
    residualLines?: string[];
    callouts?: NonNullable<DbqPromptPublic["sources"][number]["imageTextCallouts"]>;
    imageTextStatus?: DbqPromptPublic["sources"][number]["imageTextStatus"];
    authenticityLabel?: string;
  } | null>(null);
  const [failedImageUrls, setFailedImageUrls] = useState<Record<string, boolean>>({});
  const [inquiryNotes, setInquiryNotes] = useState<Record<string, string>>({});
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
        setInquiryNotes(data.attempt.inquiryNotes ?? {});
        setFailedImageUrls({});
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
      void persistDraft(attempt.id, next, inquiryNotes);
    }, 1800);
  }

  function handleInquiryNoteChange(sourceLabel: string, value: string) {
    const nextNotes = { ...inquiryNotes, [sourceLabel]: value };
    setInquiryNotes(nextNotes);
    setSaveNotice("編輯中…");
    if (!attempt) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void persistDraft(attempt.id, answers, nextNotes);
    }, 1800);
  }

  async function persistDraft(
    attemptId: string,
    nextAnswers: Record<string, string>,
    nextInquiryNotes: Record<string, string> = inquiryNotes,
  ) {
    setSaving(true);
    try {
      const learnerId = getLearnerId();
      await api.patch(`/api/dbq/attempts/${encodeURIComponent(attemptId)}`, {
        answers: nextAnswers,
        inquiryNotes: nextInquiryNotes,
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
          <details key={prompt.id} className="card dbq-sources-details" open>
            <summary className="cursor-pointer font-bold">
              📄 歷史資料（{prompt.sources.length} 則）
            </summary>
            <div className="mt-3 space-y-4">
              {prompt.sources.map((src) => {
                const display = resolveDbqSourceDisplay(src, {
                  imageFailed: Boolean(src.imageUrl && failedImageUrls[src.imageUrl]),
                });
                return (
                <article key={src.label} className="source-box space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="badge badge-accent">{src.label}</span>
                      <span className="badge">{DBQ_SOURCE_TYPE_LABELS[display.effectiveSourceType]}</span>
                    </div>
                    <span
                      className="text-meta"
                      title={[
                        src.provenance,
                        src.provenanceMeta?.author,
                        src.provenanceMeta?.year,
                        src.provenanceMeta?.purpose,
                        src.provenanceMeta?.audience,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    >
                      {formatSourceProvenanceLine(src.provenance, src.provenanceMeta)}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold">{src.title}</h2>
                  {(() => {
                    const authenticity = resolveDbqSourceAuthenticity(src);
                    const badgeClass = authenticity.isAiReconstruction
                      ? "border-amber-300 bg-amber-100 text-amber-950"
                      : authenticity.isVerified
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-slate-200 bg-slate-100 text-slate-700";
                    return (
                      <div className="space-y-1">
                        <span
                          className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                        >
                          {authenticity.label}
                        </span>
                        {authenticity.isAiReconstruction && authenticity.disclosure && (
                          <p className="rounded-lg border border-amber-200 bg-amber-50/90 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-950">
                            ⚠️ {authenticity.disclosure}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                  {display.showImage ? (
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          const tx = resolveDbqImageTranslationDisplay(src);
                          setLightboxImage({
                            url: src.imageUrl!,
                            alt: display.imageAltText,
                            authenticityLabel: resolveDbqSourceAuthenticity(src).label,
                            ...(tx.residualTranslationLines.length > 0
                              ? { residualLines: tx.residualTranslationLines }
                              : {}),
                            ...(tx.callouts.length > 0 ? { callouts: tx.callouts } : {}),
                            ...(src.imageTextStatus ? { imageTextStatus: src.imageTextStatus } : {}),
                          });
                        }}
                        className="block w-full overflow-hidden rounded-lg border border-slate-200 bg-white text-left"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src.imageUrl}
                          alt={display.imageAltText}
                          className="max-h-72 w-full object-contain"
                          onError={() =>
                            setFailedImageUrls((prev) => ({
                              ...prev,
                              [src.imageUrl!]: true,
                            }))
                          }
                        />
                      </button>
                    </div>
                  ) : display.showImageFallbackNotice && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                      🖼️ {DBQ_SOURCE_TYPE_LABELS[display.effectiveSourceType]}圖片暫未能載入，以下為畫面文字描述：
                    </p>
                  )}
                  {display.showChart && display.effectiveChartData && (
                    <DbqSourceChartView chartData={display.effectiveChartData} />
                  )}
                  {display.showTable && display.effectiveTableData && (
                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="min-w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-100 text-left">
                            {display.effectiveTableData.headers.map((header, idx) => (
                              <th
                                key={idx}
                                className="border-b border-slate-200 px-2.5 py-1.5 font-semibold text-slate-800"
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {display.effectiveTableData.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="odd:bg-white even:bg-slate-50/60">
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className="border-t border-slate-200 px-2.5 py-1.5 text-slate-700"
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {display.showContent && (
                    <p className="whitespace-pre-line text-sm leading-relaxed">{src.content}</p>
                  )}
                  {(() => {
                    const tx = resolveDbqImageTranslationDisplay(src);
                    if (
                      !tx.hasAnyTranslation &&
                      !(display.isImageSource && src.imageTextStatus === "missing-translation")
                    ) {
                      return null;
                    }
                    return (
                      <div
                        data-testid={`dbq-translation-box-${src.label}`}
                        className="rounded-lg border border-sky-200 bg-sky-50/75 px-3 py-2 text-xs leading-relaxed text-sky-950"
                      >
                        <p className="font-semibold text-sky-900">
                          🔤 圖中英文／外文標籤中譯對照：
                        </p>
                        {src.imageTextStatus === "missing-translation" && !tx.hasAnyTranslation && (
                          <p className="mt-1 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-950">
                            部分圖像文字尚未完成中譯核對，請先以原圖為準。
                          </p>
                        )}
                        {tx.residualTranslationLines.length > 0 && (
                          <p className="mt-0.5 whitespace-pre-line break-words">
                            {tx.residualTranslationLines.join("\n")}
                          </p>
                        )}
                        {tx.callouts.length > 0 && (
                          <ul className="mt-1.5 space-y-1">
                            {tx.callouts.map((callout, cIdx) => {
                              const isUncertain =
                                callout.confidence === "low" ||
                                callout.ocrConfidence === "low" ||
                                callout.translationConfidence === "low" ||
                                callout.verificationStatus === "uncertain" ||
                                callout.verificationStatus === "pending-verification";
                              return (
                                <li
                                  key={`${callout.originalText}-${callout.objectLocation}-${cIdx}`}
                                  className="flex min-w-0 flex-wrap items-center gap-1.5 rounded border border-sky-200/80 bg-white/80 px-2 py-1 text-[11px] break-words"
                                >
                                  {callout.textRole && (
                                    <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] font-medium text-slate-600">
                                      {DBQ_IMAGE_TEXT_ROLE_LABELS[callout.textRole]}
                                    </span>
                                  )}
                                  <span className="break-words font-semibold text-slate-900">
                                    {callout.originalText}
                                  </span>
                                  <span className="text-slate-500">→</span>
                                  <span className="break-words font-bold text-sky-900">
                                    {callout.translation}
                                  </span>
                                  <span className="break-words text-slate-600">
                                    （{callout.objectLocation}）
                                  </span>
                                  {isUncertain && (
                                    <span className="rounded bg-amber-100 px-1 text-amber-900">
                                      原文模糊／譯註待覆核
                                    </span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                        <p className="mt-1.5 text-[10px] text-slate-600">
                          註：譯註僅協助閱讀原圖外文，不改變原圖內容，亦不代表史料真實性或出處已獲核實。
                        </p>
                      </div>
                    );
                  })()}
                  {src.sourceNote && (display.showChart || display.showTable) && (
                    <p className="text-meta">註：{src.sourceNote}</p>
                  )}
                  {display.showImageCaption && src.imageCaption && (
                    <p className="text-meta italic">圖說：{src.imageCaption}</p>
                  )}
                  {src.originalExcerpt && (
                    <details
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
                      data-testid={`dbq-original-excerpt-${src.label}`}
                    >
                      <summary className="cursor-pointer font-semibold text-slate-800">
                        📄 展開外文史料原文（核對翻譯）
                      </summary>
                      <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-700">
                        {src.originalExcerpt}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-500">
                        註：以上為官方檔案館連結所擷取之外文原文摘錄，供師生核對香港繁體中文譯文。
                      </p>
                    </details>
                  )}
                  {src.sourceUrl && src.sourceUrl.startsWith("https://") && (
                    <p className="text-xs text-slate-500">
                      <a
                        href={src.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-700 hover:underline"
                      >
                        資料來源 ↗
                      </a>
                    </p>
                  )}
                </article>
                );
              })}
            </div>
          </details>

          {prompt.inquirySteps && prompt.inquirySteps.length > 0 && (
            <details className="card space-y-2">
              <summary className="cursor-pointer font-bold text-slate-800">
                🧭 史料摘錄筆記（{prompt.inquirySteps.length} 步）
              </summary>
              <div className="space-y-2.5 pt-1">
                {prompt.inquirySteps.map((step) => (
                  <label key={step.sourceLabel} className="block space-y-1 text-xs">
                    <span className="font-semibold text-slate-700">
                      {step.sourceLabel}：{step.question}
                    </span>
                    <input
                      type="text"
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      placeholder="摘錄關鍵事件、數據或立場…"
                      value={inquiryNotes[step.sourceLabel] ?? ""}
                      onChange={(e) =>
                        handleInquiryNoteChange(step.sourceLabel, e.target.value)
                      }
                    />
                  </label>
                ))}
              </div>
            </details>
          )}
        </aside>

        {/* 右欄：分題作答與回饋 */}
        <div className="space-y-4">
          <section className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="card__title">✏️ 作答（滿分 {prompt.maxMarks} 分）</h2>
              <span className="text-meta">
                {saving ? "儲存中…" : saveNotice ?? "已自動儲存"}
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
                        💡 答題提示
                      </summary>
                      <p className="mt-1 rounded-lg bg-blue-50 px-3 py-2 text-slate-700">
                        {sub.skillHint}
                      </p>
                    </details>
                  )}

                  {sub.scaffold &&
                    (sub.scaffold.stepQuestions.length > 0 ||
                      sub.scaffold.binaryChoicePrompt ||
                      sub.scaffold.sentenceStarters.length > 0) && (
                      <details className="text-meta">
                        <summary className="cursor-pointer font-medium text-emerald-700">
                          🪜 答題鷹架
                        </summary>
                        <div className="mt-1.5 space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-slate-800">
                          {sub.scaffold.stepQuestions.length > 0 && (
                            <ul className="list-disc space-y-0.5 pl-4">
                              {sub.scaffold.stepQuestions.map((q, idx) => (
                                <li key={idx}>{q}</li>
                              ))}
                            </ul>
                          )}
                          {sub.scaffold.binaryChoicePrompt && (
                            <p className="font-medium text-emerald-900">
                              ⚖️ 立場引導：{sub.scaffold.binaryChoicePrompt}
                            </p>
                          )}
                          {sub.scaffold.sentenceStarters.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-slate-600">句式：</p>
                              <div className="flex flex-wrap gap-1.5">
                                {sub.scaffold.sentenceStarters.map((starter, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    className="rounded border border-emerald-300 bg-white px-2 py-1 text-left text-xs text-emerald-900 hover:bg-emerald-100"
                                    onClick={() => {
                                      const nextText = val ? `${val}\n${starter}` : starter;
                                      handleAnswerChange(sub.id, nextText);
                                    }}
                                  >
                                    ＋ {starter}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </details>
                    )}

                  <textarea
                    rows={sub.marks >= 5 ? 5 : 3}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed focus:border-blue-600 focus:outline-none"
                    placeholder={`作答 ${sub.label}…`}
                    value={val}
                    onChange={(e) => handleAnswerChange(sub.id, e.target.value)}
                  />
                  <HandwritingPhotoUploader
                    contextHint="dbq"
                    buttonLabel="📷 拍照／上載手寫答案（OCR 轉錄）"
                    onTranscribed={(text) => {
                      const current = val.trim();
                      handleAnswerChange(sub.id, current ? `${current}\n${text}` : text);
                    }}
                  />
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>建議 {sub.marks * 25}–{sub.marks * 45} 字</span>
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
                  ? "批改中…"
                  : submissions.length > 0
                    ? `提交修訂版（V${submissions.length + 1}）`
                    : "提交批改"}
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
                    {((fb.capReasons && fb.capReasons.length > 0) || fb.verbatimCopyWarning) && (
                      <div className="flex flex-wrap gap-1.5">
                        {fb.verbatimCopyWarning && (
                          <span className="badge badge-warning">⚠️ 過度照抄資料原文（已封頂）</span>
                        )}
                        {fb.capReasons?.map((reason, idx) => (
                          <span key={idx} className="badge badge-warning">
                            📏 校準限制：{reason}
                          </span>
                        ))}
                      </div>
                    )}
                    {fb.strategyTipKey && DBQ_STRATEGY_MICRO_CARDS[fb.strategyTipKey] && (
                      <div className="space-y-1 rounded-lg border border-indigo-200 bg-indigo-50/70 p-2.5 text-xs text-indigo-950">
                        <p className="font-bold">
                          {DBQ_STRATEGY_MICRO_CARDS[fb.strategyTipKey].title}
                        </p>
                        <p>
                          <strong>寫作公式：</strong>
                          {DBQ_STRATEGY_MICRO_CARDS[fb.strategyTipKey].fixFormula}
                        </p>
                        <p className="text-slate-700">
                          <strong>示範句：</strong>
                          {DBQ_STRATEGY_MICRO_CARDS[fb.strategyTipKey].goodExample}
                        </p>
                      </div>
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

              {activeSubmission.feedback.groundingSources &&
                activeSubmission.feedback.groundingSources.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700 space-y-1">
                    <p className="font-bold text-slate-800">📚 批改參照之校本教材</p>
                    <ul className="space-y-1">
                      {activeSubmission.feedback.groundingSources.map((src, idx) => (
                        <li key={idx}>
                          <span className="font-semibold">
                            {src.topicTitle}・{src.sectionTitle}（{src.documentTitle}）
                          </span>
                          ：「{src.excerpt}…」
                        </li>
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

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="max-h-[90vh] max-w-4xl space-y-2 rounded-xl bg-white p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-800">{lightboxImage.alt}</p>
                {lightboxImage.authenticityLabel && (
                  <p className="text-[11px] font-medium text-slate-600">
                    {lightboxImage.authenticityLabel}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setLightboxImage(null)}
              >
                關閉
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage.url}
              alt={lightboxImage.alt}
              className="max-h-[68vh] w-auto object-contain"
            />
            {(Boolean(lightboxImage.residualLines && lightboxImage.residualLines.length > 0) ||
              Boolean(lightboxImage.callouts && lightboxImage.callouts.length > 0) ||
              lightboxImage.imageTextStatus === "missing-translation") && (
              <div
                data-testid="dbq-lightbox-translation-box"
                className="max-h-[24vh] overflow-y-auto rounded-lg border border-sky-200 bg-sky-50/90 px-3 py-2 text-xs leading-relaxed text-sky-950"
              >
                <p className="font-semibold text-sky-900">
                  🔤 圖中英文／外文標籤中譯對照：
                </p>
                {lightboxImage.imageTextStatus === "missing-translation" &&
                  (!lightboxImage.residualLines || lightboxImage.residualLines.length === 0) &&
                  (!lightboxImage.callouts || lightboxImage.callouts.length === 0) && (
                    <p className="mt-1 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-950">
                      部分圖像文字尚未完成中譯核對，請先以原圖為準。
                    </p>
                  )}
                {lightboxImage.residualLines && lightboxImage.residualLines.length > 0 && (
                  <p className="mt-0.5 whitespace-pre-line break-words">
                    {lightboxImage.residualLines.join("\n")}
                  </p>
                )}
                {lightboxImage.callouts && lightboxImage.callouts.length > 0 && (
                  <ul className="mt-1.5 space-y-1">
                    {lightboxImage.callouts.map((callout, cIdx) => {
                      const isUncertain =
                        callout.confidence === "low" ||
                        callout.ocrConfidence === "low" ||
                        callout.translationConfidence === "low" ||
                        callout.verificationStatus === "uncertain" ||
                        callout.verificationStatus === "pending-verification";
                      return (
                        <li
                          key={`lb-${callout.originalText}-${callout.objectLocation}-${cIdx}`}
                          className="flex min-w-0 flex-wrap items-center gap-1.5 rounded border border-sky-200/80 bg-white px-2 py-1 text-[11px] break-words"
                        >
                          {callout.textRole && (
                            <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] font-medium text-slate-600">
                              {DBQ_IMAGE_TEXT_ROLE_LABELS[callout.textRole]}
                            </span>
                          )}
                          <span className="break-words font-semibold text-slate-900">
                            {callout.originalText}
                          </span>
                          <span className="text-slate-500">→</span>
                          <span className="break-words font-bold text-sky-900">
                            {callout.translation}
                          </span>
                          <span className="break-words text-slate-600">
                            （{callout.objectLocation}）
                          </span>
                          {isUncertain && (
                            <span className="rounded bg-amber-100 px-1 text-amber-900">
                              原文模糊／譯註待覆核
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="mt-1.5 text-[10px] text-slate-600">
                  註：譯註僅協助閱讀原圖外文，不改變原圖內容，亦不代表史料真實性或出處已獲核實。
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
