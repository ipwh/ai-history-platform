import { expect, test, type Page } from "@playwright/test";

import { UI_TEST_BASE_URL, UI_TEST_IDENTITIES, readTestCookies } from "./test-env";

const cookies = readTestCookies();
const SESSION_COOKIE = "hk-history-session";

async function signIn(page: Page, role: keyof typeof UI_TEST_IDENTITIES) {
  await page.context().addCookies([
    { name: SESSION_COOKIE, value: cookies[role], url: UI_TEST_BASE_URL },
  ]);
}

const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

test.describe("Remediation Journeys: DBQ translations, authenticity badge, records & authz", () => {
  test("dbq_e006807331104ae3 displays 國際聯盟 (tree trunk) in source card and lightbox", async ({
    page,
  }) => {
    await signIn(page, "student");
    await page.route("**/api/dbq/prompts/dbq_e006807331104ae3*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          prompt: {
            id: "dbq_e006807331104ae3",
            title: "國際聯盟漫畫測試題組",
            stage: "senior",
            topicId: "hs-topic-4",
            sectionIds: [],
            skillType: "clue-inference",
            sources: [
              {
                label: "資料 A",
                title: "1930 年代國際聯盟政治漫畫",
                provenance: "1930 年代報章漫畫",
                content: "政治漫畫",
                sourceType: "cartoon",
                sourceAuthenticity: "verified-archival-source",
                imageUrl: `data:image/png;base64,${TINY_PNG_BASE64}`,
                imageTextTranslation: "League of Nations：國際聯盟（標示於漫畫中的樹幹）",
                imageTextCallouts: [
                  {
                    originalText: "League of Nations",
                    translation: "國際聯盟",
                    objectLocation: "漫畫中樹幹上的英文標籤",
                    confidence: "high",
                  },
                ],
              },
              {
                label: "資料 B",
                title: "AI 情境模擬短講",
                provenance: "AI 輔助情境",
                content: "此為模擬情境短講內容。",
                sourceType: "speech",
                sourceAuthenticity: "ai-reconstruction",
              },
            ],
            subQuestions: [
              {
                id: "q1",
                label: "(a)",
                question: "根據資料 A，漫畫反映甚麼問題？",
                marks: 3,
                skillHint: "指出樹幹上的標籤。",
              },
            ],
            maxMarks: 3,
            status: "published",
            createdAt: "2026-12-25T00:00:00.000Z",
            updatedAt: "2026-12-25T00:00:00.000Z",
          },
          attempt: {
            id: "dbqa-test-a",
            learnerId: "student",
            promptId: "dbq_e006807331104ae3",
            status: "draft",
            answers: {},
            inquiryNotes: {},
            createdAt: "2026-12-25T00:00:00.000Z",
            updatedAt: "2026-12-25T00:00:00.000Z",
          },
          submissions: [],
        }),
      });
    });

    await page.goto("/dbq/dbq_e006807331104ae3");
    await expect(page.getByText("真實歷史史料（已核實）")).toBeVisible();
    await expect(page.getByText("AI 創作歷史情境（非真實史料）")).toBeVisible();
    const cardBoxA = page.getByTestId("dbq-translation-box-資料 A");
    await expect(cardBoxA).toBeVisible();
    const cardTextA = (await cardBoxA.innerText()) ?? "";
    expect((cardTextA.match(/League of Nations/g) ?? []).length).toBe(1);
    expect((cardTextA.match(/國際聯盟/g) ?? []).length).toBe(1);
    await expect(cardBoxA).toContainText("樹幹");

    await page.getByRole("button", { name: "1930 年代國際聯盟政治漫畫" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const lbBoxA = dialog.getByTestId("dbq-lightbox-translation-box");
    const lbTextA = (await lbBoxA.innerText()) ?? "";
    expect((lbTextA.match(/League of Nations/g) ?? []).length).toBe(1);
    expect((lbTextA.match(/國際聯盟/g) ?? []).length).toBe(1);
    await expect(lbBoxA).toContainText("樹幹");
  });

  test("dbq_6c55e5f92a894591 displays 中國 for CHINA in source card and lightbox", async ({
    page,
  }) => {
    await signIn(page, "student");
    await page.route("**/api/dbq/prompts/dbq_6c55e5f92a894591*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          prompt: {
            id: "dbq_6c55e5f92a894591",
            title: "中國局勢漫畫測試題組",
            stage: "senior",
            topicId: "hs-topic-2",
            sectionIds: [],
            skillType: "clue-inference",
            sources: [
              {
                label: "資料 A",
                title: "近代中國局勢政治漫畫",
                provenance: "歷史報章漫畫",
                content: "政治漫畫",
                sourceType: "cartoon",
                sourceAuthenticity: "verified-archival-source",
                imageUrl: `data:image/png;base64,${TINY_PNG_BASE64}`,
                imageTextTranslation: "CHINA：中國",
                imageTextCallouts: [
                  {
                    originalText: "CHINA",
                    translation: "中國",
                    objectLocation: "漫畫中的英文標籤",
                    confidence: "high",
                  },
                ],
              },
            ],
            subQuestions: [
              {
                id: "q1",
                label: "(a)",
                question: "試說明漫畫如何呈現中國的處境。",
                marks: 3,
                skillHint: "先找出畫面英文標籤。",
              },
            ],
            maxMarks: 3,
            status: "published",
            createdAt: "2026-12-25T00:00:00.000Z",
            updatedAt: "2026-12-25T00:00:00.000Z",
          },
          attempt: {
            id: "dbqa-test-b",
            learnerId: "student",
            promptId: "dbq_6c55e5f92a894591",
            status: "draft",
            answers: {},
            inquiryNotes: {},
            createdAt: "2026-12-25T00:00:00.000Z",
            updatedAt: "2026-12-25T00:00:00.000Z",
          },
          submissions: [],
        }),
      });
    });

    await page.goto("/dbq/dbq_6c55e5f92a894591");
    const cardBoxB = page.getByTestId("dbq-translation-box-資料 A");
    await expect(cardBoxB).toBeVisible();
    const cardTextB = (await cardBoxB.innerText()) ?? "";
    expect((cardTextB.match(/CHINA/g) ?? []).length).toBe(1);
    expect((cardTextB.match(/中國/g) ?? []).length).toBe(1);
    await page.getByRole("button", { name: "近代中國局勢政治漫畫" }).click();
    const dialog = page.getByRole("dialog");
    const lbBoxB = dialog.getByTestId("dbq-lightbox-translation-box");
    const lbTextB = (await lbBoxB.innerText()) ?? "";
    expect((lbTextB.match(/CHINA/g) ?? []).length).toBe(1);
    expect((lbTextB.match(/中國/g) ?? []).length).toBe(1);
  });

  test("student /records renders DBQ tab and L1–L4 ability profile; teacher/admin APIs reject student", async ({
    page,
    request,
  }) => {
    await signIn(page, "student");
    await page.goto("/records");
    await expect(page.getByRole("tab", { name: /資料回應題/ })).toBeVisible();
    await expect(page.getByText(/歷史思維能力剖析（L1–L4）/)).toBeVisible();

    const analyticsRes = await request.get(`${UI_TEST_BASE_URL}/api/teacher/analytics`, {
      headers: { cookie: `${SESSION_COOKIE}=${cookies.student}` },
    });
    expect([401, 403]).toContain(analyticsRes.status());

    await page.goto("/study");
    await expect(page.getByText("課題知識梳理中心")).toBeVisible();
  });

  test("mobile 375x812 displays uncertain badge, missing-translation notice, separation note and hides reviewerNote", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await signIn(page, "student");
    await page.route("**/api/dbq/prompts/dbq_mobile_translation_check*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          prompt: {
            id: "dbq_mobile_translation_check",
            title: "手機譯註與置信度測試題組",
            stage: "senior",
            topicId: "hs-topic-4",
            sectionIds: [],
            skillType: "clue-inference",
            sources: [
              {
                label: "資料 A",
                title: "模糊標籤漫畫",
                provenance: "AI 創作歷史情境",
                content: "政治漫畫",
                sourceType: "cartoon",
                sourceAuthenticity: "ai-reconstruction",
                imageUrl: `data:image/png;base64,${TINY_PNG_BASE64}`,
                imageTextStatus: "partial-uncertain",
                imageTextTranslation: "M?nch?：疑似地名（原文模糊）",
                imageTextCallouts: [
                  {
                    originalText: "Long satirical label representing a multi-national conference negotiation",
                    translation: "代表多國會議談判的較長諷刺標籤中譯文字用於測試手機版面自動換行",
                    objectLocation: "畫面中央橫額",
                    confidence: "low",
                    ocrConfidence: "low",
                    translationConfidence: "low",
                    textRole: "slogan",
                    verificationStatus: "uncertain",
                  },
                ],
              },
              {
                label: "資料 B",
                title: "待譯註漫畫",
                provenance: "歷史報章漫畫",
                content: "政治漫畫",
                sourceType: "cartoon",
                sourceAuthenticity: "verified-archival-source",
                imageUrl: `data:image/png;base64,${TINY_PNG_BASE64}`,
                imageTextStatus: "missing-translation",
              },
            ],
            subQuestions: [
              {
                id: "q1",
                label: "(a)",
                question: "根據資料 A，指出一個可見標籤。",
                marks: 2,
                skillHint: "先觀察畫面。",
              },
            ],
            maxMarks: 2,
            status: "published",
            createdAt: "2026-12-25T00:00:00.000Z",
            updatedAt: "2026-12-25T00:00:00.000Z",
          },
          attempt: {
            id: "dbqa-test-mobile",
            learnerId: "student",
            promptId: "dbq_mobile_translation_check",
            status: "draft",
            answers: {},
            inquiryNotes: {},
            createdAt: "2026-12-25T00:00:00.000Z",
            updatedAt: "2026-12-25T00:00:00.000Z",
          },
          submissions: [],
        }),
      });
    });

    await page.goto("/dbq/dbq_mobile_translation_check");
    await expect(page.getByText("原文模糊／譯註待覆核")).toBeVisible();
    await expect(page.getByText("部分圖像文字尚未完成中譯核對，請先以原圖為準。")).toBeVisible();
    await expect(page.getByText(/不代表史料真實性或出處已獲核實/).first()).toBeVisible();
    await expect(page.getByText("口號／諷刺標語")).toBeVisible();
    await expect(page.getByText("INTERNAL-TEACHER-ONLY-NOTE")).toHaveCount(0);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);
  });
});
