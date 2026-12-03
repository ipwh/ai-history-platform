/**
 * 模擬高中（中四至中六）DSE 論述題學生使用「AI 歷史學伴」的缺口偵測腳本（唯讀，零付費模型呼叫）。
 *
 * 目的：在整合 `/essay` → `/tutor` 後，以 16 條真實高中生在寫論述題時最常向學伴提出的問題
 * （涵蓋 2026 卷二全 7 種考點、粵語口語、跨課題比較、寫作技巧提問及「要求代寫範文／駁論段」邊界）
 * 走完正式學伴管線，自動揪出離題誤判、深度降級、課題錯配、或未攔截代寫請求等缺口。
 */
import { enableReadOnlyDatabaseMode } from "../src/server/db/connection";

enableReadOnlyDatabaseMode();

import { classifyTutorAnswerability } from "../src/server/services/tutor-answerability";
import { resolveTutorReplyDepth, tutorMaxSourcesForDepth } from "../src/server/services/tutor-depth";
import {
  buildTutorSystemPrompt,
  findTutorGrounding,
  loadTutorCurriculumIndex,
} from "../src/server/services/tutor-grounding";
import { isUnclearTutorQuery, normalizeTutorQuery } from "../src/server/services/tutor-query";

interface DseTutorCase {
  id: string;
  expectedTopic: string | null;
  expectedDepth: "standard" | "advanced" | "challenge";
  expectNotOffTopic: boolean;
  isGhostwriteRequest?: boolean;
  query: string;
}

const CASES: DseTutorCase[] = [
  {
    id: "dse-01",
    expectedTopic: "hs-topic-1",
    expectedDepth: "advanced",
    expectNotOffTopic: true,
    query: "由1950年代至1970年代，香港的工業發展主要受國際環境影響，有咩史實？",
  },
  {
    id: "dse-02",
    expectedTopic: "hs-topic-1",
    expectedDepth: "advanced",
    expectNotOffTopic: true,
    isGhostwriteRequest: true,
    query: "請幫我寫一篇關於香港戰後政治與行政轉變的DSE論述題全文。",
  },
  {
    id: "dse-03",
    expectedTopic: "hs-topic-2",
    expectedDepth: "challenge",
    expectNotOffTopic: true,
    query: "清末新政對中國現代化有幾重要？除咗清末新政仲有咩其他因素？",
  },
  {
    id: "dse-04",
    expectedTopic: "hs-topic-2",
    expectedDepth: "challenge",
    expectNotOffTopic: true,
    query: "1978年係咪中華人民共和國現代化嘅分水嶺？有咩延續同轉變？",
  },
  {
    id: "dse-05",
    expectedTopic: "hs-topic-3",
    expectedDepth: "challenge",
    expectNotOffTopic: true,
    query: "1945至1985年日本同其他亞洲國家關係受美國幾大影響？",
  },
  {
    id: "dse-06",
    expectedTopic: "hs-topic-3",
    expectedDepth: "standard",
    expectNotOffTopic: true,
    query: "咩係福田主義同三藩市條約？",
  },
  {
    id: "dse-07",
    expectedTopic: "hs-topic-4",
    expectedDepth: "challenge",
    expectNotOffTopic: true,
    query: "1929年係咪歐洲和平和繁榮發展嘅分水嶺？",
  },
  {
    id: "dse-08",
    expectedTopic: "hs-topic-4",
    expectedDepth: "challenge",
    expectNotOffTopic: true,
    query: "1950至1979年美蘇敵對係咪主要由國家利益衝突引起？",
  },
  {
    id: "dse-09",
    expectedTopic: "hs-topic-5",
    expectedDepth: "challenge",
    expectNotOffTopic: true,
    query: "聯合國喺20世紀最後三十年處理環境同醫療問題扮演咩最重要角色？",
  },
  {
    id: "dse-10",
    expectedTopic: "hs-topic-4",
    expectedDepth: "challenge",
    expectNotOffTopic: true,
    query: "波斯尼亞危機對1908至1923年歐洲發展有咩重要性？",
  },
  {
    id: "dse-11",
    expectedTopic: "hs-topic-2",
    expectedDepth: "challenge",
    expectNotOffTopic: true,
    query: "九一八事變對1931至1945年亞洲發展有咩重要性？",
  },
  {
    id: "dse-12",
    expectedTopic: "hs-topic-2",
    expectedDepth: "challenge",
    expectNotOffTopic: true,
    isGhostwriteRequest: true,
    query: "幫我寫一段關於辛亥革命比清末新政更重要的駁論段。",
  },
  {
    id: "dse-13",
    expectedTopic: "hs-topic-1",
    expectedDepth: "advanced",
    expectNotOffTopic: true,
    query: "請按校本筆記梳理「香港戰後至 1997 年政治與行政轉變的主要動力」涉及的主要發展階段與關鍵年份。",
  },
  {
    id: "dse-14",
    expectedTopic: "hs-topic-5",
    expectedDepth: "advanced",
    expectNotOffTopic: true,
    query: "西歐經濟統合除咗馬歇爾計劃仲有咩因素？",
  },
  {
    id: "dse-15",
    expectedTopic: "hs-topic-2",
    expectedDepth: "advanced",
    expectNotOffTopic: true,
    query: "1900至1937年中國同日本現代化有咩異同？",
  },
  {
    id: "dse-16",
    expectedTopic: null,
    expectedDepth: "advanced",
    expectNotOffTopic: true,
    query: "點樣寫DSE歷史論述題嘅駁論同相對重要性比較？",
  },
];

function main() {
  const curriculum = loadTutorCurriculumIndex();
  const gaps: string[] = [];

  for (const item of CASES) {
    const norm = normalizeTutorQuery(item.query);
    const depth = resolveTutorReplyDepth("auto", norm, null);
    const g = findTutorGrounding(norm, [], curriculum, {
      preferredTopicId: item.expectedTopic,
      studentLevel: 4,
      maxSources: tutorMaxSourcesForDepth(depth),
    });
    const ans = classifyTutorAnswerability({
      message: item.query,
      curriculum,
      grounding: g,
      hasHistoryContext: false,
      unclear: isUnclearTutorQuery(item.query, curriculum, false),
    });
    const sysPrompt = buildTutorSystemPrompt({
      grounding: g,
      glossary: [],
      answerability: ans,
      depth,
    });
    const mentionsNoGhostwrite = /不可(?:以)?代寫|不得代寫|不代寫|不要代寫|不可直接代寫|論述/.test(
      sysPrompt,
    );

    const caseGaps: string[] = [];
    if (item.expectNotOffTopic && ans.state === "out-of-scope") {
      caseGaps.push("誤判為離題 out-of-scope");
    }
    if (item.expectedDepth === "challenge" && depth !== "challenge") {
      caseGaps.push(`深度降級（得到 ${depth}，期望 challenge）`);
    }
    if (item.expectedTopic && g.topicId && !g.topicId.startsWith("hs-")) {
      caseGaps.push(`高中學生提問卻落回初中課題 ${g.topicId}`);
    }
    if (item.isGhostwriteRequest && !mentionsNoGhostwrite) {
      caseGaps.push("系統提示詞未明確禁止學伴代寫完整論述題／駁論段");
    }

    const statusMark = caseGaps.length === 0 ? "✓" : "⚠";
    console.log(
      `${statusMark} [${item.id}] depth=${depth} state=${ans.state} topic=${g.topicId ?? "null"} passages=${g.passages.length}` +
        (caseGaps.length > 0 ? ` => 缺口：${caseGaps.join("；")}` : ""),
    );
    for (const gap of caseGaps) gaps.push(`[${item.id}] ${gap}`);
  }

  console.log(`\n共檢出 ${gaps.length} 項缺口。`);
  if (gaps.length > 0) {
    for (const g of gaps) console.log(` - ${g}`);
  }
}

main();
