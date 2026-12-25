/**
 * 校本及出版社 DOCX 資產雙軌匯入 CLI。
 *
 * 雙軌隔離保證：
 * - 出版社／模擬卷／歷屆試題（NJCDN、NJCLN、HNC、Hist_QB、技能訓練館、MockTest、
 *   齡記、雅集、1741244675273 等）一律僅寫入伺服器端 `dbq_reference_samples` 與
 *   `essay_reference_samples`，永不匯入學生可見之 `dbq_prompts` / `essay_prompts`。
 * - 僅校本自編檔案（校本課業、小組討論、補充工作紙、_論述題、第一學期測驗）
 *   可寫入 `dbq_prompts` / `essay_prompts`（預設 status = "draft"）及 `grading_calibration_samples`。
 * - 高中不教單元（0 引言、3.2 東南亞、4.3.2 其他主要衝突）與默書自動略過。
 *
 * 用法：
 *   npx tsx scripts/import-history-docx-assets.ts --junior-dir "..." --senior-dir "..." --dry-run
 *   npx tsx scripts/import-history-docx-assets.ts --junior-dir "..." --senior-dir "..." --apply
 */
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  readCliDatabaseFlag,
  resolveExplicitDatabasePath,
} from "../src/server/db/cli-database-path";
import { closeDefaultDatabase, getDb } from "../src/server/db/connection";
import { parseDocx } from "../src/server/materials/docx";
import {
  computePromptFingerprint,
  isPublisherDocxPath,
  isSchoolAuthoredDocxPath,
  parsePipeDbqDocx,
  parsePipeEssayDocx,
  parseSchoolDbqDocx,
  parseSchoolEssayDocx,
  shouldSkipDocxPath,
} from "../src/server/materials/dbq-docx-import";
import {
  bindDbqAssetToPrompt,
  createDbqAssetRecord,
  createDbqPrompt,
  listDbqPromptsForTeacher,
  upsertDbqReferenceSample,
} from "../src/server/repositories/dbq";
import {
  createEssayPrompt,
  listEssayPromptsForTeacher,
  upsertCalibrationSample,
  upsertEssayReferenceSampleByPrompt,
} from "../src/server/repositories/essays";
import { resolveStorageProvider } from "../src/server/storage";

interface CliArgs {
  dirs: string[];
  apply: boolean;
  publishSchool: boolean;
}

function parseCliArgs(argv: string[]): CliArgs {
  const dirs: string[] = [];
  let apply = false;
  let publishSchool = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === "--junior-dir" || arg === "--senior-dir" || arg === "--dir") && argv[i + 1]) {
      dirs.push(path.resolve(argv[++i]));
    } else if (arg === "--apply") {
      apply = true;
    } else if (arg === "--dry-run") {
      apply = false;
    } else if (arg === "--publish-school") {
      publishSchool = true;
    }
  }

  return { dirs, apply, publishSchool };
}

function walkDocxFiles(rootDir: string): string[] {
  if (!fs.existsSync(rootDir)) return [];
  const results: string[] = [];
  const stack = [rootDir];

  while (stack.length > 0) {
    const current = stack.pop()!;
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith(".")) continue;
        stack.push(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".docx")) {
        results.push(fullPath);
      }
    }
  }
  return results.sort((a, b) => a.localeCompare(b));
}

function extFromMime(mimeType: string): string {
  if (mimeType === "image/jpeg") return ".jpg";
  if (mimeType === "image/gif") return ".gif";
  if (mimeType === "image/webp") return ".webp";
  return ".png";
}

function extractYearsFromPrompt(text: string): { startYear: number | null; endYear: number | null } {
  const years = [...text.matchAll(/\b(1[789]\d{2}|20[0-2]\d)\b/g)].map((m) => Number(m[1]));
  if (years.length === 0) return { startYear: null, endYear: null };
  return { startYear: Math.min(...years), endYear: Math.max(...years) };
}

async function main() {
  const argv = process.argv.slice(2);
  const databasePath = resolveExplicitDatabasePath({
    cliArg: readCliDatabaseFlag(argv),
    envPath: process.env.APP_DATABASE_PATH,
    purpose: "匯入校本及出版社 DOCX 資產",
  });
  process.env.APP_DATABASE_PATH = databasePath;

  const args = parseCliArgs(argv);
  if (args.dirs.length === 0) {
    console.error("請指定至少一個 --junior-dir 或 --senior-dir 目錄。");
    process.exitCode = 1;
    return;
  }

  const allFiles = args.dirs.flatMap((dir) => walkDocxFiles(dir));
  const summary = {
    mode: args.apply ? "APPLY (寫入資料庫與資產)" : "DRY-RUN (僅解析預覽，不寫入資料庫)",
    scannedDocx: allFiles.length,
    skippedExcludedOrMeta: 0,
    publisherFiles: 0,
    publisherDbqRefs: 0,
    publisherDbqRefsInserted: 0,
    publisherEssayRefs: 0,
    publisherEssayRefsInserted: 0,
    schoolFiles: 0,
    schoolDbqParsed: 0,
    schoolDbqCreated: 0,
    schoolDbqImagesSaved: 0,
    schoolDbqTablesDetected: 0,
    schoolEssayParsed: 0,
    schoolEssayCreated: 0,
    calibrationSamplesParsed: 0,
    calibrationSamplesSaved: 0,
    warnings: [] as string[],
  };

  let existingDbqFingerprints = new Set<string>();
  let existingEssayFingerprints = new Set<string>();
  const storage = args.apply ? resolveStorageProvider() : null;

  if (args.apply) {
    getDb();
    existingDbqFingerprints = new Set(
      listDbqPromptsForTeacher(false).map((p) =>
        computePromptFingerprint(
          `${p.title}|${p.sources.map((s) => s.content.slice(0, 80)).join("|")}|${p.subQuestions.map((q) => q.question).join("|")}`,
        ),
      ),
    );
    existingEssayFingerprints = new Set(
      listEssayPromptsForTeacher().map((p) => computePromptFingerprint(p.promptText)),
    );
  }

  for (const filePath of allFiles) {
    if (shouldSkipDocxPath(filePath)) {
      summary.skippedExcludedOrMeta++;
      continue;
    }

    const baseName = path.basename(filePath);
    let buffer: Buffer;
    try {
      buffer = fs.readFileSync(filePath);
    } catch (error) {
      summary.warnings.push(`無法讀取檔案 ${baseName}：${error instanceof Error ? error.message : String(error)}`);
      continue;
    }

    const isPublisher = isPublisherDocxPath(filePath) || !isSchoolAuthoredDocxPath(filePath);

    if (isPublisher) {
      summary.publisherFiles++;
      try {
        const parsed = await parseDocx(buffer, baseName);
        const text = parsed.blocks.map((b) => b.text).join("\n");
        const originType: "publisher" | "past-paper" =
          /20(1[2-9]|2[0-6]).*分析|past\s*paper|歷屆|dse/i.test(baseName) && !/雅集|齡記|mock/i.test(baseName)
            ? "past-paper"
            : "publisher";

        const looksEssayFocused =
          /njcln|1741244675273|論述|essay/i.test(filePath) ||
          (/mock|模擬|測驗/i.test(filePath) && /你是否同意|多大程度|15\s*分|25\s*分/.test(text));
        const looksDbqFocused =
          /njcdn|dbq|資料題|技能訓練館|hnc|hist_qb|齡記|雅集|mock|模擬|測驗/i.test(filePath) ||
          !looksEssayFocused;

        if (looksDbqFocused) {
          const dbqRefs = parsePipeDbqDocx(text, { filePath, originType });
          summary.publisherDbqRefs += dbqRefs.length;
          if (args.apply) {
            for (const ref of dbqRefs) {
              const res = upsertDbqReferenceSample({
                ...ref,
                createdBy: "cli:import-history-docx",
              });
              if (res.inserted) summary.publisherDbqRefsInserted++;
            }
          }
        }

        if (looksEssayFocused) {
          const essayRefs = parsePipeEssayDocx(text, { filePath, originType });
          summary.publisherEssayRefs += essayRefs.length;
          if (args.apply) {
            for (const ref of essayRefs) {
              const res = upsertEssayReferenceSampleByPrompt({
                ...ref,
                createdBy: "cli:import-history-docx",
              });
              if (res.inserted) summary.publisherEssayRefsInserted++;
            }
          }
        }
      } catch (error) {
        summary.warnings.push(`解析出版社參考檔 ${baseName} 失敗：${error instanceof Error ? error.message : String(error)}`);
      }
      continue;
    }

    // 校本自編教材分支
    summary.schoolFiles++;
    const isSchoolEssayWorksheet = /_論述題|論述題工作紙/.test(baseName);

    if (isSchoolEssayWorksheet) {
      try {
        const essayDraft = await parseSchoolEssayDocx(buffer, { filePath });
        if (!essayDraft) continue;
        summary.schoolEssayParsed++;
        summary.calibrationSamplesParsed += essayDraft.calibrations.length;

        if (args.apply) {
          let createdPromptId: string | null = null;
          if (!existingEssayFingerprints.has(essayDraft.promptFingerprint)) {
            existingEssayFingerprints.add(essayDraft.promptFingerprint);
            const bounds = extractYearsFromPrompt(essayDraft.promptText);
            const created = createEssayPrompt({
              title: essayDraft.title,
              promptText: essayDraft.promptText,
              stage: essayDraft.stage,
              curriculumTheme: essayDraft.curriculumTheme,
              topicIds: essayDraft.topicIds,
              sectionIds: [],
              essayType: essayDraft.essayType,
              questionFormat: essayDraft.questionFormat,
              maxMarks: essayDraft.maxMarks,
              sampleDiagnosis: essayDraft.sampleDiagnosis,
              timeSpan: bounds.startYear && bounds.endYear ? `${bounds.startYear}–${bounds.endYear}` : "20世紀",
              studentHints: {
                timeSpanHint: "先圈定題目時限與核心關鍵詞，避免離題。",
                keyConcepts: [],
                thinkingAngles: ["先立場後論證，每段需結合史實與分析"],
                comparisonTip: "比較題或評述題須列明共同比較準則。",
              },
              blueprint: {
                timeBounds: bounds,
                requiredPeriods: [],
                requiredDimensions: ["原因與影響", "史實論證"],
                factorCategories: {
                  targetLabel: "",
                  targetExamples: [],
                  otherLabel: "",
                  otherExamples: [],
                  boundaryWarnings: [],
                },
                requiresOtherFactorsComparison: essayDraft.questionFormat !== "direct-discussion",
                requiresContinuityCounter: essayDraft.essayType === "watershed",
                requiresSingleSuperlative:
                  essayDraft.essayType === "role-weighing" ||
                  essayDraft.essayType === "factor-weighing",
                requiresMultiCountryRegionalScope: false,
                comparisonCriteriaHints: [],
                keyFactsChecklist: [],
                commonPitfalls: [],
                anchorBlockIds: [],
              },
              origin: "teacher-authored",
              status: args.publishSchool ? "published" : "draft",
              createdBy: "cli:import-history-docx",
            });
            createdPromptId = created.id;
            summary.schoolEssayCreated++;
          }

          for (const cal of essayDraft.calibrations) {
            const res = upsertCalibrationSample({
              ...cal,
              promptId: createdPromptId,
            });
            if (res.inserted) summary.calibrationSamplesSaved++;
          }
        }
      } catch (error) {
        summary.warnings.push(`解析校本論述工作紙 ${baseName} 失敗：${error instanceof Error ? error.message : String(error)}`);
      }
      continue;
    }

    // 校本 DBQ / 小組討論 / 補充工作紙
    try {
      let tempAssetCount = 0;
      const dbqDraft = await parseSchoolDbqDocx(buffer, {
        filePath,
        saveImageAsset: async (img) => {
          tempAssetCount++;
          const assetId = `dbqimg_${randomUUID().slice(0, 12)}`;
          if (args.apply && storage) {
            const key = `dbq-assets/${assetId}${extFromMime(img.mimeType)}`;
            const locator = await storage.save(key, img.buffer);
            createDbqAssetRecord({
              id: assetId,
              promptId: null,
              storageLocator: locator,
              mimeType: img.mimeType,
              altText: img.altText,
            });
            summary.schoolDbqImagesSaved++;
          } else {
            summary.schoolDbqImagesSaved++;
          }
          return { assetId, url: `/api/dbq/assets/${assetId}` };
        },
      });

      if (!dbqDraft) continue;
      summary.schoolDbqParsed++;
      summary.schoolDbqTablesDetected += dbqDraft.sources.filter((s) => Boolean(s.tableData)).length;

      if (args.apply && !existingDbqFingerprints.has(dbqDraft.promptFingerprint)) {
        existingDbqFingerprints.add(dbqDraft.promptFingerprint);
        const created = createDbqPrompt({
          title: dbqDraft.title,
          stage: dbqDraft.stage,
          topicId: dbqDraft.topicId,
          sectionIds: dbqDraft.sectionIds,
          skillType: dbqDraft.skillType,
          subSkills: dbqDraft.subSkills,
          examFormat: dbqDraft.examFormat,
          difficulty: dbqDraft.difficulty,
          inquirySteps: dbqDraft.inquirySteps,
          sources: dbqDraft.sources,
          subQuestions: dbqDraft.subQuestions,
          rubricNotes: dbqDraft.rubricNotes,
          status: args.publishSchool ? "published" : "draft",
          createdBy: "cli:import-history-docx",
        });
        for (const assetId of dbqDraft.createdAssetIds) {
          bindDbqAssetToPrompt(assetId, created.id);
        }
        summary.schoolDbqCreated++;
      } else if (!args.apply && tempAssetCount > 0) {
        // dry-run 已統計 tempAssetCount
      }
    } catch (error) {
      summary.warnings.push(`解析校本資料題 ${baseName} 失敗：${error instanceof Error ? error.message : String(error)}`);
    }
  }

  console.log("=== 歷史科 DOCX 雙軌匯入報告 ===");
  console.log(JSON.stringify(summary, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    closeDefaultDatabase();
  });
