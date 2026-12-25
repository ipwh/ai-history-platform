/**
 * 學生個人 DSE 歷史科論述自學溫習集 PDF 匯出（複用現有 pdfkit + NotoSansTC）。
 */
import {
  ESSAY_DIMENSION_LEVEL_LABELS,
  ESSAY_FEEDBACK_DISCLAIMER,
  ESSAY_GRADE_BAND_META,
  ESSAY_JUNIOR_FEEDBACK_DISCLAIMER,
  ESSAY_STAGE_LABELS,
  ESSAY_TYPE_LABELS,
  type StudentEssayRecordItem,
} from "@/lib/essay-types";
import { buildPdf, type PdfBlock } from "../export/pdf";
import { serializeEssayDraftForReview } from "./essay-feedback";

export async function buildStudentEssayPortfolioPdf(
  records: readonly StudentEssayRecordItem[],
  studentLabel: string,
): Promise<Buffer> {
  const allJunior = records.length > 0 && records.every((r) => r.promptStage === "junior");
  const docTitle = allJunior
    ? "香港初中歷史科論述寫作個人自學溫習集"
    : "香港 DSE 歷史科論述題（卷二）個人自學溫習集";
  const disclaimerText = allJunior
    ? ESSAY_JUNIOR_FEEDBACK_DISCLAIMER
    : ESSAY_FEEDBACK_DISCLAIMER;
  const footerText = allJunior
    ? "AI 歷史科自學平台｜初中歷史寫作自學記錄（僅供形成性參考）"
    : "AI 歷史科自學平台｜DSE 論述題自學記錄（非 HKEAA 官方評分）";

  const blocks: PdfBlock[] = [
    { kind: "title", text: docTitle },
    {
      kind: "note",
      text: `學生／帳戶：${studentLabel}｜匯出日期：${new Date().toISOString().slice(0, 10)}｜記錄數：${records.length} 項\n${disclaimerText}`,
    },
  ];

  if (records.length === 0) {
    blocks.push({ kind: "note", text: "目前尚未有論述題自學記錄。" });
  }

  for (let i = 0; i < records.length; i += 1) {
    const item = records[i];
    const latest = item.latestSubmission;
    const bandText =
      item.latestEstimatedBand !== null
        ? `${ESSAY_GRADE_BAND_META[item.latestEstimatedBand].label}（${ESSAY_GRADE_BAND_META[item.latestEstimatedBand].dseRange}）`
        : "不適用（非完整論述或篇幅未達門檻）";

    blocks.push({
      kind: "heading",
      text: `${i + 1}. ${item.promptTitle}（${ESSAY_STAGE_LABELS[item.stage]}）`,
    });

    blocks.push({
      kind: "table",
      columns: [
        { header: "項目", width: 110 },
        { header: "內容", width: 413 },
      ],
      rows: [
        [{ text: "題幹" }, { text: item.promptText }],
        [
          { text: "題型／時期" },
          { text: `${ESSAY_TYPE_LABELS[item.essayType]}｜時期：${item.timeSpan || "—"}` },
        ],
        [
          { text: "進度與字數" },
          { text: `共提交 ${item.submissionCount} 次｜最新約 ${item.wordCount} 字｜估算區間：${bandText}` },
        ],
        ...(latest
          ? [
              [
                { text: "最新作答節錄" },
                {
                  text: serializeEssayDraftForReview(item.stage, latest.content).slice(0, 1500),
                },
              ],
              [
                { text: "三維診斷" },
                {
                  text: [
                    `切題與論證（${ESSAY_DIMENSION_LEVEL_LABELS[latest.feedback.dimensions.argument.level]}）：${latest.feedback.dimensions.argument.comment}`,
                    `史實與時空（${ESSAY_DIMENSION_LEVEL_LABELS[latest.feedback.dimensions.evidence.level]}）：${latest.feedback.dimensions.evidence.comment}`,
                    `結構與表達（${ESSAY_DIMENSION_LEVEL_LABELS[latest.feedback.dimensions.structure.level]}）：${latest.feedback.dimensions.structure.comment}`,
                  ].join("\n"),
                },
              ],
              [
                { text: "下一步修訂任務" },
                { text: latest.feedback.revisionTasks.map((t, idx) => `${idx + 1}. ${t}`).join("\n") },
              ],
              ...(latest.teacherNote
                ? [[{ text: "歷史科教師批註" }, { text: latest.teacherNote }]]
                : []),
            ]
          : []),
      ],
    });
  }

  return buildPdf(blocks, {
    title: docTitle,
    footer: footerText,
  });
}
