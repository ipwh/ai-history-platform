/**
 * 校曆上課日（2026-27）——由《School Calendar 2026-27_v9T.pdf》Draft 9 整理。
 *
 * 只固定最重要、且有明文標記的日期，及「週末／假期不計」的整體行為。
 */
import { describe, expect, it } from "vitest";

import {
  closedDayInfo,
  countSchoolDays,
  isSchoolDay,
  listSchoolDays,
  weekdayOf,
} from "@/server/services/school-calendar";

describe("校曆上課日（2026-27）", () => {
  it("平日正常上課日為上學日；週末不是", () => {
    expect(isSchoolDay("2026-11-16")).toBe(true); // 星期一
    expect(isSchoolDay("2026-11-20")).toBe(true); // 星期五
    expect(isSchoolDay("2026-11-21")).toBe(false); // 星期六
    expect(isSchoolDay("2026-11-22")).toBe(false); // 星期日
    expect(weekdayOf("2026-11-16")).toBe(1);
  });

  it("教師發展日、學校假期、公眾假期及自決假期不是上學日", () => {
    expect(isSchoolDay("2026-11-23")).toBe(false); // 教師發展日(1)
    expect(closedDayInfo("2026-11-23")?.reason).toBe("staff-development");
    expect(isSchoolDay("2026-12-14")).toBe(false); // 學校假期
    expect(isSchoolDay("2026-12-25")).toBe(false); // 聖誕假期
    expect(isSchoolDay("2026-10-01")).toBe(false); // 國慶日
    expect(isSchoolDay("2026-11-30")).toBe(false); // 自決假期（依教師指示）
    expect(closedDayInfo("2026-11-30")?.reason).toBe("school-decided");
  });

  it("學生活動日、家長日、運動會仍屬上學日", () => {
    expect(isSchoolDay("2026-12-15")).toBe(true); // *15/12 星期一課堂
    expect(isSchoolDay("2026-12-21")).toBe(true); // 家長日(1)
    expect(isSchoolDay("2026-12-22")).toBe(true); // 學生活動日（聖誕聯歡）
    expect(isSchoolDay("2027-01-11")).toBe(true); // 運動會（第二天，學生活動日）
    expect(isSchoolDay("2027-01-12")).toBe(false); // 運動會翌日（學校假期）
  });

  it("考試日不計（2026-12-17 使用者指示）：第一學期考試 2-13/11", () => {
    for (const day of [
      "2026-11-02",
      "2026-11-03",
      "2026-11-04",
      "2026-11-05",
      "2026-11-06",
      "2026-11-09",
      "2026-11-10",
      "2026-11-11",
      "2026-11-12",
      "2026-11-13",
    ]) {
      expect(isSchoolDay(day), day).toBe(false);
      expect(closedDayInfo(day)?.reason).toBe("exam");
    }
    // 考試前後的日子仍為上學日
    expect(isSchoolDay("2026-10-30")).toBe(true);
    expect(isSchoolDay("2026-11-16")).toBe(true);
  });

  it("考試日不計：中六畢業試（15-26/2）、第二學期考試（8-19/3）、期終試（7-23/6）", () => {
    for (const day of ["2027-02-15", "2027-02-19", "2027-02-22", "2027-02-26"]) {
      expect(isSchoolDay(day), day).toBe(false);
    }
    for (const day of ["2027-03-08", "2027-03-12", "2027-03-15", "2027-03-19"]) {
      expect(isSchoolDay(day), day).toBe(false);
    }
    for (const day of [
      "2027-06-07",
      "2027-06-08",
      "2027-06-10",
      "2027-06-11",
      "2027-06-14",
      "2027-06-18",
      "2027-06-21",
      "2027-06-23",
    ]) {
      expect(isSchoolDay(day), day).toBe(false);
    }
    // 期終試期間的考試日除外：6/6（考試前一日）及 6/24（試後活動首日）仍為上學日
    expect(isSchoolDay("2027-06-24")).toBe(true);
    expect(isSchoolDay("2027-06-30")).toBe(true);
  });

  it("農曆新年、復活節及端午節假期不是上學日", () => {
    expect(isSchoolDay("2027-02-03")).toBe(false); // 農曆新年假期開始
    expect(isSchoolDay("2027-02-12")).toBe(false);
    expect(isSchoolDay("2027-02-15")).toBe(false); // 中六畢業試首日（考試日不計）
    expect(isSchoolDay("2027-03-25")).toBe(false); // 教師發展日(2)
    expect(isSchoolDay("2027-03-26")).toBe(false); // 復活節假期
    expect(isSchoolDay("2027-04-05")).toBe(false); // 復活節假期／清明節
    expect(isSchoolDay("2027-04-06")).toBe(true);
    expect(isSchoolDay("2027-06-09")).toBe(false); // 端午節
  });

  it("學年以外（暑假及下學年）一律不是上學日", () => {
    expect(isSchoolDay("2026-08-31")).toBe(false); // 開學前
    expect(isSchoolDay("2027-07-15")).toBe(true); // 散學禮
    expect(isSchoolDay("2027-07-16")).toBe(false); // 暑假開始
    expect(isSchoolDay("2027-09-01")).toBe(false); // 不在本年校曆範圍
  });

  it("listSchoolDays 只列出上學日（2026-11-16 至 2026-12-15 共 19 日）", () => {
    const days = listSchoolDays("2026-11-16", "2026-12-15");
    expect(days).toEqual([
      "2026-11-16",
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-15",
    ]);
    expect(countSchoolDays("2026-11-16", "2026-12-15")).toBe(19);
  });
});
