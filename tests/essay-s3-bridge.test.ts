import { describe, expect, it } from "vitest";

import {
  ESSAY_BRIDGE_STAGES,
  essayAccessState,
  essayModeForUser,
  isStageAllowedInMode,
} from "@/lib/essay-access";
import type { SessionUser } from "@/lib/types";

function makeStudent(className: string, rosterVerified = true): SessionUser {
  return {
    email: "s2026099@pochiu.edu.hk",
    name: "測試同學",
    role: "student",
    learnerId: "school:s2026099@pochiu.edu.hk",
    rosterVerified,
    pictureUrl: null,
    className,
    studentNumber: "09",
  };
}

describe("中三論述銜接模式權限驗證", () => {
  it("維持既有 essayAccessState 行為不變，同時為已核對中三生開放 s3-bridge 模式", () => {
    const s3 = makeStudent("3A", true);
    expect(essayAccessState(s3)).toBe("junior-restricted");
    expect(essayModeForUser(s3)).toBe("s3-bridge");

    const s1 = makeStudent("1B", true);
    expect(essayModeForUser(s1)).toBe("denied");

    const s3Unverified = makeStudent("3A", false);
    expect(essayModeForUser(s3Unverified)).toBe("denied");

    const s5 = makeStudent("5A", true);
    expect(essayModeForUser(s5)).toBe("full");
  });

  it("s3-bridge 只容許 unpack 與 paragraph，禁用 outline 與 full", () => {
    expect([...ESSAY_BRIDGE_STAGES]).toEqual(["unpack", "paragraph"]);
    expect(isStageAllowedInMode("unpack", "s3-bridge")).toBe(true);
    expect(isStageAllowedInMode("paragraph", "s3-bridge")).toBe(true);
    expect(isStageAllowedInMode("outline", "s3-bridge")).toBe(false);
    expect(isStageAllowedInMode("full", "s3-bridge")).toBe(false);
    expect(isStageAllowedInMode("full", "full")).toBe(true);
  });
});
