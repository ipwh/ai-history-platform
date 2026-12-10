import { DbqHubView } from "@/components/DbqHubView";
import { levelFromClassName } from "@/lib/student-level";
import { SITE_NAME } from "@/lib/site";
import { SENIOR_SECONDARY_LEVEL } from "@/lib/types";
import { guardStudentPage } from "@/server/auth/guards";

export const metadata = { title: `資料回應題（DBQ）工作坊 ｜ ${SITE_NAME}` };

export default async function DbqPage() {
  const user = await guardStudentPage("/dbq");
  const level = user?.className ? levelFromClassName(user.className) : null;
  const initialStage =
    level !== null && level !== SENIOR_SECONDARY_LEVEL && user?.role === "student"
      ? "junior"
      : "senior";

  return <DbqHubView initialStage={initialStage} />;
}
