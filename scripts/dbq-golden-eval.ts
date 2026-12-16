/**
 * 香港中學歷史科資料回應題（DBQ）評核校準評估腳本（唯讀隔離暫存資料庫）。
 *
 * 依據香港 DSE 歷史科卷一及初中校本評分準則，驗證本平台確定性封頂與微攻略觸發規則：
 *   1. 高分綜合題（>=6 分）欠「個人所知史實」上限 <= 50%
 *   2. 雙資料題漏引第二則資料上限 <= 75%
 *   3. 原文高度照抄偵測上限 <= 50%
 *   4. 政治漫畫題有立場無視覺線索上限 <= 1 分
 *   5. 資料＋史實均衡高分題不被誤傷封頂
 *   6. 初中 2 分線索題與 4 分雙軌題評分穩健
 *   7. 數據表題欠具體數據時觸發 `data-no-figure` 微攻略卡
 *
 * 用法：npm run dbq:eval
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import type { DbqPromptTeacher } from "../src/lib/dbq-types";
import { closeDefaultDatabase, getDb } from "../src/server/db/connection";
import { createDbqPrompt } from "../src/server/repositories/dbq";
import {
  applyDbqSubCalibratedGuardrail,
  detectVerbatimSourceCopy,
  runDeterministicDbqFeedback,
} from "../src/server/services/dbq-feedback";

function buildSeniorCalibrationPrompt(): DbqPromptTeacher {
  return createDbqPrompt({
    id: "dbq-golden-cal-senior",
    title: "校準測試：1950–80 年代香港經濟轉型與冷戰影響",
    stage: "senior",
    topicId: "hs-topic-1",
    sectionIds: [],
    skillType: "source-and-knowledge",
    examFormat: "senior-dse",
    sources: [
      {
        label: "資料 A",
        title: "韓戰禁運後香港轉口與工業化數據表",
        provenance: "改寫自香港工商業統計摘要（1949–1960 年）",
        sourceType: "table",
        content: "1950年香港註冊工廠約1,478間；1960年增至5,346間，本地製衣及紡織業出口佔比由不足兩成升至逾七成。",
        tableData: {
          headers: ["年份", "註冊工廠數目", "本地產品出口佔比"],
          rows: [
            ["1950", "1,478", "約 15%"],
            ["1960", "5,346", "逾 70%"],
          ],
        },
      },
      {
        label: "資料 B",
        title: "1954 年香港政治漫畫（改寫描述）",
        provenance: "改寫自 1950 年代香港報章漫畫",
        sourceType: "cartoon",
        content: "漫畫描繪一艘標示「轉口貿易」的舊船擱淺在寫有「禁運」的暗礁上，岸邊工人卻正趕建寫有「製造業工廠」的橋樑通往國際市場。",
        imageCaption: "Workers building a bridge labelled Manufacturing away from the Embargo reef.",
      },
    ],
    subQuestions: [
      {
        id: "q1",
        label: "(a)",
        question: "資料 B 中的漫畫如何反映 1950 年代香港經濟面對的挑戰與轉機？試引用資料 B 解釋。",
        marks: 3,
        skillHint: "從漫畫中找出「暗礁」與「建橋」兩項視覺線索再推論。",
        markingPoints: [
          "引用漫畫中船隻擱淺在「禁運」暗礁，反映轉口貿易受挫的挑戰",
          "引用工人趕建「製造業工廠」橋樑，說明香港轉向出口加工工業尋找生機",
        ],
      },
      {
        id: "q2",
        label: "(b)",
        question: "根據資料 A，描述 1950 至 1960 年間香港工業的轉變趨勢。",
        marks: 4,
        skillHint: "必須寫出趨勢判斷及起訖年份與具體數據。",
        markingPoints: [
          "註冊工廠數目由 1950 年的 1,478 間急升至 1960 年的 5,346 間",
          "本地產品出口佔比由約 15% 大幅躍升至逾 70%，工業成為經濟支柱",
        ],
      },
      {
        id: "q3",
        label: "(c)",
        question: "「外來國際環境是推動戰後香港工業起飛的最關鍵因素。」參考資料 A 及資料 B，並就你所知，評論此說。",
        marks: 8,
        skillHint: "須並用資料 A、B 及個人所知史實（如上海資本南來、港府不干預政策），作平衡比較。",
        markingPoints: [
          "資料 A 與資料 B 反映韓戰及聯合國禁運切斷傳統轉口貿易，迫使香港轉向製造業出口（資料線索）",
          "就個人所知，1949 年前後內地特別是上海的資金、技術與勞工大批南來香港（個人史實）",
          "就個人所知，港府推行低稅率、自由港及積極不干預政策並興建工業區（個人史實）",
          "比較內外因素並作出衡量判斷（綜合論證）",
        ],
        structuredMarkingPoints: [
          { point: "引證資料 A 工廠增至 5,346 間及資料 B 禁運促轉型", maxMarks: 4, basis: "source", requiredSourceLabels: ["資料 A", "資料 B"] },
          { point: "結合個人所知：內地資金技術南來、廉價勞工與港府自由港低稅政策", maxMarks: 4, basis: "knowledge" },
        ],
      },
    ],
    rubricNotes: "金標準校準測試題組",
    status: "published",
    createdBy: "golden-eval",
  });
}

function buildJuniorCalibrationPrompt(): DbqPromptTeacher {
  return createDbqPrompt({
    id: "dbq-golden-cal-junior",
    title: "校準測試：工業革命對英國工人生活的影響",
    stage: "junior",
    topicId: "topic-5",
    sectionIds: [],
    skillType: "source-and-knowledge",
    examFormat: "junior-quick",
    sources: [
      {
        label: "資料 A",
        title: "1842 年英國工廠童工訪問紀錄節錄",
        provenance: "改寫自十九世紀英國國會調查報告",
        sourceType: "text",
        content: "「我在紡織廠每日工作十四小時，廠房空氣悶熱且充滿棉絮，工頭規定遲到五分鐘便扣除半天工資，不少孩子因過度疲勞而弄傷手指。」",
      },
    ],
    subQuestions: [
      {
        id: "q1",
        label: "(a)",
        question: "根據資料 A，指出工廠工人面對的兩項惡劣工作條件。",
        marks: 2,
        skillHint: "從資料中提取兩項具體狀況。",
        markingPoints: [
          "每日工作時間長達十四小時",
          "廠房空氣悶熱充滿棉絮／工資被嚴苛扣減或工傷風險高",
        ],
      },
      {
        id: "q2",
        label: "(b)",
        question: "結合資料 A 及就你所知，說明工業革命如何改變城市貧民的生活與社會抗爭。",
        marks: 4,
        skillHint: "資料線索＋課本史實舉例（如工人運動、童工法例改革）。",
        markingPoints: [
          "資料反映工廠制度剝削勞工，工時極長且缺乏安全保障",
          "配合所學，大量農民湧入城市居住環境擠迫衛生惡劣，促使工會成立及《十小時工作法》等社會改革出現",
        ],
      },
    ],
    rubricNotes: "初中校準測試題組",
    status: "published",
    createdBy: "golden-eval",
  });
}

function runEval(): boolean {
  const senior = buildSeniorCalibrationPrompt();
  const junior = buildJuniorCalibrationPrompt();
  const q1 = senior.subQuestions[0];
  const q2 = senior.subQuestions[1];
  const q3 = senior.subQuestions[2];

  const checks: { id: string; label: string; ok: boolean; detail: string }[] = [];

  // Case 1: 8 分綜合題只引資料、缺個人所知 -> 封頂 <= 4 分
  {
    const ans =
      "根據資料 A，1950年至1960年註冊工廠由1,478間增至5,346間；資料 B 顯示轉口貿易受禁運受挫，工人建起製造業工廠的橋樑，反映轉型成功。";
    const res = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: q3.id,
        label: q3.label,
        score: 7,
        maxMarks: q3.marks,
        strengths: [],
        gaps: [],
        suggestion: "",
        referencePoints: q3.markingPoints,
      },
      sub: q3,
      prompt: senior,
      answer: ans,
      verbatim: false,
      llmFlags: {
        missingSourceEvidence: false,
        missingSecondSource: false,
        missingPersonalKnowledge: true,
      },
    });
    const ok = res.score <= 4 && res.strategyTipKey === "missing-personal-knowledge";
    checks.push({
      id: "D1-missing-knowledge-cap",
      label: "高分題缺「個人所知史實」須封頂 <= 50%",
      ok,
      detail: `score=${res.score}/${q3.marks}, tip=${res.strategyTipKey ?? "none"}`,
    });
  }

  // Case 2: 雙資料綜合題只引資料 A，忽略資料 B -> 封頂 <= 6 分 + missing-second-source
  {
    const ans =
      "根據資料 A，工廠急增至5,346間、本地出口升至逾70%。就我所知，1949年後上海廠商帶同資本與技術南來香港，加上港府自由港低稅政策促進工業化。";
    const res = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: q3.id,
        label: q3.label,
        score: 7.5,
        maxMarks: q3.marks,
        strengths: [],
        gaps: [],
        suggestion: "",
        referencePoints: q3.markingPoints,
      },
      sub: q3,
      prompt: senior,
      answer: ans,
      verbatim: false,
      llmFlags: {
        missingSourceEvidence: false,
        missingSecondSource: true,
        missingPersonalKnowledge: false,
      },
    });
    const ok = res.score <= 6 && res.strategyTipKey === "missing-second-source";
    checks.push({
      id: "D2-missing-second-source",
      label: "要求並用雙資料但漏引資料 B 須封頂 <= 75%",
      ok,
      detail: `score=${res.score}/${q3.marks}, tip=${res.strategyTipKey ?? "none"}`,
    });
  }

  // Case 3: 原文高度直抄 -> verbatimCopyWarning & 封頂 <= 50%
  {
    const verbatimAns =
      "漫畫描繪一艘標示「轉口貿易」的舊船擱淺在寫有「禁運」的暗礁上，岸邊工人卻正趕建寫有「製造業工廠」的橋樑通往國際市場。";
    const isVerbatim = detectVerbatimSourceCopy(verbatimAns, senior);
    const res = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: q1.id,
        label: q1.label,
        score: 3,
        maxMarks: q1.marks,
        strengths: [],
        gaps: [],
        suggestion: "",
        referencePoints: q1.markingPoints,
      },
      sub: q1,
      prompt: senior,
      answer: verbatimAns,
      verbatim: isVerbatim,
    });
    const ok = isVerbatim && res.verbatimCopyWarning === true && res.score <= 1.5;
    checks.push({
      id: "D3-verbatim-copy",
      label: "整句直抄資料原文須警告並封頂 <= 50%",
      ok,
      detail: `verbatim=${isVerbatim}, score=${res.score}/${q1.marks}`,
    });
  }

  // Case 4: 漫畫題只有立場、無視覺線索 -> 封頂 <= 1 分 + cartoon-no-visual-clue
  {
    const ans = "作者認為香港經濟面對很大困難但將會轉好，立場正面樂觀。";
    const res = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: q1.id,
        label: q1.label,
        score: 3,
        maxMarks: q1.marks,
        strengths: [],
        gaps: [],
        suggestion: "",
        referencePoints: q1.markingPoints,
      },
      sub: q1,
      prompt: senior,
      answer: ans,
      verbatim: false,
      llmFlags: {
        missingSourceEvidence: true,
        missingVisualClue: true,
      },
    });
    const ok = res.score <= 1 && res.strategyTipKey === "cartoon-no-visual-clue";
    checks.push({
      id: "D4-cartoon-no-clue",
      label: "漫畫題只寫立場缺畫面線索上限 1 分",
      ok,
      detail: `score=${res.score}/${q1.marks}, tip=${res.strategyTipKey ?? "none"}`,
    });
  }

  // Case 5: 高中雙資料＋個人史實＋權衡結論 -> 高分通過且無封頂
  {
    const strongAns =
      "我在一定程度上同意。資料 A 顯示 1950 至 1960 年間香港註冊工廠由 1,478 間增至 5,346 間，本地出口升逾七成；資料 B 漫畫亦把傳統轉口船隻繪於「禁運」暗礁上，同時工人正興建「製造業工廠」橋樑，說明韓戰與聯合國禁運逼使香港經濟轉型。但就我所知，內在與中國內地因素同樣重要：1949 年前後大量上海企業家帶同資金、技術與機器南來香港，加上大量難民提供充裕勞動力，以及港府實行自由港與低稅政策、興建官塘工業區，才能成功把握海外市場。綜上所述，外來禁運是觸發轉型的關鍵轉捩點，但內地資源與本地政策則是成功起飛的根本條件。";
    const res = runDeterministicDbqFeedback({
      prompt: senior,
      answers: {
        q1: "資料 B 中船隻擱淺在禁運暗礁，反映韓戰禁運挫敗轉口貿易，而工人建製造業工廠橋樑反映工業轉型出路。",
        q2: "根據資料 A，1950 年至 1960 年間註冊工廠由 1,478 間急升至 5,346 間，本地出口佔比由約 15% 升至逾 70%。",
        q3: strongAns,
      },
      mode: "mock",
    });
    const q3Fb = res.subFeedbacks.find((f) => f.subQuestionId === "q3")!;
    const ok = q3Fb.score >= 5 && (!q3Fb.capReasons || q3Fb.capReasons.length === 0);
    checks.push({
      id: "D5-balanced-strong",
      label: "資料 A＋B 並用配個人史實不應誤觸封頂",
      ok,
      detail: `q3=${q3Fb.score}/${q3Fb.maxMarks}, total=${res.totalScore}/${res.maxScore}`,
    });
  }

  // Case 6: 初中 2 分線索題準確作答 -> >= 1.5 分
  {
    const fb = runDeterministicDbqFeedback({
      prompt: junior,
      answers: {
        q1: "根據資料 A，工廠工人面對每日工作長達十四小時，且廠房悶熱充滿棉絮及工傷風險高、容易被扣減工資。",
        q2: "資料反映工廠工時極長並存在剝削；就我所知，工業革命吸引農民湧入城市令居住環境擠迫衛生惡劣，促使後來英國出現工會運動及《十小時工作法》等社會改革。",
      },
      mode: "mock",
    });
    const j1 = fb.subFeedbacks[0];
    const j2 = fb.subFeedbacks[1];
    const ok = j1.score >= 1.5 && j2.score >= 3;
    checks.push({
      id: "D6-junior-dbq-clue",
      label: "初中 2+4 題組提取線索與結合所學評分穩健",
      ok,
      detail: `q1=${j1.score}/2, q2=${j2.score}/4`,
    });
  }

  // Case 7: 數據題若分數低於滿分時提供 `data-no-figure` 微卡引導
  {
    const res = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: q2.id,
        label: q2.label,
        score: 2,
        maxMarks: q2.marks,
        strengths: [],
        gaps: ["缺少具體年份數字"],
        suggestion: "",
        referencePoints: q2.markingPoints,
      },
      sub: q2,
      prompt: senior,
      answer: "根據資料 A，工廠數量不斷上升，本地出口比例亦顯著增加。",
      verbatim: false,
    });
    const ok = res.strategyTipKey === "data-no-figure";
    checks.push({
      id: "D7-table-data-no-figure",
      label: "數據趨勢題缺實際數字時配發 data-no-figure 微攻略",
      ok,
      detail: `score=${res.score}/${q2.marks}, tip=${res.strategyTipKey ?? "none"}`,
    });
  }

  // Case 8: 比較類題目分數低於滿分時觸發 `comparison-no-criterion`
  {
    const comparePrompt = createDbqPrompt({
      id: "dbq-golden-cal-compare",
      title: "校準測試：比較冷戰陣營立場",
      stage: "senior",
      topicId: "hs-topic-4",
      skillType: "compare-sources",
      sources: [
        { label: "資料 A", title: "美國杜魯門主義演說", provenance: "1947", sourceType: "speech", content: "美國必須支援自由人民抵抗武裝少數奪權。" },
        { label: "資料 B", title: "蘇聯日丹諾夫報告", provenance: "1947", sourceType: "speech", content: "世界分為帝國主義與反帝國主義民主兩大陣營。" },
      ],
      subQuestions: [
        {
          id: "q1",
          label: "(a)",
          question: "比較資料 A 與資料 B 對國際局勢的看法有何異同。",
          marks: 4,
          skillHint: "點出比較準則。",
          markingPoints: ["兩者皆認為世界正出現兩大陣營對立", "在誰應負責任與制度優劣上觀點完全相反"],
        },
      ],
      status: "published",
      createdBy: "golden-eval",
    });
    const compSub = comparePrompt.subQuestions[0];
    const res = applyDbqSubCalibratedGuardrail({
      fb: {
        subQuestionId: compSub.id,
        label: compSub.label,
        score: 2,
        maxMarks: compSub.marks,
        strengths: [],
        gaps: [],
        suggestion: "",
        referencePoints: compSub.markingPoints,
      },
      sub: compSub,
      prompt: comparePrompt,
      answer: "資料 A 提到自由人民；資料 B 講到兩大陣營對立。",
      verbatim: false,
    });
    const ok = res.strategyTipKey === "comparison-no-criterion";
    checks.push({
      id: "D8-comparison-micro-card",
      label: "比較題未對焦準則時配發 comparison-no-criterion 微攻略",
      ok,
      detail: `score=${res.score}/${compSub.marks}, tip=${res.strategyTipKey ?? "none"}`,
    });
  }

  let allPassed = true;
  console.log("=== DBQ 評核校準驗證結果 ===");
  for (const c of checks) {
    console.log(`${c.ok ? "PASS" : "FAIL"} [${c.id}] ${c.label} (${c.detail})`);
    if (!c.ok) allPassed = false;
  }
  return allPassed;
}

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dbq-golden-eval-"));
const tempDbPath = path.join(tempDir, "eval.sqlite");
const prevDb = process.env.APP_DATABASE_PATH;
const prevLlm = process.env.LLM_PROVIDER;
process.env.APP_DATABASE_PATH = tempDbPath;
process.env.LLM_PROVIDER = "mock";

try {
  getDb();
  const ok = runEval();
  process.exitCode = ok ? 0 : 1;
} finally {
  closeDefaultDatabase();
  if (prevDb === undefined) delete process.env.APP_DATABASE_PATH;
  else process.env.APP_DATABASE_PATH = prevDb;
  if (prevLlm === undefined) delete process.env.LLM_PROVIDER;
  else process.env.LLM_PROVIDER = prevLlm;
  fs.rmSync(tempDir, { recursive: true, force: true });
}
