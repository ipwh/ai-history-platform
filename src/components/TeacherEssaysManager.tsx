"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api-client";
import {
  ESSAY_GRADE_BAND_META,
  ESSAY_GRADE_BANDS,
  ESSAY_PROMPT_ORIGIN_LABELS,
  ESSAY_PROMPT_STAGES,
  ESSAY_PROMPT_STAGE_LABELS,
  ESSAY_PROMPT_STATUS_LABELS,
  ESSAY_QUESTION_FORMATS,
  ESSAY_QUESTION_FORMAT_LABELS,
  ESSAY_QUESTION_FORMAT_SPECS,
  ESSAY_STAGE_SHORT_LABELS,
  ESSAY_STAGES,
  ESSAY_TYPE_LABELS,
  ESSAY_TYPES,
  normalizeEssayQuestionFormat,
  type EssayPromptStage,
  type EssayQuestionFormat,
  type EssayPromptStatus,
  type EssayPromptTeacher,
  type EssayReferenceSample,
  type EssayType,
  type TeacherEssayAnalytics,
} from "@/lib/essay-types";
import { ALL_CURRICULUM_TOPICS, CURRICULUM_TOPICS } from "@/server/seed/curriculum";
import { SENIOR_CURRICULUM_TOPICS } from "@/server/seed/senior-curriculum";
import { ShareQrModal } from "@/components/ShareQrModal";
import { EmptyState, ErrorNotice, Loading, Notice, StatBox } from "@/components/ui";

type TabId = "prompts" | "generate" | "references" | "analytics";

const ALL_TOPIC_MAP = new Map(ALL_CURRICULUM_TOPICS.map((t) => [t.id, t.title]));
const JUNIOR_TOPICS_IN_ORDER = [...CURRICULUM_TOPICS].sort((a, b) => a.level - b.level || a.order - b.order);

export function TeacherEssaysManager() {
  const [tab, setTab] = useState<TabId>("prompts");
  const [prompts, setPrompts] = useState<EssayPromptTeacher[]>([]);
  const [references, setReferences] = useState<EssayReferenceSample[]>([]);
  const [analytics, setAnalytics] = useState<TeacherEssayAnalytics | null>(null);
  const [statusFilter, setStatusFilter] = useState<EssayPromptStatus | "all">("all");
  const [stageFilter, setStageFilter] = useState<EssayPromptStage | "all">("all");
  const [shareTarget, setShareTarget] = useState<{ title: string; path: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [banner, setBanner] = useState<{ tone: "info" | "success" | "warning"; text: string } | null>(
    null,
  );

  // 生成器表單狀態
  const [genStage, setGenStage] = useState<EssayPromptStage>("senior");
  const [genTopicIds, setGenTopicIds] = useState<string[]>(["hs-topic-1"]);
  const [genType, setGenType] = useState<EssayType>("factor-weighing");
  const [genQuestionFormat, setGenQuestionFormat] = useState<EssayQuestionFormat>("standard");
  const [genRefIds, setGenRefIds] = useState<string[]>([]);
  const [genCustomFocus, setGenCustomFocus] = useState("");
  const [generating, setGenerating] = useState(false);

  // 公開試樣本匯入狀態
  const [refStage, setRefStage] = useState<EssayPromptStage>("senior");
  const [refOriginType, setRefOriginType] = useState<"past-paper" | "publisher">("past-paper");
  const [refYear, setRefYear] = useState("2026");
  const [refRawText, setRefRawText] = useState("");
  const [refNotes, setRefNotes] = useState("");
  const [importingRef, setImportingRef] = useState(false);

  // 題目微調編輯狀態
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPromptText, setEditPromptText] = useState("");
  const [editTimeSpan, setEditTimeSpan] = useState("");

  // 教師抽樣批註狀態
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, rRes, aRes] = await Promise.all([
        api.get<{ prompts: EssayPromptTeacher[] }>("/api/teacher/essays/prompts"),
        api.get<{ references: EssayReferenceSample[] }>("/api/teacher/essays/references"),
        api.get<{ analytics: TeacherEssayAnalytics }>("/api/teacher/essays/analytics"),
      ]);
      setPrompts(pRes.prompts);
      setReferences(rRes.references);
      setAnalytics(aRes.analytics);
      setError(null);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [pRes, rRes, aRes] = await Promise.all([
          api.get<{ prompts: EssayPromptTeacher[] }>("/api/teacher/essays/prompts"),
          api.get<{ references: EssayReferenceSample[] }>("/api/teacher/essays/references"),
          api.get<{ analytics: TeacherEssayAnalytics }>("/api/teacher/essays/analytics"),
        ]);
        if (cancelled) return;
        setPrompts(pRes.prompts);
        setReferences(rRes.references);
        setAnalytics(aRes.analytics);
        setError(null);
      } catch (caught) {
        if (!cancelled) setError(caught);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleReview = async (
    promptId: string,
    decision: "approved" | "returned" | "disabled",
  ) => {
    try {
      await api.post(`/api/teacher/essays/prompts/${encodeURIComponent(promptId)}/review`, {
        decision,
        reason:
          decision === "approved"
            ? "教師審核題幹及評量藍圖無誤，核准向高中中文組發布"
            : decision === "returned"
              ? "退回草稿待修訂"
              : "停用題目",
      });
      setBanner({
        tone: "success",
        text:
          decision === "approved"
            ? "已核准並發布該論述題（高中學生現可見到）。"
            : decision === "returned"
              ? "已將該題退回草稿。"
              : "已停用該論述題。",
      });
      await loadAll();
    } catch (caught) {
      setError(caught);
    }
  };

  const handleStartEdit = (p: EssayPromptTeacher) => {
    setEditingPromptId(p.id);
    setEditTitle(p.title);
    setEditPromptText(p.promptText);
    setEditTimeSpan(p.timeSpan);
  };

  const handleSaveEdit = async (promptId: string) => {
    try {
      await api.patch(`/api/teacher/essays/prompts/${encodeURIComponent(promptId)}`, {
        title: editTitle,
        promptText: editPromptText,
        timeSpan: editTimeSpan,
      });
      setEditingPromptId(null);
      setBanner({ tone: "success", text: "已更新題幹並重新檢核與公開試樣本的字面相似度。" });
      await loadAll();
    } catch (caught) {
      setError(caught);
    }
  };

  const handleGenerate = async () => {
    if (genTopicIds.length === 0) return;
    setGenerating(true);
    setBanner(null);
    try {
      const res = await api.post<{
        prompt: EssayPromptTeacher;
        usedDemoFallback: boolean;
        warnings: string[];
      }>("/api/teacher/essays/generate", {
        stage: genStage,
        topicIds: genTopicIds,
        essayType: genType,
        questionFormat: effectiveGenFormat,
        referenceSampleIds: genRefIds,
        customFocus: genCustomFocus.trim() || undefined,
      });
      const warningMsg = res.warnings.length > 0 ? ` 提醒：${res.warnings.join(" ")}` : "";
      setBanner({
        tone: res.warnings.length > 0 ? "warning" : "success",
        text: `已建立原創論述題草稿「${res.prompt.title}」（待教師審批發布）。${warningMsg}`,
      });
      setGenCustomFocus("");
      setTab("prompts");
      setStatusFilter("draft");
      await loadAll();
    } catch (caught) {
      setError(caught);
    } finally {
      setGenerating(false);
    }
  };

  const handleBatchImportRef = async () => {
    if (refRawText.trim().length < 12) return;
    setImportingRef(true);
    setBanner(null);
    try {
      const res = await api.post<{ imported: EssayReferenceSample[] }>(
        "/api/teacher/essays/references",
        {
          mode: "batch",
          stage: refStage,
          originType: refOriginType,
          examYear: refYear.trim(),
          rawText: refRawText,
          notes: refNotes.trim(),
        },
      );
      setBanner({
        tone: "success",
        text: `已匯入 ${res.imported.length} 條公開試參考樣本（僅存於教師專用隔離表，學生端永不可見）。`,
      });
      setRefRawText("");
      await loadAll();
    } catch (caught) {
      setError(caught);
    } finally {
      setImportingRef(false);
    }
  };

  const handleFileImportRef = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportingRef(true);
    setBanner(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("stage", refStage);
      form.append("originType", refOriginType);
      form.append("examYear", refYear.trim());
      form.append("notes", refNotes.trim());
      const response = await fetch("/api/teacher/essays/references", {
        method: "POST",
        body: form,
      });
      const payload = (await response.json()) as {
        imported?: EssayReferenceSample[];
        scannedPdfDetected?: boolean;
        message?: string;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "匯入失敗");
      }
      if (payload.scannedPdfDetected) {
        setBanner({
          tone: "warning",
          text:
            payload.message ??
            "此 PDF 為掃描影像檔，不含內嵌文字層，請改用下方「批次貼上題幹」匯入。",
        });
      } else {
        setBanner({
          tone: "success",
          text: `已從檔案匯入 ${payload.imported?.length ?? 0} 條公開試參考樣本。`,
        });
        await loadAll();
      }
    } catch (caught) {
      setError(caught);
    } finally {
      setImportingRef(false);
      event.target.value = "";
    }
  };

  const handleDeleteRef = async (sampleId: string) => {
    try {
      await api.delete(`/api/teacher/essays/references/${encodeURIComponent(sampleId)}`);
      setBanner({ tone: "info", text: "已刪除該公開試參考樣本。" });
      await loadAll();
    } catch (caught) {
      setError(caught);
    }
  };

  const handleSaveTeacherNote = async (submissionId: string) => {
    const text = noteDrafts[submissionId]?.trim() ?? "";
    if (text.length === 0) return;
    setSavingNoteId(submissionId);
    try {
      await api.post(
        `/api/teacher/essays/submissions/${encodeURIComponent(submissionId)}/note`,
        { teacherNote: text },
      );
      setBanner({ tone: "success", text: "已儲存教師抽樣批註，學生將於工作台及記錄頁見到。" });
      await loadAll();
    } catch (caught) {
      setError(caught);
    } finally {
      setSavingNoteId(null);
    }
  };

  if (loading && !analytics) return <Loading label="正在載入教師端論述管理資料…" />;

  const visiblePrompts = prompts.filter(
    (p) =>
      (statusFilter === "all" || p.status === statusFilter) &&
      (stageFilter === "all" || (p.stage ?? "senior") === stageFilter),
  );

  function handleGenStageChange(nextStage: EssayPromptStage) {
    setGenStage(nextStage);
    setGenTopicIds(nextStage === "junior" ? ["topic-1"] : ["hs-topic-1"]);
    setGenQuestionFormat(normalizeEssayQuestionFormat(nextStage, null));
    if (nextStage === "junior") setGenRefIds([]);
  }

  const genTopicOptions = genStage === "junior" ? JUNIOR_TOPICS_IN_ORDER : SENIOR_CURRICULUM_TOPICS;
  const genQuestionFormats = ESSAY_QUESTION_FORMATS.filter(
    (fmt) => ESSAY_QUESTION_FORMAT_SPECS[fmt].stage === genStage,
  );
  const effectiveGenFormat = genQuestionFormats.includes(genQuestionFormat)
    ? genQuestionFormat
    : normalizeEssayQuestionFormat(genStage, null);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">✍️ 高中 DSE 論述自學管理與公開試參考</h1>
          <p className="text-xs text-gray-600 mt-1">
            管理高中論述題庫、教師專用公開試參考及班別表現分析。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/essay" className="btn text-xs">
            預覽學生端論述工作坊 →
          </Link>
          <Link href="/teacher" className="btn text-xs">
            返回教師端
          </Link>
        </div>
      </div>

      {error ? <ErrorNotice error={error} onRetry={() => void loadAll()} /> : null}
      {banner ? <Notice tone={banner.tone}>{banner.text}</Notice> : null}

      <div className="flex flex-wrap gap-2" role="tablist">
        {[
          { id: "prompts", label: `題目審批與管理（${prompts.length}）` },
          { id: "generate", label: "AI 參照公開試生成草稿" },
          { id: "references", label: `公開試參考樣本庫（${references.length}）` },
          { id: "analytics", label: "班別統計與抽樣批註" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`btn text-sm ${tab === item.id ? "btn-primary" : ""}`}
            onClick={() => setTab(item.id as TabId)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 1: 題目審批與管理 */}
      {tab === "prompts" ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span>階段篩選：</span>
            {(["all", "senior", "junior"] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`btn text-xs ${stageFilter === st ? "btn-primary" : ""}`}
                onClick={() => setStageFilter(st)}
              >
                {st === "all" ? "全部階段" : ESSAY_PROMPT_STAGE_LABELS[st]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span>狀態篩選：</span>
            {(["all", "draft", "published", "disabled"] as const).map((st) => (
              <button
                key={st}
                type="button"
                className={`btn text-xs ${statusFilter === st ? "btn-primary" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === "all" ? "全部" : ESSAY_PROMPT_STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          {visiblePrompts.length === 0 ? (
            <EmptyState icon="📝" title="此分類暫無論述題">
              可切換狀態篩選，或到「AI 參照公開試生成草稿」建立新題。
            </EmptyState>
          ) : (
            visiblePrompts.map((p) => (
              <article key={p.id} className="card flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="badge">
                      {ESSAY_PROMPT_STAGE_LABELS[p.stage ?? "senior"]}
                    </span>
                    <span
                      className={`badge ${
                        p.status === "published"
                          ? "badge-success"
                          : p.status === "draft"
                            ? "badge-warning"
                            : ""
                      }`}
                    >
                      {ESSAY_PROMPT_STATUS_LABELS[p.status]}
                    </span>
                    <span className="badge badge-accent">{ESSAY_TYPE_LABELS[p.essayType]}</span>
                    <span className="badge">{ESSAY_PROMPT_ORIGIN_LABELS[p.origin]}</span>
                    <span className="badge">v{p.revision}</span>
                    {p.similarityWarning ? (
                      <span className="badge badge-warning">
                        ⚠ 與公開試樣本相似度 {Math.round(p.maxSimilarityScore * 100)}%（請改寫後再發布）
                      </span>
                    ) : null}
                  </div>
                  <span className="text-gray-500">時期：{p.timeSpan || "—"}</span>
                </div>

                {editingPromptId === p.id ? (
                  <div className="flex flex-col gap-2">
                    <input
                      className="input text-sm font-semibold"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                    />
                    <textarea
                      className="input text-sm min-h-[84px]"
                      value={editPromptText}
                      onChange={(e) => setEditPromptText(e.target.value)}
                    />
                    <input
                      className="input text-xs"
                      placeholder="指定時期（例：1946–1997）"
                      value={editTimeSpan}
                      onChange={(e) => setEditTimeSpan(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="btn btn-primary text-xs"
                        onClick={() => void handleSaveEdit(p.id)}
                      >
                        儲存修訂
                      </button>
                      <button
                        type="button"
                        className="btn text-xs"
                        onClick={() => setEditingPromptId(null)}
                      >
                        取消
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="font-bold text-base">{p.title}</h2>
                    <p className="text-sm text-gray-800">{p.promptText}</p>
                    <div className="flex flex-wrap gap-1 text-xs text-gray-500">
                      {p.topicIds.map((tid) => (
                        <span key={tid} className="badge">
                          {ALL_TOPIC_MAP.get(tid) ?? tid}
                        </span>
                      ))}
                    </div>
                  </>
                )}

                <details className="text-xs border-t pt-2" style={{ borderColor: "var(--border)" }}>
                  <summary className="cursor-pointer font-semibold text-gray-600">
                    檢視伺服器端評量藍圖（學生端不可見）
                  </summary>
                  <div className="mt-2 space-y-1 text-gray-700">
                    <p>
                      <strong>必涵蓋時期：</strong>
                      {p.blueprint.requiredPeriods.join(" ／ ") || "—"}
                    </p>
                    <p>
                      <strong>必答面向：</strong>
                      {p.blueprint.requiredDimensions.join("、") || "—"}
                    </p>
                    <p>
                      <strong>規則開關：</strong>
                      比較其他因素={p.blueprint.requiresOtherFactorsComparison ? "是" : "否"}｜分水嶺延續=
                      {p.blueprint.requiresContinuityCounter ? "是" : "否"}｜唯一最重要=
                      {p.blueprint.requiresSingleSuperlative ? "是" : "否"}｜地區多國視野=
                      {p.blueprint.requiresMultiCountryRegionalScope ? "是" : "否"}
                    </p>
                    <p>
                      <strong>核心史實清單：</strong>
                      {p.blueprint.keyFactsChecklist.join("；") || "—"}
                    </p>
                    <p>
                      <strong>常見失分陷阱：</strong>
                      {p.blueprint.commonPitfalls.join("；") || "—"}
                    </p>
                  </div>
                </details>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
                  {p.status !== "published" ? (
                    <button
                      type="button"
                      className="btn btn-primary text-xs"
                      onClick={() => void handleReview(p.id, "approved")}
                    >
                      ✓ 核准並發布予高中學生
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn text-xs"
                      onClick={() => void handleReview(p.id, "returned")}
                    >
                      退回草稿
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn text-xs"
                    onClick={() =>
                      setShareTarget({
                        title: p.title,
                        path: `/essay/${p.id}`,
                      })
                    }
                  >
                    📱 課堂 QR
                  </button>
                  <button
                    type="button"
                    className="btn text-xs"
                    onClick={() => handleStartEdit(p)}
                  >
                    編輯題幹／時期
                  </button>
                  {p.status !== "disabled" ? (
                    <button
                      type="button"
                      className="btn text-xs"
                      onClick={() => void handleReview(p.id, "disabled")}
                    >
                      停用
                    </button>
                  ) : null}
                  {p.lastReviewActor ? (
                    <span className="text-xs text-gray-500 ml-auto">
                      最近審核：{p.lastReviewActor}
                    </span>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </section>
      ) : null}

      {/* Tab 2: AI 參照公開試生成草稿 */}
      {tab === "generate" ? (
        <section className="card flex flex-col gap-4">
          <h2 className="font-bold text-lg">
            {genStage === "junior"
              ? "🤖 依校本初中課程筆記生成初中論述題草稿（中一至中三）"
              : "🤖 參照公開試風格 × 校本高中筆記生成草稿"}
          </h2>
          <Notice tone="info">
            {genStage === "junior"
              ? "系統會結合校本初中課文與課程重點，自動產出適合初中（中一至中三・審題拆解與 PEEL 單段）的原創題目與評量藍圖草稿。生成後一律為「草稿」，須教師審批才會發布。"
              : "系統會結合你勾選的公開試參考樣本（只借鑑提問結構與評量深度，禁止照抄）及校本 10 份高中筆記，自動產出原創論述題與伺服器端藍圖草稿。生成後一律為「草稿」，須教師審批才會發布。"}
          </Notice>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">0. 選擇適用階段</span>
            <div className="flex flex-wrap gap-2">
              {ESSAY_PROMPT_STAGES.map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`btn text-xs ${genStage === st ? "btn-primary" : ""}`}
                  onClick={() => handleGenStageChange(st)}
                >
                  {ESSAY_PROMPT_STAGE_LABELS[st]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">
              {genStage === "junior"
                ? "1. 選擇初中課題（可複選 1–3 個；依中一至中三課題 1–12 排列）"
                : "1. 選擇高中課題（可複選 1–3 個作跨課題比較）"}
            </span>
            <div className="grid gap-2 sm:grid-cols-2">
              {genTopicOptions.map((topic) => {
                const checked = genTopicIds.includes(topic.id);
                return (
                  <label
                    key={topic.id}
                    className="flex items-start gap-2 p-2.5 rounded border text-xs cursor-pointer"
                    style={{ borderColor: checked ? "var(--accent)" : "var(--border)" }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setGenTopicIds((prev) =>
                          prev.includes(topic.id)
                            ? prev.filter((id) => id !== topic.id)
                            : [...prev, topic.id].slice(0, 3),
                        );
                      }}
                    />
                    <span>
                      <strong>{topic.title}</strong>
                      <span className="block text-gray-500 mt-0.5">{topic.description.slice(0, 60)}…</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">
              {genStage === "junior" ? "2. 選擇初中論述題型" : "2. 選擇 DSE 卷二題型"}
            </span>
            <select
              className="input"
              value={genType}
              onChange={(e) => setGenType(e.target.value as EssayType)}
            >
              {ESSAY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {ESSAY_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">2b. 題式規格</span>
            <select
              className="input"
              value={effectiveGenFormat}
              onChange={(e) => setGenQuestionFormat(e.target.value as EssayQuestionFormat)}
            >
              {genQuestionFormats.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {ESSAY_QUESTION_FORMAT_LABELS[fmt]}（{ESSAY_QUESTION_FORMAT_SPECS[fmt].defaultMarks} 分）
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">
              3. 勾選參考樣本（選填，最多 4 條；僅作伺服器端結構參照）
            </span>
            {references.filter((ref) => (ref.stage ?? "senior") === genStage).length === 0 ? (
              <p className="text-xs text-gray-500">
                {genStage === "junior"
                  ? "尚未匯入初中參考樣本，你仍可直接生成，或於「公開試／出版社參考樣本庫」匯入初中樣本。"
                  : "尚未匯入公開試樣本，你仍可直接按 HKDSE 25 分制標準生成，或先到「參考樣本庫」匯入。"}
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-1">
                {references
                  .filter((ref) => (ref.stage ?? "senior") === genStage)
                  .map((ref) => {
                    const checked = genRefIds.includes(ref.id);
                    return (
                      <label
                        key={ref.id}
                        className="flex items-start gap-2 p-2 rounded border text-xs cursor-pointer"
                        style={{ borderColor: checked ? "var(--accent)" : "var(--border)" }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setGenRefIds((prev) =>
                              prev.includes(ref.id)
                                ? prev.filter((id) => id !== ref.id)
                                : [...prev, ref.id].slice(0, 4),
                            );
                          }}
                        />
                        <span>
                          <strong>
                            {ref.examYear} {ref.paperLabel}
                          </strong>
                          （{ESSAY_TYPE_LABELS[ref.essayType]}）：{ref.promptText}
                        </span>
                      </label>
                    );
                  })}
              </div>
            )}
          </div>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-semibold">4. 指定切入焦點或時期（選填）</span>
            <input
              className="input"
              placeholder={
                genStage === "junior"
                  ? "例：第一次世界大戰成因／1945–1997 香港經濟起飛／文藝復興人文主義"
                  : "例：1950–1980 年代香港經濟轉型／1919–1939 國際聯盟與集體安全"
              }
              value={genCustomFocus}
              onChange={(e) => setGenCustomFocus(e.target.value)}
            />
          </label>

          <div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={generating || genTopicIds.length === 0}
              onClick={() => void handleGenerate()}
            >
              {generating ? "正在依校本筆記生成題目與藍圖…" : "生成原創論述題與評量藍圖草稿"}
            </button>
          </div>
        </section>
      ) : null}

      {/* Tab 3: 公開試參考樣本庫（教師專用隔離） */}
      {tab === "references" ? (
        <section className="flex flex-col gap-4">
          <div className="card flex flex-col gap-3">
            <h2 className="font-bold text-lg">🔒 公開試參考樣本庫（教師專用・學生端永不可見）</h2>
            <Notice tone="warning">
              匯入至此處的公開試題目僅保存在獨立隔離表（<code>essay_reference_samples</code>），學生端與 AI 學伴永不讀取；只供教師端 AI 生成原創校本論述題時參照命題結構及防照抄檢核。
            </Notice>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold">適用階段</span>
                <select
                  className="input"
                  value={refStage}
                  onChange={(e) => setRefStage(e.target.value as EssayPromptStage)}
                >
                  <option value="senior">高中 DSE（25 分論述）</option>
                  <option value="junior">初中論述（NJCLN 6–10 分）</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold">樣本來源性質</span>
                <select
                  className="input"
                  value={refOriginType}
                  onChange={(e) => setRefOriginType(e.target.value as "past-paper" | "publisher")}
                >
                  <option value="past-paper">歷屆公開試題</option>
                  <option value="publisher">出版社題庫／模擬卷</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold">考試年份</span>
                <input
                  className="input"
                  value={refYear}
                  onChange={(e) => setRefYear(e.target.value)}
                  placeholder="例：2026"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                <span className="font-semibold">上載 DOCX／PDF／TXT</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  className="input text-xs"
                  disabled={importingRef}
                  onChange={(e) => void handleFileImportRef(e)}
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold">或批次貼上公開試論述題文字（自動按 1. 2. 3. 拆題）</span>
              <textarea
                className="input min-h-[120px] text-sm"
                placeholder={"1. 「由1950年代至1970年代，……」你是否同意此說？解釋你的看法。\n2. ……"}
                value={refRawText}
                onChange={(e) => setRefRawText(e.target.value)}
              />
            </label>

            <label className="flex flex-col gap-1 text-xs">
              <span className="font-semibold">命題特色／閱卷重點備註（選填，勿貼官方受版權保護全文）</span>
              <input
                className="input"
                value={refNotes}
                onChange={(e) => setRefNotes(e.target.value)}
                placeholder="例：著重比較相對重要性與涵蓋相當時段"
              />
            </label>

            <div>
              <button
                type="button"
                className="btn btn-primary text-xs"
                disabled={importingRef || refRawText.trim().length < 12}
                onClick={() => void handleBatchImportRef()}
              >
                {importingRef ? "匯入中…" : "批次拆題並儲存至教師參考庫"}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {references.map((ref) => (
              <div key={ref.id} className="card flex items-start justify-between gap-3 text-sm">
                <div className="space-y-1">
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <span className="badge">
                      {ESSAY_PROMPT_STAGE_LABELS[ref.stage ?? "senior"]}
                    </span>
                    <span className="badge badge-accent">
                      {ref.examYear || (ref.originType === "publisher" ? "出版社題庫" : "公開試")}{" "}
                      {ref.paperLabel}
                    </span>
                    <span className="badge">{ESSAY_TYPE_LABELS[ref.essayType]}</span>
                  </div>
                  <p>{ref.promptText}</p>
                  {ref.rubricSummary ? (
                    <p className="text-xs text-slate-600">評分指標：{ref.rubricSummary}</p>
                  ) : null}
                  {ref.notes ? <p className="text-xs text-gray-500">備註：{ref.notes}</p> : null}
                </div>
                <button
                  type="button"
                  className="btn text-xs shrink-0"
                  onClick={() => void handleDeleteRef(ref.id)}
                >
                  移除
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Tab 4: 班別統計與抽樣批註 */}
      {tab === "analytics" && analytics ? (
        <section className="flex flex-col gap-4">
          <div className="card flex flex-col gap-3">
            <h2 className="font-bold text-lg">📈 高中論述自學概況（不計教職員測試紀錄）</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <StatBox label="已發布論述題" value={`${analytics.publishedPrompts}`} />
              <StatBox label="待審批草稿" value={`${analytics.draftPrompts}`} />
              <StatBox label="活躍高中學生" value={`${analytics.activeSeniorLearners}`} />
              <StatBox label="累計提交與修訂" value={`${analytics.totalSubmissions}`} />
            </div>

            <div className="grid gap-3 md:grid-cols-3 text-xs pt-2">
              <div className="p-3 rounded border space-y-1" style={{ borderColor: "var(--border)" }}>
                <p className="font-semibold">四階練習分佈</p>
                {ESSAY_STAGES.map((st) => (
                  <p key={st}>
                    {ESSAY_STAGE_SHORT_LABELS[st]}：{analytics.stageCounts[st]} 次
                  </p>
                ))}
              </div>
              <div className="p-3 rounded border space-y-1" style={{ borderColor: "var(--border)" }}>
                <p className="font-semibold">完整論述參考區間分佈</p>
                {ESSAY_GRADE_BANDS.map((band) => (
                  <p key={band}>
                    {ESSAY_GRADE_BAND_META[band].label}（{ESSAY_GRADE_BAND_META[band].dseRange}）：
                    {analytics.bandCounts[band]} 篇
                  </p>
                ))}
              </div>
              <div className="p-3 rounded border space-y-1" style={{ borderColor: "var(--border)" }}>
                <p className="font-semibold">三維最常見待加強項（待建立／初具雛形次數）</p>
                <p>一、切題與論證：{analytics.weakDimensionCounts.argument} 次</p>
                <p>二、史實與時空覆蓋：{analytics.weakDimensionCounts.evidence} 次</p>
                <p>三、結構與表達：{analytics.weakDimensionCounts.structure} 次</p>
              </div>
            </div>
          </div>

          {analytics.byClass.length > 0 ? (
            <div className="card overflow-x-auto">
              <h3 className="font-bold text-base mb-2">各班參與進度</h3>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b text-left" style={{ borderColor: "var(--border)" }}>
                    <th className="py-2 pr-3">班別</th>
                    <th className="py-2 pr-3">參與學生</th>
                    <th className="py-2 pr-3">開展工作階段</th>
                    <th className="py-2 pr-3">提交次數</th>
                    <th className="py-2 pr-3">完整論述數</th>
                    <th className="py-2">曾修訂 V2+</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.byClass.map((row) => (
                    <tr key={row.className} className="border-b" style={{ borderColor: "var(--border)" }}>
                      <td className="py-2 pr-3 font-semibold">{row.className}</td>
                      <td className="py-2 pr-3">{row.learners}</td>
                      <td className="py-2 pr-3">{row.attempts}</td>
                      <td className="py-2 pr-3">{row.submissions}</td>
                      <td className="py-2 pr-3">{row.fullEssays}</td>
                      <td className="py-2">{row.revisedCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="card flex flex-col gap-3">
            <h3 className="font-bold text-base">最近提交（教師抽樣批註）</h3>
            {analytics.recentSubmissions.length === 0 ? (
              <p className="text-xs text-gray-500">暫未有高中學生提交論述作品。</p>
            ) : (
              analytics.recentSubmissions.map((sub) => (
                <div
                  key={sub.submissionId}
                  className="p-3 rounded border flex flex-col gap-2 text-xs"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold">
                        {sub.className} {sub.studentNumber} {sub.studentName}
                      </span>
                      <span className="badge">{ESSAY_STAGE_SHORT_LABELS[sub.stage]}</span>
                      <span className="badge">V{sub.versionNo}</span>
                      <span className="badge">{sub.wordCount} 字</span>
                      {sub.estimatedBand ? (
                        <span className="badge badge-accent">
                          {ESSAY_GRADE_BAND_META[sub.estimatedBand].label}（
                          {ESSAY_GRADE_BAND_META[sub.estimatedBand].dseRange}）
                        </span>
                      ) : null}
                    </div>
                    <span className="text-gray-500">
                      {new Date(sub.createdAt).toLocaleString("zh-HK")}
                    </span>
                  </div>
                  <p className="font-medium text-sm">{sub.promptTitle}</p>
                  {sub.teacherNote ? (
                    <p className="text-emerald-800 bg-emerald-50 p-2 rounded">
                      已有教師批註：{sub.teacherNote}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <input
                      className="input flex-1 min-w-[200px] text-xs"
                      placeholder="輸入簡短教師抽樣批註（學生於工作台及記錄頁即時見到）…"
                      value={noteDrafts[sub.submissionId] ?? ""}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [sub.submissionId]: e.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="btn text-xs"
                      disabled={
                        savingNoteId === sub.submissionId ||
                        !(noteDrafts[sub.submissionId]?.trim())
                      }
                      onClick={() => void handleSaveTeacherNote(sub.submissionId)}
                    >
                      {savingNoteId === sub.submissionId ? "儲存中…" : "儲存批註"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      ) : null}

      <ShareQrModal
        open={shareTarget !== null}
        title={shareTarget?.title ?? ""}
        subtitle="論述題工作台直達連結"
        relativePath={shareTarget?.path ?? "/essay"}
        onClose={() => setShareTarget(null)}
      />
    </div>
  );
}
