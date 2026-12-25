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
  pickVerifiedMediaForSubSkills,
  sanitizeAiReconstructionProvenance,
} from "../src/server/services/dbq-generator";
import { findCuratedImageTextTranslation } from "../src/server/seed/hkdse-public-domain-files";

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
      sourceUrl: "https://avalon.law.yale.edu/20th_century/leagcov.asp",
      content: "已核實史料",
      sourceType: "text",
      sourceAuthenticity: "verified-published-source",
    });
    expect(verified.provenance).toBe("Correlates of War 6.0（2020）");
    expect(verified.sourceUrl).toBe("https://avalon.law.yale.edu/20th_century/leagcov.asp");

    const aiTextWithUrl = sanitizeAiReconstructionProvenance({
      label: "資料 C",
      title: "甘迺迪談古巴導彈危機",
      provenance: "改寫自新聞報道",
      sourceUrl: "https://www.bbc.com/zhongwen/trad/world-39770866",
      content: "改寫演說內容",
      sourceType: "speech",
      sourceAuthenticity: "ai-reconstruction",
    });
    expect(aiTextWithUrl.sourceUrl).toBeUndefined();
  });

  it("reuses Valtman 1978 curated translations for duplicate assetId dbqimg_a87739a54fa04352 without duplicates", () => {
    const [updated] = applyCuratedDbqImageTranslations("dbq_8621ab311f044643", [
      makeCartoonSource({
        title: "中蘇對立政治漫畫",
        provenance: "1978年美國政治漫畫家瓦爾特曼作品",
        assetId: "dbqimg_a87739a54fa04352",
        imageUrl: "/api/dbq/assets/dbqimg_a87739a54fa04352",
      }),
    ]);

    expect(updated.imageTextStatus).toBe("complete");
    const display = resolveDbqImageTranslationDisplay(updated);
    expect(display.callouts.map((c) => c.originalText)).toEqual(["CHINA", "Valtman'78"]);
    expect(display.residualTranslationLines).toHaveLength(0);
  });

  it("applies curated translation for dbqimg_bfa9d3635676470e without duplicates", () => {
    const [updated] = applyCuratedDbqImageTranslations("dbq_7ce2c5594f6349c7", [
      makeCartoonSource({
        title: "1994年全球工業與環境漫畫",
        provenance: "CAGLECARTOONS.COM（1994）",
        assetId: "dbqimg_bfa9d3635676470e",
        imageUrl: "/api/dbq/assets/dbqimg_bfa9d3635676470e",
      }),
    ]);

    expect(updated.imageTextStatus).toBe("complete");
    const display = resolveDbqImageTranslationDisplay(updated);
    expect(display.callouts.map((c) => c.originalText)).toEqual([
      "INDUSTRIALIZED COUNTRY",
      "DEVELOPING COUNTRY",
      "CAGLECARTOONS.COM",
    ]);
    expect(display.residualTranslationLines).toHaveLength(0);
  });

  it("runs Vision OCR backfill when main generation falls back to text-only if allowBackfillWithoutMainVision is enabled", async () => {
    const source = makeCartoonSource({
      title: "1957年歐洲統合漫畫",
      assetId: "dbqimg_61d6823e422d40fc",
      imageUrl: "/api/dbq/assets/dbqimg_61d6823e422d40fc",
    });
    const visionImage = {
      label: "資料 A：1957年歐洲統合漫畫",
      mimeType: "image/png" as const,
      base64: "iVBORw0KGgo=",
    };

    const [updated] = await backfillMissingImageTextTranslations({
      sources: [source],
      visionImages: [visionImage],
      usedVision: false,
      allowBackfillWithoutMainVision: true,
      nonTextDirectives: [
        { slotIndex: 0, slotLabel: "資料 A", title: "1957年歐洲統合漫畫" },
      ],
      translateFn: async () => ({
        callouts: [
          {
            originalText: "COMMON MARKET",
            translation: "共同市場",
            objectLocation: "畫面中央標牌",
            confidence: "high" as const,
          },
        ],
      }),
    });

    expect(updated.imageTextStatus).toBe("complete");
    expect(updated.imageTextCallouts?.[0]?.translation).toBe("共同市場");
  });

  it("prioritizes EU/Treaty of Rome cartoon over off-focus pollution cartoon when customFocus specifies 歐洲統合與羅馬條約", () => {
    const baseItem = {
      stage: "senior" as const,
      topicId: "hs-topic-5",
      sourceType: "cartoon" as const,
      provenance: "檔案館",
      sourceUrl: null,
      imageUrl: "/api/dbq/assets/dbqimg_61d6823e422d40fc",
      originType: "loc-public-domain" as const,
      createdBy: "admin",
      tableData: null,
      chartData: null,
      verifiedForStudents: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      tags: [],
    };
    const pollutionCartoon = {
      ...baseItem,
      id: "dbqmedia_pollution",
      assetId: "dbqimg_bfa9d3635676470e",
      title: "1994年國際環境合作與工業污染漫畫",
      yearLabel: "1994",
      visualSummary: "國際合作議題中的工業化國家與發展中國家污染責任分歧",
    };
    const euCartoon = {
      ...baseItem,
      id: "dbqmedia_eu_1957",
      assetId: "dbqimg_61d6823e422d40fc",
      title: "1957年歐洲統合與《羅馬條約》政治漫畫",
      yearLabel: "1957",
      visualSummary: "歐洲六國推動共同市場與歐洲統合的合作前景",
    };

    const picked = pickVerifiedMediaForSubSkills(
      [pollutionCartoon, euCartoon],
      ["cartoon-reading"],
      "歐洲統合與羅馬條約",
      "國際社會與合作",
    );

    expect(picked?.id).toBe("dbqmedia_eu_1957");
  });

  it("applies curated translation for 1911 Cutting It Off cartoon dbqimg_f5f14431138f4bcf without duplicates", () => {
    const [updated] = applyCuratedDbqImageTranslations("dbq_7231284ab3554f84", [
      makeCartoonSource({
        title: "《剪掉它》政治漫畫",
        provenance: "1911年美國《明尼阿波利斯日報》政治漫畫",
        assetId: "dbqimg_f5f14431138f4bcf",
        imageUrl: "/api/dbq/assets/dbqimg_f5f14431138f4bcf",
      }),
    ]);

    expect(updated.imageTextStatus).toBe("complete");
    const display = resolveDbqImageTranslationDisplay(updated);
    expect(display.callouts.map((c) => c.originalText)).toEqual([
      "CUTTING IT OFF.",
      "CHINA",
      "Despotism",
      "SELF-GOVERNMENT",
    ]);
    expect(display.residualTranslationLines).toHaveLength(0);
  });

  it("applies curated translation for 2004 Cox & Forkum cartoon dbqimg_0300f89e446a4c01 without duplicates", () => {
    const [updated] = applyCuratedDbqImageTranslations("dbq_9c7cf6e80d1f46cf", [
      makeCartoonSource({
        title: "2004年美國政治漫畫（Cox & Forkum 作）",
        provenance: "Cox & Forkum（2004）",
        assetId: "dbqimg_0300f89e446a4c01",
        imageUrl: "/api/dbq/assets/dbqimg_0300f89e446a4c01",
      }),
    ]);

    expect(updated.imageTextStatus).toBe("complete");
    const display = resolveDbqImageTranslationDisplay(updated);
    expect(display.callouts.map((c) => c.originalText)).toEqual([
      "U.N. NUCLEAR WATCHDOG",
      "IRAN",
      "Cox & Forkum ©2004",
    ]);
    expect(display.residualTranslationLines).toHaveLength(0);
  });

  it("applies curated translation for 1919 Punch dove cartoon dbqimg_66c77086cf6641fd without duplicates", () => {
    const [updated] = applyCuratedDbqImageTranslations("dbq_bea7db5a6251405d", [
      makeCartoonSource({
        title: "《負擔過重》政治漫畫",
        provenance: "1919年3月英國《Punch》雜誌政治漫畫",
        assetId: "dbqimg_66c77086cf6641fd",
        imageUrl: "/api/dbq/assets/dbqimg_66c77086cf6641fd",
      }),
    ]);

    expect(updated.imageTextStatus).toBe("complete");
    const display = resolveDbqImageTranslationDisplay(updated);
    expect(display.callouts.map((c) => c.originalText)).toEqual([
      "LEAGUE OF NATIONS",
      "OVERWEIGHTED.",
    ]);
    expect(display.residualTranslationLines).toHaveLength(0);
  });

  it("marks pure-Chinese historical asset dbqimg_e29c311b6cb44c1b as no-foreign-text instead of missing-translation", () => {
    const [updated] = applyCuratedDbqImageTranslations("dbq_5da05ab6c6214427", [
      makeCartoonSource({
        title: "東亞銀行業務廣告",
        provenance: "1922年8月報章商業廣告",
        sourceType: "poster",
        assetId: "dbqimg_e29c311b6cb44c1b",
        imageUrl: "/api/dbq/assets/dbqimg_e29c311b6cb44c1b",
      }),
    ]);

    expect(updated.imageTextStatus).toBe("no-foreign-text");
    expect(updated.imageTextCallouts).toBeUndefined();
    expect(updated.imageTextTranslation).toBeUndefined();
  });

  it("persists and reloads Vision AI image-text cache fields on dbq_media_library (Migration 0044) in an isolated temp DB", async () => {
    const fs = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dbq-media-cache-"));
    const prevPath = process.env.APP_DATABASE_PATH;
    process.env.APP_DATABASE_PATH = path.join(tempDir, "test.db");
    try {
      const { closeDefaultDatabase } = await import("../src/server/db/connection");
      closeDefaultDatabase();
      const { createDbqMediaItem, updateDbqMediaItem, getDbqMediaItemById } = await import(
        "../src/server/repositories/dbq"
      );
      const created = createDbqMediaItem({
        stage: "senior",
        topicId: "hs-topic-4",
        sourceType: "cartoon",
        title: "1938年慕尼黑危機漫畫",
        provenance: "1938年英國報章政治漫畫",
        assetId: "dbqimg_testcache01",
        verifiedForStudents: true,
        imageTextStatus: "no-foreign-text",
      });
      expect(created.imageTextStatus).toBe("no-foreign-text");
      expect(created.imageTextTranslation).toBeNull();

      const updated = updateDbqMediaItem(created.id, {
        imageTextStatus: "complete",
        imageTextTranslation: "PEACE：和平（紙條上）",
        imageTextCallouts: [
          {
            originalText: "PEACE",
            translation: "和平",
            objectLocation: "紙條上",
            confidence: "high",
            translationSource: "vision-model",
          },
        ],
      });
      expect(updated?.imageTextStatus).toBe("complete");
      expect(updated?.imageTextCallouts?.[0]?.translation).toBe("和平");

      const reloaded = getDbqMediaItemById(created.id);
      expect(reloaded?.imageTextTranslation).toBe("PEACE：和平（紙條上）");
      expect(reloaded?.imageTextStatus).toBe("complete");
      closeDefaultDatabase();
    } finally {
      if (prevPath === undefined) delete process.env.APP_DATABASE_PATH;
      else process.env.APP_DATABASE_PATH = prevPath;
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("falls back to provenance/title matching in findCuratedImageTextTranslation when sourceUrl is absent", () => {
    expect(
      findCuratedImageTextTranslation(
        null,
        "1955 年香港工業安全宣傳海報 1955 年香港政府工業安全宣傳海報",
      ),
    ).toBe("保持地面清潔");
    expect(
      findCuratedImageTextTranslation(undefined, "完全無關的自訂歷史筆記"),
    ).toBeUndefined();
  });
});
