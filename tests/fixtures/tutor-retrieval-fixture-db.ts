/**
 * 學伴檢索回歸測試專用：可重複、版本化的合成教材資料庫夾具。
 *
 * - 絕不開啟或讀取 `data/app.db` 或任何正式資料庫。
 * - 絕不包含受版權限制的出版社課文原文或學生個人資料。
 * - 每個測試檔案在未提供內容資料庫時呼叫 `setupTutorRetrievalFixtureDb(tag)`，
 *   於 `%TEMP%` 建立獨立暫存 SQLite 並匯入合成教材段落。
 */
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import { seedCurriculum } from "@/server/seed";

import { freshTestDatabasePath } from "../test-database";

export const TUTOR_RETRIEVAL_FIXTURE_VERSION = "v1-2026-12-25";

const NOW = "2026-12-25T00:00:00.000+08:00";

interface FixtureBlockSpec {
  topicId: string;
  sectionId?: string | null;
  text: string;
}

const SYNTHETIC_BLOCKS: readonly FixtureBlockSpec[] = [
  // topic-2：歐洲文明的發展（古典文明雕塑、建築、繪畫）
  {
    topicId: "topic-2",
    text: "古代希臘與羅馬的古典文明重視比例與寫實，雕塑與神廟建築風格深深影響後世歐洲藝術。",
  },
  {
    topicId: "topic-2",
    text: "古典文明時期的繪畫、雕塑與建築常展現均衡結構與人文氣息。",
  },
  {
    topicId: "topic-2",
    text: "羅馬帝國在建築技術上善用拱門與圓頂，留下宏偉的公共建築與雕塑作品。",
  },
  {
    topicId: "topic-2",
    text: "古代歐洲的雕塑和繪畫風格多以神話與人物為題材，並與建築裝飾緊密結合。",
  },

  // topic-4：早期香港地區的歷史
  {
    topicId: "topic-4",
    text: "早期香港的村民聚居在沿海與谷地，主要靠農耕、捕魚及鹽業維生。",
  },
  {
    topicId: "topic-4",
    text: "新界傳統圍村的村民建立祠堂與書室，維繫宗族生活與鄉村秩序。",
  },
  {
    topicId: "topic-4",
    text: "早期香港居民亦透過小規模貿易與航海活動與周邊地區往來。",
  },

  // topic-5：近代歐洲的興起（文藝復興、宗教改革、科學革命、工業革命、法國大革命與美國獨立革命比較）
  {
    topicId: "topic-5",
    text: "文藝復興時期的藝術三傑在繪畫與雕塑方面取得輝煌成就，強調人文主義精神。",
  },
  {
    topicId: "topic-5",
    text: "文藝復興推動文學與藝術革新，學者重新研究古典文明著作。",
  },
  {
    topicId: "topic-5",
    text: "宗教改革期間，馬丁路德批評羅馬天主教會出售贖罪券，促使部分歐洲人不再盲目相信教會的權威。",
  },
  {
    topicId: "topic-5",
    text: "宗教改革引起歐洲教派分立，動搖了羅馬天主教會在思想與政治上的獨尊地位。",
  },
  {
    topicId: "topic-5",
    text: "科學革命期間，學者透過觀察與實驗挑戰傳統觀念，提出日心說，反駁地球是宇宙中心的舊看法。",
  },
  {
    topicId: "topic-5",
    text: "過去不少學者以為地球處於宇宙中心，直至哥白尼與伽利略提出新天文學說才動搖此觀念。",
  },
  {
    topicId: "topic-5",
    text: "科學革命推動天文學與物理學進步，科學方法成為探索自然的重要途徑。",
  },
  {
    topicId: "topic-5",
    text: "科學革命的重大成就改變了人類對自然的認識，羅馬天主教會曾試圖壓制部分與教義不同的學說。",
  },
  {
    topicId: "topic-5",
    text: "工業革命始於十八世紀後期英國，大量工廠與蒸汽機出現，取代傳統家庭手工業並改變生產方式。",
  },
  {
    topicId: "topic-5",
    text: "蒸汽機與鐵路的應用令工業革命迅速擴散，城市人口與工廠數量大幅增長。",
  },
  {
    topicId: "topic-5",
    text: "法國大革命的成因包括等級制度不公、財政危機及啟蒙思想傳播，巴黎民眾最終處決了法國國王路易十六。",
  },
  {
    topicId: "topic-5",
    text: "法國大革命與美國獨立革命均受啟蒙思想影響，但前者推翻本國專制王權，後者則是爭取殖民地獨立。",
  },
  {
    topicId: "topic-5",
    text: "比較美國獨立革命與法國大革命的成因，兩者皆反對不公的稅收與專制統治，推動近代民主制度發展。",
  },

  // topic-6：歐洲國家的殖民擴張（非洲殖民主義、鴉片戰爭背景）
  {
    topicId: "topic-6",
    text: "十九世紀後期，歐洲國家在非洲積極推行殖民主義，爭奪原料、市場與勢力範圍。",
  },
  {
    topicId: "topic-6",
    text: "歐洲列強瓜分非洲並推行殖民主義，對非洲當地的政治界線與經濟結構造成深遠影響。",
  },
  {
    topicId: "topic-6",
    text: "歐洲各國在柏林會議上商討瓜分非洲的規則，劃定各自的勢力範圍。",
  },
  {
    topicId: "topic-6",
    text: "殖民主義擴張亦見於亞洲地區，列強在東南亞及東亞建立貿易據點。",
  },
  {
    topicId: "topic-6",
    text: "十九世紀中葉清朝與英國之間爆發鴉片戰爭，戰後簽訂了南京條約。",
  },
  {
    topicId: "topic-6",
    text: "鴉片戰爭是近代東亞史上的重要事件，標誌著西方列強與清廷接觸的新階段。",
  },

  // topic-7：美國的成立及發展（美國獨立戰爭與法國介入）
  {
    topicId: "topic-7",
    text: "美國獨立戰爭爆發後，殖民地軍隊爭取脫離英國統治並發表獨立宣言。",
  },
  {
    topicId: "topic-7",
    text: "在美國獨立戰爭期間，法國出於削弱對手英國的戰略考量，向美國提供軍事與財政援助。",
  },
  {
    topicId: "topic-7",
    text: "美國獨立後建立聯邦憲法，確立三權分立的共和政體。",
  },

  // topic-8：直至二十世紀初香港的成長與發展（香港島割讓、新界租借）
  {
    topicId: "topic-8",
    text: "1842年《南京條約》簽訂後，清廷割讓香港島予英國，反映香港島變為英國管治的成因與背景。",
  },
  {
    topicId: "topic-8",
    text: "英國取得香港島有多重背景因素與成因，香港島被割讓予英國後，英方逐步設立殖民行政與司法機構。",
  },
  {
    topicId: "topic-8",
    text: "香港島成為英國殖民地後，港英政府於香港島北岸興建維多利亞城及海港設施。",
  },
  {
    topicId: "topic-8",
    text: "十九世紀中葉起，英國在香港島實施自由港政策，吸引歐亞商船停泊香港島進行貿易。",
  },
  {
    topicId: "topic-8",
    text: "香港島的地理優勢與深水海港，令香港島發展為轉口貿易據點。",
  },
  {
    topicId: "topic-8",
    text: "隨著貿易增長，大量華人移居香港島，促進香港島早期市區與商業社區形成。",
  },
  {
    topicId: "topic-8",
    text: "1898年《展拓香港界址專條》簽訂，清廷將新界租借予英國，為期九十九年。",
  },
  {
    topicId: "topic-8",
    text: "英國管治香港島與新界期間，香港逐步發展為區內重要的轉口港與貿易中心。",
  },

  // topic-9：兩次世界大戰（初中）
  {
    topicId: "topic-9",
    text: "1914年歐洲兩大軍事集團對峙緊張，薩拉熱窩事件是第一次世界大戰爆發的導火線與原因。",
  },
  {
    topicId: "topic-9",
    text: "1914年歐洲爆發大戰的成因包括同盟體系、軍備競賽與民族主義矛盾。",
  },
  {
    topicId: "topic-9",
    text: "1914年前夕，歐洲列強之間的對立不斷累積，終致大戰爆發。",
  },
  {
    topicId: "topic-9",
    text: "第一次世界大戰結束後，戰勝國於1919年簽訂凡爾賽條約，要求德國承擔戰爭責任與巨額賠款，對德國經濟與社會打擊沉重。",
  },
  {
    topicId: "topic-9",
    text: "第一次世界大戰後成立的國際組織是國際聯盟（簡稱國聯），宗旨是維持世界和平與促進國際合作。",
  },
  {
    topicId: "topic-9",
    text: "國際聯盟在1930年代未能有效制止侵略行動而失敗，反映集體安全機制的弱點。",
  },
  {
    topicId: "topic-9",
    text: "國際聯盟失敗的關鍵包括美國沒有加入、缺乏常備武裝力量以及大國採取綏靖政策。",
  },
  {
    topicId: "topic-9",
    text: "國際聯盟對軸心國侵略缺乏實質制裁力，未能防止第二次世界大戰爆發。",
  },
  {
    topicId: "topic-9",
    text: "第二次世界大戰的原因包括凡爾賽條約引發的不滿、經濟大蕭條及法西斯侵略與綏靖政策。",
  },
  {
    topicId: "topic-9",
    text: "1941年日本偷襲美國海軍基地珍珠港，促使太平洋戰爭爆發並令美國投入第二次世界大戰。",
  },

  // topic-10：冷戰及後冷戰時代
  {
    topicId: "topic-10",
    text: "第二次世界大戰結束後，美國與蘇聯兩個大國在意識形態與軍事上長期對峙，形成冷戰局面。",
  },
  {
    topicId: "topic-10",
    text: "冷戰期間，東西柏林的柏林圍牆於1961年興建，成為歐洲分裂的象徵，至1989年才被拆除。",
  },
  {
    topicId: "topic-10",
    text: "柏林危機反映冷戰期間美蘇在德國問題上的尖銳對立。",
  },
  {
    topicId: "topic-10",
    text: "1962年古巴飛彈危機一度令美蘇接近爆發核戰，反映冷戰時期的國際緊張局勢。",
  },
  {
    topicId: "topic-10",
    text: "冷戰在1991年隨著蘇聯解體而正式結束，國際關係進入後冷戰時代。",
  },
  {
    topicId: "topic-10",
    text: "冷戰時期兩大陣營透過軍備競賽、外交施壓及文化體育交流角力，但未直接全面開戰。",
  },

  // topic-11：20世紀以來的國際合作（聯合國、種族隔離、南非制裁、環保不合作反向對照）
  {
    topicId: "topic-11",
    text: "聯合國於第二次世界大戰結束後的1945年成立，其目標與宗旨是維持國際和平與安全，並促進國際合作。",
  },
  {
    topicId: "topic-11",
    text: "國際組織可分為政府間國際組織與非政府國際組織兩大類，推動全球和平、人道援助與合作。",
  },
  {
    topicId: "topic-11",
    text: "南非白人政府長期推行種族隔離政策，限制非白人的政治與社會權利，引發國際社會強烈關注。",
  },
  {
    topicId: "topic-11",
    text: "聯合國大會多次譴責種族隔離政策，部分大國曾否決制裁南非白人政府的決議。",
  },
  {
    topicId: "topic-11",
    text: "在國際社會壓力下，南非的種族隔離政策於1990年代初逐步廢除，結束少數白人統治。",
  },
  {
    topicId: "topic-11",
    text: "國際聯盟與聯合國皆屬於維持世界和平的國際組織，兩者均設有大會與處理衝突的機構。",
  },
  // 重要反向對照：與甘地無關的「不合作」環保語境
  {
    topicId: "topic-11",
    text: "在國際環保協作議題上，部分已發展國家採取不合作態度，令減排協議難以落實。",
  },

  // topic-12：二十世紀香港的成長與蛻變（戰後工業、新市鎮、貨幣、九七回歸）
  {
    topicId: "topic-12",
    text: "香港戰後積極發展轉口貿易與製造業，紡織、塑膠及電子工業迅速起飛，帶動經濟增長。",
  },
  {
    topicId: "topic-12",
    text: "1950年代後，香港工業吸納大量勞工並擴大出口，令香港戰後轉型為輕工業中心。",
  },
  {
    topicId: "topic-12",
    text: "為紓緩市區擠迫與配合人口增長，香港政府自1970年代起發展多個新市鎮，改善居民居住環境。",
  },
  {
    topicId: "topic-12",
    text: "沙田、屯門及荃灣等新市鎮設有公營房屋與交通網絡，反映香港戰後城市規劃與新市鎮發展。",
  },
  {
    topicId: "topic-12",
    text: "發展新市鎮同時帶動社區設施與學校擴建，分流了港島與九龍核心市區的人口壓力。",
  },
  {
    topicId: "topic-12",
    text: "香港政府推行穩定貨幣與聯繫匯率制度，強化香港作為國際金融中心的地位。",
  },
  {
    topicId: "topic-12",
    text: "金融與貨幣體系的穩健發展，吸引多間跨國銀行於香港設立地區總部。",
  },
  {
    topicId: "topic-12",
    text: "二十世紀後期香港的服務業與貿易轉口迅速擴大，經濟結構更趨多元化。",
  },
  {
    topicId: "topic-12",
    text: "1997年香港九七年回歸後，按《基本法》實行一國兩制，保持原有社會制度與生活方式。",
  },

  // hs-topic-3：高中課題3（明治維新）
  {
    topicId: "hs-topic-3",
    text: "日本明治維新推行廢藩置縣與四民平等政策，改革舊有封建制度與身份階層，推動近代化。",
  },
  {
    topicId: "hs-topic-3",
    text: "明治維新期間政府提倡殖產興業與文明開化，引進西方科技、教育與軍事制度。",
  },
  {
    topicId: "hs-topic-3",
    text: "明治時期的憲政改革與經濟轉型，使日本迅速崛起成為亞洲近代強國。",
  },

  // hs-topic-4：高中課題4（1900–1914 國際關係、凡爾賽條約、國際聯盟、珍珠港事件）
  {
    topicId: "hs-topic-4",
    text: "1900年至1914年的國際關係受到軍備競賽、同盟體系及殖民地衝突影響，歐洲局勢於1914年惡化並爆發大戰。",
  },
  {
    topicId: "hs-topic-4",
    text: "1914年歐洲大戰的背景與演變，反映二十世紀初國際秩序的脆弱與衝突。",
  },
  {
    topicId: "hs-topic-4",
    text: "1914年歐洲列強捲入大規模軍事衝突，局勢迅速演變為世界大戰。",
  },
  {
    topicId: "hs-topic-4",
    text: "第一次世界大戰後，各國在巴黎和會商討戰後秩序安排與國際聯盟的設立。",
  },
  {
    topicId: "hs-topic-4",
    text: "《凡爾賽條約》是第一次世界大戰後的重要和約，其領土與賠償條款與國際聯盟盟約緊密相連。",
  },
  {
    topicId: "hs-topic-4",
    text: "國際聯盟在兩次大戰期間試圖以集體安全維護和平，但面對強國侵略時缺乏足夠執行力。",
  },
  {
    topicId: "hs-topic-4",
    text: "1941年珍珠港事件爆發後，美國正式捲入第二次世界大戰，戰火擴大至整個太平洋地區。",
  },
  {
    topicId: "hs-topic-4",
    text: "珍珠港事件標誌著美日關係徹底破裂，改變了歐亞兩大戰場的力量對比。",
  },

  // hs-topic-5：高中課題5（二次大戰後的重建與經濟增長、協作與繁榮）
  {
    topicId: "hs-topic-5",
    text: "二次大戰後的重建與經濟增長有賴國際合作、科技創新及貿易自由化，推動世界協作與繁榮。",
  },
  {
    topicId: "hs-topic-5",
    text: "歐洲與東亞國家在二次大戰後推行重建計劃，工業與出口經濟迅速復甦並實現持續經濟增長。",
  },
  {
    topicId: "hs-topic-5",
    text: "二次大戰後成立的多邊金融與貿易機制，促進了各國經濟協作與繁榮。",
  },
];

let cachedDbPath: string | null = null;

/**
 * 若目前連線尚未載入教材課題，建立獨立暫存 SQLite 並匯入合成教材夾具。
 * 回傳所使用的暫存資料庫路徑。
 */
export function setupTutorRetrievalFixtureDb(tag: string): string {
  const dbPath = freshTestDatabasePath(tag);
  process.env.APP_DATABASE_PATH = dbPath;
  process.env.BACKUP_ENABLED = "false";
  closeDefaultDatabase();

  const db = getDb();
  seedCurriculum();

  // 按課題各自建立一份已核准開放的合成教材文件，確保 student_distribution=1 且 rights_confirmed_at 非空
  const byTopic = new Map<string, FixtureBlockSpec[]>();
  for (const spec of SYNTHETIC_BLOCKS) {
    const list = byTopic.get(spec.topicId) ?? [];
    list.push(spec);
    byTopic.set(spec.topicId, list);
  }

  // 按課題各自建立一份合成教材文件。注意：`rights_confirmed_by` 明確標示為合成夾具專用，
  // 絕不可視為真實教材版權授權證據，且僅存在於 `%TEMP%` 獨立暫存 SQLite 內。
  const insertDoc = db.prepare(
    `INSERT INTO material_documents
       (id, file_name, kind, status, created_at, student_distribution, rights_confirmed_at, rights_confirmed_by)
     VALUES (?, ?, 'demo', 'ready', ?, 1, ?, 'synthetic-test-fixture-only')`,
  );
  const insertBlock = db.prepare(
    `INSERT INTO material_blocks
       (id, document_id, topic_id, section_id, sort_order, type, text, source_location, created_at, extraction_method)
     VALUES (?, ?, ?, ?, ?, 'paragraph', ?, ?, ?, 'native')`,
  );

  const publishTopic = db.prepare("UPDATE topics SET published = 1 WHERE id = ?");
  for (const [topicId, blocks] of byTopic.entries()) {
    publishTopic.run(topicId);
    const docId = `fx-doc-${TUTOR_RETRIEVAL_FIXTURE_VERSION}-${topicId}`;
    insertDoc.run(docId, `合成夾具_${topicId}.docx`, NOW, NOW);
    blocks.forEach((block, index) => {
      insertBlock.run(
        `${docId}-b${index}`,
        docId,
        block.topicId,
        block.sectionId ?? null,
        index,
        block.text,
        `合成夾具 ${TUTOR_RETRIEVAL_FIXTURE_VERSION} · 第 ${index + 1} 段`,
        NOW,
      );
    });
  }

  cachedDbPath = dbPath;
  return dbPath;
}

export function getTutorRetrievalFixtureDbPath(): string | null {
  return cachedDbPath;
}
