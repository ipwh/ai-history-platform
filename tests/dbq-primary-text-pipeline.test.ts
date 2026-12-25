import { describe, expect, it, vi } from "vitest";

import {
  PRIMARY_TEXT_ARCHIVAL_HOSTS,
  buildPrimarySourceSearchQuery,
  classifyPrimaryTextCandidate,
  collectAndTranslatePrimaryTextSources,
  isPrimaryArchivalHost,
  selectPrimaryArchivalSiteHints,
  translatePrimaryTextCandidate,
} from "../src/server/services/dbq-primary-text-pipeline";
import { DEFAULT_TUTOR_WEB_ALLOWLIST } from "../src/server/services/tutor-web-allowlist";

describe("DBQ primary text source pipeline", () => {
  it("keeps history.state.gov and archival hosts allowlisted while rejecting encyclopedias and blocked domains", () => {
    expect(DEFAULT_TUTOR_WEB_ALLOWLIST).toContain("history.state.gov");
    expect(PRIMARY_TEXT_ARCHIVAL_HOSTS).toContain("avalon.law.yale.edu");
    expect(isPrimaryArchivalHost("https://avalon.law.yale.edu/20th_century/leagcov.asp")).toBe(true);
    expect(isPrimaryArchivalHost("https://history.state.gov/historicaldocuments/frus1947v03")).toBe(true);
    expect(isPrimaryArchivalHost("https://www.nationalarchives.gov.uk/education/resources/historic")).toBe(true);
    expect(isPrimaryArchivalHost("https://www.grs.gov.hk/en/records.html")).toBe(true);

    expect(isPrimaryArchivalHost("https://www.britannica.com/event/Treaty-of-Versailles-1919")).toBe(false);
    expect(isPrimaryArchivalHost("https://en.wikipedia.org/wiki/League_of_Nations")).toBe(false);
    expect(isPrimaryArchivalHost("http://avalon.law.yale.edu/20th_century/leagcov.asp")).toBe(false);
    expect(isPrimaryArchivalHost("https://avalon.law.yale.edu.evil.com/x")).toBe(false);
  });

  it("builds targeted bilingual English archival queries for junior and senior HK topics", () => {
    const q1 = buildPrimarySourceSearchQuery({
      topicId: "hs-topic-4",
      topicTitle: "課題4：主要衝突與和平的訴求",
      customFocus: "國際聯盟與綏靖政策",
    });
    expect(q1).toContain("League of Nations Covenant");
    expect(q1).toContain("Munich Agreement");

    const q2 = buildPrimarySourceSearchQuery({
      topicId: "topic-8",
      topicTitle: "課題8：歐洲的殖民擴張",
      customFocus: "展拓香港界址專條",
    });
    expect(q2).toContain("Convention for the Extension of Hong Kong Territory 1898");

    const q3 = buildPrimarySourceSearchQuery({
      topicId: "topic-9",
      topicTitle: "課題9：兩次世界大戰",
    });
    expect(q3).toContain("Treaty of Versailles");
    expect(q3).toContain("primary source");
  });

  it("classifies authentic archival primary documents separately from secondary encyclopedias and short snippets", () => {
    const primary = classifyPrimaryTextCandidate({
      title: "The Covenant of the League of Nations (1919)",
      url: "https://avalon.law.yale.edu/20th_century/leagcov.asp",
      siteLabel: "Yale Avalon Project",
      snippet:
        "Article 10. The Members of the League undertake to respect and preserve as against external aggression the territorial integrity and existing political independence of all Members of the League. In case of any such aggression the Council shall advise upon the means by which this obligation shall be fulfilled.",
    });
    expect(primary.tier).toBe("primary-archival");
    expect(primary.score).toBeGreaterThanOrEqual(60);
    expect(primary.inferredYear).toBe("1919");
    expect(primary.originalExcerpt).toContain("Article 10");

    const secondary = classifyPrimaryTextCandidate({
      title: "Treaty of Versailles | Definition, Summary, Terms, & Facts",
      url: "https://www.britannica.com/event/Treaty-of-Versailles-1919",
      siteLabel: "Britannica",
      snippet:
        "The Treaty of Versailles was signed in June 1919 at the Palace of Versailles in Paris at the end of World War I and codified peace terms between Germany and the victorious Allies.",
    });
    expect(secondary.tier).toBe("secondary-reference");

    const tooShort = classifyPrimaryTextCandidate({
      title: "Covenant of the League of Nations",
      url: "https://avalon.law.yale.edu/20th_century/leagcov.asp",
      siteLabel: "Yale Avalon Project",
      snippet: "Article 1. Too short.",
    });
    expect(tooShort.tier).toBe("rejected");
  });

  it("translates primary archival excerpt with HK terminology normalization and preserves originalExcerpt", async () => {
    const candidate = {
      title: "Prime Minister Chamberlain Statement on Munich (1938)",
      url: "https://www.nationalarchives.gov.uk/education/resources/chamberlain-and-hitler-1938/",
      siteLabel: "UK National Archives",
      snippet:
        "We have met with Herr Hitler in Munich and signed an agreement which I believe brings peace for our time. Let every nation respect this solemn treaty and refrain from resorting to armed force in Europe.",
    };
    const classification = classifyPrimaryTextCandidate(candidate);
    expect(classification.tier).toBe("primary-archival");

    const translated = await translatePrimaryTextCandidate(candidate, classification, {
      translateFn: async () => ({
        title: "張伯倫關於慕尼黑協定的聲明",
        provenance: "1938年英國首相聲明",
        year: "1938",
        author: "張伯倫",
        content:
          "我們已在慕尼黑與希特勒會面並簽署協定，我相信這將為我們這個時代帶來和平，各國應尊重這項莊嚴條約。",
      }),
    });

    expect(translated).not.toBeNull();
    expect(translated?.sourceAuthenticity).toBe("verified-published-source");
    expect(translated?.sourceUrl).toBe(candidate.url);
    expect(translated?.originalExcerpt).toBe(classification.originalExcerpt);
    // 香港標準譯名正規化：希特勒 → 希特拉
    expect(translated?.content).toContain("希特拉");
    expect(translated?.content).not.toContain("希特勒");

    // 翻譯回空或拋錯時 fail-closed 回傳 null
    const failed = await translatePrimaryTextCandidate(candidate, classification, {
      translateFn: async () => {
        throw new Error("boom");
      },
    });
    expect(failed).toBeNull();
  });

  it("orchestrates search -> filter -> translate with graceful fallback and zero network", async () => {
    const mockCollect = vi.fn().mockResolvedValue({
      status: "used",
      promptSources: [
        {
          title: "League of Nations Overview",
          url: "https://www.britannica.com/topic/League-of-Nations",
          siteLabel: "Britannica",
          snippet:
            "The League of Nations was an international diplomatic group developed after World War I as a way to solve disputes between countries before they erupted into open warfare.",
        },
        {
          title: "The Covenant of the League of Nations (1919)",
          url: "https://avalon.law.yale.edu/20th_century/leagcov.asp",
          siteLabel: "Yale Avalon Project",
          snippet:
            "Article 10. The Members of the League undertake to respect and preserve as against external aggression the territorial integrity and existing political independence of all Members of the League.",
        },
      ],
      sources: [],
    });

    const result = await collectAndTranslatePrimaryTextSources({
      topicId: "hs-topic-4",
      topicTitle: "課題4：主要衝突與和平的訴求",
      customFocus: "國際聯盟",
      configOverride: {
        enabled: true,
        mode: "always",
        allowlist: [...PRIMARY_TEXT_ARCHIVAL_HOSTS],
        topicAllowlist: [],
        blockedTopicIds: [],
        maxSources: 3,
        maxCharsPerSource: 1000,
        fetchTimeoutMs: 4500,
        budgetMs: 5500,
        searchEndpoint: null,
        provider: {
          provider: null,
          apiKey: null,
          siteHints: [],
        },
      },
      webCollectFn: mockCollect as never,
      translateFn: async () => ({
        title: "《國際聯盟盟約》第十條（1919）",
        provenance: "1919年《國際聯盟盟約》原文",
        year: "1919",
        content:
          "國際聯盟各會員國承諾尊重並維護全體會員國之領土完整與現有政治獨立，免受外來侵略威脅。",
      }),
    });

    expect(mockCollect).toHaveBeenCalledTimes(1);
    expect(result.status).toBe("used");
    expect(result.primarySources).toHaveLength(1);
    expect(result.primarySources[0]?.sourceAuthenticity).toBe("verified-published-source");
    expect(result.primarySources[0]?.originalExcerpt).toContain("Article 10");
    expect(result.fallbackWebSources).toHaveLength(1);
    expect(result.fallbackWebSources[0]?.url).toContain("britannica.com");
  });

  it("includes all 24 DNS-verified archival hosts in DEFAULT_TUTOR_WEB_ALLOWLIST and selects concise topic-scoped siteHints", () => {
    expect(PRIMARY_TEXT_ARCHIVAL_HOSTS).toHaveLength(24);
    for (const host of PRIMARY_TEXT_ARCHIVAL_HOSTS) {
      expect(DEFAULT_TUTOR_WEB_ALLOWLIST, host).toContain(host);
      expect(isPrimaryArchivalHost(`https://${host}/documents/sample`), host).toBe(true);
    }

    const hkHints = selectPrimaryArchivalSiteHints("topic-8", "展拓香港界址專條");
    expect(hkHints.length).toBeLessThanOrEqual(6);
    expect(hkHints).toContain("grs.gov.hk");
    expect(hkHints).toContain("hkmemory.hk");
    expect(hkHints).toContain("basiclaw.gov.hk");

    const coldWarHints = selectPrimaryArchivalSiteHints("hs-topic-4", "冷戰與古巴導彈危機");
    expect(coldWarHints.length).toBeLessThanOrEqual(6);
    expect(coldWarHints).toContain("digitalarchive.wilsoncenter.org");
    expect(coldWarHints).toContain("nsarchive.gwu.edu");

    const interwarHints = selectPrimaryArchivalSiteHints("hs-topic-4", "國際聯盟與綏靖政策");
    expect(interwarHints.length).toBeLessThanOrEqual(6);
    expect(interwarHints).toContain("wwi.lib.byu.edu");
    expect(interwarHints).toContain("ghdi.ghi-dc.org");

    const euHints = selectPrimaryArchivalSiteHints("hs-topic-5", "歐洲統合");
    expect(euHints).toContain("cvce.eu");
    expect(euHints).toContain("un.org");

    const jpHints = selectPrimaryArchivalSiteHints("hs-topic-3", "明治維新");
    expect(jpHints).toContain("ndl.go.jp");
    expect(jpHints).toContain("jacar.archives.go.jp");
  });

  it("classifies Wilson Center Digital Archive cold war telegram as primary-archival", () => {
    const wc = classifyPrimaryTextCandidate({
      title: "Telegram from Soviet Ambassador on Berlin Crisis (1961)",
      url: "https://digitalarchive.wilsoncenter.org/document/telegram-berlin-1961",
      siteLabel: "Wilson Center Digital Archive",
      snippet:
        "Top secret telegram from the embassy dated August 1961 reporting urgent measures concerning border controls in Berlin and advising immediate coordination with allied authorities.",
    });
    expect(wc.tier).toBe("primary-archival");
    expect(wc.inferredSourceType).toBe("speech");
    expect(wc.inferredYear).toBe("1961");
  });
});
