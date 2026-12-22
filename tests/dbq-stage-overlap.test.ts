import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { GET as getStudentDbqPrompts } from "@/app/api/dbq/prompts/route";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import { createDbqMediaItem } from "@/server/repositories/dbq";
import {
  isMaterialEligibleForCrossStageTopic,
  relatedStageTopicPairs,
  relatedTopicIds,
} from "@/server/seed/stage-overlap";

describe("跨階段 DBQ 史料精準共用規則", () => {
  let tempDir: string;
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    closeDefaultDatabase();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "hk-history-dbq-overlap-"));
    for (const key of [
      "APP_DATABASE_PATH",
      "APP_UPLOADS_DIR",
      "HISTORY_ALLOW_UNSAFE_DEMO_MODE",
      "LLM_PROVIDER",
      "AUTH_SECRET",
      "GOOGLE_CLIENT_ID",
      "GOOGLE_CLIENT_SECRET",
    ]) {
      savedEnv[key] = process.env[key];
    }
    process.env.APP_DATABASE_PATH = path.join(tempDir, "test.db");
    process.env.APP_UPLOADS_DIR = path.join(tempDir, "uploads");
    process.env.HISTORY_ALLOW_UNSAFE_DEMO_MODE = "true";
    process.env.LLM_PROVIDER = "mock";
    delete process.env.AUTH_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // Windows 暫存檔清理容錯
    }
  });

  it("hs-topic-4 與 topic-9/10 按時期與子主題嚴格分流", () => {
    expect(
      isMaterialEligibleForCrossStageTopic("topic-9", {
        topicId: "hs-topic-4",
        title: "1914 年巴爾幹同盟危機漫畫",
        yearLabel: "1914",
      }),
    ).toBe(true);
    expect(
      isMaterialEligibleForCrossStageTopic("topic-9", {
        topicId: "hs-topic-4",
        title: "1962 年古巴導彈危機海報",
        yearLabel: "1962",
      }),
    ).toBe(false);

    expect(
      isMaterialEligibleForCrossStageTopic("topic-10", {
        topicId: "hs-topic-4",
        title: "1962 年古巴導彈危機海報",
        yearLabel: "1962",
      }),
    ).toBe(true);
    expect(
      isMaterialEligibleForCrossStageTopic("topic-10", {
        topicId: "hs-topic-4",
        title: "1914 年凡爾賽與一戰宣傳畫",
        yearLabel: "1914",
      }),
    ).toBe(false);
    // 沒有關鍵詞與年份的 hs-topic-4 項目在 topic-10 採 fail-closed
    expect(
      isMaterialEligibleForCrossStageTopic("topic-10", {
        topicId: "hs-topic-4",
        title: "未知年份國際局勢漫畫",
      }),
    ).toBe(false);
  });

  it("topic-11 僅共用全球／聯合國協作，排除 5.1 歐洲經濟統合", () => {
    expect(
      isMaterialEligibleForCrossStageTopic("topic-11", {
        topicId: "hs-topic-5",
        title: "1992 年聯合國里約地球高峰會",
        yearLabel: "1992",
      }),
    ).toBe(true);
    expect(
      isMaterialEligibleForCrossStageTopic("topic-11", {
        topicId: "hs-topic-5",
        title: "歐洲聯盟擴張年表",
        yearRange: "1957–1995",
      }),
    ).toBe(false);
    expect(
      isMaterialEligibleForCrossStageTopic("topic-11", {
        topicId: "hs-topic-5",
        title: "歐洲煤鋼共同體成立",
        yearLabel: "1951",
      }),
    ).toBe(false);
  });

  it("topic-8 不再與 hs-topic-1 跨階段共用，且 relatedStageTopicPairs 會按高中分節收窄", () => {
    expect(relatedTopicIds("topic-8")).toEqual(["topic-8"]);
    expect(
      isMaterialEligibleForCrossStageTopic("topic-8", {
        topicId: "hs-topic-1",
        title: "戰後香港人口變化",
        yearRange: "1945–1996",
      }),
    ).toBe(false);

    expect(
      relatedStageTopicPairs("senior", "hs-topic-4", ["hs-topic-4-cold-war"]),
    ).toEqual([
      { stage: "senior", topicId: "hs-topic-4" },
      { stage: "junior", topicId: "topic-10" },
    ]);
    expect(
      relatedStageTopicPairs("senior", "hs-topic-4", ["hs-topic-4-paris"]),
    ).toEqual([
      { stage: "senior", topicId: "hs-topic-4" },
      { stage: "junior", topicId: "topic-9" },
    ]);
    expect(
      relatedStageTopicPairs("senior", "hs-topic-5", ["hs-topic-5-economic"]),
    ).toEqual([{ stage: "senior", topicId: "hs-topic-5" }]);
    expect(
      relatedStageTopicPairs("senior", "hs-topic-5", ["hs-topic-5-health-tech"]),
    ).toEqual([
      { stage: "senior", topicId: "hs-topic-5" },
      { stage: "junior", topicId: "topic-11" },
    ]);
  });

  it("GET /api/dbq/prompts 的 verifiedMediaCountsByTopic 與精準共用口徑一致", async () => {
    const mkTable = (n: number) => ({
      headers: ["年份", "數據"],
      rows: [["1950", String(n)]],
    });

    // 新增至 hs-topic-4：1 項一戰、1 項冷戰
    createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "table",
      title: "第一次世界大戰動員人數",
      provenance: "校本",
      yearLabel: "1914–1918",
      tableData: mkTable(1),
      verifiedForStudents: true,
    });
    createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-4",
      sourceType: "table",
      title: "冷戰期間美蘇核彈頭存量",
      provenance: "校本",
      yearLabel: "1960–1985",
      tableData: mkTable(2),
      verifiedForStudents: true,
    });
    // 新增至 hs-topic-5：1 項歐盟、1 項聯合國／世衛
    createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-5",
      sourceType: "table",
      title: "歐洲聯盟成員國數目變化",
      provenance: "校本",
      yearLabel: "1957–1995",
      tableData: mkTable(3),
      verifiedForStudents: true,
    });
    createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-5",
      sourceType: "table",
      title: "世界衛生組織天花呈報個案",
      provenance: "校本",
      yearLabel: "1960–1980",
      tableData: mkTable(4),
      verifiedForStudents: true,
    });
    // 新增至 hs-topic-1：1 項戰後香港
    createDbqMediaItem({
      stage: "senior",
      topicId: "hs-topic-1",
      sourceType: "table",
      title: "戰後香港人口增長統計",
      provenance: "校本",
      yearLabel: "1945–1996",
      tableData: mkTable(5),
      verifiedForStudents: true,
    });

    const res = await getStudentDbqPrompts(
      new Request("http://localhost/api/dbq/prompts?learnerId=test-learner-overlap"),
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      aiCapabilities: { verifiedMediaCountsByTopic: Record<string, number> };
    };
    const counts = json.aiCapabilities.verifiedMediaCountsByTopic;

    expect(counts["hs-topic-4"]).toBe(2);
    expect(counts["topic-9"]).toBe(1);
    expect(counts["topic-10"]).toBe(1);
    expect(counts["hs-topic-5"]).toBe(2);
    expect(counts["topic-11"]).toBe(1);
    expect(counts["hs-topic-1"]).toBe(1);
    expect(counts["topic-12"]).toBe(1);
    expect(counts["topic-8"] ?? 0).toBe(0);
  });
});
