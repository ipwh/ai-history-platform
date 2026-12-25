"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { api, getLearnerId } from "@/lib/api-client";
import { ESSAY_BRIDGE_STAGES, isStageAllowedInMode, type EssayMode } from "@/lib/essay-access";
import { buildFullEssayDraftFromStages } from "@/lib/essay-stage-transfer";
import { ESSAY_VOCAB_TOOLBOX, getScopedDseHotspotTip } from "@/lib/history-scaffolds";
import {
  ESSAY_COMPARISON_TOOLKIT,
  ESSAY_DIMENSION_LEVEL_LABELS,
  ESSAY_FULL_ESTIMATE_MIN_CHARS,
  ESSAY_GRADE_BAND_META,
  ESSAY_PARAGRAPH_KIND_LABELS,
  ESSAY_STAGE_LABELS,
  ESSAY_STAGE_SHORT_LABELS,
  ESSAY_STAGES,
  ESSAY_TYPE_LABELS,
  type EssayAttempt,
  type EssayDraft,
  type EssayOutlinePoint,
  type EssayParagraphKind,
  type EssayPromptPublic,
  type EssayStage,
  type EssayStageMcqFieldKey,
  type EssayStageMcqOption,
  type EssayStageMcqPack,
  type EssaySubmission,
} from "@/lib/essay-types";
import { ALL_CURRICULUM_TOPICS } from "@/server/seed/curriculum";
import { EssayParagraphGuidePanel } from "@/components/EssayParagraphGuidePanel";
import { EssayRubricPanel } from "@/components/EssayRubricPanel";
import { HandwritingPhotoUploader } from "@/components/HandwritingPhotoUploader";
import { ErrorNotice, Loading, Notice } from "@/components/ui";

const ALL_TOPIC_MAP = new Map(ALL_CURRICULUM_TOPICS.map((t) => [t.id, t.title]));

interface PromptDetailPayload {
  staffPreview: boolean;
  essayMode?: EssayMode;
  prompt: EssayPromptPublic;
  attempts: EssayAttempt[];
}

const DEFAULT_OUTLINE_POINTS: EssayOutlinePoint[] = [
  { side: "pro", claim: "", evidence: "", comparisonNote: "" },
  { side: "pro", claim: "", evidence: "", comparisonNote: "" },
  { side: "con", claim: "", evidence: "", comparisonNote: "" },
];

const EXAM_SECONDS = 45 * 60;

function countCharsClient(text: string): number {
  const cjk = (text.match(/[\u3400-\u9fff]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*/g) ?? []).length;
  return cjk + latin;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function defaultDraftForStage(stage: EssayStage, isJunior = false): EssayDraft {
  if (stage === "outline") {
    return {
      thesis: "",
      outlinePoints: DEFAULT_OUTLINE_POINTS.map((p) => ({ ...p })),
      periodCoverageNote: "",
    };
  }
  if (stage === "paragraph") {
    return { paragraphKind: isJunior ? "peel" : "rebuttal-comparison", paragraphText: "" };
  }
  if (stage === "full") {
    return { fullEssayText: "" };
  }
  return {
    commandWord: "",
    timeSpanCheck: "",
    keyTermsDefinition: "",
    stance: "",
    yardstick: "",
    otherFactorsPlanned: "",
  };
}

function dimensionTone(level: string): string {
  if (level === "persuasive") return "badge-success";
  if (level === "solid") return "badge-accent";
  if (level === "emerging") return "badge-warning";
  return "";
}

function resolveStageDraftMap(
  attemptsMap: Partial<Record<EssayStage, EssayAttempt>>,
): Partial<Record<EssayStage, EssayDraft>> {
  const result: Partial<Record<EssayStage, EssayDraft>> = {};
  for (const stage of ESSAY_STAGES) {
    const attemptDraft = attemptsMap[stage]?.draft;
    if (attemptDraft && Object.keys(attemptDraft).length > 0) {
      result[stage] = attemptDraft;
    }
  }
  return result;
}

function hasSavedFullEssayContent(attempt?: EssayAttempt): boolean {
  if (!attempt) return false;
  if ((attempt.draft.fullEssayText ?? "").trim().length > 0) return true;
  return (attempt.submissions?.length ?? 0) > 0;
}

export function EssayWorkbenchView({
  promptId,
  staffPreview = false,
  essayMode = "full",
}: {
  promptId: string;
  staffPreview?: boolean;
  essayMode?: EssayMode;
}) {
  const [prompt, setPrompt] = useState<EssayPromptPublic | null>(null);
  const [attemptsByStage, setAttemptsByStage] = useState<Partial<Record<EssayStage, EssayAttempt>>>({});
  const [activeStage, setActiveStage] = useState<EssayStage>("unpack");
  const [answerMode, setAnswerMode] = useState<"direct" | "staged">("staged");
  const [draft, setDraft] = useState<EssayDraft>(() => defaultDraftForStage("unpack"));
  const [draftsByStage, setDraftsByStage] = useState<Partial<Record<EssayStage, EssayDraft>>>({});
  const [fullDraftManuallyEdited, setFullDraftManuallyEdited] = useState(false);
  const [transferBanner, setTransferBanner] = useState<{
    sourceStages: Exclude<EssayStage, "full">[];
    paragraphCount: number;
  } | null>(null);
  const [transferConfirmOpen, setTransferConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [savingDraft, setSavingDraft] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [pasteNotice, setPasteNotice] = useState(false);
  const [showDiagnosisAnswer, setShowDiagnosisAnswer] = useState(false);
  const [hintsOpen, setHintsOpen] = useState(false);
  const [selectedSubmissionIdx, setSelectedSubmissionIdx] = useState(0);

  // 分階段 AI 審題／大綱選擇題（MCQ）鷹架
  const [mcqPack, setMcqPack] = useState<EssayStageMcqPack | null>(null);
  const [mcqLoading, setMcqLoading] = useState(false);
  const [mcqOpen, setMcqOpen] = useState(false);
  const [mcqError, setMcqError] = useState<string | null>(null);
  const [selectedMcqIds, setSelectedMcqIds] = useState<Partial<Record<EssayStageMcqFieldKey, string[]>>>({});
  const [mcqExplanations, setMcqExplanations] = useState<
    Partial<Record<EssayStageMcqFieldKey, { kind: EssayStageMcqOption["kind"]; explanation: string }>>
  >({});

  // 階段四 45 分鐘計時器（可自選啟用）
  const [timedMode, setTimedMode] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRef = useRef<EssayDraft>(defaultDraftForStage("unpack"));
  const editorRef = useRef<HTMLDivElement>(null);
  const feedbackRef = useRef<HTMLElement>(null);

  const applyInitialLoad = useCallback(
    (payload: PromptDetailPayload) => {
      setPrompt(payload.prompt);
      const map: Partial<Record<EssayStage, EssayAttempt>> = {};
      for (const att of payload.attempts) {
        if (!map[att.stage]) map[att.stage] = att;
      }
      setAttemptsByStage(map);
      const stageDrafts = resolveStageDraftMap(map);
      setDraftsByStage(stageDrafts);
      const hasSavedFull = hasSavedFullEssayContent(map.full);
      setFullDraftManuallyEdited(hasSavedFull);

      // 預設打開最近編輯且在目前模式容許的階段（初中自學只開 unpack / paragraph）
      const urlMode =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("mode")
          : null;
      const directTargetStage: EssayStage =
        essayMode === "s3-bridge" ? "paragraph" : "full";
      const latest = payload.attempts.find((att) => isStageAllowedInMode(att.stage, essayMode));
      const shouldStartDirect =
        urlMode === "direct" ||
        (latest?.stage === directTargetStage && !map.unpack && !map.outline);
      const initialStage: EssayStage = shouldStartDirect
        ? directTargetStage
        : latest?.stage ?? "unpack";
      setAnswerMode(shouldStartDirect ? "direct" : "staged");
      setActiveStage(initialStage);

      const isJuniorPayload = payload.prompt.stage === "junior" || essayMode === "s3-bridge";
      const initialAttempt = map[initialStage];
      let nextDraft: EssayDraft =
        initialAttempt && Object.keys(initialAttempt.draft).length > 0
          ? initialAttempt.draft
          : defaultDraftForStage(initialStage, isJuniorPayload);

      if (initialStage === "full" && !hasSavedFull) {
        const transfer = buildFullEssayDraftFromStages({
          unpack: stageDrafts.unpack,
          outline: stageDrafts.outline,
          paragraph: stageDrafts.paragraph,
        });
        if (transfer.text) {
          nextDraft = { ...nextDraft, fullEssayText: transfer.text };
          setTransferBanner({
            sourceStages: transfer.sourceStages,
            paragraphCount: transfer.paragraphCount,
          });
        } else {
          setTransferBanner(null);
        }
      } else {
        setTransferBanner(null);
      }

      setTransferConfirmOpen(false);
      draftRef.current = nextDraft;
      setDraft(nextDraft);
      setTimedMode(initialAttempt?.timedMode ?? false);
      setElapsedSeconds(initialAttempt?.elapsedSeconds ?? 0);
      setSelectedSubmissionIdx(0);
      setError(null);
    },
    [essayMode],
  );

  const loadPrompt = useCallback(async (withSpinner = true) => {
    if (withSpinner) setLoading(true);
    try {
      const learnerId = getLearnerId();
      const payload = await api.get<PromptDetailPayload>(
        `/api/essay/prompts/${encodeURIComponent(promptId)}?learnerId=${encodeURIComponent(learnerId)}`,
      );
      applyInitialLoad(payload);
    } catch (caught) {
      setError(caught);
    } finally {
      setLoading(false);
    }
  }, [promptId, applyInitialLoad]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const learnerId = getLearnerId();
        const payload = await api.get<PromptDetailPayload>(
          `/api/essay/prompts/${encodeURIComponent(promptId)}?learnerId=${encodeURIComponent(learnerId)}`,
        );
        if (cancelled) return;
        applyInitialLoad(payload);
      } catch (caught) {
        if (!cancelled) setError(caught);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [promptId, applyInitialLoad]);

  // 45 分鐘計時器
  useEffect(() => {
    if (!timerRunning || activeStage !== "full") return;
    const interval = setInterval(() => {
      setElapsedSeconds((sec) => sec + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning, activeStage]);

  const activeAttempt = attemptsByStage[activeStage] ?? null;
  const submissions: EssaySubmission[] = activeAttempt?.submissions ?? [];
  const activeSubmission = submissions[selectedSubmissionIdx] ?? submissions[0] ?? null;
  const previousVersionSubmission = submissions[selectedSubmissionIdx + 1] ?? null;

  const ensureAttempt = useCallback(
    async (stage: EssayStage): Promise<EssayAttempt> => {
      const existing = attemptsByStage[stage];
      if (existing) return existing;
      const learnerId = getLearnerId();
      const res = await api.post<{ attempt: EssayAttempt }>("/api/essay/attempts", {
        promptId,
        stage,
        timedMode: stage === "full" ? timedMode : false,
        learnerId,
      });
      setAttemptsByStage((prev) => ({ ...prev, [stage]: res.attempt }));
      return res.attempt;
    },
    [attemptsByStage, promptId, timedMode],
  );

  const persistDraft = useCallback(
    async (nextDraft: EssayDraft, stage: EssayStage, options?: { silent?: boolean }) => {
      const silent = options?.silent ?? false;
      if (!silent) setSavingDraft(true);
      try {
        const attempt = await ensureAttempt(stage);
        const learnerId = getLearnerId();
        const res = await api.patch<{ attempt: EssayAttempt }>(
          `/api/essay/attempts/${encodeURIComponent(attempt.id)}`,
          {
            draft: nextDraft,
            timedMode: stage === "full" ? timedMode : false,
            elapsedSeconds: stage === "full" ? elapsedSeconds : 0,
            learnerId,
          },
        );
        setAttemptsByStage((prev) => ({ ...prev, [stage]: res.attempt }));
        if (stage === "full" && (nextDraft.fullEssayText ?? "").trim().length > 0) {
          setFullDraftManuallyEdited(true);
        }
        if (!silent) {
          setSaveNotice(`草稿已自動儲存（${new Date().toLocaleTimeString("zh-HK", { hour: "2-digit", minute: "2-digit" })}）`);
        }
      } catch {
        if (!silent) {
          setSaveNotice("草稿自動儲存暫時失敗，請稍後按「手動儲存草稿」。");
        }
      } finally {
        if (!silent) setSavingDraft(false);
      }
    },
    [ensureAttempt, timedMode, elapsedSeconds],
  );

  const scheduleAutosave = useCallback(
    (nextDraft: EssayDraft, stage: EssayStage) => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      autosaveTimer.current = setTimeout(() => {
        void persistDraft(nextDraft, stage);
      }, 2200);
    },
    [persistDraft],
  );

  useEffect(() => {
    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    };
  }, []);

  const updateDraft = (patch: Partial<EssayDraft>) => {
    const next = { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraft(next);
    setDraftsByStage((prev) => ({ ...prev, [activeStage]: next }));
    if (activeStage === "full") {
      setFullDraftManuallyEdited(true);
      setTransferConfirmOpen(false);
    }
    scheduleAutosave(next, activeStage);
  };

  const handleStageSwitch = (stage: EssayStage) => {
    if (!isStageAllowedInMode(stage, essayMode)) return;
    if (stage === activeStage) return;

    const currentDraftSnapshot = draftRef.current;
    const latestDraftsByStage: Partial<Record<EssayStage, EssayDraft>> = {
      ...draftsByStage,
      [activeStage]: currentDraftSnapshot,
    };
    setDraftsByStage(latestDraftsByStage);

    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
      void persistDraft(currentDraftSnapshot, activeStage, { silent: true });
    }

    setTimerRunning(false);
    setActiveStage(stage);
    setSubmitError(null);
    setSaveNotice(null);
    setPasteNotice(false);
    setSelectedSubmissionIdx(0);
    setTransferConfirmOpen(false);

    const existingAttempt = attemptsByStage[stage];
    let nextDraft: EssayDraft;
    if (stage === "full") {
      const existingFull = latestDraftsByStage.full ?? existingAttempt?.draft;
      if (!fullDraftManuallyEdited) {
        const transfer = buildFullEssayDraftFromStages({
          unpack: latestDraftsByStage.unpack ?? attemptsByStage.unpack?.draft,
          outline: latestDraftsByStage.outline ?? attemptsByStage.outline?.draft,
          paragraph: latestDraftsByStage.paragraph ?? attemptsByStage.paragraph?.draft,
        });
        if (transfer.text) {
          nextDraft = {
            ...(existingFull && Object.keys(existingFull).length > 0
              ? existingFull
              : defaultDraftForStage("full")),
            fullEssayText: transfer.text,
          };
          setTransferBanner({
            sourceStages: transfer.sourceStages,
            paragraphCount: transfer.paragraphCount,
          });
        } else {
          nextDraft =
            existingFull && Object.keys(existingFull).length > 0
              ? existingFull
              : defaultDraftForStage("full");
          setTransferBanner(null);
        }
      } else {
        nextDraft =
          existingFull && Object.keys(existingFull).length > 0
            ? existingFull
            : defaultDraftForStage("full");
        setTransferBanner(null);
      }
    } else {
      const existing = latestDraftsByStage[stage] ?? existingAttempt?.draft;
      const isJuniorCurrent = prompt?.stage === "junior" || essayMode === "s3-bridge";
      nextDraft =
        existing && Object.keys(existing).length > 0
          ? existing
          : defaultDraftForStage(stage, isJuniorCurrent);
      setTransferBanner(null);
    }

    draftRef.current = nextDraft;
    setDraft(nextDraft);
    setTimedMode(existingAttempt?.timedMode ?? false);
    setElapsedSeconds(existingAttempt?.elapsedSeconds ?? 0);
  };

  const handlePasteCheck = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = event.clipboardData.getData("text");
    if (countCharsClient(pasted) >= 400) {
      setPasteNotice(true);
      updateDraft({ largePasteDetected: true });
    }
  };

  const handleSubmitForFeedback = async () => {
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    setSubmitting(true);
    setSubmitError(null);
    setTimerRunning(false);
    try {
      const attempt = await ensureAttempt(activeStage);
      const learnerId = getLearnerId();
      let draftToSubmit = draftRef.current;
      if (activeStage === "paragraph") {
        const isJuniorParagraphMode = prompt?.stage === "junior" || essayMode === "s3-bridge";
        const allowedParagraphKinds: readonly EssayParagraphKind[] = isJuniorParagraphMode
          ? (["peel", "junior-short-4-7", "junior-structured-8-10", "empathy-writing"] as const)
          : (["intro", "peel", "rebuttal-comparison"] as const);
        const defaultParagraphKind: EssayParagraphKind = isJuniorParagraphMode
          ? "peel"
          : "rebuttal-comparison";
        const effectiveParagraphKind: EssayParagraphKind =
          draftToSubmit.paragraphKind && allowedParagraphKinds.includes(draftToSubmit.paragraphKind)
            ? draftToSubmit.paragraphKind
            : defaultParagraphKind;
        if (draftToSubmit.paragraphKind !== effectiveParagraphKind) {
          draftToSubmit = { ...draftToSubmit, paragraphKind: effectiveParagraphKind };
          draftRef.current = draftToSubmit;
          setDraft(draftToSubmit);
        }
      }
      const res = await api.post<{ submission: EssaySubmission; attempt: EssayAttempt }>(
        `/api/essay/attempts/${encodeURIComponent(attempt.id)}/feedback`,
        {
          draft: draftToSubmit,
          timedMode: activeStage === "full" ? timedMode : false,
          elapsedSeconds: activeStage === "full" ? elapsedSeconds : 0,
          learnerId,
        },
      );
      setAttemptsByStage((prev) => ({ ...prev, [activeStage]: res.attempt }));
      setDraftsByStage((prev) => ({ ...prev, [activeStage]: draftRef.current }));
      if (activeStage === "full") {
        setFullDraftManuallyEdited(true);
        setTransferConfirmOpen(false);
      }
      setSelectedSubmissionIdx(0);
      setSaveNotice("已提交並完成形成性診斷。");
      setTimeout(() => {
        feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } catch (caught) {
      setSubmitError(caught);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleMcqScaffold = async () => {
    if (mcqOpen) {
      setMcqOpen(false);
      return;
    }
    setMcqOpen(true);
    if (mcqPack || mcqLoading) return;
    setMcqLoading(true);
    setMcqError(null);
    try {
      const learnerId = getLearnerId();
      const res = await api.get<{ mcqPack: EssayStageMcqPack }>(
        `/api/essay/prompts/${encodeURIComponent(promptId)}/stage-mcq?learnerId=${encodeURIComponent(learnerId)}`,
      );
      setMcqPack(res.mcqPack);
    } catch (caught) {
      setMcqError(caught instanceof Error ? caught.message : "未能載入審題 MCQ 引導");
    } finally {
      setMcqLoading(false);
    }
  };

  const handleSelectMcqOption = (
    fieldKey: EssayStageMcqFieldKey,
    multiSelect: boolean,
    option: EssayStageMcqOption,
  ) => {
    setMcqExplanations((prev) => ({
      ...prev,
      [fieldKey]: { kind: option.kind, explanation: option.explanation },
    }));

    if (option.kind === "pitfall") {
      setSelectedMcqIds((prev) => ({ ...prev, [fieldKey]: [option.id] }));
      return;
    }

    const currentIds = selectedMcqIds[fieldKey] ?? [];
    const nextIds = multiSelect
      ? currentIds.includes(option.id)
        ? currentIds.filter((id) => id !== option.id)
        : [...currentIds.filter((id) => !id.includes("trap")), option.id]
      : [option.id];
    setSelectedMcqIds((prev) => ({ ...prev, [fieldKey]: nextIds }));

    if (!option.insertText) return;
    if (fieldKey === "outlineAngles") {
      if (multiSelect && currentIds.includes(option.id)) return;
      const currentPoints = [...(draft.outlinePoints ?? DEFAULT_OUTLINE_POINTS)];
      const emptyIdx = currentPoints.findIndex((p) => !p.claim.trim());
      if (emptyIdx >= 0) {
        currentPoints[emptyIdx] = { ...currentPoints[emptyIdx], claim: option.insertText };
      } else if (currentPoints.length < 6) {
        currentPoints.push({
          side: option.id.includes("other") || option.id.includes("ext") ? "con" : "pro",
          claim: option.insertText,
          evidence: "",
          comparisonNote: "",
        });
      }
      updateDraft({ outlinePoints: currentPoints });
      return;
    }

    if (fieldKey === "otherFactorsPlanned") {
      const existingText = (draft.otherFactorsPlanned ?? "").trim();
      if (!existingText) {
        updateDraft({ otherFactorsPlanned: option.insertText });
      } else if (!existingText.includes(option.insertText)) {
        updateDraft({ otherFactorsPlanned: `${existingText}\n${option.insertText}` });
      }
      return;
    }

    updateDraft({ [fieldKey]: option.insertText } as Partial<EssayDraft>);
  };

  const renderMcqHelper = (fieldKey: EssayStageMcqFieldKey) => {
    if (!mcqOpen || !mcqPack) return null;
    const item = mcqPack.items.find((entry) => entry.fieldKey === fieldKey);
    if (!item) return null;
    const pickedIds = selectedMcqIds[fieldKey] ?? [];
    const activeNote = mcqExplanations[fieldKey];

    return (
      <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-2.5 text-xs space-y-2">
        <p className="font-semibold text-indigo-950">🎯 {item.question}</p>
        <div className="flex flex-wrap gap-1.5">
          {item.options.map((opt) => {
            const selected = pickedIds.includes(opt.id);
            const isPitfallPicked = selected && opt.kind === "pitfall";
            return (
              <button
                key={opt.id}
                type="button"
                className={`rounded-lg border px-2.5 py-1.5 text-left transition cursor-pointer ${
                  isPitfallPicked
                    ? "border-amber-400 bg-amber-100 text-amber-950"
                    : selected
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-indigo-200 bg-white text-slate-800 hover:bg-indigo-100/70"
                }`}
                onClick={() => handleSelectMcqOption(fieldKey, item.multiSelect, opt)}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        {activeNote ? (
          <p
            className={`rounded px-2.5 py-1.5 ${
              activeNote.kind === "pitfall"
                ? "bg-amber-100/80 text-amber-950"
                : "bg-emerald-100/80 text-emerald-950"
            }`}
          >
            {activeNote.kind === "pitfall" ? "⚠️ " : "✓ "}
            {activeNote.explanation}
          </p>
        ) : null}
      </div>
    );
  };

  const availableTransfer = useMemo(
    () =>
      buildFullEssayDraftFromStages({
        unpack: draftsByStage.unpack ?? attemptsByStage.unpack?.draft,
        outline: draftsByStage.outline ?? attemptsByStage.outline?.draft,
        paragraph: draftsByStage.paragraph ?? attemptsByStage.paragraph?.draft,
      }),
    [draftsByStage, attemptsByStage],
  );

  const liveCharCount = useMemo(() => {
    if (activeStage === "full") return countCharsClient(draft.fullEssayText ?? "");
    if (activeStage === "paragraph") return countCharsClient(draft.paragraphText ?? "");
    if (activeStage === "outline") {
      const parts = [
        draft.thesis ?? "",
        ...(draft.outlinePoints ?? []).flatMap((p) => [p.claim, p.evidence, p.comparisonNote]),
        draft.periodCoverageNote ?? "",
      ];
      return countCharsClient(parts.join(" "));
    }
    return countCharsClient(
      [
        draft.commandWord,
        draft.timeSpanCheck,
        draft.keyTermsDefinition,
        draft.stance,
        draft.yardstick,
        draft.otherFactorsPlanned,
      ]
        .filter(Boolean)
        .join(" "),
    );
  }, [activeStage, draft]);

  if (error) return <ErrorNotice error={error} onRetry={() => void loadPrompt()} />;
  if (loading || !prompt) return <Loading label="正在載入論述自學工作台…" />;

  const tutorHref = `/tutor?from=essay&topicId=${encodeURIComponent(
    prompt.topicIds[0] ?? "",
  )}&essayTitle=${encodeURIComponent(prompt.title)}&returnTo=${encodeURIComponent(
    `/essay/${prompt.id}`,
  )}`;

  const remainingExamSeconds = Math.max(0, EXAM_SECONDS - elapsedSeconds);

  return (
    <div className="flex flex-col gap-5">
      {/* 頁首題目區 */}
      <section className="card flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/essay" className="btn text-xs">
            ← 返回論述題庫
          </Link>
          <div className="flex flex-wrap gap-2">
            <Link href={tutorHref} className="btn text-xs">
              🏛️ 問學伴查史實（不代寫）
            </Link>
            <Link href="/records?tab=essay" className="btn text-xs">
              📄 我的論述記錄
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="badge">
            {prompt.stage === "junior" || essayMode === "s3-bridge"
              ? "初中論述自學"
              : "論述自學"}
          </span>
          {prompt.topicIds.map((topicId) => (
            <span key={topicId} className="badge">
              {ALL_TOPIC_MAP.get(topicId) ?? topicId}
            </span>
          ))}
          <span className="badge badge-accent">{ESSAY_TYPE_LABELS[prompt.essayType]}</span>
          {prompt.timeSpan ? <span className="badge">指定時期：{prompt.timeSpan}</span> : null}
          {staffPreview ? <span className="badge badge-warning">教職員測試模式</span> : null}
        </div>

        <h1 className="page-title">{prompt.title}</h1>
        <div
          className="p-3 rounded-lg text-base font-medium leading-relaxed"
          style={{ background: "var(--accent-soft)" }}
        >
          {prompt.promptText}
        </div>

        {/* 可摺疊：審題提示與高分比較準則錦囊 */}
        <div className="border-t pt-2" style={{ borderColor: "var(--border)" }}>
          <button
            type="button"
            className="text-xs font-semibold underline"
            onClick={() => setHintsOpen((open) => !open)}
          >
            {hintsOpen ? "▾ 收起審題提示與比較錦囊" : "▸ 審題提示與比較錦囊"}
          </button>

          {hintsOpen ? (
            <div className="mt-3 grid gap-3 md:grid-cols-2 text-xs">
              <div className="p-3 rounded-lg border space-y-1.5" style={{ borderColor: "var(--border)" }}>
                <p className="font-semibold">🧭 審題方向（只提供思考切入點，不含答案）</p>
                {prompt.studentHints.timeSpanHint ? (
                  <p>
                    <strong>時段提示：</strong>
                    {prompt.studentHints.timeSpanHint}
                  </p>
                ) : null}
                {prompt.studentHints.keyConcepts.length > 0 ? (
                  <p>
                    <strong>關鍵概念：</strong>
                    {prompt.studentHints.keyConcepts.join("、")}
                  </p>
                ) : null}
                {prompt.studentHints.thinkingAngles.length > 0 ? (
                  <ul className="list-disc pl-4 space-y-1">
                    {prompt.studentHints.thinkingAngles.map((angle) => (
                      <li key={angle}>{angle}</li>
                    ))}
                  </ul>
                ) : null}
                {prompt.studentHints.comparisonTip ? (
                  <p className="text-amber-800">
                    <strong>奪分提醒：</strong>
                    {prompt.studentHints.comparisonTip}
                  </p>
                ) : null}

                {prompt.stage !== "junior" &&
                  essayMode !== "s3-bridge" &&
                  prompt.topicIds
                    .map((id) =>
                      getScopedDseHotspotTip(
                        id,
                        [prompt.title, prompt.promptText, prompt.timeSpan ?? ""].join(" "),
                      ),
                    )
                    .filter((tip): tip is NonNullable<typeof tip> => tip !== null)
                    .slice(0, 1)
                    .map((tip) => (
                      <div
                        key={tip.topicId}
                        className="mt-2 rounded border border-indigo-200 bg-indigo-50/70 p-2 text-indigo-950 space-y-1"
                      >
                        <p className="font-semibold">🎯 DSE 命題趨勢盲點提醒</p>
                        <p>常考角度：{tip.frequentAngles.join("、")}</p>
                        <p className="text-indigo-800">
                          留意易漏角度：{tip.overlookedAngles.join("、")}
                        </p>
                      </div>
                    ))}
              </div>

              {prompt.sampleDiagnosis ? (
                <div className="p-3 rounded-lg border border-rose-200 bg-rose-50/60 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-rose-950">
                      🩺 由你做閱卷員：{prompt.sampleDiagnosis.label}（{prompt.sampleDiagnosis.bandLabel}）
                    </p>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setShowDiagnosisAnswer((prev) => !prev)}
                    >
                      {showDiagnosisAnswer ? "收起破綻解析" : "先自查破綻，再核對評鑑"}
                    </button>
                  </div>
                  <p className="whitespace-pre-line text-slate-800 bg-white/80 p-2 rounded border border-rose-100">
                    {prompt.sampleDiagnosis.excerpt}
                  </p>
                  {showDiagnosisAnswer ? (
                    <div className="space-y-1 text-rose-950">
                      <ul className="list-disc pl-4 space-y-0.5">
                        {prompt.sampleDiagnosis.flaws.map((flaw, idx) => (
                          <li key={idx}>{flaw}</li>
                        ))}
                      </ul>
                      <p className="font-medium text-emerald-900">
                        ✨ 升級方向：{prompt.sampleDiagnosis.upgradeKey}
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="p-3 rounded-lg border space-y-1.5" style={{ borderColor: "var(--border)" }}>
                <p className="font-semibold">
                  {prompt.stage === "junior" || essayMode === "s3-bridge"
                    ? "⚖️ 論述比較準則錦囊"
                    : "⚖️ DSE Level 5 比較準則錦囊"}
                </p>
                <ul className="space-y-1.5">
                  {ESSAY_COMPARISON_TOOLKIT.map((item) => (
                    <li key={item.id}>
                      <strong>{item.title}：</strong>
                      <span className="text-gray-600">{item.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
        </div>

        {essayMode !== "s3-bridge" ? (
          <EssayRubricPanel
            activeEssayType={prompt.essayType}
            isJunior={prompt.stage === "junior"}
          />
        ) : null}
      </section>

      {essayMode === "s3-bridge" ? (
        <Notice tone="info">
          🌱 初中論述自學模式：開放「審題」與「單段 PEEL」。
        </Notice>
      ) : null}

      {/* 作答模式切換：直接作答 vs 分階段引導 */}
      {(() => {
        const visibleStages: readonly EssayStage[] = essayMode === "s3-bridge" ? ESSAY_BRIDGE_STAGES : ESSAY_STAGES;
        const directTargetStage: EssayStage = essayMode === "s3-bridge" ? "paragraph" : "full";
        const switchToMode = (nextMode: "direct" | "staged") => {
          setAnswerMode(nextMode);
          if (nextMode === "direct") {
            handleStageSwitch(directTargetStage);
          } else if (activeStage === directTargetStage && !attemptsByStage[directTargetStage]) {
            handleStageSwitch("unpack");
          }
        };

        return (
          <div className="space-y-3">
            <div className="card flex flex-wrap items-center justify-between gap-3 py-3">
              <p className="text-sm font-bold text-slate-900">作答方式</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={`chip ${answerMode === "direct" ? "chip--selected" : ""}`}
                  onClick={() => switchToMode("direct")}
                >
                  📝 直接作答
                </button>
                <button
                  type="button"
                  className={`chip ${answerMode === "staged" ? "chip--selected" : ""}`}
                  onClick={() => switchToMode("staged")}
                >
                  🧭 分階段引導
                </button>
              </div>
            </div>

            {answerMode === "staged" ? (
              <nav
                className={`grid gap-2 ${visibleStages.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-4"}`}
                aria-label="選擇論述自學階段"
              >
                {visibleStages.map((stage) => {
                  const att = attemptsByStage[stage];
                  const done = att?.status === "submitted" || att?.status === "revised";
                  const active = activeStage === stage;
                  const label =
                    essayMode === "s3-bridge"
                      ? stage === "unpack"
                        ? "1. 審題思考"
                        : "2. 撰寫單段 (PEEL)"
                      : stage === "unpack"
                        ? "1. 審題拆解"
                        : stage === "outline"
                          ? "2. 論綱與史實"
                          : stage === "paragraph"
                            ? "3. 單段精練"
                            : "4. 完整論述";
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => handleStageSwitch(stage)}
                      className={`card text-left transition cursor-pointer ${
                        active ? "ring-2 ring-blue-600" : ""
                      }`}
                      style={{
                        padding: "0.75rem",
                        borderColor: active ? "var(--accent)" : "var(--border)",
                      }}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold">{label}</span>
                        {done ? (
                          <span className="badge badge-success">
                            {att?.status === "revised" ? "已修訂" : "已完成"}
                          </span>
                        ) : att && att.wordCount > 0 ? (
                          <span className="badge badge-warning">草稿中</span>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </nav>
            ) : null}
          </div>
        );
      })()}

      {/* 作答編輯區 */}
      <section ref={editorRef} className="card flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold">{ESSAY_STAGE_LABELS[activeStage]}</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {activeStage === "full"
                ? prompt.stage === "junior"
                  ? `目前約 ${liveCharCount} 字（建議寫出清晰立場、具體史實與分段說明）`
                  : `達 ${ESSAY_FULL_ESTIMATE_MIN_CHARS} 字以上會提供參考估算等級區間（目前約 ${liveCharCount} 字）。`
                : `目前約 ${liveCharCount} 字`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {saveNotice ? <span className="text-gray-500">{saveNotice}</span> : null}
            <button
              type="button"
              className="btn"
              disabled={savingDraft}
              onClick={() => void persistDraft(draft, activeStage)}
            >
              {savingDraft ? "儲存中…" : "手動儲存草稿"}
            </button>
          </div>
        </div>

        {/* 跨階段重點對照小抄：讓學生在撰寫下階時不必反覆切回前頁 */}
        {(() => {
          if (activeStage === "unpack") return null;
          const unpackDraft = draftsByStage.unpack ?? attemptsByStage.unpack?.draft;
          const outlineDraft =
            activeStage === "paragraph" || activeStage === "full"
              ? draftsByStage.outline ?? attemptsByStage.outline?.draft
              : undefined;
          const carryItems: { label: string; text: string }[] = [];
          if (unpackDraft?.commandWord?.trim()) {
            carryItems.push({ label: "審題焦點", text: unpackDraft.commandWord.trim() });
          }
          if (unpackDraft?.stance?.trim()) {
            carryItems.push({ label: "中心立場", text: unpackDraft.stance.trim() });
          }
          if (unpackDraft?.yardstick?.trim()) {
            carryItems.push({ label: "比較準則", text: unpackDraft.yardstick.trim() });
          }
          if (unpackDraft?.otherFactorsPlanned?.trim()) {
            carryItems.push({ label: "史實／對照例子", text: unpackDraft.otherFactorsPlanned.trim() });
          }
          if (outlineDraft?.thesis?.trim()) {
            carryItems.push({ label: "論綱立場句", text: outlineDraft.thesis.trim() });
          }
          const outlineClaims = (outlineDraft?.outlinePoints ?? [])
            .map((p) => p.claim.trim())
            .filter(Boolean);
          if (outlineClaims.length > 0) {
            carryItems.push({ label: "各段主題句", text: outlineClaims.join("；") });
          }
          if (carryItems.length === 0) return null;
          return (
            <details className="rounded-lg border border-blue-200 bg-blue-50/50 px-3 py-2 text-xs">
              <summary className="cursor-pointer font-semibold text-blue-900">
                📌 前階段重點（{carryItems.length} 項）
              </summary>
              <dl className="mt-2 space-y-1.5 text-slate-700">
                {carryItems.map((item) => (
                  <div key={item.label}>
                    <dt className="inline font-semibold text-slate-900">{item.label}：</dt>
                    <dd className="inline">{item.text}</dd>
                  </div>
                ))}
              </dl>
            </details>
          );
        })()}

        {/* 分階段 MCQ 引導切換列（僅於審題及大綱階段顯示） */}
        {activeStage === "unpack" || activeStage === "outline" ? (
          <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-indigo-950">
                {activeStage === "unpack" ? "🎯 審題選擇題引導" : "🎯 大綱選擇題引導"}
              </p>
              <button
                type="button"
                className="btn btn-sm"
                disabled={mcqLoading}
                onClick={() => void toggleMcqScaffold()}
              >
                {mcqLoading ? "載入中…" : mcqOpen ? "收起引導" : "開啟引導"}
              </button>
            </div>
            {mcqError ? <p className="text-red-700">{mcqError}</p> : null}
          </div>
        ) : null}

        {/* 階段一：審題拆解（初中簡化為 3 個淺白欄位；高中保留 6 欄完整檢核） */}
        {activeStage === "unpack" ? (
          essayMode === "s3-bridge" ? (
            <div className="grid gap-3">
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">1. 關鍵字與時期</span>
                {renderMcqHelper("commandWord")}
                {renderMcqHelper("timeSpanCheck")}
                <input
                  className="input"
                  placeholder="例：1970年代香港改革如何改善市民生活"
                  value={draft.commandWord ?? ""}
                  onChange={(e) => updateDraft({ commandWord: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">2. 我的立場</span>
                {renderMcqHelper("stance")}
                <input
                  className="input"
                  placeholder="例：很大程度上改善了生活，但仍有不足"
                  value={draft.stance ?? ""}
                  onChange={(e) => updateDraft({ stance: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">3. 兩個歷史例子或對照</span>
                {renderMcqHelper("otherFactorsPlanned")}
                <textarea
                  className="input min-h-[76px]"
                  placeholder="例：十年建屋計劃、ICAC、政治改革有限…"
                  value={draft.otherFactorsPlanned ?? ""}
                  onChange={(e) => updateDraft({ otherFactorsPlanned: e.target.value })}
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">1. 題目問法</span>
                {renderMcqHelper("commandWord")}
                <input
                  className="input"
                  placeholder="例：是否同意／多大程度上是分水嶺"
                  value={draft.commandWord ?? ""}
                  onChange={(e) => updateDraft({ commandWord: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">2. 時間範圍與分期</span>
                {renderMcqHelper("timeSpanCheck")}
                <input
                  className="input"
                  placeholder="例：1946–1997（戰後初期、70年代、80–97年）"
                  value={draft.timeSpanCheck ?? ""}
                  onChange={(e) => updateDraft({ timeSpanCheck: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm md:col-span-2">
                <span className="font-semibold">3. 關鍵詞與範圍</span>
                {renderMcqHelper("keyTermsDefinition")}
                <textarea
                  className="input min-h-[76px]"
                  placeholder="簡述核心詞義及題目焦點…"
                  value={draft.keyTermsDefinition ?? ""}
                  onChange={(e) => updateDraft({ keyTermsDefinition: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">4. 中心立場</span>
                {renderMcqHelper("stance")}
                <input
                  className="input"
                  placeholder="例：大程度上同意／小程度上同意"
                  value={draft.stance ?? ""}
                  onChange={(e) => updateDraft({ stance: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <span className="font-semibold">5. 比較準則</span>
                {renderMcqHelper("yardstick")}
                <input
                  className="input"
                  placeholder="例：先決條件 vs. 輔助條件／影響時長"
                  value={draft.yardstick ?? ""}
                  onChange={(e) => updateDraft({ yardstick: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-1.5 text-sm md:col-span-2">
                <span className="font-semibold">6. 對照面向／其他因素</span>
                {renderMcqHelper("otherFactorsPlanned")}
                <textarea
                  className="input min-h-[76px]"
                  placeholder="列出要比較的其他因素、延續面或不同國家…"
                  value={draft.otherFactorsPlanned ?? ""}
                  onChange={(e) => updateDraft({ otherFactorsPlanned: e.target.value })}
                />
              </div>
            </div>
          )
        ) : null}

        {/* 階段二：論綱與史實配對 */}
        {activeStage === "outline" ? (
          <div className="flex flex-col gap-4">
            {renderMcqHelper("outlineAngles")}
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-semibold">中心立場句與比較準則</span>
              <textarea
                className="input min-h-[70px]"
                placeholder="寫出立場、涵蓋時期及比較準則"
                value={draft.thesis ?? ""}
                onChange={(e) => updateDraft({ thesis: e.target.value })}
              />
            </label>

            <EssayParagraphGuidePanel
              mode="thinking"
              kind="peel"
              availableKinds={
                prompt.stage === "junior" || essayMode === "s3-bridge"
                  ? (["peel", "junior-short-4-7", "junior-structured-8-10"] as const)
                  : (["peel", "rebuttal-comparison"] as const)
              }
            />

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">論點卡（按 PEEL 思考）</span>
                <button
                  type="button"
                  className="btn text-xs"
                  onClick={() => {
                    const current = draft.outlinePoints ?? [];
                    if (current.length >= 8) return;
                    updateDraft({
                      outlinePoints: [
                        ...current,
                        { side: "con", claim: "", evidence: "", comparisonNote: "" },
                      ],
                    });
                  }}
                >
                  ＋ 新增論點卡
                </button>
              </div>

              {(draft.outlinePoints ?? DEFAULT_OUTLINE_POINTS).map((point, index) => (
                <div
                  key={index}
                  className="p-3 rounded-lg border flex flex-col gap-2"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold">論點 {index + 1}</span>
                      <select
                        className="input text-xs py-1"
                        value={point.side}
                        onChange={(e) => {
                          const list = [...(draft.outlinePoints ?? DEFAULT_OUTLINE_POINTS)];
                          list[index] = {
                            ...list[index],
                            side: e.target.value as EssayOutlinePoint["side"],
                          };
                          updateDraft({ outlinePoints: list });
                        }}
                      >
                        <option value="pro">正方／核心論點</option>
                        <option value="con">反方／其他因素／延續面</option>
                        <option value="dimension">多面向論點（政治／經濟／軍事／外交）</option>
                      </select>
                    </div>
                    {(draft.outlinePoints ?? []).length > 2 ? (
                      <button
                        type="button"
                        className="text-xs text-red-600 underline"
                        onClick={() => {
                          const list = (draft.outlinePoints ?? []).filter((_, idx) => idx !== index);
                          updateDraft({ outlinePoints: list });
                        }}
                      >
                        移除
                      </button>
                    ) : null}
                  </div>
                  <input
                    className="input text-sm"
                    placeholder="P 主題句（清楚扣題）"
                    value={point.claim}
                    onChange={(e) => {
                      const list = [...(draft.outlinePoints ?? DEFAULT_OUTLINE_POINTS)];
                      list[index] = { ...list[index], claim: e.target.value };
                      updateDraft({ outlinePoints: list });
                    }}
                  />
                  <textarea
                    className="input text-sm min-h-[64px]"
                    placeholder="E1 具體史實（人名、條約、政策、年份）"
                    value={point.evidence}
                    onChange={(e) => {
                      const list = [...(draft.outlinePoints ?? DEFAULT_OUTLINE_POINTS)];
                      list[index] = { ...list[index], evidence: e.target.value };
                      updateDraft({ outlinePoints: list });
                    }}
                  />
                  <input
                    className="input text-sm"
                    placeholder="E2 推論＋L 扣題（這史實證明甚麼／為何較重要）"
                    value={point.comparisonNote}
                    onChange={(e) => {
                      const list = [...(draft.outlinePoints ?? DEFAULT_OUTLINE_POINTS)];
                      list[index] = { ...list[index], comparisonNote: e.target.value };
                      updateDraft({ outlinePoints: list });
                    }}
                  />
                </div>
              ))}
            </div>

            <label className="flex flex-col gap-1 text-sm">
              <span className="font-semibold">時段覆蓋自檢</span>
              <input
                className="input"
                placeholder="已覆蓋哪些時期？尚欠哪段時期？"
                value={draft.periodCoverageNote ?? ""}
                onChange={(e) => updateDraft({ periodCoverageNote: e.target.value })}
              />
            </label>
          </div>
        ) : null}

        {/* 階段三：單段精練 */}
        {activeStage === "paragraph" ? (() => {
          const isJuniorParagraphMode = prompt.stage === "junior" || essayMode === "s3-bridge";
          const allowedParagraphKinds: readonly EssayParagraphKind[] = isJuniorParagraphMode
            ? (["peel", "junior-short-4-7", "junior-structured-8-10", "empathy-writing"] as const)
            : (["intro", "peel", "rebuttal-comparison"] as const);
          const defaultParagraphKind: EssayParagraphKind = isJuniorParagraphMode
            ? "peel"
            : "rebuttal-comparison";
          const activeParagraphKind: EssayParagraphKind =
            draft.paragraphKind && allowedParagraphKinds.includes(draft.paragraphKind)
              ? draft.paragraphKind
              : defaultParagraphKind;

          return (
            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-semibold">段落類型</span>
                <select
                  className="input"
                  value={activeParagraphKind}
                  onChange={(e) =>
                    updateDraft({ paragraphKind: e.target.value as EssayParagraphKind })
                  }
                >
                  {allowedParagraphKinds.map((kind) => (
                    <option key={kind} value={kind}>
                      {ESSAY_PARAGRAPH_KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
              </label>

              <EssayParagraphGuidePanel
                mode="workbench"
                kind={activeParagraphKind}
                currentParagraphText={draft.paragraphText ?? ""}
                onInsertSnippet={(snippet) => {
                  const current = draft.paragraphText ?? "";
                  const nextText = (current ? `${current}${snippet}` : snippet)
                    .slice(0, 3000)
                    .trimEnd();
                  updateDraft({
                    paragraphKind: activeParagraphKind,
                    paragraphText: nextText,
                  });
                }}
                onApplyComposedText={(composed, applyMode) => {
                  const current = (draft.paragraphText ?? "").trim();
                  const nextText =
                    applyMode === "append" && current
                      ? `${current}\n\n${composed}`.slice(0, 3000).trimEnd()
                      : composed.slice(0, 3000).trimEnd();
                  updateDraft({
                    paragraphKind: activeParagraphKind,
                    paragraphText: nextText,
                  });
                }}
              />

              <label className="flex flex-col gap-1 text-sm">
                <span className="font-semibold">撰寫單段（PEEL）</span>
                <textarea
                  className="input leading-relaxed"
                  style={{ minHeight: "clamp(16rem, 35vh, 24rem)", resize: "vertical" }}
                  placeholder="請以香港繁體中文撰寫單一段落…"
                  value={draft.paragraphText ?? ""}
                  onChange={(e) => updateDraft({ paragraphText: e.target.value })}
                  onPaste={handlePasteCheck}
                />
              </label>
              <HandwritingPhotoUploader
                contextHint="essay"
                onTranscribed={(text) => {
                  const current = (draft.paragraphText ?? "").trim();
                  updateDraft({ paragraphText: current ? `${current}\n\n${text}` : text });
                }}
              />
              <details className="rounded-lg border p-3 text-xs" style={{ borderColor: "var(--border)" }}>
                <summary className="cursor-pointer font-semibold">
                  🧰 論述常用詞彙與句式工具箱（點擊句式插入草稿）
                </summary>
                <div className="mt-2 space-y-2.5">
                  {ESSAY_VOCAB_TOOLBOX.map((group) => (
                    <div key={group.id} className="space-y-1">
                      <p className="font-semibold text-slate-800">{group.category}</p>
                      <p className="text-slate-500">{group.historyTermsHint}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {group.connectors.map((conn) => (
                          <button
                            key={conn}
                            type="button"
                            className="rounded border px-2 py-1 text-left hover:bg-slate-50"
                            style={{ borderColor: "var(--border)" }}
                            onClick={() => {
                              const current = draft.paragraphText ?? "";
                              updateDraft({
                                paragraphText: current ? `${current}${conn}` : conn,
                              });
                            }}
                          >
                            ＋ {conn}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          );
        })() : null}

        {/* 階段四：限時完整論述 */}
        {activeStage === "full" ? (
          <div className="flex flex-col gap-3">
            <div
              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg border text-xs"
              style={{ borderColor: "var(--border)" }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={timedMode}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setTimedMode(next);
                      if (!next) setTimerRunning(false);
                    }}
                  />
                  {prompt.stage === "junior" ? "啟用模擬計時" : "啟用 DSE 45 分鐘模擬計時"}
                </label>
                {timedMode ? (
                  <>
                    <span className="badge badge-accent font-mono">
                      剩餘：{formatTimer(remainingExamSeconds)}（已用 {formatTimer(elapsedSeconds)}）
                    </span>
                    <button
                      type="button"
                      className="btn text-xs"
                      onClick={() => setTimerRunning((run) => !run)}
                    >
                      {timerRunning ? "暫停計時" : "開始計時"}
                    </button>
                    <button
                      type="button"
                      className="btn text-xs"
                      onClick={() => {
                        setTimerRunning(false);
                        setElapsedSeconds(0);
                      }}
                    >
                      重設
                    </button>
                  </>
                ) : null}
              </div>
              <span
                className={`badge ${
                  prompt.stage === "junior" || liveCharCount >= ESSAY_FULL_ESTIMATE_MIN_CHARS
                    ? "badge-success"
                    : "badge-warning"
                }`}
              >
                目前字數：{liveCharCount} 字
                {prompt.stage === "junior"
                  ? ""
                  : liveCharCount < ESSAY_FULL_ESTIMATE_MIN_CHARS
                    ? `（達 ${ESSAY_FULL_ESTIMATE_MIN_CHARS} 字可啟動參考估算等級區間）`
                    : "（已達估算門檻）"}
              </span>
            </div>

            {availableTransfer.paragraphCount > 0 ? (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-3 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    {transferBanner ? (
                      <p className="font-semibold text-indigo-950">
                        ✨ 已自動將前階內容（
                        {transferBanner.sourceStages
                          .map((s) => ESSAY_STAGE_SHORT_LABELS[s])
                          .join("、")}
                        ）轉移並分為 {transferBanner.paragraphCount} 段至下方作答框，你可直接潤飾、銜接並補寫結語。
                      </p>
                    ) : (
                      <p className="font-medium text-indigo-950">
                        📋 前面階段已備妥 {availableTransfer.paragraphCount} 段草稿內容（
                        {availableTransfer.sourceStages
                          .map((s) => ESSAY_STAGE_SHORT_LABELS[s])
                          .join("、")}
                        ），可匯入並分段至下方作答框。
                      </p>
                    )}
                  </div>
                  {(draft.fullEssayText ?? "").trim() !== availableTransfer.text.trim() ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        const currentText = (draft.fullEssayText ?? "").trim();
                        if (!currentText) {
                          updateDraft({ fullEssayText: availableTransfer.text });
                          setTransferBanner({
                            sourceStages: availableTransfer.sourceStages,
                            paragraphCount: availableTransfer.paragraphCount,
                          });
                          setTransferConfirmOpen(false);
                        } else {
                          setTransferConfirmOpen((open) => !open);
                        }
                      }}
                    >
                      ↻ 從前階匯入並分段
                    </button>
                  ) : null}
                </div>
                {transferConfirmOpen ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-indigo-200 bg-white p-2">
                    <span className="text-slate-700">
                      下方作答框已有內容，請選擇如何匯入前階分段草稿：
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          updateDraft({ fullEssayText: availableTransfer.text });
                          setTransferBanner({
                            sourceStages: availableTransfer.sourceStages,
                            paragraphCount: availableTransfer.paragraphCount,
                          });
                          setTransferConfirmOpen(false);
                        }}
                      >
                        覆蓋並重新分段
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          const current = (draft.fullEssayText ?? "").trim();
                          const combined = current
                            ? `${current}\n\n${availableTransfer.text}`.slice(0, 12000).trimEnd()
                            : availableTransfer.text;
                          updateDraft({ fullEssayText: combined });
                          setTransferBanner({
                            sourceStages: availableTransfer.sourceStages,
                            paragraphCount: availableTransfer.paragraphCount,
                          });
                          setTransferConfirmOpen(false);
                        }}
                      >
                        附加於文末
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setTransferConfirmOpen(false)}
                      >
                        取消
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <textarea
              className="input leading-relaxed text-sm"
              style={{ minHeight: "clamp(24rem, 60vh, 38rem)", resize: "vertical" }}
              aria-label="完整論述作答"
              placeholder={
                prompt.stage === "junior"
                  ? "請以香港繁體中文撰寫初中論述或歷史代入寫作（建議包含清晰立場、具體史實舉例與段落組織）…"
                  : "請以香港繁體中文撰寫完整 DSE 論述（建議分段包含：引言立論、正方論點、反方／其他因素＋相對重要性比較、簡明結語）…"
              }
              value={draft.fullEssayText ?? ""}
              onChange={(e) => updateDraft({ fullEssayText: e.target.value })}
              onPaste={handlePasteCheck}
            />
            <HandwritingPhotoUploader
              contextHint="essay"
              onTranscribed={(text) => {
                const current = (draft.fullEssayText ?? "").trim();
                updateDraft({ fullEssayText: current ? `${current}\n\n${text}` : text });
              }}
            />
            <details className="rounded-lg border p-3 text-xs" style={{ borderColor: "var(--border)" }}>
              <summary className="cursor-pointer font-semibold">
                🧰 論述常用詞彙與句式工具箱（點擊句式插入全文）
              </summary>
              <div className="mt-2 space-y-2.5">
                {ESSAY_VOCAB_TOOLBOX.map((group) => (
                  <div key={group.id} className="space-y-1">
                    <p className="font-semibold text-slate-800">{group.category}</p>
                    <p className="text-slate-500">{group.historyTermsHint}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.connectors.map((conn) => (
                        <button
                          key={conn}
                          type="button"
                          className="rounded border px-2 py-1 text-left hover:bg-slate-50"
                          style={{ borderColor: "var(--border)" }}
                          onClick={() => {
                            const current = draft.fullEssayText ?? "";
                            updateDraft({
                              fullEssayText: current ? `${current}${conn}` : conn,
                            });
                          }}
                        >
                          ＋ {conn}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </details>
          </div>
        ) : null}

        {pasteNotice ? (
          <Notice tone="warning">
            留意：系統偵測到一次貼上較長文字。自學回饋需要真實反映你的思考與論證，直接貼上外部生成的文章無助準備 DSE 現場筆試；如是貼上自己預先撰寫的草稿則可繼續作答。
          </Notice>
        ) : null}

        {submitError ? <ErrorNotice error={submitError} /> : null}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: "var(--border)" }}>
          <p className="text-xs text-gray-500">
            提交後會自動保存版本（V1、V2…）。
          </p>
          <button
            type="button"
            className="btn btn-primary"
            disabled={submitting || liveCharCount < 10}
            onClick={() => void handleSubmitForFeedback()}
          >
            {submitting
              ? "正在分析…"
              : submissions.length > 0
                ? `提交修訂（V${submissions.length + 1}）`
                : "提交取得回饋"}
          </button>
        </div>
      </section>

      {/* AI 形成性回饋與版本對比區 */}
      {activeSubmission ? (
        <section ref={feedbackRef} className="card flex flex-col gap-4">
          {(() => {
            const isFallbackProvider =
              activeSubmission.provider === "fallback" || activeSubmission.provider === "mock";
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold">
                      📊 {isFallbackProvider ? "校本結構檢核（備援模式）" : "AI 形成性診斷"}（第{" "}
                      {activeSubmission.versionNo} 版｜約 {activeSubmission.wordCount} 字）
                    </h2>
                    <p className="text-xs text-gray-500">
                      提交時間：{new Date(activeSubmission.createdAt).toLocaleString("zh-HK")}
                    </p>
                  </div>
                  {submissions.length > 1 ? (
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {submissions.map((sub, idx) => (
                        <button
                          key={sub.id}
                          type="button"
                          className={`btn text-xs ${idx === selectedSubmissionIdx ? "btn-primary" : ""}`}
                          onClick={() => setSelectedSubmissionIdx(idx)}
                        >
                          V{sub.versionNo}（{sub.wordCount}字）
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                {isFallbackProvider ? (
                  <Notice tone="warning">
                    {activeSubmission.provider === "fallback"
                      ? "本次回饋由「校本結構檢核備援引擎」生成（AI 服務暫時未能連線或格式異常），未必能辨識所有同義表述；建議稍後重新提交以取得完整 AI 語意批改。"
                      : "目前處於示範／離線模式，本次回饋由校本結構檢核規則引擎生成，並非真實 AI 語意批改。"}
                  </Notice>
                ) : null}
              </>
            );
          })()}

          {/* 高中完整論述：參考估算等級區間 */}
          {activeSubmission.feedback.estimatedBand ? (
            <div
              className="p-4 rounded-lg border flex flex-col gap-2"
              style={{
                borderColor: "var(--accent)",
                background: "var(--accent-soft)",
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold">高中完整論述參考估算等級區間</span>
                <span className="badge badge-accent text-sm font-bold">
                  {ESSAY_GRADE_BAND_META[activeSubmission.feedback.estimatedBand].label}（
                  {ESSAY_GRADE_BAND_META[activeSubmission.feedback.estimatedBand].dseRange}）
                </span>
                <span className="badge text-xs">
                  {ESSAY_GRADE_BAND_META[activeSubmission.feedback.estimatedBand].rubricTier}
                </span>
              </div>
              {activeSubmission.feedback.bandRationale ? (
                <p className="text-sm leading-relaxed">{activeSubmission.feedback.bandRationale}</p>
              ) : null}
              {activeSubmission.feedback.bandCapReasons.length > 0 ? (
                <div className="text-xs text-amber-900 bg-amber-50 p-2 rounded border border-amber-200">
                  <strong>觸發的評卷上限檢核：</strong>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {activeSubmission.feedback.bandCapReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : activeStage === "full" && activeSubmission.feedback.bandCapReasons.length > 0 ? (
            <Notice tone="warning">{activeSubmission.feedback.bandCapReasons.join(" ")}</Notice>
          ) : null}

          {activeSubmission.feedback.revisionComparisonNote ? (
            <Notice tone="info">
              <strong>修訂前後對比：</strong>
              {activeSubmission.feedback.revisionComparisonNote}
            </Notice>
          ) : null}

          {previousVersionSubmission ? (
            <details className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 text-sm" open>
              <summary className="cursor-pointer font-bold text-blue-900">
                🔍 版本改進對照（V{previousVersionSubmission.versionNo} → V{activeSubmission.versionNo}）
              </summary>
              <div className="mt-2.5 space-y-2 text-xs">
                <div className="flex flex-wrap gap-2">
                  <span className="badge">
                    字數變化：{previousVersionSubmission.wordCount} 字 → {activeSubmission.wordCount} 字（
                    {activeSubmission.wordCount - previousVersionSubmission.wordCount >= 0 ? "+" : ""}
                    {activeSubmission.wordCount - previousVersionSubmission.wordCount} 字）
                  </span>
                  {previousVersionSubmission.feedback.estimatedBand &&
                  activeSubmission.feedback.estimatedBand ? (
                    <span className="badge badge-accent">
                      估算等級：{ESSAY_GRADE_BAND_META[previousVersionSubmission.feedback.estimatedBand].dseRange}{" "}
                      → {ESSAY_GRADE_BAND_META[activeSubmission.feedback.estimatedBand].dseRange}
                    </span>
                  ) : prompt.stage !== "junior" &&
                    !previousVersionSubmission.feedback.estimatedBand &&
                    activeSubmission.feedback.estimatedBand ? (
                    <span className="badge badge-warning">
                      本版字數已達完整論述門檻（≥350 字），改按 DSE 完整論述尺度評核，維度標準較前版更嚴謹。
                    </span>
                  ) : null}
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {(
                    [
                      ["argument", "切題與論證"],
                      ["evidence", "史實與時空"],
                      ["structure", "結構與表達"],
                    ] as const
                  ).map(([dimKey, dimLabel]) => {
                    const prevLv = previousVersionSubmission.feedback.dimensions[dimKey].level;
                    const currLv = activeSubmission.feedback.dimensions[dimKey].level;
                    return (
                      <div key={dimKey} className="rounded-lg bg-white p-2 border border-slate-200">
                        <p className="font-semibold">{dimLabel}</p>
                        <p className="mt-0.5 text-slate-700">
                          {ESSAY_DIMENSION_LEVEL_LABELS[prevLv]} →{" "}
                          <strong>{ESSAY_DIMENSION_LEVEL_LABELS[currLv]}</strong>
                        </p>
                      </div>
                    );
                  })}
                </div>
                {previousVersionSubmission.feedback.revisionTasks.length > 0 ? (
                  <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                    <p className="font-semibold text-slate-700">
                      對照上一版（V{previousVersionSubmission.versionNo}）修改任務清單：
                    </p>
                    <ul className="mt-1 list-disc pl-5 space-y-0.5 text-slate-600">
                      {previousVersionSubmission.feedback.revisionTasks.map((t, idx) => (
                        <li key={idx}>{t}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </details>
          ) : null}

          {activeSubmission.feedback.simplifiedChineseNotice ? (
            <Notice tone="warning">{activeSubmission.feedback.simplifiedChineseNotice}</Notice>
          ) : null}

          <p className="text-sm leading-relaxed">{activeSubmission.feedback.summary}</p>

          {/* 三維診斷卡 */}
          <div className="grid gap-3 md:grid-cols-3">
            {[
              { key: "argument", label: "一、切題與論證", data: activeSubmission.feedback.dimensions.argument },
              { key: "evidence", label: "二、史實與時空覆蓋", data: activeSubmission.feedback.dimensions.evidence },
              { key: "structure", label: "三、結構與表達", data: activeSubmission.feedback.dimensions.structure },
            ].map((dim) => (
              <div
                key={dim.key}
                className="p-3 rounded-lg border flex flex-col gap-1.5"
                style={{ borderColor: "var(--border)" }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm">{dim.label}</span>
                  <span className={`badge ${dimensionTone(dim.data.level)}`}>
                    {ESSAY_DIMENSION_LEVEL_LABELS[dim.data.level]}
                  </span>
                </div>
                <p className="text-xs text-gray-700 leading-relaxed">{dim.data.comment}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-2 text-sm">
            <div className="p-3 rounded-lg border space-y-1.5" style={{ borderColor: "var(--border)" }}>
              <p className="font-semibold text-emerald-800">✅ 做得好的地方</p>
              <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed">
                {activeSubmission.feedback.strengths.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="p-3 rounded-lg border space-y-1.5" style={{ borderColor: "var(--border)" }}>
              <p className="font-semibold text-amber-800">⚠️ 關鍵失分風險</p>
              <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed">
                {activeSubmission.feedback.criticalRisks.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-3 rounded-lg border space-y-1.5" style={{ borderColor: "var(--accent)" }}>
            <p className="font-semibold text-sm">🛠️ 下一步修訂任務（改寫成下一版 V{submissions.length + 1}）</p>
            <ol className="list-decimal pl-5 space-y-1 text-xs leading-relaxed">
              {activeSubmission.feedback.revisionTasks.map((task) => (
                <li key={task}>{task}</li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                className="btn text-xs"
                onClick={() => editorRef.current?.scrollIntoView({ behavior: "smooth" })}
              >
                ↑ 依以上建議修訂重寫（V{submissions.length + 1}）
              </button>
              {(() => {
                const visibleStages: readonly EssayStage[] = essayMode === "s3-bridge" ? ESSAY_BRIDGE_STAGES : ESSAY_STAGES;
                const currIdx = visibleStages.indexOf(activeStage);
                const nextStage = currIdx >= 0 ? visibleStages[currIdx + 1] : undefined;
                if (!nextStage) return null;
                return (
                  <button
                    type="button"
                    className="btn btn-primary text-xs"
                    onClick={() => {
                      handleStageSwitch(nextStage);
                      setTimeout(() => {
                        editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }, 40);
                    }}
                  >
                    下一步：前往「{ESSAY_STAGE_SHORT_LABELS[nextStage]}」→
                  </button>
                );
              })()}
            </div>
          </div>

          {activeSubmission.feedback.factualChecks.length > 0 ||
          activeSubmission.feedback.missingPeriods.length > 0 ||
          activeSubmission.feedback.missingDimensions.length > 0 ? (
            <div className="p-3 rounded-lg border space-y-1.5 text-xs" style={{ borderColor: "var(--border)" }}>
              <p className="font-semibold">🔎 史實、時期與面向核對</p>
              {activeSubmission.feedback.missingPeriods.length > 0 ? (
                <p>
                  <strong>尚未充分覆蓋的時期：</strong>
                  {activeSubmission.feedback.missingPeriods.join("、")}
                </p>
              ) : null}
              {activeSubmission.feedback.missingDimensions.length > 0 ? (
                <p>
                  <strong>遺漏的必答面向：</strong>
                  {activeSubmission.feedback.missingDimensions.join("、")}
                </p>
              ) : null}
              {activeSubmission.feedback.factualChecks.length > 0 ? (
                <ul className="list-disc pl-5 space-y-1">
                  {activeSubmission.feedback.factualChecks.map((check) => (
                    <li key={check}>{check}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {activeSubmission.feedback.sources.length > 0 ? (
            <div className="p-3 rounded-lg border space-y-1.5 text-xs" style={{ borderColor: "var(--border)" }}>
              <p className="font-semibold">
                {prompt.stage === "junior" || essayMode === "s3-bridge"
                  ? "📖 校本初中筆記溫習定位（僅節錄 60 字內供查對）"
                  : "📖 校本高中筆記溫習定位（僅節錄 60 字內供查對）"}
              </p>
              <ul className="space-y-1">
                {activeSubmission.feedback.sources.map((source, idx) => (
                  <li key={`${source.topicId}-${idx}`} className="text-gray-700">
                    <span className="font-medium">
                      {source.topicTitle}・{source.sectionTitle}
                    </span>
                    ：「{source.excerpt}…」
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {activeSubmission.teacherNote ? (
            <Notice tone="success">
              <strong>👩‍🏫 歷史科教師批註：</strong>
              {activeSubmission.teacherNote}
              {activeSubmission.teacherEmail ? (
                <span className="text-xs ml-2">（{activeSubmission.teacherEmail}）</span>
              ) : null}
            </Notice>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--border)" }}>
            <p className="text-xs text-gray-500">
              ⚠️ {activeSubmission.feedback.disclaimer}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/essay" className="btn text-xs">
                ← 返回論述題庫
              </Link>
              <Link
                href={`/essay?stage=${prompt.stage ?? "senior"}&topic=${encodeURIComponent(
                  prompt.topicIds[0] ?? "",
                )}`}
                className="btn btn-primary text-xs"
              >
                ✨ 再練一題同課題論述
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
