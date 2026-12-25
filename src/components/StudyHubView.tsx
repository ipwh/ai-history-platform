"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { api } from "@/lib/api-client";
import { SENIOR_SECONDARY_LEVEL } from "@/lib/types";
import { ALL_CURRICULUM_TOPICS } from "@/server/seed/curriculum";
import type { BilingualGlossaryItem, StudyEventCard } from "@/server/seed/study-guides";

const subscribeNever = () => () => {};

export type StudyGradeFilter = "all" | "s1" | "s2" | "s3" | "senior";

const STUDY_GRADE_OPTIONS: { key: StudyGradeFilter; label: string }[] = [
  { key: "all", label: "全部年級" },
  { key: "s1", label: "中一（課題 1–4）" },
  { key: "s2", label: "中二（課題 5–8）" },
  { key: "s3", label: "中三（課題 9–12）" },
  { key: "senior", label: "高中 DSE（中四至中六）" },
];

function gradeForTopicId(topicId: string): StudyGradeFilter {
  const found = ALL_CURRICULUM_TOPICS.find((t) => t.id === topicId);
  if (!found) return "all";
  if (found.level === SENIOR_SECONDARY_LEVEL) return "senior";
  if (found.level === 1) return "s1";
  if (found.level === 2) return "s2";
  if (found.level === 3) return "s3";
  return "all";
}

function matchesGrade(topicId: string, grade: StudyGradeFilter): boolean {
  if (grade === "all") return true;
  return gradeForTopicId(topicId) === grade;
}

interface StudyOverviewPayload {
  events: StudyEventCard[];
  glossary: BilingualGlossaryItem[];
  microFacts: string[];
}

export function StudyHubView({
  initialGradeBand = "all",
}: {
  initialGradeBand?: StudyGradeFilter;
}) {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "glossary" ? "glossary" : "events";
  const initialTopic = searchParams.get("topic") ?? "";
  const resolvedInitialGrade: StudyGradeFilter = initialTopic
    ? gradeForTopicId(initialTopic)
    : initialGradeBand;

  const [tab, setTab] = useState<"events" | "glossary">(initialTab);
  const [gradeFilter, setGradeFilter] = useState<StudyGradeFilter>(resolvedInitialGrade);
  const [topicFilter, setTopicFilter] = useState<string>(initialTopic);
  const [searchQuery, setSearchQuery] = useState("");
  const [events, setEvents] = useState<StudyEventCard[]>([]);
  const [glossary, setGlossary] = useState<BilingualGlossaryItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const speechSupported = useSyncExternalStore(
    subscribeNever,
    () => typeof window !== "undefined" && "speechSynthesis" in window,
    () => false,
  );

  useEffect(() => {
    let active = true;
    api
      .get<StudyOverviewPayload>("/api/study/overview")
      .then((data) => {
        if (!active) return;
        setEvents(data.events);
        setGlossary(data.glossary);
        if (data.events.length > 0) {
          const matched = initialTopic
            ? data.events.find((e) => e.topicId === initialTopic)
            : resolvedInitialGrade !== "all"
              ? data.events.find((e) => matchesGrade(e.topicId, resolvedInitialGrade))
              : data.events[0];
          setSelectedEventId((matched ?? data.events[0]).id);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "暫時無法載入時軸與詞彙資料，請重試。");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialTopic, resolvedInitialGrade, retryToken]);

  const topicOptions = useMemo(() => {
    return ALL_CURRICULUM_TOPICS.filter((topic) => matchesGrade(topic.id, gradeFilter)).map(
      (topic) => ({
        id: topic.id,
        title:
          topic.level === SENIOR_SECONDARY_LEVEL
            ? `高中${topic.title}`
            : `中${topic.level === 1 ? "一" : topic.level === 2 ? "二" : "三"}・${topic.title}`,
      }),
    );
  }, [gradeFilter]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (!matchesGrade(e.topicId, gradeFilter)) return false;
      if (topicFilter && e.topicId !== topicFilter) return false;
      return true;
    });
  }, [events, gradeFilter, topicFilter]);

  const activeEvent = useMemo(() => {
    if (filteredEvents.length === 0) return null;
    return filteredEvents.find((e) => e.id === selectedEventId) ?? filteredEvents[0];
  }, [filteredEvents, selectedEventId]);

  const filteredGlossary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return glossary.filter((g) => {
      if (!matchesGrade(g.topicId, gradeFilter)) return false;
      if (topicFilter && g.topicId !== topicFilter) return false;
      if (q) {
        const hay = `${g.zhTerm} ${g.enTerm} ${g.zhDefinition} ${g.enDefinition} ${g.historicalContext}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [glossary, gradeFilter, topicFilter, searchQuery]);

  const quickGlossaryChips = useMemo(
    () => filteredGlossary.slice(0, 6),
    [filteredGlossary],
  );

  function handleGradeChange(nextGrade: StudyGradeFilter) {
    setGradeFilter(nextGrade);
    if (topicFilter && !matchesGrade(topicFilter, nextGrade)) {
      setTopicFilter("");
    }
  }

  function speakTerm(text: string, lang: "en-US" | "zh-HK") {
    if (!speechSupported) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors on restricted devices
    }
  }

  return (
    <div className="space-y-5">
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          <span>{loadError}</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setLoadError(null);
              setLoading(true);
              setRetryToken((n) => n + 1);
            }}
          >
            重試
          </button>
        </div>
      )}
      <div className="page-head">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">練前溫習 ・ 免扣 AI 額度</p>
            <h1 className="page-title">📚 課題知識梳理中心</h1>
            <p className="page-sub">
              透過歷史事件脈絡卡與雙語核心詞彙表預習全 17 個初中與高中課題重點，隨時免費查閱。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={topicFilter ? `/practice/new?topic=${encodeURIComponent(topicFilter)}` : "/practice/new"}
              className="btn btn-primary"
            >
              📝 前往練習測驗
            </Link>
            <Link href="/dbq" className="btn">
              📜 資料回應題
            </Link>
          </div>
        </div>
      </div>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="level-tabs" role="tablist" aria-label="知識梳理模式">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "events"}
              className={`level-tab ${tab === "events" ? "level-tab--active" : ""}`}
              onClick={() => setTab("events")}
            >
              🗺️ 歷史事件脈絡卡（{filteredEvents.length}）
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "glossary"}
              className={`level-tab ${tab === "glossary" ? "level-tab--active" : ""}`}
              onClick={() => setTab("glossary")}
            >
              🔤 雙語核心詞彙表（{filteredGlossary.length}）
            </button>
          </div>

          <div className="flex flex-wrap gap-2" aria-label="按年級篩選課題">
            {STUDY_GRADE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`chip ${gradeFilter === opt.key ? "chip--selected" : ""}`}
                onClick={() => handleGradeChange(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">按課題篩選</span>
            <select
              className="input"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
            >
              <option value="">
                {gradeFilter === "all"
                  ? "全部 17 個課題"
                  : `全部本級課題（${topicOptions.length} 個）`}
              </option>
              {topicOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.title}
                </option>
              ))}
            </select>
          </label>

          {tab === "glossary" && (
            <label className="block space-y-1 text-sm">
              <span className="font-semibold">搜尋中／英文歷史詞彙</span>
              <input
                type="search"
                className="input"
                placeholder="例如：冷戰、Appeasement、新界五大氏族、改革開放…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>
          )}
        </div>
      </section>

      {loading ? (
        <div className="card skeleton h-64" />
      ) : tab === "events" ? (
        filteredEvents.length === 0 ? (
          <section className="card empty-state">
            <p className="font-semibold">此篩選條件下暫無對應事件卡。</p>
            <button
              type="button"
              className="btn btn-sm mt-2"
              onClick={() => {
                setGradeFilter("all");
                setTopicFilter("");
              }}
            >
              顯示全部課題
            </button>
          </section>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {filteredEvents.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  className={`chip ${activeEvent?.id === ev.id ? "chip--selected" : ""}`}
                  onClick={() => setSelectedEventId(ev.id)}
                >
                  {ev.title}
                </button>
              ))}
            </div>

            {activeEvent && (
              <article className="card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="badge badge-accent">{activeEvent.topicTitle}</span>
                    <span className="badge ml-2">{activeEvent.period}</span>
                    <h2 className="mt-1.5 text-xl font-bold">{activeEvent.title}</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/tutor?topicId=${encodeURIComponent(activeEvent.topicId)}&prefill=${encodeURIComponent(`請用初中／高中易明的方式，為我深入拆解「${activeEvent.title}」的因果脈絡及常見考試誤區。`)}`}
                      className="btn btn-sm"
                    >
                      🏛️ 問學伴深入解說
                    </Link>
                    <Link
                      href={`/practice/new?topic=${encodeURIComponent(activeEvent.topicId)}`}
                      className="btn btn-primary btn-sm"
                    >
                      練習此課題
                    </Link>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl bg-slate-50 p-3.5">
                    <h3 className="font-bold text-slate-800">1. 歷史背景</h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
                      {activeEvent.background.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-blue-50/70 p-3.5">
                    <h3 className="font-bold text-blue-900">2. 直接與深層原因</h3>
                    <p className="mt-1 text-xs font-semibold text-blue-700">直接導火線</p>
                    <ul className="list-disc space-y-1 pl-5 text-sm">
                      {activeEvent.directCauses.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs font-semibold text-blue-700">深層結構因素</p>
                    <ul className="list-disc space-y-1 pl-5 text-sm">
                      {activeEvent.underlyingCauses.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-amber-50/70 p-3.5">
                    <h3 className="font-bold text-amber-900">3. 關鍵轉折與結果</h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
                      {activeEvent.turningPointsAndResults.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-emerald-50/70 p-3.5">
                    <h3 className="font-bold text-emerald-900">4. 歷史意義</h3>
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
                      {activeEvent.historicalSignificance.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <details className="rounded-xl border border-slate-200 p-3.5">
                  <summary className="cursor-pointer font-bold">
                    📝 自我檢視：模擬思考題（{activeEvent.sampleQuestion.marks} 分）與評分要點
                  </summary>
                  <div className="mt-2.5 space-y-2 text-sm">
                    <p className="font-semibold">{activeEvent.sampleQuestion.question}</p>
                    <div className="rounded-lg bg-slate-50 p-3">
                      <p className="text-xs font-semibold text-slate-600">參考評分指引：</p>
                      <ul className="mt-1 list-disc space-y-1 pl-5">
                        {activeEvent.sampleQuestion.markingGuide.map((pt, i) => (
                          <li key={i}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </details>
              </article>
            )}
          </div>
        )
      ) : (
        <div className="space-y-4">
          {!searchQuery && quickGlossaryChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-meta font-semibold">熱門詞彙快選：</span>
              {quickGlossaryChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  className="chip"
                  onClick={() => setSearchQuery(chip.zhTerm)}
                >
                  {chip.zhTerm} {chip.enTerm}
                </button>
              ))}
            </div>
          )}

          {filteredGlossary.length === 0 ? (
            <section className="card empty-state">
              <p className="font-semibold">找不到符合「{searchQuery}」的雙語歷史詞彙。</p>
              <button
                type="button"
                className="btn btn-sm mt-2"
                onClick={() => {
                  setSearchQuery("");
                  setTopicFilter("");
                  setGradeFilter("all");
                }}
              >
                清除搜尋條件
              </button>
            </section>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredGlossary.map((item) => (
                <article key={item.id} className="card flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="badge badge-accent">{item.topicTitle}</span>
                      <span className="badge">
                        {item.stage === "senior" ? "高中" : "初中"}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold">
                      {item.zhTerm}{" "}
                      <span className="text-sm font-medium text-slate-600">{item.enTerm}</span>
                    </h2>
                    <p className="text-sm leading-relaxed">{item.zhDefinition}</p>
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
                      <strong>EN:</strong> {item.enDefinition}
                    </p>
                    <p className="text-meta">
                      <strong>歷史脈絡：</strong>
                      {item.historicalContext}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="flex gap-2">
                      {speechSupported && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => speakTerm(item.zhTerm, "zh-HK")}
                          >
                            🔊 粵語朗讀
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => speakTerm(item.enTerm, "en-US")}
                          >
                            🔊 EN
                          </button>
                        </>
                      )}
                    </div>
                    <Link
                      href={`/tutor?topicId=${encodeURIComponent(item.topicId)}&prefill=${encodeURIComponent(`請舉例說明歷史概念「${item.zhTerm}（${item.enTerm}）」在考試題目中通常如何應用？`)}`}
                      className="btn btn-primary btn-sm"
                    >
                      幫我學習
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
