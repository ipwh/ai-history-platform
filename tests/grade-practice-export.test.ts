import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { freshTestDatabasePath } from "./test-database";

let database: import("node:sqlite").DatabaseSync;
let service: typeof import("@/server/services/grade-practice-export");

beforeAll(async () => {
  const connection = await import("@/server/db/connection");
  database = connection.createDatabase(freshTestDatabasePath("grade-practice-export"));
  service = await import("@/server/services/grade-practice-export");

  const insertRoster = database.prepare(
    `INSERT INTO roster_students
     (email, name, class_name, student_number, in_scope, updated_at)
     VALUES (?, ?, ?, ?, ?, '2026-11-19T00:00:00.000Z')`,
  );
  insertRoster.run("s1@example.test", "甲同學", "4A", "2", 1);
  insertRoster.run("s2@example.test", "乙同學", "4A", "10", 1);
  insertRoster.run("s3@example.test", "丙同學", "4B", "1", 1);
  insertRoster.run("out@example.test", "校外", "4A", "99", 0);

  const insertSession = database.prepare(
    `INSERT INTO practice_sessions
     (id, learner_id, topic_id, section_ids_json, question_types_json, difficulty,
      question_count, mode, source_session_id, origin, question_snapshot_json, notice,
      created_at, completed_at)
     VALUES (?, ?, 'topic-1', '[]', '["mc"]', 'basic', ?, ?, ?, 'bank', '[]', NULL, ?, NULL)`,
  );
  // 4A 甲：一般練習 2 題（1 對 1 錯）
  insertSession.run("sess-a1", "school:s1@example.test", 2, "standard", null, "2026-11-19T01:00:00.000Z");
  // 4A 甲：重溫錯題（必須完全排除）
  insertSession.run("sess-a2", "school:s1@example.test", 5, "wrong-only", "sess-a1", "2026-11-19T02:00:00.000Z");
  // 4B 丙：一般練習 1 題（答對）
  insertSession.run("sess-b1", "school:s3@example.test", 1, "standard", null, "2026-11-19T03:00:00.000Z");
  // 4B 丙：非統計日期（前一天）
  insertSession.run("sess-b2", "school:s3@example.test", 3, "standard", null, "2026-11-18T03:00:00.000Z");

  const insertAttempt = database.prepare(
    `INSERT INTO attempts
     (id, session_id, question_id, learner_id, answer, auto_graded, is_correct,
      self_assessment, answered_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, NULL, ?)`,
  );
  insertAttempt.run("a1", "sess-a1", "q1", "school:s1@example.test", "答案", 1, "2026-11-19T01:05:00.000Z");
  insertAttempt.run("a2", "sess-a1", "q2", "school:s1@example.test", "答案", 0, "2026-11-19T01:06:00.000Z");
  for (let index = 0; index < 5; index += 1) {
    insertAttempt.run(
      `a3-${index}`,
      "sess-a2",
      `q${index}`,
      "school:s1@example.test",
      "答案",
      1,
      "2026-11-19T02:05:00.000Z",
    );
  }
  insertAttempt.run("b1", "sess-b1", "q1", "school:s3@example.test", "答案", 1, "2026-11-19T03:05:00.000Z");
  for (let index = 0; index < 3; index += 1) {
    insertAttempt.run(
      `b2-${index}`,
      "sess-b2",
      `q${index}`,
      "school:s3@example.test",
      "答案",
      0,
      "2026-11-18T03:05:00.000Z",
    );
  }
});

afterAll(() => {
  database.close();
});

describe("按級別每日匯出", () => {
  it("排除重溫錯題，並按班別及班號排序", () => {
    const report = service.buildGradePracticeExport(database, {
      formLevel: "4",
      from: "2026-11-19",
      to: "2026-11-19",
    });

    expect(report.rows.map((row) => `${row.className}-${row.studentNumber}`)).toEqual([
      "4A-2",
      "4A-10",
      "4B-1",
    ]);
    const first = report.rows[0]!;
    expect(first).toMatchObject({
      name: "甲同學",
      sessions: 1,
      assignedQuestions: 2,
      answeredQuestions: 2,
      correct: 1,
      wrong: 1,
      accuracy: 0.5,
    });
    expect(report.rows[1]).toMatchObject({ name: "乙同學", sessions: 0, accuracy: null });
  });

  it("只統計指定香港日期，並彙總班別及全年級", () => {
    const report = service.buildGradePracticeExport(database, {
      formLevel: "4",
      from: "2026-11-18",
      to: "2026-11-19",
    });

    expect(report.totals).toEqual({
      students: 3,
      activeStudents: 2,
      sessions: 3,
      assignedQuestions: 6,
      answeredQuestions: 6,
      correct: 2,
      wrong: 4,
      accuracy: 0.3333,
    });
    expect(report.classes).toEqual([
      expect.objectContaining({ className: "4A", students: 2, activeStudents: 1, sessions: 1 }),
      expect.objectContaining({ className: "4B", students: 1, activeStudents: 1, sessions: 2 }),
    ]);
  });

  it("未列入名冊（in_scope = 0）的學生不會出現在匯出", () => {
    const report = service.buildGradePracticeExport(database, {
      formLevel: "4",
      from: "2026-11-16",
      to: "2026-11-19",
    });
    expect(report.rows.some((row) => row.name === "校外")).toBe(false);
  });

  it("香港日期不受伺服器時區影響", () => {
    expect(service.hongKongDate(new Date("2026-11-19T15:59:00.000Z"))).toBe("2026-11-19");
    // UTC 16:00 = 香港翌日 00:00
    expect(service.hongKongDate(new Date("2026-11-19T16:00:00.000Z"))).toBe("2026-11-20");
  });

  it("本週一以香港時間計算（星期一至日同屬一週）", () => {
    // 2026-11-20 是星期五；香港 07:57
    expect(service.hongKongWeekStart(new Date("2026-11-19T23:57:00.000Z"))).toBe("2026-11-16");
    // 2026-11-16 星期一 00:30（香港）→ 仍是同一日
    expect(service.hongKongWeekStart(new Date("2026-11-15T16:30:00.000Z"))).toBe("2026-11-16");
    // 2026-11-22 星期日（香港）→ 該週星期一仍是 11-16
    expect(service.hongKongWeekStart(new Date("2026-11-22T04:00:00.000Z"))).toBe("2026-11-16");
    // 2026-11-23 星期一（香港）→ 新一週
    expect(service.hongKongWeekStart(new Date("2026-11-22T16:30:00.000Z"))).toBe("2026-11-23");
  });

  it("電郵表格只列有練習的學生，並使用指定格式", () => {
    const report = service.buildGradePracticeExport(database, {
      formLevel: "4",
      from: "2026-11-19",
      to: "2026-11-19",
    });
    const lines = service.formatPracticeTable(report.rows).split("\n");

    expect(lines[0]).toBe("班別班號\t姓名\t練習\t獲派\t作答\t答對\t答錯\t準確率\t最後練習");
    // 只有甲同學（4A）及丙同學（4B）在 11-19 有練習；乙同學（0 次）不列出
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe("4A-2\t甲同學\t1\t2\t2\t1\t1\t50.00%\t11-19");
    expect(lines[2]).toBe("4B-1\t丙同學\t1\t1\t1\t1\t0\t100.00%\t11-19");
  });

  it("沒有練習紀錄時只餘標題列（不會偽造數據）", () => {
    const report = service.buildGradePracticeExport(database, {
      formLevel: "4",
      from: "2026-11-10",
      to: "2026-11-10",
    });
    expect(report.rows.length).toBeGreaterThan(0);
    expect(service.formatPracticeTable(report.rows).split("\n")).toHaveLength(1);
  });
});

describe("交付期間（星期一／星期二至五的分別；2026-12-17 起校曆非上學日不計）", () => {
  // 全部以香港時間的早上 07:45（UTC 前一日 23:45）表達，與排程執行時間一致
  const at = (hongKongMorning: string): Date => new Date(`${hongKongMorning}T07:45:00+08:00`);

  it("星期一交付上星期一至日之間的上學日（本週累計在 07:45 必然是 0）", () => {
    const periods = service.gradePracticeDeliveryPeriods(at("2026-11-23"));
    expect(periods).toEqual([
      {
        key: "last-week",
        label: "上週",
        from: "2026-11-16",
        to: "2026-11-20",
        rangeLabel: "11-16 至 11-20",
        // 11-21、11-22 為週末，不計
        days: ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"],
      },
    ]);
  });

  it("前一日為教師發展日（11-23）時不計該日，該星期亦未有其他上學日 → 沒有可交付期間", () => {
    expect(service.gradePracticeDeliveryPeriods(at("2026-11-24"))).toEqual([]);
  });

  it("星期三交付星期二，本週累計只計上學日（11-23 教師發展日不計）", () => {
    const periods = service.gradePracticeDeliveryPeriods(at("2026-11-25"));
    expect(periods.map((period) => [period.key, period.from, period.to, period.rangeLabel, period.days])).toEqual([
      ["previous-day", "2026-11-24", "2026-11-24", "11-24", ["2026-11-24"]],
      ["week-to-date", "2026-11-24", "2026-11-24", "11-24", ["2026-11-24"]],
    ]);
  });

  it("星期五交付星期四，累計為本週上學日（11-24 至 11-26）", () => {
    const periods = service.gradePracticeDeliveryPeriods(at("2026-11-27"));
    expect(periods.map((period) => [period.from, period.to, period.days])).toEqual([
      ["2026-11-26", "2026-11-26", ["2026-11-26"]],
      ["2026-11-24", "2026-11-26", ["2026-11-24", "2026-11-25", "2026-11-26"]],
    ]);
  });

  it("星期六、日手動執行時沿用前一個上學日＋本週上學日累計", () => {
    expect(service.gradePracticeDeliveryPeriods(at("2026-11-28")).map((p) => [p.from, p.to])).toEqual([
      ["2026-11-27", "2026-11-27"],
      ["2026-11-24", "2026-11-27"],
    ]);
    // 星期日：前一日（11-28 星期六）不是上學日 → 只有本週累計
    expect(service.gradePracticeDeliveryPeriods(at("2026-11-29")).map((p) => [p.from, p.to])).toEqual([
      ["2026-11-24", "2026-11-27"],
    ]);
  });

  it("學校假期（12-14）不計：星期二（12-15）沒有前一日，該週亦未有上學日", () => {
    expect(service.gradePracticeDeliveryPeriods(at("2026-12-15"))).toEqual([]);
  });

  it("以真實資料庫產生交付分段：星期一取上週上學日（含 11-18、11-19），星期二沒有可交付期間", () => {
    const monday = service.buildGradePracticeSections(database, {
      formLevel: "4",
      now: at("2026-11-23"),
    });
    expect(monday).toHaveLength(1);
    expect(monday[0]!.period.key).toBe("last-week");
    expect(monday[0]!.period.to).toBe("2026-11-20");
    // 測試資料：11-18 有 1 次、11-19 有 2 次一般練習（重溫錯題不計）
    expect(monday[0]!.report.totals).toMatchObject({ activeStudents: 2, sessions: 3 });
    expect(monday[0]!.report.totals.sessions).toBe(3);

    const tuesday = service.buildGradePracticeSections(database, {
      formLevel: "4",
      now: at("2026-11-24"),
    });
    expect(tuesday).toEqual([]);
  });

  it("buildGradePracticeExport 的 days 篩選：排除週末後不計週末作答", () => {
    const all = service.buildGradePracticeExport(database, {
      formLevel: "4",
      from: "2026-11-16",
      to: "2026-11-22",
    });
    const schoolDays = service.buildGradePracticeExport(database, {
      formLevel: "4",
      from: "2026-11-16",
      to: "2026-11-20",
      days: ["2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"],
    });
    // 測試資料全部在 11-18、11-19，兩個口徑總數相同；但 days = [] 時不計任何作答
    expect(all.totals.sessions).toBe(3);
    expect(schoolDays.totals.sessions).toBe(3);
    const none = service.buildGradePracticeExport(database, {
      formLevel: "4",
      from: "2026-11-16",
      to: "2026-11-20",
      days: [],
    });
    expect(none.totals).toMatchObject({ activeStudents: 0, sessions: 0, answeredQuestions: 0 });
  });

  it("電郵正文分段列出每個期間，期間相同時加一句說明", () => {
    const digestFor = (iso: string): string =>
      service.formatPracticeDigest(
        service.buildGradePracticeSections(database, { formLevel: "4", now: at(iso) }),
      );

    const monday = digestFor("2026-11-23");
    expect(monday).toContain("一、上週（11-16 至 11-20）");
    expect(monday).toContain("4A-2\t甲同學\t1\t2\t2\t1\t1\t50.00%\t11-19");
    expect(monday).not.toContain("二、");

    // 12-08 是星期二，12-07（星期一）為上學日 → 兩段期間相同
    const tuesday = digestFor("2026-12-08");
    expect(tuesday).toContain("一、前一日（12-07）");
    expect(tuesday).toContain("二、本週累計（12-07）");
    expect(tuesday).toContain("（此期間沒有任何一般練習紀錄。）");
    expect(tuesday).toContain("（前一日與本週累計的期間相同，兩表數字一樣。）");

    // 沒有可交付期間時正文為空（呼叫端會略過匯出）
    expect(digestFor("2026-11-24")).toBe("");
  });
});
