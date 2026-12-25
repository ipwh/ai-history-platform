import { describe, expect, it } from "vitest";

import {
  computeImageTextStatus,
  lookupHkHistoryTranslation,
  normalizeToHkTraditionalChinese,
  stripInternalCalloutFields,
  verifyAndNormalizeImageTextCallouts,
} from "../src/lib/dbq-image-terminology";
import {
  applyCuratedDbqImageTranslations,
  resolveDbqImageTranslationDisplay,
  resolveDbqSourceAuthenticity,
} from "../src/lib/dbq-source-display";
import type { DbqImageTextCallout, DbqSource } from "../src/lib/dbq-types";
import {
  backfillMissingImageTextTranslations,
  sanitizeAiReconstructionProvenance,
} from "../src/server/services/dbq-generator";

function makeCartoonSource(overrides: Partial<DbqSource> = {}): DbqSource {
  return {
    label: "資料 A",
    title: "1930 年代國際聯盟政治漫畫",
    provenance: "歷史報章政治漫畫",
    content: "政治漫畫",
    sourceType: "cartoon",
    sourceAuthenticity: "verified-archival-source",
    imageUrl: "https://example.org/original-cartoon.png",
    ...overrides,
  };
}

describe("DBQ Image Text Recognition & Traditional Chinese Translation Quality", () => {
  it("translates curated case dbq_e006807331104ae3 (League of Nations → 國際聯盟, tree trunk) non-destructively", () => {
    const originalUrl = "https://example.org/league-cartoon.png";
    const [updated] = applyCuratedDbqImageTranslations("dbq_e006807331104ae3", [
      makeCartoonSource({ imageUrl: originalUrl }),
    ]);

    expect(updated.imageUrl).toBe(originalUrl);
    expect(updated.imageTextTranslation).toContain("League of Nations");
    expect(updated.imageTextTranslation).toContain("國際聯盟");
    expect(updated.imageTextTranslation).toContain("樹幹");
    expect(updated.imageTextCallouts?.[0]).toMatchObject({
      originalText: "League of Nations",
      translation: "國際聯盟",
      objectLocation: "威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）",
      textRole: "object-label",
      ocrConfidence: "high",
      translationConfidence: "high",
      translationSource: "curated",
      verificationStatus: "verified-translation",
    });
    expect(updated.imageTextCallouts?.[0].objectLocation).toContain("橄欖枝");
    expect(updated.imageTextCallouts?.[0].objectLocation).toContain("樹幹");
    const box = updated.imageTextCallouts?.[0].boundingBox;
    expect(box).toBeDefined();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(1);
    expect(box!.y + box!.height).toBeLessThanOrEqual(1);
    expect(updated.imageTextStatus).toBe("complete");
  });

  it("translates curated case dbq_6c55e5f92a894591 (CHINA → 中國) and preserves original image", () => {
    const originalUrl = "https://example.org/china-cartoon.png";
    const [updated] = applyCuratedDbqImageTranslations("dbq_6c55e5f92a894591", [
      makeCartoonSource({
        title: "近代中國局勢政治漫畫",
        imageUrl: originalUrl,
      }),
    ]);

    expect(updated.imageUrl).toBe(originalUrl);
    expect(updated.imageTextTranslation).toContain("CHINA：中國");
    expect(updated.imageTextCallouts?.[0]).toMatchObject({
      originalText: "CHINA",
      translation: "中國",
      verificationStatus: "verified-translation",
    });
    expect(updated.imageTextCallouts?.[1]).toMatchObject({
      originalText: "Valtman'78",
      translation: "瓦爾特曼 1978 年署名（漫畫家簽名）",
      textRole: "caption",
      verificationStatus: "verified-translation",
    });
    for (const c of updated.imageTextCallouts ?? []) {
      expect(c.boundingBox).toBeDefined();
      expect(c.boundingBox!.x + c.boundingBox!.width).toBeLessThanOrEqual(1);
      expect(c.boundingBox!.y + c.boundingBox!.height).toBeLessThanOrEqual(1);
    }
    expect(updated.imageTextStatus).toBe("complete");
  });

  it("normalizes Mainland/Simplified terminology to Hong Kong Traditional Chinese", () => {
    expect(normalizeToHkTraditionalChinese("希特勒与斯大林签订协议")).toBe(
      "希特拉与史太林签订協定",
    );
    expect(normalizeToHkTraditionalChinese("丘吉尔反对绥靖政策")).toBe(
      "邱吉爾反对綏靖政策",
    );
    expect(normalizeToHkTraditionalChinese("朝鲜战争与马歇尔计划")).toBe(
      "韓戰与馬歇爾計劃",
    );
    expect(normalizeToHkTraditionalChinese("凡尔赛条约及国际联盟")).toBe(
      "凡爾賽條約及國際聯盟",
    );
    expect(normalizeToHkTraditionalChinese("義大利")).toBe("意大利");
  });

  it("looks up established Hong Kong historical proper nouns, treaties, and institutions", () => {
    expect(lookupHkHistoryTranslation("League of Nations")).toBe("國際聯盟");
    expect(lookupHkHistoryTranslation("Treaty of Versailles")).toBe("《凡爾賽條約》");
    expect(lookupHkHistoryTranslation("NATO")).toBe("北大西洋公約組織");
    expect(lookupHkHistoryTranslation("Legislative Council", { year: 1985 })).toBe("立法局");
    expect(lookupHkHistoryTranslation("Legislative Council", { year: 2005 })).toBe("立法會");
    expect(lookupHkHistoryTranslation("Legislative Council")).toBeNull();
    expect(lookupHkHistoryTranslation("Executive Council", { year: 1980 })).toBe("行政局");
    expect(lookupHkHistoryTranslation("Executive Council", { year: 2000 })).toBe("行政會議");
    expect(lookupHkHistoryTranslation("Executive Council")).toBeNull();
    expect(lookupHkHistoryTranslation("Allies", { year: 1916 })).toBe("協約國");
    expect(lookupHkHistoryTranslation("Allies", { year: 1943 })).toBe("同盟國");
    expect(lookupHkHistoryTranslation("Allies")).toBeNull();
    expect(lookupHkHistoryTranslation("Hitler")).toBe("希特拉");
    expect(lookupHkHistoryTranslation("Manchuria")).toBe("滿洲");
  });

  it("keeps original text and marks pending-verification when era-dependent terms lack historical year context", () => {
    const [ambiguous] = verifyAndNormalizeImageTextCallouts([
      {
        originalText: "Legislative Council",
        translation: "",
        objectLocation: "牌匾",
        confidence: "high",
      },
    ]);
    expect(ambiguous.translation).toBe("Legislative Council");
    expect(ambiguous.verificationStatus).toBe("pending-verification");
    expect(ambiguous.translationConfidence).toBe("low");
    expect(
      computeImageTextStatus(makeCartoonSource({ imageTextCallouts: [ambiguous] })),
    ).toBe("partial-uncertain");

    const [pre1997] = verifyAndNormalizeImageTextCallouts(
      [{ originalText: "Legislative Council", translation: "", objectLocation: "牌匾", confidence: "high" }],
      { provenance: "1985年香港報章漫畫" },
    );
    expect(pre1997.translation).toBe("立法局");
    expect(pre1997.verificationStatus).toBe("verified-translation");

    const [post1997] = verifyAndNormalizeImageTextCallouts(
      [{ originalText: "Legislative Council", translation: "", objectLocation: "牌匾", confidence: "high" }],
      { provenance: "2005年香港報章漫畫" },
    );
    expect(post1997.translation).toBe("立法會");
    expect(post1997.verificationStatus).toBe("verified-translation");
  });

  it("preserves multiple labels, dates, numbers, and duplicate text in distinct locations while deduplicating identical pairs", () => {
    const callouts: DbqImageTextCallout[] = [
      {
        originalText: "CHINA",
        translation: "中國",
        objectLocation: "左側人物外套標籤",
        confidence: "high",
        textRole: "entity-name",
      },
      {
        originalText: "CHINA",
        translation: "中國",
        objectLocation: "左側人物外套標籤", // 相同位置 → 去重
        confidence: "high",
        textRole: "entity-name",
      },
      {
        originalText: "CHINA",
        translation: "中國",
        objectLocation: "右側旗幟標籤", // 不同位置 → 保留
        confidence: "high",
        textRole: "object-label",
      },
      {
        originalText: "1931",
        translation: "1931年",
        objectLocation: "右下角日期標示",
        confidence: "high",
        textRole: "date",
      },
      {
        originalText: "50%",
        translation: "50%",
        objectLocation: "圖表縱軸數值",
        confidence: "high",
        textRole: "number-unit",
      },
    ];

    const normalized = verifyAndNormalizeImageTextCallouts(callouts);
    expect(normalized).toHaveLength(4);
    expect(normalized.filter((c) => c.originalText === "CHINA")).toHaveLength(2);
    expect(normalized.some((c) => c.textRole === "date" && c.originalText === "1931")).toBe(true);
    expect(normalized.some((c) => c.textRole === "number-unit" && c.originalText === "50%")).toBe(true);
  });

  it("never upgrades low-confidence OCR to verified-translation and flags partial-uncertain status", () => {
    const callouts = verifyAndNormalizeImageTextCallouts([
      {
        originalText: "M?nch?",
        translation: "疑似地名（原文模糊）",
        objectLocation: "背景地圖右上角",
        confidence: "low",
        ocrConfidence: "low",
        verificationStatus: "verified-translation",
      },
    ]);

    expect(callouts[0].verificationStatus).toBe("uncertain");
    expect(callouts[0].confidence).toBe("low");
    expect(callouts[0].translationConfidence).toBe("low");

    const status = computeImageTextStatus(
      makeCartoonSource({ imageTextCallouts: callouts }),
    );
    expect(status).toBe("partial-uncertain");
  });

  it("marks untranslated identical English labels as untranslated and missing text as missing-translation", () => {
    const [untranslated] = verifyAndNormalizeImageTextCallouts([
      {
        originalText: "UnknownSloganXYZ",
        translation: "UnknownSloganXYZ",
        objectLocation: "上方橫額",
        confidence: "medium",
      },
    ]);
    expect(untranslated.verificationStatus).toBe("untranslated");

    expect(computeImageTextStatus(makeCartoonSource())).toBe("missing-translation");
  });

  it("strips internal reviewerNote before exposing callouts to students (even for non-curated IDs)", () => {
    const [sanitized] = applyCuratedDbqImageTranslations("dbq_custom_non_curated", [
      makeCartoonSource({
        imageTextCallouts: [
          {
            originalText: "Appeasement",
            translation: "綏靖政策",
            objectLocation: "標語牌",
            confidence: "high",
            reviewerNote: "INTERNAL-TEACHER-ONLY-NOTE",
          },
        ],
      }),
    ]);

    expect(sanitized.imageTextCallouts?.[0].reviewerNote).toBeUndefined();
    expect(stripInternalCalloutFields(sanitized.imageTextCallouts)?.[0].reviewerNote).toBeUndefined();
  });

  it("handles long Traditional Chinese translations without truncating valid callout fields", () => {
    const longTrans = "這是一段相當長的諷刺對話繁體中文譯註，用於測試手機與桌面版面換行及資料契約相容性，不會被意外截斷。".repeat(2);
    const [result] = verifyAndNormalizeImageTextCallouts([
      {
        originalText: "Long satirical speech bubble text from the 1938 cartoon",
        translation: longTrans,
        objectLocation: "中央人物對話氣泡",
        confidence: "medium",
        textRole: "speech-bubble",
      },
    ]);
    expect(result.translation).toBe(longTrans);
    expect(result.textRole).toBe("speech-bubble");
  });

  it("supports both structured { translation, callouts } and legacy string responses in backfillMissingImageTextTranslations", async () => {
    const img = {
      label: "資料 A：測試漫畫",
      mimeType: "image/png" as const,
      base64: "AAAA",
    };

    const structured = await backfillMissingImageTextTranslations({
      sources: [makeCartoonSource({ title: "測試漫畫" })],
      visionImages: [img],
      usedVision: true,
      nonTextDirectives: [{ slotIndex: 0, slotLabel: "資料 A", title: "測試漫畫" }],
      translateFn: async () => ({
        translation: "League of Nations：國際聯盟（樹幹）",
        callouts: [
          {
            originalText: "League of Nations",
            translation: "國際聯盟",
            objectLocation: "樹幹",
            confidence: "high",
            textRole: "object-label",
            ocrConfidence: "high",
            translationConfidence: "high",
          },
        ],
      }),
    });
    expect(structured[0].imageTextStatus).toBe("complete");
    expect(structured[0].imageTextCallouts?.[0].translationSource).toBe("vision-model");

    const noneRes = await backfillMissingImageTextTranslations({
      sources: [makeCartoonSource({ title: "測試漫畫" })],
      visionImages: [img],
      usedVision: true,
      nonTextDirectives: [{ slotIndex: 0, slotLabel: "資料 A", title: "測試漫畫" }],
      translateFn: async () => "NONE",
    });
    expect(noneRes[0].imageTextStatus).toBe("no-foreign-text");
  });

  it("keeps translation verification strictly separate from sourceAuthenticity", () => {
    const [aiCartoon] = applyCuratedDbqImageTranslations("dbq_e006807331104ae3", [
      makeCartoonSource({
        sourceAuthenticity: "ai-reconstruction",
        provenance: "AI 創作歷史情境（非真實史料）",
      }),
    ]);

    expect(aiCartoon.imageTextCallouts?.[0].verificationStatus).toBe("verified-translation");
    const badge = resolveDbqSourceAuthenticity(aiCartoon);
    expect(badge.isAiReconstruction).toBe(true);
    expect(badge.isVerified).toBe(false);
    expect(badge.label).toBe("AI 創作歷史情境（非真實史料）");
  });

  it("deduplicates overlapping imageTextTranslation and imageTextCallouts (single source of truth)", () => {
    const display = resolveDbqImageTranslationDisplay({
      imageTextTranslation:
        "League of Nations：國際聯盟（標示於樹幹）\nLeague of Nations：國際聯盟（標示於橄欖枝主幹）\nPeace：和平（頂部標題）",
      imageTextCallouts: [
        {
          originalText: "League of Nations",
          translation: "國際聯盟",
          objectLocation: "威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）",
          confidence: "high",
          translationSource: "curated",
          verificationStatus: "verified-translation",
        },
      ],
    });

    expect(display.callouts).toHaveLength(1);
    expect(display.callouts[0].translation).toBe("國際聯盟");
    // 已涵蓋於 callout 的兩行舊譯註必須略過；未結構化的 Peace 行必須保留且只出現一次
    expect(display.residualTranslationLines).toEqual(["Peace：和平（頂部標題）"]);
  });

  it("replaces stale vision-model callout with curated rule instead of creating duplicate entries", () => {
    const [updated] = applyCuratedDbqImageTranslations("dbq_e006807331104ae3", [
      makeCartoonSource({
        imageTextTranslation: "League of Nations：國際聯盟（樹幹）",
        imageTextCallouts: [
          {
            originalText: "League of Nations",
            translation: "國際聯盟",
            objectLocation: "樹幹",
            confidence: "medium",
            translationSource: "vision-model",
            verificationStatus: "verified-translation",
          },
        ],
      }),
    ]);

    expect(updated.imageTextCallouts).toHaveLength(1);
    expect(updated.imageTextCallouts?.[0].objectLocation).toBe(
      "威爾遜雙手遞向和平鴿的粗大橄欖枝主幹（樹幹狀枝幹）",
    );
    expect((updated.imageTextTranslation?.match(/國際聯盟/g) ?? []).length).toBe(1);
  });

  it("renders legacy-only imageTextTranslation once when no callouts exist", () => {
    const display = resolveDbqImageTranslationDisplay({
      imageTextTranslation: "CHINA：中國\nCHINA：中國\nPEACE：和平",
    });

    expect(display.callouts).toHaveLength(0);
    expect(display.residualTranslationLines).toEqual(["CHINA：中國", "PEACE：和平"]);
  });

  it("applies asset-level curated translation for 1913 Punch cartoon dbqimg_22b9e01069344050 without duplicates", () => {
    const [updated] = applyCuratedDbqImageTranslations("dbq_f75573e3aad149d3", [
      makeCartoonSource({
        title: "《笨拙》雜誌諷刺漫畫",
        provenance: "英國《Punch》雜誌（1913年9月）",
        assetId: "dbqimg_22b9e01069344050",
        imageUrl: "/api/dbq/assets/dbqimg_22b9e01069344050",
      }),
    ]);

    expect(updated.imageTextStatus).toBe("complete");
    expect(updated.imageTextCallouts?.map((c) => c.originalText)).toEqual([
      "The Unspeakable Turk.",
      "DEUTSCHLAND UEBER ALLES.",
    ]);
    const display = resolveDbqImageTranslationDisplay(updated);
    expect(display.callouts).toHaveLength(2);
    expect(display.residualTranslationLines).toHaveLength(0);
  });

  it("sanitizes fabricated dataset versions and future years on ai-reconstruction sources while preserving verified sources", () => {
    const sanitized = sanitizeAiReconstructionProvenance({
      label: "資料 B",
      title: "法美現役軍事人員統計",
      provenance: "Correlates of War 7.0（2026）",
      provenanceMeta: { year: "2026", publisher: "Correlates of War 7.0" },
      content: "軍事人員統計表",
      sourceType: "table",
      sourceAuthenticity: "ai-reconstruction",
    });
    expect(sanitized.provenance).toBe("歷史統計數據（AI 整理教學示意表，非原始數據集）");
    expect(sanitized.provenanceMeta?.year).toBe("");

    const verified = sanitizeAiReconstructionProvenance({
      label: "資料 B",
      title: "英國《Punch》漫畫",
      provenance: "Correlates of War 6.0（2020）",
      content: "已核實史料",
      sourceType: "table",
      sourceAuthenticity: "verified-archival-source",
    });
    expect(verified.provenance).toBe("Correlates of War 6.0（2020）");
  });
});
