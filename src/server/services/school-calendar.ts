/**
 * 校曆上課日（2026-27 學年）。
 *
 * 來源：天主教普照中學《School Calendar 2026-27_v9T.pdf》（Draft 9，13/7/2026）的校曆表。
 *
 * 判讀原則：
 *   - **非上學日**：週末（六、日）、公眾假期、學校假期、教師發展日、自決假期；
 *   - **上學日**：正常上課日，以及學生仍須回校的考試日（E）、學生活動日（[ ]）、
 *     家長日（{ }）、運動會、學校旅行、對卷日及試後活動日。
 *
 * 本檔案只列**星期一至五**之中非上學的日子；週末由程式直接判斷，不必列出。
 *
 * 已知限制（必須如實告知使用者）：
 *   1. 這是 Draft 9（13/7/2026），其後校方若有修訂（例如新增假期、改期）本檔不會自動更新；
 *   2. 校曆表列明全年有「3 天自決假期」，但沒有列出是哪三天。2026-11-30 一項屬
 *      `school-decided`，是依教師指示（2026-12-07「不計算 2026-11-30」）加入，
 *      校曆表本身沒有標示；其餘 2 天未能得知。
 *   3. 校曆表以外的日期（例如 2027-28 學年）不在本檔範圍，`isSchoolDay` 一律回傳 false。
 */

export type SchoolCalendarClosedReason =
  | "public-holiday"
  | "school-holiday"
  | "staff-development"
  | "school-decided";

export interface SchoolCalendarClosedDay {
  date: string;
  reason: SchoolCalendarClosedReason;
  label: string;
}

export interface SchoolCalendarYear {
  schoolYear: string;
  source: string;
  /** 開學日（2026-09-01） */
  firstDay: string;
  /** 暑假前最後一個上課日（2027-07-15 散學禮） */
  lastDay: string;
  closedDays: readonly SchoolCalendarClosedDay[];
}

const christmasHoliday = (date: string): SchoolCalendarClosedDay => ({
  date,
  reason: "school-holiday",
  label: "聖誕及新年假期",
});

const lunarNewYearHoliday = (date: string): SchoolCalendarClosedDay => ({
  date,
  reason: "school-holiday",
  label: "農曆新年假期",
});

const easterHoliday = (date: string): SchoolCalendarClosedDay => ({
  date,
  reason: "school-holiday",
  label: "復活節假期",
});

export const SCHOOL_CALENDAR_2026_27: SchoolCalendarYear = {
  schoolYear: "2026-27",
  source: "School Calendar 2026-27_v9T.pdf（Draft 9，13/7/2026）",
  firstDay: "2026-09-01",
  lastDay: "2027-07-15",
  closedDays: [
    // 2026 年 9 月：21/9 學校假期
    { date: "2026-09-21", reason: "school-holiday", label: "學校假期" },
    // 2026 年 10 月：1/10 國慶日、19/10 重陽節翌日
    { date: "2026-10-01", reason: "public-holiday", label: "國慶日" },
    { date: "2026-10-19", reason: "public-holiday", label: "重陽節翌日" },
    // 2026 年 11 月：23/11 教師發展日(1)；30/11 自決假期（依教師指示）
    { date: "2026-11-23", reason: "staff-development", label: "教師發展日(1)" },
    {
      date: "2026-11-30",
      reason: "school-decided",
      label: "自決假期（依教師指示；校曆 Draft 9 未標示）",
    },
    // 2026 年 12 月：14/12 學校假期；23/12-2/1 聖誕及新年假期
    { date: "2026-12-14", reason: "school-holiday", label: "學校假期" },
    christmasHoliday("2026-12-23"),
    christmasHoliday("2026-12-24"),
    christmasHoliday("2026-12-25"),
    christmasHoliday("2026-12-28"),
    christmasHoliday("2026-12-29"),
    christmasHoliday("2026-12-30"),
    christmasHoliday("2026-12-31"),
    // 2027 年 1 月：1/1 公眾假期；12/1 運動會翌日（學校假期）
    { date: "2027-01-01", reason: "public-holiday", label: "香港特區成立紀念日" },
    { date: "2027-01-12", reason: "school-holiday", label: "運動會翌日" },
    // 2027 年 2 月：3-13/2 農曆新年假期（平日：3、4、5、8-12）
    lunarNewYearHoliday("2027-02-03"),
    lunarNewYearHoliday("2027-02-04"),
    lunarNewYearHoliday("2027-02-05"),
    lunarNewYearHoliday("2027-02-08"),
    lunarNewYearHoliday("2027-02-09"),
    lunarNewYearHoliday("2027-02-10"),
    lunarNewYearHoliday("2027-02-11"),
    lunarNewYearHoliday("2027-02-12"),
    // 2027 年 3 月：25/3 教師發展日(2)；26/3-5/4 復活節假期
    { date: "2027-03-25", reason: "staff-development", label: "教師發展日(2)" },
    easterHoliday("2027-03-26"),
    easterHoliday("2027-03-29"),
    easterHoliday("2027-03-30"),
    easterHoliday("2027-03-31"),
    easterHoliday("2027-04-01"),
    easterHoliday("2027-04-02"),
    { date: "2027-04-05", reason: "public-holiday", label: "清明節（復活節假期）" },
    // 2027 年 5 月：13/5 佛誕
    { date: "2027-05-13", reason: "public-holiday", label: "佛誕" },
    // 2027 年 6 月：4/6 教師發展日(3)；9/6 端午節
    { date: "2027-06-04", reason: "staff-development", label: "教師發展日(3)" },
    { date: "2027-06-09", reason: "public-holiday", label: "端午節" },
    // 2027 年 7 月：1/7 公眾假期；16/7 起暑假（lastDay 已界定）
    { date: "2027-07-01", reason: "public-holiday", label: "香港特區成立紀念日" },
  ],
};

const CALENDARS: readonly SchoolCalendarYear[] = [SCHOOL_CALENDAR_2026_27];

const CLOSED_LOOKUP = new Map<string, SchoolCalendarClosedDay>(
  SCHOOL_CALENDAR_2026_27.closedDays.map((day) => [day.date, day]),
);

/** `YYYY-MM-DD` 的星期（0 = 星期日；以 UTC 計算，不受伺服器時區影響） */
export function weekdayOf(dateKey: string): number {
  return new Date(`${dateKey}T00:00:00Z`).getUTCDay();
}

/** 日期加減日數（純日期字串運算） */
export function addDays(dateKey: string, days: number): string {
  return new Date(Date.parse(`${dateKey}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

function calendarFor(dateKey: string): SchoolCalendarYear | null {
  return CALENDARS.find((calendar) => dateKey >= calendar.firstDay && dateKey <= calendar.lastDay) ?? null;
}

/** 該日是否位於任何已知校曆的學年範圍內 */
export function hasSchoolCalendar(dateKey: string): boolean {
  return calendarFor(dateKey) !== null;
}

/** 該日是否為非上學日（週末或校曆列明的假期）；上學日回傳 null */
export function closedDayInfo(dateKey: string): SchoolCalendarClosedDay | null {
  return CLOSED_LOOKUP.get(dateKey) ?? null;
}

/**
 * 該日是否為上學日（香港日期）。
 *
 * 校曆範圍以外（例如 2027-28 學年）一律回傳 false——寧可當成非上學日，也不要在
 * 沒有校曆資料時虛構上學日。
 */
export function isSchoolDay(dateKey: string): boolean {
  if (calendarFor(dateKey) === null) return false;
  const weekday = weekdayOf(dateKey);
  if (weekday === 0 || weekday === 6) return false;
  return !CLOSED_LOOKUP.has(dateKey);
}

/** 列出 `from`–`to`（含首尾）之間的所有上學日 */
export function listSchoolDays(from: string, to: string): string[] {
  if (from > to) return [];
  const days: string[] = [];
  for (let cursor = from; cursor <= to; cursor = addDays(cursor, 1)) {
    if (isSchoolDay(cursor)) days.push(cursor);
  }
  return days;
}

/** 計算 `from`–`to`（含首尾）之間的上學日數 */
export function countSchoolDays(from: string, to: string): number {
  return listSchoolDays(from, to).length;
}
