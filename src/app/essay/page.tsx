import Link from "next/link";

import { EssayHubView } from "@/components/EssayHubView";
import { SITE_NAME } from "@/lib/site";
import { guardSeniorEssayPage } from "@/server/services/essay-access";

export const metadata = { title: `DSE 論述題自學工作坊 ｜ ${SITE_NAME}` };

export default async function EssayPage() {
  const { accessState } = await guardSeniorEssayPage("/essay");

  if (accessState === "unverified") {
    return (
      <section className="card space-y-3">
        <h1 className="text-xl font-bold">✍️ DSE 歷史科論述題自學工作坊</h1>
        <p>
          你的帳戶尚未完成<b>學生名冊核對</b>，暫未能進入高中論述題工作坊。請聯絡歷史科老師確認名冊資料。
        </p>
        <Link href="/" className="btn">
          返回課題首頁
        </Link>
      </section>
    );
  }

  if (accessState === "junior-restricted" || accessState === "class-restricted") {
    return (
      <section className="card space-y-3">
        <h1 className="text-xl font-bold">✍️ DSE 歷史科論述題自學工作坊</h1>
        <p>
          本功能專為<b>中四至中六（高中中文組）</b>香港 DSE 歷史科卷二論述題自學而設，目前未開放予初中或名單以外班別。
        </p>
        <Link href="/" className="btn btn-primary">
          返回課題首頁繼續練習
        </Link>
      </section>
    );
  }

  return <EssayHubView staffPreview={accessState === "staff-preview"} />;
}
