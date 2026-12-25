# AI History Platform — Final DB Read Isolation, Evidence Generation & Snapshot Privacy 報告

**日期：** 2026-12-25  
**儲存庫：** `https://github.com/ipwh/ai-history-platform`  
**分支 / HEAD / `origin/main`：** `main` / `2af233732305b854323d37be4c03051658250d13`

**硬性邊界確認：**
- 本輪**未執行** `git commit`、`git push`、`deploy`、`git reset`、`git clean`、forced checkout、rebase、正式資料庫寫入、持久 migration、TLS/SSL 繞過或任何付費 AI 呼叫。
- 本輪**未開啟、未複製、未修改、未修復**原始 `data/app.db`、`data/app.db-wal`、`data/app.db-shm`（全程大小與 `LastWriteTime` 完全不變）。
- 完整保留前序 42 份修改追蹤檔案＋15 份未追蹤檔案；本輪僅在保留前提下增補修改與新檔案，未丟失或覆蓋任何既有報告與 evidence artifacts。
- 教師人工評分校準維持真實 `NOT_CALIBRATED (0/30)`，依擁有者決定不列為本輪 blocker；未輪替 xAI API key。

---

## 1. Git Baseline

- **Branch：** `main`
- **HEAD：** `2af233732305b854323d37be4c03051658250d13`
- **`origin/main`：** `2af233732305b854323d37be4c03051658250d13`
- **本輪開始前工作區：** 57 項（42 份修改追蹤＋15 份未追蹤）
- **本輪完成後工作區：** 72 項（**53 份修改追蹤**＋**19 份未追蹤**，含本報告）
- **原始 `data/app.db*` 前後中繼資料：**
  - `data/app.db`：`31,006,720 bytes`，`25/12/2026 9:44:58`
  - `data/app.db-shm`：`32,768 bytes`，`25/12/2026 10:54:53`
  - `data/app.db-wal`：`0 bytes`，`25/12/2026 9:45:04`

---

## 2. 25 支唯讀腳本完整盤點

| 腳本 | `DatabaseSync` | `getDb()` | 唯讀 | `getServerConfig` | 原預設 `data/app.db` | 含 PII 欄位查詢 | Import 副作用 | 本輪處置 |
|---|---|---|---|---|---|---|---|---|
| `audit-approval-drift.ts` | Yes | No | Yes | No | Yes | No | **Yes（原 top-level DB open）** | **已硬化**：包入 `main()`＋`resolveExplicitDatabasePath()` |
| `audit-review-provenance.ts` | Yes | No | Yes | No | Yes | No | No | **已硬化**：強制 `resolveExplicitDatabasePath()` |
| `audit-servability-evidence.ts` | Yes | No | Yes | No | Yes | No | No | **已硬化**：強制 `resolveExplicitDatabasePath()` |
| `build-answer-verification-plan.ts` | No | Yes | 原 **No** | No | Yes | No | **Yes（原 top-level `getDb()`）** | **已硬化**：包入 `main()`＋`resolveExplicitDatabasePath()`＋`enableReadOnlyDatabaseMode()` |
| `build-owner-spot-check-sample.ts` | Yes | No | Yes | No | Yes | No | No | **已硬化**：強制 `resolveExplicitDatabasePath()` |
| `build-teacher-adjudication.ts` | Yes | No | Yes | No | Yes | No | No | **已硬化**：強制 `resolveExplicitDatabasePath()` |
| `golden-eval.ts` | Yes | No | Yes | No | Yes | No | No | **已硬化**：強制 `resolveExplicitDatabasePath()` |
| `export-tutor-review-packet.ts` | No | No | Yes | No | Yes | No | No | **已硬化**：強制 `resolveExplicitDatabasePath()` |
| `report-platform-usage.ts` | No | No | Yes | No | Yes | Yes | No | **已硬化**：非 `--production` 時強制 `resolveExplicitDatabasePath()` |
| `plan-topic-focus.ts` | No | No | 預設 Yes | No | Yes | Yes | No | **已硬化**：強制 `resolveExplicitDatabasePath()` |
| `dbq-golden-eval.ts` | No | Yes | 隔離 temp | No | No | No | No | 保留（原已自建 `os.tmpdir()` 隔離 DB） |
| `essay-golden-eval.ts` | No | Yes | 隔離 temp | No | No | No | No | 保留（原已自建 `os.tmpdir()` 隔離 DB） |
| `export-grade-practice-daily.ts` | No | No | Yes | No | GCS 或 `--database` | Yes | No | 保留（GCS 唯讀下載快照或 `--database` 唯讀） |
| `export-golden-fixtures.ts` | No | Yes | Yes | No | Yes | No | No | 保留（維持 `tests/read-only-cli.test.ts` 7/7 既有契約） |
| `audit-governance-evidence.ts` | Yes | No | Yes | No | Yes | No | No | 記錄（低風險唯讀，未改） |
| `audit-option-bias.ts` | Yes | No | Yes | No | Yes | Yes | No | 記錄（唯讀，支援 `--database`，後續可續硬化） |
| `audit-repair-provenance.ts` | Yes | No | Yes | No | Yes | No | No | 記錄（低風險唯讀，未改） |
| `audit-servability.ts` | Yes | No | Yes | No | Yes | Yes | No | 記錄（唯讀，支援 `--database`，後續可續硬化） |
| `build-content-quality-queue.ts` | Yes | No | Yes | No | Yes | No | No | 記錄（低風險唯讀，未改） |
| `build-explanation-batch.ts` | Yes | No | Yes | No | Yes | No | No | 記錄（低風險唯讀，未改） |
| `build-golden-candidates.ts` | Yes | No | Yes | No | Yes | No | No | 記錄（低風險唯讀，未改） |
| `export-tutor-utterances.ts` | No | No | Yes | No | Yes | No | No | 記錄（低風險唯讀，未改） |
| `pilot-deepseek.ts` | Yes | No | Yes | Yes | Yes | No | No | 記錄（低風險評測腳本，未改） |
| `report-grade-makeup.ts` | No | No | Yes | No | Yes | No | No | 記錄（低風險唯讀，未改） |
| `verify-provenance-manifest.ts` | No | No | Yes | Yes | Yes | No | No | 記錄（低風險唯讀，未改） |

*(全倉庫 `export-production-snapshot.ts` 已於前輪及本輪完成硬化與個資保護，詳見第 7 節。)*

---

## 3. UI Test Server Fallback 修正（`tests/ui/run-server.mjs`）

- **已移除** `: path.join(root, "data", "app.db")` 危險 fallback。
- 啟動時（執行 `reset()` 及任何 DB 操作之前）強制檢查：
  1. 未設或空白 `UI_TEST_SOURCE_DB` → 立即拒絕並 exit 1。
  2. `path.resolve(UI_TEST_SOURCE_DB)` 等於預設 `data/app.db` → 立即拒絕並 exit 1。
  3. 指定檔案不存在 → 立即拒絕並 exit 1（絕不退回 `data/app.db`）。
- **回歸測試 `tests/ui-run-server-isolation.test.ts`（4/4 PASS）：**
  1. 缺失 `UI_TEST_SOURCE_DB` → 非零退出且 `data/app.db` `mtime` 不變。
  2. 不存在的 DB → 非零退出。
  3. 明確傳入 `data/app.db` → 被拒絕並提示「禁止將原始 data/app.db」。
  4. 隔離暫存 DB 以唯讀 `VACUUM INTO` 快照前後 SHA-256 完全一致。
- **Playwright 實測：** 使用隔離 migrated `%TEMP%` DB，執行前後 SHA-256 皆為 `24147E5BFCABE0420B2B98C2EDEF5158237AEF863F35632A5AC4F49C3591112C`（`SRC_SHA_MATCH=True`）。

---

## 4. 剩餘 9 支 CLI 執行期負向測試（＋6 支新增唯讀 CLI）

已於 `tests/cli-database-isolation.test.ts` 完成獨立子行程負向測試（清除 `APP_DATABASE_PATH` 且不傳 `--database`，全部回傳非零退出碼且 `data/app.db` `mtime` 不變）：

- **剩餘 9 支全部通過：**
  1. `apply-explanation-rewrites.ts`
  2. `apply-roman-labels-from-source.ts`
  3. `apply-roman-labels.ts`
  4. `apply-s19-decisions.ts`
  5. `fix-fbq-09015.ts`
  6. `import-history-docx-assets.ts`
  7. `import-public-domain-visuals.ts`
  8. `scan-upload-hist-dbq.ts`
  9. `tutor-student-simulation-live.ts`
- **新增唯讀 CLI 子行程負向覆蓋（6 支）：**
  `build-answer-verification-plan.ts`、`audit-approval-drift.ts`、`golden-eval.ts`、`report-platform-usage.ts`、`plan-topic-focus.ts`、`export-tutor-review-packet.ts`。
- 連同前輪 23 支，累計共 **38 支 CLI** 通過獨立子行程負向實測（32 支主硬化清單 **100% 全部通過**子行程負向測試）。

---

## 5. CLI 參數對抗測試（全部 8 項 PASS）

強化 `src/server/db/cli-database-path.ts` 之 `readCliDatabaseFlag()`（支援 `--database <val>` 與 `--database=<val>`）並於 `scripts/scan-upload-hist-dbq.ts` 拒絕 `--remote` 與 `--database` 混用。於 `tests/cli-database-isolation.test.ts` 驗證：

| # | 對抗案例 | 結果 |
|---|---|---|
| 1 | `--database --apply` | **PASS**（拋出 `ExplicitDatabasePathRequiredError`） |
| 2 | `--database` 後無值 | **PASS**（拋出 `ExplicitDatabasePathRequiredError`） |
| 3 | 重複 `--database`（含 `--database=a --database=b`） | **PASS**（拋出 `ExplicitDatabasePathRequiredError`） |
| 4 | `--database=--apply` | **PASS**（拋出 `ExplicitDatabasePathRequiredError`） |
| 5 | 空字串路徑（`""` 及 `--database=`） | **PASS**（拋出 `ExplicitDatabasePathRequiredError`） |
| 6 | 純空白（`"   "`）拒絕；前後空白（`"  foo.db  "` / `--database=  bar.db  `）正確 `trim()` | **PASS** |
| 7 | `--remote` 與 `--database` 混合（`scan-upload-hist-dbq.ts`） | **PASS**（非零退出並提示「不可與 --database 同時使用」） |
| 8 | 不存在的暫存 DB 路徑（`release-gate.ts --database <missing>`） | **PASS**（非零退出且不建立檔案） |

---

## 6. Evidence Provenance 真實資料來源審核

新增 `src/server/quality/evidence-collector.ts`，改由真實執行流程自動採集（無可用來源時保留 `null`，絕不虛構欄位）：
- `collectGitProvenance(repoRoot)`：由 `git rev-parse HEAD` 與 `git status --porcelain` 真實讀取 `commitSha` 與 `workingTreeClean`。
- `collectBuildAndCodeTimestamps(repoRoot, watchedDirs)`：讀取 `.next/BUILD_ID` `mtime` 與 `src/` 等目錄最新檔案 `mtime`；缺乏 `.next/BUILD_ID` 時回傳 `null`（不偽造）。
- `collectCommandEvidence(options)`：實際以 `spawnSync` 執行命令，擷取精確 `testCommand`、`exitCode`、`evaluatedAt`、`executionStatus` 及測試輸出計數，再交由 `validateEvidenceProvenance()` 判定。

**測試證據（`tests/evidence-provenance.test.ts` — 11/11 PASS）：**
- 真實讀取倉庫 `HEAD` SHA（40 位 hex）與 `workingTreeClean` 布林值。
- 缺 `.next/BUILD_ID` 時 `buildCompletedAt === null`；程式碼較新時正確偵測 `buildCompletedAt < lastCodeModifiedAt`。
- 真實子行程退出碼為 `2`（即使輸出含 `1 passed | 0 failed`）時 `validation.status !== "PASS"`。
- 連同既有 10 項 validator 對抗情境全部通過。

---

## 7. Snapshot 個人資料防護（`scripts/export-production-snapshot.ts`）

- **預設匿名化匯出（不含個資）：** 未指定 `--include-personal-data` 時，自動清空 14 張個資／互動資料表（`learners`、`practice_sessions`、`attempts`、`dbq_attempts`、`dbq_submissions`、`essay_attempts`、`essay_submissions`、`tutor_sessions`、`tutor_messages`、`tutor_query_events`、`roster_students`、`ai_operations`、`ai_grading_logs`、`llm_usage_logs`），保留題庫與教材結構。
- **明確擁有者授權閘門：** 指定 `--include-personal-data` 時必須同時提供 `--owner-email <電郵>`，否則 fail-closed 退出；執行前印出 `PDPO 個人資料匯出警示` 與保留表／欄位清單（是否符合 PDPO 屬 `OWNER / POLICY DECISION`）。
- **輸出路徑與防覆寫保護：** 僅允許寫入 `os.tmpdir()` 或已納入 `.gitignore`（`/data`）的 `data/exports/`；拒絕寫入 `src/`、`public/`、`docs/`、`scripts/`、`tests/` 或版本庫根目錄；拒絕 `source === outPath`；既有輸出檔未加 `--force` 拒絕覆寫。
- **完整性輸出：** 印出輸出檔 **SHA-256** 與 `PRAGMA integrity_check` 結果。
- **測試證據（`tests/snapshot-privacy.test.ts` — 3/3 PASS）：**
  1. 預設匯出清空 `learners`/`attempts`/`practice_sessions`（0 筆），保留 `questions`（1 筆），輸出 SHA-256；未加 `--force` 覆寫被拒。
  2. `--include-personal-data` 缺 `--owner-email` 被拒；提供後保留資料並輸出 PDPO 警示與 SHA-256。
  3. 嘗試匯出至 `public/` 或 `src/` 皆被拒且不建立檔案。
- **PDPO 聲明：** 本工具僅提供技術最小防護，**不宣稱已符合 PDPO**；個人資料匯出／保留政策仍屬 `OWNER / POLICY DECISION`。

---

## 8. 修改檔案及原因

| 類別 | 檔案 | 原因 |
|---|---|---|
| 唯讀腳本硬化（10） | `audit-approval-drift.ts`、`audit-review-provenance.ts`、`audit-servability-evidence.ts`、`build-answer-verification-plan.ts`、`build-owner-spot-check-sample.ts`、`build-teacher-adjudication.ts`、`golden-eval.ts`、`export-tutor-review-packet.ts`、`report-platform-usage.ts`、`plan-topic-focus.ts` | 消除隱式預設 `data/app.db`（及兩支 top-level DB open 副作用），強制 `resolveExplicitDatabasePath()` |
| UI Server 隔離（1） | `tests/ui/run-server.mjs` | 移除 `data/app.db` fallback，禁止直接將原始 DB 作來源 |
| CLI 參數防護（2） | `src/server/db/cli-database-path.ts`、`scripts/scan-upload-hist-dbq.ts` | 支援 `--database=`、擋重複／空／空白／旗標值及 `--remote` 混用 |
| Snapshot 個資保護（1） | `scripts/export-production-snapshot.ts` | 預設匿名化、`--include-personal-data` 需 `--owner-email`、輸出白名單、SHA-256 |
| Evidence Collector（1 新） | `src/server/quality/evidence-collector.ts` | 自動採集真實 Git／build／命令退出碼，不虛構缺失欄位 |
| 新增／擴充測試（4） | `tests/ui-run-server-isolation.test.ts`（新）、`tests/snapshot-privacy.test.ts`（新）、`tests/cli-database-isolation.test.ts`、`tests/evidence-provenance.test.ts` | 對應上述所有修正的回歸與對抗測試 |

---

## 9. 全套測試結果（隔離 `%TEMP%` DB，`mock` provider）

- **全套套件起訖時間：** `2026-12-25T04:46:53.060Z` → `2026-12-25T04:49:20.385Z`
- **隔離 Vitest DB 路徑：** `C:\Users\steve\AppData\Local\Temp\hp-final-c20101e121ea487db4b8cf40f7797d7e\iso.db`
- **合成學伴夾具版本：** `v1-2026-12-25`（`rights_confirmed_by = 'synthetic-test-fixture-only'`）
- **Snapshot 測試補驗時間：** `2026-12-25T04:49:43.976Z` → `2026-12-25T04:49:58.865Z`（僅修正新測試檔 `tests/snapshot-privacy.test.ts` 欄位名 `updated_at` 筆誤並加上 `finally { db.close(); }`，未改動任何 `src/` 或 `scripts/`）
- **Playwright 起訖時間：** `2026-12-25T04:49:54.019Z` → `2026-12-25T04:50:01.747Z`（隔離 DB：`...\hp-pw-final-...\source.db`，`SRC_SHA_BEFORE === SRC_SHA_AFTER === 24147E5BFCABE0420B2B98C2EDEF5158237AEF863F35632A5AC4F49C3591112C`）

| 命令／測試套件 | Exit Code | 狀態 | Passed | Failed | Skipped |
|---|---|---|---|---|---|
| `npm run typecheck`（最終複驗） | `0` | **PASS** | — | 0 | 0 |
| `npm run lint` | `0` | **PASS** | — | 0 | 0 |
| `npm run build` | `0` | **PASS** | 56 routes | 0 | 0 |
| `npm run verify:build` | `0` | **PASS** | 56/56 dynamic | 0 | 0 |
| `npm test`（首次全量）＋ `tests/snapshot-privacy.test.ts` 修正後複驗 | `0`（複驗） | **PASS（含 4 跳過）** | **216/216 檔；3,207 題** | **0** | **4** |
| ├ `tests/cli-database-isolation.test.ts` | — | **PASS** | 7 | 0 | 0 |
| ├ `tests/ui-run-server-isolation.test.ts` | — | **PASS** | 4 | 0 | 0 |
| ├ `tests/snapshot-privacy.test.ts`（複驗） | `0` | **PASS** | 3 | 0 | 0 |
| ├ `tests/evidence-provenance.test.ts` | — | **PASS** | 11 | 0 | 0 |
| ├ `tests/startup-database-safety.test.ts` | — | **PASS** | 5 | 0 | 0 |
| ├ `tests/backup-failure-modes.test.ts` | — | **PASS** | 8 | 0 | 0 |
| ├ `tests/release-assurance-p0-p1.test.ts` | — | **PASS** | 11 | 0 | 0 |
| ├ `tests/release-gate.test.ts` | — | **PASS** | 17 | 0 | 0 |
| ├ `tests/read-only-cli.test.ts` | — | **PASS** | 7 | 0 | 0 |
| ├ `tests/db-backup.test.ts` | — | **PASS** | 19 | 0 | 0 |
| ├ `tests/dbq-storage-limits.test.ts` | — | **PASS** | 7 | 0 | 0 |
| ├ `tests/authz-negative.test.ts` | — | **PASS** | 286 | 0 | 0 |
| ├ `tests/tutor-retrieval-recall.test.ts` | — | **PASS** | 24 | 0 | 0 |
| ├ `tests/tutor-keyword-miss-regression.test.ts` | — | **PASS** | 55 | 0 | 0 |
| ├ `tests/tutor-retrieval-recall-gap.test.ts` | — | **PASS** | 19 | 0 | 0 |
| ├ `tests/tutor-retrieval-short-term.test.ts` | — | **PASS** | 13 | 0 | 0 |
| └ `tests/materials-parsers.test.ts` | — | **BLOCKED（部分）** | 1 | 0 | 4 |
| `npx playwright test tests/ui/remediation-journeys.spec.ts` | `0` | **PASS** | 4 | 0 | 0 |

*(首次 `npm test` 結果為 215/216 檔通過、3,204 通過、3 失敗［均因新測試檔 `updated_at` 欄位筆誤］、4 跳過；修正後 `snapshot-privacy.test.ts` 3/3 通過，`ESLINT_SNAP_EXIT=0`，`TYPECHECK_RECHECK_EXIT=0`。4 項跳過全數來自受版權試點 DOCX，未計作 `PASS`。)*

---

## 10. BLOCKED / NOT_RUN / NOT_APPLICABLE

- **BLOCKED：**
  1. Real textbook validation：`tests/materials-parsers.test.ts`（4 項受版權試點 DOCX）。
  2. Real GCS integration：未設定專用測試 bucket。
  3. Cloud Build / Cloud Run `2af2337` 基礎設施鏈證據：本機 `gcloud` 代理 SSL 憑證問題（未繞過 TLS）。
  4. 原始 `data/app.db` B-tree 損壞（`Tree 24 page 24 cell 0`）唯讀鑑證。
  5. PDPO / 版權政策與學生個人資料匯出授權決策（`OWNER / POLICY DECISION`）。
- **NOT_RUN：**
  1. 其餘 11 支低風險歷史唯讀稽核／報表腳本（未改動）尚未納入 `resolveExplicitDatabasePath()`。
- **NOT_APPLICABLE：**
  1. 教師人工批改評分校準維持 `NOT_CALIBRATED (0/30)`，依擁有者決定不列為本輪 blocker。

---

## 11. 剩餘風險

1. 正式環境為 SQLite single-instance（`max-instances=1` + `/tmp` SQLite + GCS 備份），不具備多實例 HA。
2. 尚未取得真實 GCS 備份／還原與 `2af2337` 之 GCP Build／Digest／Revision 證據。
3. 原始 `data/app.db` B-tree 損壞尚未進行授權副本鑑證。
4. 合成教材夾具（`v1-2026-12-25`）不等同真實全量課本驗收。
5. 本輪新增之 `evidence-collector.ts` 尚未綁定至 CI 自動產出版本化 JSON artifact（須待擁有者決定提交與 CI 流程後啟用）。

---

## 12. 最新 Release Verdict

**`READY FOR AI VERIFICATION`**

未提升為 `READY`、`READY FOR LIMITED PILOT` 或全校發布；教師人工批改校準維持 `NOT_CALIBRATED (0/30)`（非本輪 blocker），不得宣稱教師等效。

---

## 13. 完整 Git Status（未 commit / push / deploy）

### 修改的追蹤檔案（53 份）
- `scripts/`（42 支）：
  `apply-content-improvement-flags.ts`、`apply-explanation-rewrites.ts`、`apply-question-queue.ts`、`apply-roman-labels-from-source.ts`、`apply-roman-labels.ts`、`apply-s19-decisions.ts`、`approve-questions.ts`、`approve-verified-questions.ts`、`audit-approval-drift.ts`、`audit-review-provenance.ts`、`audit-servability-evidence.ts`、`build-answer-verification-plan.ts`、`build-owner-spot-check-sample.ts`、`build-review-package.ts`、`build-teacher-adjudication.ts`、`db-migrate.ts`、`delete-questions.ts`、`export-production-snapshot.ts`、`export-tutor-review-packet.ts`、`fix-chronology-stem-years.ts`、`fix-fbq-09015.ts`、`fix-question-content.ts`、`generate-question-bank.ts`、`golden-eval.ts`、`import-history-docx-assets.ts`、`import-materials.ts`、`import-public-domain-visuals.ts`、`open-materials.ts`、`plan-topic-focus.ts`、`publish-draft-questions.ts`、`publish-senior.ts`、`release-gate.ts`、`remap-material-references.ts`、`remap-material-sections.ts`、`repair-question-bank.ts`、`report-platform-usage.ts`、`resolve-teacher-confirmation.ts`、`retire-materials.ts`、`scan-upload-hist-dbq.ts`、`setup.ts`、`tutor-student-simulation-live.ts`、`verify-questionbank-sync.ts`
- `src/`（6 份）：
  `src/instrumentation.ts`、`src/server/config.ts`、`src/server/db/backup.ts`、`src/server/db/connection.ts`、`src/server/quality/release-gate.ts`、`src/server/quality/release-gates.ts`
- `tests/`（5 份）：
  `tests/tutor-keyword-miss-regression.test.ts`、`tests/tutor-retrieval-recall-gap.test.ts`、`tests/tutor-retrieval-recall.test.ts`、`tests/tutor-retrieval-short-term.test.ts`、`tests/ui/run-server.mjs`

### 未追蹤／新增檔案（19 份，含本報告）
- `src/server/db/cli-database-path.ts`
- `src/server/quality/evidence-collector.ts`
- `src/server/quality/evidence-provenance.ts`
- `tests/backup-failure-modes.test.ts`
- `tests/cli-database-isolation.test.ts`
- `tests/evidence-provenance.test.ts`
- `tests/fixtures/tutor-retrieval-fixture-db.ts`
- `tests/release-assurance-p0-p1.test.ts`
- `tests/snapshot-privacy.test.ts`
- `tests/startup-database-safety.test.ts`
- `tests/ui-run-server-isolation.test.ts`
- `docs/sprint-final-db-read-isolation-2026-12-25.md`（本報告）
- `docs/sprint-db-entrypoint-evidence-audit-2026-12-25.md`
- `docs/sprint-db-closure-test-recovery-2026-12-25.md`
- `docs/sprint-operational-hardening-2026-12-25.md`
- `docs/release-assurance-remediation-2026-12-25.md`
- `docs/release-deployment-production-verification-2026-12-25.md`
- `docs/release-gate-2026-12-25T02-54-53-536Z.json`
- `docs/release-gate-2026-12-25T02-54-53-536Z.md`
