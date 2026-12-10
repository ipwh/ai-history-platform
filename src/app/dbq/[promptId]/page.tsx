import { DbqWorkbenchView } from "@/components/DbqWorkbenchView";
import { SITE_NAME } from "@/lib/site";
import { guardStudentPage } from "@/server/auth/guards";

export const metadata = { title: `資料回應題作答 ｜ ${SITE_NAME}` };

export default async function DbqPromptPage(props: {
  params: Promise<{ promptId: string }>;
}) {
  await guardStudentPage("/dbq");
  const { promptId } = await props.params;
  return <DbqWorkbenchView promptId={promptId} />;
}
