"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { api, getLearnerId } from "@/lib/api-client";
import { ApiError } from "@/lib/api-errors";
import {
  AI_VERDICT_LABELS,
  DIFFICULTY_LABELS,
  QUESTION_REPORT_REASONS,
  QUESTION_REPORT_REASON_LABELS,
  QUESTION_TYPE_LABELS,
  QUESTION_ORIGIN_LABELS,
  type AdaptiveStarEntry,
  type Health,
  type PracticeSession,
  type QuestionFeedback,
  type QuestionReportReason,
  type StudentQuestion,
} from "@/lib/types";
import { ErrorNotice, Notice, ProgressBar, QuestionSkeleton } from "@/components/ui";

interface PracticeViewData {
  session: PracticeSession;
  questions: StudentQuestion[];
  notice: string | null;
  feedback: QuestionFeedback[];
}

/**
 * 提交答案的等待上限。
 *
 * 伺服器端可能包含 AI 批改（LLM 逾時 45 秒），亦有機會撞上資料庫備份，
 * 但 Cloud Run 的請求逾時是 300 秒且會直接切斷連線（手機顯示英文 `Load failed`）。
 * 90 秒仍在可接受範圍內，而且可以換成「請重試」這類可行動的中文提示。
 */
const ANSWER_SUBMIT_TIMEOUT_MS = 90_000;

function feedbackMap(view: PracticeViewData): Record<string, QuestionFeedback> {
  return Object.fromEntries(view.feedback.map((item) => [item.questionId, item]));
}

function draftMap(view: PracticeViewData): Record<string, string> {
  return Object.fromEntries(view.feedback.map((item) => [item.questionId, item.answer]));
}

export function PracticeRunner({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  /**
   * 由學伴「返回這題」回來時，網址會帶 `?question=`：
   * 學生不必再自己找回剛才那一題（答案與回饋已存在伺服器，會一併顯示）。
   */
  const returnQuestionId = searchParams.get("question");
  const appliedReturnQuestion = useRef(false);
  const [data, setData] = useState<PracticeViewData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, QuestionFeedback>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [completing, setCompleting] = useState(false);
  const [aiGradingAvailable, setAiGradingAvailable] = useState(false);
  /** 「其他選項」（跳過、返回未作答、提早結束、離開）預設收起，避免與主要按鈕並排誤按 */
  const [moreOpen, setMoreOpen] = useState(false);
  const [adaptBanner, setAdaptBanner] = useState<string | null>(null);

  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<Health>("/api/health")
      .then((health) => {
        if (!cancelled) setAiGradingAvailable(health.aiGrading === true);
      })
      .catch(() => {
        if (!cancelled) setAiGradingAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const learnerId = getLearnerId();
    api
      // 載入時限：避免網絡停滯時無限等待（畫面會一直停在「正在載入題目…」）。
      // 提交答案不設時限（伺服器端 AI 批改可能較慢）。
      .get<PracticeViewData>(`/api/practice/${sessionId}?learnerId=${learnerId}`, {
        timeoutMs: 20_000,
      })
      .then((view) => {
        if (cancelled) return;
        setData(view);
        setFeedback(feedbackMap(view));
        setDrafts(draftMap(view));
        setError(null);
        // 由學伴返回：只跳一次，之後學生自由翻頁不會被拉回
        if (!appliedReturnQuestion.current) {
          appliedReturnQuestion.current = true;
          const index = returnQuestionId
            ? view.questions.findIndex((question) => question.id === returnQuestionId)
            : -1;
          if (index >= 0) setCurrentIndex(index);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId, reloadToken, returnQuestionId]);

  const questions = data?.questions ?? [];
  const isAdaptive = data?.session.adaptive === true;
  const totalTarget = isAdaptive ? (data?.session.questionCount ?? questions.length) : questions.length;
  const currentStar = data?.session.currentStar ?? 3;
  const starHistory: AdaptiveStarEntry[] = data?.session.starHistory ?? [];
  const current = questions[currentIndex];
  const currentFeedback = current ? feedback[current.id] : undefined;
  const answeredCount = Object.keys(feedback).length;

  /** 未作答的題目（順序＝題目次序）：用來引導學生補答，而不是靠「下一題」跳過 */
  const unanswered = questions
    .map((question, index) => ({ question, index }))
    .filter((item) => feedback[item.question.id] === undefined);
  const firstUnansweredIndex = unanswered[0]?.index ?? -1;

  /**
   * 仍有未作答題目時攔截重新整理／關閉分頁。
   *
   * 已提交的答案其實已存在伺服器，但重新載入會令學生以為作答中斷；
   * 瀏覽器只會顯示它自己的固定文字（不能自訂），作用只是「停一停、想一想」。
   */
  useEffect(() => {
    if (!data) return;
    if (unanswered.length === 0) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [data, unanswered.length]);

  const progress = useMemo(
    () => (totalTarget === 0 ? 0 : answeredCount / totalTarget),
    [answeredCount, totalTarget],
  );

  /**
   * 提交失敗後重新讀取這次練習。
   *
   * 連線被中途切斷時（手機顯示 `Load failed`），伺服器端的寫入通常已經完成，
   * 只是回應沒有送達。若該題其實已記錄，就直接顯示回饋並清掉錯誤，
   * 避免學生以為答案消失了而重複提交。
   */
  async function refreshRecordedAnswer(questionId: string): Promise<void> {
    try {
      const view = await api.get<PracticeViewData>(
        `/api/practice/${sessionId}?learnerId=${getLearnerId()}`,
        { timeoutMs: 20_000 },
      );
      if (!view.feedback.some((item) => item.questionId === questionId)) return;
      setData(view);
      setFeedback(feedbackMap(view));
      setDrafts(draftMap(view));
      setSubmitError(null);
    } catch {
      // 仍然讀不到：保留原本的錯誤提示，由學生自行重試。
    }
  }

  async function handleSubmit() {
    if (!current) return;
    // 兩次點擊可能在 React 重新渲染之前都觸發（按鈕的 disabled 尚未生效），
    // 而伺服器端每次提交都會呼叫一次 AI 批改，因此必須在此擋掉重複提交。
    if (submitting) return;
    const answer = (drafts[current.id] ?? "").trim();
    if (answer.length === 0) {
      setSubmitError(new Error("請先作答再提交。"));
      return;
    }

    // 提交後同一個位置會變成「下一題」：即使學生雙擊，第二下亦只是前進一題
    // （該題已作答），可用「上一題」返回；未作答的題目不會因此被跳過。
    setSubmitting(true);
    setSubmitError(null);
    setAdaptBanner(null);
    try {
      const result = await api.post<{
        feedback: QuestionFeedback;
        nextQuestion?: StudentQuestion | null;
        currentStar?: number;
        starHistory?: AdaptiveStarEntry[];
      }>(
        `/api/practice/${sessionId}/answers`,
        { learnerId: getLearnerId(), questionId: current.id, answer },
        { timeoutMs: ANSWER_SUBMIT_TIMEOUT_MS },
      );
      setFeedback((prev) => ({ ...prev, [current.id]: result.feedback }));
      if (data?.session.adaptive) {
        const prevStar = data.session.currentStar ?? 3;
        const nextStarVal = result.currentStar ?? prevStar;
        if (result.feedback.isCorrect === true) {
          setAdaptBanner(
            nextStarVal > prevStar
              ? `表現出色！難度提升至 ${nextStarVal}★，下一題更具挑戰。`
              : `已達最高難度 ${nextStarVal}★！繼續保持。`,
          );
        } else if (result.feedback.isCorrect === false) {
          setAdaptBanner(
            nextStarVal < prevStar
              ? `難度調低至 ${nextStarVal}★，先穩固核心概念。`
              : `目前維持 ${nextStarVal}★ 基礎題，先重溫本題解說再繼續。`,
          );
        }
        setData((prev) => {
          if (!prev) return prev;
          const appended =
            result.nextQuestion && !prev.questions.some((q) => q.id === result.nextQuestion!.id)
              ? [...prev.questions, result.nextQuestion]
              : prev.questions;
          return {
            ...prev,
            questions: appended,
            session: {
              ...prev.session,
              currentStar: nextStarVal,
              starHistory: result.starHistory ?? prev.session.starHistory,
            },
          };
        });
      }
    } catch (caught) {
      setSubmitError(caught);
      void refreshRecordedAnswer(current.id);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplete() {
    const unanswered = questions.length - answeredCount;
    if (
      unanswered > 0 &&
      !window.confirm(
        `仍有 ${unanswered} 題未作答，未作答的題目不會計分。確定要結束這次練習嗎？`,
      )
    ) {
      return;
    }
    setCompleting(true);
    try {
      await api.post(
        `/api/practice/${sessionId}/complete`,
        { learnerId: getLearnerId() },
        { timeoutMs: ANSWER_SUBMIT_TIMEOUT_MS },
      );
      router.push(`/practice/${sessionId}/result`);
    } catch (caught) {
      setSubmitError(caught);
      setCompleting(false);
    }
  }

  /**
   * 離開練習一律先確認。
   *
   * 以往「離開」是一個直接的連結，手機上與「下一題」同列，誤按一下就會離開作答頁
   * 而不會察覺。現在改為按鈕並說明後果（未作答的題目不會計分，已提交的答案會保留）。
   */
  function handleLeave(): void {
    const remaining = questions.length - answeredCount;
    const message =
      remaining > 0
        ? `仍有 ${remaining} 題未作答，未作答的題目不會計分。已提交的答案會保留，之後可在「我的記錄」按「繼續作答」返回這份練習。確定離開嗎？`
        : "已完成全部題目，可以在「我的記錄」查看這次練習。確定離開嗎？";
    if (window.confirm(message)) router.push("/");
  }

  /** 跳題或補答後收起「其他選項」，畫面只留下一個主要動作 */
  function goToQuestion(index: number): void {
    setMoreOpen(false);
    setCurrentIndex(Math.max(0, Math.min(questions.length - 1, index)));
  }

  if (error) return <ErrorNotice error={error} onRetry={() => setReloadToken((t) => t + 1)} />;
  // 伺服器回傳成功但題目清單是空的：以前會永遠停在「正在載入題目…」（`!current` 為真），
  // 學生與教師都無法判斷發生甚麼事。這裡改為明確、可重試的錯誤（Sprint 23）。
  if (data && questions.length === 0) {
    return (
      <ErrorNotice
        error={new ApiError(
          "伺服器回傳的題目清單是空的，因此未能顯示題目。",
          200,
          [],
          "empty",
        )}
        onRetry={() => setReloadToken((t) => t + 1)}
      />
    );
  }
  if (!data || !current) return <QuestionSkeleton />;

  const isLast = currentIndex === questions.length - 1;
  const hasAnswer = (drafts[current.id] ?? "").trim().length > 0;
  const allAnswered = answeredCount >= totalTarget;
  /**
   * 最後一題已提交但仍有其他題目未作答時，主要按鈕改為「補答未作答的 N 題」：
   * 預設行動是補齊，而不是結束（要提早結束須經「其他選項」再確認）。
   */
  const primaryIsBackfill = currentFeedback !== undefined && isLast && unanswered.length > 0;
  /** 每一刻只顯示「現在應該按哪一個」：引導學生由選答案 → 提交 → 下一題。 */
  const stepHint = currentFeedback
    ? primaryIsBackfill
      ? `尚有 ${unanswered.length} 題未作答，請按「補答未作答的 ${unanswered.length} 題」繼續（要結束請按「其他選項」）。`
      : isLast
        ? "已提交，請按「完成練習並查看結果」。"
        : "已提交，請按「下一題」繼續。"
    : hasAnswer
      ? "已填寫答案，請按「提交答案」查看結果。"
      : current.questionType === "mc"
        ? "第 1 步：點選一個答案方格。"
        : "第 1 步：輸入答案。";

  return (
    <div className="flex flex-col gap-4" data-section="practice">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-meta">
            第 {currentIndex + 1} / {totalTarget} 題 ・ 已作答 {answeredCount} 題
          </p>
          <div className="meta-row">
            {isAdaptive ? (
              <span className="badge badge-warning" aria-label={`目前難度 ${currentStar} 星`}>
                目前難度：{"★".repeat(currentStar)}
                {"☆".repeat(5 - currentStar)}
              </span>
            ) : null}
            <span className="badge">{QUESTION_TYPE_LABELS[current.questionType]}</span>
            {/* 填充題不設難度（練習設定不提供），因此不顯示難度標籤，避免顯示一個學生沒有選過的難度。 */}
            {current.questionType === "mc" ? (
              <span className="badge">{DIFFICULTY_LABELS[current.difficulty]}</span>
            ) : null}
            <span className="badge badge-accent">{QUESTION_ORIGIN_LABELS[current.origin]}</span>
          </div>
        </div>

        <ProgressBar value={progress} />

        {isAdaptive ? (
          <div className="adaptive-steps" aria-label="自適應快測進度">
            {Array.from({ length: totalTarget }, (_, idx) => {
              const entry = starHistory[idx];
              const isCurrent = idx === currentIndex;
              return (
                <span
                  key={idx}
                  className={`adaptive-step ${
                    entry
                      ? entry.isCorrect
                        ? "adaptive-step--ok"
                        : "adaptive-step--bad"
                      : isCurrent
                        ? "adaptive-step--current"
                        : ""
                  }`}
                >
                  第{idx + 1}題 {entry ? (entry.isCorrect ? "✔" : "✘") : ""}
                </span>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* 練習的組成（題數／題型）只佔一行淡色文字：不描述題目是怎樣生成的，
          亦不與題目爭奪注意力。 */}
      {data.notice ? <p className="text-meta">{data.notice}</p> : null}

      {/* 題目是主角：字級最大、沒有其他按鈕與它爭奪注意力 */}
      <article className="card flex flex-col gap-4" style={{ padding: "1.2rem 1.25rem" }}>
        <h1 className="question-stem">{current.question}</h1>

        {current.questionType === "mc" ? (
          <div className="flex flex-col gap-2">
            {current.options.map((option, index) => {
              const selected = (drafts[current.id] ?? "") === option;
              let state: string | undefined;
              if (currentFeedback) {
                if (option === currentFeedback.correctAnswer) state = "correct";
                else if (option === currentFeedback.answer) state = "wrong";
              }
              return (
                <button
                  key={`${index}-${option}`}
                  type="button"
                  className="option-row"
                  data-selected={selected}
                  data-state={state}
                  disabled={currentFeedback !== undefined}
                  onClick={() =>
                    setDrafts((prev) => ({ ...prev, [current.id]: option }))
                  }
                >
                  <span className="option-key" aria-hidden="true">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="option-row__text">{option}</span>
                </button>
              );
            })}
          </div>
        ) : current.questionType === "fill" ? (
          <input
            type="text"
            value={drafts[current.id] ?? ""}
            placeholder="請輸入答案"
            disabled={currentFeedback !== undefined}
            onChange={(event) =>
              setDrafts((prev) => ({ ...prev, [current.id]: event.target.value }))
            }
          />
        ) : (
          <textarea
            rows={6}
            value={drafts[current.id] ?? ""}
            placeholder="請以自己的文字作答；提交後 AI 會按得分要點批改，你亦可自行覆核。"
            disabled={currentFeedback !== undefined}
            onChange={(event) =>
              setDrafts((prev) => ({ ...prev, [current.id]: event.target.value }))
            }
          />
        )}

        {submitError ? <ErrorNotice error={submitError} /> : null}

        {adaptBanner && currentFeedback ? (
          <Notice tone={currentFeedback.isCorrect ? "info" : "warning"}>{adaptBanner}</Notice>
        ) : null}

        {currentFeedback ? (
          <FeedbackPanel
            feedback={currentFeedback}
            sessionId={sessionId}
            returnHref={`/practice/${sessionId}?question=${encodeURIComponent(current.id)}`}
          />
        ) : (
          <p className="text-meta">
            {current.questionType === "mc"
              ? "先點選一個答案方格；提交前不會顯示答案。"
              : aiGradingAvailable
                ? "提交後會由 AI 按語意批改，用字不同不會直接判錯。"
                : "提交前不會顯示答案，請先自行作答。"}
          </p>
        )}
      </article>

      {/* 每次只保留一個主要動作：先「提交答案」，提交後同一個位置才變成「下一題」。
          跳過、提早結束、離開等不可逆或容易誤按的操作收進「其他選項」，並先確認；
          作答期間學生眼前只有「現在該按的那一個」。 */}
      <div className="action-bar">
        <p className="practice-step" aria-live="polite">
          {stepHint}
        </p>

        <div className="action-bar__main">
          {currentFeedback ? (
            primaryIsBackfill ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => goToQuestion(firstUnansweredIndex)}
              >
                補答未作答的 {unanswered.length} 題
              </button>
            ) : isLast ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleComplete()}
                disabled={completing}
              >
                {completing ? "正在計算成績…" : "完成練習並查看結果"}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => goToQuestion(currentIndex + 1)}
              >
                下一題
              </button>
            )
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleSubmit()}
              disabled={submitting || !hasAnswer}
              title={hasAnswer ? undefined : "請先選擇或輸入答案"}
            >
              {submitting
                ? aiGradingAvailable && current.questionType !== "mc"
                  ? "AI 批改中…"
                  : "提交中…"
                : "提交答案"}
            </button>
          )}
        </div>

        <div className="action-bar__links">
          {currentIndex > 0 ? (
            <button
              type="button"
              className="btn"
              onClick={() => goToQuestion(currentIndex - 1)}
            >
              上一題
            </button>
          ) : null}

          <div className="practice-more">
            <button
              type="button"
              className="btn"
              aria-expanded={moreOpen}
              aria-controls="practice-more-panel"
              onClick={() => setMoreOpen((open) => !open)}
            >
              其他選項
            </button>
            {moreOpen ? (
              <div
                id="practice-more-panel"
                className="practice-more__panel"
                role="group"
                aria-label="其他選項"
              >
                {firstUnansweredIndex !== -1 && firstUnansweredIndex !== currentIndex ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => goToQuestion(firstUnansweredIndex)}
                  >
                    返回未作答的題目（{unanswered.length}）
                  </button>
                ) : null}
                {!isLast ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => goToQuestion(currentIndex + 1)}
                  >
                    {currentFeedback ? "繼續下一題" : "跳過這題（保持未作答）"}
                  </button>
                ) : null}
                {isLast ? (
                  primaryIsBackfill ? (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setMoreOpen(false);
                        void handleComplete();
                      }}
                      disabled={completing}
                    >
                      {completing
                        ? "正在計算成績…"
                        : `完成練習並查看結果（${unanswered.length} 題未作答）`}
                    </button>
                  ) : null
                ) : (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setMoreOpen(false);
                      void handleComplete();
                    }}
                    disabled={completing}
                  >
                    {completing
                      ? "正在計算成績…"
                      : allAnswered
                        ? "完成練習並查看結果"
                        : "提早結束練習"}
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setMoreOpen(false);
                    handleLeave();
                  }}
                >
                  離開練習
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {isAdaptive && starHistory.length > 0 ? (
        <section className="card space-y-2">
          <h2 className="card__title">⚡ 即時答題記錄</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {starHistory.map((item) => (
              <div
                key={`${item.questionIndex}-${item.questionId}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold">第 {item.questionIndex + 1} 題</span>
                  <span className="ml-1.5 text-amber-700">{"★".repeat(item.star)}</span>
                  <p className="truncate text-slate-600">{item.knowledgePoint || "核心概念"}</p>
                </div>
                <span className={`badge ${item.isCorrect ? "badge-success" : "badge-danger"}`}>
                  {item.isCorrect ? "✔ 答對" : "✘ 錯題"}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function FeedbackPanel({
  feedback,
  sessionId,
  returnHref,
}: {
  feedback: QuestionFeedback;
  sessionId: string;
  /** 由學伴返回時要回到哪一題（含 `?question=`，見 PracticeRunner） */
  returnHref: string;
}) {
  const aiVerdict = feedback.aiGrading?.verdict ?? null;
  const verdict = feedback.isCorrect
    ? {
        text: aiVerdict === "correct" ? "答對了（AI 語意批改）" : "答對了",
        icon: "✓",
        className: "verdict verdict--ok",
      }
    : {
        text: feedback.answer.trim().length === 0 ? "未作答" : "答錯了",
        icon: feedback.answer.trim().length === 0 ? "〜" : "✗",
        className:
          feedback.answer.trim().length === 0 ? "verdict verdict--warn" : "verdict verdict--bad",
      };

  return (
    <section className="flex flex-col gap-3 rounded-xl p-3" style={{ background: "#fafbff" }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={verdict.className}>
          <span className="verdict__icon" aria-hidden="true">
            {verdict.icon}
          </span>
          {verdict.text}
        </span>
        <Link
          className="btn"
          href={`/tutor?from=practice&questionId=${encodeURIComponent(feedback.questionId)}&sessionId=${encodeURIComponent(sessionId)}&returnTo=${encodeURIComponent(returnHref)}`}
          title="以這條練習的概念與學伴討論（學伴不會提供標準答案）"
        >
          🏛️ 問學伴這題的概念
        </Link>
        <span className="text-meta">
          學伴會協助理解概念與思路，不會給出這一題的標準答案。學伴頁頂部有「返回這題」，
          你的作答及回饋已儲存，返回後會回到同一題。
        </span>
      </div>

      {/* 你的答案與參考答案並排對照，比逐行文字更容易比較 */}
      <div className="answer-compare">
        <div
          className={`answer-compare__box ${
            feedback.isCorrect ? "answer-compare__box--ok" : "answer-compare__box--bad"
          }`}
        >
          <p className="answer-compare__label">你的答案</p>
          <p className="answer-compare__value">{feedback.answer || "（未有作答）"}</p>
        </div>
        <div className="answer-compare__box answer-compare__box--ok">
          <p className="answer-compare__label">參考答案</p>
          <p className="answer-compare__value">{feedback.correctAnswer}</p>
          {feedback.acceptedAnswers.length > 0 ? (
            <p className="text-meta">也可接受：{feedback.acceptedAnswers.join("、")}</p>
          ) : null}
        </div>
      </div>

      {feedback.aiGrading ? (
        <div
          className="rounded-xl p-3 text-sm flex flex-col gap-1"
          style={{ background: "var(--accent-soft)", border: "1px solid #c6d6ff" }}
        >
          <p className="font-semibold">
            AI 語意批改：{AI_VERDICT_LABELS[feedback.aiGrading.verdict]}
            <span className="font-normal" style={{ color: "var(--text-muted)" }}>
              （以意思判斷，用字不同不會直接判錯；這不是正式 HKDSE 評分）
            </span>
          </p>
          {feedback.aiGrading.feedback ? <p>{feedback.aiGrading.feedback}</p> : null}
          {feedback.aiGrading.hitPoints.length > 0 ? (
            <div>
              <p className="font-medium text-gray-700">已達到的要點：</p>
              <ul className="list-disc pl-5">
                {feedback.aiGrading.hitPoints.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {feedback.aiGrading.missingPoints.length > 0 ? (
            <div>
              <p className="font-medium text-gray-700">未達到的要點：</p>
              <ul className="list-disc pl-5">
                {feedback.aiGrading.missingPoints.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {feedback.aiGrading.note ? (
            <p className="text-xs" style={{ color: "var(--warning)" }}>
              {feedback.aiGrading.note}
            </p>
          ) : null}
          {feedback.aiLimitReached ? (
            <p className="text-xs" style={{ color: "var(--warning)" }}>
              這次未使用 AI 語意批改（已達到 AI 使用上限），只以字詞比對及參考答案判斷。
              分數不會因為這個原因而改變，稍後再試即可再次使用 AI 批改。
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="text-sm" style={{ color: "var(--text)" }}>
        <span className="font-semibold" style={{ color: "var(--text-strong)" }}>
          解釋：
        </span>
        <span>{feedback.explanation}</span>
      </div>

      <div className="text-sm" style={{ color: "var(--text)" }}>
        <span className="font-semibold" style={{ color: "var(--text-strong)" }}>
          知識點：
        </span>
        <span>{feedback.knowledgePoint}</span>
      </div>

      {feedback.reviewFlag === "uncertain-answer" ? (
        <div
          className="text-xs rounded-xl px-3 py-2"
          style={{ background: "var(--warning-soft)", border: "1px solid #f2ddb0" }}
        >
          你的答案與標準答案極為接近（可能是錯別字或另一個可接受的寫法），系統無法確定是否應該算對，
          因此這次仍然以「未達到」記錄，並已標示交由教師覆核。請對照下方標準答案再確認一次。
        </div>
      ) : null}

      {feedback.gradingPoints.length > 0 ? (
        <div className="text-sm">
          <p className="font-semibold">
            {feedback.aiGrading
              ? "得分要點（供你覆核 AI 的判斷，非正式評分）："
              : "得分要點（自我檢查用，非正式評分）："}
          </p>
          <ul className="list-disc pl-5">
            {feedback.gradingPoints.map((point) => (
              <li
                key={point}
                style={
                  feedback.aiGrading?.missingPoints.includes(point)
                    ? { color: "var(--warning)" }
                    : feedback.aiGrading?.hitPoints.includes(point)
                      ? { color: "var(--success)" }
                      : undefined
                }
              >
                {point}
                {feedback.aiGrading?.missingPoints.includes(point) ? "（AI 認為未達到）" : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="source-box">
        <div className="text-meta mb-1">
          教材來源：
          {feedback.sourceWithheld
            ? "未確認可向學生發布"
            : feedback.sourceLocation}
          {feedback.sourceBlockIds.length > 0 || feedback.sourceWithheld
            ? ""
            : "（示範題庫，未與已上載教材核對）"}
        </div>
        {feedback.sourceFromOcr ? (
          <div className="text-xs mb-1" style={{ color: "var(--warning)" }}>
            此題依據的教材文字由圖片 OCR 辨識取得，可能有錯字，教師會定期核對。
          </div>
        ) : null}
        {feedback.sourceWithheld ? (
          <div className="text-xs mb-1" style={{ color: "var(--warning)" }}>
            此題引用的教材文件尚未經教師確認可向學生發布，因此不顯示原文節錄；答案與解釋不受影響。
          </div>
        ) : null}
        <div className="text-sm whitespace-pre-wrap">{feedback.sourceExcerpt ?? ""}</div>
      </div>

      <QuestionReportForm questionId={feedback.questionId} sessionId={sessionId} />
    </section>
  );
}

/**
 * 回報此題：學生可指出題目不清楚、答案有爭議等問題。
 * 回報只會令題目在教師端標示「待覆核」，不會自動刪除或停用題目。
 */
function QuestionReportForm({
  questionId,
  sessionId,
}: {
  questionId: string;
  sessionId: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<QuestionReportReason>("unclear");
  const [detail, setDetail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "already">("idle");
  const [error, setError] = useState<unknown>(null);

  async function handleSubmit() {
    setState("sending");
    setError(null);
    try {
      const result = await api.post<{ alreadyReported: boolean }>("/api/reports", {
        // 已登入時伺服器會忽略此值，一律使用工作階段身分
        learnerId: getLearnerId(),
        questionId,
        sessionId,
        reason,
        detail: detail.trim(),
      });
      setState(result.alreadyReported ? "already" : "done");
    } catch (caught) {
      setError(caught);
      setState("idle");
    }
  }

  if (state === "done" || state === "already") {
    return (
      <Notice tone="success">
        {state === "already"
          ? "你已回報過這條題目，教師會盡快核對。"
          : "已回報。教師會在題目管理看到這筆回報並核對；回報不會自動刪除或停用題目。"}
      </Notice>
    );
  }

  return (
    <div className="flex flex-col gap-2 text-sm">
      {error ? <ErrorNotice error={error} /> : null}
      {!open ? (
        <div>
          <button type="button" className="btn" onClick={() => setOpen(true)}>
            回報此題
          </button>
          <span className="text-xs text-gray-500 ml-2">
            題目或答案有問題？告訴教師，我們會核對教材後處理。
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl border p-3" style={{ borderColor: "var(--border)" }}>
          <label>
            問題類別
            <select
              value={reason}
              onChange={(event) => setReason(event.target.value as QuestionReportReason)}
            >
              {QUESTION_REPORT_REASONS.map((item) => (
                <option key={item} value={item}>
                  {QUESTION_REPORT_REASON_LABELS[item]}
                </option>
              ))}
            </select>
          </label>
          <label>
            補充說明（可選，最多 500 字）
            <textarea
              rows={3}
              maxLength={500}
              value={detail}
              onChange={(event) => setDetail(event.target.value)}
              placeholder="例如：答案應為……，因為教材提到……"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleSubmit()}
              disabled={state === "sending"}
            >
              {state === "sending" ? "正在送出…" : "送出回報"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setOpen(false)}
              disabled={state === "sending"}
            >
              取消
            </button>
            <span className="text-xs text-gray-500 self-center">
              回報會記錄你的學習者身分，但教師端只會顯示「學生回報」，不會顯示你的姓名或電郵。
            </span>
          </div>
        </div>
      )}
    </div>
  );
}


