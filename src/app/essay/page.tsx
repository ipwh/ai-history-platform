import Link from "next/link";

import { AdvancedSectionTabs } from "@/components/AdvancedSectionTabs";
import { EssayHubView } from "@/components/EssayHubView";
import { SITE_NAME } from "@/lib/site";
import { levelFromClassName } from "@/lib/student-level";
import { guardSeniorEssayPage } from "@/server/services/essay-access";

export const metadata = { title: `歷史論述自學 (Beta) ｜ ${SITE_NAME}` };

export default async function EssayPage() {
  const { user, accessState, essayMode, demoMode } = await guardSeniorEssayPage("/essay");
  const showEssay = essayMode !== "denied";
  const essayLabel = essayMode === "s3-bridge" ? "初中論述 (Beta)" : "歷史論述 (Beta)";

  if (essayMode === "denied") {
    if (accessState === "unverified") {
      return (
        <>
          <AdvancedSectionTabs active="essay" showEssay={false} essayLabel={essayLabel} />
          <section className="card space-y-3">
            <h1 className="text-xl font-bold">✍️ 歷史科論述自學工作坊 (Beta)</h1>
            <p>
              你的帳戶尚未完成<b>學生名冊核對</b>，暫未能進入論述題工作坊。請聯絡歷史科老師確認名冊資料。
            </p>
            <div className="flex flex-wrap gap-2">
              <Link href="/dbq" className="btn btn-primary">
                改練資料回應題（DBQ）
              </Link>
              <Link href="/" className="btn">
                返回練習首頁
              </Link>
            </div>
          </section>
        </>
      );
    }
    return (
      <>
        <AdvancedSectionTabs active="essay" showEssay={false} essayLabel={essayLabel} />
        <section className="card space-y-3">
          <h1 className="text-xl font-bold">✍️ 歷史科論述自學工作坊 (Beta)</h1>
          <p>
            本功能開放予已完成名冊核對的<b>中一至中三（初中論述自學）</b>及<b>中四至中六（高中 DSE 論述自學）</b>學生使用，目前未開放予名單以外班別。
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/dbq" className="btn btn-primary">
              前往資料回應題（DBQ）
            </Link>
            <Link href="/" className="btn">
              返回練習首頁
            </Link>
          </div>
        </section>
      </>
    );
  }

  const parsedLevel = user?.className ? levelFromClassName(user.className) : null;
  const initialJuniorLevel =
    parsedLevel === 1 || parsedLevel === 2 || parsedLevel === 3 ? parsedLevel : null;

  return (
    <>
      <AdvancedSectionTabs active="essay" showEssay={showEssay} essayLabel={essayLabel} />
      <EssayHubView
        staffPreview={accessState === "staff-preview"}
        canSwitchStage={accessState === "staff-preview" || demoMode}
        essayMode={essayMode}
        initialJuniorLevel={initialJuniorLevel}
      />
    </>
  );
}
