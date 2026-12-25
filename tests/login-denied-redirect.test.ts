import { beforeEach, describe, expect, it, vi } from "vitest";

const redirectMock = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const getSessionUserMock = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirectMock(url),
}));

vi.mock("@/server/auth/session", () => ({
  getSessionUser: () => getSessionUserMock(),
}));

vi.mock("@/server/config", () => ({
  getServerConfig: () => ({
    auth: { enabled: true },
  }),
}));

import LoginPage from "@/app/login/page";

describe("LoginPage denied-access handling (no redirect loop)", () => {
  beforeEach(() => {
    redirectMock.mockClear();
    getSessionUserMock.mockReset();
  });

  it("renders denied message instead of redirecting when a signed-in user hits denied=admin", async () => {
    getSessionUserMock.mockResolvedValue({
      email: "t2-teacher@pochiu.edu.hk",
      role: "teacher",
    });

    const el = await LoginPage({
      searchParams: Promise.resolve({ denied: "admin", next: "/admin" }),
    });

    expect(redirectMock).not.toHaveBeenCalled();
    expect(JSON.stringify(el)).toContain("「管理員端」功能只限管理員帳戶使用");
  });

  it("renders denied message instead of redirecting when a signed-in student hits denied=teacher", async () => {
    getSessionUserMock.mockResolvedValue({
      email: "s1@pochiu.edu.hk",
      role: "student",
    });

    const el = await LoginPage({
      searchParams: Promise.resolve({ denied: "teacher", next: "/teacher/dbq" }),
    });

    expect(redirectMock).not.toHaveBeenCalled();
    expect(JSON.stringify(el)).toContain("「教師端」功能只限教師及管理員帳戶使用");
  });

  it("still redirects a signed-in user away from normal /login", async () => {
    getSessionUserMock.mockResolvedValue({
      email: "s1@pochiu.edu.hk",
      role: "student",
    });

    await expect(
      LoginPage({ searchParams: Promise.resolve({ next: "/records" }) }),
    ).rejects.toThrow("NEXT_REDIRECT:/records");
  });
});
