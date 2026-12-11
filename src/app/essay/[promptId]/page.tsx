import Link from "next/link";

import { EssayWorkbenchView } from "@/components/EssayWorkbenchView";
import { SITE_NAME } from "@/lib/site";
import { guardSeniorEssayPage } from "@/server/services/essay-access";

export const metadata = { title: `歷史論述自學工作台 (Beta) ｜ ${SITE_NAME}` };

export default async function EssayWorkbenchPage({
  params,
}: {
  params: Promise<{ promptId: string }>;
}) {
  const { promptId } = await params;
  const { accessState, essayMode } = await guardSeniorEssayPage(`/essay/${promptId}`);

  if (essayMode === "denied") {
    return (
      <section className="card space-y-3">
        <h1 className="text-xl font-bold">✍️ 歷史科論述自學工作台 (Beta)</h1>
        <p>
          本功能只開放予已完成名冊核對的中一至中三（初中論述自學）、中四至中六（高中論述自學）學生及教職員使用。
        </p>
        <Link href="/" className="btn btn-primary">
          返回課題首頁
        </Link>
      </section>
    );
  }

  return (
    <EssayWorkbenchView
      promptId={promptId}
      staffPreview={accessState === "staff-preview"}
      essayMode={essayMode}
    />
  );
}
