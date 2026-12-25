# AI History Platform — Audit Remediation & AI-Verified Historical Learning Report

**Report Date:** 2026-12-25 (HKT, UTC+8)  
**Repository:** `https://github.com/ipwh/ai-history-platform`  
**Primary Baseline Audit:** [audit-2026-12-25-pedagogical-production-audit.md](audit-2026-12-25-pedagogical-production-audit.md)  
**Release Verdict:** **`READY FOR AI VERIFICATION`**

> **Strict Preservation Notice:** Zero commits, zero pushes, zero deployments, zero production database operations, zero modifications to `data/app.db`, and zero paid AI API calls were performed. All tests ran with `LLM_PROVIDER=mock`, `VISION_LLM_PROVIDER=mock`, and isolated temporary SQLite databases/upload directories.

---

## 1. Executive Verdict

### Verdict: **`READY FOR AI VERIFICATION`**

All core **P0** and **P1** code-level defects identified in the 2026-12-25 audit have been remediated with regression tests and verified green across TypeScript, ESLint, production build, Vitest (207/207 files, 3,118 passed), deterministic DBQ/Essay/Tutor evaluations, and Playwright Chromium E2E (3/3 passed).

However, the verdict intentionally remains **`READY FOR AI VERIFICATION`** (and **NOT** `READY FOR LIMITED PILOT` or `READY FOR WHOLE-SCHOOL ADOPTION`) because:
1. **No paid live LLM provider evaluations** have been authorized or executed for the updated AI Tutor (`2026-11-16.1` + grade-aware changes), DBQ, or Essay flows.
2. **Zero genuine teacher-marked scripts** exist in the repository for DBQ or Essay marking calibration (`grading_calibration_samples = 0` → `NOT_CALIBRATED`).
3. **Production Cloud Run DB records** for `dbq_e006807331104ae3` and `dbq_6c55e5f92a894591` are not present in local `data/app.db` (0 rows locally) and require deployment + live DB verification.
4. **Pre-existing local `data/app.db` corruption** was discovered during read-only snapshot creation (untouched per preservation rules; see Section 13 & Section 16).
5. The platform still runs on single-instance `/tmp` SQLite in Cloud Run; multi-instance HA reliability cannot be claimed until migrated to managed PostgreSQL + GCS object storage.

---

## 2. Exact Baseline HEAD and Final HEAD

| Field | Value |
| --- | --- |
| **Branch** | `main` (up to date with `origin/main`) |
| **Baseline HEAD** | `a7595a5` (`fix(dbq,essay): harden grading, chart ticks, and mandate image text translation`) |
| **Final HEAD** | `a7595a5` *(uncommitted — no commit, push, or deploy authorized)* |
| **Preserved Local Branches** | `copilot/next-security-upgrade` (`14aaf91`), `work/tutor-query-clarification` (`8894066`) |

---

## 3. Working-Tree Preservation Record

- `docs/audit-2026-12-25-pedagogical-production-audit.md` and all historical reports/evidence files were preserved verbatim without modification.
- `CLAUDE.md` does not exist in this repository; `AGENTS.md` was read and respected.
- `data/app.db` was **never opened for writing** and was **never modified** (Playwright ran against a fresh isolated migrated temp DB via `UI_TEST_SOURCE_DB`; Vitest ran against per-file isolated temp DBs and upload directories).
- **Modified tracked files:** 51 files (`+1,173 / -231` lines).
- **New untracked files created in this sprint:** 9 files (plus preserved `docs/audit-2026-12-25-pedagogical-production-audit.md` and this report).

---

## 4. Files Changed and Reasons

### New Source Files (7)
- `src/server/services/ai-verification.ts` — AI-first independent verification gate defining all 7 canonical verification statuses, fail-closed disposition logic, and audit logging to `ai_verification_logs`.
- `src/server/services/marking-calibration.ts` — Calibration metrics engine (MAE, QWK, band agreement, factual-error precision/recall, FP/FN rates, breakdowns by type/stage/ability), honestly returning `NOT_CALIBRATED` when genuine teacher-scored pairs are absent.
- `src/server/services/ability-profile.ts` — Student L1–L4 Historical Ability Profile service strictly excluding blank-skill attempts, reporting confidence/sample sizes, diagnostic teacher action suggestions, and evidence-linked remedial recommendations.
- `src/server/services/teacher-analytics.ts` — Teacher class/year-level aggregation across Objective Practice, DBQ, Essay, and AI Tutor with `lowSample` warnings (`< 5`). *(During verification, fixed two SQL schema mismatches discovered by tests: joined `roster_students` instead of non-existent `learners.class_name`, and used camelCase `ts.learnerId` / `tm.sessionId` for `tutor_sessions` / `tutor_messages`.)*
- `src/app/api/teacher/analytics/route.ts` — Teacher-only (`requireTeacher`) endpoint exposing `buildTeacherTeachingAnalytics()`.
- `src/app/api/dbq/records/route.ts` — Student-scoped DBQ attempt history API (`resolveLearnerId`).
- `src/components/StudentDbqRecords.tsx` — Student DBQ attempt history tab component for `/records`.

### New Test Files (2)
- `tests/remediation-p0-p1.test.ts` — 27 Vitest regression tests covering P0/P1/P2/security/backup/analytics fixes.
- `tests/ui/remediation-journeys.spec.ts` — 3 Playwright Chromium E2E tests covering both exact DBQ IDs (source card + lightbox), AI-reconstruction disclosure badge, `/records` DBQ tab + L1–L4 Ability Profile, `/study`, and teacher analytics authorization denial.

### Modified Tracked Files (51)
- **Grading, Practice & Version Drift:** `src/lib/history-lexicon.ts`, `src/server/services/grading.ts`, `src/server/config.ts`, `src/server/services/practice-service.ts`, `src/server/repositories/practice.ts`.
- **AI Tutor:** `src/server/services/tutor-grounding.ts`, `src/server/services/tutor-depth.ts`, `src/server/services/tutor-answerability.ts`, `src/lib/tutor-response-format.ts`, `src/app/api/tutor/chat/route.ts`.
- **DBQ Authenticity, Image Translations & Persistence:** `src/lib/dbq-types.ts`, `src/lib/dbq-source-display.ts`, `src/lib/types.ts`, `src/server/repositories/dbq.ts`, `src/server/services/dbq-generator.ts`, `src/server/services/dbq-cartoon-generator.ts`, `src/server/services/dbq-feedback.ts`, `src/server/services/dbq-media-ai-review.ts`, `src/app/api/dbq/prompts/[promptId]/route.ts`, `src/app/api/dbq/attempts/[attemptId]/route.ts`, `src/app/api/dbq/assets/[assetId]/route.ts`, `src/components/DbqWorkbenchView.tsx`.
- **Essays & Reporting:** `src/server/services/essay-feedback.ts`, `src/server/services/essay-export.ts`, `src/server/services/essay-stage-mcq.ts`, `src/app/api/essay/prompts/[promptId]/stage-mcq/route.ts`, `src/app/api/essay/attempts/[attemptId]/route.ts`, `src/app/api/essay/attempts/[attemptId]/feedback/route.ts`, `src/app/api/essay/generate/route.ts`, `src/server/services/grade-makeup-report.ts`.
- **Student Progress, Nav & UX:** `src/app/api/progress/route.ts`, `src/components/AppShell.tsx`, `src/components/StudentRecords.tsx`, `src/components/StudyHubView.tsx`.
- **Security, Uploads, Backup, Storage & Release Gate:** `src/app/api/auth/google/callback/route.ts`, `src/app/api/topics/route.ts`, `src/app/api/topics/[topicId]/route.ts`, `src/app/api/records/route.ts`, `src/app/api/teacher/dbq/assets/route.ts`, `src/app/api/teacher/dbq/media/import-docx/route.ts`, `src/server/services/handwriting-ocr.ts`, `src/server/db/backup.ts`, `src/server/db/migrations.ts`, `src/server/storage/dbq-asset-gcs-mirror.ts`, `src/server/storage/index.ts`, `src/server/quality/release-gate.ts`.
- **Updated Existing Tests (5):** `tests/authz-negative.test.ts` (registered `GET /api/teacher/analytics` & `GET /api/dbq/records`), `tests/db-backup.test.ts` (valid SQLite fixture for retry test under new `PRAGMA quick_check`), `tests/dbq-cartoon-generation.test.ts` (updated `GET` expectations to enforce P1-2 no-unbudgeted-GET-generation + P3-1 owner param), `tests/dbq-workshop.test.ts` (updated fallback summary expectation for withheld score), `tests/practice-withheld-delivery.test.ts` (updated to assert P0-2 `persist: false`).

---

## 5. Database Migrations and Rollback Considerations

- **Migration added (code only — NOT applied to production or local `data/app.db`):** `0043-ai-verification-and-dbq-enhancements` in [migrations.ts](src/server/db/migrations.ts).
  - Creates table `ai_verification_logs` + index `idx_ai_verification_content`.
  - Adds nullable column `inquiry_notes_json TEXT` to `dbq_attempts`.
- **Backward compatibility:** Both changes are strictly additive. Existing rows remain valid (`inquiry_notes_json` defaults to `NULL`, mapped to `{}`).
- **Rollback:** Before running migration `0043` in production, take a verified GCS snapshot. Rolling back application code requires no destructive schema drop because the new table and nullable column are ignored by older code. To physically roll back: `DROP INDEX IF EXISTS idx_ai_verification_content; DROP TABLE IF EXISTS ai_verification_logs;` (SQLite supports dropping columns only via table rebuild or `ALTER TABLE DROP COLUMN` in newer SQLite versions; leaving the nullable column is safest).

---

## 6. P0 / P1 / P2 Findings Fixed

| ID | Severity | Exact File / Function | Root Cause | Change Made | Regression Test | Test Result | Remaining Uncertainty |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **P0-1** | P0 | `src/lib/history-lexicon.ts` (`gradingGroupIndex`, `historyAnswersMatch`); `src/server/services/grading.ts` | Retrieval aliases shared with fill-in-the-blank grading; `requiresAny` ignored | Added `gradingExcludedAliases` & separate `gradingGroupIndex`; enforced `requiresAny` for 8 conflated pairs while preserving retrieval aliases | `tests/remediation-p0-p1.test.ts` (9 tests) + `tests/history-lexicon.test.ts` | PASS | Full bank audit for additional rare synonym conflations pending |
| **P0-2** | P0 | `src/server/config.ts` (`autoPublishValidatedQuestions`); `src/server/services/practice-service.ts`; `src/server/services/ai-verification.ts` | Production auto-published unreviewed AI Qs; student top-up omitted `persist: false`; no independent verification log | Defaulted `AUTO_PUBLISH_VALIDATED_QUESTIONS` to `false` in production; added `persist: false` on adaptive & bank top-ups; added `ai-verification.ts` fail-closed gate with 7 statuses | `tests/remediation-p0-p1.test.ts` + `tests/practice-withheld-delivery.test.ts` | PASS | Production DB legacy unverified rows not yet re-audited |
| **P0-3** | P0 | `src/server/services/grading.ts` (`isNearMiss`, `gradeSubmittedAnswer`); `src/server/services/practice-service.ts` | 1-digit year diffs treated as typos (`uncertain: true`); `reviewFlag` dropped on reload; multi-blank shared `acceptedAnswers` | Exempted differing digit sequences from `isNearMiss()`; cleared `acceptedAnswers` per multi-blank part; passed stored `reviewFlag` in `getPracticeView`/`getPracticeResult` | `tests/remediation-p0-p1.test.ts` (2 tests) + `tests/grading.test.ts` (31 tests) | PASS | None for deterministic grading |
| **P0-4** | P0 | `src/server/services/tutor-grounding.ts` (`answerDeclaresNotCovered`) | `split(/[。！？!?\n]/, 1)` matched `【核心知識】` header instead of body text | Strip leading `【…】\n` headers before scanning first sentence (60 chars) | `tests/remediation-p0-p1.test.ts` + `tests/tutor-grounding.test.ts` (64 tests) + `tests/tutor-coverage-classification.test.ts` (6 tests) | PASS | Needs live DeepSeek check on `2026-11-16.1` |
| **P0-5** | P0 | `src/server/services/marking-calibration.ts`; `src/server/quality/release-gate.ts` | No calibration metrics service; release gate omitted marking calibration status | Created `marking-calibration.ts` (MAE, QWK, band agreement, factual-error P/R, FP/FN) reporting `NOT_CALIBRATED` when 0 teacher samples; wired into release gate | `tests/remediation-p0-p1.test.ts` + `tests/release-gate.test.ts` (17 tests) | PASS | **0 genuine teacher-marked scripts** available |
| **P0-6** | P0 | `src/lib/dbq-types.ts`; `src/lib/dbq-source-display.ts`; `src/server/services/dbq-generator.ts`; `dbq-cartoon-generator.ts`; `DbqWorkbenchView.tsx` | AI-generated speeches/cartoons displayed without non-primary-source disclosure | Added 7-status `sourceAuthenticity`, `resolveDbqSourceAuthenticity()` badges & warning banner, stamped `ai-reconstruction` on synthetic sources/cartoons, added warning when `source-evaluation` targets reconstructions | `tests/remediation-p0-p1.test.ts` + `tests/ui/remediation-journeys.spec.ts` | PASS | Existing prod DB rows need backfill/classification |
| **DBQ-A/B** | P0 | `src/lib/dbq-source-display.ts` (`applyCuratedDbqImageTranslations`); `src/app/api/dbq/prompts/[promptId]/route.ts`; `DbqWorkbenchView.tsx` | Reported missing Traditional Chinese labels for `dbq_e006807331104ae3` & `dbq_6c55e5f92a894591` | Added non-destructive curated translations & `imageTextCallouts` rendered in both source card and lightbox (preserving original image & English text) | `tests/remediation-p0-p1.test.ts` + `tests/ui/remediation-journeys.spec.ts` | PASS | Production DB asset rows not present locally; verify live after deploy |
| **P1-1** | P1 | `src/server/db/backup.ts` | Unconditional GCS overwrite (rollout split-brain), no SQLite integrity check on restore, sync `readFileSync`/`gzipSync` | Tracked `x-goog-generation` / response `generation`, passed `ifGenerationMatch`, handled HTTP `412`, verified `PRAGMA quick_check` on temp file before swap, switched to async `readFile` + `gzip` | `tests/remediation-p0-p1.test.ts` + `tests/db-backup.test.ts` (19 tests) | PASS | Multi-instance HA still requires PostgreSQL |
| **P1-2** | P1 | `src/app/api/dbq/prompts/[promptId]/route.ts`; `src/app/api/dbq/assets/[assetId]/route.ts`; `src/app/api/essay/prompts/[promptId]/stage-mcq/route.ts` | Unbudgeted paid Gemini image / LLM calls triggered on student `GET` | Removed image generation from both DBQ `GET` routes; essay `stage-mcq` `GET` returns cached pack or deterministic template only | `tests/dbq-cartoon-generation.test.ts` + `tests/essay-ocr-and-stage-mcq.test.ts` | PASS | Explicit `POST` generation flow for teachers/budgeted users unchanged |
| **P1-3** | P1 | `src/server/services/essay-feedback.ts` (`applyCalibratedBandGuardrails`); `essay-export.ts` | Junior full essays (`≥350` chars) leaked senior DSE bands; junior PDF used DSE header | Unconditionally return `estimatedBand: null` & empty caps for `prompt.stage === "junior"`; branched PDF title/disclaimer/footer by `promptStage` | `tests/remediation-p0-p1.test.ts` + `essay:eval` (8/8) | PASS | None for deterministic path |
| **P1-4** | P1 | `src/server/services/tutor-grounding.ts`; `tutor-depth.ts`; `src/app/api/tutor/chat/route.ts` | Hardcoded `初中學生`/`初中程度` for S4–S6; S1 >12-char defaulted to `advanced` | Threaded `studentLevel` into depth & system prompt; added definition/causal/controversial-history reasoning standards | `tests/remediation-p0-p1.test.ts` + `tests/tutor-depth.test.ts` (10 tests) + `tutor:simulate-dse` (16/16) | PASS | Live LLM adherence untested |
| **P1-5** | P1 | `src/server/services/tutor-grounding.ts` (`messageUsesTopicVocabulary`, `messageUsesAnyCourseVocabulary`) | Bypassed `listStudentDistributableDocumentIds()` | Filtered candidate blocks by `listStudentDistributableDocumentIds()` | `tests/tutor-keyword-miss-regression.test.ts` (55 tests) | PASS | None |
| **P1-6** | P1 | `src/server/services/grade-makeup-report.ts` (`dayColumn`, `buildGradeMakeupReport`) | Trailing-comma SQL crash when `creditedDays === []`; unvalidated column alias | Conditional comma emission; strict `/^\d{4}-\d{2}-\d{2}$/` validation | `tests/remediation-p0-p1.test.ts` | PASS | None |
| **P1-7** | P1 | `src/server/quality/release-gate.ts` | No staleness check; no marking-calibration gate | Added 14-day freshness `WARN` checks + `ai-marking-calibration` gate (`INSUFFICIENT_EVIDENCE` when `< 30` samples) | `tests/release-gate.test.ts` (17 tests) | PASS | Full Playwright/Tutor/DBQ CI artifact ingestion still pending |
| **P1-8** | P1 | `src/server/repositories/practice.ts`; `src/server/services/practice-service.ts` | `learning-loop` counted stale rev-1 attempts; `wrong-only` re-served broken rev-1 snapshots; denominator included `tcr=1` | Added `teacher_confirmation_required = 0` & `(question_revision IS NULL OR question_revision = q.revision)`; `wrong-only` prefers latest published bank revision | `tests/practice-withheld-delivery.test.ts` + full suite | PASS | None |
| **P1-9** | P1 | `src/server/services/essay-stage-mcq.ts` | Deterministic stage MCQs embedded blueprint `targetExamples` / `otherExamples` | Removed verbatim blueprint example strings from options | `tests/remediation-p0-p1.test.ts` + `tests/essay-ocr-and-stage-mcq.test.ts` | PASS | Previously cached LLM packs in prod DB may still contain examples |
| **P1-11** | P1 | `src/server/services/dbq-feedback.ts` (`hasKnowledgeCue`, fallback); `essay-feedback.ts` (fallback) | Bare connectives counted as personal knowledge; regex fallback silently emitted scores/bands on LLM outage | Tightened `hasKnowledgeCue` (removed `因為/由於/因此/影響/然而`); withheld numeric DBQ scores (`0` + clear notice) and Essay bands (`null`) on real LLM failure | `tests/remediation-p0-p1.test.ts` + `tests/dbq-workshop.test.ts` + `dbq:eval` (8/8) + `essay:eval` (8/8) | PASS | Real provider outage UX worth checking in staging |
| **P1-12** | P1 | `tests/ui/remediation-journeys.spec.ts` | 0 Playwright specs for DBQ/records/study | Added 3 Chromium E2E specs verifying DBQ translations, lightbox, authenticity badges, `/records` DBQ tab + L1–L4 profile, `/study`, and teacher API denial | Playwright Chromium | PASS (3/3) | Needs Teacher/Admin/Essay E2E expansion and CI runner enablement |
| **P2-1** | P2 | `src/app/api/auth/google/callback/route.ts` | `isSchoolDomain()` never enforced | Added domain check for non-explicit-staff accounts when `schoolDomains.length > 0` | Verified via `tsc` + full suite | PASS | Confirm prod `AUTH_SCHOOL_DOMAINS` env |
| **P2-2** | P2 | `src/app/api/topics/route.ts`; `[topicId]/route.ts`; `src/app/api/records/route.ts` | Unpublished topics visible to non-staff callers | Filtered to `published` topics (404 on unpublished detail) for non-staff | `tests/authz-negative.test.ts` (286 tests) | PASS | None |
| **P2-4** | P2 | `src/app/api/teacher/dbq/assets/route.ts`; `import-docx/route.ts`; `handwriting-ocr.ts` | Magic-byte checks fell back to untrusted MIME/extension | Fail closed (`return null`) when magic bytes mismatch | `tests/remediation-p0-p1.test.ts` | PASS | Add magic-byte check to `dbq-web-sources.ts` download path |
| **P2-5** | P2 | `src/app/api/teacher/dbq/media/import-docx/route.ts` | No total uncompressed size check on ZIP | Added 40 MB uncompressed byte cap before `mammoth` parsing | Verified via `tsc` + full suite | PASS | Streams/decompression-ratio limit for entries lacking `_data.uncompressedSize` |
| **P2-6** | P2 | `src/server/storage/dbq-asset-gcs-mirror.ts`; `src/server/storage/index.ts` | Admin material uploads not mirrored to GCS | Added `mirrorUploadToGcs`/`restoreUploadFromGcs`/`deleteUploadFromGcs` for non-DBQ uploads | Verified via `tsc` + full suite | PASS | Requires live GCS bucket test in Cloud Run |
| **P2-8** | P2 | `src/server/services/tutor-answerability.ts` (`CAUSAL_EVIDENCE`) | Single-char `使`/`故` false positives | Replaced with `促使`/`致使` (preserved `recall-en-opium` = `B`) | `tests/tutor-retrieval-recall.test.ts` (24 tests) | PASS | None |
| **P2-11** | P2 | `src/lib/types.ts`; `dbq-generator.ts`; `dbq-feedback.ts`; `dbq-media-ai-review.ts` | DBQ calls logged as `essay-generation` / `essay-feedback` | Added & switched to `dbq-generation` / `dbq-feedback` | Full suite + `tsc` | PASS | Historical usage rows stay under old labels |
| **P2-13** | P2 | `src/components/AppShell.tsx`; `StudentRecords.tsx`; `StudyHubView.tsx` | `/study` missing from nav; DBQ missing from `/records`; silent catch in `StudyHubView` | Added `/study` nav link, DBQ tab (`StudentDbqRecords`), L1–L4 Ability Profile card, retryable error banner | Playwright Chromium (3/3) | PASS | Focus mode on `/dbq` and `/essay` pending |
| **P2-14** | P2 | `src/server/repositories/practice.ts` (`sessionRecordWhere`) | UTC vs HKT date-filter mismatch | Changed to `date(s.created_at, '+8 hours')` | Full suite | PASS | Mixed `review-due` topic attribution still pending |
| **P2-15** | P2 | `src/server/services/tutor-grounding.ts` (`<教材>`) | Unescaped `<`/`>` in `passage.promptText` | Escaped `<` and `>` to `&lt;` / `&gt;` | `tests/remediation-p0-p1.test.ts` | PASS | Assistant-turn retrieval context still pending |
| **P2-16** | P2 | `src/server/services/essay-feedback.ts` (`detectOutOfRangeYears`) | Ignored years before 1800 | Matched `1\d{3}\|20[0-2]\d` | `tests/remediation-p0-p1.test.ts` | PASS | BCE years not yet parsed |
| **P2-19** | P2 | `src/lib/tutor-response-format.ts` (`parseTutorResponseSections`) | Single-line parser dropped multi-line `【核心知識】` | Added multi-line extraction up to blank line or next `【` header | `tests/remediation-p0-p1.test.ts` | PASS | None |
| **P3-1** | P3 | `src/app/api/dbq/assets/[assetId]/route.ts` | Missing owner check on `student:` DBQ assets | Enforced owner or teacher check (supporting anonymous demo `learnerId`) | `tests/dbq-cartoon-generation.test.ts` + `authz-negative.test.ts` | PASS | None |
| **P3-3** | P3 | `src/app/api/essay/attempts/[attemptId]/route.ts`; `.../feedback/route.ts`; `api/essay/generate/route.ts` | Body validated before auth | Added `requireSignInBeforeBody(request)` before `parseJsonBody()` | `tests/authz-negative.test.ts` (286 tests) | PASS | None |

---

## 7. Findings Not Fixed and Reasons

1. **Live Production DB Updates for `dbq_e006807331104ae3` & `dbq_6c55e5f92a894591`:** Blocked — both IDs do not exist in local `data/app.db`, and production DB modification/deployment is prohibited without separate authorization. The non-destructive display/API translation layer IS implemented and verified in Playwright.
2. **Pre-existing Local `data/app.db` B-tree Corruption:** Untouched per preservation rules (`quick_check`: `Tree 24 page 24 cell 0: 2nd reference to page 7335`, last modified `2026-12-23 10:58:24`). Recommend restoring a clean snapshot from Cloud Storage backups before running local DB scripts.
3. **Human Teacher Calibration Dataset (DBQ / Essay / Tutor 83-case matrix) & Paid Live LLM Evals:** Blocked — zero teacher-marked scripts in repo; paid AI calls unauthorized.
4. **Backfilling 1,917 Blank `skill` Rows & 1,875 Placeholder Explanations (`P1-10`):** Requires batch LLM/content-curation run on a healthy database copy (not performed against corrupted local `data/app.db` or live production).
5. **Cloud Run `AUTH_PUBLIC_ORIGIN` (`P2-3`), PDPO Retention/Erasure (`P2-7`), `EXCLUDED_SENIOR_SCOPE_PATTERNS` (`P2-10`), `largePasteDetected` UI (`P2-18`), CSP (`P3-2`), CSRF `Origin` (`P3-2`), SQLite→PostgreSQL (`P3-10`):** Deferred to subsequent infrastructure/policy sprint (school policy/Cloud Run env changes outside code scope).

---

## 8. AI-Only Verification Methodology and Limitations

- **Implemented pipeline (`src/server/services/ai-verification.ts`):** Separates structured schema validation, independent source/archive evidence presence, contradiction checking, and deterministic domain rules from model generation. All decisions persist to `ai_verification_logs` with `contentId`, `contentRevision`, `sourceIds`, `sourceUrls`, `checksPerformed`, `provider`, `model`, `promptVersion`, `confidence`, `uncertainty`, `contradictions`, `disposition`, and `reason`.
- **Fail-closed guarantee:** AI-generated content without verified independent provenance **cannot** attain `verified-*`; it is either labeled `ai-reconstruction` (DBQ sources only) or withheld (`unverified` / `rejected`).
- **Limitation:** Deterministic checks catch structural, chronological, citation, and lexicon errors, but **cannot replace live cross-model semantic verification or human historical judgement** for subtle causal/interpretive nuance.

---

## 9. Verified-Source vs. AI-Reconstruction Policy

- **Implemented priority & labels (`src/lib/dbq-source-display.ts`):**
  - `verified-archival-source` / `verified-published-source` → **真實歷史史料（已核實）**
  - `verified-textbook-adaptation` → **已核實教材改編**
  - `ai-reconstruction` → **AI 創作歷史情境（非真實史料）** *(displays prominent amber disclosure warning that it must NOT be used to assess authenticity, original author intention, or actual historical public opinion)*
  - `unverified` / `pending-automated-verification` → **待核實史料**
  - `rejected` → **已退回素材**
- `dbq-generator.ts` and `dbq-cartoon-generator.ts` stamp `ai-reconstruction` on AI-composed texts/dialogues and synthetic cartoons, and warn if a `source-evaluation` reliability sub-question references an AI reconstruction.

---

## 10. Both DBQ Image Translation Verification Results

| DBQ ID | English Label | Traditional Chinese Translation | Object Location | Code / API / UI Verification | Live Prod DB Status |
| --- | --- | --- | --- | --- | --- |
| `dbq_e006807331104ae3` | `League of Nations` | **國際聯盟** | 漫畫中樹幹上的英文標籤 | **PASS** (Vitest + Playwright source card & lightbox) | **BLOCKED** (ID absent in local `data/app.db`; prod DB read-only/unmodified) |
| `dbq_6c55e5f92a894591` | `CHINA` | **中國** | 漫畫中的英文標籤 | **PASS** (Vitest + Playwright source card & lightbox) | **BLOCKED** (ID absent in local `data/app.db`; prod DB read-only/unmodified) |

Both translations are applied non-destructively in `GET /api/dbq/prompts/[promptId]` via `applyCuratedDbqImageTranslations()` — preserving the original image and English text — and render cleanly in both the source card and enlarged lightbox dialog.

---

## 11. Marking Calibration Evidence and Missing Data

- **`src/server/services/marking-calibration.ts`:** Computes `maeNormalized`, `bandAgreementRate`, `quadraticWeightedKappa`, `factualErrorPrecision`, `factualErrorRecall`, `falsePositiveFeedbackRate`, `falseNegativeFeedbackRate`, and breakdowns by question type, stage (`junior`/`senior`), and ability level (`low`/`mid`/`high`).
- **Current status:** **`NOT_CALIBRATED`** (`sampleCount = 0`, `minRequiredForCalibration = 30`, `isTeacherEquivalent = false`).
- **Missing data:** Genuine teacher-scored DBQ scripts, genuine teacher-scored Essay scripts across all 6 HKDSE types, human review of the 83-case AI Tutor matrix, and live-provider eval runs. The 14 sample scripts cited in legacy comments remain absent from the repository.

---

## 12. Student Security and Data-Isolation Test Results

- **`tests/authz-negative.test.ts`:** **PASS — 286/286 tests** (includes newly registered `GET /api/teacher/analytics` and `GET /api/dbq/records`).
- **Verified server-side controls:** Unbudgeted `GET` AI generation eliminated (`dbq/prompts`, `dbq/assets`, `essay/stage-mcq`); cross-student private DBQ asset ownership check added (`dbq/assets`); `isSchoolDomain()` enforced in OAuth callback; unpublished topics hidden on `/api/topics`, `/api/topics/[topicId]`, and `/api/records`; auth-before-body enforced on essay `POST`/`PATCH` routes; magic-byte validation fails closed on uploads (`assets`, `import-docx`, `handwriting-ocr`); 40 MB uncompressed ZIP bomb cap added on `import-docx`.
- **PDPO disclaimer:** No claim of full PDPO compliance is made without school privacy notice alignment, operational retention/erasure workflows, and third-party DPA verification (Brave/DeepSeek/Vertex AI).

---

## 13. Backup / Restore and Migration Test Results

- **`tests/db-backup.test.ts`:** **PASS — 19/19 tests** (with valid SQLite fixture for retry test).
- **`tests/remediation-p0-p1.test.ts`:** Verified corrupt gzipped backup is rejected by `PRAGMA quick_check` before overwriting `destination`, valid download records `x-goog-generation: 42`, and subsequent `uploadBackup()` sends `ifGenerationMatch=42` and rejects HTTP `412` cleanly without retrying or clobbering newer backups.
- **Admin upload mirroring:** `MirroredLocalStorageProvider` now mirrors/restores/deletes non-DBQ uploads under `<prefix>/uploads/...` when `BACKUP_BUCKET` is configured.
- **Pre-existing local DB alert:** Local `data/app.db` failed `PRAGMA quick_check` (`Tree 24 page 24 cell 0: 2nd reference to page 7335`). **Left untouched.**
- **Single-instance SQLite constraint:** Cloud Run remains `_MAX_INSTANCES=1` on `/tmp` RAM-backed `tmpfs` (`1 GiB`). **Multi-instance HA reliability is NOT claimed**; whole-school scale requires migration to Cloud SQL PostgreSQL + native GCS object storage.

---

## 14. Student Ability Profile and Teacher Analytics Results

- **Student L1–L4 Historical Ability Profile (`ability-profile.ts` + `GET /api/progress` + `StudentRecords.tsx`):** Strictly excludes attempts on questions with missing/blank `skill`, flags `confidence: "insufficient"` when `n < 3`, aggregates Objective + DBQ + Essay records, surfaces diagnostic teacher action suggestions, and links remedial practice recommendations directly to demonstrated weaknesses.
- **Teacher Teaching Analytics (`teacher-analytics.ts` + `GET /api/teacher/analytics`):** Protected by `requireTeacher`, aggregates Objective, DBQ, Essay, and AI Tutor counts across topics & classes (`roster_students`), flags `lowSample` (`< 5`), and counts chronology errors, causation errors, repeated factual concepts, and one-sided essays.
- **Makeup report fix (`grade-makeup-report.ts`):** Verified `creditedDays: []` no longer throws a SQL syntax error and invalid dates are rejected.

---

## 15. Playwright Coverage & Full Automated Test Results

| Verification Check | Result | Details |
| --- | --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | **0 errors** |
| `npm run lint` | **PASS** | **0 errors**, 1 pre-existing warning (`scripts/verify-questionbank-sync.ts:29:8` unused `fs`) |
| `npm run build` | **PASS** | Next.js 16.4.6 Turbopack build succeeded (`BUILD_EXIT=0`, all routes dynamic `ƒ`) |
| `npm run verify:build` | **PASS** | No pre-rendered pages |
| `npm test` (Vitest, `mock` providers) | **PASS** | **207/207 files**, **3,118 passed**, **4 skipped** (`tests/materials-parsers.test.ts`), **0 failed** (32.90s) |
| `tests/remediation-p0-p1.test.ts` | **PASS** | **27/27 passed** |
| `npm run dbq:eval` (`mock` provider) | **PASS** | **8/8** deterministic checks |
| `npm run essay:eval` (`mock` provider) | **PASS** | **8/8** deterministic checks |
| `npm run tutor:simulate-dse` (0 LLM calls) | **PASS** | **16/16** checks, 0 gaps |
| `npx playwright test tests/ui/remediation-journeys.spec.ts` | **PASS** | **3/3 passed** (5.2s, Chromium headless against fresh isolated migrated temp DB via `UI_TEST_SOURCE_DB`; note local `data/app.db` failed `VACUUM INTO` due to pre-existing B-tree corruption) |
| Live paid LLM provider evaluations | **NOT EXECUTED** | Unauthorized under sprint rules |

---

## 16. Remaining Risks

1. **Local `data/app.db` corruption:** Must be replaced locally from a verified backup snapshot before running local scripts or legacy content tests that depend on it.
2. **Uncalibrated AI marking (`NOT_CALIBRATED`):** DBQ and Essay feedback must display formative-only disclaimers until genuine teacher-scored scripts calibrate the system.
3. **Unverified live LLM behavior:** Prompt `2026-11-16.1` + new grade-aware/definition/causal instructions + web supplement + prompt-injection red-teaming have not been run against live DeepSeek/Gemini.
4. **Live production DB state:** `dbq_e006807331104ae3`, `dbq_6c55e5f92a894591`, legacy unverified published questions, blank `skill` rows (1,917 in prior snapshot), and cached `stageMcq` packs require inspection/remediation after authorized deployment.
5. **Infrastructure limits:** Single-instance `/tmp` SQLite, unconfigured `AUTH_PUBLIC_ORIGIN`, PDPO retention/erasure policy, and no nonce-based CSP / explicit CSRF `Origin` checks.

---

## 17. Exact Release Recommendation

### Release Verdict: **`READY FOR AI VERIFICATION`**

The codebase is ready for an authorized, budgeted **AI verification & staging pass** (independent live LLM evaluations, deployment to staging/review environment, live verification of the two reported DBQ cases, and fresh backup integrity check).

- **To advance to `READY FOR LIMITED PILOT` (1–2 supervised classes):**
  - Replace/verify healthy DB snapshots (investigate local `data/app.db` corruption and confirm Cloud Run GCS backup passes `PRAGMA quick_check`).
  - Deploy reviewed changes to staging/production and visually confirm `dbq_e006807331104ae3` (`國際聯盟` — tree trunk) and `dbq_6c55e5f92a894591` (`中國`) on desktop & mobile.
  - Run authorized live LLM evaluations for AI Tutor (`2026-11-16.1` + injection/anti-ghostwriting red-team), DBQ, and Essay.
  - Keep AI marking clearly labeled as formative-only (`NOT_CALIBRATED`) until genuine teacher-scored calibration scripts (`n >= 30`) achieve acceptable MAE/QWK agreement.
  - Verify Cloud Run env vars (`AUTH_STAFF_ACCESS_POLICY=allowlist`, `AUTH_PUBLIC_ORIGIN`, `AUTO_PUBLISH_VALIDATED_QUESTIONS=false`, GCS versioning).
- **To advance to `READY FOR WHOLE-SCHOOL ADOPTION`:**
  - Complete teacher-scored marking calibration across all 6 HKDSE essay types, ability levels, and junior/senior stages.
  - Complete PDPO privacy notice, retention purge & erasure workflow.
  - Backfill `skill` metadata & rewrite placeholder explanations for published question bank.
  - Migrate off single-instance `/tmp` SQLite to managed PostgreSQL + GCS object storage with peak concurrency load testing.

---
*End of Remediation Report. No commits, pushes, deployments, production database changes, or paid AI calls were executed.*
