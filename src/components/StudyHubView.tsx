"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { api } from "@/lib/api-client";
import type { BilingualGlossaryItem, StudyEventCard } from "@/server/seed/study-guides";

const subscribeNever = () => () => {};

interface StudyOverviewPayload {
  events: StudyEventCard[];
  glossary: BilingualGlossaryItem[];
  microFacts: string[];
}

export function StudyHubView() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "glossary" ? "glossary" : "events";
  const initialTopic = searchParams.get("topic") ?? "";

  const [tab, setTab] = useState<"events" | "glossary">(initialTab);
  const [topicFilter, setTopicFilter] = useState<string>(initialTopic);
  const [stageFilter, setStageFilter] = useState<"all" | "junior" | "senior">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [events, setEvents] = useState<StudyEventCard[]>([]);
  const [glossary, setGlossary] = useState<BilingualGlossaryItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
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
            : data.events[0];
          setSelectedEventId((matched ?? data.events[0]).id);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialTopic]);

  const topicOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of events) map.set(ev.topicId, ev.topicTitle);
    for (const gl of glossary) map.set(gl.topicId, gl.topicTitle);
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [events, glossary]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (topicFilter && e.topicId !== topicFilter) return false;
      if (stageFilter !== "all" && e.stage !== stageFilter) return false;
      return true;
    });
  }, [events, topicFilter, stageFilter]);

  const activeEvent = useMemo(() => {
    if (filteredEvents.length === 0) return null;
    return filteredEvents.find((e) => e.id === selectedEventId) ?? filteredEvents[0];
  }, [filteredEvents, selectedEventId]);

  const filteredGlossary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return glossary.filter((g) => {
      if (topicFilter && g.topicId !== topicFilter) return false;
      if (stageFilter !== "all" && g.stage !== stageFilter) return false;
      if (q) {
        const hay = `${g.zhTerm} ${g.enTerm} ${g.zhDefinition} ${g.enDefinition} ${g.historicalContext}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [glossary, topicFilter, stageFilter, searchQuery]);

  const quickGlossaryChips = useMemo(() => glossary.slice(0, 6), [glossary]);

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
      <div className="page-head">
        <div>
          <p className="eyebrow">練前溫習 ・ 不扣 AI 學伴額度</p>
          <h1 className="page-title">📚 課題知識梳理中心</h1>
          <p className="page-sub">
            先用「歷史事件脈絡卡」與「雙語核心詞彙表」打好知識根基，再開始答題或論述練習；查閱本頁內容完全免費且不扣減每日提問次數。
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

          <div className="flex flex-wrap gap-2">
            {(["all", "junior", "senior"] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`chip ${stageFilter === st ? "chip--selected" : ""}`}
                onClick={() => setStageFilter(st)}
              >
                {st === "all" ? "全部年級" : st === "junior" ? "初中 S1–S3" : "高中 S4–S6"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">按課題篩選</span>
            <select
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
            >
              <option value="">全部課題</option>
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="例如：冷戰、Appeasement、行政主導、改革開放…"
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
            <p className="font-semibold">此課題暫無對應事件卡，請嘗試選擇「全部課題」。</p>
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
          {!searchQuery && (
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
                  setStageFilter("all");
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
