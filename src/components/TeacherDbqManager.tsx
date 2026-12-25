"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  DBQ_CHART_TYPES,
  DBQ_CHART_TYPE_LABELS,
  DBQ_EXAM_FORMATS,
  DBQ_EXAM_FORMAT_LABELS,
  DBQ_EXAM_FORMAT_SPECS,
  DBQ_SKILLS,
  DBQ_SKILL_META,
  DBQ_SOURCE_TYPES,
  DBQ_SOURCE_TYPE_LABELS,
  DBQ_STAGE_LABELS,
  DBQ_SUB_SKILLS,
  DBQ_SUB_SKILL_LABELS,
  needsMediaMetadataRepair,
  type DbqChartType,
  type DbqExamFormat,
  type DbqMediaItem,
  type DbqPromptStatus,
  type DbqPromptTeacher,
  type DbqReferenceSample,
  type DbqSkill,
  type DbqSourceType,
  type DbqStage,
  type DbqSubSkill,
} from "@/lib/dbq-types";
import { parseDelimitedTableText, tableToChartData } from "@/lib/dbq-table-parser";
import {
  classifyHistDbqFiles,
  DEFAULT_HIST_SCAN_OPTIONS,
  type HistClassifiedFile,
  type HistScanOptions,
} from "@/lib/hist-dbq-scanner";
import { api } from "@/lib/api-client";
import { isMaterialEligibleForCrossStageTopic } from "@/server/seed/stage-overlap";
import { DbqSourceChartView } from "@/components/DbqSourceChart";
import { ShareQrModal } from "@/components/ShareQrModal";

interface TopicOption {
  id: string;
  title: string;
  level: number;
}

interface LocCandidate {
  id: string;
  title: string;
  dateLabel: string;
  sourceUrl: string;
  imageUrl: string;
  rightsNote: string;
  description: string;
  suggestedSourceType: DbqSourceType;
  provider?: "loc" | "wikimedia";
}

interface CuratedVisualCatalogItem {
  id: string;
  topicId: string;
  sectionHint: string;
  sourceType: DbqSourceType;
  titleZh: string;
  provenanceZh: string;
  yearLabel: string;
  visualSummaryZh: string;
  suggestedDbqAngles: string[];
  provider: "wikimedia" | "loc";
  searchQuery: string;
  rightsNote: string;
}

interface ScannedBatchEntry {
  file: File;
  meta: HistClassifiedFile;
  selected: boolean;
}

const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024;

async function compressImageIfNeeded(file: File): Promise<File> {
  if (file.size <= MAX_IMAGE_UPLOAD_BYTES || file.type === "image/gif") {
    return file;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("圖片載入失敗"));
      el.src = objectUrl;
    });
    const maxDim = 2000;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round((img.width || 1200) * scale));
    const height = Math.max(1, Math.round((img.height || 900) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.85),
    );
    if (!blob || blob.size >= file.size) return file;
    const nextName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], nextName, { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function TeacherDbqManager() {
  const [prompts, setPrompts] = useState<DbqPromptTeacher[]>([]);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<DbqStage | "all">("all");
  const [shareTarget, setShareTarget] = useState<{ title: string; path: string } | null>(null);

  const [showAiGen, setShowAiGen] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiStage, setAiStage] = useState<DbqStage>("senior");
  const [aiTopicId, setAiTopicId] = useState("hs-topic-4");
  const [aiSkill, setAiSkill] = useState<DbqSkill>("source-and-knowledge");
  const [aiExamFormat, setAiExamFormat] = useState<DbqExamFormat>("senior-dse");
  const [aiSubSkills, setAiSubSkills] = useState<DbqSubSkill[]>([]);
  const [aiFocus, setAiFocus] = useState("");
  const [aiAttachedMediaIds, setAiAttachedMediaIds] = useState<string[]>([]);
  const [aiInlineAsset, setAiInlineAsset] = useState<{
    assetId: string;
    imageUrl: string;
    sourceType: DbqSourceType;
    title: string;
    provenance: string;
  } | null>(null);
  const [aiUploadingImg, setAiUploadingImg] = useState(false);
  const [aiCsvText, setAiCsvText] = useState("");
  const [aiCsvTitle, setAiCsvTitle] = useState("");
  const [aiCsvProv, setAiCsvProv] = useState("");
  const [aiCsvChartType, setAiCsvChartType] = useState<"none" | DbqChartType>("bar");
  const [aiCsvUnit, setAiCsvUnit] = useState("");
  const [aiUseWebSources, setAiUseWebSources] = useState(true);
  const [aiPreferNonText, setAiPreferNonText] = useState(true);
  const [aiAutoPublish, setAiAutoPublish] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  // 校本非文字史料庫與 loc.gov 公有領域檢索
  const [showMediaLib, setShowMediaLib] = useState(true);
  const [mediaItems, setMediaItems] = useState<DbqMediaItem[]>([]);
  const [mediaTotal, setMediaTotal] = useState(0);
  const [mediaHasMore, setMediaHasMore] = useState(false);
  const [loadingMoreMedia, setLoadingMoreMedia] = useState(false);
  const [editingMediaId, setEditingMediaId] = useState<string | null>(null);
  const [editMediaSaving, setEditMediaSaving] = useState(false);
  const [editMediaForm, setEditMediaForm] = useState<{
    stage: DbqStage;
    topicId: string;
    sourceType: DbqSourceType;
    title: string;
    provenance: string;
    yearLabel: string;
    visualSummary: string;
  }>({
    stage: "senior",
    topicId: "hs-topic-4",
    sourceType: "cartoon",
    title: "",
    provenance: "",
    yearLabel: "",
    visualSummary: "",
  });
  const [libStage, setLibStage] = useState<DbqStage>("senior");
  const [libTopicId, setLibTopicId] = useState("hs-topic-4");
  const [libSourceType, setLibSourceType] = useState<DbqSourceType>("cartoon");
  const [libTitle, setLibTitle] = useState("");
  const [libProvenance, setLibProvenance] = useState("");
  const [libYear, setLibYear] = useState("");
  const [libSummary, setLibSummary] = useState("");
  const [libCsvText, setLibCsvText] = useState("");
  const [libChartType, setLibChartType] = useState<"none" | DbqChartType>("none");
  const [libAsset, setLibAsset] = useState<{ assetId: string; imageUrl: string } | null>(null);
  const [libUploading, setLibUploading] = useState(false);
  const [libSaving, setLibSaving] = useState(false);
  const [locProvider, setLocProvider] = useState<"wikimedia" | "loc">("wikimedia");
  const [locQuery, setLocQuery] = useState("");
  const [locCategory, setLocCategory] = useState<"all" | "cartoon" | "poster" | "photo" | "map">("all");
  const [locSearching, setLocSearching] = useState(false);
  const [locCandidates, setLocCandidates] = useState<LocCandidate[]>([]);
  const [locImportingId, setLocImportingId] = useState<string | null>(null);
  const [batchImportingCurated, setBatchImportingCurated] = useState(false);
  const [curatedBatchPage, setCuratedBatchPage] = useState(0);
  const [curatedCatalog, setCuratedCatalog] = useState<CuratedVisualCatalogItem[]>([]);

  // 本機 HIST 資料夾自動搜尋及批次上載
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const batchUploadCancelRef = useRef(false);
  const batchSectionRef = useRef<HTMLDivElement | null>(null);
  const [scanOptions, setScanOptions] = useState<HistScanOptions>(DEFAULT_HIST_SCAN_OPTIONS);
  const [rawFolderFiles, setRawFolderFiles] = useState<File[]>([]);
  const [useSelectedTopic, setUseSelectedTopic] = useState(false);
  const [deselectedPaths, setDeselectedPaths] = useState<Set<string>>(() => new Set());
  const [batchUploading, setBatchUploading] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    done: number;
    total: number;
    currentFile: string;
    imagesAdded: number;
    tablesAdded: number;
    refsAdded: number;
    duplicatesSkipped: number;
    errors: string[];
    warnings: string[];
  } | null>(null);
  const [mediaVerifyFilter, setMediaVerifyFilter] = useState<"all" | "pending" | "verified" | "generic">("pending");
  const [loadingMediaFilter, setLoadingMediaFilter] = useState(false);
  const [mediaStageFilter, setMediaStageFilter] = useState<DbqStage | "all">("all");
  const [selectedMediaIds, setSelectedMediaIds] = useState<Set<string>>(() => new Set());
  const [batchVerifying, setBatchVerifying] = useState(false);

  // AI 讀圖及文件脈絡自動核實
  const [autoAiReviewAfterUpload, setAutoAiReviewAfterUpload] = useState(true);
  const [aiReviewing, setAiReviewing] = useState(false);
  const aiReviewCancelRef = useRef(false);
  const [aiReviewProgress, setAiReviewProgress] = useState<{
    done: number;
    total: number;
    currentTitle: string;
    approved: number;
    needsReview: number;
    rejected: number;
    deleted: number;
    failed: number;
  } | null>(null);
  const [aiReviewVerdicts, setAiReviewVerdicts] = useState<
    Record<string, { decision: "approve" | "needs-review" | "reject"; reason: string; confidence: string }>
  >({});

  // 伺服器端 DBQ 參考樣本庫（永不對學生公開）
  const [showRefs, setShowRefs] = useState(false);
  const [references, setReferences] = useState<DbqReferenceSample[]>([]);
  const [referencesTotal, setReferencesTotal] = useState(0);
  const [referencesHasMore, setReferencesHasMore] = useState(false);
  const [loadingMoreRefs, setLoadingMoreRefs] = useState(false);
  const [importingRef, setImportingRef] = useState(false);
  const [refOriginType, setRefOriginType] = useState<"publisher" | "past-paper">("publisher");

  // Create form state
  const [showCreate, setShowCreate] = useState(false);
  const [showPromptList, setShowPromptList] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newStage, setNewStage] = useState<DbqStage>("senior");
  const [newTopicId, setNewTopicId] = useState("hs-topic-4");
  const [newSkill, setNewSkill] = useState<DbqSkill>("clue-inference");
  const [sourceType, setSourceType] = useState<DbqSourceType>("text");
  const [sourceTitle, setSourceTitle] = useState("");
  const [sourceProv, setSourceProv] = useState("");
  const [sourceContent, setSourceContent] = useState("");
  const [createAsset, setCreateAsset] = useState<{ assetId: string; imageUrl: string } | null>(null);
  const [createCsvText, setCreateCsvText] = useState("");
  const [createChartType, setCreateChartType] = useState<"none" | DbqChartType>("none");
  const [subQuestionText, setSubQuestionText] = useState("");
  const [subMarks, setSubMarks] = useState(4);
  const [subPointsText, setSubPointsText] = useState("");
  const [rubricNotes, setRubricNotes] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<{ prompts: DbqPromptTeacher[] }>("/api/teacher/dbq/prompts"),
      api.get<{ topics: TopicOption[] }>("/api/topics"),
      api.get<{ references: DbqReferenceSample[]; total?: number; hasMore?: boolean }>(
        "/api/teacher/dbq/references?limit=50&offset=0",
      ),
      api.get<{ items: DbqMediaItem[]; total?: number; hasMore?: boolean }>(
        "/api/teacher/dbq/media?limit=100&offset=0",
      ),
    ])
      .then(([dbqData, topicData, refData, mediaData]) => {
        if (!active) return;
        setPrompts(dbqData.prompts);
        setTopics(topicData.topics);
        setReferences(refData.references);
        setReferencesTotal(refData.total ?? refData.references.length);
        setReferencesHasMore(Boolean(refData.hasMore));
        setMediaItems(mediaData.items);
        setMediaTotal(mediaData.total ?? mediaData.items.length);
        setMediaHasMore(Boolean(mediaData.hasMore));
        const matching = topicData.topics.filter((t) => t.id.startsWith("hs-topic-"));
        if (matching.length > 0 && !matching.some((t) => t.id === "hs-topic-4")) {
          setAiTopicId(matching[0].id);
          setLibTopicId(matching[0].id);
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
      const parsedTable = createCsvText.trim() ? parseDelimitedTableText(createCsvText) : null;
      const parsedChart =
        parsedTable && createChartType !== "none"
          ? tableToChartData(parsedTable, createChartType, sourceTitle)
          : null;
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
            sourceType,
            ...(createAsset ? { assetId: createAsset.assetId, imageUrl: createAsset.imageUrl, imageAlt: sourceTitle } : {}),
            ...(parsedTable ? { tableData: parsedTable } : {}),
            ...(parsedChart ? { chartData: parsedChart } : {}),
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
      setSourceType("text");
      setSourceTitle("");
      setSourceProv("");
      setSourceContent("");
      setCreateAsset(null);
      setCreateCsvText("");
      setCreateChartType("none");
      setSubQuestionText("");
      setSubPointsText("");
      setRubricNotes("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "新增資料回應題失敗");
    } finally {
      setCreating(false);
    }
  }

  async function uploadDbqImageFile(file: File, altText: string) {
    const uploadFile = await compressImageIfNeeded(file);
    const form = new FormData();
    form.append("file", uploadFile);
    if (altText.trim()) form.append("altText", altText.trim());
    const res = await fetch("/api/teacher/dbq/assets", { method: "POST", body: form });
    const data = (await res.json()) as {
      asset?: { id: string; imageUrl: string };
      error?: string;
    };
    if (!res.ok || !data.asset) {
      throw new Error(data.error || "上載圖片失敗");
    }
    return { assetId: data.asset.id, imageUrl: data.asset.imageUrl };
  }

  async function handleAiInlineImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAiUploadingImg(true);
    setError(null);
    try {
      const uploaded = await uploadDbqImageFile(file, file.name);
      setAiInlineAsset({
        assetId: uploaded.assetId,
        imageUrl: uploaded.imageUrl,
        sourceType: "cartoon",
        title: file.name.replace(/\.[^.]+$/, ""),
        provenance: "教師上載歷史圖像",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "上載圖片失敗");
    } finally {
      setAiUploadingImg(false);
      e.target.value = "";
    }
  }

  async function handleAiGenerate(e: React.FormEvent) {
    e.preventDefault();
    setAiGenerating(true);
    setError(null);
    setAiNotice(null);
    try {
      let pastedTablePayload:
        | {
            title?: string;
            provenance?: string;
            tableData: NonNullable<ReturnType<typeof parseDelimitedTableText>>;
            chartType?: DbqChartType;
            unit?: string;
          }
        | undefined;
      if (aiCsvText.trim()) {
        const parsedTable = parseDelimitedTableText(aiCsvText);
        if (!parsedTable) {
          throw new Error("貼上的數據格式未正確識別（須包含至少 2 欄及標題列＋數據列，可用 Tab、逗號或 | 分隔）。");
        }
        pastedTablePayload = {
          title: aiCsvTitle.trim() || undefined,
          provenance: aiCsvProv.trim() || undefined,
          tableData: parsedTable,
          ...(aiCsvChartType !== "none" ? { chartType: aiCsvChartType } : {}),
          unit: aiCsvUnit.trim() || undefined,
        };
      }

      const res = await api.post<{
        prompt: DbqPromptTeacher;
        usedDemoFallback: boolean;
        warnings: string[];
      }>("/api/teacher/dbq/generate", {
        stage: aiStage,
        topicId: aiTopicId,
        skillType: aiSkill,
        examFormat: aiExamFormat,
        ...(aiSubSkills.length > 0 ? { subSkills: aiSubSkills } : {}),
        ...(aiAttachedMediaIds.length > 0 ? { attachedMediaIds: aiAttachedMediaIds } : {}),
        ...(aiInlineAsset
          ? {
              inlineAssets: [
                {
                  assetId: aiInlineAsset.assetId,
                  sourceType: aiInlineAsset.sourceType,
                  title: aiInlineAsset.title.trim() || undefined,
                  provenance: aiInlineAsset.provenance.trim() || undefined,
                },
              ],
            }
          : {}),
        ...(pastedTablePayload ? { pastedTableData: pastedTablePayload } : {}),
        useWebSources: aiUseWebSources,
        preferNonTextFromLibrary: aiPreferNonText,
        customFocus: aiFocus.trim() || undefined,
        autoPublish: aiAutoPublish,
      });
      setPrompts((prev) => [res.prompt, ...prev]);
      setShowAiGen(false);
      setAiFocus("");
      setAiAttachedMediaIds([]);
      setAiInlineAsset(null);
      setAiCsvText("");
      setAiCsvTitle("");
      setAiCsvProv("");
      setAiCsvUnit("");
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

  async function handleSaveMediaItem(e: React.FormEvent) {
    e.preventDefault();
    setLibSaving(true);
    setError(null);
    setAiNotice(null);
    try {
      const parsedTable = libCsvText.trim() ? parseDelimitedTableText(libCsvText) : null;
      const parsedChart =
        parsedTable && libChartType !== "none"
          ? tableToChartData(parsedTable, libChartType, libTitle)
          : null;
      const res = await api.post<{ item: DbqMediaItem }>("/api/teacher/dbq/media", {
        stage: libStage,
        topicId: libTopicId,
        sourceType: libSourceType,
        title: libTitle,
        provenance: libProvenance,
        yearLabel: libYear,
        visualSummary: libSummary,
        assetId: libAsset?.assetId ?? null,
        tableData: parsedTable,
        chartData: parsedChart,
        originType: "school-upload",
        verifiedForStudents: false,
      });
      setMediaItems((prev) => [res.item, ...prev]);
      setMediaTotal((prev) => prev + 1);
      setLibTitle("");
      setLibProvenance("");
      setLibYear("");
      setLibSummary("");
      setLibCsvText("");
      setLibAsset(null);
      setAiNotice(`已將「${res.item.title}」存入校本非文字史料庫（待核實）。`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "儲存非文字史料失敗");
    } finally {
      setLibSaving(false);
    }
  }

  async function handleToggleMediaVerified(item: DbqMediaItem) {
    try {
      const res = await api.patch<{ item: DbqMediaItem }>(
        `/api/teacher/dbq/media/${encodeURIComponent(item.id)}`,
        { verifiedForStudents: !item.verifiedForStudents },
      );
      setMediaItems((prev) => prev.map((m) => (m.id === item.id ? res.item : m)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新核實狀態失敗");
    }
  }

  function handleStartEditMedia(item: DbqMediaItem) {
    setEditingMediaId(item.id);
    setEditMediaForm({
      stage: item.stage,
      topicId: item.topicId,
      sourceType: item.sourceType,
      title: item.title,
      provenance: item.provenance,
      yearLabel: item.yearLabel,
      visualSummary: item.visualSummary,
    });
  }

  async function handleSaveMediaEdit(id: string) {
    if (!editMediaForm.title.trim() || !editMediaForm.provenance.trim()) {
      setError("史料標題及出處不可留空。");
      return;
    }
    setEditMediaSaving(true);
    setError(null);
    try {
      const res = await api.patch<{ item: DbqMediaItem }>(
        `/api/teacher/dbq/media/${encodeURIComponent(id)}`,
        {
          stage: editMediaForm.stage,
          topicId: editMediaForm.topicId,
          sourceType: editMediaForm.sourceType,
          title: editMediaForm.title.trim(),
          provenance: editMediaForm.provenance.trim(),
          yearLabel: editMediaForm.yearLabel.trim(),
          visualSummary: editMediaForm.visualSummary.trim(),
        },
      );
      setMediaItems((prev) => prev.map((m) => (m.id === id ? res.item : m)));
      setEditingMediaId(null);
      setAiNotice(`已更新史料「${res.item.title}」。`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新非文字史料資料失敗");
    } finally {
      setEditMediaSaving(false);
    }
  }

  async function handleDeleteMediaItem(id: string) {
    try {
      await api.delete(`/api/teacher/dbq/media/${encodeURIComponent(id)}`);
      setMediaItems((prev) => prev.filter((m) => m.id !== id));
      setMediaTotal((prev) => Math.max(0, prev - 1));
      setAiAttachedMediaIds((prev) => prev.filter((mid) => mid !== id));
      if (editingMediaId === id) setEditingMediaId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "移除非文字史料失敗");
    }
  }

  useEffect(() => {
    if (!showMediaLib || !libTopicId) {
      return;
    }
    let cancelled = false;
    void api
      .get<{ catalog: CuratedVisualCatalogItem[] }>(
        `/api/teacher/dbq/web-images?catalog=1&topicId=${encodeURIComponent(libTopicId)}`,
      )
      .then((res) => {
        if (!cancelled) {
          setCuratedCatalog(res.catalog ?? []);
          setCuratedBatchPage(0);
        }
      })
      .catch(() => {
        if (!cancelled) setCuratedCatalog([]);
      });
    return () => {
      cancelled = true;
    };
  }, [showMediaLib, libTopicId]);

  async function runPublicDomainSearch(
    query: string,
    category: "all" | "cartoon" | "poster" | "photo" | "map",
    provider: "wikimedia" | "loc",
  ) {
    const clean = query.trim();
    if (clean.length < 2) {
      setError("請輸入至少 2 個字元以搜尋公有領域歷史館藏。");
      return;
    }
    setLocSearching(true);
    setError(null);
    try {
      const res = await api.get<{ candidates: LocCandidate[] }>(
        `/api/teacher/dbq/web-images?provider=${encodeURIComponent(provider)}&q=${encodeURIComponent(clean)}&category=${encodeURIComponent(category)}`,
      );
      setLocCandidates(res.candidates);
      if (res.candidates.length === 0) {
        const label = provider === "wikimedia" ? "Wikimedia Commons" : "美國國會圖書館";
        setAiNotice(`${label} 暫未找到符合的公有領域圖像，建議改用較簡短英文歷史關鍵詞（如 League of Nations、Chain of Friendship 1914）。`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : provider === "wikimedia"
            ? "檢索 Wikimedia Commons 失敗"
            : "檢索美國國會圖書館失敗",
      );
    } finally {
      setLocSearching(false);
    }
  }

  async function handleSearchLocImages(e: React.FormEvent) {
    e.preventDefault();
    await runPublicDomainSearch(locQuery, locCategory, locProvider);
  }

  async function handleQuickCuratedSearch(item: CuratedVisualCatalogItem) {
    const mappedCategory: "all" | "cartoon" | "poster" | "photo" | "map" =
      item.sourceType === "cartoon" ||
      item.sourceType === "poster" ||
      item.sourceType === "photo" ||
      item.sourceType === "map"
        ? item.sourceType
        : "all";
    setLocProvider(item.provider);
    setLocQuery(item.searchQuery);
    setLocCategory(mappedCategory);
    await runPublicDomainSearch(item.searchQuery, mappedCategory, item.provider);
  }

  async function handleImportLocCandidate(candidate: LocCandidate) {
    const provider: "loc" | "wikimedia" = candidate.provider ?? locProvider;
    setLocImportingId(candidate.id);
    setError(null);
    setAiNotice(null);
    try {
      const provenance =
        provider === "wikimedia"
          ? "取材自 Wikimedia Commons 公有領域館藏"
          : "取材自美國國會圖書館館藏";
      const res = await api.post<{ item: DbqMediaItem }>("/api/teacher/dbq/web-images", {
        provider,
        stage: libStage,
        topicId: libTopicId,
        sourceType: candidate.suggestedSourceType,
        title: candidate.title,
        provenance,
        yearLabel: candidate.dateLabel,
        visualSummary: candidate.description || candidate.title,
        sourceUrl: candidate.sourceUrl,
        imageUrl: candidate.imageUrl,
      });
      setMediaItems((prev) => [res.item, ...prev]);
      const label = provider === "wikimedia" ? "Wikimedia Commons" : "美國國會圖書館";
      setAiNotice(`已從 ${label} 下載「${res.item.title}」至校本史料庫（待核實後可開放學生 AI 出題）。`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : provider === "wikimedia"
            ? "匯入 Wikimedia Commons 圖像失敗"
            : "匯入國會圖書館圖像失敗",
      );
    } finally {
      setLocImportingId(null);
    }
  }

  async function handleBatchImportCuratedForTopic() {
    if (!libTopicId || batchImportingCurated) return;
    setBatchImportingCurated(true);
    setError(null);
    setAiNotice(null);
    try {
      const res = await api.patch<{
        imported: DbqMediaItem[];
        skipped: string[];
        failed: { id: string; title: string; reason: string }[];
      }>("/api/teacher/dbq/web-images", {
        stage: libStage,
        topicId: libTopicId,
        limit: 6,
        offset: Math.min(
          curatedBatchPage,
          Math.max(0, Math.floor((curatedCatalog.length - 1) / 6)),
        ) * 6,
      });
      if (res.imported.length > 0) {
        setMediaItems((prev) => [...res.imported, ...prev]);
      }
      setAiNotice(
        `已匯入 ${res.imported.length} 幅、略過 ${res.skipped.length} 幅、失敗 ${res.failed.length} 幅（待核實）。`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "批次匯入本課題公有領域圖像失敗");
    } finally {
      setBatchImportingCurated(false);
    }
  }

  function handleAiStageChange(nextStage: DbqStage) {
    setAiStage(nextStage);
    setAiExamFormat(nextStage === "senior" ? "senior-dse" : "junior-exam");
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
      const refreshed = await api.get<{ references: DbqReferenceSample[]; total?: number; hasMore?: boolean }>(
        "/api/teacher/dbq/references?limit=50&offset=0",
      );
      setReferences(refreshed.references);
      setReferencesTotal(refreshed.total ?? refreshed.references.length);
      setReferencesHasMore(Boolean(refreshed.hasMore));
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
      setReferencesTotal((prev) => Math.max(0, prev - 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "刪除 DBQ 參考樣本失敗");
    }
  }

  useEffect(() => {
    const input = folderInputRef.current;
    if (!input) return;
    input.setAttribute("webkitdirectory", "");
    input.setAttribute("directory", "");
  }, [showMediaLib]);

  const scannedEntries: ScannedBatchEntry[] = useMemo(() => {
    if (rawFolderFiles.length === 0) return [];
    const classified = classifyHistDbqFiles(
      rawFolderFiles.map((file) => ({
        relativePath:
          (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
        size: file.size,
      })),
      scanOptions,
    );
    return rawFolderFiles.map((file, idx) => {
      const meta = useSelectedTopic
        ? { ...classified[idx], stage: libStage, topicId: libTopicId }
        : classified[idx];
      return {
        file,
        meta,
        selected: meta.track !== "skip" && !deselectedPaths.has(meta.relativePath),
      };
    });
  }, [rawFolderFiles, scanOptions, deselectedPaths, useSelectedTopic, libStage, libTopicId]);

  const scanCounts = useMemo(() => {
    let mediaImage = 0;
    let mediaTable = 0;
    let schoolDocx = 0;
    let publisherRef = 0;
    let skipped = 0;
    let selected = 0;
    for (const entry of scannedEntries) {
      if (entry.meta.track === "media-image") mediaImage += 1;
      else if (entry.meta.track === "media-table") mediaTable += 1;
      else if (entry.meta.track === "school-docx") schoolDocx += 1;
      else if (entry.meta.track === "publisher-ref-docx") publisherRef += 1;
      else skipped += 1;
      if (entry.selected) selected += 1;
    }
    return { mediaImage, mediaTable, schoolDocx, publisherRef, skipped, selected };
  }, [scannedEntries]);

  function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>, selectedTopic: boolean) {
    const list = Array.from(e.target.files ?? []);
    setUseSelectedTopic(selectedTopic);
    setRawFolderFiles(list);
    setDeselectedPaths(new Set());
    setBatchProgress(null);
    e.target.value = "";
  }

  async function handleRunBatchUpload() {
    const queue = scannedEntries.filter((entry) => entry.selected && entry.meta.track !== "skip");
    if (queue.length === 0) return;

    batchUploadCancelRef.current = false;
    setBatchUploading(true);
    setError(null);
    setAiNotice(null);

    let done = 0;
    let imagesAdded = 0;
    let tablesAdded = 0;
    let refsAdded = 0;
    let duplicatesSkipped = 0;
    const errors: string[] = [];
    const warnings: string[] = [];
    const newlyAddedMediaIds: string[] = [];

    setBatchProgress({
      done: 0,
      total: queue.length,
      currentFile: queue[0].meta.fileName,
      imagesAdded: 0,
      tablesAdded: 0,
      refsAdded: 0,
      duplicatesSkipped: 0,
      errors: [],
      warnings: [],
    });

    for (const entry of queue) {
      if (batchUploadCancelRef.current) break;
      const { file, meta } = entry;
      setBatchProgress({
        done,
        total: queue.length,
        currentFile: meta.relativePath,
        imagesAdded,
        tablesAdded,
        refsAdded,
        duplicatesSkipped,
        errors: [...errors],
        warnings: [...warnings],
      });

      try {
        if (meta.track === "media-image") {
          const uploaded = await uploadDbqImageFile(file, meta.title);
          const res = await api.post<{ item: DbqMediaItem; inserted?: boolean }>(
            "/api/teacher/dbq/media",
            {
              stage: meta.stage,
              topicId: meta.topicId,
              sourceType: meta.sourceType,
              title: meta.title,
              provenance: meta.provenance,
              yearLabel: meta.yearLabel,
              visualSummary: `${meta.provenance}（${meta.relativePath}）`.slice(0, 500),
              assetId: uploaded.assetId,
              originType: "school-upload",
              verifiedForStudents: false,
              deduplicate: true,
            },
          );
          if (res.inserted === false) duplicatesSkipped += 1;
          else {
            imagesAdded += 1;
            newlyAddedMediaIds.push(res.item.id);
          }
        } else if (meta.track === "media-table") {
          const text = await file.text();
          const parsedTable = parseDelimitedTableText(text);
          if (!parsedTable) {
            throw new Error("數據表格式無法解析（須包含至少 2 欄及標題列）");
          }
          const looksLikeTimeSeries = parsedTable.rows.some((r) =>
            /\b1[789]\d{2}\b|\b20\d{2}\b/.test(r[0] ?? ""),
          );
          const chartData = tableToChartData(
            parsedTable,
            looksLikeTimeSeries ? "line" : "bar",
            meta.title,
          );
          const res = await api.post<{ item: DbqMediaItem; inserted?: boolean }>(
            "/api/teacher/dbq/media",
            {
              stage: meta.stage,
              topicId: meta.topicId,
              sourceType: chartData ? "chart" : "table",
              title: meta.title,
              provenance: meta.provenance,
              yearLabel: meta.yearLabel,
              visualSummary: `欄位：${parsedTable.headers.join("｜")}`.slice(0, 300),
              tableData: parsedTable,
              chartData,
              originType: "school-upload",
              verifiedForStudents: false,
              deduplicate: true,
            },
          );
          if (res.inserted === false) duplicatesSkipped += 1;
          else {
            tablesAdded += 1;
            newlyAddedMediaIds.push(res.item.id);
          }
        } else if (meta.track === "school-docx") {
          const form = new FormData();
          form.append("file", file);
          form.append("relativePath", meta.relativePath);
          form.append("stage", meta.stage);
          form.append("topicId", meta.topicId);
          const resp = await fetch("/api/teacher/dbq/media/import-docx", {
            method: "POST",
            body: form,
          });
          const data = (await resp.json()) as {
            createdImages?: number;
            createdTables?: number;
            skippedDuplicates?: number;
            createdItemIds?: string[];
            error?: string;
          };
          if (!resp.ok) throw new Error(data.error || "擷取校本 DOCX 失敗");
          imagesAdded += data.createdImages ?? 0;
          tablesAdded += data.createdTables ?? 0;
          duplicatesSkipped += data.skippedDuplicates ?? 0;
          newlyAddedMediaIds.push(...(data.createdItemIds ?? []));
          if (!data.createdImages && !data.createdTables && !data.skippedDuplicates) {
            warnings.push(`${meta.fileName}：沒有擷取到符合條件的圖片或表格。`);
          }
        } else if (meta.track === "publisher-ref-docx") {
          const form = new FormData();
          form.append("file", file);
          form.append("relativePath", meta.relativePath);
          form.append(
            "originType",
            meta.originType === "past-paper" ? "past-paper" : "publisher",
          );
          const resp = await fetch("/api/teacher/dbq/references", {
            method: "POST",
            body: form,
          });
          const data = (await resp.json()) as {
            insertedCount?: number;
            skippedDuplicatesCount?: number;
            count?: number;
            error?: string;
          };
          if (!resp.ok) throw new Error(data.error || "匯入出版社參考檔失敗");
          refsAdded += data.insertedCount ?? data.count ?? 0;
          duplicatesSkipped += data.skippedDuplicatesCount ?? 0;
        }
      } catch (err) {
        errors.push(
          `${meta.fileName}：${err instanceof Error ? err.message : "上載失敗"}`,
        );
      }
      done += 1;
    }

    setBatchProgress({
      done,
      total: queue.length,
      currentFile: batchUploadCancelRef.current ? "已手動停止" : "完成",
      imagesAdded,
      tablesAdded,
      refsAdded,
      duplicatesSkipped,
      errors,
      warnings,
    });
    try {
      const [mediaData, refData] = await Promise.all([
        api.get<{ items: DbqMediaItem[]; total?: number; hasMore?: boolean }>(
          "/api/teacher/dbq/media?limit=100&offset=0",
        ),
        api.get<{ references: DbqReferenceSample[]; total?: number; hasMore?: boolean }>(
          "/api/teacher/dbq/references?limit=50&offset=0",
        ),
      ]);
      setMediaItems(mediaData.items);
      setMediaTotal(mediaData.total ?? mediaData.items.length);
      setMediaHasMore(Boolean(mediaData.hasMore));
      setReferences(refData.references);
      setReferencesTotal(refData.total ?? refData.references.length);
      setReferencesHasMore(Boolean(refData.hasMore));
    } catch (err) {
      setError(err instanceof Error ? `重新載入史料失敗：${err.message}` : "重新載入史料失敗，請重新整理頁面。");
    }

    setAiNotice(
      `${batchUploadCancelRef.current ? "已停止上載" : "上載完成"}：新增圖片 ${imagesAdded} 張、數據表 ${tablesAdded} 項、參考題 ${refsAdded} 條，略過重複 ${duplicatesSkipped} 項${errors.length > 0 ? `，失敗 ${errors.length} 個檔案` : ""}。`,
    );

    setBatchUploading(false);
    if (
      autoAiReviewAfterUpload &&
      !batchUploadCancelRef.current &&
      newlyAddedMediaIds.length > 0
    ) {
      await handleRunAiMediaReview(Array.from(new Set(newlyAddedMediaIds)));
    }
  }

  async function handleRunAiMediaReview(
    targetIds: string[],
    options: { fixGenericMetadata?: boolean } = {},
  ) {
    if (targetIds.length === 0) return;
    const fixGenericMetadata = options.fixGenericMetadata ?? true;
    aiReviewCancelRef.current = false;
    setAiReviewing(true);

    let done = 0;
    let approved = 0;
    let needsReview = 0;
    let rejected = 0;
    let deleted = 0;
    let failed = 0;

    setAiReviewProgress({
      done: 0,
      total: targetIds.length,
      currentTitle: "準備進行 AI 讀圖與脈絡判定…",
      approved: 0,
      needsReview: 0,
      rejected: 0,
      deleted: 0,
      failed: 0,
    });

    for (let i = 0; i < targetIds.length; i += 2) {
      if (aiReviewCancelRef.current) break;
      const chunk = targetIds.slice(i, i + 2);
      const firstTitle =
        mediaItems.find((m) => m.id === chunk[0])?.title ?? `史料 ${i + 1}`;
      setAiReviewProgress({
        done,
        total: targetIds.length,
        currentTitle: firstTitle,
        approved,
        needsReview,
        rejected,
        deleted,
        failed,
      });

      try {
        const res = await api.post<{
          results: {
            id: string;
            decision: "approve" | "needs-review" | "reject";
            confidence: "high" | "medium" | "low";
            reason: string;
            deleted: boolean;
            item: DbqMediaItem | null;
          }[];
          summary: {
            approved: number;
            needsReview: number;
            rejected: number;
            deleted: number;
            failed: number;
          };
        }>("/api/teacher/dbq/media/ai-review", {
          ids: chunk,
          autoApprove: false,
          autoDeleteRejected: false,
          fixGenericMetadata,
        });

        approved += res.summary.approved;
        needsReview += res.summary.needsReview;
        rejected += res.summary.rejected;
        deleted += res.summary.deleted;
        failed += res.summary.failed;

        setAiReviewVerdicts((prev) => {
          const next = { ...prev };
          for (const entry of res.results) {
            next[entry.id] = {
              decision: entry.decision,
              reason: entry.reason,
              confidence: entry.confidence,
            };
          }
          return next;
        });

        setMediaItems((prev) => {
          const deletedSet = new Set(
            res.results.filter((r) => r.deleted).map((r) => r.id),
          );
          const updatedMap = new Map(
            res.results
              .filter((r) => !r.deleted && r.item)
              .map((r) => [r.id, r.item!]),
          );
          return prev
            .filter((item) => !deletedSet.has(item.id))
            .map((item) => updatedMap.get(item.id) ?? item);
        });
      } catch (err) {
        failed += chunk.length;
        setError(err instanceof Error ? err.message : "AI 讀圖核實失敗");
      }

      done += chunk.length;
    }

    setAiReviewProgress({
      done,
      total: targetIds.length,
      currentTitle: aiReviewCancelRef.current ? "已手動停止" : "完成",
      approved,
      needsReview,
      rejected,
      deleted,
      failed,
    });
    setAiReviewing(false);
    setAiNotice(
      `AI 審閱${aiReviewCancelRef.current ? "已停止" : "完成"}：建議通過 ${approved} 項、需要覆核 ${needsReview} 項、建議排除 ${rejected} 項${failed > 0 ? `、失敗 ${failed} 項` : ""}。已保留原有學生開放狀態（未自動開放新項目）。`,
    );
  }

  async function handleDeleteRejectedItems(ids: string[]) {
    if (ids.length === 0) return;
    if (!window.confirm(`確定移除 ${ids.length} 項 AI 建議排除的史料？`)) return;
    setError(null);
    const removed: string[] = [];
    const failed: string[] = [];
    for (const id of ids) {
      try {
        await api.delete(`/api/teacher/dbq/media/${encodeURIComponent(id)}`);
        removed.push(id);
      } catch (err) {
        failed.push(`${id}：${err instanceof Error ? err.message : "移除失敗"}`);
      }
    }
    const idSet = new Set(removed);
    setMediaItems((prev) => prev.filter((m) => !idSet.has(m.id)));
    setMediaTotal((prev) => Math.max(0, prev - removed.length));
    setAiNotice(`已移除 ${removed.length} 項 AI 建議排除的史料。`);
    if (failed.length > 0) setError(`部分史料未能移除：${failed.join("；")}`);
  }

  async function handleBatchVerifyPending(ids: string[]) {
    if (ids.length === 0) return;
    if (!window.confirm(`請先核對所選 ${ids.length} 項的原始出處、內容及使用授權。AI 不能證明圖片真偽或版權；確認後才會開放給學生。`)) return;
    setBatchVerifying(true);
    setError(null);
    try {
      let totalUpdated = 0;
      for (let i = 0; i < ids.length; i += 250) {
        const chunk = ids.slice(i, i + 250);
        const res = await api.post<{ updatedCount: number }>(
          "/api/teacher/dbq/media/batch-verify",
          { ids: chunk, verifiedForStudents: true },
        );
        totalUpdated += res.updatedCount;
      }
      setSelectedMediaIds(new Set());
      setAiNotice(`已一鍵核實並開放 ${totalUpdated} 項史料給學生 AI 出題使用。`);
      if (totalUpdated !== ids.length) {
        setError(`部分史料未能核實：已更新 ${totalUpdated}／${ids.length} 項，請重新核對清單。`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "批次核實失敗");
    } finally {
      try {
        const refreshed = await api.get<{ items: DbqMediaItem[]; total?: number; hasMore?: boolean }>(
          "/api/teacher/dbq/media?limit=100&offset=0",
        );
        setMediaItems(refreshed.items);
        setMediaTotal(refreshed.total ?? refreshed.items.length);
        setMediaHasMore(Boolean(refreshed.hasMore));
      } catch (err) {
        setError((previous) => [previous, err instanceof Error ? `重新載入史料失敗：${err.message}` : "重新載入史料失敗"].filter(Boolean).join("；"));
      }
      setBatchVerifying(false);
    }
  }

  async function handleChangeMediaVerifyFilter(
    nextFilter: "all" | "pending" | "verified" | "generic",
  ) {
    const prevFilter = mediaVerifyFilter;
    setMediaVerifyFilter(nextFilter);
    if (nextFilter === "generic" || prevFilter === "generic") {
      setLoadingMediaFilter(true);
      setError(null);
      try {
        const query =
          nextFilter === "generic"
            ? "/api/teacher/dbq/media?genericProvenanceOnly=true&limit=100&offset=0"
            : "/api/teacher/dbq/media?limit=100&offset=0";
        const refreshed = await api.get<{ items: DbqMediaItem[]; total?: number; hasMore?: boolean }>(
          query,
        );
        setMediaItems(refreshed.items);
        setMediaTotal(refreshed.total ?? refreshed.items.length);
        setMediaHasMore(Boolean(refreshed.hasMore));
        setSelectedMediaIds(new Set());
      } catch (err) {
        setError(err instanceof Error ? err.message : "切換史料篩選失敗");
      } finally {
        setLoadingMediaFilter(false);
      }
    }
  }

  async function handleLoadMoreMedia() {
    if (loadingMoreMedia || !mediaHasMore) return;
    setLoadingMoreMedia(true);
    try {
      const extra = mediaVerifyFilter === "generic" ? "&genericProvenanceOnly=true" : "";
      const res = await api.get<{ items: DbqMediaItem[]; total?: number; hasMore?: boolean }>(
        `/api/teacher/dbq/media?limit=100&offset=${mediaItems.length}${extra}`,
      );
      setMediaItems((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const next = [...prev];
        for (const item of res.items) {
          if (!seen.has(item.id)) next.push(item);
        }
        return next;
      });
      setMediaTotal(res.total ?? mediaTotal);
      setMediaHasMore(Boolean(res.hasMore));
    } catch (err) {
      setError(err instanceof Error ? err.message : "載入更多史料失敗");
    } finally {
      setLoadingMoreMedia(false);
    }
  }

  async function handleLoadMoreReferences() {
    if (loadingMoreRefs || !referencesHasMore) return;
    setLoadingMoreRefs(true);
    try {
      const res = await api.get<{ references: DbqReferenceSample[]; total?: number; hasMore?: boolean }>(
        `/api/teacher/dbq/references?limit=50&offset=${references.length}`,
      );
      setReferences((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        const next = [...prev];
        for (const ref of res.references) {
          if (!seen.has(ref.id)) next.push(ref);
        }
        return next;
      });
      setReferencesTotal(res.total ?? referencesTotal);
      setReferencesHasMore(Boolean(res.hasMore));
    } catch (err) {
      setError(err instanceof Error ? err.message : "載入更多參考樣本失敗");
    } finally {
      setLoadingMoreRefs(false);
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
          <h1 className="page-title">DBQ 史料管理</h1>
          <p className="page-sub">上載資料，審閱圖片，開放學生使用。</p>
        </div>
        <details>
          <summary className="cursor-pointer font-semibold">其他 DBQ 功能</summary>
          <div className="mt-2 flex flex-wrap gap-2">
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
            onClick={() => setShowMediaLib((prev) => !prev)}
          >
            {showMediaLib
              ? "收起非文字史料庫"
              : `🖼️ 校本圖像與數據庫（${mediaTotal || mediaItems.length}）`}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setShowRefs((prev) => !prev)}
          >
            {showRefs
              ? "收起參考樣本庫"
              : `🔒 伺服器參考樣本庫（${referencesTotal || references.length}）`}
          </button>
          <button type="button" className="btn" onClick={() => setShowPromptList((prev) => !prev)}>
            {showPromptList ? "收起題組" : `管理題組（${prompts.length}）`}
          </button>
          </div>
        </details>
      </div>

      {error && (
        <div role="alert" className="card border-red-200 bg-red-50 text-sm text-red-800">{error}</div>
      )}
      {aiNotice && (
        <div role="status" className="card border-emerald-200 bg-emerald-50 text-sm text-emerald-900">
          {aiNotice}
        </div>
      )}

      {showMediaLib && (
        <section className="card space-y-4 border border-blue-200 bg-blue-50/30">
          <div
            ref={batchSectionRef}
            className="space-y-3 rounded-xl border border-indigo-200 bg-white p-3.5 text-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-indigo-950">上載並審閱史料</h2>
                <p className="text-slate-600 mt-0.5">
                  圖片、DOCX、CSV／TSV；可用 AI 初審，開放前須教師核實。請勿上載學生個人資料。
                </p>
              </div>
              <input
                ref={filesInputRef}
                type="file"
                multiple
                accept=".docx,.png,.jpg,.jpeg,.webp,.gif,.csv,.tsv"
                className="hidden"
                onChange={(event) => handleFilesSelected(event, true)}
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(event) => handleFilesSelected(event, false)}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary btn-sm" disabled={batchUploading || aiReviewing} onClick={() => filesInputRef.current?.click()}>
                  選擇檔案
                </button>
                <button type="button" className="btn btn-sm" disabled={batchUploading || aiReviewing} onClick={() => folderInputRef.current?.click()}>
                  選擇資料夾
                </button>
              </div>
            </div>

            {useSelectedTopic && scannedEntries.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <label className="flex items-center gap-1">
                  階段
                  <select className="rounded border border-slate-300 px-2 py-1" value={libStage} disabled={batchUploading || aiReviewing} onChange={(event) => {
                    const stage = event.target.value as DbqStage;
                    setLibStage(stage);
                    const first = topics.find((topic) => stage === "senior" ? topic.id.startsWith("hs-topic-") : !topic.id.startsWith("hs-topic-"));
                    if (first) setLibTopicId(first.id);
                  }}>
                    <option value="senior">高中</option><option value="junior">初中</option>
                  </select>
                </label>
                <label className="flex items-center gap-1">
                  課題
                  <select className="rounded border border-slate-300 px-2 py-1" value={libTopicId} disabled={batchUploading || aiReviewing} onChange={(event) => setLibTopicId(event.target.value)}>
                    {topics.filter((topic) => libStage === "senior" ? topic.id.startsWith("hs-topic-") : !topic.id.startsWith("hs-topic-")).map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}
                  </select>
                </label>
              </div>
            )}

            <details className="rounded-lg bg-slate-50 px-3 py-2">
              <summary className="cursor-pointer font-semibold">匯入選項</summary>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scanOptions.includeSchoolImages}
                  disabled={batchUploading}
                  onChange={(e) =>
                    setScanOptions((prev) => ({
                      ...prev,
                      includeSchoolImages: e.target.checked,
                    }))
                  }
                />
                <span>校本圖片、地圖與 CSV／TSV 數據表（含高中地圖）</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scanOptions.includeSchoolDocx}
                  disabled={batchUploading}
                  onChange={(e) =>
                    setScanOptions((prev) => ({
                      ...prev,
                      includeSchoolDocx: e.target.checked,
                    }))
                  }
                />
                <span>從校本 DOCX 自動擷取內嵌圖片與統計表</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scanOptions.includePublisherRefs}
                  disabled={batchUploading}
                  onChange={(e) =>
                    setScanOptions((prev) => ({
                      ...prev,
                      includePublisherRefs: e.target.checked,
                    }))
                  }
                />
                <span>出版社題庫／模擬卷（🔒 僅存伺服器參考庫）</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-indigo-900">
                <input
                  type="checkbox"
                  checked={autoAiReviewAfterUpload}
                  disabled={batchUploading || aiReviewing}
                  onChange={(e) => setAutoAiReviewAfterUpload(e.target.checked)}
                />
                <span>上載後以 AI 審閱（不會自動開放）</span>
              </label>
              </div>
            </details>

            {scannedEntries.length > 0 && (
              <div className="space-y-2.5 border-t border-slate-200 pt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="badge badge-accent">
                    圖片／地圖：{scanCounts.mediaImage}
                  </span>
                  <span className="badge badge-accent">
                    數據表：{scanCounts.mediaTable}
                  </span>
                  <span className="badge badge-accent">
                    校本 DOCX 擷取：{scanCounts.schoolDocx}
                  </span>
                  <span className="badge badge-warning">
                    🔒 出版社參考庫：{scanCounts.publisherRef}
                  </span>
                  <span className="badge">自動略過：{scanCounts.skipped}</span>
                </div>
                {scanCounts.selected === 0 && (
                  <p className="text-amber-800">沒有可上載的檔案。請檢查格式、檔名及匯入選項。</p>
                )}
                {scanCounts.skipped > 0 && (
                  <details className="text-amber-800">
                    <summary className="cursor-pointer">查看略過原因（{scanCounts.skipped}）</summary>
                    <ul className="max-h-40 overflow-y-auto">
                      {scannedEntries.filter((entry) => entry.meta.track === "skip").map((entry) => (
                        <li key={entry.meta.relativePath}>{entry.meta.relativePath}：{entry.meta.skipReason}</li>
                      ))}
                    </ul>
                  </details>
                )}

                <details className="rounded-lg border border-slate-200 bg-slate-50/70 p-2">
                  <summary className="cursor-pointer font-semibold text-slate-800">
                    檢視待上載清單（已選 {scanCounts.selected} 項；點按展開可逐項剔除）
                  </summary>
                  <div className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-1">
                    {scannedEntries
                      .filter((entry) => entry.meta.track !== "skip")
                      .map((entry) => (
                        <label
                          key={entry.meta.relativePath}
                          className="flex items-center gap-2 rounded bg-white px-2 py-1 border border-slate-100 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={entry.selected}
                            disabled={batchUploading}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setDeselectedPaths((prev) => {
                                const next = new Set(prev);
                                if (checked) next.delete(entry.meta.relativePath);
                                else next.add(entry.meta.relativePath);
                                return next;
                              });
                            }}
                          />
                          <span className="badge shrink-0">
                            {entry.meta.track === "publisher-ref-docx"
                              ? "🔒 參考庫"
                              : entry.meta.track === "school-docx"
                                ? "DOCX 擷取"
                                : DBQ_SOURCE_TYPE_LABELS[entry.meta.sourceType]}
                          </span>
                          <span className="badge shrink-0">
                            {entry.meta.stage === "senior" ? "高中" : "初中"} · {entry.meta.topicId}
                          </span>
                          <span className="truncate font-medium text-slate-800">
                            {entry.meta.title}
                          </span>
                          <span className="ml-auto truncate text-[11px] text-slate-400 max-w-[220px]">
                            {entry.meta.relativePath}
                          </span>
                        </label>
                      ))}
                  </div>
                </details>

                {batchProgress && (
                  <div className="space-y-1.5 rounded-lg border border-indigo-200 bg-indigo-50/50 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-indigo-950">
                      <span>
                        上載進度：{batchProgress.done} / {batchProgress.total}（
                        {batchProgress.currentFile}）
                      </span>
                      <span>
                        新增圖 {batchProgress.imagesAdded} · 表 {batchProgress.tablesAdded} · 參考{" "}
                        {batchProgress.refsAdded} · 略過重複 {batchProgress.duplicatesSkipped}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-100">
                      <div
                        className="h-full bg-indigo-600 transition-all"
                        style={{
                          width: `${Math.round(
                            (batchProgress.done / Math.max(1, batchProgress.total)) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                    {batchProgress.errors.length > 0 && (
                      <details className="text-red-700">
                        <summary className="cursor-pointer font-semibold">
                          查看失敗項目（{batchProgress.errors.length}）
                        </summary>
                        <ul className="mt-1 list-disc pl-4 space-y-0.5">
                          {batchProgress.errors.map((msg, idx) => (
                            <li key={idx}>{msg}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {batchProgress.warnings.length > 0 && (
                      <ul className="list-disc pl-4 text-amber-800">
                        {batchProgress.warnings.map((message, index) => <li key={index}>{message}</li>)}
                      </ul>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={batchUploading || scanCounts.selected === 0}
                    onClick={() => void handleRunBatchUpload()}
                  >
                    {batchUploading
                      ? "批次上載中…"
                      : `⬆️ 開始批次上載（共 ${scanCounts.selected} 個檔案）`}
                  </button>
                  {batchUploading ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        batchUploadCancelRef.current = true;
                      }}
                    >
                      ⏹ 停止
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setRawFolderFiles([]);
                        setDeselectedPaths(new Set());
                        setBatchProgress(null);
                      }}
                    >
                      清除清單
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <details>
          <summary className="cursor-pointer text-sm font-semibold">其他新增方式：手動輸入或搜尋公有領域圖像</summary>
          <div className="mt-3 grid gap-4 lg:grid-cols-2">
            {/* 左側：校本上載／貼上數據表 */}
            <form onSubmit={handleSaveMediaItem} className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
              <h3 className="text-sm font-bold">＋ 新增校本圖像／數據素材</h3>
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="font-semibold">階段</span>
                  <select
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
                    value={libStage}
                    onChange={(e) => {
                      const nextStage = e.target.value as DbqStage;
                      setLibStage(nextStage);
                      const firstMatch = topics.find((t) =>
                        nextStage === "senior" ? t.id.startsWith("hs-topic-") : !t.id.startsWith("hs-topic-"),
                      );
                      if (firstMatch) setLibTopicId(firstMatch.id);
                    }}
                  >
                    <option value="senior">高中</option>
                    <option value="junior">初中</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">課題</span>
                  <select
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
                    value={libTopicId}
                    onChange={(e) => setLibTopicId(e.target.value)}
                  >
                    {topics
                      .filter((t) => (libStage === "senior" ? t.id.startsWith("hs-topic-") : !t.id.startsWith("hs-topic-")))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">素材類型</span>
                  <select
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
                    value={libSourceType}
                    onChange={(e) => setLibSourceType(e.target.value as DbqSourceType)}
                  >
                    {DBQ_SOURCE_TYPES.filter((t) => t !== "text" && t !== "speech" && t !== "dialogue").map((t) => (
                      <option key={t} value={t}>
                        {DBQ_SOURCE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  required
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                  placeholder="史料標題（例：1938 年慕尼黑協定政治漫畫）"
                  value={libTitle}
                  onChange={(e) => setLibTitle(e.target.value)}
                />
                <input
                  required
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                  placeholder="出處與年份（例：英國報章，1938 年）"
                  value={libProvenance}
                  onChange={(e) => setLibProvenance(e.target.value)}
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5"
                  placeholder="年份標籤（例：1938）"
                  value={libYear}
                  onChange={(e) => setLibYear(e.target.value)}
                />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="rounded-lg border border-slate-300 px-2 py-1"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setLibUploading(true);
                    setError(null);
                    try {
                      const uploaded = await uploadDbqImageFile(file, libTitle || file.name);
                      setLibAsset(uploaded);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "圖片上載失敗");
                    } finally {
                      setLibUploading(false);
                      e.target.value = "";
                    }
                  }}
                />
              </div>
              {libAsset && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={libAsset.imageUrl} alt="預覽" className="h-14 w-14 rounded object-cover" />
                  <span className="text-emerald-800">圖片已上載至伺服器</span>
                  <button type="button" className="btn btn-sm ml-auto" onClick={() => setLibAsset(null)}>
                    清除
                  </button>
                </div>
              )}
              <input
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                placeholder="畫面或重點線索簡述（協助純文字引擎與無障礙閱讀）"
                value={libSummary}
                onChange={(e) => setLibSummary(e.target.value)}
              />
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">或貼上 CSV／TSV 數據表（選填）</span>
                  <select
                    className="rounded border border-slate-300 px-2 py-0.5"
                    value={libChartType}
                    onChange={(e) => setLibChartType(e.target.value as "none" | DbqChartType)}
                  >
                    <option value="none">只顯示表格</option>
                    {DBQ_CHART_TYPES.map((ct) => (
                      <option key={ct} value={ct}>
                        附{DBQ_CHART_TYPE_LABELS[ct]}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                  placeholder={"年份,出口總值,農業佔比%\n1978,206,28\n1985,696,24"}
                  value={libCsvText}
                  onChange={(e) => setLibCsvText(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={libSaving || libUploading}
              >
                {libUploading
                  ? "圖片上載中…"
                  : libSaving
                    ? "儲存中…"
                    : "儲存至校本史料庫"}
              </button>
            </form>

            {/* 右側：公有領域歷史圖像檢索（Wikimedia Commons / 美國國會圖書館） */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
              <h3 className="text-sm font-bold">🌐 搜尋歷史圖像</h3>
              <p className="text-meta">匯入後須核實方可開放學生使用。</p>
              {curatedCatalog.length > 0 && (
                <details className="space-y-1.5 rounded-lg border border-sky-200 bg-sky-50/60 p-2.5">
                  <summary className="cursor-pointer font-semibold text-sky-900">
                    推薦主題（{curatedCatalog.length} 項）
                  </summary>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-1">
                      批次
                      <select
                        className="rounded border border-slate-300 px-2 py-1"
                        value={Math.min(curatedBatchPage, Math.max(0, Math.floor((curatedCatalog.length - 1) / 6)))}
                        onChange={(event) => setCuratedBatchPage(Number(event.target.value))}
                        disabled={batchImportingCurated}
                      >
                        {Array.from(
                          { length: Math.ceil(curatedCatalog.length / 6) },
                          (_, index) => <option key={index} value={index}>{index + 1}</option>,
                        )}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm text-[11px]"
                      disabled={batchImportingCurated || locSearching}
                      onClick={() => void handleBatchImportCuratedForTopic()}
                    >
                      {batchImportingCurated ? "匯入中…" : "⚡ 匯入此批（最多 6 項）"}
                    </button>
                  </div>
                  <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto pr-1">
                    {curatedCatalog.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="chip text-[11px]"
                        title={`${item.provenanceZh}｜${item.rightsNote}`}
                        disabled={locSearching}
                        onClick={() => void handleQuickCuratedSearch(item)}
                      >
                        {item.yearLabel} · {item.titleZh.slice(0, 18)}
                        {item.titleZh.length > 18 ? "…" : ""}
                      </button>
                    ))}
                  </div>
                </details>
              )}
              <form onSubmit={handleSearchLocImages} className="flex flex-wrap gap-2">
                <select
                  className="rounded-lg border border-slate-300 px-2 py-1.5"
                  value={locProvider}
                  onChange={(e) => setLocProvider(e.target.value as "wikimedia" | "loc")}
                  aria-label="選擇公有領域圖庫來源"
                >
                  <option value="wikimedia">Wikimedia Commons（公有領域）</option>
                  <option value="loc">美國國會圖書館（loc.gov）</option>
                </select>
                <input
                  className="min-w-[160px] flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                  placeholder="輸入英文關鍵詞（例：Chain of Friendship 1914、Yalta Conference）"
                  value={locQuery}
                  onChange={(e) => setLocQuery(e.target.value)}
                />
                <select
                  className="rounded-lg border border-slate-300 px-2 py-1.5"
                  value={locCategory}
                  onChange={(e) =>
                    setLocCategory(e.target.value as "all" | "cartoon" | "poster" | "photo" | "map")
                  }
                >
                  <option value="all">全部圖像</option>
                  <option value="cartoon">政治漫畫</option>
                  <option value="poster">歷史海報</option>
                  <option value="photo">歷史照片</option>
                  <option value="map">歷史地圖</option>
                </select>
                <button type="submit" className="btn btn-sm" disabled={locSearching}>
                  {locSearching ? "搜尋中…" : "搜尋館藏"}
                </button>
              </form>
              {locCandidates.length > 0 && (
                <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {locCandidates.map((cand) => (
                    <div key={cand.id} className="flex flex-col justify-between gap-2 rounded-lg border border-slate-200 p-2">
                      <div className="space-y-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cand.imageUrl}
                          alt={cand.title}
                          className="h-28 w-full rounded bg-slate-100 object-contain"
                        />
                        <p className="line-clamp-2 font-semibold">{cand.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {cand.dateLabel} · {DBQ_SOURCE_TYPE_LABELS[cand.suggestedSourceType]}
                        </p>
                        <p className="line-clamp-2 text-[11px] text-slate-500">{cand.rightsNote}</p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={locImportingId === cand.id}
                        onClick={() => void handleImportLocCandidate(cand)}
                      >
                        {locImportingId === cand.id ? "匯入中…" : "匯入校本庫"}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          </details>

          {(mediaItems.length > 0 || mediaVerifyFilter === "generic") && (() => {
            const filteredMedia = mediaItems.filter((item) => {
              if (mediaStageFilter !== "all" && item.stage !== mediaStageFilter) return false;
              if (mediaVerifyFilter === "pending" && item.verifiedForStudents) return false;
              if (mediaVerifyFilter === "verified" && !item.verifiedForStudents) return false;
              if (mediaVerifyFilter === "generic" && !needsMediaMetadataRepair(item)) {
                return false;
              }
              return true;
            });
            const pendingIds = filteredMedia
              .filter((item) => !item.verifiedForStudents)
              .map((item) => item.id);
            const genericIds = filteredMedia
              .filter((item) => needsMediaMetadataRepair(item))
              .map((item) => item.id);
            const rejectedIds = filteredMedia
              .filter((item) => aiReviewVerdicts[item.id]?.decision === "reject")
              .map((item) => item.id);
            const selectedIds = pendingIds.filter((id) => selectedMediaIds.has(id));

            return (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-800">
                    審閱史料（{filteredMedia.length} / {mediaTotal}）{loadingMediaFilter ? " 載入中…" : ""}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {(
                      [
                        ["all", "全部狀態"],
                        ["pending", "待核實"],
                        ["verified", "已核實"],
                        ["generic", "待修正出處"],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        className={`chip ${mediaVerifyFilter === key ? "chip--selected" : ""}`}
                        disabled={loadingMediaFilter}
                        onClick={() => void handleChangeMediaVerifyFilter(key)}
                      >
                        {label}
                      </button>
                    ))}
                    {(
                      [
                        ["all", "全部階段"],
                        ["senior", "高中"],
                        ["junior", "初中"],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        className={`chip ${mediaStageFilter === key ? "chip--selected" : ""}`}
                        onClick={() => setMediaStageFilter(key)}
                      >
                        {label}
                      </button>
                    ))}
                    {genericIds.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={aiReviewing || batchVerifying}
                        onClick={() => {
                          setError(null);
                          void handleRunAiMediaReview(genericIds, { fixGenericMetadata: true });
                        }}
                      >
                        {aiReviewing
                          ? "AI 讀圖修正中…"
                          : `🔍 AI 讀圖修正出處（${genericIds.length}）`}
                      </button>
                    )}
                    {pendingIds.length > 0 && (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={aiReviewing || batchVerifying}
                          onClick={() => {
                            setError(null);
                            void handleRunAiMediaReview(pendingIds, { fixGenericMetadata: true });
                          }}
                        >
                          {aiReviewing
                            ? "AI 審閱中…"
                            : `AI 審閱待核實（${pendingIds.length}）`}
                        </button>
                      </>
                    )}
                    {selectedIds.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={batchVerifying || aiReviewing}
                          onClick={() => void handleBatchVerifyPending(selectedIds)}
                        >
                          {batchVerifying
                            ? "批核中…"
                            : `批核已選（${selectedIds.length}）`}
                        </button>
                    )}
                    {rejectedIds.length > 0 && !aiReviewing && (
                      <button
                        type="button"
                        className="btn btn-sm text-red-700 border-red-300"
                        onClick={() => void handleDeleteRejectedItems(rejectedIds)}
                      >
                        🗑️ 移除 AI 建議淘汰項目（{rejectedIds.length}）
                      </button>
                    )}
                  </div>
                </div>
                {aiReviewProgress && (
                  <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-emerald-950">
                      <span>
                        AI 審閱進度：{aiReviewProgress.done} /{" "}
                        {aiReviewProgress.total}（{aiReviewProgress.currentTitle}）
                      </span>
                      <div className="flex items-center gap-2">
                        <span>
                          建議通過 {aiReviewProgress.approved} · 複核 {aiReviewProgress.needsReview} ·
                          建議排除 {aiReviewProgress.rejected} · 失敗 {aiReviewProgress.failed}
                        </span>
                        {aiReviewing && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              aiReviewCancelRef.current = true;
                            }}
                          >
                            停止審閱
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                      <div
                        className="h-full bg-emerald-600 transition-all"
                        style={{
                          width: `${Math.round(
                            (aiReviewProgress.done / Math.max(1, aiReviewProgress.total)) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
                <div className="grid max-h-72 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2">
                  {filteredMedia.length === 0 && (
                    <p className="col-span-full rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                      {loadingMediaFilter
                        ? "載入史料清單中…"
                        : mediaVerifyFilter === "generic"
                          ? "目前全庫已無待修正的無意義出處或異常年份史料。"
                          : "此篩選條件下暫無史料。"}
                    </p>
                  )}
                  {filteredMedia.map((item) => {
                    const aiVerdict = aiReviewVerdicts[item.id];
                    return (
                    <div
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                    >
                      {!item.verifiedForStudents && (
                        <input
                          type="checkbox"
                          aria-label={`選取 ${item.title}`}
                          checked={selectedMediaIds.has(item.id)}
                          disabled={batchVerifying || aiReviewing}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setSelectedMediaIds((previous) => {
                              const next = new Set(previous);
                              if (checked) next.add(item.id);
                              else next.delete(item.id);
                              return next;
                            });
                          }}
                        />
                      )}
                      {item.imageUrl && (
                        <a href={item.imageUrl} target="_blank" rel="noreferrer" aria-label={`放大 ${item.title}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-20 w-20 shrink-0 rounded border border-slate-200 object-contain"
                        />
                        </a>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap gap-1">
                          <span className="badge badge-accent">
                            {DBQ_SOURCE_TYPE_LABELS[item.sourceType]}
                          </span>
                          <span className="badge">{DBQ_STAGE_LABELS[item.stage]}</span>
                          {item.originType === "wikimedia-public-domain" && (
                            <span className="badge">Wikimedia 公有領域</span>
                          )}
                          {item.originType === "loc-public-domain" && (
                            <span className="badge">LOC 公有領域</span>
                          )}
                          <span
                            className={`badge ${
                              item.verifiedForStudents ? "badge-success" : "badge-warning"
                            }`}
                          >
                            {item.verifiedForStudents ? "已核實（學生可用）" : "待核實"}
                          </span>
                        </div>
                        <p className="truncate font-semibold">{item.title}</p>
                        <p className="text-slate-600">原始出處：{item.provenance}{item.yearLabel ? `｜${item.yearLabel}` : ""}</p>
                        {item.visualSummary && (
                          <p className="line-clamp-2 text-slate-600">{item.visualSummary}</p>
                        )}
                        {item.sourceUrl && <a className="text-blue-700 underline" href={item.sourceUrl} target="_blank" rel="noreferrer">查看來源</a>}
                        {aiVerdict && (
                          <p
                            className={`rounded px-2 py-1 text-[11px] ${
                              aiVerdict.decision === "approve"
                                ? "bg-emerald-50 text-emerald-900"
                                : aiVerdict.decision === "reject"
                                  ? "bg-red-50 text-red-900"
                                  : "bg-amber-50 text-amber-900"
                            }`}
                          >
                            {aiVerdict.decision === "approve"
                              ? "AI 建議通過："
                              : aiVerdict.decision === "reject"
                                ? "🚫 AI 建議淘汰："
                                : "🔎 AI 建議複核："}
                            {aiVerdict.reason}
                          </p>
                        )}
                        {item.chartData && <DbqSourceChartView chartData={item.chartData} />}
                        {!item.chartData && item.tableData && item.tableData.headers.length > 0 && (
                          <div className="space-y-1">
                            <div className="overflow-x-auto rounded border border-slate-200">
                              <table className="min-w-full border-collapse text-[11px]">
                                <thead className="bg-slate-50">
                                  <tr>
                                    {item.tableData.headers.map((header, idx) => (
                                      <th
                                        key={`${item.id}-th-${idx}`}
                                        className="border-b border-slate-200 px-2 py-1 text-left font-semibold text-slate-700"
                                      >
                                        {header}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {item.tableData.rows.slice(0, 4).map((row, rowIdx) => (
                                    <tr key={`${item.id}-tr-${rowIdx}`} className="odd:bg-white even:bg-slate-50/50">
                                      {row.map((cell, cellIdx) => (
                                        <td
                                          key={`${item.id}-td-${rowIdx}-${cellIdx}`}
                                          className="border-b border-slate-100 px-2 py-1 text-slate-700"
                                        >
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                            {item.tableData.rows.length > 4 && (
                              <details className="text-[11px] text-slate-600">
                                <summary className="cursor-pointer font-medium text-blue-700">
                                  展開完整表格（共 {item.tableData.rows.length} 列）
                                </summary>
                                <div className="mt-1 max-h-60 overflow-auto rounded border border-slate-200">
                                  <table className="min-w-full border-collapse text-[11px]">
                                    <thead className="bg-slate-50">
                                      <tr>
                                        {item.tableData.headers.map((header, idx) => (
                                          <th
                                            key={`${item.id}-full-th-${idx}`}
                                            className="border-b border-slate-200 px-2 py-1 text-left font-semibold text-slate-700"
                                          >
                                            {header}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {item.tableData.rows.map((row, rowIdx) => (
                                        <tr key={`${item.id}-full-tr-${rowIdx}`} className="odd:bg-white even:bg-slate-50/50">
                                          {row.map((cell, cellIdx) => (
                                            <td
                                              key={`${item.id}-full-td-${rowIdx}-${cellIdx}`}
                                              className="border-b border-slate-100 px-2 py-1 text-slate-700"
                                            >
                                              {cell}
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </details>
                            )}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => void handleToggleMediaVerified(item)}
                          >
                            {item.verifiedForStudents ? "取消學生授權" : "核實開放給學生"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() =>
                              editingMediaId === item.id
                                ? setEditingMediaId(null)
                                : handleStartEditMedia(item)
                            }
                          >
                            {editingMediaId === item.id ? "取消編輯" : "✏️ 編輯資料"}
                          </button>
                          {item.assetId && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              disabled={aiReviewing || batchVerifying}
                              onClick={() => {
                                setError(null);
                                void handleRunAiMediaReview([item.id], { fixGenericMetadata: true });
                              }}
                            >
                              🔍 AI 讀圖修正
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => void handleDeleteMediaItem(item.id)}
                          >
                            移除
                          </button>
                        </div>
                        {editingMediaId === item.id && (
                          <div className="mt-2 space-y-2 rounded-lg border border-blue-200 bg-blue-50/50 p-2.5 text-xs">
                            <div className="grid gap-2 sm:grid-cols-3">
                              <label className="space-y-0.5">
                                <span className="font-semibold text-slate-700">學段</span>
                                <select
                                  className="input text-xs"
                                  value={editMediaForm.stage}
                                  onChange={(e) => {
                                    const nextStage = e.target.value as DbqStage;
                                    const stageTopics = topics.filter((t) =>
                                      nextStage === "senior"
                                        ? t.id.startsWith("hs-topic-")
                                        : !t.id.startsWith("hs-topic-"),
                                    );
                                    setEditMediaForm((prev) => ({
                                      ...prev,
                                      stage: nextStage,
                                      topicId: stageTopics.some((t) => t.id === prev.topicId)
                                        ? prev.topicId
                                        : (stageTopics[0]?.id ?? prev.topicId),
                                    }));
                                  }}
                                >
                                  <option value="junior">初中（S1–S3）</option>
                                  <option value="senior">高中（DSE）</option>
                                </select>
                              </label>
                              <label className="space-y-0.5">
                                <span className="font-semibold text-slate-700">課題</span>
                                <select
                                  className="input text-xs"
                                  value={editMediaForm.topicId}
                                  onChange={(e) =>
                                    setEditMediaForm((prev) => ({
                                      ...prev,
                                      topicId: e.target.value,
                                    }))
                                  }
                                >
                                  {topics
                                    .filter((t) =>
                                      editMediaForm.stage === "senior"
                                        ? t.id.startsWith("hs-topic-")
                                        : !t.id.startsWith("hs-topic-"),
                                    )
                                    .map((t) => (
                                      <option key={t.id} value={t.id}>
                                        {t.title}
                                      </option>
                                    ))}
                                </select>
                              </label>
                              <label className="space-y-0.5">
                                <span className="font-semibold text-slate-700">史料類型</span>
                                <select
                                  className="input text-xs"
                                  value={editMediaForm.sourceType}
                                  onChange={(e) =>
                                    setEditMediaForm((prev) => ({
                                      ...prev,
                                      sourceType: e.target.value as DbqSourceType,
                                    }))
                                  }
                                >
                                  {DBQ_SOURCE_TYPES.map((st) => (
                                    <option key={st} value={st}>
                                      {DBQ_SOURCE_TYPE_LABELS[st]}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </div>
                            <label className="block space-y-0.5">
                              <span className="font-semibold text-slate-700">標題</span>
                              <input
                                type="text"
                                className="input w-full text-xs"
                                value={editMediaForm.title}
                                onChange={(e) =>
                                  setEditMediaForm((prev) => ({ ...prev, title: e.target.value }))
                                }
                              />
                            </label>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <label className="space-y-0.5">
                                <span className="font-semibold text-slate-700">出處</span>
                                <input
                                  type="text"
                                  className="input w-full text-xs"
                                  value={editMediaForm.provenance}
                                  onChange={(e) =>
                                    setEditMediaForm((prev) => ({
                                      ...prev,
                                      provenance: e.target.value,
                                    }))
                                  }
                                />
                              </label>
                              <label className="space-y-0.5">
                                <span className="font-semibold text-slate-700">年份標示</span>
                                <input
                                  type="text"
                                  className="input w-full text-xs"
                                  value={editMediaForm.yearLabel}
                                  onChange={(e) =>
                                    setEditMediaForm((prev) => ({
                                      ...prev,
                                      yearLabel: e.target.value,
                                    }))
                                  }
                                />
                              </label>
                            </div>
                            <label className="block space-y-0.5">
                              <span className="font-semibold text-slate-700">圖像／數據摘要</span>
                              <textarea
                                rows={2}
                                className="input w-full text-xs"
                                value={editMediaForm.visualSummary}
                                onChange={(e) =>
                                  setEditMediaForm((prev) => ({
                                    ...prev,
                                    visualSummary: e.target.value,
                                  }))
                                }
                              />
                            </label>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => setEditingMediaId(null)}
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={editMediaSaving}
                                onClick={() => void handleSaveMediaEdit(item.id)}
                              >
                                {editMediaSaving ? "儲存中…" : "儲存修改"}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                  })}
                </div>
                {mediaHasMore && (
                  <div className="flex items-center justify-center gap-3 pt-2 text-xs text-slate-600">
                    <span>
                      已顯示 {mediaItems.length} ／ {mediaTotal} 項史料
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={loadingMoreMedia}
                      onClick={() => void handleLoadMoreMedia()}
                    >
                      {loadingMoreMedia ? "載入中…" : "載入更多史料"}
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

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
              <span className="font-semibold">上載 DOCX／PDF／TXT 擷取題型結構</span>
              <input
                type="file"
                accept=".docx,.pdf,.txt,.md"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                disabled={importingRef}
                onChange={(e) => void handleUploadDbqRef(e)}
              />
              <span className="block text-[11px] text-slate-500">
                PDF 須含可擷取文字層；純掃描影像檔請改用 DOCX／TXT。
              </span>
            </label>
          </div>
          {references.length > 0 && (
            <div className="space-y-2">
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {references.map((ref) => (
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
              {referencesHasMore && (
                <div className="flex items-center justify-center gap-3 text-xs text-slate-600">
                  <span>
                    已顯示 {references.length} ／ {referencesTotal} 條參考樣本
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={loadingMoreRefs}
                    onClick={() => void handleLoadMoreReferences()}
                  >
                    {loadingMoreRefs ? "載入中…" : "載入更多參考樣本"}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {showAiGen && (
        <form onSubmit={handleAiGenerate} className="card card--accent space-y-4">
          <div>
            <h2 className="card__title">✨ AI 生成 DBQ</h2>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="font-semibold">階段</span>
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                value={aiStage}
                onChange={(e) => handleAiStageChange(e.target.value as DbqStage)}
              >
                <option value="senior">高中 DSE 卷一（15 分）</option>
                <option value="junior">初中資料題（12 分）</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-semibold">課題</span>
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
              <span className="font-semibold">技能</span>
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
            <span className="font-semibold">配分規格</span>
            <select
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              value={aiExamFormat}
              onChange={(e) => setAiExamFormat(e.target.value as DbqExamFormat)}
            >
              {DBQ_EXAM_FORMATS.filter((fmt) => DBQ_EXAM_FORMAT_SPECS[fmt].stage === aiStage).map(
                (fmt) => (
                  <option key={fmt} value={fmt}>
                    {DBQ_EXAM_FORMAT_LABELS[fmt]}
                  </option>
                ),
              )}
            </select>
          </label>

          <label className="block space-y-1 text-sm">
            <span className="font-semibold">自訂焦點（選填）</span>
            <input
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              placeholder={
                aiStage === "senior"
                  ? "例如：1930 年代慕尼黑協定、1970 年代香港新市鎮"
                  : "例如：文藝復興、九一八事變"
              }
              value={aiFocus}
              onChange={(e) => setAiFocus(e.target.value)}
            />
          </label>

          <details className="rounded-xl border border-slate-200 bg-white/80">
            <summary className="cursor-pointer p-3 text-xs font-bold text-slate-800">
              附加史料與技能（選填）
            </summary>
            <div className="space-y-2 border-t border-slate-200 p-3 text-xs">
              <p className="font-bold text-slate-800">非文字技能</p>
              <div className="flex flex-wrap gap-1.5">
                {DBQ_SUB_SKILLS.map((sub) => {
                  const selected = aiSubSkills.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      className={`chip ${selected ? "chip--selected" : ""}`}
                      onClick={() =>
                        setAiSubSkills((prev) =>
                          prev.includes(sub) ? prev.filter((item) => item !== sub) : [...prev, sub],
                        )
                      }
                    >
                      {DBQ_SUB_SKILL_LABELS[sub]}
                    </button>
                  );
                })}
                </div>

              <div className="grid gap-3 pt-1 md:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="font-semibold text-slate-700">🖼️ 附圖（選填）</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={aiUploadingImg}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                    onChange={(e) => void handleAiInlineImageUpload(e)}
                  />
                  {aiInlineAsset && (
                    <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                      <div className="flex items-center gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={aiInlineAsset.imageUrl} alt="已上載附圖" className="h-14 w-14 rounded object-cover" />
                        <div className="flex-1 space-y-1">
                          <select
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                            value={aiInlineAsset.sourceType}
                            onChange={(e) =>
                              setAiInlineAsset((prev) =>
                                prev ? { ...prev, sourceType: e.target.value as DbqSourceType } : null,
                              )
                            }
                          >
                            {DBQ_SOURCE_TYPES.filter((t) => t !== "text" && t !== "speech" && t !== "dialogue").map((t) => (
                              <option key={t} value={t}>
                                {DBQ_SOURCE_TYPE_LABELS[t]}
                              </option>
                            ))}
                          </select>
                          <input
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                            placeholder="圖片標題"
                            value={aiInlineAsset.title}
                            onChange={(e) =>
                              setAiInlineAsset((prev) => (prev ? { ...prev, title: e.target.value } : null))
                            }
                          />
                        </div>
                        <button type="button" className="btn btn-sm" onClick={() => setAiInlineAsset(null)}>
                          移除
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-700">📊 貼上數據 CSV／TSV（選填）</span>
                    <select
                      className="rounded border border-slate-300 bg-white px-2 py-0.5"
                      value={aiCsvChartType}
                      onChange={(e) => setAiCsvChartType(e.target.value as "none" | DbqChartType)}
                    >
                      {DBQ_CHART_TYPES.map((ct) => (
                        <option key={ct} value={ct}>
                          純表＋{DBQ_CHART_TYPE_LABELS[ct]}
                        </option>
                      ))}
                      <option value="none">只顯示數據表</option>
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                    placeholder={"年份,生產總值,工業產值\n1929,100,80\n1932,58,42"}
                    value={aiCsvText}
                    onChange={(e) => setAiCsvText(e.target.value)}
                  />
                  {aiCsvText.trim() && (
                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        className="rounded border border-slate-300 bg-white px-2 py-1"
                        placeholder="圖表標題"
                        value={aiCsvTitle}
                        onChange={(e) => setAiCsvTitle(e.target.value)}
                      />
                      <input
                        className="rounded border border-slate-300 bg-white px-2 py-1"
                        placeholder="出處（選填）"
                        value={aiCsvProv}
                        onChange={(e) => setAiCsvProv(e.target.value)}
                      />
                      <input
                        className="rounded border border-slate-300 bg-white px-2 py-1"
                        placeholder="單位（如 %／萬人）"
                        value={aiCsvUnit}
                        onChange={(e) => setAiCsvUnit(e.target.value)}
                      />
                    </div>
                  )}
                </div>
              </div>

              {mediaItems.length > 0 && (
                <div className="space-y-1 pt-1">
                  <span className="font-semibold text-slate-700">或選取史料庫素材（最多 2 項）：</span>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                    {mediaItems
                      .filter(
                        (m) =>
                          isMaterialEligibleForCrossStageTopic(aiTopicId, {
                            topicId: m.topicId,
                            title: m.title,
                            provenance: m.provenance,
                            yearLabel: m.yearLabel,
                            summary: m.visualSummary,
                          }) || m.stage === aiStage,
                      )
                      .slice(0, 12)
                      .map((m) => {
                        const picked = aiAttachedMediaIds.includes(m.id);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            className={`chip ${picked ? "chip--selected" : ""}`}
                            onClick={() =>
                              setAiAttachedMediaIds((prev) =>
                                prev.includes(m.id)
                                  ? prev.filter((id) => id !== m.id)
                                  : prev.length < 4
                                    ? [...prev, m.id]
                                    : [...prev.slice(1), m.id],
                              )
                            }
                          >
                            [{DBQ_SOURCE_TYPE_LABELS[m.sourceType]}] {m.title}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          </details>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={aiUseWebSources}
                onChange={(e) => setAiUseWebSources(e.target.checked)}
              />
              <span>參考權威官網文字</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={aiPreferNonText}
                onChange={(e) => setAiPreferNonText(e.target.checked)}
              />
              <span>優先配對已核實圖像／數據史料</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={aiAutoPublish}
                onChange={(e) => setAiAutoPublish(e.target.checked)}
              />
              <span>生成後直接發布（預設存為草稿）</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setShowAiGen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={aiGenerating}>
              {aiGenerating ? "生成中…" : "✨ 生成 DBQ"}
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

          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="font-semibold">資料 A 類型</span>
              <select
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as DbqSourceType)}
              >
                {DBQ_SOURCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {DBQ_SOURCE_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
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

          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-semibold">資料 A 配圖（選填：漫畫／海報／照片／地圖）</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const uploaded = await uploadDbqImageFile(file, sourceTitle || file.name);
                    setCreateAsset(uploaded);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "圖片上載失敗");
                  } finally {
                    e.target.value = "";
                  }
                }}
              />
              {createAsset && (
                <div className="flex items-center gap-2 pt-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={createAsset.imageUrl} alt="資料 A 配圖" className="h-12 w-12 rounded object-cover" />
                  <button type="button" className="btn btn-sm" onClick={() => setCreateAsset(null)}>
                    移除圖片
                  </button>
                </div>
              )}
            </label>
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">資料 A 數據表 CSV／TSV（選填）</span>
                <select
                  className="rounded border border-slate-300 px-2 py-0.5"
                  value={createChartType}
                  onChange={(e) => setCreateChartType(e.target.value as "none" | DbqChartType)}
                >
                  <option value="none">只顯示表格</option>
                  {DBQ_CHART_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      附{DBQ_CHART_TYPE_LABELS[ct]}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono"
                placeholder="年份,數字&#10;1929,100&#10;1933,65"
                value={createCsvText}
                onChange={(e) => setCreateCsvText(e.target.value)}
              />
            </div>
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

      {showPromptList && (<>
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
      </>)}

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
