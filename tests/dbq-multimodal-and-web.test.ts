import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getDbqAsset } from "@/app/api/dbq/assets/[assetId]/route";
import { parseDelimitedTableText, tableToChartData } from "@/lib/dbq-table-parser";
import { formatConciseProvenance, type DbqPromptTeacher } from "@/lib/dbq-types";
import { resolveTopicThemesAndSource } from "@/lib/practice-prefs";
import type { TopicOverview } from "@/lib/types";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import {
  requestGeminiJsonCompletion,
  requestJsonCompletion,
} from "@/server/llm/chat-client";
import {
  createDbqAssetRecord,
  createDbqMediaItem,
  deleteDbqMediaItem,
  listDbqMediaItems,
  updateDbqMediaItem,
} from "@/server/repositories/dbq";
import { createDocument, insertBlocks } from "@/server/repositories/materials";
import { ensureBootstrap } from "@/server/seed";
import {
  applyDbqSubCalibratedGuardrail,
  evaluateDbqSubmission,
} from "@/server/services/dbq-feedback";
import { generateDbqPromptDraft } from "@/server/services/dbq-generator";
import {
  importLocImageToDbqAsset,
  parseLocSearchPayload,
} from "@/server/services/dbq-web-sources";
import { resolveStorageProvider } from "@/server/storage";
import { freshTestDatabasePath } from "./test-database";

describe("DBQ 非文字史料、多模態視覺、圖表轉換與官網檢索", () => {
  const originalDbPath = process.env.APP_DATABASE_PATH;
  const originalLlmProvider = process.env.LLM_PROVIDER;
  const originalAdminToken = process.env.ADMIN_TOKEN;
  const originalUploadsDir = process.env.APP_UPLOADS_DIR;

  beforeEach(() => {
    process.env.APP_DATABASE_PATH = freshTestDatabasePath("dbq-multimodal");
    process.env.LLM_PROVIDER = "mock";
    process.env.ADMIN_TOKEN = "test-admin-token-for-dbq-multimodal-123";
    process.env.APP_UPLOADS_DIR = `${process.env.APP_DATABASE_PATH}.uploads`;
    closeDefaultDatabase();
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    vi.restoreAllMocks();
    if (originalDbPath === undefined) delete process.env.APP_DATABASE_PATH;
    else process.env.APP_DATABASE_PATH = originalDbPath;
    if (originalLlmProvider === undefined) delete process.env.LLM_PROVIDER;
    else process.env.LLM_PROVIDER = originalLlmProvider;
    if (originalAdminToken === undefined) delete process.env.ADMIN_TOKEN;
    else process.env.ADMIN_TOKEN = originalAdminToken;
    if (originalUploadsDir === undefined) delete process.env.APP_UPLOADS_DIR;
    else process.env.APP_UPLOADS_DIR = originalUploadsDir;
  });

  it("parseDelimitedTableText 與 tableToChartData 能正確解析 CSV、TSV 與 Markdown 表格並轉圖表", () => {
    const csv = `年份,"出口總額(億美元)",農業比重%\n1978,"1,200",28%\n1985,"2,500",24%\n1995,"4,800",19%`;
    const parsedCsv = parseDelimitedTableText(csv);
    expect(parsedCsv).not.toBeNull();
    expect(parsedCsv?.headers).toEqual(["年份", "出口總額(億美元)", "農業比重%"]);
    expect(parsedCsv?.rows).toHaveLength(3);
    expect(parsedCsv?.rows[0][1]).toBe("1,200");

    const barChart = tableToChartData(parsedCsv!, "bar", "改革開放經濟指標", "億美元／%");
    expect(barChart).not.toBeNull();
    expect(barChart?.chartType).toBe("bar");
    expect(barChart?.categories).toEqual(["1978", "1985", "1995"]);
    expect(barChart?.series[0].values).toEqual([1200, 2500, 4800]);
    expect(barChart?.series[1].values).toEqual([28, 24, 19]);

    const tsv = "國家\t軍費開支\n英國\t70\n德國\t95";
    const parsedTsv = parseDelimitedTableText(tsv);
    expect(parsedTsv?.rows).toEqual([
      ["英國", "70"],
      ["德國", "95"],
    ]);
    const pieChart = tableToChartData(parsedTsv!, "pie", "1913 年軍費比例");
    expect(pieChart?.series).toHaveLength(1);
    expect(pieChart?.series[0].values).toEqual([70, 95]);

    const md = "| 年份 | 人數 |\n|---|---|\n| 1954 | 50000 |\n| 1961 | 310000 |";
    const parsedMd = parseDelimitedTableText(md);
    expect(parsedMd?.rows).toHaveLength(2);
  });

  it("chat-client 在傳入 images 時正確序列化 Gemini inlineData 與 OpenAI image_url，無圖片時維持純字串", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify({ echoed: body }) }] } }],
          choices: [{ message: { content: JSON.stringify({ echoed: body }) } }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const geminiRes = await requestGeminiJsonCompletion(
      {
        apiKey: "k",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta",
        model: "gemini-2.5-flash",
        timeoutMs: 5000,
      },
      [
        { role: "system", content: "sys" },
        {
          role: "user",
          content: "看圖出題",
          images: [{ mimeType: "image/png", base64: "AAAA", label: "資料 A" }],
        },
      ],
    );
    const geminiParts = (geminiRes.data as { echoed: { contents: { parts: unknown[] }[] } }).echoed
      .contents[0].parts;
    expect(geminiParts).toEqual([
      { text: "看圖出題" },
      { text: "[附圖：資料 A]" },
      { inlineData: { mimeType: "image/png", data: "AAAA" } },
    ]);

    const openAiWithImg = await requestJsonCompletion(
      {
        apiKey: "k",
        baseUrl: "https://api.openai.com/v1",
        model: "gpt-4o",
        timeoutMs: 5000,
      },
      [
        { role: "system", content: "sys" },
        {
          role: "user",
          content: "看圖出題",
          images: [{ mimeType: "image/jpeg", base64: "BBBB", label: "海報" }],
        },
      ],
    );
    const openAiMessages = (openAiWithImg.data as { echoed: { messages: { content: unknown }[] } })
      .echoed.messages;
    expect(Array.isArray(openAiMessages[1].content)).toBe(true);

    const textOnly = await requestJsonCompletion(
      {
        apiKey: "k",
        baseUrl: "https://api.deepseek.com/v1",
        model: "deepseek-chat",
        timeoutMs: 5000,
      },
      [
        { role: "system", content: "sys" },
        { role: "user", content: "純文字提示" },
      ],
    );
    const textMessages = (textOnly.data as { echoed: { messages: { content: unknown }[] } }).echoed
      .messages;
    expect(typeof textMessages[1].content).toBe("string");
  });

  it("dbq_media_library 隔離：未核實圖片對學生回傳 403，核實後容許存取且可供學生出題選用", async () => {
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const locator = await resolveStorageProvider().save("dbq-assets/lib-cartoon.png", pngBytes);
    const asset = createDbqAssetRecord({
      id: "dbqimg_lib_test",
      promptId: null,
      storageLocator: locator,
      mimeType: "image/png",
      altText: "1938 年慕尼黑漫畫",
    });

    const media = createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "cartoon",
      title: "1938 年慕尼黑政治漫畫",
      provenance: "英國報章，1938 年",
      yearLabel: "1938",
      visualSummary: "張伯倫與希特拉談判，捷克代表在門外等候。",
      assetId: asset.id,
      verifiedForStudents: false,
      createdBy: "teacher@school.edu.hk",
    });

    // 未核實：未授權（無教師 token）不可讀取（401），教師帶 token 可讀取（200）
    const unverifiedRes = await getDbqAsset(
      new Request(`http://localhost:3000/api/dbq/assets/${asset.id}`),
      { params: Promise.resolve({ assetId: asset.id }) },
    );
    expect(unverifiedRes.status).toBe(401);

    const teacherPreviewRes = await getDbqAsset(
      new Request(`http://localhost:3000/api/dbq/assets/${asset.id}`, {
        headers: { "x-admin-token": process.env.ADMIN_TOKEN! },
      }),
      { params: Promise.resolve({ assetId: asset.id }) },
    );
    expect(teacherPreviewRes.status).toBe(200);

    // 教師核實後：無綁定 promptId 亦可讀取，且學生出題選用 cartoon-reading 會自動配對該素材
    const verified = updateDbqMediaItem(media.id, { verifiedForStudents: true });
    expect(verified?.verifiedForStudents).toBe(true);
    expect(listDbqMediaItems({ stage: "senior", topicId: "hs-topic-4", verifiedOnly: true })).toHaveLength(1);

    const verifiedRes = await getDbqAsset(
      new Request(`http://localhost:3000/api/dbq/assets/${asset.id}`),
      { params: Promise.resolve({ assetId: asset.id }) },
    );
    expect(verifiedRes.status).toBe(200);

    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "clue-inference",
      subSkills: ["cartoon-reading"],
      preferNonTextFromLibrary: true,
      useWebSources: false,
      actorEmail: "student:s25001",
      status: "published",
      enforceDistributableMaterialsOnly: true,
    });
    expect(outcome.prompt.sources[0].sourceType).toBe("cartoon");
    expect(outcome.prompt.sources[0].imageUrl).toBe(`/api/dbq/assets/${asset.id}`);
    expect(outcome.prompt.sources[0].assetId).toBe(asset.id);

    expect(deleteDbqMediaItem(media.id)).toBe(true);
  });

  it("generateDbqPromptDraft 能掛載教師貼上的數據表與 SVG 圖表並生成題組", async () => {
    const table = parseDelimitedTableText("年份,失業人數(萬)\n1929,150\n1932,1200\n1933,1280")!;
    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "clue-inference",
      subSkills: ["data-trend"],
      pastedTableData: {
        title: "1929–1933 年美國失業人數統計",
        provenance: "美國勞工統計局概要",
        tableData: table,
        chartType: "line",
        unit: "萬人",
      },
      useWebSources: false,
      actorEmail: "teacher@school.edu.hk",
      status: "draft",
    });

    expect(outcome.prompt.sources[0].sourceType).toBe("chart");
    expect(outcome.prompt.sources[0].tableData?.rows).toHaveLength(3);
    expect(outcome.prompt.sources[0].chartData?.chartType).toBe("line");
    expect(outcome.prompt.sources[0].chartData?.unit).toBe("萬人");
  });

  it("DBQ 指定練習範圍時只檢索所選分節教材", async () => {
    ensureBootstrap();
    const document = createDocument({
      fileName: "範圍檢索測試.docx",
      kind: "demo",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      sizeBytes: 1234,
      status: "ready",
      topicId: "hs-topic-4",
    });
    insertBlocks([
      {
        documentId: document.id,
        topicId: "hs-topic-4",
        sectionId: "hs-topic-4-world-war-two",
        order: 1,
        type: "paragraph",
        text: "SCOPE_WW2_ONLY 日本在戰爭期間擴大軍事行動，並於珍珠港事件後與美國交戰。",
        sourceLocation: "測試資料 A",
      },
      {
        documentId: document.id,
        topicId: "hs-topic-4",
        sectionId: "hs-topic-4-cold-war",
        order: 2,
        type: "paragraph",
        text: "SCOPE_COLD_WAR_ONLY 冷戰時期的美蘇關係受意識形態與軍事競爭影響。",
        sourceLocation: "測試資料 B",
      },
    ]);

    const outcome = await generateDbqPromptDraft({
      stage: "senior",
      topicId: "hs-topic-4",
      sectionIds: ["hs-topic-4-world-war-two"],
      skillType: "clue-inference",
      useWebSources: false,
      actorEmail: "student:scope-test",
      status: "draft",
      enforceDistributableMaterialsOnly: false,
    });
    const sourceText = outcome.prompt.sources.map((source) => source.content).join("\n");

    expect(outcome.prompt.sectionIds).toEqual(["hs-topic-4-world-war-two"]);
    expect(sourceText).toContain("SCOPE_WW2_ONLY");
    expect(sourceText).not.toContain("SCOPE_COLD_WAR_ONLY");
  });

  it("parseLocSearchPayload 過濾受限資源並解析建議類型，importLocImageToDbqAsset 拒絕非 loc.gov 與非 HTTPS 網址", async () => {
    const parsed = parseLocSearchPayload(
      {
        results: [
          {
            id: "https://www.loc.gov/item/2010645123/",
            url: "https://www.loc.gov/item/2010645123/",
            title: "World War I Liberty Loan Poster",
            date: "1917",
            subject: ["Posters", "World War, 1914-1918"],
            image_url: [
              "https://tile.loc.gov/image-services/iiif/service:pnp:cph:3g08000/full/pct:12.5/0/default.jpg#h=150&w=100",
              "https://tile.loc.gov/image-services/iiif/service:pnp:cph:3g08000/full/pct:50/0/default.jpg",
            ],
            rights: "No known restrictions on publication.",
            access_restricted: false,
          },
          {
            id: "https://www.loc.gov/item/999/",
            url: "https://www.loc.gov/item/999/",
            title: "Restricted Item",
            image_url: ["https://tile.loc.gov/test.jpg"],
            access_restricted: true,
          },
        ],
      },
      "all",
    );

    expect(parsed).toHaveLength(1);
    expect(parsed[0].suggestedSourceType).toBe("poster");
    expect(parsed[0].imageUrl).toContain("pct:50");

    await expect(
      importLocImageToDbqAsset({
        stage: "senior",
        topicId: "hs-topic-4",
        sourceType: "poster",
        title: "測試惡意網址",
        provenance: "test",
        sourceUrl: "https://www.loc.gov/item/1/",
        imageUrl: "https://127.0.0.1/secret.png",
        createdBy: "teacher@school.edu.hk",
      }),
    ).rejects.toThrow();

    await expect(
      importLocImageToDbqAsset({
        stage: "senior",
        topicId: "hs-topic-4",
        sourceType: "poster",
        title: "測試非官方網址",
        provenance: "test",
        sourceUrl: "https://www.loc.gov/item/1/",
        imageUrl: "http://www.loc.gov/test.png",
        createdBy: "teacher@school.edu.hk",
      }),
    ).rejects.toThrow();
  });

  it("dbq-feedback 對 poster 觸發視覺線索護欄並將 chartData 序列化送入批改", async () => {
    const mockPrompt: DbqPromptTeacher = {
      id: "dbq_poster_test",
      title: "戰時海報與經濟統計分析",
      stage: "senior",
      topicId: "hs-topic-4",
      sectionIds: [],
      skillType: "clue-inference",
      subSkills: ["cartoon-reading"],
      sources: [
        {
          label: "資料 A",
          title: "1917 年募債海報",
          provenance: "Library of Congress",
          sourceType: "poster",
          content: "海報呼籲民眾購買自由債券支持前線作戰。",
          imageAlt: "海報中央為自由女神指著前方，底部寫有 Buy Liberty Bonds。",
        },
        {
          label: "資料 B",
          title: "戰時軍費變化",
          provenance: "財政統計",
          sourceType: "chart",
          content: "各國軍費急升。",
          chartData: {
            chartType: "bar",
            unit: "億美元",
            categories: ["1914", "1918"],
            series: [{ name: "軍費", values: [12, 48] }],
          },
        },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "根據資料 A，海報如何動員民眾參與戰爭？（3分）",
          marks: 3,
          skillHint: "",
          markingPoints: ["指出自由女神與募債標語之視覺及文字線索"],
        },
      ],
      maxMarks: 3,
      rubricNotes: "",
      status: "published",
      createdBy: "teacher",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const guarded = applyDbqSubCalibratedGuardrail({
      prompt: mockPrompt,
      sub: mockPrompt.subQuestions[0],
      answer: "支持戰爭。",
      verbatim: false,
      fb: {
        subQuestionId: "q1",
        label: "(a)",
        score: 3,
        maxMarks: 3,
        strengths: [],
        gaps: [],
        suggestion: "",
        referencePoints: [],
      },
    });
    expect(guarded.score).toBeLessThanOrEqual(1);
    expect(guarded.strategyTipKey).toBe("cartoon-no-visual-clue");

    const evaluated = await evaluateDbqSubmission({
      prompt: mockPrompt,
      answers: { q1: "海報以自由女神象徵並呼籲購買自由債券，動員民眾出資支援前線。" },
    });
    expect(evaluated.feedback.totalScore).toBeGreaterThan(0);
  });

  it("formatConciseProvenance 濃縮冗長出處為取材自／改寫自，且練習範圍預設不全選", () => {
    expect(formatConciseProvenance("校本整理自 1970 至 1980 年代初香港輿論評述")).toBe(
      "取材自1970 至 1980 年代初香港輿論評述",
    );
    expect(formatConciseProvenance("Library of Congress（No known restrictions on publication.）")).toBe(
      "取材自美國國會圖書館",
    );
    expect(formatConciseProvenance("改寫自 1938 年英國外交檔案紀錄與國會演說長篇彙編（附錄三）", 20).length).toBeLessThanOrEqual(20);

    const topicMock = {
      id: "topic-5",
      title: "文藝復興",
      description: "",
      level: 2,
      sortOrder: 5,
      published: true,
      questionCount: 10,
      sectionCount: 2,
      materialBlockCount: 10,
      studentMaterialBlockCount: 10,
      sections: [
        {
          id: "sec-1",
          title: "人文主義",
          summary: "",
          questionCount: 5,
          materialBlockCount: 5,
          studentMaterialBlockCount: 5,
          published: true,
          children: [],
        },
      ],
    } as unknown as TopicOverview;
    const resolved = resolveTopicThemesAndSource(topicMock, false);
    expect(resolved.defaultSelectedIds).toEqual([]);
  });
});
