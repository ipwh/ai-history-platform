"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { api, getLearnerId } from "@/lib/api-client";
import { microFactsForTopic } from "@/lib/micro-facts";
import {
  DEFAULT_PRACTICE_PREFS,
  PRACTICE_COUNTS,
  PRACTICE_PREFS_KEY,
  describeStartFailure,
  parsePracticePrefs,
  resolveTopicThemesAndSource,
  unavailableLabel,
  unavailableReason,
  writePracticePrefs,
  type StartAttempt,
} from "@/lib/practice-prefs";
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  QUESTION_TYPES,
  isSectionPractisable,
  type AssembledPractice,
  type Difficulty,
  type Health,
  type PracticeQuestionSource,
  type QuestionType,
  type TopicOverview,
} from "@/lib/types";
import { ErrorNotice, Loading, Notice } from "@/components/ui";

const subscribeNever = () => () => {};

function readStoredPrefs(): string {
  try {
    return window.localStorage.getItem(PRACTICE_PREFS_KEY) ?? "";
  } catch {
    return "";
  }
}

/**
 * 獨立練習設定頁（/practice/new）：供課題脈絡、重溫、學習記錄等深層連結進入。
 * 已同步簡化為「選擇題／填充題 ＋ 主題範圍（預設不全選，由學生自行點選）＋ 難度（選擇題）＋ 題數」，
 * 不再顯示手動 AI／題庫切換與 5 題自適應快測。
 */
export function PracticeSetupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTopicId = searchParams.get("topic") ?? "";
  const initialSectionId = searchParams.get("section") ?? "";

  const storedPrefsRaw = useSyncExternalStore(subscribeNever, readStoredPrefs, () => "");
  const initialPrefs = useMemo(
    () => (storedPrefsRaw ? parsePracticePrefs(storedPrefsRaw) : DEFAULT_PRACTICE_PREFS),
    [storedPrefsRaw],
  );

  const [topic, setTopic] = useState<TopicOverview | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [questionTypeOverride, setQuestionTypeOverride] = useState<QuestionType | null>(null);
  const [difficultyOverride, setDifficultyOverride] = useState<Difficulty | null>(null);
  const [questionCountOverride, setQuestionCountOverride] = useState<5 | 10 | null>(null);
  const questionType = questionTypeOverride ?? initialPrefs.questionType;
  const difficulty = difficultyOverride ?? initialPrefs.difficulty;
  const questionCount = questionCountOverride ?? initialPrefs.questionCount;
  const [demoMode, setDemoMode] = useState<boolean | null>(null);
  const [starting, setStarting] = useState(false);
  const [microFactIdx, setMicroFactIdx] = useState(0);
  const [startElapsed, setStartElapsed] = useState(0);
  const [startError, setStartError] = useState<unknown>(null);
  const [failedAttempt, setFailedAttempt] = useState<StartAttempt | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const initialSelectionApplied = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const learnerId = getLearnerId();
    const request: Promise<TopicOverview | null> = initialTopicId
      ? api
          .get<{ topic: TopicOverview }>(`/api/topics/${initialTopicId}?learnerId=${learnerId}`)
          .then((data) => data.topic)
      : api
          .get<{ topics: TopicOverview[] }>(`/api/topics?learnerId=${learnerId}`)
          .then((data) => data.topics[0] ?? null);

    Promise.all([
      request,
      api.get<Health>("/api/health").catch(() => null),
    ])
      .then(([value, health]) => {
        if (cancelled) return;
        const resolvedDemo = health ? health.demoMode : null;
        setDemoMode(resolvedDemo);
        setTopic(value);
        setError(null);

        if (value && !initialSelectionApplied.current) {
          initialSelectionApplied.current = true;
          if (initialSectionId) {
            const section = value.sections.find((item) => item.id === initialSectionId);
            if (section) {
              setSelectedSections(
                section.children.length > 0
                  ? section.children.map((child) => child.id)
                  : [section.id],
              );
              return;
            }
          }
          const { defaultSelectedIds } = resolveTopicThemesAndSource(value, resolvedDemo);
          setSelectedSections(defaultSelectedIds);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught);
      });

    return () => {
      cancelled = true;
    };
  }, [initialTopicId, initialSectionId, reloadToken]);

  useEffect(() => {
    if (!starting) return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setStartElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 1_000);
    const factTimer = window.setInterval(() => {
      setMicroFactIdx((idx) => idx + 1);
    }, 4_000);
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(factTimer);
      window.removeEventListener("beforeunload", warnBeforeUnload);
    };
  }, [starting]);

  const { themes, effectiveSource } = useMemo(
    () =>
      topic
        ? resolveTopicThemesAndSource(topic, demoMode)
        : { themes: [], effectiveSource: "bank" as PracticeQuestionSource, defaultSelectedIds: [] },
    [topic, demoMode],
  );

  const availableThemeIds = useMemo(
    () =>
      themes
        .filter((theme) => isSectionPractisable(theme, effectiveSource))
        .map((theme) => theme.id),
    [themes, effectiveSource],
  );

  function toggleTheme(themeId: string) {
    setSelectedSections((current) =>
      current.includes(themeId)
        ? current.filter((item) => item !== themeId)
        : [...current, themeId],
    );
  }

  async function startPractice(source: PracticeQuestionSource): Promise<void> {
    if (!topic) return;
    if (selectedSections.length === 0) {
      setStartError(new Error("請至少選擇一個主題。"));
      return;
    }

    writePracticePrefs({ questionType, difficulty, questionCount });
    setStarting(true);
    setStartElapsed(0);
    setStartError(null);
    setFailedAttempt(null);
    try {
      const practice = await api.post<AssembledPractice>("/api/practice", {
        learnerId: getLearnerId(),
        topicId: topic.id,
        sectionIds: selectedSections,
        questionTypes: [questionType],
        difficulty: questionType === "mc" ? difficulty : "basic",
        questionCount,
        mode: "standard",
        questionSource: source,
        sourceSessionId: null,
      });
      router.push(`/practice/${practice.session.id}`);
    } catch (caught) {
      setStartError(caught);
      setFailedAttempt({ mode: "standard", questionSource: source });
    } finally {
      setStarting(false);
    }
  }

  const microFacts = useMemo(() => microFactsForTopic(topic?.id), [topic?.id]);
  const activeMicroFact = microFacts[microFactIdx % microFacts.length];
  const guidance = describeStartFailure(startError, failedAttempt);

  if (error) return <ErrorNotice error={error} onRetry={() => setReloadToken((t) => t + 1)} />;
  if (!topic) return <Loading label="正在載入練習設定…" />;

  return (
    <div className="flex flex-col gap-4" data-section="practice">
      <header className="page-head">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/" className="text-sm" style={{ color: "var(--accent)" }}>
            ← 返回練習首頁
          </Link>
          <Link
            href={`/study?topic=${encodeURIComponent(topic.id)}`}
            className="btn btn-sm"
          >
            📚 練前先看事件脈絡與雙語詞彙 →
          </Link>
        </div>
        <p className="eyebrow">基礎練習 · {topic.title}</p>
        <h1 className="page-title">選擇題型與範圍</h1>
        <p className="page-sub">請先選擇練習範圍及題型，再按「開始練習」（亦可點選「全選」）。</p>
      </header>

      <section className="card card--accent flex flex-col gap-4">
        <div className="topic-panel__section">
          <div className="topic-panel__head">
            <span className="topic-panel__label">1. 選擇題型</span>
            <span className="text-meta">一次專練一種題型</span>
          </div>
          <div className="type-toggle" role="radiogroup" aria-label="選擇題型">
            {QUESTION_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={questionType === type}
                className="type-toggle__btn"
                data-selected={questionType === type}
                disabled={starting}
                onClick={() => setQuestionTypeOverride(type)}
              >
                <span className="type-toggle__title">{QUESTION_TYPE_LABELS[type]}</span>
                <span className="type-toggle__desc">
                  {type === "mc" ? "四選一，按難度練習" : "教材關鍵詞，AI 語意批改"}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="topic-panel__section">
          <div className="topic-panel__head">
            <span className="topic-panel__label">
              2. 練習範圍（已選 {selectedSections.length}／{availableThemeIds.length} 個可用主題）
            </span>
            {availableThemeIds.length > 1 ? (
              <span className="flex items-center gap-3 text-xs">
                {selectedSections.length < availableThemeIds.length ? (
                  <button
                    type="button"
                    className="underline"
                    style={{ color: "var(--accent)" }}
                    disabled={starting}
                    onClick={() => setSelectedSections(availableThemeIds)}
                  >
                    全選
                  </button>
                ) : null}
                {selectedSections.length > 0 ? (
                  <button
                    type="button"
                    className="underline"
                    style={{ color: "var(--text-muted)" }}
                    disabled={starting}
                    onClick={() => setSelectedSections([])}
                  >
                    清除
                  </button>
                ) : null}
              </span>
            ) : null}
          </div>
          {themes.length === 0 ? (
            <p className="text-body">此課題暫未設定主題，請聯絡歷史科教師。</p>
          ) : (
            <div className="choice-grid">
              {themes.map((theme) => {
                const available = isSectionPractisable(theme, effectiveSource);
                const selected = selectedSections.includes(theme.id);
                return (
                  <button
                    key={theme.id}
                    type="button"
                    className="chip"
                    data-selected={selected}
                    aria-pressed={selected}
                    disabled={!available || starting}
                    title={available ? undefined : unavailableReason(theme, effectiveSource)}
                    onClick={() => toggleTheme(theme.id)}
                  >
                    {theme.title}
                    {available ? null : (
                      <span className="text-xs opacity-70">
                        （{unavailableLabel(theme, effectiveSource)}）
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="topic-panel__controls">
          {questionType === "mc" ? (
            <div className="topic-panel__controlGroup">
              <span className="topic-panel__label">難度：</span>
              <div className="flex flex-wrap gap-1.5">
                {DIFFICULTIES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="chip"
                    data-selected={difficulty === item}
                    aria-pressed={difficulty === item}
                    disabled={starting}
                    onClick={() => setDifficultyOverride(item)}
                  >
                    {DIFFICULTY_LABELS[item]}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="topic-panel__controlGroup">
            <span className="topic-panel__label">題數：</span>
            <div className="flex flex-wrap gap-1.5">
              {PRACTICE_COUNTS.map((count) => (
                <button
                  key={count}
                  type="button"
                  className="chip"
                  data-selected={questionCount === count}
                  aria-pressed={questionCount === count}
                  disabled={starting}
                  onClick={() => setQuestionCountOverride(count)}
                >
                  {count} 題
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="topic-panel__actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void startPractice(effectiveSource)}
            disabled={starting || selectedSections.length === 0}
          >
            {starting
              ? effectiveSource === "ai"
                ? `AI 正在出題…（已用 ${startElapsed} 秒）`
                : `正在準備題目…（已用 ${startElapsed} 秒）`
              : `開始練習（${QUESTION_TYPE_LABELS[questionType]} · ${questionCount} 題）→`}
          </button>
          <span
            className="text-meta"
            role={starting ? "status" : undefined}
            aria-live={starting ? "polite" : undefined}
          >
            {starting
              ? "正在準備題目，可能需要一至兩分鐘。請勿重新整理或關閉頁面。"
              : effectiveSource === "ai"
                ? "需時約 10 至 60 秒，請勿關閉頁面。"
                : "題庫優先出題，題目不足時自動補足。"}
          </span>
        </div>

        {starting && activeMicroFact ? (
          <div className="rounded-xl border border-blue-200 bg-blue-50/80 px-3.5 py-2.5 text-sm text-blue-950">
            <span className="font-bold">💡 候題微知識：</span>
            {activeMicroFact}
          </div>
        ) : null}
      </section>

      {startError ? (
        guidance ? (
          <Notice tone="warning">
            <p className="font-semibold">未能開始練習：{guidance.heading}</p>
            <ul className="list-disc pl-5 mt-1 text-sm">
              {guidance.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 mt-3">
              {guidance.canSwitchToBank ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={starting}
                  onClick={() => void startPractice("bank")}
                >
                  改用題庫題目再試一次
                </button>
              ) : null}
              <button
                type="button"
                className="btn"
                disabled={starting || selectedSections.length === 0}
                onClick={() => setSelectedSections([])}
              >
                改選其他主題
              </button>
            </div>
          </Notice>
        ) : (
          <ErrorNotice error={startError} />
        )
      ) : null}

      <div className="action-bar action-bar--mobile-only">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void startPractice(effectiveSource)}
          disabled={starting || selectedSections.length === 0}
        >
          {starting
            ? effectiveSource === "ai"
              ? "AI 正在出題…"
              : "正在準備題目…"
            : `開始練習（${questionCount} 題）`}
        </button>
        <span className="action-bar__note">
          {selectedSections.length === 0 ? "請先選擇主題" : `${selectedSections.length} 個主題`}
        </span>
      </div>
    </div>
  );
}
