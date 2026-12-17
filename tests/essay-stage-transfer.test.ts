import { describe, expect, it } from "vitest";

import { buildFullEssayDraftFromStages } from "@/lib/essay-stage-transfer";

describe("階段四（限時完整論述）前階自動轉移與分段", () => {
  it("整合階段一、二、三（rebuttal-comparison 擴寫階段二反方卡片），去重取代並以雙換行分段且不含佔位標籤", () => {
    const result = buildFullEssayDraftFromStages({
      unpack: {
        commandWord: "評價題：須權衡主因與其他因素",
        timeSpanCheck: "1946–1997 年",
        keyTermsDefinition: "本地改革指港府施政與市政基建；外部因素指中國內地開放與國際貿易環境。",
        stance: "很大程度上同意中國內地因素起決定性作用",
        yardstick: "以「先決條件與資金技術來源」衡量各項因素的相對重要性。",
        otherFactorsPlanned: "港府七十年代十年建屋計劃及廉政公署",
      },
      outline: {
        thesis: "整體而言，我很大程度上同意中國內地因素是推動戰後香港經濟起飛的關鍵。",
        outlinePoints: [
          {
            side: "pro",
            claim: "1950 至 70 年代中國內地移民帶來充沛勞動力與上海資本技術",
            evidence: "戰後大量人才與資金南下，帶動紡織業與輕工業迅速起飛",
            comparisonNote: "缺乏這批勞動力與創業資本，本地製造業難以在短期內建立規模",
          },
          {
            side: "pro",
            claim: "1978 年中國改革開放為香港轉口貿易與北移設廠提供龐大腹地",
            evidence: "港商利用珠三角土地與勞工進行前店後廠分工，香港轉型為國際金融及服務業中心",
            comparisonNote: "此轉型延長香港繁榮週期達二十年以上，屬結構性突破",
          },
          {
            side: "con",
            claim: "另一方面，港府的積極不干預政策與廉潔法治環境亦發揮重要配合作用",
            evidence: "低稅率與自由港地位吸引外資進駐",
            comparisonNote: "然而良好制度屬輔助條件，仍須依託中國內地腹地與市場才可全面發揮",
          },
        ],
      },
      paragraph: {
        paragraphKind: "rebuttal-comparison",
        paragraphText:
          "另一方面，港府的積極不干預政策與廉潔法治環境亦發揮重要配合作用。1974 年成立的廉政公署肅清貪污，加上低稅率及自由港制度，為外資提供穩定營商環境。\n\n然而，制度優勢僅屬輔助性土壤；若缺乏 1978 年中國改革開放提供廣闊腹地與轉口貿易需求，本地法治環境單靠自身市場難以支撐香港躋身國際金融中心，因此中國內地因素仍較本地政策更為關鍵。",
      },
    });

    expect(result.sourceStages).toEqual(["unpack", "outline", "paragraph"]);
    expect(result.text).not.toContain("【引言】");
    expect(result.text).not.toContain("【正論");
    expect(result.text).not.toContain("【結論】");

    // 段落：1. 引言（thesis + keyTermsDefinition + yardstick）
    //       2. pro card 1
    //       3. pro card 2
    //       4. stage 3 rebuttal-comparison 兩段（取代重疊的 con card）
    expect(result.paragraphCount).toBe(5);
    expect(result.paragraphs).toHaveLength(5);
    expect(result.text).toBe(result.paragraphs.join("\n\n"));

    // 引言段包含 thesis，並補上未重疊的 keyTermsDefinition 與 yardstick，且不重複附加 unpack.stance
    expect(result.paragraphs[0]).toContain("推動戰後香港經濟起飛的關鍵");
    expect(result.paragraphs[0]).toContain("本地改革指港府施政與市政基建");
    expect(result.paragraphs[0]).toContain("先決條件與資金技術來源");

    // 階段二粗略 con 卡片已被階段三精練段落原地取代（不應出現「吸引外資進駐」的舊粗略句）
    expect(result.text).not.toContain("低稅率與自由港地位吸引外資進駐。然而良好制度屬輔助條件");
    expect(result.paragraphs[3]).toContain("1974 年成立的廉政公署肅清貪污");
    expect(result.paragraphs[4]).toContain("然而，制度優勢僅屬輔助性土壤");
  });

  it("當階段三為 intro 時，以階段三引言直接取代階段一／二引言並保留階段二各論點段落", () => {
    const result = buildFullEssayDraftFromStages({
      unpack: {
        stance: "我同意冷戰格局主導了戰後東亞局勢發展。",
        yardstick: "以長遠地緣影響衡量。",
      },
      outline: {
        thesis: "我認為冷戰比本土政治更重要。",
        outlinePoints: [
          {
            side: "pro",
            claim: "美蘇對抗直接促成朝鮮半島分裂與韓戰爆發",
            evidence: "1950 年韓戰爆發後美國第七艦隊進駐台灣海峽",
            comparisonNote: "",
          },
          {
            side: "con",
            claim: "各國本土民族主義亦是政局演變的內在動力",
            evidence: "戰後殖民地獨立運動及國共內戰各有內部矛盾",
            comparisonNote: "但外在冷戰架構限制並塑造了各方最終走向",
          },
        ],
      },
      paragraph: {
        paragraphKind: "intro",
        paragraphText:
          "1945 至 1991 年間，美蘇冷戰對峙深刻牽動東亞外交與安全秩序。雖然區內各國的本土政治矛盾不可忽視，但就長期戰略格局與大國介入深度而言，我很大程度上同意冷戰結構起決定性主導作用。",
      },
    });

    expect(result.sourceStages).toEqual(["outline", "paragraph"]);
    expect(result.paragraphCount).toBe(3);
    expect(result.paragraphs[0]).toContain("1945 至 1991 年間，美蘇冷戰對峙深刻牽動東亞外交與安全秩序");
    expect(result.paragraphs[0]).not.toContain("我認為冷戰比本土政治更重要");
    expect(result.paragraphs[1]).toContain("美蘇對抗直接促成朝鮮半島分裂");
    expect(result.paragraphs[2]).toContain("各國本土民族主義亦是政局演變的內在動力");
  });

  it("當階段三為未重疊的 peel 段落時，插入在第一個 con 論點卡之前且不遺漏任何階段二卡片", () => {
    const result = buildFullEssayDraftFromStages({
      outline: {
        thesis: "明治維新的制度革新比軍事擴張更能奠定日本現代化基礎。",
        outlinePoints: [
          {
            side: "pro",
            claim: "廢藩置縣與中央集權確立統一近代國家體制",
            evidence: "1871 年廢藩置縣消除地方割據",
            comparisonNote: "",
          },
          {
            side: "con",
            claim: "軍事強國路線亦加速了重工業與外交地位提升",
            evidence: "甲午戰爭與日俄戰爭為日本帶來賠款與資源",
            comparisonNote: "但軍事擴張本身建立於前期經濟與教育基礎之上",
          },
        ],
      },
      paragraph: {
        paragraphKind: "peel",
        paragraphText:
          "在經濟與基建層面，明治政府推行殖產興業，直接推動日本工業化轉型。政府興辦官營模範工廠並興建新橋至橫濱鐵路，成功培育民間財閥與技術人才，為日本往後數十年的經濟自主打下結構基礎。",
      },
    });

    expect(result.sourceStages).toEqual(["outline", "paragraph"]);
    expect(result.paragraphCount).toBe(4);
    expect(result.paragraphs[0]).toContain("明治維新的制度革新");
    expect(result.paragraphs[1]).toContain("廢藩置縣與中央集權");
    expect(result.paragraphs[2]).toContain("在經濟與基建層面，明治政府推行殖產興業");
    expect(result.paragraphs[3]).toContain("軍事強國路線亦加速了重工業");
  });

  it("僅填寫階段一（含多行 otherFactorsPlanned）時，組裝引言段與各自獨立的對照段落", () => {
    const result = buildFullEssayDraftFromStages({
      unpack: {
        stance: "小程度上同意該項單一政策是造成危機的主因",
        keyTermsDefinition: "危機指 1929 年至 1933 年的全球大蕭條",
        yardstick: "以結構性失衡與直接觸發點作區分",
        otherFactorsPlanned:
          "美國股市投機泡沫與銀行監管失當\n歐洲戰債賠償體系與貿易保護關稅（如史慕特—霍利關稅法）",
      },
    });

    expect(result.sourceStages).toEqual(["unpack"]);
    expect(result.paragraphCount).toBe(3);
    expect(result.paragraphs[0]).toContain("小程度上同意該項單一政策");
    expect(result.paragraphs[0]).toContain("危機指 1929 年至 1933 年");
    expect(result.paragraphs[0]).toContain("以結構性失衡與直接觸發點作區分");
    expect(result.paragraphs[1]).toBe("美國股市投機泡沫與銀行監管失當。");
    expect(result.paragraphs[2]).toBe("歐洲戰債賠償體系與貿易保護關稅（如史慕特—霍利關稅法）。");
  });

  it("僅填寫階段二（含 pro / dimension / con）時，依原本順序逐卡轉為獨立段落", () => {
    const result = buildFullEssayDraftFromStages({
      outline: {
        outlinePoints: [
          {
            side: "pro",
            claim: "政治方面，威瑪共和國政局長期動盪",
            evidence: "比例代表制導致小黨林立，內閣頻繁更迭",
            comparisonNote: "",
          },
          {
            side: "dimension",
            claim: "經濟方面，1929 年大蕭條使德國失業人數激增",
            evidence: "1932 年失業人數達六百萬人，中產階級陷入絕望",
            comparisonNote: "",
          },
          {
            side: "con",
            claim: "外交方面，《凡爾賽條約》的屈辱條款亦助長極端民族情緒",
            evidence: "鉅額賠款與割地問題長期被納粹黨用作宣傳工具",
            comparisonNote: "但若無大蕭條衝擊，納粹黨於 1928 年選舉仍屬邊緣小黨",
          },
        ],
      },
    });

    expect(result.sourceStages).toEqual(["outline"]);
    expect(result.paragraphCount).toBe(3);
    expect(result.paragraphs[0]).toContain("政治方面，威瑪共和國政局長期動盪");
    expect(result.paragraphs[1]).toContain("經濟方面，1929 年大蕭條使德國失業人數激增");
    expect(result.paragraphs[2]).toContain("外交方面，《凡爾賽條約》的屈辱條款");
  });

  it("僅填寫階段三且包含多段文字時，保留原有雙換行分段結構", () => {
    const result = buildFullEssayDraftFromStages({
      paragraph: {
        paragraphKind: "junior-structured-8-10",
        paragraphText:
          "第一次世界大戰後，歐洲政治版圖出現劇烈變動。\n\n一方面，德意志帝國與奧匈帝國解體，誕生多個民族國家。\n\n另一方面，國際聯盟成立，嘗試以集體安全機制維持戰後和平。",
      },
    });

    expect(result.sourceStages).toEqual(["paragraph"]);
    expect(result.paragraphCount).toBe(3);
    expect(result.paragraphs).toEqual([
      "第一次世界大戰後，歐洲政治版圖出現劇烈變動。",
      "一方面，德意志帝國與奧匈帝國解體，誕生多個民族國家。",
      "另一方面，國際聯盟成立，嘗試以集體安全機制維持戰後和平。",
    ]);
  });

  it("全部階段均為空白時，回傳空字串與零段落", () => {
    const result = buildFullEssayDraftFromStages({
      unpack: { commandWord: "   ", stance: "" },
      outline: {
        thesis: "",
        outlinePoints: [{ side: "pro", claim: "", evidence: "", comparisonNote: "" }],
      },
      paragraph: { paragraphKind: "rebuttal-comparison", paragraphText: "   \n\n  " },
    });

    expect(result).toEqual({
      text: "",
      paragraphs: [],
      sourceStages: [],
      paragraphCount: 0,
    });
  });

  it("超長前階內容會嚴格遵守 12000 字元上限", () => {
    const longParagraph = "歷史結構轉型與工業化發展推動社會全面變革。".repeat(450);
    const result = buildFullEssayDraftFromStages({
      unpack: {
        stance: "我同意此觀點。".repeat(20),
      },
      paragraph: {
        paragraphKind: "peel",
        paragraphText: `${longParagraph}\n\n${longParagraph}`,
      },
    });

    expect(result.text.length).toBeLessThanOrEqual(12000);
    expect(result.paragraphCount).toBeGreaterThanOrEqual(1);
  });
});
