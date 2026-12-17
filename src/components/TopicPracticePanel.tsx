"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { api, getLearnerId } from "@/lib/api-client";
import { microFactsForTopic } from "@/lib/micro-facts";
import {
  DEFAULT_PRACTICE_PREFS,
  PRACTICE_COUNTS,
  describeStartFailure,
  resolveTopicThemesAndSource,
  unavailableLabel,
  unavailableReason,
  writePracticePrefs,
  type PracticePrefs,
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
  type PracticeQuestionSource,
  type QuestionType,
  type TopicOverview,
} from "@/lib/types";
import { ErrorNotice, Notice } from "@/components/ui";

interface TopicPracticePanelProps {
  topic: TopicOverview;
  demoMode: boolean | null;
  initialPrefs?: PracticePrefs;
  onStarted?: (topicId: string, prefs: PracticePrefs) => void;
}

/**
 * 課題卡原地展開的極簡開練面板：
 *   - 練習範圍預設不全選，由學生自行點選子主題（或按「全選」）；
 *   - 只暴露「選擇題／填充題」、「難度（選擇題）」、「題數（5／10 題）」；
 *   - 出題方式依系統策略自動決定（有 AI 時預設全 AI 即時出題），失敗時才提供改用題庫按鈕。
 */
export function TopicPracticePanel({
  topic,
  demoMode,
  initialPrefs = DEFAULT_PRACTICE_PREFS,
  onStarted,
}: TopicPracticePanelProps) {
  const router = useRouter();
  const { themes, effectiveSource, defaultSelectedIds } = useMemo(
    () => resolveTopicThemesAndSource(topic, demoMode),
    [topic, demoMode],
  );

  const [selectedSectionsOverride, setSelectedSectionsOverride] = useState<string[] | null>(null);
  const [questionType, setQuestionType] = useState<QuestionType>(initialPrefs.questionType);
  const [difficulty, setDifficulty] = useState<Difficulty>(initialPrefs.difficulty);
  const [questionCount, setQuestionCount] = useState<5 | 10>(initialPrefs.questionCount);
  const [starting, setStarting] = useState(false);
  const [startElapsed, setStartElapsed] = useState(0);
  const [microFactIdx, setMicroFactIdx] = useState(0);
  const [startError, setStartError] = useState<unknown>(null);
  const [failedAttempt, setFailedAttempt] = useState<StartAttempt | null>(null);

  const selectedSections = selectedSectionsOverride ?? defaultSelectedIds;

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

  const availableThemeIds = useMemo(
    () =>
      themes
        .filter((theme) => isSectionPractisable(theme, effectiveSource))
        .map((theme) => theme.id),
    [themes, effectiveSource],
  );

  function toggleTheme(themeId: string) {
    setSelectedSectionsOverride((current) => {
      const base = current ?? defaultSelectedIds;
      return base.includes(themeId)
        ? base.filter((item) => item !== themeId)
        : [...base, themeId];
    });
  }

  async function startPractice(source: PracticeQuestionSource): Promise<void> {
    if (selectedSections.length === 0) {
      setStartError(new Error("請至少選擇一個主題。"));
      return;
    }

    const nextPrefs: PracticePrefs = { questionType, difficulty, questionCount };
    writePracticePrefs(nextPrefs);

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
      onStarted?.(topic.id, nextPrefs);
      router.push(`/practice/${practice.session.id}`);
    } catch (caught) {
      setStartError(caught);
      setFailedAttempt({ mode: "standard", questionSource: source });
    } finally {
      setStarting(false);
    }
  }

  const microFacts = useMemo(() => microFactsForTopic(topic.id), [topic.id]);
  const activeMicroFact = microFacts[microFactIdx % microFacts.length];
  const guidance = describeStartFailure(startError, failedAttempt);

  return (
    <div className="topic-panel">
      <div className="topic-panel__section">
        <div className="topic-panel__head">
          <span className="topic-panel__label">
            1. 選擇題型
          </span>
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
              onClick={() => setQuestionType(type)}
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
                  onClick={() => setSelectedSectionsOverride(availableThemeIds)}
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
                  onClick={() => setSelectedSectionsOverride([])}
                >
                  清除
                </button>
              ) : null}
            </span>
          ) : null}
        </div>
        {themes.length === 0 ? (
          <p className="text-meta">此課題暫未設定主題，請聯絡歷史科教師。</p>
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
                  onClick={() => setDifficulty(item)}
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
                onClick={() => setQuestionCount(count)}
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
          disabled={starting || selectedSections.length === 0}
          onClick={() => void startPractice(effectiveSource)}
        >
          {starting
            ? effectiveSource === "ai"
              ? `AI 正在出題…（已用 ${startElapsed} 秒）`
              : `正在準備題目…（已用 ${startElapsed} 秒）`
            : `開始練習（${QUESTION_TYPE_LABELS[questionType]} · ${questionCount} 題）→`}
        </button>
        <Link
          href={`/study?topic=${encodeURIComponent(topic.id)}`}
          className="btn"
        >
          📚 課題脈絡與雙語詞彙
        </Link>
        <span
          className="text-meta"
          role={starting ? "status" : undefined}
          aria-live={starting ? "polite" : undefined}
        >
          {starting
            ? "正在準備題目，可能需要一至兩分鐘，請勿重新整理頁面。"
            : effectiveSource === "ai"
              ? "將由 AI 按所選主題即時出題（約 10 至 60 秒）。"
              : "題庫優先出題。"}
        </span>
      </div>

      {starting && activeMicroFact ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50/80 px-3.5 py-2.5 text-sm text-blue-950">
          <span className="font-bold">💡 候題微知識：</span>
          {activeMicroFact}
        </div>
      ) : null}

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
            </div>
          </Notice>
        ) : (
          <ErrorNotice error={startError} />
        )
      ) : null}
    </div>
  );
}
