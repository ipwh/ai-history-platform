import { Suspense } from "react";

import { StudyHubView, type StudyGradeFilter } from "@/components/StudyHubView";
import { SITE_NAME } from "@/lib/site";
import { levelFromClassName } from "@/lib/student-level";
import { SENIOR_SECONDARY_LEVEL } from "@/lib/types";
import { guardStudentPage } from "@/server/auth/guards";

export const metadata = { title: `課題知識梳理與雙語詞彙 ｜ ${SITE_NAME}` };

export default async function StudyPage() {
  const user = await guardStudentPage("/study");
  const level = user?.className ? levelFromClassName(user.className) : null;
  const initialGradeBand: StudyGradeFilter =
    user?.role === "student" && level !== null
      ? level === 1
        ? "s1"
        : level === 2
          ? "s2"
          : level === 3
            ? "s3"
            : level === SENIOR_SECONDARY_LEVEL
              ? "senior"
              : "all"
      : "all";

  return (
    <Suspense fallback={<div className="card skeleton h-64" />}>
      <StudyHubView initialGradeBand={initialGradeBand} />
    </Suspense>
  );
}
