import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import JSZip from "jszip";

import { GET as getDbqAsset } from "@/app/api/dbq/assets/[assetId]/route";
import { GET as getStudentDbqPrompts } from "@/app/api/dbq/prompts/route";
import { GET as getStudentEssayPrompts } from "@/app/api/essay/prompts/route";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  computePromptFingerprint,
  isBlockRelevantToTopic,
  isPublisherDocxPath,
  isSchoolAuthoredDocxPath,
  parsePipeDbqDocx,
  parsePipeEssayDocx,
  parseSchoolDbqDocx,
  shouldSkipDocxPath,
} from "@/server/materials/dbq-docx-import";
import {
  bindDbqAssetToPrompt,
  createDbqAssetRecord,
  createDbqPrompt,
  upsertDbqReferenceSample,
} from "@/server/repositories/dbq";
import {
  getEssayPromptInternal,
  ensureStarterEssayPrompts,
  upsertCalibrationSample,
  upsertEssayReferenceSampleByPrompt,
} from "@/server/repositories/essays";
import {
  applyDbqSubCalibratedGuardrail,
  detectVerbatimSourceCopy,
} from "@/server/services/dbq-feedback";
import { applyCalibratedBandGuardrails } from "@/server/services/essay-feedback";
import { resolveStorageProvider } from "@/server/storage";
import { freshTestDatabasePath } from "./test-database";

async function buildSyntheticSchoolDocxBuffer(): Promise<{ buffer: Buffer; pngBytes: Buffer }> {
  const zip = new JSZip();
  // > 1.6KB 模擬 PNG 圖像資料（帶 PNG header）
  const pngBytes = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(1800, 0x41),
  ]);

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>
</Relationships>`,
  );
  zip.file("word/media/image1.png", pngBytes);
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
  xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    <w:p><w:r><w:t>文藝復興時期人文主義興起於意大利佛羅倫斯。</w:t></w:r></w:p>
    <w:p><w:r><w:t>資料 A：1860–1890 年美國西部鐵路統計表與漫畫</w:t></w:r></w:p>
    <w:p><w:r><w:t>美國於 1869 年建成橫貫大陸鐵路，帶動西進運動與畜牧業、採礦業迅速發展。</w:t></w:r></w:p>
    <w:p>
      <w:r>
        <w:drawing>
          <a:blip r:embed="rImg1"/>
        </w:drawing>
      </w:r>
    </w:p>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>年份</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>鐵路里數（哩）</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>1860</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>30,626</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>1890</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>163,597</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p><w:r><w:t>(a) 根據資料 A，指出橫貫大陸鐵路對美國西進運動的一項經濟影響。（2分）</w:t></w:r></w:p>
    <w:p><w:r><w:t>參考答案：鐵路建成促進畜牧業與採礦業發展並連結東西部市場。</w:t></w:r></w:p>
    <w:p><w:r><w:t>(b) 就你所知，說明美國西進運動與南北內戰的關聯。（4分）</w:t></w:r></w:p>
    <w:p><w:r><w:t>參考答案：西部新州份應否蓄奴引發南北矛盾加劇，成為南北內戰導火線之一。</w:t></w:r></w:p>
  </w:body>
</w:document>`,
  );

  const buffer = await zip.generateAsync({ type: "nodebuffer" });
  return { buffer, pngBytes };
}

describe("DOCX 雙軌匯入、圖片資產權限與 DBQ/論述校準", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;
  const originalAdminToken = process.env.ADMIN_TOKEN;
  const originalUploadsDir = process.env.APP_UPLOADS_DIR;

  beforeEach(() => {
    closeDefaultDatabase();
    const dbPath = freshTestDatabasePath("dbq-import-cal");
    process.env.APP_DATABASE_PATH = dbPath;
    process.env.APP_UPLOADS_DIR = `${dbPath}.uploads`;
    process.env.LLM_PROVIDER = "mock";
    getDb();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    closeDefaultDatabase();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalLlmProvider === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = originalLlmProvider;
    if (originalAdminToken === undefined) delete process.env.ADMIN_TOKEN;
    else process.env.ADMIN_TOKEN = originalAdminToken;
    if (originalUploadsDir === undefined) delete process.env.APP_UPLOADS_DIR;
    else process.env.APP_UPLOADS_DIR = originalUploadsDir;
  });

  it("嚴格區分出版社檔案與校本教材，並過濾高中不設單元及默書", () => {
    expect(isPublisherDocxPath("D:\\HIST\\待辦文件\\課題9\\NJCDN_S2_U9_01.docx")).toBe(true);
    expect(isPublisherDocxPath("D:\\HIST\\待辦文件\\課題10\\NJCLN_S3_02.docx")).toBe(true);
    expect(isPublisherDocxPath("D:\\HIST\\高中\\MockTest\\雅集模擬卷2025.docx")).toBe(true);
    expect(isPublisherDocxPath("D:\\HIST\\高中\\齡記\\歷史議題探究評估指引_overall.docx")).toBe(true);
    expect(isPublisherDocxPath("D:\\HIST\\高中\\Question Bank\\1741244675273.docx")).toBe(true);

    expect(isSchoolAuthoredDocxPath("D:\\HIST\\待辦文件\\課題7\\中二級歷史科課題7校本課業（教師版）_BD.docx")).toBe(true);
    expect(isSchoolAuthoredDocxPath("D:\\HIST\\高中\\4.1\\1930年代日本__小組討論.docx")).toBe(true);
    expect(isSchoolAuthoredDocxPath("D:\\HIST\\高中\\4.1\\法西斯主義_論述題.docx")).toBe(true);
    expect(isSchoolAuthoredDocxPath("D:\\HIST\\待辦文件\\課題9\\NJCDN_校本誤標.docx")).toBe(false);

    expect(shouldSkipDocxPath("D:\\HIST\\高中\\0 引言\\現代化導論.docx")).toBe(true);
    expect(shouldSkipDocxPath("D:\\HIST\\高中\\3.2 東南亞\\越南獨立.docx")).toBe(true);
    expect(shouldSkipDocxPath("D:\\HIST\\高中\\4.3.2 其他主要衝突\\以阿衝突.docx")).toBe(true);
    expect(shouldSkipDocxPath("D:\\HIST\\高中\\第一次默書.docx")).toBe(true);
  });

  it("正確解析 NJCDN 與 NJCLN 管線格式並以 SHA-256 指紋去重", () => {
    const njcdnText = [
      "|題號|資料|題目|分值|答案|",
      "|1|資料A：1914年歐洲結盟漫畫與同盟條約|試從漫畫找出德奧意三國關係的線索。（3分）|3+4分|同盟國互相防衛|",
      "|1|資料A：1914年歐洲結盟漫畫與同盟條約|試從漫畫找出德奧意三國關係的線索。（3分）|3+4分|同盟國互相防衛|",
    ].join("\n");

    const dbqRefs = parsePipeDbqDocx(njcdnText, {
      filePath: "D:\\HIST\\課題9\\NJCDN_WW1.docx",
      originType: "publisher",
    });
    expect(dbqRefs).toHaveLength(1);
    expect(dbqRefs[0].topicId).toBe("topic-9");
    expect(dbqRefs[0].subSkills).toContain("cartoon-reading");
    expect(dbqRefs[0].originType).toBe("publisher");

    const njclnText = [
      "|1|分析第一次世界大戰爆發的長遠原因，並評估軍備競賽是否最重要。（8分）|8分|列舉同盟體系、帝國主義、軍備競賽與民族主義。",
      "|1|分析第一次世界大戰爆發的長遠原因，並評估軍備競賽是否最重要。（8分）|8分|列舉同盟體系、帝國主義、軍備競賽與民族主義。",
    ].join("\n");
    const essayRefs = parsePipeEssayDocx(njclnText, {
      filePath: "D:\\HIST\\課題9\\NJCLN_WW1.docx",
      originType: "publisher",
    });
    expect(essayRefs).toHaveLength(1);
    expect(essayRefs[0].stage).toBe("junior");
    expect(essayRefs[0].topicIds).toEqual(["topic-9"]);
    expect(essayRefs[0].originType).toBe("publisher");
  });

  it("解析校本 DBQ 工作紙（含表格、內嵌圖片）並過濾課題7開首錯貼的課題5內容", async () => {
    const { buffer } = await buildSyntheticSchoolDocxBuffer();
    expect(isBlockRelevantToTopic("topic-7", "文藝復興時期人文主義興起於意大利佛羅倫斯。")).toBe(false);
    expect(isBlockRelevantToTopic("topic-7", "美國於 1869 年建成橫貫大陸鐵路，帶動西進運動。")).toBe(true);

    const parsed = await parseSchoolDbqDocx(buffer, {
      filePath: "D:\\HIST\\待辦文件\\課題7\\中二級歷史科課題7校本課業（教師版）_BD.docx",
      saveImageAsset: async (img) => {
        expect(img.mimeType).toBe("image/png");
        expect(img.buffer.byteLength).toBeGreaterThan(1500);
        return { assetId: "dbqimg_test1", url: "/api/dbq/assets/dbqimg_test1" };
      },
    });

    expect(parsed).not.toBeNull();
    expect(parsed!.stage).toBe("junior");
    expect(parsed!.topicId).toBe("topic-7");
    expect(parsed!.sources[0].content).not.toContain("文藝復興");
    expect(parsed!.sources[0].tableData?.headers).toEqual(["年份", "鐵路里數（哩）"]);
    expect(parsed!.sources[0].tableData?.rows).toHaveLength(2);
    expect(parsed!.sources[0].imageUrl).toBe("/api/dbq/assets/dbqimg_test1");
    expect(parsed!.subQuestions).toHaveLength(2);
    expect(parsed!.subQuestions[0].scaffold?.sentenceStarters.length).toBeGreaterThan(0);
  });

  it("出版社參考與批改校準樣本嚴格隔離於伺服器端，且 /api/dbq/assets/[assetId] 依題目狀態控管存取", async () => {
    const sentinel = "保密出版社參考題幹_SENTINEL_SECRET_999";
    upsertDbqReferenceSample({
      stage: "junior",
      topicId: "topic-9",
      sectionIds: [],
      skillType: "clue-inference",
      subSkills: ["cartoon-reading"],
      sourceTypes: ["cartoon"],
      markPattern: "2+4",
      title: `出版社秘檔_${sentinel}`,
      sampleSummary: sentinel,
      structureNotes: sentinel,
      promptFingerprint: computePromptFingerprint(sentinel),
      originType: "publisher",
      sourceFile: "NJCDN_secret.docx",
      createdBy: "test",
    });
    upsertEssayReferenceSampleByPrompt({
      stage: "junior",
      examYear: "2024",
      paperLabel: "NJCLN_Secret",
      curriculumTheme: "B",
      topicIds: ["topic-9"],
      essayType: "factor-weighing",
      promptText: sentinel,
      notes: sentinel,
      originType: "publisher",
      rubricSummary: "6分",
      createdBy: "test",
    });
    upsertCalibrationSample({
      kind: "essay",
      stage: "senior",
      topicId: "hs-topic-4",
      promptTitle: "校準範例",
      targetBandOrScore: "excellent",
      sampleText: `校準學生範文_${sentinel}`,
      teacherCommentary: "校準評語",
      originType: "school-authored",
      sourceFile: "cal.docx",
    });

    const studentDbqRes = await getStudentDbqPrompts(
      new Request("http://localhost/api/dbq/prompts?learnerId=stu-isolation-test"),
    );
    const studentDbqJson = await studentDbqRes.json();
    expect(JSON.stringify(studentDbqJson)).not.toContain(sentinel);
    for (const prompt of studentDbqJson.prompts) {
      expect(prompt.rubricNotes).toBeUndefined();
      for (const sq of prompt.subQuestions) {
        expect(sq.markingPoints).toBeUndefined();
        expect(sq.structuredMarkingPoints).toBeUndefined();
        expect(sq.levelRubric).toBeUndefined();
        expect(sq.commonPitfalls).toBeUndefined();
      }
    }

    const studentEssayRes = await getStudentEssayPrompts(
      new Request("http://localhost/api/essay/prompts?learnerId=stu-isolation-test"),
    );
    const studentEssayJson = await studentEssayRes.json();
    expect(JSON.stringify(studentEssayJson)).not.toContain(sentinel);

    // 測試圖片資產存取權限隔離（草稿限教師／published 允許學生）
    const storage = resolveStorageProvider();
    const { pngBytes } = await buildSyntheticSchoolDocxBuffer();
    const locator = await storage.save("dbq-assets/asset-guard-test.png", pngBytes);

    const draftPrompt = createDbqPrompt({
      title: "草稿圖片題組",
      stage: "junior",
      topicId: "topic-7",
      skillType: "clue-inference",
      sources: [
        {
          label: "資料 A",
          title: "漫畫圖片",
          provenance: "校本教材",
          sourceType: "cartoon",
          content: "見下圖。",
          imageUrl: "/api/dbq/assets/dbqimg_guard_1",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "描述漫畫重點。",
          marks: 2,
          skillHint: "找出視覺線索。",
          markingPoints: ["指出焦點"],
        },
      ],
      status: "draft",
      createdBy: "teacher@school.edu.hk",
    });
    const asset = createDbqAssetRecord({
      id: "dbqimg_guard_1",
      promptId: draftPrompt.id,
      storageLocator: locator,
      mimeType: "image/png",
      altText: "測試圖片",
    });
    bindDbqAssetToPrompt(asset.id, draftPrompt.id);

    process.env.ADMIN_TOKEN = "test-admin-secret-token-1234567890abcdef";
    const blockedRes = await getDbqAsset(
      new Request(`http://localhost/api/dbq/assets/${asset.id}`),
      { params: Promise.resolve({ assetId: asset.id }) },
    );
    expect(blockedRes.status).toBe(401);

    const teacherRes = await getDbqAsset(
      new Request(`http://localhost/api/dbq/assets/${asset.id}`, {
        headers: { "x-admin-token": "test-admin-secret-token-1234567890abcdef" },
      }),
      { params: Promise.resolve({ assetId: asset.id }) },
    );
    expect(teacherRes.status).toBe(200);
    expect(teacherRes.headers.get("content-type")).toBe("image/png");

    // 發布後，學生亦可存取
    const pubPrompt = createDbqPrompt({
      title: "已發布圖片題組",
      stage: "junior",
      topicId: "topic-7",
      skillType: "clue-inference",
      sources: draftPrompt.sources,
      subQuestions: draftPrompt.subQuestions,
      status: "published",
      createdBy: "teacher@school.edu.hk",
    });
    bindDbqAssetToPrompt(asset.id, pubPrompt.id);
    const publicRes = await getDbqAsset(
      new Request(`http://localhost/api/dbq/assets/${asset.id}?learnerId=stu-test`),
      { params: Promise.resolve({ assetId: asset.id }) },
    );
    expect(publicRes.status).toBe(200);
    const outBytes = Buffer.from(await publicRes.arrayBuffer());
    expect(outBytes.equals(pngBytes)).toBe(true);
  });

  it("DBQ 照抄封頂與論述 direct-discussion 豁免他因比較封頂運作正常", () => {
    const prompt = createDbqPrompt({
      title: "直抄與漫畫測試",
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "source-and-knowledge",
      sources: [
        {
          label: "資料 A",
          title: "長條約原文",
          provenance: "1919",
          sourceType: "cartoon",
          content: "條約規定德國必須承擔全面戰爭責任，削減常備軍至十萬人並將萊茵河東岸列為非軍事區。",
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "參考資料 A，並就你所知，說明凡爾賽和約的影響。",
          marks: 6,
          skillHint: "兼論資料與所學。",
          markingPoints: ["條款苛刻削弱軍力", "埋下德國復仇與極端主義情緒"],
        },
      ],
      status: "published",
      createdBy: "test",
    });
    const copy = "條約規定德國必須承擔全面戰爭責任，削減常備軍至十萬人並將萊茵河東岸列為非軍事區。";
    expect(detectVerbatimSourceCopy(copy, prompt)).toBe(true);
    const capped = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: "q1",
        label: "(a)",
        score: 5.5,
        maxMarks: 6,
        strengths: [],
        gaps: [],
        suggestion: "",
        referencePoints: [],
      },
      sub: prompt.subQuestions[0],
      prompt,
      answer: copy,
      verbatim: true,
    });
    expect(capped.score).toBeLessThanOrEqual(3);
    expect(capped.verbatimCopyWarning).toBe(true);

    ensureStarterEssayPrompts();
    const basePrompt = getEssayPromptInternal("essay-hs1-hk-political-change")!;
    const directPrompt = { ...basePrompt, questionFormat: "direct-discussion" as const };
    const banded = applyCalibratedBandGuardrails({
      stage: "full",
      wordCount: 820,
      prompt: directPrompt,
      rawBand: "good",
      dimensions: {
        argument: { level: "solid", comment: "" },
        evidence: { level: "solid", comment: "" },
        structure: { level: "solid", comment: "" },
      },
      flags: {
        offTopic: false,
        missingOtherFactorsComparison: true,
        missingContinuityCounter: false,
        dualSuperlativeUnclear: false,
        missingRequiredDimension: false,
        singleCountryOnly: false,
        severeAnachronismOrConceptMisclassification: false,
        weakOrImmatureComparison: false,
        onlyEarlyPeriodCovered: false,
        lacksSpecificEvidenceInCounter: false,
      },
      missingPeriods: [],
      missingDimensions: [],
      suspectedInjection: false,
      predominantlyEnglish: false,
    });
    expect(banded.estimatedBand).toBe("good");
  });
});
