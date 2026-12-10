import { Suspense } from "react";

import { StudyHubView } from "@/components/StudyHubView";
import { SITE_NAME } from "@/lib/site";
import { guardStudentPage } from "@/server/auth/guards";

export const metadata = { title: `課題知識梳理與雙語詞彙 ｜ ${SITE_NAME}` };

export default async function StudyPage() {
  await guardStudentPage("/study");
  return (
    <Suspense fallback={<div className="card skeleton h-64" />}>
      <StudyHubView />
    </Suspense>
  );
}
