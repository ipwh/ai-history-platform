# AI History Platform — Comprehensive Secondary School Pedagogical & Production Audit

**Audit Date:** 2026-12-25 (HKT, UTC+8)  
**Repository:** `https://github.com/ipwh/ai-history-platform`  
**Git State Inspected:** Branch `main` @ `a7595a5` (`fix(dbq,essay): harden grading, chart ticks, and mandate image text translation`), tracking `origin/main` (up to date), working tree clean. Existing local branches preserved untouched: `copilot/next-security-upgrade` (`14aaf91`), `work/tutor-query-clarification` (`8894066`).  
**Scope:** End-to-end pedagogical, historical accuracy, HKDSE alignment, AI assessment validity, security, privacy, and production reliability audit across S1–S3 Junior Secondary History, S4–S6 Senior Secondary / HKDSE History, AI Tutor, DBQ, Historical Essays, Student Records, and Teacher/Admin workflows.  
**Mode:** Audit-only (no source fixes, no commits, no pushes, no deployments, no production DB modifications, no paid AI calls).  
**Independent Verdict:** **`READY FOR TEACHER REVIEW`** *(Explicitly **NOT READY** for Limited Pilot or Whole-School Adoption until P0 blockers and human teacher calibration are completed.)*

> **Note on Preservation:** During read-only evaluation, `npm run golden:eval` wrote to its hardcoded output paths (`docs/quality/golden-eval-2026-10-19.json` and `.md`). Both files were restored verbatim from `HEAD` (matching exact working-tree CRLF byte lengths 556 / 527 and Git SHA-1 hashes `81bf54fae981080ac55fd1a66aa3e26d2aeec7f6` / `e27fd823744b874aa7b70f2609f8e5c7de3bef74`) before writing this new report.

---

## 1. Executive Verdict

### Verdict: `READY FOR TEACHER REVIEW`

The AI History Platform (`hk-history-self-study`) is an impressively engineered Next.js 16 + Node 24 `node:sqlite` self-study system with strong foundational security engineering (centralized auth guards, PKCE Google OAuth, HMAC-SHA256 cookies with per-request role revalidation, strict SSRF allowlisting, answer withholding before submission, CSV formula escaping, and 44/44 negative authz test coverage on teacher/admin routes).

However, **technical correctness and passing mock/deterministic tests are not sufficient for supervised student use or school adoption**. From the perspective of Hong Kong secondary school History teachers, S1–S3/S4–S6 students, HKDSE assessment validity, and school IT/data protection responsibilities, the platform is **NOT READY** for Limited Pilot or Whole-School Adoption and stands at **`READY FOR TEACHER REVIEW`** due to:

1. **P0 Pedagogical & Historical Grading Integrity Failures:**
   - The shared AI Tutor/grading lexicon (`src/lib/history-lexicon.ts`) marks historically **wrong** fill-in-the-blank answers as **correct** (e.g., `舊石器時代` ↔ `新石器時代`, `古騰堡` ↔ `活字印刷術`, 1789 `人權宣言` ↔ 1948 `世界人權宣言`, `新界` ↔ `展拓香港界址專條`, `立法局` ↔ `立法會`, `東華醫院` ↔ `東華三院`).
   - Unreviewed AI-generated questions are **auto-published directly to students** by default (`AUTO_PUBLISH_VALIDATED_QUESTIONS` defaults to `true`), and student-triggered top-ups in bank/adaptive modes silently omit `persist: false`, permanently inserting and auto-publishing unreviewed AI questions into the shared bank.
   - Wrong historical years in fill-in-the-blank (e.g., `1918年` vs `1914年`, 1-char diff) are treated as `uncertain-answer` (typo) and excluded from `incorrectQuestions`.
   - `answerDeclaresNotCovered` in the AI Tutor is **broken by the current `2026-11-16.1` prompt's `【核心知識】\n` header**, failing to downgrade grounding to `not-covered` and leaving misleading textbook citations attached.
   - **Zero human teacher-annotated calibration datasets exist** for DBQ marking, Essay marking, or the AI Tutor (0/83 matrix cases reviewed; `grading_calibration_samples = 0` in the local DB; `golden:eval` fails 14/15 approved objective fixtures due to `FIXTURE_STALE`).
   - AI-fabricated first-person speeches, "diplomatic document" excerpts, and synthetic Gemini political cartoons are presented with realistic historical provenance labels without visible AI-reconstruction badges — undermining HKDSE `source-evaluation`.
2. **P1 Production Reliability, Cost Abuse & Pedagogical Calibration Gaps:**
   - Cloud Run revision rollout split-brain with unconditional GCS backup overwrite (no `ifGenerationMatch` precondition) risks silent loss of student data written during rollout windows.
   - Student `GET` endpoints (`/api/dbq/prompts/[promptId]`, `/api/dbq/assets/[assetId]`, `/api/essay/prompts/[promptId]/stage-mcq`) trigger **unbudgeted paid AI/image-generation calls** that bypass `reserveAiOperation()`.
   - `applyCalibratedBandGuardrails` leaks senior DSE 25-mark bands onto junior full essays when `wordCount >= 350` outside the `s3-bridge` route strip.
   - `buildGradeMakeupReport()` throws a SQL syntax error when `creditedDays` is empty.
   - `TUTOR_LEARNING_LOOP_PROMPT` hardcodes「初中學生」/「初中程度」for all students, including S4–S6 HKDSE learners.
   - `src/server/quality/release-gate.ts` validates against hardcoded stale `2026-10-19` test/deployment evidence and is completely blind to DBQ, Essay, AI Tutor, Study Hub, OCR, and Playwright E2E.

### Snapshot Evidence Recorded in This Audit

#### Isolated Local SQLite DB Metrics (`data/app.db` copied to temp dir, opened `{ readOnly: true }`)
*(Note: Local `data/app.db` may diverge from live Cloud Run production — see Missing Evidence Register.)*

| Metric | Value | Notes |
| --- | --- | --- |
| Published topics (S1 / S2 / S3 / S4–S6) | `4 / 4 / 4 / 5` (17 total) | All seeded topics published locally |
| Questions (`published`, `tcr=0`) | `3,282` | `0` flagged `teacher_confirmation_required` |
| Published questions with blank `skill` | `1,917` (**58.4%**) | Matches latest release gate (`2026-11-18`) |
| `question_reviews` rows | `9,252` approved, `2` rejected, `2` returned | Per latest release gate, 0/3,282 have per-question teacher adjudication |
| Published DBQ prompts (junior / senior) | `63 / 58` (121 total) | `dbq_media_library` query errored (`no such column: media_type` — schema uses another column name) |
| Published Essay prompts (junior / senior) | `75 / 79` (154 total) | |
| `grading_calibration_samples` rows | `0` | No seeded human-calibrated Essay/DBQ samples |
| `golden_fixture_reviews` rows | `15` approved | Objective MC/fill only; 14/15 fail `golden:eval` (`FIXTURE_STALE`) |

#### Safe Automated Verification Executed (Zero Paid AI Calls)

| Command / Check | Mode | Result | Details |
| --- | --- | --- | --- |
| `npm run lint` | Static | **PASS** | 0 errors, 1 warning (`scripts/verify-questionbank-sync.ts:29:8` unused `fs`) |
| `npx tsc --noEmit` | Static | **PASS** | 0 errors |
| `npm test` (Vitest 5.0.3) | `LLM_PROVIDER=mock`, isolated temp DB/uploads | **PASS** | **206/206** files, **3,087 passed**, **4 skipped** (`tests/materials-parsers.test.ts`), 0 failed (30.12s) |
| `npm run dbq:eval` | `LLM_PROVIDER=mock`, temp DB | **PASS** | **8/8** deterministic guardrail checks (`D1`–`D8`) |
| `npm run essay:eval` | `LLM_PROVIDER=mock`, temp DB | **PASS** | **8/8** deterministic guardrail checks (`G1`–`G8`) |
| `npm run tutor:simulate-dse` | Read-only DB, 0 model calls | **PASS** | **16/16** deterministic DSE checks, 0 gaps |
| `npm run golden:eval` | Read-only DB check | **FAIL** | **1 passed, 14 failed (`FIXTURE_STALE`)** out of 15 approved fixtures *(reports restored verbatim from `HEAD`)* |
| `npm run test:ui` (Playwright) | E2E | **NOT EXECUTED** | Manual CI trigger only; 0 specs for DBQ, Essay, Study Hub, Records, Admin, and 6/7 Teacher pages |
| Live LLM provider evaluations | Paid API | **NOT EXECUTED** | Not authorized under audit preservation rules |

---

## 2. Architecture Assessment

### Current Stack & Deployment Topology
- **Framework:** Next.js `16.4.6` (App Router, `output: "standalone"`, `cacheComponents: false`), React `19.3.0`, TypeScript `5`, Tailwind CSS `4`.
- **Database:** Node `24` built-in `node:sqlite` (`WAL` mode, `foreign_keys = ON`, `synchronous = NORMAL`, `busy_timeout = 5000`). Single-writer SQLite stored at `/tmp/data/app.db` in Cloud Run.
- **Deployment:** Google Cloud Run (`cloudbuild.yaml`: `_REGION=asia-east2`, `_MAX_INSTANCES=1`, `_MIN_INSTANCES=0`, `_MEMORY=1Gi`, `_CPU=1`, `--cpu-boost`). Persistence relies on `VACUUM INTO` snapshots gzipped and uploaded to GCS (`src/server/db/backup.ts`), restored on container startup.
- **Storage:** `MirroredLocalStorageProvider` (`src/server/storage/index.ts`) mirrors DBQ assets to GCS; `GcsStorageProvider` (`src/server/storage/gcs.ts`) is an unimplemented stub throwing on all operations. Uploaded admin materials (`.docx`/`.pdf`) remain ephemeral in `/tmp/data/uploads`.
- **AI / OCR Providers:** DeepSeek text LLM (`deepseek-flash`), Vertex AI Gemini vision/image models (`gemini-3.8-flash` / `gemini-3.1-flash-image` / `gemini-2.5-flash-image`), `tesseract.js` local OCR (`chi_tra.traineddata`), Brave → DeepSeek web search supplement for AI Tutor (gated by `TUTOR_WEB_ALLOWLIST`).

### Structural Strengths & Architectural Risks
- **Strengths:** Clean separation between student-facing and server-only repositories; strict `isServerOnly` / answer-stripping patterns; fail-closed production guards when auth is misconfigured; dual-track publisher isolation (`*_reference_samples` never exposed to students).
- **Architectural Risks:**
  1. **Single-instance SQLite ceiling:** `_MAX_INSTANCES=1` with `/tmp` RAM-backed `tmpfs` (`1 GiB`) creates both horizontal-scaling limits and OOM/event-loop blocking risks as DB size grows (see Section 13).
  2. **Monolithic client components importing server seed modules:**
     - `src/components/TeacherDbqManager.tsx`: **3,100 lines**, `"use client"`, imports `@/server/seed/stage-overlap` (`:36`).
     - `src/components/TeacherEssaysManager.tsx`: **1,015 lines**, `"use client"`, imports `@/server/seed/curriculum` & `@/server/seed/senior-curriculum` (`:31-32`).
     - `src/components/ReviewWorkbench.tsx`: **1,240 lines**; `src/components/MaterialManager.tsx`: **1,097 lines**.
     - `src/components/StudyHubView.tsx`: imports `ALL_CURRICULUM_TOPICS` from `@/server/seed/curriculum` (`:9`).
  3. **Duplicate per-navigation bootstrap fetches:** `AppShell.tsx:52-61` refetches `/api/health` and `/api/auth/session` on every `pathname` change, while `HomeView.tsx:149-162`, `StudentRecords.tsx:86-98`, `AccountView.tsx:23-26`, and `PracticeRunner.tsx:73-84` independently fetch them again on mount.
  4. **Stale governance coupling:** `release-gate.ts`, `review-queue.ts`, and `golden-approval.ts` hardcode static `2026-10-19` filenames instead of reading latest artifacts or live DB queries.

---

## 3. Functional Coverage Matrix

| Area | Feature | Implementation Status | Automated Test Coverage (Unit / Integration / Playwright) | Human Teacher Validation Status | Key Gaps |
| --- | --- | --- | --- | --- | --- |
| **A** | Auth, Session, Role & Ownership | Solid (Google OAuth PKCE, HMAC-SHA256, per-request revalidation, `HISTORY_REVIEWER_EMAILS`) | Strong (44/44 teacher/admin authz negative tests; practice/records/tutor ownership) | N/A (IT/Security review needed for prod env/IAM) | `isSchoolDomain` unused in OAuth callback; `AUTH_PUBLIC_ORIGIN` unset in `cloudbuild.yaml`; minor IDOR on `GET /api/dbq/assets/[assetId]` |
| **B** | General History Practice & Question Bank | Functional (MC & Fill; active `QUESTION_TYPES = ["mc", "fill"]`) | High unit/mock (grading, validation, option-bias, servability); Playwright `student-practice.spec.ts` (14 tests) | **Partial / Stale** (`15` approved golden fixtures, 14/15 `FIXTURE_STALE`; 0/3,282 per-question teacher adjudication; 58.4% blank `skill`) | Auto-publish unreviewed AI Qs; student top-up omits `persist: false`; lexicon conflations grade wrong answers correct; wrong years marked `uncertain`; `EXPLANATION_HOLD_POLICY="off"`; `wrong-only` serves stale rev-1 snapshots |
| **C** | History AI Tutor | Mature deterministic pipeline (normalization, retrieval, answerability, depth, web allowlist, zero-leakage practice context) | High deterministic/mock (37 files, 1,018 tests; 16/16 DSE sim); Playwright 4 tests (`tutor-clarification`, `tutor-depth`) | **0% Reviewed** (0/83 matrix cases, 0/12 Sprint 33 live cases) | `answerDeclaresNotCovered` broken by `【核心知識】`; hardcoded「初中程度」for S4–S6; vocab check bypasses `listStudentDistributableDocumentIds()`; `CAUSAL_EVIDENCE` matches `使`/`故`; 0 live evals on `2026-11-16.1` prompt or `webSupplement` |
| **D** | DBQ (Data-Based Questions) | Rich (4 `examFormat` specs, 5 SVG chart types, CSV/table parser, image text translation, Wikimedia/LOC import) | Unit/mock only (12 test files + `dbq:eval` 8/8 deterministic); **0 Playwright specs** | **0% Calibrated** (0 human-scored DBQ scripts; 80 initial stats unverified; 918 Wikimedia indexes pending HK copyright check) | AI-fabricated primary sources & Gemini cartoons without AI-reconstruction badge; unbudgeted `GET` image generation; `inquirySteps` ephemeral `useState`; `hasKnowledgeCue` false positives; `MAX_VISION_IMAGES=2`; telemetry logged as `"essay-*"` |
| **E** | Historical Essays | Rich (6 HKDSE types, 6 formats, 4-stage scaffold, revision history, PDF export, handwriting OCR) | Unit/mock only (8 test files + `essay:eval` 8/8 deterministic); **0 Playwright specs** (1 textarea height check) | **0% Calibrated** (`grading_calibration_samples=0`; "14 real scripts" absent from repo) | Junior DSE band leak in `applyCalibratedBandGuardrails`; blueprint leakage in deterministic `stageMcq`; unbudgeted `GET` stage-MCQ LLM call; lexical fallback counterargument bypass; `largePasteDetected` dead telemetry |
| **F** | Student Records & Learning Loop | Functional (objective practice & essay tabs, CSV/XLSX/PDF export, mastery/weakness tracking) | Unit tests for exports & learning loop; **0 Playwright specs** for `/records` | Not reviewed | DBQ attempts missing from `/records`; `learning-loop.ts` ignores `question_revision`; `reviewFlag` lost on reload/result; UTC vs HKT date-filter mismatch; mixed `review-due` topic misattribution; `/api/records` leaks unpublished topics |
| **G** | Teacher & Admin Workflows | Broad (question review, golden approval, DBQ/essay managers, materials/OCR, makeup/daily exports) | 44/44 API negative authz; Playwright `review-workbench.spec.ts` (16 tests, 11 conditional skips); **0 specs** for `/admin` or other 6 `/teacher/*` pages | Operational only | `buildGradeMakeupReport()` SQL crash on `creditedDays=[]`; hardcoded `2026-10-19` report paths; dashboards blind to DBQ/Essay/Tutor; corrupted mojibake in `2026-10-19` JSON evidence; monolithic client components |

---

## 4. Junior History Pedagogical Assessment (S1–S3)

### Strengths
- **Curriculum structure:** All 12 EDB junior topics (`src/server/seed/curriculum.ts`, `curriculum-focus.ts`) are accurately mapped with `TOPIC_LEARNING_FOCUS` injected into generation prompts.
- **School-based S1 Topic 1 exclusions:** `src/server/materials/exclusions.ts` excludes Mesopotamia, Yellow/Yangtze River, and Indus Valley civilisations (keeping only Nile/Ancient Egypt). *(Minor inconsistency: `history-lexicon.ts:395-451` still defines terms for those excluded civilisations under `scope: "課題1"`.)*
- **DBQ & Essay scaffolding:** Junior DBQ formats (`junior-quick`: 6m `2+4`, `junior-exam`: 12m `2+4+6`) differentiate S1 (clue extraction/chronology), S2 (comparison/context), and S3 (usefulness/limitation + 6m balanced discussion). Junior essays (`s3-bridge` in `essay-access.ts:36-96`) restrict S1–S3 students to `stage="junior"` prompts and `unpack`/`paragraph` stages only (`outline`/`full` return `403`).
- **Authentic junior time spans:** `defaultTimeSpanForTopics` (`essay-generator.ts:288-314`) maps all 12 junior topics to authentic eras (prehistoric–1997).

### Verified Pedagogical Failures Affecting S1–S3 Students
1. **Conflation of core junior concepts in grading (`src/lib/history-lexicon.ts`):**
   - `舊石器時代` and `新石器時代` both canonicalize to `石器時代` (`:403-408`) → graded **correct** for each other in S1 Topic 1.
   - `古騰堡` and `活字印刷術` both canonicalize to `活字印刷術` (`:585-590`) → inventor accepted for invention.
   - `人權宣言` (1789 French Revolution, S2 Topic 5) and `世界人權宣言` (1948 UN) both canonicalize to `世界人權宣言` (`:1479-1484`).
   - `新界` accepted for treaty name `展拓香港界址專條` (`:783-799`) because `requiresAny` is ignored by `historyAnswersMatch`.
   - `立法局` ↔ `立法會`, `行政局` ↔ `行政會議`, and `東華醫院` (1870) ↔ `東華三院` (1931) (`:1003-1029`) → anachronistic answers accepted in S2 Topic 8 / S3 Topic 12.
2. **DSE Band Leak on Junior Full Essays (`src/server/services/essay-feedback.ts:695, 722-732`):** If `stage === "full"` and `wordCount >= 350` is evaluated for a junior prompt (e.g., teacher preview or `essayMode === "full"`), `applyCalibratedBandGuardrails` coerces `rawBand: null` to `"solid-basic"` (DSE Level 3) and outputs DSE E-grade cap reasons.
3. **Senior DSE Branding on Junior Essay PDF Exports (`src/server/services/essay-export.ts:18-24, 92`):** Always prints the senior DSE title and `ESSAY_FEEDBACK_DISCLAIMER` even for junior student records.
4. **Lack of Grade-Aware AI Tutor Depth (`src/server/services/tutor-depth.ts:129`):** `studentLevel` is never passed to `resolveTutorReplyDepth`; any S1 student typing a >12-character question defaults to `advanced` depth (`450–700` chars).
5. **Bilingual Study Hub (`/study`) Unreachable from Primary Nav (`src/components/AppShell.tsx:104-129`):** Junior students on `/` or `/records` have no top-level link to `/study`; the only student link is buried inside `DbqHubView.tsx:351`.
6. **Chronology question quality risk (`src/server/llm/chronology-stem.ts:33-34`):** `DATED_EVENT` checks years *before* events (`1946年楊慕琦…`) in the stem only — it misses parenthetical years *after* events (`楊慕琦計劃（1946年）`) and never inspects MC options for leaked dates.
7. **Pre-1800 years ignored in essay time-bound checks (`src/server/services/essay-feedback.ts:563-580`):** `detectOutOfRangeYears` regex `18\d{2}|19\d{2}|20[0-2]\d` ignores ancient/early-modern years (e.g., S1–S2 topics).

---

## 5. Senior History and HKDSE Assessment (S4–S6)

### Strengths
- **HKDSE Curriculum Mapping:** `src/server/seed/senior-curriculum.ts` & `senior-curriculum-focus.ts` accurately cover Theme A (`hs-topic-1` HK, `hs-topic-2` China, `hs-topic-3` Japan) and Theme B (`hs-topic-4` Conflicts, `hs-topic-5` Cooperation), omitting school-excluded `0 引言`, `3.2 東南亞`, and `4.3.2 其他主要衝突`. `topicNumber: null` prevents collision with junior topics; topics seed `published: false`.
- **Cross-Stage Overlap Guards:** `src/server/seed/stage-overlap.ts:101-147` (`isMaterialEligibleForCrossStageTopic`) prevents Cold War / World War / EU-integration cross-contamination (`topic-8` removed from sharing).
- **HKDSE Marking Framework Alignment:** Paper 1 DBQ (`senior-dse`: 15m `3+4+8`; `inquiry-multi`: 15m `2+3+4+6`) encodes attitude adjectives, cartoon analogy translation, 50/50 language vs argument split, and nature vs feature. Paper 2 Essay covers all 6 HKDSE question types with explicit cap rules aligned conceptually to A–U bands.

### Verified Pedagogical & HKDSE Validity Gaps
1. **Narrow Excluded-Scope Regex (`src/server/services/essay-similarity.ts:12-15`):** `EXCLUDED_SENIOR_SCOPE_PATTERNS` only checks specific Chinese phrases (e.g., `東南亞的現代化|印尼獨立|越南獨立...`, `以阿衝突|南非種族隔離...`). It does **not** check `0 引言`, English equivalents, or adjacent excluded topics (e.g., `東盟`, `新加坡獨立`, `六日戰爭`).
2. **AI Tutor Hardcoded for Junior Level (`src/server/services/tutor-grounding.ts:2308-2310`):** `TUTOR_LEARNING_LOOP_PROMPT` instructs the model to write「讓初中學生先掌握必要概念或史實」and ask「一條初中程度……的開放式問題」— even when answering S4–S6 HKDSE `challenge`-depth questions!
3. **Fragmentary Textbook Context Window (`src/server/services/tutor-grounding.ts:53, 799-988`):** 3–5 passages × `240` chars = `720–1,200` chars total — often too narrow for multi-causal HKDSE arguments, historiography, or cross-period continuity/change synthesis.
4. **AI-Fabricated Primary Sources Undermine `source-evaluation`:** Presenting AI-authored first-person speeches (`dbq-generator.ts:1227-1243`) and Gemini-generated vintage cartoons (`dbq-cartoon-generator.ts:165-232, 480-585`) with realistic historical provenance labels teaches students to evaluate fake provenance and non-existent cartoonist intent.
5. **Unverified Statistical & Visual Stock:** Per `docs/dbq-self-study.md:56-67`, the initial 80 statistical datasets have **not** all been traced point-by-point to primary sources, and 918 Wikimedia Commons indexes are not yet downloaded or cleared for HK copyright.
6. **Zero Human-Calibrated HKDSE Marking Evidence:** Neither Paper 1 DBQ nor Paper 2 Essay has a human teacher-annotated dataset in the repo (see Sections 7, 8, and 15).
7. **Topic 7 `matchKeyword` duplicate (Junior cross-note):** `topic-7-revolution-early` (`curriculum.ts:513`) and `topic-7-revolution` (`:552`) share identical `"美國革命的內外因素及影響"`.

---

## 6. AI Tutor Quality Assessment

### Assessment Across All 10 Required Dimensions

1. **Query Normalization (`src/server/services/tutor-query.ts:14-50, 134-150`):** Applies 5 English WW1/WW2/Cold War regexes, manual `SIMPLIFIED_TRADITIONAL_PAIRS`, 34 Cantonese→Written Chinese rules, 1-char edit-distance typo tolerance (`findLooseHistoryTerms`), and strips English interrogatives (`who/what/...`) to avoid `"WHO"` false positives. *Gaps:* Hand-curated Simp→Trad map misses unmapped chars; space stripping breaks multi-word English conjunction queries (`"American and French Revolutions"`); only 34 Cantonese patterns before relying on LLM expansion.
2. **Textbook Retrieval (`src/server/services/tutor-grounding.ts:53-55, 635-715, 799-988, 1376-1384, 1498-1556`):** Weighted overlap + length normalization + heading/section/list bonuses; rare 2-char boost; neighbours merged to 240 chars. *Gaps:*
   - **Governance bypass:** `messageUsesTopicVocabulary` (`:1498-1507`) and `messageUsesAnyCourseVocabulary` (`:1538-1556`) call `listTutorCandidateBlocks` (`materials.ts:392-434`) **without** intersecting `listStudentDistributableDocumentIds()` — allowing un-rights-confirmed or unreviewed teacher-edition docs to influence gate passage.
   - **Soft stage separation only:** `sameLevel.score * 2 >= overall.score` lets senior DSE materials leak to junior students (or non-standard class names like `S3A`/`中三甲`).
   - **Small context window:** 720–1,200 chars total.
3. **Evidence Sufficiency (`src/server/services/tutor-answerability.ts:588, 624-671, 710-833`):** Clean `out-of-scope` / `D-needs-clarification` / `A` / `B` / `C1–C3` taxonomy with explicit disclosure rules (`tutor-answerability-prompt.ts:10-75`). *Gaps:* **`CAUSAL_EVIDENCE` (`:588`) matches single chars `使` and `故`** — passages mentioning「大使」「行使」「故宮」falsely satisfy causal evidence sufficiency! Also lacks definition-evidence verification for `"甚麼是 X"`.
4. **Historical Factual Accuracy & Citation Integrity (`src/server/services/tutor-grounding.ts:1656-1689, 1710-1720`, `src/app/api/tutor/chat/route.ts:825, 865-895`):**
   - **HIGH-IMPACT BUG — `answerDeclaresNotCovered` broken by `2026-11-16.1` prompt:** `TUTOR_LEARNING_LOOP_PROMPT` (`tutor-grounding.ts:2308`) requires answers to start with `【核心知識】\n`. However, `answerDeclaresNotCovered` (`:1711`) splits on `/[。！？!?\n]/` and checks only `firstSentence` (`"【核心知識】"`). When the LLM obeys the prompt and writes `"校本教材找不到這部分的內容"` on line 2, the function returns **`false`**, failing to downgrade grounding to `not-covered` and leaving misleading textbook citations attached.
   - **No post-generation verification:** Responses stream directly via SSE with no automated quote checker, date verifier, or page-number hallucination detector.
5. **Causal Reasoning & Controversial Interpretations (`src/server/services/tutor-grounding.ts:2335-2382`, `tutor-web-allowlist.ts:39-67`):** `TUTOR_ANALYSIS_DIMENSIONS` (7 lenses), `advanced` (≥2 dimensions + tension), and `challenge` (≥2 interpretations, judgement criteria, conditional `"若…則…"`, forbid ungrounded historian names) are well designed; web allowlist blocks Wikipedia/forums/social media and separates `webSources` from textbook `sources`. *Gap:* Purely prompt-instructed; **0 live LLM evaluations** of multiperspectivity or `webSupplement`.
6. **Cross-Topic Retrieval (`src/server/services/tutor-grounding.ts:1005-1044, 1577-1623`):** Adds up to 2 supporting topics, round-robins hits, blocks cross-topic chunk merging, injects `【比較課題證據分配】`. *Gaps:* Skips `group.scope === "高中"` terms without explicit `topicId` (`:1597`); ignores `studentLevel`; 3–5 passages split across 3 topics yields only 1–2 short excerpts each.
7. **Follow-Up Consistency (`src/app/api/tutor/chat/route.ts:431, 448-484, 643-664`, `tutor.ts:175-241`):** Loads 20 messages, strips off-topic/unanswered turns, inherits `replyDepth` on short follow-ups, guards topic switching with `EXPLICIT_TOPIC_OVERRIDE_SCORE = 16`. *Gaps:* `groundingContext` uses only the last 2 **user** messages (ignores **assistant** replies, breaking `"你講的第二點點解？"`); clarify and evidence-check turns are not persisted to `tutor_messages`.
8. **Prompt Injection & Anti-Ghostwriting (`src/server/services/tutor-practice-context.ts:141-185`, `tutor-grounding.ts:2291-2305, 2531, 2564`):** Practice context strictly strips answers/rubrics/excerpts and returns uniform 404s; quota enforces 15/day HK time + `reserveAiOperation`. *Gaps:* Zero pre-LLM deterministic injection detection, zero XML escaping on `passage.promptText` (can break `</教材>` boundary), zero post-LLM ghostwriting check; `TUTOR_HOMEWORK_GUARD_DEEP` allows `2,000`-token "demonstration frameworks" that could drift into essay drafts without live red-teaming.
9. **Student Learning Scaffolding (`src/server/services/tutor-grounding.ts:2307-2318`, `src/lib/tutor-response-format.ts:7-66`):** `【核心知識】` + analysis + `【自我檢查題】` + ungraded formative feedback is pedagogically sound in concept. *Gaps:* Hardcoded「初中學生」/「初中程度」for all grades; `studentLevel` omitted from `resolveTutorReplyDepth` & `buildTutorSystemPrompt`; `extractSingleLineSection` silently fails on multi-line/bulleted core knowledge.
10. **AI Tutor Evaluation Evidence (4-Tier Separation):**

| Tier | Evidence Present | Scope & Limitations |
| --- | --- | --- |
| **Deterministic (0 LLM calls)** | 37 tutor test files / 1,018 tests (Sprint 35); `tutor:simulate-dse` 16/16 pass (executed this audit) | Tests routing, gates, answerability, depth, SSRF/allowlist, practice-context stripping. Cannot prove LLM accuracy or pedagogy. |
| **Mock Self-Test (0 LLM calls)** | `scripts/tutor-live-eval.ts --apply --self-test` 12/12 pass | Validates eval harness, budget brake, journaling, resume only. |
| **Real LLM Provider** | Sprint 33 (`2026-11-07`): 12 synthetic cases on `deepseek-flash` (US$0.012599, prompt **`2026-11-07.2`**); ad-hoc 16-turn sim (`2026-11-11`) | **Stale:** **0 live calls** on current prompt **`2026-11-16.1`** or `2026-12-03` DSE updates. Round 2 (`expandTutorQuery` + `webSupplement` + adversarial injection/ghostwriting) **never authorized/run**. |
| **Human Teacher Review** | Export CLI (`tutor:export-review-packet`) & 15-item 0–4 rubric exist | **0% Complete:** **0/83** matrix cases and **0/12** Sprint 33 live cases reviewed. Unresolved `73 vs 83` matrix count discrepancy (`docs/sprint-28-ai-tutor-audit-2026-11-07.md:31`). |

---

## 7. DBQ Assessment

### Strengths
- **Clear stage & format contracts (`src/lib/dbq-types.ts:102-160`):** `junior-quick` (6m), `junior-exam` (12m), `senior-dse` (15m), `inquiry-multi` (15m, 4 sources + 4 `inquirySteps`).
- **Dual-track publisher isolation:** `dbq_reference_samples` stays strictly server-side; student APIs strip `markingPoints`, `structuredMarkingPoints`, `levelRubric`, `commonPitfalls`, and `rubricNotes`.
- **Visual display & chart integrity (`src/lib/dbq-source-display.ts:144-213`, `src/lib/dbq-table-parser.ts:95-141`, `DbqSourceChart.tsx`):** Hides `content`/`imageAlt` when visual/chart renders; rejects mixed units; `computeNiceAxisTicks()` fixes decimal/large-value tick glitches (commit `a7595a5`).
- **Image text translation (`src/server/services/dbq-generator.ts:1032-1034, 1236, 1649-1688, 2127-2167`):** Combines 60 curated translations with Vision LLM rule `3b` + `backfillMissingImageTextTranslations()` at temperature `0.1`, displayed below the image and in the lightbox.
- **Web source safety (`src/server/services/dbq-web-sources.ts:44-160, 270-446`):** HTTPS allowlist (`loc.gov`, `wikimedia.org`), SSRF check, 5 MB limit, non-free license filter, `verifiedForStudents = false` by default.
- **AI media review (`src/server/services/dbq-media-ai-review.ts:138-140, 381-394`):** Explicitly warns Vision AI cannot prove authenticity/provenance/copyright; forces `reject` on negative flags.

### Verified Defects & Pedagogical Risks
1. **AI-fabricated primary sources & synthetic cartoons (`dbq-generator.ts:1227-1243`, `dbq-cartoon-generator.ts:165-232, 480-585, 610-656`):** When library media is absent (or `/tmp` assets vanish on restart), the LLM composes first-person `speech`/`dialogue` excerpts and Gemini draws synthetic "vintage newspaper ink-line" cartoons labeled with historical provenance (e.g., `1950 年代香港報章漫畫`), with **no visible AI-reconstruction badge**.
2. **Unbudgeted `GET` image generation (`src/app/api/dbq/prompts/[promptId]/route.ts:31-42`, `src/app/api/dbq/assets/[assetId]/route.ts:43-45`):** Triggers paid Gemini image generation on student `GET` requests, bypassing `reserveAiOperation()`.
3. **Ephemeral `inquirySteps` (`src/components/DbqWorkbenchView.tsx:46, 325-343`):** 4-step inquiry notes are kept only in React `useState` — never saved in `persistDraft` and never sent to AI feedback.
4. **Weak deterministic fallback `hasKnowledgeCue` (`src/server/services/dbq-feedback.ts:242-395`, `:254`):** Matches generic connectives `因為|由於|因此|影響|然而`, letting source-only answers bypass the personal-knowledge cap in fallback/mock mode. Bigram matching uses only 20 synonym groups and has **no factual error detection**.
5. **Post-V1 `referencePoints` exposure (`src/components/DbqWorkbenchView.tsx:629-639`):** Displays `sub.markingPoints` after V1 submission, allowing students to copy/paraphrase them into V2 without independent retrieval.
6. **`MAX_VISION_IMAGES = 2` (`src/server/services/dbq-media-helper.ts:6`):** Silently drops images 3–4 on 4-source `inquiry-multi` DBQs during both Vision generation and Vision grading.
7. **Misattributed LLM telemetry (`dbq-generator.ts:2106, 2170`, `dbq-feedback.ts:1203, 1228, 1250`, `dbq-media-ai-review.ts:361, 466`):** Logs DBQ calls with `requestType: "essay-generation"` / `"essay-feedback"`, distorting cost/usage reporting.
8. **Zero human teacher-annotated DBQ marking calibration:** `scripts/dbq-golden-eval.ts` tests 8 synthetic mock-mode cases (`D1`–`D8`). No real-provider eval and no human-scored DBQ script dataset exist.

---

## 8. Essay Assessment

### Strengths
- **All 6 HKDSE question types & 6 formats (`src/lib/essay-types.ts:19-35, 79-175, 378-420`):** `factor-weighing`, `extent-evaluation`, `watershed`, `role-weighing`, `event-significance`, `comparison`; formats `standard`, `direct-discussion`, `two-part` (senior 25m) and `junior-short` (6m), `junior-structured` (8m), `empathy-writing` (8m). `compatibleEssayQuestionFormats` prevents contradictory pairings.
- **4-stage scaffolded writing workflow:** `unpack` → `outline` → `paragraph` → `full` (plus 45-min timed and `?mode=direct`), with bigram deduplication in `buildFullEssayDraftFromStages` (`src/lib/essay-stage-transfer.ts:127-307`).
- **Revision history & portfolio export:** Versioned snapshots (`V1`, `V2`...), word-count deltas, revision task checklists, and `revisionComparisonNote` (`EssayWorkbenchView.tsx:1626-1824`).
- **Calibrated cap logic design:** `applyCalibratedBandGuardrails` encodes 5-band DSE mapping, 350-char minimum, single-sided comparison cap, watershed continuity cap, dual-superlative cap, regional-scope cap, and prompt-injection cap.

### Verified Defects & Pedagogical Risks
1. **Junior Full-Essay DSE Band Leak (`src/server/services/essay-feedback.ts:695, 722-732`):** Line 695 converts `rawBand: null` → `"solid-basic"` (Level 3). Line 723 only restores `null` for junior if `wordCount < 350`. When `stage === "full"` and `wordCount >= 350` outside the `s3-bridge` route strip (`feedback/route.ts:90-93`), junior essays receive senior DSE bands and E-grade cap reasons.
2. **Deterministic Stage MCQ Blueprint Leakage (`src/server/services/essay-stage-mcq.ts:44-295`):** Contrary to `docs/dse-essay-self-study.md:57` (which claims `stageMcq` never exposes `blueprint`), `buildDeterministicStageMcqPack` embeds `prompt.blueprint.factorCategories.targetExamples` and `otherExamples` directly into student-visible MCQ options (`label` / `insertText`).
3. **Unbudgeted `GET` stage-MCQ LLM call (`src/app/api/essay/prompts/[promptId]/stage-mcq/route.ts:40-41`):** Calls `getOrGenerateEssayStageMcq()` without `reserveAiOperation()`.
4. **Over-scaffolding & dead plagiarism/copy telemetry:** Auto-fill MCQs + vocab toolbox + Stage 1–3→4 auto-assembly can obscure independent writing ability, while `largePasteDetected` (`essay-types.ts:624`, `EssayWorkbenchView.tsx:445`) is recorded but **never read, displayed, or passed to feedback/analytics**.
5. **Lexical fallback counterargument bypass (`src/server/services/essay-feedback.ts:857-863`):** `hasComparisonMarkers` / `hasOtherFactorsCue` match bare connectives (`然而|不過|除此之外|相比之下`), allowing superficial juxtaposition to bypass the "no comparison" cap in fallback/mock mode.
6. **Limited factual error detection:** Beyond 4 short snippets (240 chars each) from `collectEssayGroundingSources` (`:613-681`), `detectOutOfRangeYears` (`:563-580`, ignores pre-1800 years), and 3 hardcoded duplicate-translation rules (`detectSynonymConfusionWarnings`, `:583-607`), there is no systematic factual verifier.
7. **Essay Export Branding (`src/server/services/essay-export.ts:18-24, 92`):** Always prints the senior DSE header/disclaimer on junior exports.

### Section 5 Requirement — AI Assessment Validation (DBQ & Essay)

| Evidence Layer | DBQ Status | Essay Status | Notes |
| --- | --- | --- | --- |
| **Deterministic Tests** | 8/8 (`scripts/dbq-golden-eval.ts`) | 8/8 (`scripts/essay-golden-eval.ts`) | Verifies hand-coded cap rules & regexes only |
| **Mock Model Tests** | Yes (`LLM_PROVIDER=mock`) | Yes (`LLM_PROVIDER=mock`) | Developer-authored synthetic answers designed to match regexes |
| **Real Provider Evaluations** | **NO** | **NO** | Neither eval script supports live LLM benchmark runs; no accuracy, latency, schema-failure, or inter-run variance metrics |
| **Human Teacher Assessments** | **NO** (`0` scripts) | **NO** (`0` scripts) | `grading_calibration_samples = 0`. `docs/teacher-review/human-vs-machine-calibration-2026-10.json` covers only 5 objective MC/fill Qs (`reviewedCount: 0`, `calibrationStatus: "unmeasured"`, `accuracyClaim: null`). |

> **Important Note on "14 份真實樣卷":** Comments in `src/lib/essay-types.ts:8`, `src/server/services/essay-feedback.ts:4`, and `scripts/essay-golden-eval.ts:4` cite 2026-DSE marking schemes and "14 real sample scripts". Those 14 scripts and any human-vs-AI score comparison logs are **absent from the repository**. Consequently, **no claim of marking validity, score agreement (MAE/RMSE/QWK), per-type accuracy, factual error precision/recall, false-positive/false-negative feedback rates, or cross-ability consistency can be made.**

---

## 9. Question-Bank Accuracy Assessment

### Key Governance & Accuracy Findings
1. **Unreviewed AI questions auto-published to students (`src/server/config.ts:893`, `src/server/services/question-service.ts:750-759, 1169-1190`):** `AUTO_PUBLISH_VALIDATED_QUESTIONS` defaults to `true`. Any generated question passing automated checks (`outcome === "pass"`) is immediately published without teacher review.
2. **Student-triggered top-up silently persists & auto-publishes (`src/server/services/practice-service.ts:696-706, 857-868`):** Unlike `generateForSections` (`:417`, passes `persist: false`), adaptive mode and bank `topUpWithGeneration` omit `persist: false`. Because `question-service.ts:294` defaults `persist` to `true`, student traffic permanently writes unreviewed AI questions into the shared bank.
3. **Legacy unverified published questions (`question-service.ts:825-839`):** Doc comments cite 788 legacy published questions lacking any validation record; `practice-service.ts` filters only on `status === "published"`, `!teacherConfirmationRequired`, and `checkQuestionDeliverable`.
4. **Placeholder / answer-only explanations served by default (`config.ts:127-134, 897`, `practice-service.ts:74-88`):** `EXPLANATION_HOLD_POLICY` defaults to `"off"` (comment cites 1,875 bank questions with placeholder or answer-only explanations).
5. **Metadata & Teacher Review Deficit (`data/app.db` & `docs/release-gate-2026-11-18T00-13-14-657Z.md`):** **1,917 / 3,282 (58.4%)** published questions have blank `skill` metadata; **0 / 3,282** have per-question teacher adjudication (all owner-batch only).
6. **Permissive Paraphrase & Unverified-Name Safeguards (`src/server/llm/question-quality.ts:212-218`, `src/server/llm/validation.ts:174-205, 499-534, 836-850`):** `PARAPHRASE_MIN_COVERAGE` was lowered from `0.6` to `0.45` even though pilot telemetry showed fabricated options scored `0.41–0.64`. `findUnverifiedNames` and `recoverExcerpt` emit `warning` only and do **not** block auto-publish.
7. **Version Integrity Drift:**
   - `listPublishedAttemptsForLearner` (`src/server/repositories/practice.ts:681-720`) joins `attempts` to `questions` without checking `a.question_revision = q.revision` (or `q.teacher_confirmation_required = 0`). After a teacher fixes an answer key (rev 1 → rev 2), stale rev-1 results still drive mastery/weakness/review queues.
   - `collectQuestionsFromWrongAttempts` (`practice-service.ts:318-357`) re-serves the frozen **rev-1 snapshot** from `attempt.sessionId` rather than the updated bank question.
   - `npm run golden:eval` **FAILS 14 / 15** approved objective fixtures (`FIXTURE_STALE`).
8. **Multi-blank overloading (`src/server/services/grading.ts:195-199, 227-247`):** `/` means OR in `gradeAnswer` and AND in `gradeSubmittedAnswer`; line 242–244 does not clear `question.acceptedAnswers` per blank (mitigated for new Qs by `checkQuestionServable:95`, but active in `gradeSubmittedAnswer`).
9. **Option quality warnings non-blocking (`src/server/quality/option-quality.ts:336-360`):** While length-neutrality checks are strong, `option-form-mismatch` and `option-absolutist-distractor` only emit warnings.

### Explicitly Identified: Technically Valid in Code, Historically or Pedagogically Misleading

| Feature / Location | Technical Behavior | Why It Misleads Students / Teachers |
| --- | --- | --- |
| `history-lexicon.ts:403-408` | Maps `舊石器時代` & `新石器時代` → `石器時代` | Grades `舊石器時代` correct when the answer is `新石器時代` (erases key S1 distinction) |
| `history-lexicon.ts:585-590` | Maps `古騰堡` → `活字印刷術` | Grades a person correct when an invention is asked (and vice versa) |
| `history-lexicon.ts:1479-1484` | Maps `人權宣言` → `世界人權宣言` | Conflates 1789 French Revolution declaration with 1948 UN declaration |
| `history-lexicon.ts:783-799` | Ignores `requiresAny` in `historyAnswersMatch` | Grades bare `"新界"` correct for treaty name `展拓香港界址專條` |
| `history-lexicon.ts:1003-1029` | Maps `立法局`↔`立法會`, `行政局`↔`行政會議`, `東華醫院`↔`東華三院` | Grades anachronistic pre-/post-1997 or pre-/post-1931 HK institutions correct |
| `grading.ts:154-184` (`isNearMiss`) | Flags any 1-char edit (len ≥ 3) as `uncertain: true` | Treats wrong years (`1918年` vs `1914年`, `1945年` vs `1949年`) as "typos" and excludes them from `incorrectQuestions` |
| `tutor-answerability.ts:588` (`CAUSAL_EVIDENCE`) | Matches single chars `使` and `故` | Treats「大使」「行使」「故宮」as proof of causal evidence sufficiency |
| `dbq-feedback.ts:254` (`hasKnowledgeCue`) | Matches `因為\|由於\|因此\|影響\|然而` | Lets source-only answers pass the "personal historical knowledge" check in fallback mode |
| `dbq-generator.ts:1227-1243`, `dbq-cartoon-generator.ts:165-232` | Generates realistic speeches & vintage cartoons with historical `provenance` | Presents synthetic AI artifacts as real primary sources for HKDSE `source-evaluation` |
| `essay-feedback.ts:857-863` | Lexical regex for `hasComparisonMarkers` | Lets superficial transitions (`然而`, `除此之外`) bypass the "no comparison" cap in fallback mode |

---

## 10. Student UX Assessment

### Strengths
- Active practice focus mode (`AppShell.tsx:159`) hides nav chrome on `/practice/[sessionId]`; `PracticeRunner.tsx:142-151` warns on unload and recovers dropped responses (`refreshRecordedAnswer()`).
- Role/grade-aware defaults across `/`, `/advanced`, and `/study`; `localStorage` guarded in `try/catch` for private browsing.

### Identified UX & Data Consistency Issues
1. **`/study` missing from student nav (`AppShell.tsx:104-129`):** Only reachable via `DbqHubView.tsx:351` (plus a teacher QR preset).
2. **DBQ attempts missing from `/records` (`StudentRecords.tsx:207-226`):** Shows objective practice and essay records only; no DBQ history tab.
3. **Degraded `SkillProgressCard`:** Displays skills despite **1,917 / 3,282 (58.4%)** published questions lacking `skill` metadata.
4. **Lost `reviewFlag` on reload / result (`practice-service.ts:956, 1102`):** `buildFeedback()` omits the 5th arg (`attempt.uncertain ? "uncertain-answer" : null`), so `"uncertain-answer"` disappears after page refresh.
5. **Divergent progress definitions:** `getLearnerProgress` (`repositories/learners.ts:26-56`) counts all attempts including ephemeral/draft/repeated; `learning-loop.ts:192-215` counts latest attempts on published bank Qs only (excluding `uncertain`); `listPublishedQuestionsForProgress` (`repositories/practice.ts:723-730`) includes `tcr=1` and undeliverable Qs in the denominator, blocking 100% completion.
6. **UTC vs HKT (UTC+8) date-filter mismatch (`repositories/practice.ts:518-524` vs `records-export.ts:58-69`):** Practices between `00:00`–`07:59` HKT are filtered under the previous UTC day.
7. **Mixed `review-due` topic misattribution (`practice-service.ts:645`):** Attributes all questions in a mixed session to `dueQuestions[0].topicId`.
8. **Silent error swallowing (`StudyHubView.tsx:85-88`):** Catches `/api/study/overview` errors with no error message or retry button.
9. **Missing focus mode on DBQ/Essay workbenches:** `AppShell.tsx:159` does not protect `/dbq/[promptId]` or `/essay/[promptId]`.
10. **Redundant bootstrap fetches (`AppShell.tsx:52-61`):** Refetches `/api/health` + `/api/auth/session` on every navigation, duplicated by child views.
11. **`/account` hidden on mobile (`AppShell.tsx:131-137`):** Placed in `staffNavItems` with `optional: true`.

---

## 11. Teacher Workflow Assessment

### Strengths
- Every active page under `src/app/teacher/**` calls `guardTeacherPage(...)`; every active page under `src/app/admin/**` calls `guardAdminPage(...)`.
- `HISTORY_REVIEWER_EMAILS` (`src/server/services/golden-approval.ts:241-251`) cleanly separates subject-matter approval from platform `admin`/`teacher` roles, and invalidates stale approvals on revision/fingerprint drift.
- `matchReportToDatabase()` (`src/server/services/review-queue.ts:84-101`) fails closed when report IDs do not match the connected DB.
- Question reports (`src/server/services/question-report-service.ts`) capture `revision`, `fingerprint`, and `attemptId` without auto-disabling live questions.

### Verified Bugs & Operational Gaps
1. **SQL syntax crash on empty `creditedDays` (`src/server/services/grade-makeup-report.ts:130-185`):** When `query.creditedDays` is `[]` (holiday week or Monday morning before any school days), `creditColumns` is `""`, leaving a trailing comma after `AS lastWeekAnswered,` (`:177-180`) before `FROM roster_students r`. Also `dayColumn(day)` (`:119-121`) interpolates `day` into SQL column aliases without validating `YYYY-MM-DD`.
2. **Hardcoded stale `2026-10-19` report paths:**
   - `src/server/services/review-queue.ts:154-156, 230-232` (`servability-remediation-2026-10-19.json`, `review-priority-manifest-2026-10-19.json`).
   - `src/server/services/golden-approval.ts:127` (`golden-candidates-2026-10-19.json`).
   - `src/server/quality/release-gate.ts:48-76` (`release-evidence-2026-10-19.json` covering only 91 test files vs 206 now; `deployment-evidence-2026-10-19.json` from commit `85b3943` / rev `00055-s9c`). No staleness check — release gate reported `tests: PASS` and `deployment: PASS` on `2026-11-18` using month-old evidence!
3. **Release gate blind to major subsystems:** `src/server/quality/release-gate.ts` evaluates **only MC/Fill objective questions** and materials — 0 gates for DBQ, Essay, AI Tutor, Study Hub, Handwriting OCR, or Playwright UI tests.
4. **Corrupted UTF-8 mojibake in historical evidence JSONs:** `docs/deployment-evidence-2026-10-19.json` contains `?????` corruption across `deployedWith`, `commitSubject`, `notes[8..14]`, and all 6 `unverified` items; `docs/release-evidence-2026-10-19.json` has mojibake in `commands[0].note`.
5. **Blind dashboards & missing quick links:** `TeacherQuestionOverview` (`teacher-overview.ts:19-39`) and `PlatformOverview` (`admin-dashboard.ts:53-86`) report **zero** DBQ, Essay, or AI Tutor metrics. `TeacherDashboard.tsx:11-19` omits `/teacher/review`; `AdminDashboard.tsx:22-29` omits `/teacher/dbq`, `/teacher/essays`, `/teacher/review`, and `/teacher/tutor`.
6. **Stale golden dataset note:** `docs/teacher-review/golden-questions.v2.json:18` still reads `"本版本刻意沒有任何 approved fixture"` despite containing 15 approved fixtures.

---

## 12. Security and Privacy Assessment

### Verified Protections (Solid Engineering Baseline)
- **Authentication & Sessions:** Google OAuth 2.0 Authorization Code + PKCE (`S256`), requires `email_verified === true` (`google.ts:198`); HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie with `timingSafeEqual` (`session.ts:44-49, 134`); fails closed in prod if `AUTH_SECRET` < minimum length (`session.ts:68-73`); `revalidateSessionUser()` runs on every request (`session.ts:141`, `role.ts:142-157`) for immediate downgrade.
- **Authorization:** All 80 API routes inspected; all 44 `/api/admin/**` and `/api/teacher/**` routes verified in `tests/authz-negative.test.ts`; production demo mode fails closed (`guards.ts:179-185, 336-341`); `x-admin-token` uses SHA-256 + `timingSafeEqual`.
- **Headers & Exports:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (`next.config.ts:124-131`); `Cache-Control: private, no-store` + `Vary: Cookie` (`http.ts:43-47`); CSV formula escaping (`practice-records.ts:304-312`); XLSX `t="inlineStr"` (`office.ts:101, 115`).
- **Path Traversal & SSRF:** Strict root confinement in `material-files.ts:96-101` and `local.ts:29-44`; HTTPS-only suffix-boundary allowlists, IPv4/IPv6 private/metadata blocking, max 3 redirect hops with per-hop validation in `tutor-web-allowlist.ts`, `tutor-web-supplement.ts`, `dbq-web-sources.ts`.
- **DOM XSS Check:** Only 3 matches for `dangerouslySetInnerHTML`/`innerHTML` across `src/`: `layout.tsx:119` (static watchdog script), `browser-support.ts:184` (clears `detail.innerHTML = ''`), `html-to-blocks.ts:58` (server-side `node-html-parser` extraction stripped via `stripHtml`).

### Verified Security & Privacy Gaps
1. **Unbudgeted paid AI/image calls on student `GET` endpoints (P1):** `GET /api/dbq/prompts/[promptId]` (`:31-42`), `GET /api/dbq/assets/[assetId]` (`:43-45`), and `GET /api/essay/prompts/[promptId]/stage-mcq` (`:40-41`) trigger Gemini image or text LLM calls bypassing `reserveAiOperation()`.
2. **`AUTH_SCHOOL_DOMAINS` not enforced in OAuth callback (P2):** `isSchoolDomain()` (`src/server/auth/role.ts:48-52`) is exported but never called anywhere in `src/`. If roster enforcement is ever disabled or set to fail-open, any personal `@gmail.com` account can log in and spend AI budget (`src/app/api/auth/google/callback/route.ts:47-74`).
3. **Unpublished topic metadata exposed (P2):** `GET /api/topics` (`route.ts:8-15`, defaults `publishedOnly=false`), `GET /api/topics/[topicId]` (`route.ts:8-19`, never checks `topic.published`), and `GET /api/records` (`route.ts:24-32`, filters only `level !== 0`) leak unpublished topic titles/section trees/counts. *(Unpublished questions themselves remain protected.)*
4. **`X-Forwarded-Host` trusted when `AUTH_PUBLIC_ORIGIN` unset (P2):** `resolvePublicOrigin()` (`src/server/auth/google.ts:50-66`) trusts `X-Forwarded-Host`, and `cloudbuild.yaml` does not set `AUTH_PUBLIC_ORIGIN` or `AUTH_REDIRECT_URI` (error redirects build `Location` from it).
5. **Upload magic-byte validation falls back to untrusted MIME/extension (P2):** `api/teacher/dbq/assets/route.ts:13-43`, `api/teacher/dbq/media/import-docx/route.ts:37-69`, and `src/server/services/handwriting-ocr.ts:42-76` fall back to `file.type` / `file.name` when magic bytes fail; `importPublicDomainImageToDbqAsset` (`dbq-web-sources.ts:681-689`) lacks magic-byte checking.
6. **DOCX/ZIP decompression bomb risk (P2):** `api/teacher/dbq/media/import-docx/route.ts:114-141, 191-195` caps only the compressed `.docx` (`15 MB`); `mammoth`/`JSZip`/`entry.async("nodebuffer")` decompress into RAM before checking `imgBytes.byteLength > MAX_IMAGE_BYTES`.
7. **Unbounded retention of student PII & third-party flows (P2):** `runMaintenance()` (`src/server/services/maintenance.ts:34-49`) purges only `ai_operations` (30d) and orphan DBQ assets. `roster_students` (email, Chinese name, class, student number), `tutor_messages`, `practice_sessions`, `essay_attempts`, and `dbq_attempts` accumulate indefinitely in SQLite and GCS backups with no academic-year purge or erasure endpoint. Third-party flows (student queries up to 200 chars → Brave/DeepSeek when `not-covered`; in-memory handwriting photos → Vertex AI Gemini) require school privacy notice alignment (PDPO).
8. **Minor cross-student IDOR on `GET /api/dbq/assets/[assetId]` (P3):** Checks `prompt.status === "published"` (`:29-40`) but not `prompt.createdBy === "student:" + actor.learnerId` for student-generated private prompts.
9. **No CSP header (P3):** Explicitly omitted in `next.config.ts:119-121`.
10. **No explicit CSRF `Origin`/`Sec-Fetch-Site` check (P3):** Relies solely on `SameSite=Lax`.
11. **Essay `POST`/`PATCH` routes parse JSON before auth (P3):** `api/essay/attempts/[attemptId]/route.ts:39-40`, `.../feedback/route.ts:32-33`, and `api/essay/generate/route.ts:33-34` return `400` Zod errors to unauthenticated callers instead of `401`.
12. **DNS rebinding TOCTOU (P3):** `tutor-web-supplement.ts:408-412` and `dbq-web-sources.ts:133-139` resolve DNS before `fetch()` without IP pinning (mitigated by strict allowlists).
13. **Cookie/Auth minor edges (P3):** `sessionCookieOptions.maxAge` evaluated once at module load (`session.ts:148-154`); `sign-out/route.ts:10-12` omits cookie attributes when clearing; `school-domain` staff policy (`role.ts:97-99`, currently **disabled** via `allowlist` in `cloudbuild.yaml`) would elevate any non-`^s\d+$` mailbox on `pochiu.edu.hk` to teacher.

---

## 13. Production Reliability Assessment

1. **Cloud Run Rollout Split-Brain & Unconditional GCS Backup Overwrite (P1):**
   - `cloudbuild.yaml:59-72` sets `_MAX_INSTANCES=1`, `_MIN_INSTANCES=0`. During revision rollouts, Cloud Run runs the new instance concurrently before sending `SIGTERM` to the old instance.
   - If the new instance executes `restoreOnStartup()` (`src/server/db/backup.ts:384-421`) before the old instance's `SIGTERM` shutdown backup (`:515-528`), the new instance starts with a stale DB. When it later calls `uploadBackup()` (`:259-290`), it performs an unconditional overwrite (`POST .../o?uploadType=media&name=...`) without GCS `ifGenerationMatch`, silently erasing student records written during the gap.
   - *Mitigation already present:* `backupNow()` refuses to overwrite cloud backups if `restore === "failed"` (`backup.ts:346-352`).
2. **Event-Loop Blocking & 1 GiB `tmpfs` OOM Risk (P1):**
   - `snapshotDatabase()` (`backup.ts:329-334`) runs `VACUUM INTO` synchronously; `uploadBackup()` (`:267-270`) runs `fs.readFileSync` + `gzipSync` synchronously on the main event loop. Because `/tmp` is RAM-backed `tmpfs` inside a `1 GiB` container, holding `app.db` + WAL + snapshot + raw `Buffer` + gzip output simultaneously blocks requests and risks OOM as the DB grows (~31–34 MB today).
3. **Ephemeral Uploaded Admin Materials (P2):**
   - `MirroredLocalStorageProvider.save` (`src/server/storage/index.ts:94-114`) mirrors only DBQ asset filenames (`extractDbqAssetFileName`). Materials uploaded via `POST /api/admin/materials` stay in `/tmp/data/uploads` and vanish on scale-to-zero or redeploy, breaking later re-OCR (`POST /api/admin/materials/[documentId]/ocr`).
4. **Scale-to-Zero Cold Starts (`cloudbuild.yaml:60-71`):**
   - Comments document 12–26 cold starts/day restoring ~34 MB from GCS, causing occasional `429 no available instance` (`Load failed` on mobile). Mitigated by `--cpu-boost` and 5s gzipped backup waits; class-time bursts warrant `_MIN_INSTANCES=1` or scheduled `/api/health` warm-ups.

---

## 14. Prioritized Findings (P0–P3)

### P0 — Must Resolve Before Supervised Student Use

#### P0-1: Shared History Lexicon Grades Historically Wrong Answers as Correct
- **Exact File & Function:** `src/lib/history-lexicon.ts` (`HISTORY_TERM_GROUPS`: L403–408, L585–590, L783–799, L1003–1029, L1479–1484; `historyAnswersMatch`: L2099–2115), called by `src/server/services/grading.ts:212-217` (`gradeAnswer`).
- **Evidence & Reproducible Scenario:**
  - Fill-in-the-blank answer `新石器時代` → student submits `舊石器時代` → both canonicalize to `石器時代` → graded **correct**.
  - Expected `活字印刷術` → student submits `古騰堡` → graded **correct**.
  - Expected 1789 `人權宣言` → student submits 1948 `世界人權宣言` → graded **correct**.
  - Expected `展拓香港界址專條` → student submits `新界` (`requiresAny` ignored) → graded **correct**.
  - Expected `立法局` / `東華醫院` → student submits `立法會` / `東華三院` → graded **correct**.
- **Student / Teacher Impact:** Directly reinforces historical misconceptions and anachronisms across S1–S3 and S4–S6, corrupting mastery scores and teacher reports.
- **Severity & Rationale:** **P0** — Core assessment validity failure: false-positive grading of factually wrong answers.
- **Recommended Correction:** Decouple grading synonym equivalence from AI Tutor retrieval expansion (`gradingAliases` vs `retrievalAliases`), split conflated terms into distinct canonical concepts, and enforce `requiresAny` in `historyAnswersMatch`.
- **Required Regression Test:** Unit test matrix in `tests/grading.test.ts` asserting `isCorrect === false` for every conflated pair listed above (while preserving valid spelling/translation synonyms like `路德宗`/`信義宗`).
- **Human Teacher Approval Necessary:** **Yes** — History teachers must sign off on acceptable vs unacceptable synonym pairs per topic.

#### P0-2: Unreviewed AI Questions Auto-Published & Student Top-Up Persists to Shared Bank
- **Exact File & Function:** `src/server/config.ts:893` (`AUTO_PUBLISH_VALIDATED_QUESTIONS`); `src/server/services/question-service.ts:294, 750-759, 1169-1190` (`recordAutoValidationAndPublish`); `src/server/services/practice-service.ts:696-706, 857-868` (`topUpWithGeneration` & adaptive mode).
- **Evidence & Reproducible Scenario:** Default config sets `autoPublishValidatedQuestions = true`. Student adaptive/bank top-up invokes `generateQuestions(...)` without `persist: false`, permanently inserting and auto-publishing unreviewed AI questions passing `PARAPHRASE_MIN_COVERAGE = 0.45` and warning-only `findUnverifiedNames` into `questions`.
- **Student / Teacher Impact:** Unverified or subtly inaccurate AI questions (plus placeholder explanations with `EXPLANATION_HOLD_POLICY="off"`) reach students permanently with zero teacher sign-off.
- **Severity & Rationale:** **P0** — Violates teacher verifiability and historical accuracy governance for supervised student use.
- **Recommended Correction:** Pass `persist: false` in `practice-service.ts:696-706, 857-868`; default `AUTO_PUBLISH_VALIDATED_QUESTIONS=false` in production (or quarantine unreviewed AI items in draft / clearly badge live ephemeral practice items as "AI 即時練習題（未經教師審核）"); promote `findUnverifiedNames` and low paraphrase coverage to block auto-publish.
- **Required Regression Test:** Integration test verifying student-triggered top-up does not increase `questions` row count and verifying `AUTO_PUBLISH_VALIDATED_QUESTIONS=false` keeps generated questions in `draft`.
- **Human Teacher Approval Necessary:** **Yes** — School department policy decision on whether ephemeral AI MCQs are permitted for self-study vs teacher-approved bank only.

#### P0-3: Wrong Historical Years Classified as `uncertain-answer` (Typo) Instead of Incorrect
- **Exact File & Function:** `src/server/services/grading.ts:154-184` (`isNearMiss`); `src/server/services/practice-service.ts:956, 1032, 1102`; `src/server/services/learning-loop.ts:201-208, 233-239`.
- **Evidence & Reproducible Scenario:** Reference answer `"1914年"` vs student `"1918年"` (or `"1949年"` vs `"1945年"`, length 5, 1 char diff) triggers `isNearMiss() === true`, saving `uncertain: true`. `learning-loop.ts` excludes `uncertain` from `incorrectQuestions`, and `getPracticeView`/`getPracticeResult` drop `reviewFlag` on reload.
- **Student / Teacher Impact:** Chronological/factual errors are disguised as typos and hidden from weakness tracking and wrong-question review.
- **Severity & Rationale:** **P0** — Directly undermines History assessment validity for dates and chronology.
- **Recommended Correction:** Exempt strings containing differing digits/years (`/\d/`) from `isNearMiss()`, and pass `attempt.uncertain ? "uncertain-answer" : null` to `buildFeedback()` in `getPracticeView` and `getPracticeResult`.
- **Required Regression Test:** Unit tests asserting `"1918年"` vs `"1914年"` and `"1945年"` vs `"1949年"` yield `isCorrect: false, uncertain: false`, plus integration test confirming `reviewFlag` persists after reload.
- **Human Teacher Approval Necessary:** **No** (clear technical/pedagogical defect).

#### P0-4: AI Tutor `answerDeclaresNotCovered` Broken by `【核心知識】\n` Prompt Header
- **Exact File & Function:** `src/server/services/tutor-grounding.ts:1710-1720` (`answerDeclaresNotCovered`) and `:2308` (`TUTOR_LEARNING_LOOP_PROMPT`).
- **Evidence & Reproducible Scenario:** Prompt `2026-11-16.1` mandates starting every answer with `【核心知識】\n`. `answerDeclaresNotCovered` splits on `/[。！？!?\n]/` and checks only `firstSentence` (`"【核心知識】"`). When the model states `"校本教材找不到這部分的內容"` on line 2, the function returns `false`, leaving `grounding` overstated and misleading textbook citations attached.
- **Student / Teacher Impact:** Students see textbook source citations attached to answers that explicitly declared no textbook coverage — eroding citation integrity.
- **Severity & Rationale:** **P0** — Active regression causing false textbook attribution in the AI Tutor.
- **Recommended Correction:** Strip leading section headers (e.g., `/^【[^】]+】\s*\n/`) before extracting the opening sentence (and inspect the full `【核心知識】` body).
- **Required Regression Test:** Unit test passing a `2026-11-16.1`-formatted response containing `【核心知識】\n校本教材找不到這部分的內容...` and asserting `answerDeclaresNotCovered(...) === true`.
- **Human Teacher Approval Necessary:** **No**.

#### P0-5: Absence of Human Teacher-Annotated Evaluation Datasets (DBQ, Essay, Tutor) & Stale Objective Golden Suite
- **Exact File & Function:** `scripts/dbq-golden-eval.ts:1-444`, `scripts/essay-golden-eval.ts:1-170`, `docs/teacher-review/human-vs-machine-calibration-2026-10.json:1-169`, `docs/quality/golden-eval-2026-10-19.md`, `src/server/db/migrations.ts:1808` (`grading_calibration_samples = 0`).
- **Evidence & Reproducible Scenario:** 0 human-scored DBQ scripts, 0 human-scored Essay scripts, 0/83 Tutor matrix cases reviewed, 0 live Tutor evals on prompt `2026-11-16.1`, and `npm run golden:eval` fails **14/15** approved objective fixtures (`FIXTURE_STALE`).
- **Student / Teacher Impact:** Marking scores, band estimates, factual error warnings, and Tutor guidance have unmeasured error rates and cannot be trusted for student self-assessment or teacher reporting.
- **Severity & Rationale:** **P0** — Cannot claim pedagogical readiness or marking validity without human-annotated evidence.
- **Recommended Correction:** Establish stratified teacher-annotated calibration datasets (minimum 30 DBQ scripts across S1–S6/formats, 30 Essay scripts across all 6 HKDSE types & ability bands, and complete Tutor packet review), re-pin/re-verify the 14 stale objective golden fixtures, and run authorized live LLM evals measuring MAE/QWK/agreement and factual-error precision/recall.
- **Required Regression Test:** Automated live-eval harness scripts for DBQ & Essay (mirroring `scripts/tutor-live-eval.ts`) with locked budget caps and agreement thresholds; `npm run golden:eval` passing 15/15.
- **Human Teacher Approval Necessary:** **Yes** — Requires History teachers to score scripts and adjudicate Tutor responses.

#### P0-6: AI-Fabricated DBQ Primary Sources & Synthetic Cartoons Lack Clear Disclosure
- **Exact File & Function:** `src/server/services/dbq-generator.ts:1227-1243`; `src/server/services/dbq-cartoon-generator.ts:165-232, 480-585, 610-656`.
- **Evidence & Reproducible Scenario:** When verified library media is unavailable (or `/tmp` assets vanish), the generator fabricates first-person `speech`/`dialogue` excerpts and Gemini synthetic "vintage newspaper" cartoons paired with realistic historical provenance labels (e.g., `1950 年代香港報章漫畫`).
- **Student / Teacher Impact:** Teaches students to evaluate provenance, bias, and reliability on fabricated artifacts presented as real historical sources — directly contradicting HKDSE Paper 1 methodology.
- **Severity & Rationale:** **P0** — Historical authenticity and assessment validity violation.
- **Recommended Correction:** Add an explicit `sourceAuthenticity: "verified-archive" | "adapted-textbook" | "ai-reconstruction"` field rendered as a prominent student-visible badge (and disable `source-evaluation` / reliability questions on `ai-reconstruction` sources).
- **Required Regression Test:** Unit/UI test asserting every AI-authored speech/cartoon renders a visible non-primary-source badge and blocks `source-evaluation` reliability sub-questions against synthetic images.
- **Human Teacher Approval Necessary:** **Yes** — History teachers must decide whether AI-reconstructed sources are permitted at all for junior/senior DBQs.

---

### P1 — Important Before Limited Pilot

#### P1-1: Cloud Run Revision Rollout Split-Brain & Synchronous Blocking GCS Backup
- **Exact File & Function:** `src/server/db/backup.ts:259-290` (`uploadBackup`), `:329-334` (`snapshotDatabase`), `:384-421` (`restoreOnStartup`), `:515-528` (`registerShutdownBackup`); `cloudbuild.yaml:59-72, 242-243`.
- **Evidence & Reproducible Scenario:** New revision boots before old revision completes `SIGTERM` backup; new revision unconditionally overwrites GCS backup without `ifGenerationMatch`, losing gap writes. Sync `VACUUM INTO` + `readFileSync` + `gzipSync` blocks the event loop and risks 1 GiB `tmpfs` OOM.
- **Student / Teacher Impact:** Silent permanent loss of student practice/essay/DBQ submissions during deployments; request timeouts/OOM crashes under load.
- **Severity & Rationale:** **P1** — High-severity data integrity and reliability risk before pilot traffic.
- **Recommended Correction:** Track GCS object `generation` from download and pass `ifGenerationMatch` on upload (or write versioned backups + pointer); switch compression/upload to async streams; plan migration to managed Postgres/Cloud SQL before whole-school scale.
- **Required Regression Test:** Integration test simulating concurrent stale upload rejected by generation mismatch + streaming backup benchmark under load.
- **Human Teacher Approval Necessary:** **No** (IT/infrastructure).

#### P1-2: Unbudgeted Paid AI / Image-Generation Calls on Student `GET` Endpoints
- **Exact File & Function:** `src/app/api/dbq/prompts/[promptId]/route.ts:31-42`; `src/app/api/dbq/assets/[assetId]/route.ts:43-45`; `src/app/api/essay/prompts/[promptId]/stage-mcq/route.ts:40-41`.
- **Evidence & Reproducible Scenario:** Any signed-in student issuing `GET` requests for uncached DBQ prompts/assets or essay stage MCQs triggers Vertex/Gemini image generation or text LLM calls with zero `reserveAiOperation()` budget/rate check.
- **Student / Teacher Impact:** Cost overrun / denial-of-wallet risk; violates HTTP `GET` safety; could exhaust school AI quota during class.
- **Severity & Rationale:** **P1** — Direct cost-abuse vulnerability.
- **Recommended Correction:** Gate on-demand generation behind `reserveAiOperation()` and move generation triggers to explicit `POST` endpoints or teacher authoring flows.
- **Required Regression Test:** Negative integration test confirming exhausted AI quota blocks generation (returns 429) on DBQ cartoon/stage-MCQ paths and pure `GET` does not invoke LLM.
- **Human Teacher Approval Necessary:** **No**.

#### P1-3: Junior Full-Essay DSE Band Leak in `applyCalibratedBandGuardrails`
- **Exact File & Function:** `src/server/services/essay-feedback.ts:695, 722-732` (`applyCalibratedBandGuardrails`); `src/app/api/essay/attempts/[attemptId]/feedback/route.ts:90-93`.
- **Evidence & Reproducible Scenario:** For `prompt.stage === "junior"`, `stage === "full"`, `wordCount >= 350`, line 695 turns `rawBand: null` into `"solid-basic"` (DSE Level 3) and line 723 fails to clear it (only checking `wordCount < 350`). Outside `s3-bridge`, DSE bands/E-grade caps leak to junior essays.
- **Student / Teacher Impact:** Confuses S1–S3 students and teachers with HKDSE 25-mark senior grading scales on junior assignments.
- **Severity & Rationale:** **P1** — Grade-appropriateness defect.
- **Recommended Correction:** Short-circuit `if (isJunior) return { ...result, estimatedBand: null }` inside `applyCalibratedBandGuardrails` regardless of `wordCount` or route actor mode.
- **Required Regression Test:** Unit test calling `applyCalibratedBandGuardrails` with `stage: "junior"`, `essayStage: "full"`, `wordCount: 500`, `rawBand: null` asserting `estimatedBand === null` and zero DSE grade strings.
- **Human Teacher Approval Necessary:** **No**.

#### P1-4: AI Tutor Hardcodes Junior Level (`初中程度`) for Senior HKDSE Students
- **Exact File & Function:** `src/server/services/tutor-grounding.ts:2308-2310` (`TUTOR_LEARNING_LOOP_PROMPT`); `src/server/services/tutor-depth.ts:109-130` (`resolveTutorReplyDepth`).
- **Evidence & Reproducible Scenario:** `studentLevel` is never passed to `resolveTutorReplyDepth` or `buildTutorSystemPrompt`. S4–S6 students receive「初中學生」「初中程度」instructions; S1 students typing >12 chars default to `advanced` (450–700 chars).
- **Student / Teacher Impact:** Mismatched cognitive demand for both S1 (too dense) and S4–S6 HKDSE (too simplistic).
- **Severity & Rationale:** **P1** — Core age/grade appropriateness defect.
- **Recommended Correction:** Thread `studentLevel` into both `resolveTutorReplyDepth` and `buildTutorSystemPrompt` with distinct S1–S3 vs S4–S6 prompt templates.
- **Required Regression Test:** Unit tests verifying `studentLevel: 4` emits HKDSE-calibrated phrasing (no `初中`), and `studentLevel: 1` caps default depth appropriately.
- **Human Teacher Approval Necessary:** **Yes** — Teacher review of junior vs senior self-check scaffolding tone.

#### P1-5: AI Tutor Vocabulary Governance Check Bypasses `listStudentDistributableDocumentIds()`
- **Exact File & Function:** `src/server/services/tutor-grounding.ts:1498-1507` (`messageUsesTopicVocabulary`), `:1538-1556` (`messageUsesAnyCourseVocabulary`); `src/server/repositories/materials.ts:392-434` (`listTutorCandidateBlocks`).
- **Evidence & Reproducible Scenario:** Both vocabulary gate functions query `listTutorCandidateBlocks` (checks `student_distribution = 1` and `kind <> 'question-bank'` only), omitting `listStudentDistributableDocumentIds()` (`rights_confirmed_at IS NOT NULL` and `content_reviewed_at IS NOT NULL` for teacher editions).
- **Student / Teacher Impact:** Un-rights-confirmed or unreviewed teacher-edition content can leak into gate decisions.
- **Severity & Rationale:** **P1** — Content governance & copyright gate bypass.
- **Recommended Correction:** Filter candidate blocks by `listStudentDistributableDocumentIds()`.
- **Required Regression Test:** Integration test seeding a `student_distribution=1` doc with `rights_confirmed_at=NULL` and asserting it does not satisfy `messageUsesTopicVocabulary` / `messageUsesAnyCourseVocabulary`.
- **Human Teacher Approval Necessary:** **No**.

#### P1-6: `buildGradeMakeupReport()` SQL Syntax Crash & Unvalidated Column Alias
- **Exact File & Function:** `src/server/services/grade-makeup-report.ts:119-121` (`dayColumn`), `:130-185` (`buildGradeMakeupReport`).
- **Evidence & Reproducible Scenario:** When `query.creditedDays` is `[]` (holiday week or Monday morning before any school days), `creditColumns` is `""`, leaving a trailing comma after `AS lastWeekAnswered,` (`:177-180`) right before `FROM roster_students r`, throwing a SQLite syntax error. `dayColumn(day)` interpolates `day` without validating `YYYY-MM-DD`.
- **Student / Teacher Impact:** Scheduled/manual teacher makeup reports crash on holiday weeks or early Mondays.
- **Severity & Rationale:** **P1** — Broken teacher reporting workflow + SQL hygiene risk.
- **Recommended Correction:** Only emit the separating comma when `creditColumns.length > 0`; validate `day` against `/^\d{4}-\d{2}-\d{2}$/` inside `dayColumn()`.
- **Required Regression Test:** Unit test invoking `buildGradeMakeupReport()` with `creditedDays: []` and verifying invalid `day` throws.
- **Human Teacher Approval Necessary:** **No**.

#### P1-7: Release Gate Validates Stale `2026-10-19` Artifacts & Ignores DBQ/Essay/Tutor/Playwright
- **Exact File & Function:** `src/server/quality/release-gate.ts:48-76`; `src/server/services/review-queue.ts:154-156, 230-232`; `src/server/services/golden-approval.ts:127`.
- **Evidence & Reproducible Scenario:** Default paths hardcode `release-evidence-2026-10-19.json` (91 test files vs 206 now) and `deployment-evidence-2026-10-19.json` (rev `00055-s9c`), with no staleness check and zero checks for DBQ, Essay, Tutor, Study Hub, OCR, or Playwright.
- **Student / Teacher Impact:** Gives decision-makers false confidence (`PASS`) based on month-old evidence from before major features shipped.
- **Severity & Rationale:** **P1** — Governance blind spot before pilot approval.
- **Recommended Correction:** Require explicit/latest evidence paths with max-age check (`WARN`/`FAIL` if stale or commit mismatch) and add release-gate sections for DBQ, Essay, Tutor live-eval, and Playwright E2E.
- **Required Regression Test:** Unit test in `tests/release-gate.test.ts` verifying stale evidence triggers `WARN`/`FAIL` rather than `PASS`.
- **Human Teacher Approval Necessary:** **No**.

#### P1-8: Question Version Drift in `learning-loop.ts` and `wrong-only` Practice Mode
- **Exact File & Function:** `src/server/repositories/practice.ts:681-720` (`listPublishedAttemptsForLearner`); `src/server/services/practice-service.ts:318-357` (`collectQuestionsFromWrongAttempts`).
- **Evidence & Reproducible Scenario:** When a teacher fixes an answer key (rev 1 → rev 2) and republishes: `learning-loop.ts` still counts stale rev-1 `is_correct` rows, and `wrong-only` re-serves the broken rev-1 snapshot from `attempt.sessionId`.
- **Student / Teacher Impact:** Students re-practice corrected questions with the old wrong answer key; mastery stats stay corrupted.
- **Severity & Rationale:** **P1** — Breaks post-remediation version integrity.
- **Recommended Correction:** Filter `a.question_revision = q.revision AND q.teacher_confirmation_required = 0` in `listPublishedAttemptsForLearner`, and load current published bank rows (falling back to snapshot only if deleted/disabled) in `collectQuestionsFromWrongAttempts`.
- **Required Regression Test:** Integration test updating a question from rev 1 → rev 2 after a wrong attempt, asserting `wrong-only` serves rev 2 and `learning-loop` excludes rev-1 attempts.
- **Human Teacher Approval Necessary:** **No**.

#### P1-9: Deterministic Essay Stage MCQ Leaks Blueprint Examples
- **Exact File & Function:** `src/server/services/essay-stage-mcq.ts:44-295` (`buildDeterministicStageMcqPack`, lines 48–51, 152, 232–233, 268–276).
- **Evidence & Reproducible Scenario:** Contradicting `docs/dse-essay-self-study.md:57`, deterministic MCQs inject `prompt.blueprint.factorCategories.targetExamples` and `otherExamples` directly into student-visible options.
- **Student / Teacher Impact:** Reduces independent historical thinking by handing out exact blueprint answers in Stages 1–2.
- **Severity & Rationale:** **P1** — Independent learning validity defect (and doc/code mismatch).
- **Recommended Correction:** Replace raw blueprint examples with generic analytical categories/distractors, or label optional worked hints strictly as post-attempt scaffolding.
- **Required Regression Test:** Unit test checking `buildDeterministicStageMcqPack` output contains zero verbatim `blueprint.factorCategories.targetExamples` strings.
- **Human Teacher Approval Necessary:** **Yes** — Teacher confirmation of appropriate scaffolding level.

#### P1-10: Missing `skill` Metadata (58.4%) & `EXPLANATION_HOLD_POLICY="off"`
- **Exact File & Function:** `src/server/config.ts:127-134, 897`; `src/server/services/practice-service.ts:74-88`; isolated `data/app.db` (`1,917 / 3,282` blank `skill`).
- **Evidence & Reproducible Scenario:** `StudentRecords` renders `SkillProgressCard` while 58.4% of published questions have `skill = NULL`; `EXPLANATION_HOLD_POLICY="off"` serves ~1,875 placeholder/answer-only explanations.
- **Student / Teacher Impact:** Students get inaccurate weakness profiles and non-instructive explanations that fail to explain *why* an answer is right or wrong.
- **Severity & Rationale:** **P1** — Directly affects feedback usefulness and independent learning.
- **Recommended Correction:** Backfill `skill` metadata with teacher review (prioritizing high-traffic topics) and rewrite placeholder explanations before enabling `EXPLANATION_HOLD_POLICY` for pilot topics.
- **Required Regression Test:** Content-quality audit gate asserting <5% blank `skill` and 0 placeholder explanations for pilot-scoped topics.
- **Human Teacher Approval Necessary:** **Yes** — Teacher review of skill tags and explanation quality.

#### P1-11: Weak Fallback Heuristics in DBQ & Essay Feedback (`hasKnowledgeCue`, `hasComparisonMarkers`)
- **Exact File & Function:** `src/server/services/dbq-feedback.ts:242-395` (`hasKnowledgeCue` at `:254`); `src/server/services/essay-feedback.ts:857-863` (`hasComparisonMarkers`, `hasOtherFactorsCue`).
- **Evidence & Reproducible Scenario:** When LLM fails/falls back, DBQ accepts bare `因為|由於|因此|影響|然而` as "personal historical knowledge", and Essay accepts bare `然而|不過|除此之外|相比之下` as "comparison/other factors", bypassing caps with zero factual error detection.
- **Student / Teacher Impact:** Inflated scores on weak/source-only answers during LLM outages or fallback mode.
- **Severity & Rationale:** **P1** — Misleading feedback reliability during degraded operation.
- **Recommended Correction:** During LLM failure, withhold numeric marks/DSE bands entirely and show a clear "暫未能進行 AI 批改，請稍後重試" state rather than scoring via brittle regexes (keep deterministic checks strictly as post-LLM guardrails).
- **Required Regression Test:** Unit test forcing LLM timeout on DBQ/Essay feedback and asserting numeric score/band is withheld (not computed via regex fallback).
- **Human Teacher Approval Necessary:** **No**.

#### P1-12: Zero Playwright E2E Coverage for DBQ, Essay, Study Hub, Records, Teacher & Admin
- **Exact File & Function:** `.github/workflows/ci.yml`; `playwright.config.ts`; `tests/ui/*.spec.ts` (only 5 specs).
- **Evidence & Reproducible Scenario:** Playwright does not run automatically in CI, and 0 specs test `/advanced`, `/dbq/**`, `/essay/**` (incl. handwriting OCR), `/study`, `/records`, `/account`, `/admin/**`, or 6/7 `/teacher/**` pages. `review-workbench.spec.ts` has 11 conditional `test.skip` calls that skip when queues are empty.
- **Student / Teacher Impact:** UI regressions (broken submission flows, missing labels, mobile breakage) can reach pilot classrooms undetected.
- **Severity & Rationale:** **P1** — High regression risk across core student/teacher journeys.
- **Recommended Correction:** Add smoke Playwright specs covering DBQ, Essay, `/study`, `/records`, `/teacher/dbq`, `/teacher/essays`, and `/admin/materials` using mock provider + seeded fixtures, and run them on PR/CI.
- **Required Regression Test:** New Playwright specs executing green in CI against seeded temp DB.
- **Human Teacher Approval Necessary:** **No**.

---

### P2 — Improvement Before Broader Adoption

| ID | Exact File & Function | Evidence / Scenario | Student / Teacher Impact | Recommended Correction | Required Regression Test | Teacher Approval? |
| --- | --- | --- | --- | --- | --- | --- |
| **P2-1** | `src/app/api/auth/google/callback/route.ts:47-74`; `src/server/auth/role.ts:48-52` | `isSchoolDomain()` never called in callback; if roster is disabled/fail-open, any `@gmail.com` signs in | Outsiders could consume AI quota | Call `isSchoolDomain()` for non-explicit-staff accounts | Auth callback test rejecting non-school domain when roster disabled | No |
| **P2-2** | `src/app/api/topics/route.ts:8-15`; `src/app/api/topics/[topicId]/route.ts:8-19`; `src/app/api/records/route.ts:24-32` | Default `publishedOnly=false` / missing `topic.published` check | Leaks unpublished topic titles, trees & counts to students | Force `publishedOnly=true` / return 404 for non-staff | Negative authz test querying unpublished topic as student | No |
| **P2-3** | `src/server/auth/google.ts:50-66`; `cloudbuild.yaml` | `X-Forwarded-Host` trusted when `AUTH_PUBLIC_ORIGIN` unset | Potential host-header redirect injection on OAuth error redirects | Set `AUTH_PUBLIC_ORIGIN` & `AUTH_REDIRECT_URI` in `cloudbuild.yaml` | Unit test verifying `AUTH_PUBLIC_ORIGIN` overrides `X-Forwarded-Host` | No |
| **P2-4** | `src/app/api/teacher/dbq/assets/route.ts:13-43`; `import-docx/route.ts:37-69`; `handwriting-ocr.ts:42-76`; `dbq-web-sources.ts:681-689` | Magic-byte checks fall back to client MIME/extension | Corrupted/non-image payloads enter storage & Vision LLM | Fail closed (`return null`) when magic bytes mismatch | Upload tests sending HTML/text renamed to `.png` → 400 | No |
| **P2-5** | `src/app/api/teacher/dbq/media/import-docx/route.ts:114-141, 191-195` | Only compressed `.docx` (15 MB) capped before full decompression | Zip-bomb OOM crash on 1 GiB Cloud Run instance | Check uncompressed entry sizes & total decompressed byte cap | Unit test feeding high-ratio synthetic ZIP → rejected before OOM | No |
| **P2-6** | `src/server/storage/index.ts:94-114`; `src/server/storage/gcs.ts` | Admin uploaded materials not mirrored to GCS | Uploaded `.docx`/`.pdf` vanish on cold start, breaking re-OCR | Mirror admin uploads to GCS or implement `GcsStorageProvider` | Storage test confirming non-DBQ material upload mirrors/restores | No |
| **P2-7** | `src/server/services/maintenance.ts:34-49` | Purges only `ai_operations` (30d) & orphan DBQ assets | Unbounded retention of student PII, essays & chat logs (PDPO) | Add configurable academic-year retention purge & admin erasure endpoint | Maintenance test verifying expired cohort records purge cleanly | **Yes** (school retention policy) |
| **P2-8** | `src/server/services/tutor-answerability.ts:588` (`CAUSAL_EVIDENCE`) | Matches single chars `使` and `故` | 「大使」「行使」「故宮」falsely trigger causal evidence sufficiency | Replace with multi-char terms (`促使\|致使\|導致\|因此\|故此`) | Unit test with passages containing `大使`/`故宮` → not causal | No |
| **P2-9** | `src/server/llm/chronology-stem.ts:33-34` | `DATED_EVENT` checks year-before-event in stem only | Misses `事件（1946年）` and years inside MC options | Extend regex for trailing parenthetical years & inspect MC options | Unit test for trailing-year stems and dated MC options | No |
| **P2-10** | `src/server/services/essay-similarity.ts:12-15` (`EXCLUDED_SENIOR_SCOPE_PATTERNS`) | Narrow Chinese-only regex misses `0 引言`, English & adjacent terms (`東盟`, `新加坡獨立`, `六日戰爭`) | Excluded senior scope can slip into generated prompts | Expand patterns to cover `0 引言`, English terms, and key related entities | Unit test asserting excluded Chinese/English keywords trigger rejection | **Yes** (confirm scope boundary list) |
| **P2-11** | `src/server/services/dbq-generator.ts:2106, 2170`; `dbq-feedback.ts:1203, 1228, 1250`; `dbq-media-ai-review.ts:361, 466` | DBQ LLM calls logged as `"essay-generation"` / `"essay-feedback"` | Distorts cost & usage attribution between DBQ and Essay | Add DBQ-specific `requestType` values | Unit test asserting DBQ ops log `dbq-*` request types | No |
| **P2-12** | `src/components/DbqWorkbenchView.tsx:46, 325-343, 629-639`; `src/server/services/dbq-media-helper.ts:6` | `inquirySteps` unsaved; `referencePoints` shown before V2; `MAX_VISION_IMAGES=2` | Inquiry work lost on reload; V2 copying; images 3–4 dropped in `inquiry-multi` | Persist `inquirySteps`; defer full `markingPoints` until post-V2 (or toggle); raise vision limit | Integration/UI tests for `inquirySteps` persistence & 4-image vision payload | **Yes** (confirm V1→V2 reveal timing) |
| **P2-13** | `src/components/AppShell.tsx:104-129, 159`; `src/components/StudentRecords.tsx:207-226`; `src/components/StudyHubView.tsx:85-88` | `/study` hidden from nav; DBQ missing from `/records`; silent error catch in `StudyHubView`; no focus mode on DBQ/Essay | Poor discoverability; incomplete student portfolio; blank error screen | Add `/study` link, add DBQ records tab, show retryable error state, add focus warning | Playwright checks for `/study` nav, DBQ records tab, error UI | No |
| **P2-14** | `src/server/repositories/practice.ts:518-524`; `src/server/services/practice-service.ts:645`; `repositories/practice.ts:723-730` | UTC date filter vs HKT display; mixed `review-due` assigned to `dueQuestions[0].topicId`; `eligibleQuestions` includes `tcr=1` | Off-by-one-day HKT exports; misattributed mixed stats; unreachable 100% | Filter dates in HKT (+08:00), store `"mixed"`/per-item topicId, exclude `tcr=1` | Unit tests for `00:30` HKT boundary, mixed session stats, completion denom | No |
| **P2-15** | `src/app/api/tutor/chat/route.ts:448-450`; `src/server/services/tutor-grounding.ts:2513-2523` | `groundingContext` ignores assistant replies; no XML escaping on `passage.promptText` | Follow-ups like "第二點點解" fail retrieval; `</教材>` breakout risk | Include concise assistant summary; escape `<`/`>` inside `<教材>` tags | Unit tests for assistant-referenced follow-up & `</教材>` injection text | No |
| **P2-16** | `src/server/services/essay-export.ts:18-24, 92`; `src/server/services/essay-feedback.ts:563-580` | Junior PDF prints senior DSE header; `detectOutOfRangeYears` skips pre-1800 | Confusing junior export labels; missed ancient/early-modern year errors | Branch export header by `stage`; match 3–4 digit historical years | Unit tests for junior PDF text and pre-1800 out-of-range warnings | No |
| **P2-17** | `src/server/services/teacher-overview.ts:19-39`; `admin-dashboard.ts:53-86`; `TeacherDashboard.tsx:11-19`; `AdminDashboard.tsx:22-29` | Dashboards show 0 DBQ/Essay/Tutor metrics & omit review/DBQ/essay quick actions | Teachers/admins lack holistic platform visibility | Add DBQ/Essay/Tutor overview counters & complete quick-action links | Unit tests for overview stats & UI link checks | No |
| **P2-18** | `src/lib/essay-types.ts:624`; `src/components/EssayWorkbenchView.tsx:445` | `largePasteDetected` recorded but never surfaced | Teachers cannot detect pasted AI/external essays | Surface paste indicator gently on teacher view & analytics | Integration test confirming flag persists and renders in teacher report | **Yes** (school academic integrity policy) |
| **P2-19** | `src/server/services/tutor-grounding.ts:1597`; `src/lib/tutor-response-format.ts:7-37` | Cross-topic skips `scope==="高中"` without `topicId`; single-line parser drops multi-line `【核心知識】` | Reduced senior cross-topic recall; silently lost core-knowledge UI card | Allow topic-inferred senior terms; parse multi-line section until next `【` header | Unit tests for senior cross-topic recall & multi-line core knowledge | No |

---

### P3 — Long-Term Enhancement

| ID | Exact File & Function | Evidence / Scenario | Impact | Recommended Correction | Required Regression Test | Teacher Approval? |
| --- | --- | --- | --- | --- | --- | --- |
| **P3-1** | `src/app/api/dbq/assets/[assetId]/route.ts:29-40` | Missing owner check on `student:`-created DBQ assets | Minor IDOR if another student guesses random `assetId` | Enforce `createdBy === "student:" + learnerId` (unless teacher) | Negative authz test returning 403/404 cross-student | No |
| **P3-2** | `next.config.ts:119-121`; `src/server/http.ts` | No CSP header; no explicit CSRF `Origin`/`Sec-Fetch-Site` check | Reduced defense-in-depth | Implement nonce-based CSP and non-GET `Origin` check | Header & cross-origin POST tests | No |
| **P3-3** | `src/app/api/essay/attempts/[attemptId]/route.ts:39-40`; `.../feedback/route.ts:32-33`; `api/essay/generate/route.ts:33-34` | `parseJsonBody()` runs before auth | Returns 400 Zod schema errors to unauthenticated callers | Call `requireSignInBeforeBody()` before parsing JSON | Unauthenticated POST tests asserting 401 | No |
| **P3-4** | `src/server/services/tutor-web-supplement.ts:408-412`; `dbq-web-sources.ts:133-139` | DNS lookup before `fetch()` without IP pinning | Theoretical DNS rebinding TOCTOU (mitigated by allowlists) | Use custom dispatcher/agent with IP pinning | SSRF unit test verifying pinned IP rejection | No |
| **P3-5** | `src/components/TeacherDbqManager.tsx` (3,100 L), `TeacherEssaysManager.tsx` (1,015 L), `ReviewWorkbench.tsx` (1,240 L), `MaterialManager.tsx` (1,097 L), `StudyHubView.tsx` | Monolithic `"use client"` files importing `@/server/seed/*` | Large bundles, maintenance friction | Move seed metadata to shared `src/lib/` constants & split components | Build bundle & component tests | No |
| **P3-6** | `src/components/AppShell.tsx:52-61`; `HomeView.tsx`; `StudentRecords.tsx`; `AccountView.tsx`; `PracticeRunner.tsx` | Duplicate `/api/health` & `/api/auth/session` fetches on route change | Unnecessary network & SQLite read overhead | Lift session/health into shared React context | Playwright network-count assertion | No |
| **P3-7** | `src/server/auth/session.ts:148-154`; `src/app/api/auth/sign-out/route.ts:10-12`; `src/server/auth/role.ts:97-99` | Module-load cookie `maxAge`; missing attributes on sign-out clear; broad `school-domain` policy if enabled | Minor cookie/test quirks; risk if operator switches off `allowlist` | Compute `maxAge` dynamically; match cookie attrs on clear; keep `allowlist` | Session TTL & sign-out cookie tests | No |
| **P3-8** | `docs/deployment-evidence-2026-10-19.json`; `docs/release-evidence-2026-10-19.json`; `docs/teacher-review/golden-questions.v2.json:18`; `scripts/verify-questionbank-sync.ts:29` | Mojibake `?????` corruption; stale note claiming 0 approved fixtures; unused `fs` warning | Degraded audit trail readability | Archive/annotate corrupted historical files (do not overwrite); fix note & lint warning | `npm run lint` 0 warnings | No |
| **P3-9** | `src/server/materials/exclusions.ts` vs `src/lib/history-lexicon.ts:395-451`; `curriculum.ts:513, 552` | Excluded S1 civilisations still in lexicon; duplicate Topic 7 keyword | Minor taxonomy inconsistency | Align lexicon scopes and disambiguate Topic 7 keywords | Curriculum integrity unit test | **Yes** |
| **P3-10** | `src/server/db/connection.ts`; `cloudbuild.yaml` | Single-instance SQLite ceiling + scale-to-zero `429` cold starts | Blocks multi-instance HA & whole-school peak concurrency | Migrate to Cloud SQL Postgres + GCS object storage; consider `_MIN_INSTANCES=1` during school hours | Multi-instance load test | No |

---

## 15. Missing Evidence Register

| Item | Status | Why It Matters | Owner / Next Action |
| --- | --- | --- | --- |
| **DBQ human teacher-annotated calibration dataset** | **MISSING (0 scripts)** | Cannot verify mark accuracy, agreement, or false-positive/negative feedback | History Dept (min 30 scripts across S1–S6 & formats) |
| **Essay human teacher-annotated calibration dataset** | **MISSING (0 scripts)** | "14 real scripts" cited in comments are absent; `grading_calibration_samples = 0` | History Dept (min 30 scripts across 6 HKDSE types & bands) |
| **Live LLM evals for DBQ & Essay marking** | **MISSING** | Only mock-mode deterministic rule checks exist | Engineering (authorized budget + live harness) |
| **AI Tutor human teacher review (`83` matrix + `12` live)** | **MISSING (0% reviewed)** | Cannot claim pedagogical quality or HKDSE balance; resolve `73 vs 83` discrepancy | History Dept using `npm run tutor:export-review-packet` |
| **AI Tutor Round 2 live eval (`2026-11-16.1`, `expandTutorQuery`, `webSupplement`, red-team)** | **MISSING** | Current prompt & web supplement untested on live DeepSeek | Engineering (explicit budget authorization required) |
| **Objective golden fixtures (`golden:eval`)** | **STALE (14/15 `FIXTURE_STALE`)** | Cannot confirm grading regressions against approved items | History Reviewer + Engineering |
| **Playwright E2E execution & feature coverage** | **NOT EXECUTED / MISSING** | 0 specs for DBQ, Essay, Study Hub, Records, Admin, 6/7 Teacher pages | Engineering (add CI specs & run) |
| **Historical source & copyright audit (80 initial stats, 918 Wikimedia indexes)** | **INCOMPLETE** | US public-domain tags may not cover HK copyright; stats not traced point-by-point | History Dept + School Copyright Officer |
| **Live production DB vs local `data/app.db` divergence** | **UNVERIFIED** | Local `data/app.db` may differ from Cloud Run GCS snapshot (2026-10-23 flagged divergence) | IT Admin (read-only snapshot comparison) |
| **Production GCP IAM, Secret Manager, GCS versioning & ingress `X-Forwarded-Host` stripping** | **UNVERIFIED** | `cloudbuild.yaml` leaves substitutions blank; IAM & LB behavior outside repo | School IT Admin / Cloud Owner |
| **School PDPO Privacy Notice & Third-Party Data Processing Alignment** | **UNVERIFIED** | Covers student queries → Brave/DeepSeek, handwriting photos → Vertex AI, PII retention | School Principal / IT Admin / DPO |

---

## 16. Prioritized Remediation Roadmap

### Phase 0 — Pre-Pilot Blockers (Resolve All P0s)
1. Decouple `history-lexicon.ts` grading aliases from retrieval aliases; enforce `requiresAny` (**P0-1**).
2. Pass `persist: false` in `practice-service.ts` top-ups; set `AUTO_PUBLISH_VALIDATED_QUESTIONS=false` default; tighten paraphrase/unverified-name blocking (**P0-2**).
3. Exempt digits/years from `isNearMiss()`; preserve `reviewFlag` on reload/result (**P0-3**).
4. Fix `answerDeclaresNotCovered` for `【核心知識】\n` (**P0-4**).
5. Add `sourceAuthenticity` badges to DBQ sources/cartoons and restrict `source-evaluation` on synthetic artifacts (**P0-6**).
6. Refresh/re-verify the 14 `FIXTURE_STALE` golden fixtures (**P0-5** partial).

### Phase 1 — Limited Pilot Readiness (Resolve P1s + Initiate Human Calibration)
1. Harden GCS backup with `ifGenerationMatch` + async streaming (**P1-1**).
2. Gate DBQ cartoon / essay stage-MCQ generation behind `reserveAiOperation()` and move off `GET` (**P1-2**).
3. Fix junior DSE band leak (**P1-3**), thread `studentLevel` into AI Tutor (**P1-4**), enforce `listStudentDistributableDocumentIds()` in tutor vocab checks (**P1-5**).
4. Fix `buildGradeMakeupReport()` empty `creditedDays` SQL crash (**P1-6**).
5. Update `release-gate.ts` to reject stale evidence & cover DBQ/Essay/Tutor/Playwright (**P1-7**).
6. Fix `learning-loop.ts` & `wrong-only` revision drift (**P1-8**).
7. Remove blueprint leakage from deterministic `stageMcq` (**P1-9**) and withhold scores on LLM outage rather than regex fallback (**P1-11**).
8. Backfill pilot-topic `skill` metadata & rewrite placeholder explanations (**P1-10**).
9. Add Playwright smoke specs for DBQ, Essay, Study, Records, Teacher & Admin in CI (**P1-12**).
10. **Human Teacher Calibration Protocol:** Collect 30 DBQ + 30 Essay annotated scripts, complete Tutor packet review, and run authorized live evals (MAE/QWK/agreement + factual-error detection + Round 2 `2026-11-16.1` prompt/injection red-team) (**P0-5** complete).

### Phase 2 — Broader Adoption (Resolve P2s)
- Enforce `isSchoolDomain()` in OAuth callback (**P2-1**), restrict unpublished topics (**P2-2**), pin `AUTH_PUBLIC_ORIGIN` (**P2-3**), strict magic-byte validation (**P2-4**), ZIP decompression cap (**P2-5**), mirror admin material uploads to GCS (**P2-6**), PDPO retention purge & erasure (**P2-7**).
- Refine `CAUSAL_EVIDENCE` (**P2-8**), chronology trailing-year/option checks (**P2-9**), excluded senior scope regex (**P2-10**), DBQ telemetry labels (**P2-11**), `inquirySteps` persistence & V1→V2 reveal (**P2-12**), `/study` nav & DBQ `/records` tab (**P2-13**), HKT date filtering (**P2-14**), assistant-turn context & XML escaping (**P2-15**), junior essay export (**P2-16**), teacher/admin dashboards (**P2-17**), `largePasteDetected` visibility (**P2-18**), senior cross-topic/multi-line parsing (**P2-19**).

### Phase 3 — Long-Term Whole-School Hardening (Resolve P3s)
- Migrate SQLite `/tmp` → Cloud SQL PostgreSQL + native GCS object storage for multi-instance HA (**P3-10**).
- Add nonce-based CSP, explicit CSRF `Origin` checks, `assetId` ownership check, auth-before-JSON-parse, IP-pinned fetchers (**P3-1** to **P3-4**).
- Refactor monolithic client components, lift shared session context, clean up cookie/lint/historical-note edges (**P3-5** to **P3-9**).

---

## 17. Independent Release Recommendation

### Current Status: **`READY FOR TEACHER REVIEW`**

Do **not** roll out to unsupervised students, a graded pilot, or whole-school adoption yet. Teachers and department heads can safely use the platform **now** in review/staging mode to inspect question-bank accuracy, adjudicate the AI Tutor review packet, verify Wikimedia/DBQ sources for Hong Kong copyright, and build the teacher-annotated DBQ/Essay calibration datasets.

### Explicit Go / No-Go Criteria

- **To advance to `READY FOR LIMITED PILOT` (1–2 supervised classes):**
  - All **P0-1 through P0-6** and **P1-1 through P1-12** resolved with passing regression tests (including Playwright E2E green in CI).
  - `golden:eval` passing 15/15 on current approved fixtures.
  - Authorized live LLM evaluation completed for AI Tutor (`2026-11-16.1` + injection/anti-ghostwriting red-team), DBQ, and Essay with **zero** unmitigated P0 factual/hallucination failures.
  - Initial human teacher calibration completed with published score-difference / agreement metrics (and clear disclaimers displayed where AI marking remains formative only).
  - Written confirmation of PDPO privacy notice for third-party LLM/search/OCR flows and verified Cloud Run production env (`AUTH_STAFF_ACCESS_POLICY=allowlist`, `AUTH_PUBLIC_ORIGIN`, GCS versioning, IAM least privilege).

- **To advance to `READY FOR WHOLE-SCHOOL ADOPTION` (all S1–S6 cohorts):**
  - All **P2** items resolved (especially PDPO retention/erasure, ZIP/upload hardening, admin material persistence, HKT/record accuracy, `/study` + DBQ `/records` UX).
  - Pilot outcome review confirming acceptable teacher/AI score agreement across weak, average, and strong student ability levels and all 6 essay types.
  - Infrastructure readiness verified under peak concurrent class load (migration off single-instance `/tmp` SQLite or proven capacity + HA plan).

---
*End of Audit Report. No code fixes, commits, pushes, deployments, or database modifications were performed.*
