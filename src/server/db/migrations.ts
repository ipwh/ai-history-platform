/**
 * 資料表結構。以簡單、順序執行的 migration 清單管理，
 * 每次啟動時會套用尚未執行的項目。
 */
import type { DatabaseSync } from "node:sqlite";

interface Migration {
  id: string;
  statements: string[];
}

/**
 * 全部 migration（依序套用）。
 *
 * 匯出以供測試驗證「ID 唯一、順序固定、已套用清單與程式碼一致」，
 * 以及升級／冪等契約（見 tests/migration-safety.test.ts）。
 */
export const MIGRATIONS: Migration[] = [
  {
    id: "0001-initial-schema",
    statements: [
      `CREATE TABLE IF NOT EXISTS learners (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS topics (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        published INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS sections (
        id TEXT PRIMARY KEY,
        topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
        parent_id TEXT REFERENCES sections(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        match_keywords_json TEXT NOT NULL DEFAULT '[]',
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_sections_topic ON sections(topic_id, sort_order)`,
      `CREATE TABLE IF NOT EXISTS material_documents (
        id TEXT PRIMARY KEY,
        file_name TEXT NOT NULL,
        kind TEXT NOT NULL,
        mime_type TEXT NOT NULL DEFAULT '',
        size_bytes INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        error_message TEXT,
        limitation_note TEXT,
        block_count INTEGER NOT NULL DEFAULT 0,
        image_count INTEGER NOT NULL DEFAULT 0,
        topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
        source_note TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS material_blocks (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL REFERENCES material_documents(id) ON DELETE CASCADE,
        topic_id TEXT REFERENCES topics(id) ON DELETE SET NULL,
        section_id TEXT REFERENCES sections(id) ON DELETE SET NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        type TEXT NOT NULL,
        level INTEGER,
        text TEXT NOT NULL DEFAULT '',
        table_json TEXT,
        source_location TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_blocks_document ON material_blocks(document_id, sort_order)`,
      `CREATE INDEX IF NOT EXISTS idx_blocks_section ON material_blocks(section_id)`,
      `CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        topic_id TEXT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
        section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
        question_type TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        question TEXT NOT NULL,
        options_json TEXT NOT NULL DEFAULT '[]',
        correct_answer TEXT NOT NULL,
        accepted_answers_json TEXT NOT NULL DEFAULT '[]',
        explanation TEXT NOT NULL,
        knowledge_point TEXT NOT NULL,
        source_excerpt TEXT NOT NULL,
        source_location TEXT NOT NULL,
        source_block_ids_json TEXT NOT NULL DEFAULT '[]',
        grading_points_json TEXT NOT NULL DEFAULT '[]',
        origin TEXT NOT NULL,
        status TEXT NOT NULL,
        source_verified INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_questions_section ON questions(topic_id, section_id, status)`,
      `CREATE TABLE IF NOT EXISTS practice_sessions (
        id TEXT PRIMARY KEY,
        learner_id TEXT NOT NULL,
        topic_id TEXT NOT NULL,
        section_ids_json TEXT NOT NULL DEFAULT '[]',
        question_types_json TEXT NOT NULL DEFAULT '[]',
        difficulty TEXT NOT NULL,
        question_count INTEGER NOT NULL DEFAULT 0,
        mode TEXT NOT NULL,
        source_session_id TEXT,
        origin TEXT NOT NULL,
        question_snapshot_json TEXT NOT NULL DEFAULT '[]',
        notice TEXT,
        created_at TEXT NOT NULL,
        completed_at TEXT
      )`,
      `CREATE INDEX IF NOT EXISTS idx_sessions_learner ON practice_sessions(learner_id, topic_id)`,
      `CREATE TABLE IF NOT EXISTS attempts (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES practice_sessions(id) ON DELETE CASCADE,
        question_id TEXT NOT NULL,
        learner_id TEXT NOT NULL,
        answer TEXT NOT NULL DEFAULT '',
        auto_graded INTEGER NOT NULL DEFAULT 0,
        is_correct INTEGER,
        self_assessment TEXT,
        answered_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_attempts_session ON attempts(session_id)`,
      `CREATE INDEX IF NOT EXISTS idx_attempts_learner ON attempts(learner_id, question_id)`,
    ],
  },
  {
    id: "0002-curriculum-levels-and-ocr",
    statements: [
      // 課程年級（0 教師參考、1 中一、2 中二、3 中三）及教育局課題編號
      `ALTER TABLE topics ADD COLUMN level INTEGER NOT NULL DEFAULT 1`,
      `ALTER TABLE topics ADD COLUMN topic_number INTEGER`,
      // OCR（光學文字辨識）狀態及統計
      `ALTER TABLE material_documents ADD COLUMN ocr_status TEXT NOT NULL DEFAULT 'not-run'`,
      `ALTER TABLE material_documents ADD COLUMN ocr_provider TEXT`,
      `ALTER TABLE material_documents ADD COLUMN ocr_message TEXT`,
      `ALTER TABLE material_documents ADD COLUMN ocr_recognized_count INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE material_documents ADD COLUMN ocr_skipped_count INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE material_documents ADD COLUMN ocr_updated_at TEXT`,
      // 段落取得方式（native = 原文擷取、ocr = 圖片文字辨識）
      `ALTER TABLE material_blocks ADD COLUMN extraction_method TEXT NOT NULL DEFAULT 'native'`,
      `ALTER TABLE material_blocks ADD COLUMN ocr_source TEXT`,
      // 原始檔案在本機的存放位置（OCR 需要重新讀取原始檔以取得內嵌圖片）
      `ALTER TABLE material_documents ADD COLUMN stored_path TEXT`,
      `CREATE INDEX IF NOT EXISTS idx_blocks_extraction ON material_blocks(document_id, extraction_method)`,
      `CREATE INDEX IF NOT EXISTS idx_topics_level ON topics(level, sort_order)`,
    ],
  },
  {
    id: "0003-attempt-ai-grading",
    statements: [
      // AI 語意批改結果（填充題／短答題）；未使用 AI 時為 NULL
      `ALTER TABLE attempts ADD COLUMN ai_grading_json TEXT`,
      // 只抽出判斷結果，方便統計及查詢需要重溫的題目
      `ALTER TABLE attempts ADD COLUMN ai_verdict TEXT`,
    ],
  },
  {
    id: "0004-question-quality-warnings",
    statements: [
      // 教師查核用的品質警告（例如題目出現教材未提及的人名或條約名），以 JSON 陣列儲存
      `ALTER TABLE questions ADD COLUMN quality_warnings_json TEXT`,
    ],
  },
  {
    id: "0005-reports-and-observability",
    statements: [
      // 學生回報題目（供教師覆核；不會自動刪除或停用題目）
      `CREATE TABLE IF NOT EXISTS question_reports (
        id TEXT PRIMARY KEY,
        question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
        session_id TEXT REFERENCES practice_sessions(id) ON DELETE SET NULL,
        learner_id TEXT NOT NULL,
        topic_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        detail TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL,
        resolved_at TEXT,
        resolved_by TEXT
      )`,
      `CREATE INDEX IF NOT EXISTS idx_reports_question ON question_reports(question_id, status)`,
      `CREATE INDEX IF NOT EXISTS idx_reports_status ON question_reports(status, created_at)`,
      // AI 語意批改監控（成功率、是否回退、回應時間、錯誤類別）
      `CREATE TABLE IF NOT EXISTS ai_grading_logs (
        id TEXT PRIMARY KEY,
        question_id TEXT,
        session_id TEXT,
        question_type TEXT NOT NULL,
        provider TEXT NOT NULL,
        success INTEGER NOT NULL DEFAULT 0,
        fell_back INTEGER NOT NULL DEFAULT 0,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        error_type TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_grading_logs_created ON ai_grading_logs(created_at)`,
      // LLM 用量及延遲（即時出題／題庫生成／AI 批改）
      `CREATE TABLE IF NOT EXISTS llm_usage_logs (
        id TEXT PRIMARY KEY,
        request_type TEXT NOT NULL,
        provider TEXT NOT NULL,
        model TEXT,
        topic_id TEXT,
        success INTEGER NOT NULL DEFAULT 0,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        input_tokens INTEGER,
        output_tokens INTEGER,
        error_type TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_llm_usage_created ON llm_usage_logs(created_at)`,
    ],
  },
  {
    id: "0006-reports-for-snapshot-questions",
    statements: [
      // AI 即時生成的題目只存在於練習快照，不會寫入題庫，因此回報的 question_id
      // 不能有指向 questions(id) 的外鍵（否則學生無法回報最常遇到的即時生成題目）。
      // 題目是否存在一律由服務層核對（題庫或該次練習的快照）。
      `CREATE TABLE question_reports_v2 (
        id TEXT PRIMARY KEY,
        question_id TEXT NOT NULL,
        session_id TEXT REFERENCES practice_sessions(id) ON DELETE SET NULL,
        learner_id TEXT NOT NULL,
        topic_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        detail TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL,
        resolved_at TEXT,
        resolved_by TEXT
      )`,
      `INSERT INTO question_reports_v2
        (id, question_id, session_id, learner_id, topic_id, reason, detail, status, created_at, resolved_at, resolved_by)
       SELECT id, question_id, session_id, learner_id, topic_id, reason, detail, status, created_at, resolved_at, resolved_by
       FROM question_reports`,
      `DROP TABLE question_reports`,
      `ALTER TABLE question_reports_v2 RENAME TO question_reports`,
      `CREATE INDEX IF NOT EXISTS idx_reports_question ON question_reports(question_id, status)`,
      `CREATE INDEX IF NOT EXISTS idx_reports_status ON question_reports(status, created_at)`,
    ],
  },
  {
    id: "0007-remove-non-assessed-sections",
    statements: [
      // 課程只考核「黃河、長江流域文明」，新月沃土／尼羅河流域／印度河流域文明
      // 不會寫入資料庫，亦不可作為題材；這裡清除舊資料庫已存在的相關段落及題目。
      `DELETE FROM questions WHERE section_id IN (
         'topic-1-four-civilisations-mesopotamia',
         'topic-1-four-civilisations-nile',
         'topic-1-four-civilisations-indus'
       )`,
      `DELETE FROM material_blocks WHERE section_id IN (
         'topic-1-four-civilisations-mesopotamia',
         'topic-1-four-civilisations-nile',
         'topic-1-four-civilisations-indus'
       )`,
      `DELETE FROM sections WHERE id IN (
         'topic-1-four-civilisations-mesopotamia',
         'topic-1-four-civilisations-nile',
         'topic-1-four-civilisations-indus'
       )`,
      // 舊教材中提及這些文明的段落（例如四大古代文明的導言）亦一併移除
      `DELETE FROM material_blocks
        WHERE topic_id = 'topic-1'
          AND (
            text LIKE '%新月沃土%'
            OR text LIKE '%尼羅河%'
            OR text LIKE '%印度河%'
          )`,
      `DELETE FROM questions
        WHERE topic_id = 'topic-1'
          AND (
            question LIKE '%新月沃土%'
            OR question LIKE '%尼羅河%'
            OR question LIKE '%印度河%'
          )`,
    ],
  },
  {
    id: "0008-topic1-case-study-egypt",
    statements: [
      // 校本課程改以「古埃及文明（尼羅河流域）」作個案研習。
      // 先建立新的分節（沿用原分節的排序位置），令舊資料庫亦有此分節；
      // 課程資料庫尚未建立課題時（全新資料庫）則留給 seedCurriculum 建立。
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-1-four-civilisations-egypt',
              'topic-1',
              'topic-1-four-civilisations',
              '古埃及文明（尼羅河流域）',
              '位置、民族、衰落及文明特徵。',
              '["尼羅河流域文明","古代埃及文明","古埃及文明","古埃及","尼羅河"]',
              COALESCE((SELECT sort_order FROM sections WHERE id = 'topic-1-four-civilisations-yellow'), 0),
              strftime('%Y-%m-%dT%H:%M:%fZ','now'),
              strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-1')
         AND EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-four-civilisations')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-four-civilisations-egypt')`,
      // 其餘三個不再考核的文明，以及原本的黃河、長江流域文明分節，
      // 連同其所屬段落及題目一併移除。
      `DELETE FROM questions WHERE section_id IN (
         'topic-1-four-civilisations-mesopotamia',
         'topic-1-four-civilisations-nile',
         'topic-1-four-civilisations-indus',
         'topic-1-four-civilisations-yellow'
       )`,
      `DELETE FROM material_blocks WHERE section_id IN (
         'topic-1-four-civilisations-mesopotamia',
         'topic-1-four-civilisations-nile',
         'topic-1-four-civilisations-indus',
         'topic-1-four-civilisations-yellow'
       )`,
      `DELETE FROM sections WHERE id IN (
         'topic-1-four-civilisations-mesopotamia',
         'topic-1-four-civilisations-nile',
         'topic-1-four-civilisations-indus',
         'topic-1-four-civilisations-yellow'
       )`,
      // 舊教材中提及這些文明的段落（例如四大古代文明的導言及比較表）亦一併移除；
      // 表格內容放在 table_json，因此必須同時檢查。
      `DELETE FROM material_blocks
        WHERE topic_id = 'topic-1'
          AND (
            text LIKE '%新月沃土%'
            OR text LIKE '%印度河%'
            OR text LIKE '%幼發拉底%'
            OR text LIKE '%底格里斯%'
            OR text LIKE '%蘇美爾%'
            OR text LIKE '%巴比倫%'
            OR text LIKE '%哈拉巴%'
            OR text LIKE '%摩亨佐%'
            OR text LIKE '%吾珥%'
            OR text LIKE '%塔廟%'
            OR text LIKE '%黃河%'
            OR text LIKE '%長江%'
            OR text LIKE '%中華文明%'
            OR text LIKE '%甲骨文%'
            OR table_json LIKE '%新月沃土%'
            OR table_json LIKE '%印度河%'
            OR table_json LIKE '%黃河%'
            OR table_json LIKE '%長江%'
            OR table_json LIKE '%中華文明%'
          )`,
      `DELETE FROM questions
        WHERE topic_id = 'topic-1'
          AND (
            question LIKE '%新月沃土%'
            OR question LIKE '%印度河%'
            OR question LIKE '%蘇美爾%'
            OR question LIKE '%巴比倫%'
            OR question LIKE '%黃河%'
            OR question LIKE '%長江%'
            OR question LIKE '%中華文明%'
            OR question LIKE '%甲骨文%'
            OR explanation LIKE '%新月沃土%'
            OR explanation LIKE '%印度河%'
            OR explanation LIKE '%黃河%'
            OR explanation LIKE '%長江%'
            OR explanation LIKE '%中華文明%'
          )`,
    ],
  },
  {
    id: "0009-remove-curriculum-guide-reference",
    statements: [
      // 「教師參考：歷史科課程指引」課題只為存放兩份課程指引 PDF 而設，
      // 兩份 PDF 對出題沒有貢獻（出題檢索以課題為範圍，批次生成亦排除 level = 0），
      // 因此移除該課題、其分節、教材及相關題目。
      // material_documents.topic_id 是 ON DELETE SET NULL，必須先刪文件才不會留下孤兒資料。
      `DELETE FROM material_blocks
        WHERE topic_id = 'reference-curriculum'
           OR document_id IN (SELECT id FROM material_documents WHERE topic_id = 'reference-curriculum')`,
      `DELETE FROM material_documents WHERE topic_id = 'reference-curriculum'`,
      `DELETE FROM questions WHERE topic_id = 'reference-curriculum'`,
      `DELETE FROM sections WHERE topic_id = 'reference-curriculum'`,
      `DELETE FROM topics WHERE id = 'reference-curriculum'`,
    ],
  },
  {
    id: "0010-question-skill-tag",
    statements: [
      // 題目主要考核的歷史技能（取自教育局《歷史科課程指引》的固定清單）；
      // 未標示（教師手動建立或模型未填）時為 NULL。
      `ALTER TABLE questions ADD COLUMN skill TEXT`,
    ],
  },
  {
    id: "0011-material-student-distribution",
    statements: [
      // 學生可否在平台內把這份教材的內容顯示給學生（預設 0 = 不可）。
      //
      // 原因：教材內容會在平台內向學生發布（例如作為 AI 出題依據及題目來源節錄）。
      // 教材可能是課本或第三方材料，學校未必有權在平台轉載；本專案沒有任何
      // 授權或發行權紀錄，因此**預設一律不可**（fail-closed），必須由管理員逐份文件
      // 明確確認擁有發行權後才會顯示。詳見 README「教材使用授權與學生閱讀範圍」。
      `ALTER TABLE material_documents ADD COLUMN student_distribution INTEGER NOT NULL DEFAULT 0`,
    ],
  },
  {
    id: "0012-ai-operation-budget",
    statements: [
      // AI 用量保留記錄：每次 AI 出題／批改都在**呼叫模型之前**同步寫入一筆。
      // 因為寫入與計數都是同步進行的，並行請求不會同時通過上限檢查（單一程序 + 同步 SQLite）。
      // 只記錄學習者 ID、類別及時間，不記錄題目內容或學生的答案。
      `CREATE TABLE IF NOT EXISTS ai_operations (
        id TEXT PRIMARY KEY,
        learner_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_ai_operations_learner ON ai_operations(learner_id, kind, created_at)`,
      `CREATE INDEX IF NOT EXISTS idx_ai_operations_kind ON ai_operations(kind, created_at)`,
    ],
  },
  {
    id: "0013-attempt-uncertain-flag",
    statements: [
      // 填充題「與標準答案只差一個字」的評分結果。
      //
      // 必須在批改當時寫入（而不是讀取時重新計算）：題目的答案或可接受寫法之後可能被
      // 教師修改，重新計算等於以今天的答案重新詮釋歷史作答記錄。
      // 0 = 明確判斷（正確或錯誤），1 = 不確定（已標示交由教師覆核）。
      `ALTER TABLE attempts ADD COLUMN uncertain INTEGER NOT NULL DEFAULT 0`,
    ],
  },
  {
    id: "0014-distribution-audit",
    statements: [
      // 教材發行權的稽核記錄：每次管理員開啟或關閉「可在平台向學生發布」都會留下一筆，
      // 記錄操作者及時間，以便日後回答「這份教材是何時、由誰決定向學生發布的」。
      // 只記錄電郵及角色（已在系統內），不記錄教材內容。
      `CREATE TABLE IF NOT EXISTS distribution_audit (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL,
        allowed INTEGER NOT NULL,
        actor_email TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_distribution_audit_document
         ON distribution_audit(document_id, created_at DESC)`,
    ],
  },
  {
    id: "0015-question-review-audit",
    statements: [
      // 題目內容版本：人工覆核必須對應實際被覆核的那一版。
      // 已有題目一律由 1 開始；每次內容更新 +1（見 repositories/questions.ts 的 updateQuestion）。
      `ALTER TABLE questions ADD COLUMN revision INTEGER NOT NULL DEFAULT 1`,
      // 人工覆核紀錄。只可新增，不可修改或刪除（API 沒有提供更新或刪除的路徑）。
      //
      //   decision：approved（覆核通過）／rejected（不可用）／returned（退回修改）
      //   question_fingerprint：被覆核內容的雜湊，防止「版本號沒變但內容已改」的情況
      //   reviewer_email／reviewer_role：一律取自伺服器端的工作階段
      //
      // 唯一索引令重試或重複提交不會產生重複事件（冪等），同時允許同一版本先後
      // 出現不同決定（例如先退回、修改後再通過）。
      `CREATE TABLE IF NOT EXISTS question_reviews (
        id TEXT PRIMARY KEY,
        question_id TEXT NOT NULL,
        revision INTEGER NOT NULL,
        decision TEXT NOT NULL,
        reason TEXT,
        reviewer_email TEXT NOT NULL,
        reviewer_role TEXT NOT NULL,
        question_fingerprint TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_question_reviews_unique
         ON question_reviews(question_id, revision, decision, question_fingerprint)`,
      `CREATE INDEX IF NOT EXISTS idx_question_reviews_question
         ON question_reviews(question_id, created_at DESC)`,
    ],
  },
  {
    id: "0016-maintenance-runs",
    statements: [
      // 定期維護（例如 AI 用量記錄的保留期清理）的執行紀錄。
      //
      // 每一類維護只保留一列（最新一次），用於回答「清理實際上何時執行過、成功或失敗」；
      // 沒有這種紀錄就無法證明保留期真的在運作，只能聲稱「有寫過清理程式碼」。
      `CREATE TABLE IF NOT EXISTS maintenance_runs (
        kind TEXT PRIMARY KEY,
        last_started_at TEXT NOT NULL,
        last_finished_at TEXT,
        last_status TEXT NOT NULL,
        last_detail TEXT,
        runs INTEGER NOT NULL DEFAULT 0,
        failures INTEGER NOT NULL DEFAULT 0
      )`,
    ],
  },
  {
    id: "0017-document-governance",
    statements: [
      // 教材發布的兩項**分開**確認（Sprint 5）：
      //
      //   rights_*  ：使用授權／發行權確認——學校是否有權在平台向學生發布這份內容。
      //   content_* ：內容安全覆核——已逐段核對，沒有答案、評分參考、教師註記等
      //               不適合學生閱讀的內容（教師版文件必須有此確認）。
      //
      // 兩者是不同的問題，必須分開記錄：有發行權不等於內容安全（教師版就有發行權
      // 但仍含答案）；內容安全也不等於有發行權。分開記錄後，「這份文件為何可以給
      // 學生看」可以逐項回答，而不是只看一個布林值。
      //
      // 每次「開放」都需要重新確認（PATCH 要求帶 confirmRights；教師版另需
      // confirmTeacherEdition），因此這裡只保存最近一次確認的結果及時間。
      `ALTER TABLE material_documents ADD COLUMN rights_confirmed_at TEXT`,
      `ALTER TABLE material_documents ADD COLUMN rights_confirmed_by TEXT`,
      `ALTER TABLE material_documents ADD COLUMN content_reviewed_at TEXT`,
      `ALTER TABLE material_documents ADD COLUMN content_reviewed_by TEXT`,
    ],
  },
  {
    id: "0018-remove-empty-paleolithic-regions-section",
    statements: [
      // 教材中「不同地區的舊石器時代人類」只有標題、沒有任何內容段落，因此學生端
      // 一直顯示「未有教材」而無法選用；擁有者決定把這個分節由課程中刪除
      // （課程種子的定義已同步移除，之後的教材匯入亦會略過該標題，見 exclusions.ts）。
      //
      // 這裡清除舊資料庫中可能仍存在的列，避免舊資料庫保留一個沒有內容的分節。
      `DELETE FROM questions WHERE section_id = 'topic-1-origins-regions'`,
      `DELETE FROM material_blocks WHERE section_id = 'topic-1-origins-regions'`,
      `DELETE FROM sections WHERE id = 'topic-1-origins-regions'`,
    ],
  },
  {
    id: "0019-auto-quality-gate-and-report-binding",
    statements: [
      // ── 自動品質驗證紀錄（Sprint 7.8）────────────────────────────────
      // 學生自學不應等待教師逐題預先批准。題目通過**自動品質閘門**後即可供學生
      // 練習；教師覆核改為事後補救（由既有的 question_reviews 負責）。
      //
      // 這裡刻意**不**寫入任何覆核紀錄：自動驗證不是人工覆核，教師端一律顯示為
      // 「已發布（未經人工覆核）」，不會偽造「已覆核」的歷史。
      //
      // 與覆核紀錄一樣綁定版本及內容指紋：內容一改（revision 遞增）即失效。
      `ALTER TABLE questions ADD COLUMN auto_validated_at TEXT`,
      `ALTER TABLE questions ADD COLUMN auto_validated_revision INTEGER`,
      `ALTER TABLE questions ADD COLUMN auto_validated_fingerprint TEXT`,
      // ── 回報綁定題目版本及作答 ─────────────────────────────────────
      // 回報必須指向「學生實際看到的那一版」：題目之後可能被修正，只有記下
      // 版本及指紋，教師才能分辨「回報的是舊版」抑或「現行版本仍有問題」。
      // attempt_id 記錄相關作答，讓教師直接看到學生的答案及批改結果。
      `ALTER TABLE question_reports ADD COLUMN question_revision INTEGER`,
      `ALTER TABLE question_reports ADD COLUMN question_fingerprint TEXT`,
      `ALTER TABLE question_reports ADD COLUMN attempt_id TEXT`,
      // 教師處理回報時一併採取的行動（例如 make-draft、disable、revalidate），
      // 令「回報 → 做了甚麼」有紀錄，而不是只有「已處理」。
      `ALTER TABLE question_reports ADD COLUMN resolution_action TEXT`,
      // ── 作答記錄的題目版本 ─────────────────────────────────────────
      // 批改一律使用練習快照中凍結的題目（見 practice-service.submitAnswer）；
      // 記下當時的版本，才能在題目被修正後指出「哪些舊作答會受影響」，
      // 而不會靜默改動學生的歷史分數。
      `ALTER TABLE attempts ADD COLUMN question_revision INTEGER`,
    ],
  },
  {
    id: "0020-teacher-confirmation-required",
    statements: [
      // ── 未解決的品質疑問必須先由教師確認，才可發布給學生 ─────────────
      //
      // Sprint 7.8 的閘門只有「blocking（丟棄）」與「warning（提示後仍發布）」兩種結果。
      // Sprint 7.9 對抗式試點發現這不夠：有些題目**沒有逐字**教材依據，只是教材語句的
      // 改寫（真實模型最常見的選擇題寫法），既不能直接丟棄（可能完全正確），亦不可
      // 當作已證實（無法確認答案依據）。這類題目以往只收到警告而照樣自動發布。
      //
      // 現在閘門有第三種結果：uncertain（未確定）。此欄標記「自動發布被暫緩，等待教師
      // 確認」，題目仍然保留在題庫（狀態維持草稿），教師可以在「題目管理」核對後發布。
      // 自動發布的三條路徑一律查核此欄（見 question-service）。
      //
      // 預設 0：舊資料及人工建立的題目不受影響；只有閘門判定未確定時才會設為 1。
      `ALTER TABLE questions ADD COLUMN teacher_confirmation_required INTEGER NOT NULL DEFAULT 0`,
    ],
  },
  {
    id: "0021-review-decision-events",
    statements: [
      // ── 同一版本可以出現兩次相同的覆核決定 ───────────────────────────
      //
      // 舊有唯一索引 (question_id, revision, decision, question_fingerprint) 令重複提交
      // 冪等，但同時吞掉了「教師在疑問出現之後重新確認同一版內容」這個真實事件：
      // 批次授權核准 → 自動修復／匯入正規化把題目標示「待教師確認」→ 教師核對後再次
      // 核准。第二次決定不會寫入，於是「誰在何時解除了暫緩」沒有可稽核的時間戳。
      //
      // 改為由應用層維持冪等（見 repositories/questions.ts 的 insertQuestionReview）：
      //   - 題目沒有「待教師確認」標記時，相同的重複提交回傳既有紀錄，不新增；
      //   - 題目有待確認標記時，允許新增一筆紀錄，因為那是對新疑問的獨立決定。
      `DROP INDEX IF EXISTS idx_question_reviews_unique`,
    ],
  },
  {
    id: "0022-golden-fixture-reviews",
    statements: [
      // Golden Dataset 的人工核准紀錄（Sprint 11）。
      // 與 `question_reviews`（題目是否可對學生發布）刻意分開：Golden fixture 是
      // **評估基準**，核准與否不改變題目的發布狀態，兩者的證據不可互相取代。
      `CREATE TABLE IF NOT EXISTS golden_fixture_reviews (
        id TEXT PRIMARY KEY,
        question_id TEXT NOT NULL,
        revision INTEGER NOT NULL,
        question_fingerprint TEXT NOT NULL,
        decision TEXT NOT NULL,
        reason TEXT NOT NULL,
        reviewer_email TEXT NOT NULL,
        reviewer_role TEXT NOT NULL,
        created_at TEXT NOT NULL,
        payload_json TEXT
      )`,
      `CREATE INDEX IF NOT EXISTS idx_golden_fixture_reviews_question
        ON golden_fixture_reviews (question_id, created_at)`,
    ],
  },
  {
    id: "0023-topic5-consolidated-themes",
    statements: [
      // 2026-10-20 擁有者指示：課題5 原本 18 個子分節對學生而言太瑣碎，
      // 整合為「文藝復興與宗教改革」「科學革命與啟蒙運動」「工業革命」「法國大革命」4 個主題。
      //
      // 舊資料庫的教材段落及題目會一併改掛到新的主題（先改掛、後刪除舊分節，
      // 以符合 section_id 的外鍵），因此學生的既有練習紀錄及教材不會消失。
      // 全新資料庫由 seedCurriculum 建立相同的結構，這裡的 INSERT 會自動略過。
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-5-renaissance-reformation', 'topic-5', NULL, '文藝復興與宗教改革', '十四至十七世紀歐洲在文化、思想及宗教上的革新運動：文藝復興的特點、成因、起源與發展，以及宗教改革的背景、發展及影響。', '["文藝復興", "從神本走向人本", "文藝復興的主要特點", "文藝復興出現的原因", "文藝復興的起源與發展", "文學、藝術與自然科學", "文學方面的發展", "藝術方面的發展", "自然科學", "文藝復興的主要發展", "文藝復興的影響", "宗教改革", "宗教改革的背景", "宗教改革的發展", "宗教改革的影響"]', 0,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-5')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-5-renaissance-reformation')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '文藝復興與宗教改革',
           summary = '十四至十七世紀歐洲在文化、思想及宗教上的革新運動：文藝復興的特點、成因、起源與發展，以及宗教改革的背景、發展及影響。',
           match_keywords_json = '["文藝復興", "從神本走向人本", "文藝復興的主要特點", "文藝復興出現的原因", "文藝復興的起源與發展", "文學、藝術與自然科學", "文學方面的發展", "藝術方面的發展", "自然科學", "文藝復興的主要發展", "文藝復興的影響", "宗教改革", "宗教改革的背景", "宗教改革的發展", "宗教改革的影響"]',
           sort_order = 0,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-5-renaissance-reformation'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-5-science-enlightenment', 'topic-5', NULL, '科學革命與啟蒙運動', '十六至十八世紀歐洲在科學與思想上的一系列變革：科學革命的原因、發展及影響，以及啟蒙運動的背景、思想、傳播及影響。', '["科學革命", "啟蒙運動", "理性時代", "科學革命（十七至十八世紀）", "科學革命的原因", "科學革命的主要發展", "科學革命出現原因", "啟蒙運動（十七至十八世紀）", "主要的啟蒙思想", "啟蒙思想的傳播", "啟蒙運動的影響"]', 1,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-5')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-5-science-enlightenment')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '科學革命與啟蒙運動',
           summary = '十六至十八世紀歐洲在科學與思想上的一系列變革：科學革命的原因、發展及影響，以及啟蒙運動的背景、思想、傳播及影響。',
           match_keywords_json = '["科學革命", "啟蒙運動", "理性時代", "科學革命（十七至十八世紀）", "科學革命的原因", "科學革命的主要發展", "科學革命出現原因", "啟蒙運動（十七至十八世紀）", "主要的啟蒙思想", "啟蒙思想的傳播", "啟蒙運動的影響"]',
           sort_order = 1,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-5-science-enlightenment'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-5-industrial', 'topic-5', NULL, '工業革命', '十八世紀中葉至十九世紀末歐美的重大技術變革：特點與出現原因、英國率先展開的原因、主要發展及影響。', '["工業革命", "技術的革新", "工業革命的特點", "工業革命的出現原因", "工業革命出現的原因", "英國率先展開工業革命的原因", "英國率先", "工業革命的主要發展", "革命的起點", "新能源的應用", "工業革命的影響", "工業革命帶來的重要轉變"]', 2,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-5')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-5-industrial')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '工業革命',
           summary = '十八世紀中葉至十九世紀末歐美的重大技術變革：特點與出現原因、英國率先展開的原因、主要發展及影響。',
           match_keywords_json = '["工業革命", "技術的革新", "工業革命的特點", "工業革命的出現原因", "工業革命出現的原因", "英國率先展開工業革命的原因", "英國率先", "工業革命的主要發展", "革命的起點", "新能源的應用", "工業革命的影響", "工業革命帶來的重要轉變"]',
           sort_order = 2,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-5-industrial'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-5-french-revolution', 'topic-5', NULL, '法國大革命', '十八世紀末法國的政治革命及隨後的拿破崙時代：背景與成因、革命經過、拿破崙的上台與帝國，以及對後世的影響。', '["法國大革命", "拿破崙時代", "對自由和民主的追求", "革命的背景", "革命的成因", "革命的經過", "革命的爆發", "革命的導火線", "拿破崙的上台", "拿破崙的改革", "法國大革命及拿破崙時代的影響", "自由主義及民族主義"]', 3,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-5')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-5-french-revolution')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '法國大革命',
           summary = '十八世紀末法國的政治革命及隨後的拿破崙時代：背景與成因、革命經過、拿破崙的上台與帝國，以及對後世的影響。',
           match_keywords_json = '["法國大革命", "拿破崙時代", "對自由和民主的追求", "革命的背景", "革命的成因", "革命的經過", "革命的爆發", "革命的導火線", "拿破崙的上台", "拿破崙的改革", "法國大革命及拿破崙時代的影響", "自由主義及民族主義"]',
           sort_order = 3,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-5-french-revolution'`,
      `UPDATE material_blocks SET section_id = 'topic-5-renaissance-reformation' WHERE section_id IN ('topic-5-renaissance', 'topic-5-renaissance-features', 'topic-5-renaissance-causes', 'topic-5-renaissance-origin', 'topic-5-renaissance-culture', 'topic-5-renaissance-impact', 'topic-5-reformation', 'topic-5-reformation-background', 'topic-5-reformation-development', 'topic-5-reformation-impact')`,
      `UPDATE questions SET section_id = 'topic-5-renaissance-reformation' WHERE section_id IN ('topic-5-renaissance', 'topic-5-renaissance-features', 'topic-5-renaissance-causes', 'topic-5-renaissance-origin', 'topic-5-renaissance-culture', 'topic-5-renaissance-impact', 'topic-5-reformation', 'topic-5-reformation-background', 'topic-5-reformation-development', 'topic-5-reformation-impact')`,
      `UPDATE material_blocks SET section_id = 'topic-5-science-enlightenment' WHERE section_id IN ('topic-5-science', 'topic-5-enlightenment')`,
      `UPDATE questions SET section_id = 'topic-5-science-enlightenment' WHERE section_id IN ('topic-5-science', 'topic-5-enlightenment')`,
      `UPDATE material_blocks SET section_id = 'topic-5-industrial' WHERE section_id IN ('topic-5-industrial-features', 'topic-5-industrial-britain', 'topic-5-industrial-development', 'topic-5-industrial-impact')`,
      `UPDATE questions SET section_id = 'topic-5-industrial' WHERE section_id IN ('topic-5-industrial-features', 'topic-5-industrial-britain', 'topic-5-industrial-development', 'topic-5-industrial-impact')`,
      `UPDATE material_blocks SET section_id = 'topic-5-french-revolution' WHERE section_id IN ('topic-5-fr-background', 'topic-5-fr-course', 'topic-5-fr-napoleon', 'topic-5-fr-impact')`,
      `UPDATE questions SET section_id = 'topic-5-french-revolution' WHERE section_id IN ('topic-5-fr-background', 'topic-5-fr-course', 'topic-5-fr-napoleon', 'topic-5-fr-impact')`,
      `DELETE FROM sections WHERE id IN ('topic-5-renaissance', 'topic-5-renaissance-features', 'topic-5-renaissance-causes', 'topic-5-renaissance-origin', 'topic-5-renaissance-culture', 'topic-5-renaissance-impact', 'topic-5-reformation', 'topic-5-reformation-background', 'topic-5-reformation-development', 'topic-5-reformation-impact', 'topic-5-science', 'topic-5-enlightenment', 'topic-5-industrial-features', 'topic-5-industrial-britain', 'topic-5-industrial-development', 'topic-5-industrial-impact', 'topic-5-fr-background', 'topic-5-fr-course', 'topic-5-fr-napoleon', 'topic-5-fr-impact')`,
    ],
  },
  {
    id: "0024-topic1-consolidated-themes",
    statements: [
      // 2026-10-20 擁有者指示：課題1 原本 12 個分節（含子分節）對學生而言太瑣碎，
      // 整合為「石器時代的演進」「古文明的興起」「尼羅河流域文明」「古與今：人類相同的基本需要」4 個主題。
      //
      // 舊資料庫的教材段落及題目會一併改掛到新的主題（先改掛、後刪除舊分節，
      // 以符合 section_id 的外鍵），因此學生的既有練習紀錄及教材不會消失。
      // 全新資料庫由 seedCurriculum 建立相同的結構，這裡的 INSERT 會自動略過。
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-1-stone-age', 'topic-1', NULL, '石器時代的演進', '人類歷史的起源與古人類的演化、史前時期與信史時期的劃分，以及舊石器時代、新石器時代至石器時代終結的演進。', '["石器時代的演進", "人類歷史的起源", "古人類", "南方古猿", "智人", "直立人", "能人", "歷史時期的劃分", "史前時期與信史時期", "計時紀年", "舊石器時代", "新石器時代", "新的生活模式", "石器時代的終結"]', 0,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-1')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-stone-age')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '石器時代的演進',
           summary = '人類歷史的起源與古人類的演化、史前時期與信史時期的劃分，以及舊石器時代、新石器時代至石器時代終結的演進。',
           match_keywords_json = '["石器時代的演進", "人類歷史的起源", "古人類", "南方古猿", "智人", "直立人", "能人", "歷史時期的劃分", "史前時期與信史時期", "計時紀年", "舊石器時代", "新石器時代", "新的生活模式", "石器時代的終結"]',
           sort_order = 0,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-1-stone-age'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-1-civilisation-rise', 'topic-1', NULL, '古文明的興起', '文明的特徵、古文明誕生的背景，以及四大古代文明的發源地與共同條件。', '["古文明的興起", "古文明的誕生", "文明的特徵", "城市生活的興起", "文字的發明", "古文明誕生的背景", "四大古代文明", "四大古代文明的簡介", "四大古代文明的特徵", "四大古代文明的發源地", "大河文明"]', 1,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-1')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-civilisation-rise')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '古文明的興起',
           summary = '文明的特徵、古文明誕生的背景，以及四大古代文明的發源地與共同條件。',
           match_keywords_json = '["古文明的興起", "古文明的誕生", "文明的特徵", "城市生活的興起", "文字的發明", "古文明誕生的背景", "四大古代文明", "四大古代文明的簡介", "四大古代文明的特徵", "四大古代文明的發源地", "大河文明"]',
           sort_order = 1,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-1-civilisation-rise'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-1-nile-civilisation', 'topic-1', NULL, '尼羅河流域文明', '古埃及文明（尼羅河流域）的位置、民族、衰落及文明特徵。', '["尼羅河流域文明", "尼羅河流域", "尼羅河", "古代埃及文明", "古埃及文明", "古埃及", "埃及"]', 2,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-1')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-nile-civilisation')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '尼羅河流域文明',
           summary = '古埃及文明（尼羅河流域）的位置、民族、衰落及文明特徵。',
           match_keywords_json = '["尼羅河流域文明", "尼羅河流域", "尼羅河", "古代埃及文明", "古埃及文明", "古埃及", "埃及"]',
           sort_order = 2,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-1-nile-civilisation'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-1-summary', 'topic-1', NULL, '古與今：人類相同的基本需要', '比較古今人類在飲食、記錄、管治及居住等基本需要上的延續與轉變。', '["古與今", "人類相同的基本需要", "基本的生存需要", "總結"]', 3,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-1')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-summary')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '古與今：人類相同的基本需要',
           summary = '比較古今人類在飲食、記錄、管治及居住等基本需要上的延續與轉變。',
           match_keywords_json = '["古與今", "人類相同的基本需要", "基本的生存需要", "總結"]',
           sort_order = 3,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-1-summary'`,
      `UPDATE material_blocks SET section_id = 'topic-1-stone-age' WHERE section_id IN ('topic-1-origins', 'topic-1-origins-species', 'topic-1-periods', 'topic-1-periods-paleolithic', 'topic-1-periods-neolithic', 'topic-1-periods-end')`,
      `UPDATE questions SET section_id = 'topic-1-stone-age' WHERE section_id IN ('topic-1-origins', 'topic-1-origins-species', 'topic-1-periods', 'topic-1-periods-paleolithic', 'topic-1-periods-neolithic', 'topic-1-periods-end')`,
      `UPDATE material_blocks SET section_id = 'topic-1-civilisation-rise' WHERE section_id IN ('topic-1-civilisation', 'topic-1-civilisation-features', 'topic-1-civilisation-background', 'topic-1-four-civilisations')`,
      `UPDATE questions SET section_id = 'topic-1-civilisation-rise' WHERE section_id IN ('topic-1-civilisation', 'topic-1-civilisation-features', 'topic-1-civilisation-background', 'topic-1-four-civilisations')`,
      `UPDATE material_blocks SET section_id = 'topic-1-nile-civilisation' WHERE section_id IN ('topic-1-four-civilisations-egypt')`,
      `UPDATE questions SET section_id = 'topic-1-nile-civilisation' WHERE section_id IN ('topic-1-four-civilisations-egypt')`,
      `DELETE FROM sections WHERE id IN ('topic-1-origins', 'topic-1-origins-species', 'topic-1-periods', 'topic-1-periods-paleolithic', 'topic-1-periods-neolithic', 'topic-1-periods-end', 'topic-1-civilisation', 'topic-1-civilisation-features', 'topic-1-civilisation-background', 'topic-1-four-civilisations', 'topic-1-four-civilisations-egypt')`,
    ],
  },
  {
    id: "0025-consolidate-topic-themes",
    statements: [
      // 2026-10-20 擁有者指示：課題2-4 及 6-12 的分節對學生而言太瑣碎，整合為較少的主題
      // （課題1 及課題5 已分別由 migration 0024、0023 處理）。
      //
      // 先建立／更新主題，再按整個舊分節改掛教材段落及題目；課題9 的「猶太大屠殺」
      // 及課題10 的「後冷戰時期」在同一份筆記內，因此先按內容關鍵詞切出，之後才做整節改掛。
      // 最後刪除不再使用的舊分節（此時已沒有段落或題目指向它們，符合外鍵）。
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-1-stone-age', 'topic-1', NULL, '石器時代的演進', '人類歷史的起源與古人類的演化、史前時期與信史時期的劃分，以及舊石器時代、新石器時代至石器時代終結的演進。', '["石器時代的演進", "人類歷史的起源", "古人類", "南方古猿", "智人", "直立人", "能人", "歷史時期的劃分", "史前時期與信史時期", "計時紀年", "舊石器時代", "新石器時代", "新的生活模式", "石器時代的終結"]', 0,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-1')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-stone-age')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '石器時代的演進',
           summary = '人類歷史的起源與古人類的演化、史前時期與信史時期的劃分，以及舊石器時代、新石器時代至石器時代終結的演進。',
           match_keywords_json = '["石器時代的演進", "人類歷史的起源", "古人類", "南方古猿", "智人", "直立人", "能人", "歷史時期的劃分", "史前時期與信史時期", "計時紀年", "舊石器時代", "新石器時代", "新的生活模式", "石器時代的終結"]',
           sort_order = 0,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-1-stone-age'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-1-civilisation-rise', 'topic-1', NULL, '古文明的興起', '文明的特徵、古文明誕生的背景，以及四大古代文明的發源地與共同條件。', '["古文明的興起", "古文明的誕生", "文明的特徵", "城市生活的興起", "文字的發明", "古文明誕生的背景", "四大古代文明", "四大古代文明的簡介", "四大古代文明的特徵", "四大古代文明的發源地", "大河文明"]', 0,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-1')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-civilisation-rise')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '古文明的興起',
           summary = '文明的特徵、古文明誕生的背景，以及四大古代文明的發源地與共同條件。',
           match_keywords_json = '["古文明的興起", "古文明的誕生", "文明的特徵", "城市生活的興起", "文字的發明", "古文明誕生的背景", "四大古代文明", "四大古代文明的簡介", "四大古代文明的特徵", "四大古代文明的發源地", "大河文明"]',
           sort_order = 0,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-1-civilisation-rise'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-1-nile-civilisation', 'topic-1', NULL, '尼羅河流域文明', '古埃及文明（尼羅河流域）的位置、民族、衰落及文明特徵。', '["尼羅河流域文明", "尼羅河流域", "尼羅河", "古代埃及文明", "古埃及文明", "古埃及", "埃及"]', 0,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-1')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-nile-civilisation')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '尼羅河流域文明',
           summary = '古埃及文明（尼羅河流域）的位置、民族、衰落及文明特徵。',
           match_keywords_json = '["尼羅河流域文明", "尼羅河流域", "尼羅河", "古代埃及文明", "古埃及文明", "古埃及", "埃及"]',
           sort_order = 0,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-1-nile-civilisation'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-1-summary', 'topic-1', NULL, '古與今：人類相同的基本需要', '比較古今人類在飲食、記錄、管治及居住等基本需要上的延續與轉變。', '["古與今", "人類相同的基本需要", "基本的生存需要", "總結"]', 0,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-1')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-1-summary')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '古與今：人類相同的基本需要',
           summary = '比較古今人類在飲食、記錄、管治及居住等基本需要上的延續與轉變。',
           match_keywords_json = '["古與今", "人類相同的基本需要", "基本的生存需要", "總結"]',
           sort_order = 0,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-1-summary'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-2-classical-intro', 'topic-2', NULL, '古典文明的介紹', '歐洲歷史時期的劃分、早期文明，以及古希臘與古羅馬的地理環境、政治制度與文化成就。', '["古典文明的介紹", "歐洲歷史時期的劃分", "歐洲的早期文明", "古典文明", "古希臘文明", "古希臘的地理環境", "斯巴達", "雅典民主政治", "古羅馬文明", "羅馬共和", "羅馬元首制", "羅馬帝國"]', 1,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-2')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-2-classical-intro')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '古典文明的介紹',
           summary = '歐洲歷史時期的劃分、早期文明，以及古希臘與古羅馬的地理環境、政治制度與文化成就。',
           match_keywords_json = '["古典文明的介紹", "歐洲歷史時期的劃分", "歐洲的早期文明", "古典文明", "古希臘文明", "古希臘的地理環境", "斯巴達", "雅典民主政治", "古羅馬文明", "羅馬共和", "羅馬元首制", "羅馬帝國"]',
           sort_order = 1,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-2-classical-intro'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-2-classical-legacy', 'topic-2', NULL, '古典文明的遺產與意義', '古典文明在政治制度、法律、建築、語言及思想上的貢獻。', '["古典文明的遺產與意義", "歐洲古典文明的遺產與意義"]', 1,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-2')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-2-classical-legacy')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '古典文明的遺產與意義',
           summary = '古典文明在政治制度、法律、建築、語言及思想上的貢獻。',
           match_keywords_json = '["古典文明的遺產與意義", "歐洲古典文明的遺產與意義"]',
           sort_order = 1,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-2-classical-legacy'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-2-medieval-europe', 'topic-2', NULL, '中古時代的歐洲與基督宗教世界的形成', '西羅馬帝國滅亡後歐洲的轉變、基督宗教世界的形成、封建社會的特徵，以及中古時代的遺產與結束。', '["中古時代的歐洲與基督宗教世界的形成", "歐洲踏入中古時代", "中古時代的歐洲", "基督宗教世界的形成", "基督宗教在歐洲的傳播", "封建社會的出現及其特徵", "歐洲封建社會", "歐洲中古文明的遺產與意義", "中古時代的結束", "1453年"]', 1,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-2')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-2-medieval-europe')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '中古時代的歐洲與基督宗教世界的形成',
           summary = '西羅馬帝國滅亡後歐洲的轉變、基督宗教世界的形成、封建社會的特徵，以及中古時代的遺產與結束。',
           match_keywords_json = '["中古時代的歐洲與基督宗教世界的形成", "歐洲踏入中古時代", "中古時代的歐洲", "基督宗教世界的形成", "基督宗教在歐洲的傳播", "封建社會的出現及其特徵", "歐洲封建社會", "歐洲中古文明的遺產與意義", "中古時代的結束", "1453年"]',
           sort_order = 1,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-2-medieval-europe'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-3-islam', 'topic-3', NULL, '伊斯蘭教的起源、教義與發展', '穆罕默德的創教、伊斯蘭教的主要教義，以及伊斯蘭教內部的發展與分歧。', '["伊斯蘭教的起源、教義與發展", "認識伊斯蘭教", "穆罕默德", "古蘭經", "五功", "哈里發", "對伊瑪目（Imam）地位的不同看法", "622-661年間穆斯林的控制範圍", "610年的阿拉伯半島與鄰近帝國"]', 2,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-3')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-3-islam')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '伊斯蘭教的起源、教義與發展',
           summary = '穆罕默德的創教、伊斯蘭教的主要教義，以及伊斯蘭教內部的發展與分歧。',
           match_keywords_json = '["伊斯蘭教的起源、教義與發展", "認識伊斯蘭教", "穆罕默德", "古蘭經", "五功", "哈里發", "對伊瑪目（Imam）地位的不同看法", "622-661年間穆斯林的控制範圍", "610年的阿拉伯半島與鄰近帝國"]',
           sort_order = 2,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-3-islam'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-3-contact', 'topic-3', NULL, '中古時代歐亞的接觸及伊斯蘭教的傳播', '阿拉伯帝國的擴張、十字軍東征等戰爭形式，以及陸上與海上絲綢之路、仲介貿易等商貿形式如何促成歐亞接觸及伊斯蘭教的傳播（包括中古時代以前的歐亞往來）。', '["中古時代歐亞的接觸及伊斯蘭教的傳播", "歐亞接觸的形式", "阿拉伯帝國的擴張", "阿拉伯帝國逐漸形成", "十字軍東征", "戰爭對歐亞文化交流的影響", "陸上絲綢之路", "絲綢之路", "阿拉伯人的仲介貿易", "海上絲綢之路", "意大利城邦", "商貿對歐亞文化交流的影響", "中古時代歐亞的貿易路線"]', 2,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-3')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-3-contact')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '中古時代歐亞的接觸及伊斯蘭教的傳播',
           summary = '阿拉伯帝國的擴張、十字軍東征等戰爭形式，以及陸上與海上絲綢之路、仲介貿易等商貿形式如何促成歐亞接觸及伊斯蘭教的傳播（包括中古時代以前的歐亞往來）。',
           match_keywords_json = '["中古時代歐亞的接觸及伊斯蘭教的傳播", "歐亞接觸的形式", "阿拉伯帝國的擴張", "阿拉伯帝國逐漸形成", "十字軍東征", "戰爭對歐亞文化交流的影響", "陸上絲綢之路", "絲綢之路", "阿拉伯人的仲介貿易", "海上絲綢之路", "意大利城邦", "商貿對歐亞文化交流的影響", "中古時代歐亞的貿易路線"]',
           sort_order = 2,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-3-contact'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-3-results', 'topic-3', NULL, '歐亞文化交流的結果及影響', '歐亞文化交流如何擴闊歐洲人的視野、促進歐洲文明在亞洲傳播，並促成伊斯蘭文明的興起及其成就。', '["歐亞文化交流的結果及影響", "擴闊中古時代歐洲人的視野", "促進歐洲文明在亞洲傳播", "促成伊斯蘭文明的興起", "伊斯蘭文明的主要成就", "繪畫與建築", "總結：中古時代的歐亞文化交流", "回饋"]', 2,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-3')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-3-results')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '歐亞文化交流的結果及影響',
           summary = '歐亞文化交流如何擴闊歐洲人的視野、促進歐洲文明在亞洲傳播，並促成伊斯蘭文明的興起及其成就。',
           match_keywords_json = '["歐亞文化交流的結果及影響", "擴闊中古時代歐洲人的視野", "促進歐洲文明在亞洲傳播", "促成伊斯蘭文明的興起", "伊斯蘭文明的主要成就", "繪畫與建築", "總結：中古時代的歐亞文化交流", "回饋"]',
           sort_order = 2,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-3-results'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-4-clans', 'topic-4', NULL, '主要民系與姓族', '信史時期香港的管轄、四大民系及新界本地人五大姓族的來源、路線及聚居地。', '["主要民系與姓族", "主要的民系及姓族", "四大民系", "四大民系從內地來港", "來港的主要路線", "新界本地人五大姓族", "新界五大姓族的聚居地分布", "信史時期的香港", "早期香港的主要人口"]', 3,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-4')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-4-clans')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '主要民系與姓族',
           summary = '信史時期香港的管轄、四大民系及新界本地人五大姓族的來源、路線及聚居地。',
           match_keywords_json = '["主要民系與姓族", "主要的民系及姓族", "四大民系", "四大民系從內地來港", "來港的主要路線", "新界本地人五大姓族", "新界五大姓族的聚居地分布", "信史時期的香港", "早期香港的主要人口"]',
           sort_order = 3,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-4-clans'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-4-heritage', 'topic-4', NULL, '香港的非物質文化遺產', '文化遺產與非物質文化遺產的分別、非物質文化遺產的五大類別，以及四項具代表性的香港非物質文化遺產。', '["香港的非物質文化遺產", "文化遺產與非物質文化遺產", "非物質文化遺產", "非物質文化遺產的五大類別", "四項具代表性的香港非物質文化遺產", "戲棚內上演潮州神功戲", "由傳統習俗演變成競賽活動"]', 3,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-4')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-4-heritage')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '香港的非物質文化遺產',
           summary = '文化遺產與非物質文化遺產的分別、非物質文化遺產的五大類別，以及四項具代表性的香港非物質文化遺產。',
           match_keywords_json = '["香港的非物質文化遺產", "文化遺產與非物質文化遺產", "非物質文化遺產", "非物質文化遺產的五大類別", "四項具代表性的香港非物質文化遺產", "戲棚內上演潮州神功戲", "由傳統習俗演變成競賽活動"]',
           sort_order = 3,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-4-heritage'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-4-heritage-life', 'topic-4', NULL, '通過四項具代表性的香港非物質文化遺產認識本地居民的生活', '以早期香港居民的生活（居所與建築、主要為生方法、傳統教育、信仰與習俗，例如大坑舞火龍）說明非物質文化遺產與本地生活的關係。', '["通過四項具代表性的香港非物質文化遺產認識本地居民的生活", "早期香港居民的生活", "居所與建築", "主要為生方法", "傳統教育", "信仰與習俗", "大坑舞火龍"]', 3,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-4')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-4-heritage-life')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '通過四項具代表性的香港非物質文化遺產認識本地居民的生活',
           summary = '以早期香港居民的生活（居所與建築、主要為生方法、傳統教育、信仰與習俗，例如大坑舞火龍）說明非物質文化遺產與本地生活的關係。',
           match_keywords_json = '["通過四項具代表性的香港非物質文化遺產認識本地居民的生活", "早期香港居民的生活", "居所與建築", "主要為生方法", "傳統教育", "信仰與習俗", "大坑舞火龍"]',
           sort_order = 3,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-4-heritage-life'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-5-renaissance-reformation', 'topic-5', NULL, '文藝復興與宗教改革', '十四至十七世紀歐洲在文化、思想及宗教上的革新運動：文藝復興的特點、成因、起源與發展，以及宗教改革的背景、發展及影響。', '["文藝復興", "從神本走向人本", "文藝復興的主要特點", "文藝復興出現的原因", "文藝復興的起源與發展", "文學、藝術與自然科學", "文學方面的發展", "藝術方面的發展", "自然科學", "文藝復興的主要發展", "文藝復興的影響", "宗教改革", "宗教改革的背景", "宗教改革的發展", "宗教改革的影響"]', 4,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-5')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-5-renaissance-reformation')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '文藝復興與宗教改革',
           summary = '十四至十七世紀歐洲在文化、思想及宗教上的革新運動：文藝復興的特點、成因、起源與發展，以及宗教改革的背景、發展及影響。',
           match_keywords_json = '["文藝復興", "從神本走向人本", "文藝復興的主要特點", "文藝復興出現的原因", "文藝復興的起源與發展", "文學、藝術與自然科學", "文學方面的發展", "藝術方面的發展", "自然科學", "文藝復興的主要發展", "文藝復興的影響", "宗教改革", "宗教改革的背景", "宗教改革的發展", "宗教改革的影響"]',
           sort_order = 4,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-5-renaissance-reformation'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-5-science-enlightenment', 'topic-5', NULL, '科學革命與啟蒙運動', '十六至十八世紀歐洲在科學與思想上的一系列變革：科學革命的原因、發展及影響，以及啟蒙運動的背景、思想、傳播及影響。', '["科學革命", "啟蒙運動", "理性時代", "科學革命（十七至十八世紀）", "科學革命的原因", "科學革命的主要發展", "科學革命出現原因", "啟蒙運動（十七至十八世紀）", "主要的啟蒙思想", "啟蒙思想的傳播", "啟蒙運動的影響"]', 4,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-5')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-5-science-enlightenment')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '科學革命與啟蒙運動',
           summary = '十六至十八世紀歐洲在科學與思想上的一系列變革：科學革命的原因、發展及影響，以及啟蒙運動的背景、思想、傳播及影響。',
           match_keywords_json = '["科學革命", "啟蒙運動", "理性時代", "科學革命（十七至十八世紀）", "科學革命的原因", "科學革命的主要發展", "科學革命出現原因", "啟蒙運動（十七至十八世紀）", "主要的啟蒙思想", "啟蒙思想的傳播", "啟蒙運動的影響"]',
           sort_order = 4,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-5-science-enlightenment'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-5-industrial', 'topic-5', NULL, '工業革命', '十八世紀中葉至十九世紀末歐美的重大技術變革：特點與出現原因、英國率先展開的原因、主要發展及影響。', '["工業革命", "技術的革新", "工業革命的特點", "工業革命的出現原因", "工業革命出現的原因", "英國率先展開工業革命的原因", "英國率先", "工業革命的主要發展", "革命的起點", "新能源的應用", "工業革命的影響", "工業革命帶來的重要轉變"]', 4,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-5')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-5-industrial')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '工業革命',
           summary = '十八世紀中葉至十九世紀末歐美的重大技術變革：特點與出現原因、英國率先展開的原因、主要發展及影響。',
           match_keywords_json = '["工業革命", "技術的革新", "工業革命的特點", "工業革命的出現原因", "工業革命出現的原因", "英國率先展開工業革命的原因", "英國率先", "工業革命的主要發展", "革命的起點", "新能源的應用", "工業革命的影響", "工業革命帶來的重要轉變"]',
           sort_order = 4,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-5-industrial'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-5-french-revolution', 'topic-5', NULL, '法國大革命', '十八世紀末法國的政治革命及隨後的拿破崙時代：背景與成因、革命經過、拿破崙的上台與帝國，以及對後世的影響。', '["法國大革命", "拿破崙時代", "對自由和民主的追求", "革命的背景", "革命的成因", "革命的經過", "革命的爆發", "革命的導火線", "拿破崙的上台", "拿破崙的改革", "法國大革命及拿破崙時代的影響", "自由主義及民族主義"]', 4,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-5')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-5-french-revolution')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '法國大革命',
           summary = '十八世紀末法國的政治革命及隨後的拿破崙時代：背景與成因、革命經過、拿破崙的上台與帝國，以及對後世的影響。',
           match_keywords_json = '["法國大革命", "拿破崙時代", "對自由和民主的追求", "革命的背景", "革命的成因", "革命的經過", "革命的爆發", "革命的導火線", "拿破崙的上台", "拿破崙的改革", "法國大革命及拿破崙時代的影響", "自由主義及民族主義"]',
           sort_order = 4,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-5-french-revolution'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-6-causes', 'topic-6', NULL, '歐洲殖民擴張的原因', '早期擴張（十六世紀初至十八世紀末）及後期擴張（十九世紀末至二十世紀初）的背景及原因。', '["歐洲國家早期擴張（十六世紀初至十八世紀末）的背景及原因", "歐洲國家後期擴張（十九世紀末至二十世紀初）的背景及原因", "早期擴張", "後期擴張", "白人的負擔", "歐洲國家擴張的原因", "背景", "原因"]', 5,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-6')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-6-causes')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '歐洲殖民擴張的原因',
           summary = '早期擴張（十六世紀初至十八世紀末）及後期擴張（十九世紀末至二十世紀初）的背景及原因。',
           match_keywords_json = '["歐洲國家早期擴張（十六世紀初至十八世紀末）的背景及原因", "歐洲國家後期擴張（十九世紀末至二十世紀初）的背景及原因", "早期擴張", "後期擴張", "白人的負擔", "歐洲國家擴張的原因", "背景", "原因"]',
           sort_order = 5,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-6-causes'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-6-methods-impact', 'topic-6', NULL, '歐洲殖民擴張的方式及影響', '歐洲殖民擴張的簡介、殖民政策的形成與演變、殖民擴張的方式（據點、殖民地、保護國、勢力範圍），以及對美、亞、非三洲與歐洲的影響。', '["歐洲殖民擴張的簡介", "歐洲殖民擴張的方式及影響", "殖民政策的形成與演變", "殖民擴張的方式", "據點", "殖民地", "保護國", "勢力範圍", "對美、亞、非三洲的影響", "對歐洲的影響", "社會及文化方面"]', 5,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-6')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-6-methods-impact')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '歐洲殖民擴張的方式及影響',
           summary = '歐洲殖民擴張的簡介、殖民政策的形成與演變、殖民擴張的方式（據點、殖民地、保護國、勢力範圍），以及對美、亞、非三洲與歐洲的影響。',
           match_keywords_json = '["歐洲殖民擴張的簡介", "歐洲殖民擴張的方式及影響", "殖民政策的形成與演變", "殖民擴張的方式", "據點", "殖民地", "保護國", "勢力範圍", "對美、亞、非三洲的影響", "對歐洲的影響", "社會及文化方面"]',
           sort_order = 5,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-6-methods-impact'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-7-revolution', 'topic-7', NULL, '美國革命的內外因素及影響', '美國革命的背景、成因與導火線、革命經過、十八世紀末的政治體制與憲法，以及革命的影響。', '["美國革命的內外因素及影響", "美國革命的內外成因", "背景、成因與導火線", "美國革命（1775-1783年）", "美國革命的影響", "十八世紀末美國的政治體制與憲法", "行政機關"]', 6,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-7')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-7-revolution')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '美國革命的內外因素及影響',
           summary = '美國革命的背景、成因與導火線、革命經過、十八世紀末的政治體制與憲法，以及革命的影響。',
           match_keywords_json = '["美國革命的內外因素及影響", "美國革命的內外成因", "背景、成因與導火線", "美國革命（1775-1783年）", "美國革命的影響", "十八世紀末美國的政治體制與憲法", "行政機關"]',
           sort_order = 6,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-7-revolution'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-7-expansion', 'topic-7', NULL, '十九世紀的美國領土拓展', '十九世紀美國向西拓展領土的過程，以及移民（包括華人）的經歷。', '["十九世紀的美國領土拓展", "十九世紀的領土拓展", "追尋美國夢的移民", "華人移居美國的原因", "早期華人勞工在美國的生活及經歷"]', 6,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-7')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-7-expansion')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '十九世紀的美國領土拓展',
           summary = '十九世紀美國向西拓展領土的過程，以及移民（包括華人）的經歷。',
           match_keywords_json = '["十九世紀的美國領土拓展", "十九世紀的領土拓展", "追尋美國夢的移民", "華人移居美國的原因", "早期華人勞工在美國的生活及經歷"]',
           sort_order = 6,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-7-expansion'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-7-civil-war', 'topic-7', NULL, '南北內戰前後的美國', '南北內戰的爆發、經過、影響，以及戰後的重要發展。', '["南北內戰前後的美國", "美國南北內戰（1861-1865年）", "美國南北內戰的影響", "美國南北內戰後的重要發展", "美國南北內戰爆發的綜合表", "《堪薩斯―內布拉斯加法案》下的美國"]', 6,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-7')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-7-civil-war')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '南北內戰前後的美國',
           summary = '南北內戰的爆發、經過、影響，以及戰後的重要發展。',
           match_keywords_json = '["南北內戰前後的美國", "美國南北內戰（1861-1865年）", "美國南北內戰的影響", "美國南北內戰後的重要發展", "美國南北內戰爆發的綜合表", "《堪薩斯―內布拉斯加法案》下的美國"]',
           sort_order = 6,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-7-civil-war'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-8-colonial-rule', 'topic-8', NULL, '英國殖民管治的建立', '英國侵佔香港的過程（割讓香港島、租借新界）及殖民管治制度的建立。', '["英國殖民管治的建立", "英國侵佔香港", "割讓香港島", "租借新界", "殖民管治"]', 7,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-8')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-8-colonial-rule')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '英國殖民管治的建立',
           summary = '英國侵佔香港的過程（割讓香港島、租借新界）及殖民管治制度的建立。',
           match_keywords_json = '["英國殖民管治的建立", "英國侵佔香港", "割讓香港島", "租借新界", "殖民管治"]',
           sort_order = 7,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-8-colonial-rule'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-8-economy-society', 'topic-8', NULL, '經濟與社會民生狀況', '香港的經濟發展狀況，以及人口、居住、醫療、教育等社會民生狀況。', '["經濟與社會民生狀況", "經濟發展狀況", "社會發展狀況", "經濟與社會發展"]', 7,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-8')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-8-economy-society')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '經濟與社會民生狀況',
           summary = '香港的經濟發展狀況，以及人口、居住、醫療、教育等社會民生狀況。',
           match_keywords_json = '["經濟與社會民生狀況", "經濟發展狀況", "社會發展狀況", "經濟與社會發展"]',
           sort_order = 7,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-8-economy-society'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-8-organisations', 'topic-8', NULL, '不同民間團體對香港的貢獻', '東華三院、保良局等民間團體在醫療、教育及救濟方面的貢獻。', '["不同民間團體對香港的貢獻", "民間團體", "東華三院", "保良局"]', 7,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-8')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-8-organisations')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '不同民間團體對香港的貢獻',
           summary = '東華三院、保良局等民間團體在醫療、教育及救濟方面的貢獻。',
           match_keywords_json = '["不同民間團體對香港的貢獻", "民間團體", "東華三院", "保良局"]',
           sort_order = 7,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-8-organisations'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-9-world-wars', 'topic-9', NULL, '兩次世界大戰的簡介：兩次世界大戰前的國際關係及衝突的原因', '兩次世界大戰的概況、大戰前的國際關係與衝突原因、巴黎和會與凡爾賽條約、兩次大戰期間的經濟問題與極權擴張，以及兩次大戰的結果與影響。', '["兩次世界大戰的簡介", "兩次世界大戰前的國際關係與衝突的原因", "大戰爆發的背景與成因", "引發大戰的衝突與導火線", "引發大戰的事件與導火線", "巴黎和會", "《凡爾賽條約》", "兩次大戰期間的經濟問題", "經濟大衰退", "極權國家", "軸心國", "集體安全", "第二次世界大戰（1939-1945年）爆發", "大戰的結果", "一戰後的國際局勢", "兩次世界大戰的影響"]', 8,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-9')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-9-world-wars')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '兩次世界大戰的簡介：兩次世界大戰前的國際關係及衝突的原因',
           summary = '兩次世界大戰的概況、大戰前的國際關係與衝突原因、巴黎和會與凡爾賽條約、兩次大戰期間的經濟問題與極權擴張，以及兩次大戰的結果與影響。',
           match_keywords_json = '["兩次世界大戰的簡介", "兩次世界大戰前的國際關係與衝突的原因", "大戰爆發的背景與成因", "引發大戰的衝突與導火線", "引發大戰的事件與導火線", "巴黎和會", "《凡爾賽條約》", "兩次大戰期間的經濟問題", "經濟大衰退", "極權國家", "軸心國", "集體安全", "第二次世界大戰（1939-1945年）爆發", "大戰的結果", "一戰後的國際局勢", "兩次世界大戰的影響"]',
           sort_order = 8,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-9-world-wars'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-9-holocaust', 'topic-9', NULL, '種族滅絕：二戰期間的「猶太大屠殺」', '種族滅絕的定義、反猶太主義的由來、納粹黨敵視猶太人的原因、對猶太人的迫害與大屠殺，以及戰後國際社會的審訊與反省。', '["種族滅絕：二戰期間的「猶太大屠殺」", "種族滅絕與猶太大屠殺", "種族滅絕", "反猶太主義", "納粹黨敵視猶太人的原因", "早期對猶太人的迫害", "《紐倫堡法令》", "水晶之夜", "猶太人集中營", "萬湖會議", "奧斯維辛", "紐倫堡審判", "戰後德國"]', 8,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-9')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-9-holocaust')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '種族滅絕：二戰期間的「猶太大屠殺」',
           summary = '種族滅絕的定義、反猶太主義的由來、納粹黨敵視猶太人的原因、對猶太人的迫害與大屠殺，以及戰後國際社會的審訊與反省。',
           match_keywords_json = '["種族滅絕：二戰期間的「猶太大屠殺」", "種族滅絕與猶太大屠殺", "種族滅絕", "反猶太主義", "納粹黨敵視猶太人的原因", "早期對猶太人的迫害", "《紐倫堡法令》", "水晶之夜", "猶太人集中營", "萬湖會議", "奧斯維辛", "紐倫堡審判", "戰後德國"]',
           sort_order = 8,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-9-holocaust'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-10-coldwar-background', 'topic-10', NULL, '冷戰的背景與成因', '二次大戰後新國際秩序的形成，以及美、蘇對立與意識形態衝突等冷戰成因。', '["冷戰的背景與成因", "冷戰的背景：新國際秩序的形成", "冷戰的成因：美、蘇對立", "冷戰是甚麼"]', 9,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-10')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-10-coldwar-background')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '冷戰的背景與成因',
           summary = '二次大戰後新國際秩序的形成，以及美、蘇對立與意識形態衝突等冷戰成因。',
           match_keywords_json = '["冷戰的背景與成因", "冷戰的背景：新國際秩序的形成", "冷戰的成因：美、蘇對立", "冷戰是甚麼"]',
           sort_order = 9,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-10-coldwar-background'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-10-coldwar-development', 'topic-10', NULL, '冷戰的主要發展', '由冷戰的展開與初期緊張局勢、解凍與危機迭起，到緩和與再度加劇的主要事件（鐵幕、杜魯門主義、馬歇爾計劃、柏林封鎖、古巴導彈危機、越戰等）。', '["冷戰的主要發展", "冷戰的展開與初期緊張局勢", "冷戰解凍", "冷戰持續與危機迭起", "冷戰緩和", "冷戰再度加劇", "鐵幕", "杜魯門主義", "馬歇爾計劃", "柏林封鎖", "古巴導彈危機", "越戰", "乒乓外交", "蘇聯入侵阿富汗"]', 9,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-10')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-10-coldwar-development')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '冷戰的主要發展',
           summary = '由冷戰的展開與初期緊張局勢、解凍與危機迭起，到緩和與再度加劇的主要事件（鐵幕、杜魯門主義、馬歇爾計劃、柏林封鎖、古巴導彈危機、越戰等）。',
           match_keywords_json = '["冷戰的主要發展", "冷戰的展開與初期緊張局勢", "冷戰解凍", "冷戰持續與危機迭起", "冷戰緩和", "冷戰再度加劇", "鐵幕", "杜魯門主義", "馬歇爾計劃", "柏林封鎖", "古巴導彈危機", "越戰", "乒乓外交", "蘇聯入侵阿富汗"]',
           sort_order = 9,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-10-coldwar-development'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-10-coldwar-end', 'topic-10', NULL, '冷戰的結束', '戈爾巴喬夫的改革、東歐劇變及蘇聯解體，冷戰結束的原因與經過。', '["冷戰的結束", "戈爾巴喬夫", "東歐劇變", "蘇聯解體", "冷戰的終結"]', 9,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-10')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-10-coldwar-end')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '冷戰的結束',
           summary = '戈爾巴喬夫的改革、東歐劇變及蘇聯解體，冷戰結束的原因與經過。',
           match_keywords_json = '["冷戰的結束", "戈爾巴喬夫", "東歐劇變", "蘇聯解體", "冷戰的終結"]',
           sort_order = 9,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-10-coldwar-end'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-10-post-coldwar', 'topic-10', NULL, '後冷戰時期的國際局勢', '冷戰結束後的國際新秩序、區域衝突及恐怖主義等課題。', '["後冷戰", "後冷戰時期的國際局勢", "後冷戰時代"]', 9,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-10')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-10-post-coldwar')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '後冷戰時期的國際局勢',
           summary = '冷戰結束後的國際新秩序、區域衝突及恐怖主義等課題。',
           match_keywords_json = '["後冷戰", "後冷戰時期的國際局勢", "後冷戰時代"]',
           sort_order = 9,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-10-post-coldwar'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-11-challenges', 'topic-11', NULL, '國際合作的背景：二十世紀以來人類共同面對的挑戰', '大型軍事衝突、全球貧富差距、疾病傳播與醫療問題、資源開發破壞環境等共同挑戰，以及國際聯盟與早期的和平嘗試。', '["國際合作的背景", "大型軍事衝突不斷", "全球貧富差距嚴重", "疾病傳播與醫療問題", "資源開發破壞環境", "國際聯盟與早期的和平嘗試"]', 10,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-11')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-11-challenges')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '國際合作的背景：二十世紀以來人類共同面對的挑戰',
           summary = '大型軍事衝突、全球貧富差距、疾病傳播與醫療問題、資源開發破壞環境等共同挑戰，以及國際聯盟與早期的和平嘗試。',
           match_keywords_json = '["國際合作的背景", "大型軍事衝突不斷", "全球貧富差距嚴重", "疾病傳播與醫療問題", "資源開發破壞環境", "國際聯盟與早期的和平嘗試"]',
           sort_order = 10,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-11-challenges'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-11-united-nations', 'topic-11', NULL, '聯合國的成立及其工作', '聯合國的成立背景、組織架構，以及在維持和平、人權、經濟與社會發展方面的工作。', '["聯合國的成立及其工作", "聯合國的成立與運作", "聯合國"]', 10,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-11')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-11-united-nations')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '聯合國的成立及其工作',
           summary = '聯合國的成立背景、組織架構，以及在維持和平、人權、經濟與社會發展方面的工作。',
           match_keywords_json = '["聯合國的成立及其工作", "聯合國的成立與運作", "聯合國"]',
           sort_order = 10,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-11-united-nations'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-12-pre-war', 'topic-12', NULL, '第二次世界大戰前的香港', '戰前的經濟發展，以及華人的崛起及其在社會上的角色。', '["第二次世界大戰前的香港", "戰前的經濟發展", "戰前華人的崛起及其角色", "戰前"]', 11,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-12')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-12-pre-war')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '第二次世界大戰前的香港',
           summary = '戰前的經濟發展，以及華人的崛起及其在社會上的角色。',
           match_keywords_json = '["第二次世界大戰前的香港", "戰前的經濟發展", "戰前華人的崛起及其角色", "戰前"]',
           sort_order = 11,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-12-pre-war'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-12-japanese-occupation', 'topic-12', NULL, '日佔時期（1941年-1945年）的香港', '日軍佔領香港的經過、日佔時期的管治、社會民生及抗戰活動。', '["日佔時期", "日佔時期的香港", "三年零八個月", "香港保衛戰"]', 11,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-12')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-12-japanese-occupation')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '日佔時期（1941年-1945年）的香港',
           summary = '日軍佔領香港的經過、日佔時期的管治、社會民生及抗戰活動。',
           match_keywords_json = '["日佔時期", "日佔時期的香港", "三年零八個月", "香港保衛戰"]',
           sort_order = 11,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-12-japanese-occupation'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-12-post-war', 'topic-12', NULL, '戰後香港的蛻變', '戰後香港的經濟發展、社會發展與政制改革，以及與歐美和亞洲等地的經濟及文化連結。', '["戰後香港的蛻變", "戰後香港的蛻變：經濟發展", "戰後香港的蛻變：社會發展與政制", "與歐美和亞洲等地的經濟及文化連結"]', 11,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-12')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-12-post-war')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '戰後香港的蛻變',
           summary = '戰後香港的經濟發展、社會發展與政制改革，以及與歐美和亞洲等地的經濟及文化連結。',
           match_keywords_json = '["戰後香港的蛻變", "戰後香港的蛻變：經濟發展", "戰後香港的蛻變：社會發展與政制", "與歐美和亞洲等地的經濟及文化連結"]',
           sort_order = 11,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-12-post-war'`,
      `INSERT INTO sections
        (id, topic_id, parent_id, title, summary, match_keywords_json, sort_order, created_at, updated_at)
       SELECT 'topic-12-reunification', 'topic-12', NULL, '香港回歸祖國', '《中英聯合聲明》、基本法、過渡期安排及1997年香港回歸祖國。', '["香港回歸祖國", "中英聯合聲明", "基本法", "一國兩制", "回歸"]', 11,
              strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE EXISTS (SELECT 1 FROM topics WHERE id = 'topic-12')
         AND NOT EXISTS (SELECT 1 FROM sections WHERE id = 'topic-12-reunification')`,
      `UPDATE sections
       SET parent_id = NULL,
           title = '香港回歸祖國',
           summary = '《中英聯合聲明》、基本法、過渡期安排及1997年香港回歸祖國。',
           match_keywords_json = '["香港回歸祖國", "中英聯合聲明", "基本法", "一國兩制", "回歸"]',
           sort_order = 11,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = 'topic-12-reunification'`,
      `UPDATE material_blocks SET section_id = 'topic-9-holocaust'
       WHERE topic_id = 'topic-9'
         AND (text LIKE '%猶太%' OR text LIKE '%種族滅絕%' OR text LIKE '%集中營%' OR text LIKE '%反猶%' OR text LIKE '%水晶之夜%' OR text LIKE '%紐倫堡%' OR text LIKE '%萬湖會議%' OR text LIKE '%奧斯維辛%')`,
      `UPDATE questions SET section_id = 'topic-9-holocaust'
       WHERE topic_id = 'topic-9'
         AND (question LIKE '%猶太%' OR question LIKE '%種族滅絕%' OR question LIKE '%集中營%' OR question LIKE '%反猶%' OR question LIKE '%水晶之夜%' OR question LIKE '%紐倫堡%' OR question LIKE '%萬湖會議%' OR question LIKE '%奧斯維辛%' OR source_excerpt LIKE '%猶太%' OR source_excerpt LIKE '%種族滅絕%' OR source_excerpt LIKE '%集中營%' OR source_excerpt LIKE '%反猶%' OR source_excerpt LIKE '%水晶之夜%' OR source_excerpt LIKE '%紐倫堡%' OR source_excerpt LIKE '%萬湖會議%' OR source_excerpt LIKE '%奧斯維辛%')`,
      `UPDATE material_blocks SET section_id = 'topic-10-post-coldwar'
       WHERE topic_id = 'topic-10'
         AND (text LIKE '%後冷戰%')`,
      `UPDATE questions SET section_id = 'topic-10-post-coldwar'
       WHERE topic_id = 'topic-10'
         AND (question LIKE '%後冷戰%' OR source_excerpt LIKE '%後冷戰%')`,
      `UPDATE material_blocks SET section_id = 'topic-2-classical-intro' WHERE section_id IN ('topic-2-classical', 'topic-2-classical-greece', 'topic-2-classical-rome')`,
      `UPDATE questions SET section_id = 'topic-2-classical-intro' WHERE section_id IN ('topic-2-classical', 'topic-2-classical-greece', 'topic-2-classical-rome')`,
      `UPDATE material_blocks SET section_id = 'topic-2-medieval-europe' WHERE section_id IN ('topic-2-medieval', 'topic-2-medieval-christianity', 'topic-2-medieval-feudalism', 'topic-2-medieval-legacy', 'topic-2-medieval-end')`,
      `UPDATE questions SET section_id = 'topic-2-medieval-europe' WHERE section_id IN ('topic-2-medieval', 'topic-2-medieval-christianity', 'topic-2-medieval-feudalism', 'topic-2-medieval-legacy', 'topic-2-medieval-end')`,
      `UPDATE material_blocks SET section_id = 'topic-3-contact' WHERE section_id IN ('topic-3-empire', 'topic-3-trade-network')`,
      `UPDATE questions SET section_id = 'topic-3-contact' WHERE section_id IN ('topic-3-empire', 'topic-3-trade-network')`,
      `UPDATE material_blocks SET section_id = 'topic-3-results' WHERE section_id IN ('topic-3-europe', 'topic-3-asia', 'topic-3-golden-age')`,
      `UPDATE questions SET section_id = 'topic-3-results' WHERE section_id IN ('topic-3-europe', 'topic-3-asia', 'topic-3-golden-age')`,
      `UPDATE material_blocks SET section_id = 'topic-4-clans' WHERE section_id IN ('topic-4-documented')`,
      `UPDATE questions SET section_id = 'topic-4-clans' WHERE section_id IN ('topic-4-documented')`,
      `UPDATE material_blocks SET section_id = 'topic-4-heritage-life' WHERE section_id IN ('topic-4-life')`,
      `UPDATE questions SET section_id = 'topic-4-heritage-life' WHERE section_id IN ('topic-4-life')`,
      `UPDATE material_blocks SET section_id = 'topic-6-causes' WHERE section_id IN ('topic-6-early-expansion', 'topic-6-late-expansion')`,
      `UPDATE questions SET section_id = 'topic-6-causes' WHERE section_id IN ('topic-6-early-expansion', 'topic-6-late-expansion')`,
      `UPDATE material_blocks SET section_id = 'topic-6-methods-impact' WHERE section_id IN ('topic-6-policy', 'topic-6-impact-others', 'topic-6-impact-europe')`,
      `UPDATE questions SET section_id = 'topic-6-methods-impact' WHERE section_id IN ('topic-6-policy', 'topic-6-impact-others', 'topic-6-impact-europe')`,
      `UPDATE material_blocks SET section_id = 'topic-7-revolution' WHERE section_id IN ('topic-7-revolution-causes', 'topic-7-revolution-impact', 'topic-7-constitution')`,
      `UPDATE questions SET section_id = 'topic-7-revolution' WHERE section_id IN ('topic-7-revolution-causes', 'topic-7-revolution-impact', 'topic-7-constitution')`,
      `UPDATE material_blocks SET section_id = 'topic-7-civil-war' WHERE section_id IN ('topic-7-postwar')`,
      `UPDATE questions SET section_id = 'topic-7-civil-war' WHERE section_id IN ('topic-7-postwar')`,
      `UPDATE material_blocks SET section_id = 'topic-8-colonial-rule' WHERE section_id IN ('topic-8-occupation')`,
      `UPDATE questions SET section_id = 'topic-8-colonial-rule' WHERE section_id IN ('topic-8-occupation')`,
      `UPDATE material_blocks SET section_id = 'topic-8-economy-society' WHERE section_id IN ('topic-8-economy', 'topic-8-society')`,
      `UPDATE questions SET section_id = 'topic-8-economy-society' WHERE section_id IN ('topic-8-economy', 'topic-8-society')`,
      `UPDATE material_blocks SET section_id = 'topic-9-world-wars' WHERE section_id IN ('topic-9-ww1-causes', 'topic-9-ww1-trigger', 'topic-9-ww1-result', 'topic-9-interwar', 'topic-9-treaty', 'topic-9-ww2', 'topic-9-impact')`,
      `UPDATE questions SET section_id = 'topic-9-world-wars' WHERE section_id IN ('topic-9-ww1-causes', 'topic-9-ww1-trigger', 'topic-9-ww1-result', 'topic-9-interwar', 'topic-9-treaty', 'topic-9-ww2', 'topic-9-impact')`,
      `UPDATE material_blocks SET section_id = 'topic-10-coldwar-development' WHERE section_id IN ('topic-10-coldwar-early', 'topic-10-coldwar-thaw', 'topic-10-coldwar-deteriorate')`,
      `UPDATE questions SET section_id = 'topic-10-coldwar-development' WHERE section_id IN ('topic-10-coldwar-early', 'topic-10-coldwar-thaw', 'topic-10-coldwar-deteriorate')`,
      `UPDATE material_blocks SET section_id = 'topic-11-challenges' WHERE section_id IN ('topic-11-challenges-conflict', 'topic-11-challenges-poverty', 'topic-11-challenges-health', 'topic-11-challenges-environment', 'topic-11-league')`,
      `UPDATE questions SET section_id = 'topic-11-challenges' WHERE section_id IN ('topic-11-challenges-conflict', 'topic-11-challenges-poverty', 'topic-11-challenges-health', 'topic-11-challenges-environment', 'topic-11-league')`,
      `UPDATE material_blocks SET section_id = 'topic-12-pre-war' WHERE section_id IN ('topic-12-pre-war-economy', 'topic-12-pre-war-chinese')`,
      `UPDATE questions SET section_id = 'topic-12-pre-war' WHERE section_id IN ('topic-12-pre-war-economy', 'topic-12-pre-war-chinese')`,
      `UPDATE material_blocks SET section_id = 'topic-12-post-war' WHERE section_id IN ('topic-12-post-war-economy', 'topic-12-post-war-society', 'topic-12-global-links')`,
      `UPDATE questions SET section_id = 'topic-12-post-war' WHERE section_id IN ('topic-12-post-war-economy', 'topic-12-post-war-society', 'topic-12-global-links')`,
      `DELETE FROM sections WHERE id IN ('topic-3-pre-medieval', 'topic-6-intro', 'topic-2-classical', 'topic-2-classical-greece', 'topic-2-classical-rome', 'topic-2-medieval', 'topic-2-medieval-christianity', 'topic-2-medieval-feudalism', 'topic-2-medieval-legacy', 'topic-2-medieval-end', 'topic-3-empire', 'topic-3-trade-network', 'topic-3-europe', 'topic-3-asia', 'topic-3-golden-age', 'topic-4-documented', 'topic-4-life', 'topic-6-early-expansion', 'topic-6-late-expansion', 'topic-6-policy', 'topic-6-impact-others', 'topic-6-impact-europe', 'topic-7-revolution-causes', 'topic-7-revolution-impact', 'topic-7-constitution', 'topic-7-postwar', 'topic-8-occupation', 'topic-8-economy', 'topic-8-society', 'topic-9-ww1-causes', 'topic-9-ww1-trigger', 'topic-9-ww1-result', 'topic-9-interwar', 'topic-9-treaty', 'topic-9-ww2', 'topic-9-impact', 'topic-10-coldwar-early', 'topic-10-coldwar-thaw', 'topic-10-coldwar-deteriorate', 'topic-11-challenges-conflict', 'topic-11-challenges-poverty', 'topic-11-challenges-health', 'topic-11-challenges-environment', 'topic-11-league', 'topic-12-pre-war-economy', 'topic-12-pre-war-chinese', 'topic-12-post-war-economy', 'topic-12-post-war-society', 'topic-12-global-links')`,
    ],
  },
  {
    id: "0026-question-content-flags",
    statements: [
      // ── 內容改進標記（append-only）────────────────────────────────
      //
      // 教師需要把「解釋待重寫」「技能待確認」這類**工作狀態**記下來，但這些標記
      // 不是覆核決定：
      //
      //   - 放進 `question_reviews` 會把它們當成裁決（例如 `returned` 會令題目下架），
      //     而且會污染「誰核准過這一版」的證據；
      //   - 寫進 `questions.skill` 之類的欄位會在教師未逐題確認前改動已發布題目。
      //
      // 因此另設一個**只可新增**的事件表：每一列是一個「標記／解除標記」事件，
      // 保留誰（actor_email／actor_role）、何時、甚麼理由（reason），永不覆寫歷史。
      // 現行狀態 = 每題每種標記的最新一列事件。
      //
      // flag 的允許值由應用層列舉（見 src/server/quality/content-flags.ts）。
      // revision 及 question_fingerprint 記錄「標記時看的是哪一版」，題目之後被改寫時，
      // 事件仍然保留，但會被視為「內容已改，需重新判斷」，不會靜默當成已處理。
      `CREATE TABLE IF NOT EXISTS question_content_flags (
        id TEXT PRIMARY KEY,
        question_id TEXT NOT NULL,
        revision INTEGER NOT NULL,
        question_fingerprint TEXT NOT NULL,
        flag TEXT NOT NULL,
        state TEXT NOT NULL,
        reason TEXT NOT NULL,
        actor_email TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      // 重複提交同一個事件不會產生重複列（冪等）；不同時間的同一決定仍是不同事件，
      // 因此索引不含 created_at。
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_question_content_flags_unique
         ON question_content_flags(question_id, revision, question_fingerprint, flag, state)`,
      `CREATE INDEX IF NOT EXISTS idx_question_content_flags_question
         ON question_content_flags(question_id, created_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_question_content_flags_flag
         ON question_content_flags(flag, created_at DESC)`,
    ],
  },
  {
    id: "0027-roster-student-identities",
    statements: [
      // 教師端需要按班別、姓名及學號監察學生使用情況，但名冊（Google Sheet）只是
      // 記憶體快取，Google 短暫故障或部署重啟後便無法配對，教師只會見到電郵。
      //
      // 每次名冊成功載入時整體替換此表，只保存教師監察所需的四項資料；
      // 不保存密碼、登入憑證或任何作答內容。名冊停用後仍可讀取最後一次成功的
      // 身分快照，避免歷史練習記錄突然失去姓名及班別。
      `CREATE TABLE IF NOT EXISTS roster_students (
        email TEXT PRIMARY KEY,
        name TEXT NOT NULL DEFAULT '',
        class_name TEXT NOT NULL DEFAULT '',
        student_number TEXT NOT NULL DEFAULT '',
        in_scope INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_roster_students_class
         ON roster_students(class_name, student_number)`,
    ],
  },
  {
    id: "0028-senior-secondary-curriculum-theme",
    statements: [
      // 高中課程（中四至中六）橫跨三年，不以年級分組，而是依教育局課程的
      // 「主題甲：二十世紀亞洲的現代化與蛻變」及「主題乙：二十世紀世界的
      // 衝突與合作」分組。初中課題此欄為 NULL，行為完全不變。
      `ALTER TABLE topics ADD COLUMN curriculum_theme TEXT`,
      `CREATE INDEX IF NOT EXISTS idx_topics_level_theme
         ON topics(level, curriculum_theme, sort_order)`,
    ],
  },
  {
    id: "0029-question-mutations",
    statements: [
      // ── 題目內容變更的稽核紀錄（Sprint 20）────────────────────────────
      //
      // 為甚麼不是 `question_reviews`：覆核紀錄代表「某人確認過這一版題目」，是發布
      // 關卡的證據。由腳本改寫題幹**不是**覆核，記錄到那裡等於偽造教師決定。
      //
      // 為甚麼需要新表：先前工具列印 `--actor` 但沒有任何地方保存它，於是「誰在何時
      // 用哪個工具改了這一題」無法追溯。`question_content_flags` 只記錄標記狀態，
      // 不記錄「改了甚麼」，不足以回答這個問題。
      //
      // 只可新增：沒有提供更新或刪除的函式（見 repositories/question-mutations.ts）。
      `CREATE TABLE IF NOT EXISTS question_mutations (
        id TEXT PRIMARY KEY,
        question_id TEXT NOT NULL,
        action TEXT NOT NULL,
        before_revision INTEGER NOT NULL,
        after_revision INTEGER NOT NULL,
        before_fingerprint TEXT NOT NULL,
        after_fingerprint TEXT NOT NULL,
        before_question TEXT NOT NULL,
        after_question TEXT NOT NULL,
        actor_email TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        source TEXT NOT NULL,
        reason TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_question_mutations_question
         ON question_mutations(question_id, created_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_question_mutations_actor
         ON question_mutations(actor_email, created_at DESC)`,
    ],
  },
  {
    id: "0030-question-quality-findings",
    statements: [
      // ── 品質警告的結構化診斷紀錄（Sprint 25）────────────────────────────
      //
      // 為甚麼需要獨立表：`questions.quality_warnings_json` 只是一串人類可讀文字，
      // 既不能按代碼／規則版本篩選，也不能統計（要解析字串）。教師需要知道
      // 「這一題為甚麼被標記」「同一版本規則標記了多少題」。此表只保存**診斷中繼資料**，
      // 不保存題目內容、選項、答案、解釋或任何學生資料。
      //
      // 兩個來源（origin）：
      //   - `revalidation`：教師按「重新檢查」時，對**落庫題目**的現況判定
      //     （每個題目×代碼×版本只保留一列，重新檢查會整體替換，見 repository）
      //   - `instant`：學生練習時的即時生成題（連結 session ID 及快照內題目 ID，
      //     題目本身不落庫）。此來源在本 Sprint **預設不寫入**（見文件 §5 的決定），
      //     但 schema 及函式已就緒，待隱私及保留政策決定後才啟用。
      //
      // 與題目內容的關係：`question_revision` 記錄「判定時看到的版本」，僅作說明；
      // 本表不參與 `questionFingerprint`，因此寫入或清理此表**不會**令教師覆核失效、
      // 不會改動題目內容、revision、狀態或發布。
      `CREATE TABLE IF NOT EXISTS question_quality_findings (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL CHECK (length(trim(code)) > 0),
        rule_version TEXT NOT NULL CHECK (length(trim(rule_version)) > 0),
        severity TEXT NOT NULL CHECK (severity IN ('warning', 'review')),
        origin TEXT NOT NULL CHECK (origin IN ('revalidation', 'instant')),
        question_id TEXT,
        question_revision INTEGER,
        session_id TEXT,
        snapshot_question_id TEXT,
        detected_at TEXT NOT NULL,
        -- 每個來源必須有對應的關聯鍵：落庫題目用 question_id，即時生成題用 session + 題目 ID
        CHECK (
          (origin = 'revalidation' AND question_id IS NOT NULL AND session_id IS NULL)
          OR (origin = 'instant' AND session_id IS NOT NULL AND snapshot_question_id IS NOT NULL)
        )
      )`,
      // 同一題目、同一代碼、同一版本、同一來源只保留一列：重複重新檢查不會產生重複，
      // 但不同版本（規則升級後）會並存，令「升級前後」可比較。
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_question_quality_findings_question
         ON question_quality_findings(question_id, code, rule_version, origin)
         WHERE question_id IS NOT NULL`,
      `CREATE UNIQUE INDEX IF NOT EXISTS idx_question_quality_findings_session
         ON question_quality_findings(session_id, snapshot_question_id, code, rule_version)
         WHERE session_id IS NOT NULL`,
      `CREATE INDEX IF NOT EXISTS idx_question_quality_findings_code
         ON question_quality_findings(code, rule_version, detected_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_question_quality_findings_time
         ON question_quality_findings(detected_at DESC)`,
    ],
  },
  {
    id: "0031-ai-history-tutor",
    statements: [
      `CREATE TABLE IF NOT EXISTS tutor_sessions (
        id TEXT PRIMARY KEY,
        learnerId TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
        createdAt TEXT NOT NULL,
        topicId TEXT REFERENCES topics(id) ON DELETE SET NULL,
        lastTurnOnTopic INTEGER NOT NULL DEFAULT 1 CHECK (lastTurnOnTopic IN (0, 1))
      )`,
      `CREATE INDEX IF NOT EXISTS idx_tutor_sessions_learner_created
         ON tutor_sessions(learnerId, createdAt DESC)`,
      `CREATE TABLE IF NOT EXISTS tutor_messages (
        id TEXT PRIMARY KEY,
        sessionId TEXT NOT NULL REFERENCES tutor_sessions(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        tokensUsed INTEGER NOT NULL DEFAULT 0 CHECK (tokensUsed >= 0),
        createdAt TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_tutor_messages_session_created
         ON tutor_messages(sessionId, createdAt)`,
    ],
  },
  {
    id: "0032-tutor-grounding-metadata",
    statements: [
      // 學伴回答的教材依據（出處節錄）、依據狀態（grounded／not-covered）及課本用語對照。
      // 存起來是為了重新載入對話時仍顯示同一組標示：只在前端即時顯示會令學生以為
      // 「之前有引用、現在沒有」，反而更難判斷哪些內容有課本依據。
      `ALTER TABLE tutor_messages ADD COLUMN sourcesJson TEXT NOT NULL DEFAULT '[]'`,
      `ALTER TABLE tutor_messages ADD COLUMN groundingStatus TEXT NOT NULL DEFAULT 'none'`,
      `ALTER TABLE tutor_messages ADD COLUMN termNotesJson TEXT NOT NULL DEFAULT '[]'`,
    ],
  },
  {
    id: "0033-tutor-web-supplement",
    statements: [
      // 學伴引用的白名單網站外部參考（站名、標題、網址、短摘錄）。
      // 與 sourcesJson（校本教材）分開保存：兩者語意不同，混在同一個欄位會令
      // 「這是課本依據還是外部補充」無法分辨，重新載入對話時就可能把外網內容
      // 顯示成教材出處。新增獨立欄位屬非破壞性改動，舊資料一律為 '[]'。
      //
      // 功能本身預設關閉（TUTOR_WEB_SUPPLEMENT_ENABLED 未設定 = false），
      // 因此 migration 只加欄位，不會令任何既有回覆多出外部參考。
      `ALTER TABLE tutor_messages ADD COLUMN webSourcesJson TEXT NOT NULL DEFAULT '[]'`,
    ],
  },
  {
    id: "0034-tutor-learning-loop",
    statements: [
      // 練習 → 學伴的上下文。只保存**學生本來就看得到**的欄位（課題、題型、技能標籤、
      // 題幹摘要、建議問題），永不保存標準答案、選項對錯、解釋、評分參考或教師備註。
      // 存起來是為了重新載入對話時仍顯示同一則開場引導；null = 不是由練習進入。
      `ALTER TABLE tutor_sessions ADD COLUMN practiceContextJson TEXT NOT NULL DEFAULT 'null'`,
      // 每次回覆的外部參考狀態（disabled／not-used／ok／failed／blocked-topic）。
      // 只用於教師端聚合統計，不影響任何回答內容。
      `ALTER TABLE tutor_messages ADD COLUMN webSupplementStatus TEXT NOT NULL DEFAULT 'none'`,
      // 澄清／離題／正規化改寫的**匿名**事件記錄（append-only）。
      //
      // 刻意不存 learnerId、電郵、班別或對話全文：用途只是讓科組每月抽樣 20 句，
      // 補強 tutor-query 的正規化規則；存身分或全文會令它變成學生監控工具，
      // 超出原本目的。rawPreview 截斷至 120 字。
      `CREATE TABLE IF NOT EXISTS tutor_query_events (
        id TEXT PRIMARY KEY,
        createdAt TEXT NOT NULL,
        eventType TEXT NOT NULL CHECK (eventType IN ('reject', 'clarify', 'normalize')),
        rawPreview TEXT NOT NULL,
        normalizedPreview TEXT,
        hadSession INTEGER NOT NULL DEFAULT 0 CHECK (hadSession IN (0, 1))
      )`,
      `CREATE INDEX IF NOT EXISTS idx_tutor_query_events_type_created
         ON tutor_query_events(eventType, createdAt DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_tutor_query_events_created
         ON tutor_query_events(createdAt DESC)`,
    ],
  },
  {
    id: "0035-tutor-reply-depth",
    statements: [
      // 每則學伴回覆所用的深度（standard／advanced／challenge）。
      //
      // 為甚麼要存：介面會在回覆上方標示「進階分析」「挑戰・史觀」，讓學生知道自己
      // 正在看哪一層的分析；若只在前端即時顯示，重新載入對話後標示便會消失，學生
      // 會以為同一則回覆的深度改變了。舊資料一律為 'standard'（即原本的四段結構），
      // 與當時的實際行為一致，屬非破壞性改動。
      `ALTER TABLE tutor_messages ADD COLUMN replyDepth TEXT NOT NULL DEFAULT 'standard'`,
    ],
  },
  {
    id: "0036-dse-essay-self-study",
    statements: [
      // ── 香港 DSE 歷史科論述題（卷二）自學模組（中四至中六中文組）────────
      //
      // 與既有客觀題（questions / practice_sessions / practice_answers）完全隔離：
      // 不影響答對率、錯題重溫佇列及中四每日練習匯出報表。
      //
      // 1. 教師專用公開試參考語料（學生端與學伴永不查詢，嚴守版權與隔離邊界）
      `CREATE TABLE IF NOT EXISTS essay_reference_samples (
        id TEXT PRIMARY KEY,
        exam_year TEXT NOT NULL DEFAULT '',
        paper_label TEXT NOT NULL DEFAULT '',
        curriculum_theme TEXT NOT NULL CHECK (curriculum_theme IN ('A', 'B', 'AB')),
        topic_ids_json TEXT NOT NULL DEFAULT '[]',
        essay_type TEXT NOT NULL,
        prompt_text TEXT NOT NULL,
        notes TEXT NOT NULL DEFAULT '',
        created_by TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_essay_ref_theme_created
         ON essay_reference_samples(curriculum_theme, created_at DESC)`,
      // 2. 校本論述題與評量藍圖（blueprint_json 僅供伺服器端批改，永不傳送學生端）
      `CREATE TABLE IF NOT EXISTS essay_prompts (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        prompt_text TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'zh' CHECK (language = 'zh'),
        curriculum_theme TEXT NOT NULL CHECK (curriculum_theme IN ('A', 'B', 'AB')),
        topic_ids_json TEXT NOT NULL DEFAULT '[]',
        section_ids_json TEXT NOT NULL DEFAULT '[]',
        essay_type TEXT NOT NULL,
        time_span TEXT NOT NULL DEFAULT '',
        student_hints_json TEXT NOT NULL DEFAULT '{}',
        blueprint_json TEXT NOT NULL DEFAULT '{}',
        reference_sample_ids_json TEXT NOT NULL DEFAULT '[]',
        similarity_warning INTEGER NOT NULL DEFAULT 0 CHECK (similarity_warning IN (0, 1)),
        max_similarity_score REAL NOT NULL DEFAULT 0,
        origin TEXT NOT NULL DEFAULT 'teacher-authored',
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'disabled')),
        revision INTEGER NOT NULL DEFAULT 1,
        created_by TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_essay_prompts_status_theme
         ON essay_prompts(status, curriculum_theme, updated_at DESC)`,
      // 3. 論述題教師審批紀錄（append-only，與 question_reviews 相同稽核精神）
      `CREATE TABLE IF NOT EXISTS essay_prompt_reviews (
        id TEXT PRIMARY KEY,
        prompt_id TEXT NOT NULL REFERENCES essay_prompts(id) ON DELETE CASCADE,
        revision INTEGER NOT NULL,
        decision TEXT NOT NULL CHECK (decision IN ('approved', 'returned', 'disabled')),
        reason TEXT NOT NULL DEFAULT '',
        actor_email TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_essay_prompt_reviews_prompt
         ON essay_prompt_reviews(prompt_id, created_at DESC)`,
      // 4. 學生四階論述自學工作階段與草稿（支援自動存檔與離開續寫）
      `CREATE TABLE IF NOT EXISTS essay_attempts (
        id TEXT PRIMARY KEY,
        learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
        prompt_id TEXT NOT NULL REFERENCES essay_prompts(id) ON DELETE CASCADE,
        stage TEXT NOT NULL CHECK (stage IN ('unpack', 'outline', 'paragraph', 'full')),
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'revised')),
        timed_mode INTEGER NOT NULL DEFAULT 0 CHECK (timed_mode IN (0, 1)),
        elapsed_seconds INTEGER NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
        draft_json TEXT NOT NULL DEFAULT '{}',
        word_count INTEGER NOT NULL DEFAULT 0 CHECK (word_count >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_essay_attempts_learner_updated
         ON essay_attempts(learner_id, updated_at DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_essay_attempts_prompt_learner
         ON essay_attempts(prompt_id, learner_id, stage)`,
      // 5. 提交與修訂快照（支援 V1→V2 對比及教師抽樣批註）
      `CREATE TABLE IF NOT EXISTS essay_submissions (
        id TEXT PRIMARY KEY,
        attempt_id TEXT NOT NULL REFERENCES essay_attempts(id) ON DELETE CASCADE,
        version_no INTEGER NOT NULL CHECK (version_no >= 1),
        content_json TEXT NOT NULL DEFAULT '{}',
        word_count INTEGER NOT NULL DEFAULT 0 CHECK (word_count >= 0),
        feedback_json TEXT NOT NULL DEFAULT '{}',
        estimated_band TEXT,
        band_cap_reasons_json TEXT NOT NULL DEFAULT '[]',
        teacher_note TEXT,
        teacher_email TEXT,
        teacher_noted_at TEXT,
        prompt_version TEXT NOT NULL DEFAULT '',
        provider TEXT NOT NULL DEFAULT 'mock',
        model TEXT,
        tokens_used INTEGER NOT NULL DEFAULT 0 CHECK (tokens_used >= 0),
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_essay_submissions_attempt_ver
         ON essay_submissions(attempt_id, version_no DESC)`,
      `CREATE INDEX IF NOT EXISTS idx_essay_submissions_created
         ON essay_submissions(created_at DESC)`,
    ],
  },
  {
    id: "0037-dbq-and-study-enhancements",
    statements: [
      // ── DBQ 資料回應題工作坊（初中精簡版 ＋ 高中 DSE 卷一專項）────────
      `CREATE TABLE IF NOT EXISTS dbq_prompts (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        stage TEXT NOT NULL DEFAULT 'senior' CHECK (stage IN ('junior', 'senior')),
        topic_id TEXT NOT NULL,
        section_ids_json TEXT NOT NULL DEFAULT '[]',
        skill_type TEXT NOT NULL,
        sources_json TEXT NOT NULL DEFAULT '[]',
        sub_questions_json TEXT NOT NULL DEFAULT '[]',
        rubric_notes TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'disabled')),
        created_by TEXT NOT NULL DEFAULT 'system',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_dbq_prompts_stage_status
         ON dbq_prompts(stage, status)`,
      `CREATE TABLE IF NOT EXISTS dbq_attempts (
        id TEXT PRIMARY KEY,
        learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
        prompt_id TEXT NOT NULL REFERENCES dbq_prompts(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'revised')),
        answers_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(learner_id, prompt_id)
      )`,
      `CREATE INDEX IF NOT EXISTS idx_dbq_attempts_learner_updated
         ON dbq_attempts(learner_id, updated_at DESC)`,
      `CREATE TABLE IF NOT EXISTS dbq_submissions (
        id TEXT PRIMARY KEY,
        attempt_id TEXT NOT NULL REFERENCES dbq_attempts(id) ON DELETE CASCADE,
        learner_id TEXT NOT NULL,
        prompt_id TEXT NOT NULL,
        version_no INTEGER NOT NULL CHECK (version_no >= 1),
        answers_json TEXT NOT NULL DEFAULT '{}',
        feedback_json TEXT NOT NULL DEFAULT '{}',
        total_score REAL NOT NULL DEFAULT 0,
        max_score REAL NOT NULL DEFAULT 0,
        teacher_note TEXT,
        teacher_email TEXT,
        teacher_noted_at TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_dbq_submissions_attempt
         ON dbq_submissions(attempt_id, version_no DESC)`,
      // ── 5 題自適應快測欄位（預設關閉，不影響現有一般練習）────────
      `ALTER TABLE practice_sessions ADD COLUMN adaptive INTEGER NOT NULL DEFAULT 0`,
      `ALTER TABLE practice_sessions ADD COLUMN current_star INTEGER NOT NULL DEFAULT 3`,
      `ALTER TABLE practice_sessions ADD COLUMN star_history_json TEXT NOT NULL DEFAULT '[]'`,
      `ALTER TABLE practice_sessions ADD COLUMN adaptive_pool_json TEXT NOT NULL DEFAULT '[]'`,
    ],
  },
  {
    id: "0038-essay-stage-support",
    statements: [
      // ── 中三論述銜接改用初中課題：為 essay_prompts 加入 stage 欄位 ───────
      `ALTER TABLE essay_prompts ADD COLUMN stage TEXT NOT NULL DEFAULT 'senior' CHECK (stage IN ('junior', 'senior'))`,
      `CREATE INDEX IF NOT EXISTS idx_essay_prompts_stage_status
         ON essay_prompts(stage, status, updated_at DESC)`,
    ],
  },
  {
    id: "0039-dbq-references-assets-and-calibration",
    statements: [
      // 1. 伺服器端 DBQ 參考風格庫（出版社題庫／模擬卷／歷屆試題，永不傳送給學生端）
      `CREATE TABLE IF NOT EXISTS dbq_reference_samples (
        id TEXT PRIMARY KEY,
        stage TEXT NOT NULL DEFAULT 'junior' CHECK (stage IN ('junior', 'senior')),
        topic_id TEXT NOT NULL,
        section_ids_json TEXT NOT NULL DEFAULT '[]',
        skill_type TEXT NOT NULL,
        sub_skills_json TEXT NOT NULL DEFAULT '[]',
        source_types_json TEXT NOT NULL DEFAULT '[]',
        mark_pattern TEXT NOT NULL DEFAULT '',
        title TEXT NOT NULL,
        sample_summary TEXT NOT NULL DEFAULT '',
        structure_notes TEXT NOT NULL DEFAULT '',
        prompt_fingerprint TEXT NOT NULL UNIQUE,
        origin_type TEXT NOT NULL DEFAULT 'publisher' CHECK (origin_type IN ('publisher', 'past-paper', 'school-authored')),
        source_file TEXT NOT NULL DEFAULT '',
        created_by TEXT,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_dbq_ref_stage_topic
         ON dbq_reference_samples(stage, topic_id, created_at DESC)`,
      // 2. 擴充論述參考庫以支援初中題型、來源類型與評分摘要
      `ALTER TABLE essay_reference_samples ADD COLUMN stage TEXT NOT NULL DEFAULT 'senior' CHECK (stage IN ('junior', 'senior'))`,
      `ALTER TABLE essay_reference_samples ADD COLUMN origin_type TEXT NOT NULL DEFAULT 'past-paper'`,
      `ALTER TABLE essay_reference_samples ADD COLUMN rubric_summary TEXT NOT NULL DEFAULT ''`,
      `CREATE INDEX IF NOT EXISTS idx_essay_ref_stage_topic
         ON essay_reference_samples(stage, curriculum_theme, created_at DESC)`,
      // 3. DBQ 圖像資產（僅限校本原創題組抽出之圖片，經 /api/dbq/assets/[assetId] 安全串流）
      `CREATE TABLE IF NOT EXISTS dbq_assets (
        id TEXT PRIMARY KEY,
        prompt_id TEXT,
        storage_locator TEXT NOT NULL,
        mime_type TEXT NOT NULL DEFAULT 'image/png',
        alt_text TEXT NOT NULL DEFAULT '',
        width INTEGER,
        height INTEGER,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_dbq_assets_prompt
         ON dbq_assets(prompt_id)`,
      // 4. 伺服器端批改黃金校準樣本庫（跨層級樣卷與教師評語，永不對學生直接暴露）
      `CREATE TABLE IF NOT EXISTS grading_calibration_samples (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('dbq', 'essay')),
        stage TEXT NOT NULL CHECK (stage IN ('junior', 'senior')),
        topic_id TEXT NOT NULL,
        prompt_id TEXT,
        prompt_title TEXT NOT NULL,
        essay_type TEXT NOT NULL DEFAULT '',
        target_band_or_score TEXT NOT NULL,
        sample_text TEXT NOT NULL,
        teacher_commentary TEXT NOT NULL DEFAULT '',
        key_flaws_json TEXT NOT NULL DEFAULT '[]',
        origin_type TEXT NOT NULL DEFAULT 'school-authored' CHECK (origin_type IN ('school-authored', 'publisher', 'past-paper')),
        source_file TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_calibration_kind_stage_topic
         ON grading_calibration_samples(kind, stage, topic_id)`,
      // 5. 擴充 dbq_prompts 與 essay_prompts 選填教學欄位（向後相容）
      `ALTER TABLE dbq_prompts ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}'`,
      `ALTER TABLE essay_prompts ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}'`,
    ],
  },
  {
    id: "0040-dbq-media-library",
    statements: [
      // 校本非文字史料庫（教師上載或匯入自公有領域館藏之圖片、漫畫、海報、地圖、數據表／圖表）
      `CREATE TABLE IF NOT EXISTS dbq_media_library (
        id TEXT PRIMARY KEY,
        stage TEXT NOT NULL DEFAULT 'senior' CHECK (stage IN ('junior', 'senior')),
        topic_id TEXT NOT NULL,
        source_type TEXT NOT NULL,
        title TEXT NOT NULL,
        provenance TEXT NOT NULL,
        year_label TEXT NOT NULL DEFAULT '',
        visual_summary TEXT NOT NULL DEFAULT '',
        asset_id TEXT,
        table_data_json TEXT,
        chart_data_json TEXT,
        source_url TEXT,
        origin_type TEXT NOT NULL DEFAULT 'school-upload' CHECK (origin_type IN ('school-upload', 'loc-public-domain', 'docx-import')),
        verified_for_students INTEGER NOT NULL DEFAULT 0,
        created_by TEXT NOT NULL DEFAULT 'teacher',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_dbq_media_stage_topic_verified
         ON dbq_media_library(stage, topic_id, verified_for_students, created_at DESC)`,
    ],
  },
  {
    id: "0041-dbq-media-wikimedia-origin",
    statements: [
      `CREATE TABLE IF NOT EXISTS dbq_media_library_new (
        id TEXT PRIMARY KEY,
        stage TEXT NOT NULL DEFAULT 'senior' CHECK (stage IN ('junior', 'senior')),
        topic_id TEXT NOT NULL,
        source_type TEXT NOT NULL,
        title TEXT NOT NULL,
        provenance TEXT NOT NULL,
        year_label TEXT NOT NULL DEFAULT '',
        visual_summary TEXT NOT NULL DEFAULT '',
        asset_id TEXT,
        table_data_json TEXT,
        chart_data_json TEXT,
        source_url TEXT,
        origin_type TEXT NOT NULL DEFAULT 'school-upload' CHECK (origin_type IN ('school-upload', 'loc-public-domain', 'docx-import', 'wikimedia-public-domain')),
        verified_for_students INTEGER NOT NULL DEFAULT 0,
        created_by TEXT NOT NULL DEFAULT 'teacher',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
      `INSERT INTO dbq_media_library_new (
        id, stage, topic_id, source_type, title, provenance, year_label, visual_summary,
        asset_id, table_data_json, chart_data_json, source_url, origin_type,
        verified_for_students, created_by, created_at, updated_at
      )
      SELECT
        id, stage, topic_id, source_type, title, provenance, year_label, visual_summary,
        asset_id, table_data_json, chart_data_json, source_url, origin_type,
        verified_for_students, created_by, created_at, updated_at
      FROM dbq_media_library`,
      `DROP TABLE dbq_media_library`,
      `ALTER TABLE dbq_media_library_new RENAME TO dbq_media_library`,
      `CREATE INDEX IF NOT EXISTS idx_dbq_media_stage_topic_verified
         ON dbq_media_library(stage, topic_id, verified_for_students, created_at DESC)`,
    ],
  },
  {
    id: "0042-dbq-asset-content-sha256",
    statements: [
      `ALTER TABLE dbq_assets ADD COLUMN content_sha256 TEXT`,
      `CREATE INDEX IF NOT EXISTS idx_dbq_assets_sha256 ON dbq_assets(content_sha256)`,
    ],
  },
  {
    id: "0043-ai-verification-and-dbq-enhancements",
    statements: [
      `CREATE TABLE IF NOT EXISTS ai_verification_logs (
        id TEXT PRIMARY KEY,
        content_type TEXT NOT NULL,
        content_id TEXT NOT NULL,
        content_revision INTEGER,
        status TEXT NOT NULL,
        source_ids_json TEXT NOT NULL,
        source_urls_json TEXT NOT NULL,
        checks_performed_json TEXT NOT NULL,
        provider TEXT NOT NULL,
        model TEXT,
        prompt_version TEXT,
        confidence REAL,
        uncertainty TEXT,
        contradictions_json TEXT NOT NULL,
        disposition TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_ai_verification_content
         ON ai_verification_logs(content_type, content_id, created_at DESC)`,
      `ALTER TABLE dbq_attempts ADD COLUMN inquiry_notes_json TEXT`,
    ],
  },
  {
    id: "0044-dbq-media-image-text-cache",
    statements: [
      `ALTER TABLE dbq_media_library ADD COLUMN image_text_translation TEXT`,
      `ALTER TABLE dbq_media_library ADD COLUMN image_text_callouts_json TEXT`,
      `ALTER TABLE dbq_media_library ADD COLUMN image_text_status TEXT`,
    ],
  },
];

export function runMigrations(db: DatabaseSync): void {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    id TEXT PRIMARY KEY,
    applied_at TEXT NOT NULL
  )`);

  const appliedRows = db.prepare("SELECT id FROM schema_migrations").all() as { id: string }[];
  const applied = new Set(appliedRows.map((row) => row.id));

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue;
    db.exec("BEGIN");
    try {
      for (const statement of migration.statements) {
        db.exec(statement);
      }
      db.prepare("INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)").run(
        migration.id,
        new Date().toISOString(),
      );
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
}
