import Link from "next/link";

import { EssayHubView } from "@/components/EssayHubView";
import { SITE_NAME } from "@/lib/site";
import { guardSeniorEssayPage } from "@/server/services/essay-access";

export const metadata = { title: `DSE 論述自學 (Beta) ｜ ${SITE_NAME}` };

export default async function EssayPage() {
  const { accessState, essayMode } = await guardSeniorEssayPage("/essay");

  if (essayMode === "denied") {
    if (accessState === "unverified") {
      return (
        <section className="card space-y-3">
          <h1 className="text-xl font-bold">✍️ DSE 歷史科論述自學工作坊 (Beta)</h1>
          <p>
            你的帳戶尚未完成<b>學生名冊核對</b>，暫未能進入論述題工作坊。請聯絡歷史科老師確認名冊資料。
          </p>
          <Link href="/" className="btn">
            返回課題首頁
          </Link>
        </section>
      );
    }
    return (
      <section className="card space-y-3">
        <h1 className="text-xl font-bold">✍️ DSE 歷史科論述自學工作坊 (Beta)</h1>
        <p>
          本功能專為<b>中四至中六（高中中文組）</b>及<b>中三論述銜接</b>學生而設，目前未開放予中一至中二或名單以外班別。
        </p>
        <Link href="/" className="btn btn-primary">
          返回課題首頁繼續練習
        </Link>
      </section>
    );
  }

  return (
    <EssayHubView
      staffPreview={accessState === "staff-preview"}
      essayMode={essayMode}
    />
  );
}
