import { TeacherEssaysManager } from "@/components/TeacherEssaysManager";
import { SITE_NAME } from "@/lib/site";
import { guardTeacherPage } from "@/server/auth/guards";

export const metadata = { title: `高中 DSE 論述題管理 ｜ ${SITE_NAME}` };

export default async function TeacherEssaysPage() {
  await guardTeacherPage("/teacher/essays");
  return <TeacherEssaysManager />;
}
