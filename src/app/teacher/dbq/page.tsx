import { TeacherDbqManager } from "@/components/TeacherDbqManager";
import { SITE_NAME } from "@/lib/site";
import { guardTeacherPage } from "@/server/auth/guards";

export const metadata = { title: `資料回應題管理 ｜ ${SITE_NAME}` };

export default async function TeacherDbqPage() {
  await guardTeacherPage("/teacher/dbq");
  return <TeacherDbqManager />;
}
