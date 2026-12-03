import Link from "next/link";

import { EssayWorkbenchView } from "@/components/EssayWorkbenchView";
import { SITE_NAME } from "@/lib/site";
import { guardSeniorEssayPage } from "@/server/services/essay-access";

export const metadata = { title: `DSE 論述題自學工作台 ｜ ${SITE_NAME}` };

export default async function EssayWorkbenchPage({
  params,
}: {
  params: Promise<{ promptId: string }>;
}) {
  const { promptId } = await params;
  const { accessState } = await guardSeniorEssayPage(`/essay/${promptId}`);

  if (accessState === "unverified" || accessState === "junior-restricted" || accessState === "class-restricted") {
    return (
      <section className="card space-y-3">
        <h1 className="text-xl font-bold">✍️ DSE 歷史科論述題自學工作台</h1>
        <p>
          本功能只開放予已完成名冊核對的中四至中六（高中中文組）學生及教職員使用。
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
    />
  );
}
