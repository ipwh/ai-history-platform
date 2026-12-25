import { describe, expect, it, vi } from "vitest";

import {
  PRIMARY_TEXT_ARCHIVAL_HOSTS,
  buildPrimarySourceSearchQuery,
  classifyPrimaryTextCandidate,
  collectAndTranslatePrimaryTextSources,
  extractPrimaryDocumentBody,
  isPrimaryArchivalHost,
  selectMostRelevantExcerpt,
  selectPrimaryArchivalSiteHints,
  translatePrimaryTextCandidate,
} from "../src/server/services/dbq-primary-text-pipeline";
import {
  HKDSE_CURATED_PRIMARY_TEXTS,
  selectCuratedPrimaryTextsForTopic,
} from "../src/server/seed/hkdse-primary-texts";
import { ALL_CURRICULUM_TOPICS } from "../src/server/seed/curriculum";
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
          "我們已在慕尼黑與希特勒會面並簽署協定，我相信這將為我們這個時代帶來和平。願各國均尊重這項莊嚴條約，並克制在歐洲訴諸武力，以透過協商與外交途徑共同維持長久而穩定的國際和平秩序。",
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
          "國際聯盟各會員國承諾尊重並維護全體會員國之領土完整與現有政治獨立，免受外來侵略威脅。如遇任何此類侵略或侵略威脅，行政院應就履行此項義務之方法提出建議，以維持國際和平與安全。",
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

  it("includes all 110 DNS-verified archival hosts in DEFAULT_TUTOR_WEB_ALLOWLIST and selects concise topic-scoped siteHints", () => {
    expect(PRIMARY_TEXT_ARCHIVAL_HOSTS).toHaveLength(110);
    for (const host of PRIMARY_TEXT_ARCHIVAL_HOSTS) {
      expect(DEFAULT_TUTOR_WEB_ALLOWLIST, host).toContain(host);
      expect(isPrimaryArchivalHost(`https://${host}/documents/sample`), host).toBe(true);
    }

    const hkHints = selectPrimaryArchivalSiteHints("topic-8", "展拓香港界址專條");
    expect(hkHints.length).toBeLessThanOrEqual(6);
    expect(hkHints).toContain("grs.gov.hk");
    expect(hkHints).toContain("hkmemory.hk");
    expect(hkHints).toContain("basiclaw.gov.hk");
    expect(hkHints).toContain("elegislation.gov.hk");

    const coldWarHints = selectPrimaryArchivalSiteHints("hs-topic-4", "冷戰與古巴導彈危機");
    expect(coldWarHints.length).toBeLessThanOrEqual(6);
    expect(coldWarHints).toContain("digitalarchive.wilsoncenter.org");
    expect(coldWarHints).toContain("trumanlibrary.gov");
    expect(coldWarHints).toContain("jfklibrary.org");

    const holocaustHints = selectPrimaryArchivalSiteHints("hs-topic-4", "納粹大屠殺與猶太人");
    expect(holocaustHints.length).toBeLessThanOrEqual(6);
    expect(holocaustHints).toContain("yadvashem.org");
    expect(holocaustHints).toContain("annefrank.org");

    const interwarHints = selectPrimaryArchivalSiteHints("hs-topic-4", "國際聯盟與綏靖政策");
    expect(interwarHints.length).toBeLessThanOrEqual(6);
    expect(interwarHints).toContain("wwi.lib.byu.edu");
    expect(interwarHints).toContain("ghdi.ghi-dc.org");

    const euHints = selectPrimaryArchivalSiteHints("hs-topic-5", "歐洲統合");
    expect(euHints).toContain("cvce.eu");
    expect(euHints).toContain("un.org");
    expect(euHints).toContain("icj-cij.org");
    expect(euHints).toContain("who.int");
    expect(euHints).toContain("wto.org");

    const jpHints = selectPrimaryArchivalSiteHints("hs-topic-3", "明治維新");
    expect(jpHints).toContain("ndl.go.jp");
    expect(jpHints).toContain("jacar.archives.go.jp");
    expect(jpHints).toContain("mofa.go.jp");

    const usRevHints = selectPrimaryArchivalSiteHints("topic-7", "美國獨立宣言");
    expect(usRevHints).toContain("founders.archives.gov");
    expect(usRevHints).toContain("constitutioncenter.org");
    expect(usRevHints).toContain("ourdocuments.gov");
  });

  it("rejects CVCE copyright and reproduction boilerplate instead of accepting it as a primary source", () => {
    const cvceCopyrightOnly = classifyPrimaryTextCandidate({
      title: "Treaty establishing the European Economic Community (Rome, 25 March 1957)",
      url: "https://www.cvce.eu/en/obj/treaty_establishing_the_european_economic_community_rome_25_march_1957-cca6ba28-0bf3-4ce6-8a76-6b0b3252696e.html",
      siteLabel: "CVCE.EU",
      snippet:
        "Source and copyright. Source: Treaty establishing the European Economic Community (Rome, 25 March 1957). Copyright: All rights of reproduction, of public communication, of adaptation, of distribution or of dissemination via Internet, internal network or any other means are strictly reserved.",
    });
    expect(cvceCopyrightOnly.tier).toBe("rejected");
    expect(cvceCopyrightOnly.reasons.join(" ")).toContain("版權或引用聲明");
  });

  it("rejects FRUS Potsdam Proclamation header-only truncated stubs lacking substantive terms", () => {
    const truncatedPotsdam = classifyPrimaryTextCandidate({
      title: "Proclamation by the Heads of Governments (Potsdam, 1945)",
      url: "https://history.state.gov/historicaldocuments/frus1945Berlinv02/d1382",
      siteLabel: "Office of the Historian",
      snippet:
        "Foreign Relations of the United States, Diplomatic Papers, The Conference of Berlin (The Potsdam Conference), 1945, Volume II [Page 1474] 740.00119 Potsdam/7–2645 No. 1382 Proclamation 1 Proclamation by the Heads of Governments, United States, China and the United Kingdom 2 (1) We, the President of the United States, the President of the National Government of the Republic of China and the Prime Minister [Page 1475] of Great Britain,…",
    });
    expect(truncatedPotsdam.tier).toBe("rejected");
    expect(truncatedPotsdam.reasons.join(" ")).toMatch(/缺少實質史料正文|摘錄過短/);
  });

  it("rejects FRUS 1914 diplomatic dispatch header-only stub (d56) while extracting full body when present", () => {
    const truncatedDispatch = classifyPrimaryTextCandidate({
      title: "Minister Reinsch to the Secretary of State (1914)",
      url: "https://history.state.gov/historicaldocuments/frus1914/d56",
      siteLabel: "Office of the Historian",
      snippet:
        "Foreign Relations of the United States, with the Address of the President to Congress December 8, 1914 [Page 54] 893.011/16 Minister Reinsch to the Secretary of State [Extract] No. 255 Legation of the United States of America, Peking, June 5, 1914. Sir : In continuation of my despatch No.",
    });
    expect(truncatedDispatch.tier).toBe("rejected");
    expect(truncatedDispatch.reasons.join(" ")).toMatch(/缺少實質史料正文|摘錄過短/);

    const fullDispatch = classifyPrimaryTextCandidate({
      title: "Minister Reinsch to the Secretary of State (1914)",
      url: "https://history.state.gov/historicaldocuments/frus1914/d56",
      siteLabel: "Office of the Historian",
      snippet:
        "Foreign Relations of the United States, with the Address of the President to Congress December 8, 1914 [Page 54] 893.011/16 Minister Reinsch to the Secretary of State [Extract] No. 255 Legation of the United States of America, Peking, June 5, 1914. Sir : In continuation of my despatch No. 250, I have the honor to report that the Provisional Constitution has been promulgated by the President of the Republic of China, strengthening executive authority over provincial assemblies and military governors across the country.",
    });
    expect(fullDispatch.tier).toBe("primary-archival");
    expect(fullDispatch.originalExcerpt).toContain("Provisional Constitution");
    expect(fullDispatch.originalExcerpt).not.toContain("893.011/16");
  });

  it("rejects hkmemory.hk Vue SPA template code instead of treating it as a primary source", () => {
    const vueTemplate = classifyPrimaryTextCandidate({
      title: "Industrialization in Post-War Hong Kong",
      url: "https://www.hkmemory.hk/en/collections-postwar_industries-industrialization_in_postwar_hong_kong.html",
      siteLabel: "Hong Kong Memory",
      snippet:
        '0"> tabclick(e, index)" @focus="event => pressTab(event, index)" {{item2 && item2.name}} Interactive map Site Map {{shareItem.label}} A A A {{item.sm_lab}}',
    });
    expect(vueTemplate.tier).toBe("rejected");
    expect(vueTemplate.reasons.join(" ")).toContain("前端模板程式碼");
  });

  it("strips Yale Avalon navigation bar chrome and rejects title-only truncated speeches (blbk09)", async () => {
    const avalonStub = classifyPrimaryTextCandidate({
      title: "Speech by the Prime Minister at Birmingham on March 17, 1939",
      url: "https://avalon.law.yale.edu/wwii/blbk09.asp",
      siteLabel: "The Avalon Project",
      snippet:
        "Avalon Home Document Collections Ancient 4000bce - 399 21st Century 2000 - The British War Bluebook Speech by the Prime Minister at Birmingham on March 17, 1939. Previous Document Contents Next Document No. 9. Speech by the Prime Minister at Birmingham on March 17, 1939.",
    });
    expect(avalonStub.tier).toBe("rejected");

    const avalonFull = classifyPrimaryTextCandidate({
      title: "Speech by the Prime Minister at Birmingham on March 17, 1939",
      url: "https://avalon.law.yale.edu/wwii/blbk09.asp",
      siteLabel: "The Avalon Project",
      snippet:
        "Avalon Home Document Collections Ancient 4000bce - 399 The British War Bluebook Previous Document Contents Next Document No. 9. Speech by the Prime Minister at Birmingham on March 17, 1939. I have no need to remind you of the events of the last few days which have shocked the conscience of the world. How can these events this week be reconciled with those assurances which I have read out to you?",
    });
    expect(avalonFull.tier).toBe("primary-archival");
    expect(avalonFull.originalExcerpt).not.toContain("Avalon Home");
    expect(avalonFull.originalExcerpt).toContain("shocked the conscience of the world");

    const { translatePrimaryTextCandidate } = await import(
      "../src/server/services/dbq-primary-text-pipeline"
    );
    const rejectedShort = await translatePrimaryTextCandidate(
      {
        title: "Speech by the Prime Minister at Birmingham on March 17, 1939",
        url: "https://avalon.law.yale.edu/wwii/blbk09.asp",
        siteLabel: "The Avalon Project",
        snippet: avalonFull.originalExcerpt,
      },
      avalonFull,
      {
        translateFn: async () => ({
          title: "首相伯明翰演說",
          provenance: "英國戰爭藍皮書",
          year: "1939",
          content: "第9號。1939年3月17日首相在伯明翰的演說。",
        }),
      },
    );
    expect(rejectedShort).toBeNull();
  });

  it("strips NARA milestone-document UI chrome and rejects caption-only snippets lacking UN Charter text", () => {
    const naraStub = classifyPrimaryTextCandidate({
      title: "United Nations Charter (1945)",
      url: "https://www.archives.gov/milestone-documents/united-nations-charter",
      siteLabel: "National Archives",
      snippet:
        "Top United Nations Charter (1945) Enlarge Citation: First and signature pages of the United Nations Charter; June 26, 1945; General Records of the United States Government, 1778-1992; Record Group 11; National Archives. View All Pages in the National Archives Catalog View Transcript On June 26, 1945, in San Francisco, the United Nations was formally established with the signing of the UN Charter.",
    });
    expect(naraStub.tier).toBe("rejected");
    expect(naraStub.reasons.join(" ")).toContain("網頁按鈕或引用圖說");

    const naraFull = classifyPrimaryTextCandidate({
      title: "United Nations Charter (1945)",
      url: "https://www.archives.gov/milestone-documents/united-nations-charter",
      siteLabel: "National Archives",
      snippet:
        "Top United Nations Charter (1945) Enlarge Citation: First and signature pages of the United Nations Charter; June 26, 1945; National Archives. View All Pages in the National Archives Catalog View Transcript We the peoples of the United Nations determined to save succeeding generations from the scourge of war, which twice in our lifetime has brought untold sorrow to mankind, and to reaffirm faith in fundamental human rights, in the dignity and worth of the human person.",
    });
    expect(naraFull.tier).toBe("primary-archival");
    expect(naraFull.originalExcerpt).not.toContain("View Transcript");
    expect(naraFull.originalExcerpt).toContain("scourge of war");
  });

  it("strips FRUS headers and rejects greeting-only stubs lacking substantive primary-source body", () => {
    const truncatedStub = classifyPrimaryTextCandidate({
      title: "Message From Chairman Khrushchev to President Kennedy",
      url: "https://history.state.gov/historicaldocuments/frus1961-63v11/d102",
      siteLabel: "Office of the Historian",
      snippet:
        "Foreign Relations of the United States, 1961–1963, Volume XI, Cuban Missile Crisis and Aftermath [Page 279] 102. Message From Chairman Khrushchev to President Kennedy Moscow, October 28, 1962. Dear Mr. President: I have received your message of October 27.",
    });
    expect(truncatedStub.tier).toBe("rejected");
    expect(truncatedStub.reasons.join(" ")).toMatch(/摘錄過短|缺少實質史料正文/);

    const greetingOnlyLonger = classifyPrimaryTextCandidate({
      title: "Message From Chairman Khrushchev to President Kennedy",
      url: "https://history.state.gov/historicaldocuments/frus1961-63v11/d102",
      siteLabel: "Office of the Historian",
      snippet:
        "Dear Mr. President: I have received your message of October 27. Thank you very much for sending your kind reply to Moscow earlier today and I appreciate receiving it promptly.",
    });
    expect(greetingOnlyLonger.tier).toBe("rejected");
    expect(greetingOnlyLonger.reasons.join(" ")).toContain("缺少實質史料正文");

    const fullFrus =
      "Foreign Relations of the United States, 1961–1963, Volume XI [Page 279] 102. Message From Chairman Khrushchev to President Kennedy Moscow, October 28, 1962. Dear Mr. President: I have received your message of October 27. In order to eliminate as rapidly as possible the conflict which endangers the cause of peace, the Soviet Government has given a new order to dismantle the arms which you described as offensive, and to crate and return them to the Soviet Union under United Nations supervision.";
    const extracted = extractPrimaryDocumentBody(fullFrus);
    expect(extracted).not.toContain("Foreign Relations of the United States");
    expect(extracted).toContain("dismantle the arms");

    const goodCandidate = classifyPrimaryTextCandidate({
      title: "Message From Chairman Khrushchev to President Kennedy (1962)",
      url: "https://history.state.gov/historicaldocuments/frus1961-63v11/d102",
      siteLabel: "Office of the Historian",
      snippet: fullFrus,
    });
    expect(goodCandidate.tier).toBe("primary-archival");
    expect(goodCandidate.originalExcerpt).toContain("United Nations supervision");
  });

  it("strips Yale Avalon multi-part navigation bars (parti.asp) and rejects nav-only stubs or translated menus", async () => {
    const partiStub = classifyPrimaryTextCandidate({
      title: "The Versailles Treaty June 28, 1919 : Part I",
      url: "https://avalon.law.yale.edu/imt/parti.asp",
      siteLabel: "The Avalon Project",
      snippet:
        "Avalon Home Document Collections Ancient 4000bce - 399 Medieval 400 - 1399 15 th Century 1400 - 1499 16 th Century 1500 - 1599 17 th Century 1600 - 1699 18 th Century 1700 - 1799 19 th Century 1800 - 1899 20 th Century 1900 - 1999 21 st Century 2000 - The Versailles Treaty June 28, 1919 : Part I Main Menu Part I Part II Part III Part IV Part V Part VI Part VII Part VIII Part IX Part X Part XI Part XII Part XIII Part XIV Part XV THE COVENANT OF THE LEAGUE OF NATIONS.",
    });
    expect(partiStub.tier).toBe("rejected");

    const partiFull = classifyPrimaryTextCandidate({
      title: "The Versailles Treaty June 28, 1919 : Part I",
      url: "https://avalon.law.yale.edu/imt/parti.asp",
      siteLabel: "The Avalon Project",
      snippet:
        "Avalon Home Document Collections Ancient 4000bce - 399 Medieval 400 - 1399 15 th Century 1400 - 1499 16 th Century 1500 - 1599 17 th Century 1600 - 1699 18 th Century 1700 - 1799 19 th Century 1800 - 1899 20 th Century 1900 - 1999 21 st Century 2000 - The Versailles Treaty June 28, 1919 : Part I Main Menu Part I Part II Part III Part IV Part V Part VI Part VII Part VIII Part IX Part X Part XI Part XII Part XIII Part XIV Part XV THE COVENANT OF THE LEAGUE OF NATIONS. In order to promote international co-operation and to achieve international peace and security by the acceptance of obligations not to resort to war, by the prescription of open, just and honourable relations between nations, the High Contracting Parties agree to this Covenant of the League of Nations.",
    });
    expect(partiFull.tier).toBe("primary-archival");
    expect(partiFull.originalExcerpt).not.toContain("Avalon Home");
    expect(partiFull.originalExcerpt).not.toContain("Main Menu");
    expect(partiFull.originalExcerpt).toContain("promote international co-operation");

    const rejectedTranslatedMenu = await translatePrimaryTextCandidate(
      {
        title: "The Versailles Treaty June 28, 1919 : Part I",
        url: "https://avalon.law.yale.edu/imt/parti.asp",
        siteLabel: "The Avalon Project",
        snippet: partiFull.originalExcerpt,
      },
      partiFull,
      {
        translateFn: async () => ({
          title: "《凡爾賽條約》第一部分：國際聯盟盟約",
          provenance: "1919｜耶魯大學阿瓦隆計劃",
          year: "1919",
          content:
            "《凡爾賽條約》1919年6月28日：第一部分\n主目錄　第一部分　第二部分　第三部分　第四部分　第五部分　第六部分　第七部分　第八部分　第九部分　第十部分　第十一部分　第十二部分　第十三部分　第十四部分　第十五部分\n國際聯盟盟約。",
        }),
      },
    );
    expect(rejectedTranslatedMenu).toBeNull();
  });

  it("strips inline Yale Avalon article index bars (leagcov.asp) and stray leading punctuation (partiii.asp)", () => {
    const leagcov = classifyPrimaryTextCandidate({
      title: "The Covenant of the League of Nations",
      url: "https://avalon.law.yale.edu/20th_century/leagcov.asp",
      siteLabel: "The Avalon Project",
      snippet:
        "The Covenant of the League of Nations (Including Amendments adopted to December, 1924) Art 1 Art 2 Art 3 Art 4 Art 5 Art 6 Art 7 Art 8 Art 9 Art 10 Art 11 Art 12 The High Contracting Parties, in order to promote international co-operation and to achieve international peace and security by the acceptance of obligations not to resort to war, agree to this Covenant of the League of Nations.",
    });
    expect(leagcov.tier).toBe("primary-archival");
    expect(leagcov.originalExcerpt).not.toMatch(/\bArt\s+1\s+Art\s+2\s+Art\s+3\b/i);
    expect(leagcov.originalExcerpt).toContain("promote international co-operation");

    const partiii = classifyPrimaryTextCandidate({
      title: "The Versailles Treaty June 28, 1919 : Part III",
      url: "https://avalon.law.yale.edu/imt/partiii.asp",
      siteLabel: "The Avalon Project",
      snippet:
        ". Germany, recognising that the Treaties of April 19, 1839, which established the status of Belgium before the war, no longer conform to the requirements of the situation, consents to the abrogation of the said treaties and undertakes immediately to recognise and to observe whatever conventions may be entered into by the Principal Allied and Associated Powers.",
    });
    expect(partiii.tier).toBe("primary-archival");
    expect(partiii.originalExcerpt.startsWith(". ")).toBe(false);
    expect(partiii.originalExcerpt).toContain("Germany, recognising that");
  });

  it("classifies Wilson Center Digital Archive cold war telegram as primary-archival", () => {
    const wc = classifyPrimaryTextCandidate({
      title: "Telegram from Soviet Ambassador on Berlin Crisis (1961)",
      url: "https://digitalarchive.wilsoncenter.org/document/telegram-berlin-1961",
      siteLabel: "Wilson Center Digital Archive",
      snippet:
        "Top secret telegram from the embassy dated August 1961 reporting urgent measures concerning border controls in Berlin and advising immediate coordination with allied authorities to maintain stability across the sector and avoid direct confrontation.",
    });
    expect(wc.tier).toBe("primary-archival");
    expect(wc.inferredSourceType).toBe("speech");
    expect(wc.inferredYear).toBe("1961");
  });

  it("selects the most focus-relevant excerpt instead of ceremonial preamble boilerplate", () => {
    const body =
      "In the name of the Most Holy and Undivided Trinity, Father, Son and Holy Ghost. Be it known to all those whom it may concern that the High Contracting Parties hereby conclude a general treaty of peace and amity. Ceremonial delegates exchanged full powers at the palace hall and agreed to ratify all formalities in due course according to ancient diplomatic custom. " +
      "Article 231. The Allied and Associated Governments affirm and Germany accepts the responsibility of Germany and her allies for causing all the loss and damage to which the Allied and Associated Governments and their nationals have been subjected as a consequence of the war imposed upon them by the aggression of Germany and her allies. Article 232. The Allied and Associated Governments require, and Germany undertakes, that she will make reparations and compensation for all damage done to the civilian population and to their property.";

    const excerpt = selectMostRelevantExcerpt(body, 600, "Treaty of Versailles reparations Article 231");
    expect(excerpt).toContain("Article 231");
    expect(excerpt).toContain("reparations");
    expect(excerpt).not.toContain("Most Holy and Undivided Trinity");
  });

  it("rejects translation when usable=false or when translated text excessively inflates the excerpt", async () => {
    const candidate = {
      title: "The Covenant of the League of Nations (1919)",
      url: "https://avalon.law.yale.edu/20th_century/leagcov.asp",
      siteLabel: "Yale Avalon Project",
      snippet:
        "Article 10. The Members of the League undertake to respect and preserve as against external aggression the territorial integrity and existing political independence of all Members of the League. In case of any such aggression the Council shall advise upon the means by which this obligation shall be fulfilled.",
    };
    const classification = classifyPrimaryTextCandidate(candidate);
    expect(classification.tier).toBe("primary-archival");

    const refused = await translatePrimaryTextCandidate(candidate, classification, {
      translateFn: async () => ({
        usable: false,
        rejectReason: "只含導覽列，無正文",
        title: "",
        provenance: "",
        content: "國際聯盟盟約是一份重要的歷史條約，這段文字足夠長但因為 usable=false 必須被直接拒絕採用。",
      }),
    });
    expect(refused).toBeNull();

    const hallucinated = await translatePrimaryTextCandidate(candidate, classification, {
      translateFn: async () => ({
        usable: true,
        title: "國際聯盟盟約",
        provenance: "1919",
        content: "增補內容".repeat(160),
      }),
    });
    expect(hallucinated).toBeNull();
  });

  it("covers all 17 curriculum topics with high-quality curated primary texts and precise focus matching", () => {
    expect(HKDSE_CURATED_PRIMARY_TEXTS.length).toBeGreaterThanOrEqual(300);
    const seenIds = new Set<string>();
    for (const entry of HKDSE_CURATED_PRIMARY_TEXTS) {
      expect(seenIds.has(entry.id), `Duplicate curated primary text id: ${entry.id}`).toBe(false);
      seenIds.add(entry.id);
    }
    for (const topic of ALL_CURRICULUM_TOPICS) {
      const entries = HKDSE_CURATED_PRIMARY_TEXTS.filter((e) =>
        e.topicIds.includes(topic.id),
      );
      expect(
        entries.length,
        `Expected >= 14 curated primary texts for ${topic.id}`,
      ).toBeGreaterThanOrEqual(14);
    }

    for (const entry of HKDSE_CURATED_PRIMARY_TEXTS) {
      expect(entry.content.length, `${entry.id} content too short`).toBeGreaterThanOrEqual(60);
      expect(entry.originalExcerpt.length, `${entry.id} originalExcerpt too short`).toBeGreaterThanOrEqual(40);
      expect(entry.sourceUrl.startsWith("https://"), `${entry.id} must use HTTPS`).toBe(true);
      expect(entry.originalExcerpt).not.toMatch(/Avalon Home|Main Menu\s+Part|View Transcript/i);
    }

    const versailles = selectCuratedPrimaryTextsForTopic({
      topicId: "hs-topic-4",
      customFocus: "巴黎和會與國際聯盟",
    });
    expect(versailles).toHaveLength(1);
    expect(versailles[0]?.sourceAuthenticity).toBe("verified-published-source");
    expect(versailles[0]?.sourceUrl).toContain("avalon.law.yale.edu");
    expect(versailles[0]?.originalExcerpt?.length).toBeGreaterThan(80);

    const nanking = selectCuratedPrimaryTextsForTopic({
      topicId: "topic-8",
      customFocus: "南京條約",
    });
    expect(nanking).toHaveLength(1);
    expect(nanking[0]?.title).toContain("南京條約");

    const industrial = selectCuratedPrimaryTextsForTopic({
      topicId: "topic-5",
      customFocus: "工業革命",
    });
    expect(industrial).toHaveLength(1);
    expect(industrial[0]?.title).toMatch(/童工|盧德派|國富論/);

    const africa = selectCuratedPrimaryTextsForTopic({
      topicId: "topic-6",
      customFocus: "歐洲後期殖民擴張與瓜分非洲",
    });
    expect(africa).toHaveLength(1);
    expect(africa[0]?.title).toContain("柏林會議");

    const japan = selectCuratedPrimaryTextsForTopic({
      topicId: "hs-topic-3",
      customFocus: "日本軍國主義與九一八事變",
    });
    expect(japan).toHaveLength(1);
    expect(japan[0]?.title).toMatch(/李頓|退出國際聯盟/);

    const housing = selectCuratedPrimaryTextsForTopic({
      topicId: "hs-topic-1",
      customFocus: "十年建屋計劃",
    });
    expect(housing).toHaveLength(1);
    expect(housing[0]?.title).toContain("麥理浩");

    // 精準度保護：「香港二十世紀工業化」應精準配對戰後工業轉型紀錄，而非 1898 年《展拓香港界址專條》
    const hkIndustry = selectCuratedPrimaryTextsForTopic({
      topicId: "hs-topic-1",
      customFocus: "香港二十世紀工業化",
    });
    expect(hkIndustry).toHaveLength(1);
    expect(hkIndustry[0]?.title).toContain("工業轉型");
    expect(hkIndustry[0]?.title).not.toContain("展拓香港界址專條");

    const unrelated = selectCuratedPrimaryTextsForTopic({
      topicId: "hs-topic-4",
      customFocus: "南非種族隔離政策",
    });
    expect(unrelated).toEqual([]);

    // 同一學生重覆練習同一課題時，應優先輪替至另一則未用過的一手史料
    const firstPick = selectCuratedPrimaryTextsForTopic({
      topicId: "hs-topic-4",
      customFocus: "巴黎和會與國際聯盟",
    });
    expect(firstPick).toHaveLength(1);
    const secondPick = selectCuratedPrimaryTextsForTopic({
      topicId: "hs-topic-4",
      customFocus: "巴黎和會與國際聯盟",
      excludeUrls: new Set([firstPick[0]!.sourceUrl!]),
      excludeTitles: new Set([firstPick[0]!.title]),
    });
    expect(secondPick).toHaveLength(1);
    expect(secondPick[0]!.title).not.toBe(firstPick[0]!.title);
  });
});
