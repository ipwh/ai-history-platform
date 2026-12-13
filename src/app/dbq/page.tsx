import { AdvancedSectionTabs } from "@/components/AdvancedSectionTabs";
import { DbqHubView } from "@/components/DbqHubView";
import { levelFromClassName } from "@/lib/student-level";
import { SITE_NAME } from "@/lib/site";
import { SENIOR_SECONDARY_LEVEL } from "@/lib/types";
import { guardSeniorEssayPage } from "@/server/services/essay-access";

export const metadata = { title: `資料回應題（DBQ）工作坊 ｜ ${SITE_NAME}` };

export default async function DbqPage() {
  const { user, essayMode } = await guardSeniorEssayPage("/dbq");
  const level = user?.className ? levelFromClassName(user.className) : null;
  const initialStage =
    level !== null && level !== SENIOR_SECONDARY_LEVEL && user?.role === "student"
      ? "junior"
      : "senior";
  const initialJuniorLevel =
    level === 1 || level === 2 || level === 3 ? level : null;
  const showEssay = essayMode !== "denied";
  const essayLabel = essayMode === "s3-bridge" ? "初中論述 (Beta)" : "歷史論述 (Beta)";

  return (
    <>
      <AdvancedSectionTabs active="dbq" showEssay={showEssay} essayLabel={essayLabel} />
      <DbqHubView initialStage={initialStage} initialJuniorLevel={initialJuniorLevel} />
    </>
  );
}
