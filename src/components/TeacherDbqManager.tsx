"use client";

import { useEffect, useState } from "react";

import {
  DBQ_EXAM_FORMATS,
  DBQ_EXAM_FORMAT_LABELS,
  DBQ_SKILLS,
  DBQ_SKILL_META,
  DBQ_STAGE_LABELS,
  type DbqExamFormat,
  type DbqPromptStatus,
  type DbqPromptTeacher,
  type DbqReferenceSample,
  type DbqSkill,
  type DbqStage,
} from "@/lib/dbq-types";
import { api } from "@/lib/api-client";
import { ShareQrModal } from "@/components/ShareQrModal";

interface TopicOption {
  id: string;
  title: string;
  level: number;
}

export function TeacherDbqManager() {
  const [prompts, setPrompts] = useState<DbqPromptTeacher[]>([]);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<DbqStage | "all">("all");
  const [shareTarget, setShareTarget] = useState<{ title: string; path: string } | null>(null);

  // AI generation form state（預設展開方便教師直接使用 AI 生成 DBQ）
  const [showAiGen, setShowAiGen] = useState(true);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiStage, setAiStage] = useState<DbqStage>("senior");
  const [aiTopicId, setAiTopicId] = useState("hs-topic-4");
  const [aiSkill, setAiSkill] = useState<DbqSkill>("source-and-knowledge");
  const [aiExamFormat, setAiExamFormat] = useState<DbqExamFormat>("senior-dse");
  const [aiFocus, setAiFocus] = useState("");
  const [aiAutoPublish, setAiAutoPublish] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // 伺服器端 DBQ 參考樣本庫（永不對學生公開）
  const [showRefs, setShowRefs] = useState(false);
  const [references, setReferences] = useState<DbqReferenceSample[]>([]);
  const [importingRef, setImportingRef] = useState(false);
  const [refOriginType, setRefOriginType] = useState<"publisher" | "past-paper">("publisher");

  // Create form state
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newStage, setNewStage] = useState<DbqStage>("senior");
  const [newTopicId, setNewTopicId] = useState("hs-topic-4");
  const [newSkill, setNewSkill] = useState<DbqSkill>("clue-inference");
  const [sourceTitle, setSourceTitle] = useState("");
  const [sourceProv, setSourceProv] = useState("");
  const [sourceContent, setSourceContent] = useState("");
  const [subQuestionText, setSubQuestionText] = useState("");
  const [subMarks, setSubMarks] = useState(4);
  const [subPointsText, setSubPointsText] = useState("");
  const [rubricNotes, setRubricNotes] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<{ prompts: DbqPromptTeacher[] }>("/api/teacher/dbq/prompts"),
      api.get<{ topics: TopicOption[] }>("/api/topics"),
      api.get<{ references: DbqReferenceSample[] }>("/api/teacher/dbq/references"),
    ])
      .then(([dbqData, topicData, refData]) => {
        if (!active) return;
        setPrompts(dbqData.prompts);
        setTopics(topicData.topics);
        setReferences(refData.references);
        const matching = topicData.topics.filter((t) => t.id.startsWith("hs-topic-"));
        if (matching.length > 0 && !matching.some((t) => t.id === "hs-topic-4")) {
          setAiTopicId(matching[0].id);
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "無法載入資料回應題管理清單");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleStatusChange(promptId: string, status: DbqPromptStatus) {
    try {
      const res = await api.patch<{ prompt: DbqPromptTeacher }>(
        `/api/teacher/dbq/prompts/${encodeURIComponent(promptId)}`,
        { status },
      );
      setPrompts((prev) => prev.map((p) => (p.id === promptId ? res.prompt : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新狀態失敗");
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const markingPoints = subPointsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (markingPoints.length === 0) {
      setError("請至少輸入一項教師評分要點（每行一項）。");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const res = await api.post<{ prompt: DbqPromptTeacher }>("/api/teacher/dbq/prompts", {
        title: newTitle,
        stage: newStage,
        topicId: newTopicId,
        skillType: newSkill,
        sources: [
          {
            label: "資料 A",
            title: sourceTitle,
            provenance: sourceProv || "校本整理史料",
            content: sourceContent,
            sourceType: "text",
          },
        ],
        subQuestions: [
          {
            id: "q1",
            label: "(a)",
            question: subQuestionText,
            marks: subMarks,
            skillHint: DBQ_SKILL_META[newSkill].scaffoldTip,
            markingPoints,
          },
        ],
        rubricNotes,
        status: "published",
      });
      setPrompts((prev) => [res.prompt, ...prev]);
      setShowCreate(false);
      setNewTitle("");
      setSourceTitle("");
      setSourceProv("");
      setSourceContent("");
      setSubQuestionText("");
      setSubPointsText("");
      setRubricNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "新增資料回應題失敗");
    } finally {
      setCreating(false);
    }
  }

  async function handleAiGenerate(e: React.FormEvent) {
    e.preventDefault();
    setAiGenerating(true);
    setError(null);
    setAiNotice(null);
    try {
      const res = await api.post<{
        prompt: DbqPromptTeacher;
        usedDemoFallback: boolean;
        warnings: string[];
      }>("/api/teacher/dbq/generate", {
        stage: aiStage,
        topicId: aiTopicId,
        skillType: aiSkill,
        examFormat: aiExamFormat,
        customFocus: aiFocus.trim() || undefined,
        autoPublish: aiAutoPublish,
      });
      setPrompts((prev) => [res.prompt, ...prev]);
      setShowAiGen(false);
      setAiFocus("");
      const warnText = res.warnings.length > 0 ? `（${res.warnings.join("；")}）` : "";
      setAiNotice(
        `已生成「${res.prompt.title}」（${res.prompt.status === "published" ? "已對學生開放" : "草稿，請檢查評分要點後開放"}）${warnText}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI 生成 DBQ 失敗");
    } finally {
      setAiGenerating(false);
    }
  }

  function handleAiStageChange(nextStage: DbqStage) {
    setAiStage(nextStage);
    setAiExamFormat(nextStage === "senior" ? "senior-dse" : "junior-quick");
    const matching = topics.filter((t) =>
      nextStage === "senior" ? t.id.startsWith("hs-topic-") : !t.id.startsWith("hs-topic-"),
    );
    if (matching.length > 0) {
      setAiTopicId(matching[0].id);
    } else {
      setAiTopicId(nextStage === "senior" ? "hs-topic-4" : "topic-5");
    }
  }

  async function handleUploadDbqRef(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportingRef(true);
    setError(null);
    setAiNotice(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("originType", refOriginType);
      const res = await fetch("/api/teacher/dbq/references", { method: "POST", body: form });
      const data = (await res.json()) as { imported?: DbqReferenceSample[]; error?: string };
      if (!res.ok) throw new Error(data.error || "匯入參考檔案失敗");
      const refreshed = await api.get<{ references: DbqReferenceSample[] }>(
        "/api/teacher/dbq/references",
      );
      setReferences(refreshed.references);
      setAiNotice(
        `已匯入 ${data.imported?.length ?? 0} 條 DBQ 參考樣本至伺服器專用隔離庫（學生端永不可見）。`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "匯入 DBQ 參考檔案失敗");
    } finally {
      setImportingRef(false);
      event.target.value = "";
    }
  }

  async function handleDeleteDbqRef(sampleId: string) {
    try {
      await api.delete(`/api/teacher/dbq/references/${encodeURIComponent(sampleId)}`);
      setReferences((prev) => prev.filter((r) => r.id !== sampleId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "刪除 DBQ 參考樣本失敗");
    }
  }

  const aiTopicOptions = topics.filter((t) =>
    aiStage === "senior" ? t.id.startsWith("hs-topic-") : !t.id.startsWith("hs-topic-"),
  );

  const visible = prompts.filter((p) => stageFilter === "all" || p.stage === stageFilter);

  return (
    <div className="space-y-5">
      <div className="page-head">
        <div>
          <p className="eyebrow">教師端管理</p>
          <h1 className="page-title">📜 資料回應題（DBQ）管理與課堂派發</h1>
          <p className="page-sub">
            管理初中及高中校本 DBQ 題組、使用 AI 出題及產生課堂 QR Code。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setShowAiGen((prev) => !prev);
              setShowCreate(false);
            }}
          >
            {showAiGen ? "收起 AI 出題" : "✨ AI 生成 DBQ 題組"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setShowCreate((prev) => !prev);
              setShowAiGen(false);
            }}
          >
            {showCreate ? "收起手動表單" : "＋ 手動新增題組"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setShowRefs((prev) => !prev)}
          >
            {showRefs
              ? "收起參考樣本庫"
              : `🔒 伺服器參考樣本庫（${references.length}）`}
          </button>
        </div>
      </div>

      {showRefs && (
        <section className="card space-y-3 border border-amber-200 bg-amber-50/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="card__title">
                🔒 伺服器端 DBQ 參考樣本庫（僅教師與 AI 生成參照，學生永不可見）
              </h2>
              <p className="text-meta">
                出版社題庫（如 NJCDN／齡記／雅集）與歷屆試題僅儲存結構摘要於{" "}
                <code>dbq_reference_samples</code>，學生端題庫及 AI 學伴絕不讀取原文。
              </p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-semibold">樣本來源性質</span>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                value={refOriginType}
                onChange={(e) =>
                  setRefOriginType(e.target.value as "publisher" | "past-paper")
                }
              >
                <option value="publisher">出版社題庫／模擬試卷</option>
                <option value="past-paper">歷屆公開試題結構</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold">上載 DOCX／TXT 擷取題型結構</span>
              <input
                type="file"
                accept=".docx,.txt,.md"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                disabled={importingRef}
                onChange={(e) => void handleUploadDbqRef(e)}
              />
            </label>
          </div>
          {references.length > 0 && (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {references.slice(0, 20).map((ref) => (
                <div
                  key={ref.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="badge badge-accent">
                        {DBQ_STAGE_LABELS[ref.stage]}
                      </span>
                      <span className="badge">
                        {ref.originType === "past-paper" ? "公開試" : "出版社"}
                      </span>
                      <span className="badge">{ref.markPattern} 分模式</span>
                    </div>
                    <p className="font-semibold">{ref.title}</p>
                    <p className="text-slate-600">{ref.structureNotes}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm shrink-0"
                    onClick={() => void handleDeleteDbqRef(ref.id)}
                  >
                    移除
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {error && (
        <div className="card border-red-200 bg-red-50 text-sm text-red-800">{error}</div>
      )}

      {aiNotice && (
        <div className="card border-emerald-200 bg-emerald-50 text-sm text-emerald-900">
          {aiNotice}
        </div>
      )}

      {showAiGen && (
        <form onSubmit={handleAiGenerate} className="card card--accent space-y-4">
          <div>
            <h2 className="card__title">✨ AI 校本 DBQ 命題精靈</h2>
            <p className="text-meta">
              自動擬定史料、分題（初中 6 分／高中 DSE 15 分）及評分要點。
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="font-semibold">適用階段</span>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                value={aiStage}
                onChange={(e) => handleAiStageChange(e.target.value as DbqStage)}
              >
                <option value="senior">高中 DSE 卷一（雙資料 15 分）</option>
                <option value="junior">初中資料題（6 分）</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">對應課題</span>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                value={aiTopicId}
                onChange={(e) => setAiTopicId(e.target.value)}
              >
                {(aiTopicOptions.length > 0 ? aiTopicOptions : topics).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">核心考核技能</span>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                value={aiSkill}
                onChange={(e) => setAiSkill(e.target.value as DbqSkill)}
              >
                {DBQ_SKILLS.map((sk) => (
                  <option key={sk} value={sk}>
                    {DBQ_SKILL_META[sk].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-sm">
            <span className="font-semibold">擬卷配分規格</span>
            <select
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              value={aiExamFormat}
              onChange={(e) => setAiExamFormat(e.target.value as DbqExamFormat)}
            >
              {DBQ_EXAM_FORMATS.map((fmt) => (
                <option key={fmt} value={fmt}>
                  {DBQ_EXAM_FORMAT_LABELS[fmt]}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-sm">
            <span className="font-semibold">自訂出題焦點／時期或歷史人物（選填）</span>
            <input
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              placeholder={
                aiStage === "senior"
                  ? "例如：1930 年代慕尼黑協定與集體安全、1970 年代香港新市鎮發展"
                  : "例如：文藝復興人文主義、九一八事變"
              }
              value={aiFocus}
              onChange={(e) => setAiFocus(e.target.value)}
            />
          </label>

          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={aiAutoPublish}
              onChange={(e) => setAiAutoPublish(e.target.checked)}
            />
            <span>生成後立即發布給學生（不勾選則先存為「草稿」供核對）</span>
          </label>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setShowAiGen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={aiGenerating}>
              {aiGenerating ? "AI 正在編寫史料與評分要點…" : "✨ 生成 DBQ 題組"}
            </button>
          </div>
        </form>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="card space-y-4">
          <h2 className="card__title">新增校本資料回應題</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="font-semibold">題組標題</span>
              <input
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="例如：1930 年代慕尼黑協定與綏靖政策"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">適用階段</span>
              <select
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                value={newStage}
                onChange={(e) => setNewStage(e.target.value as DbqStage)}
              >
                <option value="senior">高中 DSE 卷一專項</option>
                <option value="junior">初中資料題銜接</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">對應課題</span>
              <select
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                value={newTopicId}
                onChange={(e) => setNewTopicId(e.target.value)}
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">核心考核技能</span>
              <select
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value as DbqSkill)}
              >
                {DBQ_SKILLS.map((sk) => (
                  <option key={sk} value={sk}>
                    {DBQ_SKILL_META[sk].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="font-semibold">資料 A 標題</span>
              <input
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">資料出處／年份</span>
              <input
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                placeholder="例如：1938 年英國國會演說節錄"
                value={sourceProv}
                onChange={(e) => setSourceProv(e.target.value)}
              />
            </label>
          </div>

          <label className="block space-y-1 text-sm">
            <span className="font-semibold">資料 A 內容</span>
            <textarea
              required
              rows={4}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
              value={sourceContent}
              onChange={(e) => setSourceContent(e.target.value)}
            />
          </label>

          <div className="grid gap-3 md:grid-cols-[1fr_140px]">
            <label className="space-y-1 text-sm">
              <span className="font-semibold">分題 (a) 題目</span>
              <input
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                value={subQuestionText}
                onChange={(e) => setSubQuestionText(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">分數</span>
              <input
                type="number"
                min={1}
                max={15}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                value={subMarks}
                onChange={(e) => setSubMarks(Number(e.target.value) || 4)}
              />
            </label>
          </div>

          <label className="block space-y-1 text-sm">
            <span className="font-semibold">教師評分要點（每行一項，學生作答時不可見）</span>
            <textarea
              required
              rows={3}
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder="例如：指出作者對政策的批判立場&#10;引用資料中的關鍵句..."
              value={subPointsText}
              onChange={(e) => setSubPointsText(e.target.value)}
            />
          </label>

          <label className="block space-y-1 text-sm">
            <span className="font-semibold">教師評改總備註（選填）</span>
            <input
              className="w-full rounded-lg border border-slate-300 px-3 py-2"
              value={rubricNotes}
              onChange={(e) => setRubricNotes(e.target.value)}
            />
          </label>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setShowCreate(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? "建立中…" : "建立並立即發布"}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {(["all", "senior", "junior"] as const).map((s) => (
          <button
            key={s}
            type="button"
            className={`chip ${stageFilter === s ? "chip--selected" : ""}`}
            onClick={() => setStageFilter(s)}
          >
            {s === "all" ? "全部階段" : DBQ_STAGE_LABELS[s]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card skeleton h-48" />
      ) : (
        <div className="space-y-3">
          {visible.map((p) => (
            <article key={p.id} className="card space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge">{DBQ_STAGE_LABELS[p.stage]}</span>
                    <span className="badge badge-accent">
                      {DBQ_SKILL_META[p.skillType].shortLabel}
                    </span>
                    <span
                      className={`badge ${
                        p.status === "published" ? "badge-success" : "badge-warning"
                      }`}
                    >
                      {p.status === "published"
                        ? "已對學生開放"
                        : p.status === "draft"
                          ? "草稿"
                          : "已停用"}
                    </span>
                  </div>
                  <h2 className="mt-1 text-base font-bold">{p.title}</h2>
                  <p className="text-meta">
                    {p.sources.length} 則史料 · {p.subQuestions.length} 分題 · 總分 {p.maxMarks} 分
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setShareTarget({
                        title: p.title,
                        path: `/dbq/${p.id}`,
                      })
                    }
                  >
                    📱 課堂 QR 派發
                  </button>
                  {p.status === "published" ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void handleStatusChange(p.id, "disabled")}
                    >
                      暫停開放
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => void handleStatusChange(p.id, "published")}
                    >
                      開放給學生
                    </button>
                  )}
                </div>
              </div>

              <details className="text-xs text-slate-600">
                <summary className="cursor-pointer font-semibold">
                  查看教師評分要點與備註（僅教師可見）
                </summary>
                <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-3">
                  {p.rubricNotes && <p>備註：{p.rubricNotes}</p>}
                  {p.subQuestions.map((sq) => (
                    <div key={sq.id}>
                      <p className="font-semibold">
                        {sq.label} {sq.question}（{sq.marks} 分）
                      </p>
                      <ul className="list-disc pl-5">
                        {sq.markingPoints.map((mp, idx) => (
                          <li key={idx}>{mp}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </details>
            </article>
          ))}
        </div>
      )}

      <ShareQrModal
        open={shareTarget !== null}
        title={shareTarget?.title ?? ""}
        subtitle="資料回應題（DBQ）直接作答連結"
        relativePath={shareTarget?.path ?? "/dbq"}
        onClose={() => setShareTarget(null)}
      />
    </div>
  );
}
