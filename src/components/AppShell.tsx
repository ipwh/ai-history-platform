"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { SchoolBrand } from "@/components/SchoolBrand";
import { api } from "@/lib/api-client";
import { TUTOR_NAME } from "@/lib/site";
import { SIGN_IN_ROLE_LABELS, type AuthStatus, type Health } from "@/lib/types";

/** 教師端導覽：出題、論述題管理及學生練習記錄 */
const TEACHER_NAV_ITEMS = [
  { href: "/teacher", label: "教師端", exact: true },
  { href: "/teacher/questions", label: "題目管理", exact: false },
  { href: "/teacher/dbq", label: "資料題管理", exact: false },
  { href: "/teacher/essays", label: "論述管理", exact: false },
  { href: "/teacher/review", label: "教師審核", exact: false },
  { href: "/teacher/records", label: "學習記錄", exact: false },
];

/** 管理員端導覽：教材、OCR、課題發布及系統狀態 */
const ADMIN_NAV_ITEMS = [
  { href: "/admin", label: "管理員端", exact: true },
  { href: "/admin/materials", label: "教材管理", exact: false },
  { href: "/admin/settings", label: "課題與系統", exact: false },
];

/**
 * 全站外框：頂部導覽依身分顯示。
 *
 *   - 學生：只顯示學生端導覽（課題、練習、我的帳戶）。
 *   - 教師：另顯示教師端導覽（題目管理、學習記錄）及「學生端測試」。
 *   - 管理員：再顯示管理員端導覽（教材管理、課題與系統）。
 *   - 未啟用登入（匿名示範模式）：為方便本機測試顯示全部入口。
 *
 * 實際權限一律由伺服器端守衛決定，這裡只控制介面顯示。
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [health, setHealth] = useState<Health | null>(null);
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  // 標記「React 已 hydrate」。根版面的舊裝置看門狗（ES5）會輪詢這個屬性：
  // 若一直未設定，代表框架 bundle 未能執行（例如 Safari 16.4 以下無法解析），
  // 由它顯示可操作的說明，避免學生只看到永遠不會結束的載入畫面。
  useEffect(() => {
    document.documentElement.setAttribute("data-app-hydrated", "1");
  }, []);

  useEffect(() => {
    api
      .get<Health>("/api/health")
      .then(setHealth)
      .catch(() => setHealth(null));
    api
      .get<AuthStatus>("/api/auth/session")
      .then(setAuth)
      .catch(() => setAuth(null));
  }, [pathname]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await api.post("/api/auth/sign-out", {});
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const authEnabled = auth?.enabled === true;
  const role = authEnabled ? (auth?.user?.role ?? null) : null;
  /**
   * 未啟用登入（匿名示範模式）時，為方便本機測試仍顯示教師端及管理員端入口。
   * auth === null 代表仍在讀取登入狀態，此時只顯示學生端入口，
   * 避免學生或未登入者在載入期間短暫看到後台連結。
   */
  const demoMode = auth !== null && !authEnabled;
  const isAdmin = role === "admin";
  const isStaff = role === "teacher" || isAdmin;
  const showTeacherNav = demoMode || isStaff;
  const showAdminNav = demoMode || isAdmin;
  const onStaffPage = pathname.startsWith("/teacher") || pathname.startsWith("/admin");

  /**
   * 學生主導覽與教職員導覽分開渲染：
   * - 手機（≤767px）把學生主導覽收進底部 tab bar，拇指可及；
   * - 教職員入口留在頂部，避免教師在手機找不到後台。
   */
  type NavItem = {
    href: string;
    label: string;
    exact: boolean;
    /** 額外視為此分頁範圍的路徑前綴（例如 /dbq、/essay 歸入進階訓練） */
    matchPrefixes?: string[];
    icon?: string;
    short?: string;
    /** 手機上隱藏（例如「我的帳戶」：手機已有登出按鈕及底部導覽） */
    optional?: boolean;
  };

  const studentNavItems: NavItem[] = [
    {
      href: "/",
      label: isStaff || demoMode ? "學生端測試" : "練習",
      exact: true,
      matchPrefixes: ["/practice"],
      icon: "📝",
      short: "練習",
    },
    {
      href: "/advanced",
      label: "進階訓練",
      exact: false,
      matchPrefixes: ["/advanced", "/dbq", "/essay"],
      icon: "🎯",
      short: "進階",
    },
    // 學伴：學生及教職員都可進入（教師供科組測試，2026-10-27 起）。
    ...(role === "student" || role === "teacher" || role === "admin" || demoMode
      ? [{ href: "/tutor", label: TUTOR_NAME, exact: false, icon: "🏛️", short: "學伴" }]
      : []),
    {
      href: "/study",
      label: "時軸詞庫",
      exact: false,
      icon: "📚",
      short: "詞庫",
      optional: true,
    },
    // 我的練習記錄：按教師端「學生練習記錄」的同一份內容，只顯示自己的記錄並可匯出
    ...(authEnabled || demoMode
      ? [{ href: "/records", label: "我的記錄", exact: false, icon: "📈", short: "記錄" }]
      : []),
  ];

  const staffNavItems: NavItem[] = [
    ...(authEnabled
      ? [{ href: "/account", label: "我的帳戶", exact: false, optional: true }]
      : []),
    ...(showAdminNav ? ADMIN_NAV_ITEMS : []),
    ...(showTeacherNav ? TEACHER_NAV_ITEMS : []),
  ];

  const isActive = (item: NavItem): boolean => {
    if (item.exact && pathname === item.href) return true;
    if (!item.exact && (pathname === item.href || pathname.startsWith(`${item.href}/`))) {
      return true;
    }
    return (
      item.matchPrefixes?.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
      ) ?? false
    );
  };

  /**
   * 練習進行中不顯示底部導覽：避免與作答頁的底部操作列重疊，
   * 亦減少分心（離開練習仍可透過操作列的「離開」）。
   */
  const onPracticeRoute = pathname === "/practice" || pathname.startsWith("/practice/");

  /**
   * 正在作答的練習頁（`/practice/<sessionId>`，不含設定頁及結果頁）。
   *
   * 這頁收起全站導覽及頁首標誌的連結：學生作答時最常見的意外離開，就是手指
   * 在畫面上方或底部滑動時誤按導覽連結。離開練習一律經底部操作列的
   * 「其他選項 → 離開練習」，並先確認（2026-11-27）。
   */
  const inPracticeSession = /^\/practice\/(?!new(?:\/|$))[^/]+\/?$/.test(pathname);

  return (
    <div
      className="app-shell min-h-full flex flex-col"
      data-on-practice={onPracticeRoute ? "true" : "false"}
    >
      <header className="bg-white border-b" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          {inPracticeSession ? (
            <span className="inline-flex items-center">
              <SchoolBrand showSiteName />
            </span>
          ) : (
            <Link href="/" aria-label="返回課題首頁">
              <SchoolBrand showSiteName />
            </Link>
          )}
          {inPracticeSession ? null : (
            <nav className="nav-links nav-links--student flex-wrap items-center gap-1 text-sm">
              {studentNavItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="nav-link"
                  data-active={isActive(item) ? "true" : "false"}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
          {inPracticeSession && !isStaff ? null : staffNavItems.length > 0 ? (
            <nav className="flex flex-wrap items-center gap-1 text-sm">
              {staffNavItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-link${item.optional ? " nav-link--optional" : ""}`}
                  data-active={isActive(item) ? "true" : "false"}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          ) : null}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2 app-identity">
            {/* 作答期間不顯示系統狀態徽章：學生只需專注作答，題目來源已在題目上方標示 */}
            {health && !inPracticeSession ? (
              <span
                className={`badge hide-sm ${health.demoMode ? "badge-warning" : "badge-success"}`}
                title={
                  health.demoMode
                    ? "現時使用本地示範模式，不需要 API key"
                    : "AI 生成功能正常"
                }
              >
                {health.demoMode ? "示範模式（無需 API key）" : "AI 生成功能正常"}
              </span>
            ) : null}
            {auth?.enabled && auth.user ? (
              <span className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
                <span
                  className={`badge max-w-full truncate ${
                    auth.user.role === "student" ? "badge-success" : "badge-accent"
                  }`}
                  title={auth.user.email}
                >
                  {SIGN_IN_ROLE_LABELS[auth.user.role]}｜{auth.user.email}
                </span>
                {auth.user.role === "student" ? (
                  <span className="badge hide-sm" title="來自學生名冊（班別 班號）">
                    {[auth.user.className, auth.user.studentNumber].filter(Boolean).join(" ") ||
                      (auth.user.rosterVerified ? "名冊已核對" : "名冊未核對")}
                  </span>
                ) : null}
                <button
                  type="button"
                  className="btn"
                  onClick={handleSignOut}
                  disabled={signingOut}
                >
                  {signingOut ? "登出中…" : "登出"}
                </button>
              </span>
            ) : null}
          </div>
        </div>
      </header>

      {isStaff && !onStaffPage ? (
        <div className="text-sm" style={{ background: "var(--accent-soft)" }}>
          <div className="max-w-5xl mx-auto px-4 py-2 flex flex-wrap items-center gap-2">
            <span className="badge badge-accent">{isAdmin ? "管理員測試模式" : "教師測試模式"}</span>
            <span>
              你現正以{isAdmin ? "管理員" : "教師"}身分使用學生端功能，練習記錄只屬於你的
              {isAdmin ? "管理員" : "教師"}帳戶，不會影響任何學生。
            </span>
            <Link href={isAdmin ? "/admin" : "/teacher"} className="btn ml-auto">
              返回{isAdmin ? "管理員端" : "教師端"}
            </Link>
          </div>
        </div>
      ) : null}

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-5">{children}</main>

      {/* 手機底部導覽：四個學生最常用的入口，拇指可及 */}
      {onPracticeRoute ? null : (
        <nav className="bottom-nav" aria-label="主要導覽">
          {studentNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="bottom-nav__item"
              data-active={isActive(item) ? "true" : "false"}
              aria-current={isActive(item) ? "page" : undefined}
            >
              <span className="bottom-nav__icon" aria-hidden="true">
                {item.icon}
              </span>
              {item.short ?? item.label}
            </Link>
          ))}
        </nav>
      )}

      {auth?.enabled ? (
        <footer className="border-t bg-white" style={{ borderColor: "var(--border)" }}>
          <div className="max-w-5xl mx-auto px-4 py-4 text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            <p>練習記錄會儲存在你的學校 Google 帳戶之下，並供歷史科教師查閱及下載。</p>
            {isStaff ? (
              <p className="mt-1">
                教師及管理員帳戶可使用全部學生端功能作測試；後台與學生的學習記錄以不同身分儲存，不會混用。
              </p>
            ) : null}
          </div>
        </footer>
      ) : null}
    </div>
  );
}
