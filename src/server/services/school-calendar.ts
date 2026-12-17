/**
 * 校曆上課日（2026-27 學年）。
 *
 * 來源：天主教普照中學《School Calendar 2026-27_v9T.pdf》（Draft 9，13/7/2026）的校曆表。
 *
 * 判讀原則（2026-12-17 兩次指示）：
 *   - **非上學日**：週末（六、日）、公眾假期、學校假期、教師發展日、自決假期，以及
 *     **考試日**（校曆以紅色 E／e 標示；使用者 2026-12-17 指示「考試日不計算在內」）；
 *   - **上學日**：正常上課日，以及學生仍須回校上課的學生活動日（[ ]）、家長日（{ }）、
 *     運動會、學校旅行、對卷日及試後活動日。
 *
 * 本檔案只列**星期一至五**之中非上學的日子；週末由程式直接判斷，不必列出。
 *
 * 已知限制（必須如實告知使用者）：
 *   1. 這是 Draft 9（13/7/2026），其後校方若有修訂（例如新增假期、改期）本檔不會自動更新；
 *   2. 校曆表列明全年有「3 天自決假期」，但沒有列出是哪三天。2026-11-30 一項屬
 *      `school-decided`，是依教師指示（2026-12-07「不計算 2026-11-30」）加入，
 *      校曆表本身沒有標示；其餘 2 天未能得知。
 *   3. 校曆表以外的日期（例如 2027-28 學年）不在本檔範圍，`isSchoolDay` 一律回傳 false。
 *   4. 校曆另在備註列出 DSE 考試日期（只影響中六）及中六對卷日，這些日子**沒有** E 標記，
 *      本檔沒有把它們當成考試日（例如 2027-04-08、2027-04-09）。
 */

export type SchoolCalendarClosedReason =
  | "public-holiday"
  | "school-holiday"
  | "staff-development"
  | "school-decided"
  | "exam";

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

const examDay = (date: string, label: string): SchoolCalendarClosedDay => ({
  date,
  reason: "exam",
  label,
});

const firstTermExam = (date: string): SchoolCalendarClosedDay =>
  examDay(date, "第一學期考試");
const s6GraduationExam = (date: string): SchoolCalendarClosedDay =>
  examDay(date, "中六畢業試");
const secondTermExam = (date: string): SchoolCalendarClosedDay =>
  examDay(date, "第二學期考試");
const finalExam = (date: string): SchoolCalendarClosedDay => examDay(date, "期終試");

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
    // 2026 年 11 月：2-13/11 第一學期考試（校曆以 2E-6E、9E-13E 標示）；23/11 教師發展日(1)；
    // 30/11 自決假期（依教師指示）
    firstTermExam("2026-11-02"),
    firstTermExam("2026-11-03"),
    firstTermExam("2026-11-04"),
    firstTermExam("2026-11-05"),
    firstTermExam("2026-11-06"),
    firstTermExam("2026-11-09"),
    firstTermExam("2026-11-10"),
    firstTermExam("2026-11-11"),
    firstTermExam("2026-11-12"),
    firstTermExam("2026-11-13"),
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
    // 2027 年 2 月：3-13/2 農曆新年假期（平日：3、4、5、8-12）；15-26/2 中六畢業試（校曆以 e 標示）
    lunarNewYearHoliday("2027-02-03"),
    lunarNewYearHoliday("2027-02-04"),
    lunarNewYearHoliday("2027-02-05"),
    lunarNewYearHoliday("2027-02-08"),
    lunarNewYearHoliday("2027-02-09"),
    lunarNewYearHoliday("2027-02-10"),
    lunarNewYearHoliday("2027-02-11"),
    lunarNewYearHoliday("2027-02-12"),
    s6GraduationExam("2027-02-15"),
    s6GraduationExam("2027-02-16"),
    s6GraduationExam("2027-02-17"),
    s6GraduationExam("2027-02-18"),
    s6GraduationExam("2027-02-19"),
    s6GraduationExam("2027-02-22"),
    s6GraduationExam("2027-02-23"),
    s6GraduationExam("2027-02-24"),
    s6GraduationExam("2027-02-25"),
    s6GraduationExam("2027-02-26"),
    // 2027 年 3 月：8-19/3 第二學期考試（校曆以 8E-12E、15E-19E 標示）；
    // 25/3 教師發展日(2)；26/3-5/4 復活節假期
    secondTermExam("2027-03-08"),
    secondTermExam("2027-03-09"),
    secondTermExam("2027-03-10"),
    secondTermExam("2027-03-11"),
    secondTermExam("2027-03-12"),
    secondTermExam("2027-03-15"),
    secondTermExam("2027-03-16"),
    secondTermExam("2027-03-17"),
    secondTermExam("2027-03-18"),
    secondTermExam("2027-03-19"),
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
    // 2027 年 6 月：4/6 教師發展日(3)；9/6 端午節；7-23/6 期終試（校曆以 7E-8E、10E-11E、
    // 14E-18E、21E-23E 標示）
    { date: "2027-06-04", reason: "staff-development", label: "教師發展日(3)" },
    finalExam("2027-06-07"),
    finalExam("2027-06-08"),
    { date: "2027-06-09", reason: "public-holiday", label: "端午節" },
    finalExam("2027-06-10"),
    finalExam("2027-06-11"),
    finalExam("2027-06-14"),
    finalExam("2027-06-15"),
    finalExam("2027-06-16"),
    finalExam("2027-06-17"),
    finalExam("2027-06-18"),
    finalExam("2027-06-21"),
    finalExam("2027-06-22"),
    finalExam("2027-06-23"),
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

/** 該日是否為非上學日（週末或校曆列明的假期／考試日）；上學日回傳 null */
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
