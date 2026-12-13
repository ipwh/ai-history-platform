"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import type {
  AuthStatus,
  CurriculumTheme,
  Health,
  LearningProgressPayload,
  TopicOverview,
  TopicProgressSummary,
} from "@/lib/types";
import {
  CURRICULUM_LEVEL_LABELS,
  CURRICULUM_THEMES,
  CURRICULUM_THEME_TAB_LABELS,
  SENIOR_CURRICULUM_THEMES,
  SENIOR_SECONDARY_LEVEL,
  countPracticeThemes,
} from "@/lib/types";
import { topicBadge } from "@/lib/practice-summary";
import {
  DEFAULT_PRACTICE_PREFS,
  PRACTICE_PREFS_KEY,
  parsePracticePrefs,
  type PracticePrefs,
} from "@/lib/practice-prefs";
import { levelFromClassName } from "@/lib/student-level";
import { api, getLearnerId } from "@/lib/api-client";
import { TopicPracticePanel } from "@/components/TopicPracticePanel";
import { ErrorNotice, Loading, Notice, ProgressBar } from "@/components/ui";

/** 學生最後開啟的課題（用於「繼續上次練習」） */
const LAST_TOPIC_KEY = "hk-history-last-topic";
/** 學生最後選擇的年級（重開頁面時沿用） */
const LEVEL_KEY = "hk-history-level";
/** 學生最後選擇的學習階段（初中／高中） */
const STAGE_KEY = "hk-history-stage";
/** 高中學生最後選擇的課程主題（主題甲／乙） */
const THEME_KEY = "hk-history-theme";
/** 同一頁面內改動 localStorage 不會觸發 storage 事件，因此自行派發通知 */
const STORAGE_EVENT = "hk-history-storage";

type Level = 1 | 2 | 3;
type Stage = "junior" | "senior";
const JUNIOR_LEVELS: Level[] = [1, 2, 3];
const SENIOR_THEMES: CurriculumTheme[] = ["A", "B"];

function subscribeStorage(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(STORAGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(STORAGE_EVENT, onChange);
  };
}

function readStored(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    /* 瀏覽器停用儲存空間時仍可正常使用，只是不會記住選擇 */
    return "";
  }
}

function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    /* 忽略：無法儲存時只影響下次開啟的預設選擇 */
  }
}

function toLevel(raw: string): Level | null {
  return raw === "1" ? 1 : raw === "2" ? 2 : raw === "3" ? 3 : null;
}

function toStage(raw: string): Stage | null {
  return raw === "junior" || raw === "senior" ? raw : null;
}

function toTheme(raw: string): CurriculumTheme | null {
  return raw === "A" || raw === "B" ? raw : null;
}

/** 依班別判斷學習階段：中四至中六為高中，其餘為初中 */
function stageFromClassName(className: string | null | undefined): Stage | null {
  const level = levelFromClassName(className);
  if (level === null) return null;
  return level === SENIOR_SECONDARY_LEVEL ? "senior" : "junior";
}

/**
 * 學生端首頁：專注於選擇題與填充題的日常練習。
 *
 *   1. 輕量頂部歡迎列 ＋「繼續上次練習」（點擊展開該課題卡，避免誤按就等待 AI 出題）；
 *   2. 條件式「到期重溫提示條」（只有真的有到期錯題時才出現）；
 *   3. 年級切換 ＋ 課題卡原地展開（Accordion）直接開練。
 */
export function HomeView() {
  const [topics, setTopics] = useState<TopicOverview[] | null>(null);
  const [progress, setProgress] = useState<LearningProgressPayload | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [demoMode, setDemoMode] = useState<boolean | null>(null);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const tileRefs = useRef<Map<string, HTMLElement>>(new Map());

  /** 學生手動選擇的年級／階段／主題／練習偏好（儲存在瀏覽器；未選擇時會自動偵測） */
  const chosenLevel = toLevel(useSyncExternalStore(subscribeStorage, () => readStored(LEVEL_KEY), () => ""));
  const chosenStage = toStage(useSyncExternalStore(subscribeStorage, () => readStored(STAGE_KEY), () => ""));
  const chosenTheme = toTheme(useSyncExternalStore(subscribeStorage, () => readStored(THEME_KEY), () => ""));
  const storedTopicId = useSyncExternalStore(
    subscribeStorage,
    () => readStored(LAST_TOPIC_KEY),
    () => "",
  );
  const storedPrefsRaw = useSyncExternalStore(
    subscribeStorage,
    () => readStored(PRACTICE_PREFS_KEY),
    () => "",
  );
  const practicePrefs = useMemo(
    () => (storedPrefsRaw ? parsePracticePrefs(storedPrefsRaw) : DEFAULT_PRACTICE_PREFS),
    [storedPrefsRaw],
  );
  const lastTopicId = storedTopicId === "" ? null : storedTopicId;

  useEffect(() => {
    let cancelled = false;
    const id = getLearnerId();
    api
      .get<{ topics: TopicOverview[] }>(`/api/topics?learnerId=${id}&publishedOnly=true`)
      .then((data) => {
        if (cancelled) return;
        setTopics(data.topics);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught);
      });
    // 學習進度及到期重溫通知：失敗時不會影響課題列表
    api
      .get<LearningProgressPayload>(`/api/progress?learnerId=${id}`)
      .then((data) => {
        if (!cancelled) setProgress(data);
      })
      .catch(() => {
        if (!cancelled) setProgress(null);
      });
    api
      .get<AuthStatus>("/api/auth/session")
      .then((status) => {
        if (!cancelled) setAuth(status);
      })
      .catch(() => {
        if (!cancelled) setAuth(null);
      });
    api
      .get<Health>("/api/health")
      .then((health) => {
        if (!cancelled) setDemoMode(health.demoMode);
      })
      .catch(() => {
        if (!cancelled) setDemoMode(null);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = () => setReloadToken((token) => token + 1);
  const signedIn = auth?.enabled === true && auth.user !== null;

  const progressByTopic = useMemo(
    () =>
      new Map<string, TopicProgressSummary>(
        (progress?.topics ?? []).map((item) => [item.topicId, item]),
      ),
    [progress],
  );

  const juniorTopics = useMemo(
    () => (topics ?? []).filter((topic) => topic.level !== SENIOR_SECONDARY_LEVEL),
    [topics],
  );
  const seniorTopics = useMemo(
    () => (topics ?? []).filter((topic) => topic.level === SENIOR_SECONDARY_LEVEL),
    [topics],
  );

  /** 預設學習階段：先看上次練習的課題，再看學校班別 */
  const defaultStage: Stage = useMemo(() => {
    const lastTopic = topics?.find((topic) => topic.id === lastTopicId);
    if (lastTopic) {
      return lastTopic.level === SENIOR_SECONDARY_LEVEL ? "senior" : "junior";
    }
    return stageFromClassName(auth?.user?.className) ?? "junior";
  }, [auth?.user?.className, lastTopicId, topics]);

  const activeStage: Stage =
    seniorTopics.length === 0 ? "junior" : (chosenStage ?? defaultStage);

  /** 初中預設年級：先用上次選擇 → 上次練習的初中課題 → 學生班別（中一至中三）→ 最常練的年級 → 中一 */
  const activeLevel: Level = useMemo(() => {
    if (chosenLevel !== null) return chosenLevel;
    const lastJunior = juniorTopics.find((topic) => topic.id === lastTopicId);
    if (
      lastJunior &&
      (lastJunior.level === 1 || lastJunior.level === 2 || lastJunior.level === 3)
    ) {
      return lastJunior.level;
    }
    const studentLevel = levelFromClassName(auth?.user?.className);
    if (studentLevel === 1 || studentLevel === 2 || studentLevel === 3) {
      return studentLevel;
    }
    const busiest = [...juniorTopics]
      .filter((topic) => topic.progress.completedSessions > 0)
      .sort((a, b) => b.progress.completedSessions - a.progress.completedSessions)[0];
    if (busiest && (busiest.level === 1 || busiest.level === 2 || busiest.level === 3)) {
      return busiest.level;
    }
    return 1;
  }, [auth?.user?.className, chosenLevel, juniorTopics, lastTopicId]);

  const activeTheme: CurriculumTheme = chosenTheme
    ?? seniorTopics.find((topic) => topic.id === lastTopicId)?.curriculumTheme
    ?? "A";

  function chooseLevel(level: Level): void {
    writeStored(LEVEL_KEY, String(level));
    writeStored(STAGE_KEY, "junior");
    setExpandedTopicId(null);
  }

  function chooseSeniorTheme(theme: CurriculumTheme): void {
    writeStored(THEME_KEY, theme);
    writeStored(STAGE_KEY, "senior");
    setExpandedTopicId(null);
  }

  function rememberTopic(topicId: string, prefs?: PracticePrefs): void {
    writeStored(LAST_TOPIC_KEY, topicId);
    if (prefs) {
      writeStored(PRACTICE_PREFS_KEY, JSON.stringify(prefs));
    }
  }

  function toggleExpandTopic(topicId: string): void {
    setExpandedTopicId((current) => (current === topicId ? null : topicId));
  }

  function openContinueTopic(topicId: string): void {
    setExpandedTopicId(topicId);
    window.requestAnimationFrame(() => {
      const node = tileRefs.current.get(topicId);
      node?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }

  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!topics) return <Loading label="正在載入課題…" />;

  const dueCount = progress?.review.dueCount ?? 0;

  const levelTopics = (activeStage === "senior" ? seniorTopics : juniorTopics)
    .filter((topic) => activeStage === "senior" || topic.level === activeLevel)
    .filter((topic) => activeStage === "junior" || topic.curriculumTheme === activeTheme)
    .sort((a, b) => (a.topicNumber ?? a.order) - (b.topicNumber ?? b.order));

  const lastTopic =
    lastTopicId !== null ? (topics.find((topic) => topic.id === lastTopicId) ?? null) : null;

  const inActiveGroup = (topic: TopicOverview): boolean =>
    activeStage === "senior"
      ? topic.level === SENIOR_SECONDARY_LEVEL && topic.curriculumTheme === activeTheme
      : topic.level === activeLevel;

  const continueTopic = (() => {
    if (lastTopic !== null && inActiveGroup(lastTopic)) return lastTopic;
    const inProgress = levelTopics.find(
      (topic) => topic.progress.completedSessions > 0 && topic.progress.answeredQuestions > 0,
    );
    return inProgress ?? levelTopics[0] ?? null;
  })();
  const isResuming = lastTopic !== null && continueTopic?.id === lastTopic.id;

  const greetingName = signedIn && auth?.user?.name ? auth.user.name : "同學";
  const theme =
    activeStage === "senior"
      ? SENIOR_CURRICULUM_THEMES[activeTheme]
      : CURRICULUM_THEMES[activeLevel];
  const stageLabel =
    activeStage === "senior"
      ? CURRICULUM_LEVEL_LABELS[SENIOR_SECONDARY_LEVEL]
      : CURRICULUM_LEVEL_LABELS[activeLevel];

  return (
    <div
      className="flex flex-col gap-4"
      data-level={activeStage === "senior" ? SENIOR_SECONDARY_LEVEL : activeLevel}
      data-stage={activeStage}
    >
      <section className="home-welcome">
        <div className="min-w-0">
          <p className="home-hero__eyebrow">{stageLabel} ・ 選擇題及填充題練習</p>
          <h1 className="home-welcome__title">你好，{greetingName}</h1>
          <p className="text-meta">點選下方任一課題即可原地展開，直接選擇題型開練。</p>
        </div>
        {continueTopic ? (
          <button
            type="button"
            className="btn btn-primary shrink-0"
            onClick={() => openContinueTopic(continueTopic.id)}
          >
            {isResuming ? "繼續上次練習" : "快速開始"}：{continueTopic.title} ▾
          </button>
        ) : null}
      </section>

      {dueCount > 0 ? (
        <section className="home-review-bar" aria-label="到期重溫提醒">
          <span className="home-review-bar__text">
            🔁 你有 <strong>{dueCount}</strong> 條到期錯題可以重溫
          </span>
          <Link href="/review" className="btn btn-sm">
            前往重溫 →
          </Link>
        </section>
      ) : null}

      {topics.length === 0 ? (
        <Notice tone="warning">
          目前沒有已發布的課題。管理員可到「教材管理」匯入課程教材，或執行{" "}
          <code>npm run setup</code> 建立示範內容。
        </Notice>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">選擇課題</h2>
          <div className="level-tabs" role="tablist" aria-label="選擇年級或課程主題">
            {JUNIOR_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                role="tab"
                aria-selected={activeStage === "junior" && activeLevel === level}
                className="level-tab"
                data-active={activeStage === "junior" && activeLevel === level}
                onClick={() => chooseLevel(level)}
              >
                {CURRICULUM_LEVEL_LABELS[level]}
              </button>
            ))}
            {seniorTopics.length > 0 ? SENIOR_THEMES.map((seniorTheme) => (
              <button
                key={seniorTheme}
                type="button"
                role="tab"
                aria-selected={activeStage === "senior" && activeTheme === seniorTheme}
                className="level-tab"
                data-active={activeStage === "senior" && activeTheme === seniorTheme}
                title={SENIOR_CURRICULUM_THEMES[seniorTheme].title}
                onClick={() => chooseSeniorTheme(seniorTheme)}
              >
                {CURRICULUM_THEME_TAB_LABELS[seniorTheme]}
              </button>
            )) : null}
          </div>
        </div>

        <div className="level-banner">
          <div>
            <p className="level-banner__title">
              {stageLabel}｜{theme.title}
              <span className="level-banner__era">{theme.era}</span>
            </p>
            <p className="level-banner__focus">{theme.focus}</p>
          </div>
          <p className="level-banner__count">{levelTopics.length} 個課題</p>
        </div>

        {levelTopics.length === 0 ? (
          <p className="text-sm text-gray-500 pl-1">
            {activeStage === "senior"
              ? "此主題暫無已發布的課題，可切換其他主題，或請教師匯入高中教材。"
              : "此年級暫無已發布的課題，可切換其他年級，或請教師匯入教材。"}
          </p>
        ) : null}

        <div className="topic-grid">
          {levelTopics.map((topic) => {
            const topicProgress = progressByTopic.get(topic.id);
            const state = topicProgress?.state ?? "not-started";
            const answered = topicProgress?.attemptedQuestions ?? 0;
            const eligible = topicProgress?.eligibleQuestions ?? topic.totalPublishedQuestions;
            const themeNames = topic.sections.map((section) => section.title);
            const shownThemes = themeNames.slice(0, 2);
            const badge = topicBadge(state, topic.progress.answeredQuestions);
            const stateBadge =
              badge.tone === "muted"
                ? ""
                : badge.tone === "accent"
                  ? "badge-accent"
                  : badge.tone === "warning"
                    ? "badge-warning"
                    : "badge-success";
            const isLast = lastTopicId === topic.id;
            const isExpanded = expandedTopicId === topic.id;

            return (
              <article
                key={topic.id}
                ref={(node) => {
                  if (node) tileRefs.current.set(topic.id, node);
                  else tileRefs.current.delete(topic.id);
                }}
                className="topic-tile"
                data-state={state}
                data-expanded={isExpanded ? "true" : "false"}
              >
                <button
                  type="button"
                  className="topic-tile__trigger"
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpandTopic(topic.id)}
                >
                  <span className="topic-tile__head">
                    <span className="topic-tile__title">{topic.title}</span>
                    <span className={`badge ${stateBadge}`} title={badge.hint}>
                      {badge.label}
                    </span>
                  </span>
                  <span className="topic-tile__themes">
                    {isLast ? <span className="theme-chip theme-chip--last">上次練習</span> : null}
                    <span className="topic-tile__themeText">
                      {shownThemes.join(" ・ ")}
                      {themeNames.length > shownThemes.length
                        ? ` ＋${themeNames.length - shownThemes.length}`
                        : ""}
                    </span>
                  </span>
                  <span className="topic-tile__progress">
                    <ProgressBar value={eligible > 0 ? answered / eligible : 0} />
                    <span
                      className="topic-tile__progressText"
                      title={`題庫進度：你在這課題做過 ${answered} 題，該課題題庫共有 ${eligible} 題已發布題目（不要求全部完成）；練習累計答題 ${topic.progress.answeredQuestions} 題`}
                    >
                      {eligible > 0
                        ? `題庫進度 ${answered}／${eligible} 題`
                        : "暫未有可作答題目"}
                    </span>
                  </span>
                  <span className="topic-tile__footer">
                    <span className="topic-tile__meta">
                      共 {countPracticeThemes(topic)} 個主題
                      {topic.materialReady ? "" : " ・ 尚未匯入教材"}
                      {topic.progress.completedSessions > 0
                        ? ` ・ 已完成 ${topic.progress.completedSessions} 次`
                        : ""}
                    </span>
                    <span className="topic-tile__cta">
                      {isExpanded ? "收起 ▴" : "展開練習 ▾"}
                    </span>
                  </span>
                </button>

                {isExpanded ? (
                  <TopicPracticePanel
                    topic={topic}
                    demoMode={demoMode}
                    initialPrefs={practicePrefs}
                    onStarted={rememberTopic}
                  />
                ) : null}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
