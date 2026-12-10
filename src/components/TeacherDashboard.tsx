"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { api } from "@/lib/api-client";
import type { TeacherQuestionOverview } from "@/lib/types";
import { ShareQrModal } from "@/components/ShareQrModal";
import { ErrorNotice, Loading, Notice, StatBox } from "@/components/ui";

const QUICK_ACTIONS = [
  { href: "/teacher/questions", label: "題目管理、處理回報" },
  { href: "/teacher/questions/generate", label: "生成題目並審核" },
  { href: "/teacher/dbq", label: "📜 資料回應題（DBQ）管理與派發" },
  { href: "/teacher/essays", label: "高中 DSE 論述題管理與公開試參考" },
  { href: "/teacher/records", label: "查看／下載學生練習記錄" },
  { href: "/teacher/tutor", label: "學伴使用概況（只有統計）" },
  { href: "/", label: "學生端測試（以教師身分練習）" },
];

const CLASSROOM_QR_PRESETS = [
  { title: "資料回應題（DBQ）工作坊", subtitle: "高中／初中史料與分題訓練入口", path: "/dbq" },
  { title: "課題知識梳理與雙語詞彙表", subtitle: "事件脈絡卡 ＋ 中英詞彙表（免扣額度）", path: "/study" },
  { title: "DSE 論述題自學工作坊", subtitle: "中四至中六論述四階鷹架（中三開放銜接模式）", path: "/essay" },
  { title: "AI 歷史學伴（問答與自我檢查）", subtitle: "蘇格拉底式歷史追問與課本依據對照", path: "/tutor" },
  { title: "今日到期錯題重溫", subtitle: "間隔重複重溫佇列入口", path: "/review" },
];

/**
 * 教師端首頁：只顯示出題相關（題庫、回報）及學生練習記錄的概況。
 * 教材、OCR、課題發布及系統狀態屬管理員職能，已移至管理員端。
 */
export function TeacherDashboard({ teacherEmail }: { teacherEmail?: string | null }) {
  const [overview, setOverview] = useState<TeacherQuestionOverview | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [qrPreset, setQrPreset] = useState<{ title: string; subtitle: string; path: string } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    api
      .get<TeacherQuestionOverview>("/api/teacher/overview")
      .then((result) => {
        if (!cancelled) {
          setOverview(result);
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(caught);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) return <ErrorNotice error={error} />;
  if (!overview) return <Loading label="正在載入教師端資料…" />;

  const { questions, records } = overview;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-xl font-bold">教師端</h1>
        <span className="text-sm text-gray-600">
          {teacherEmail ? `已登入：${teacherEmail}` : "未啟用登入（本機示範模式）"}
        </span>
      </div>

      <Notice tone="info">
        教師端提供出題相關功能（題目管理、生成題目、回覆學生回報）及查看／下載學生練習記錄。
        教材管理、OCR、課題發布及系統狀態屬管理員職能，請聯絡管理員處理。
      </Notice>

      <section className="card flex flex-col gap-3">
        <h2 className="font-semibold">題庫概況</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatBox label="題庫題目" value={`${questions.total}`} />
          <StatBox label="已發布題目" value={`${questions.published}`} />
          <StatBox label="草稿題目" value={`${questions.draft}`} />
          <StatBox label="已停用題目" value={`${questions.disabled}`} />
          <StatBox label="校內試題（待核對）" value={`${questions.schoolPaper}`} />
          <StatBox label="未通過教材核對" value={`${questions.unverified}`} />
          <StatBox label="待教師確認（自動發布暫緩）" value={`${questions.awaitingTeacherConfirmation}`} />
          <StatBox label="題目待覆核回報" value={`${questions.flagged}`} />
        </div>
        <p className="text-sm text-gray-600">
          校內試題匯入後一律為草稿，需教師核對後才發布給學生；未通過教材依據核對的題目{" "}
          {questions.unverified} 題（校內試題的來源是試卷本身，不需教材依據核對，因此不計入）。
        </p>
        <p className="text-sm text-gray-600">
          「待教師確認」{questions.awaitingTeacherConfirmation} 題是品質檢查有未確定項目的題目
          （例如題目要求的思考面向未見於教材）：自動發布已暫緩，學生看不到，
          須由教師在「題目管理」核對後逐題發布。
        </p>
      </section>

      <section className="card flex flex-col gap-3">
        <h2 className="font-semibold">學生練習記錄</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatBox label="練習次數" value={`${records.sessions}`} />
          <StatBox label="有記錄的學習者" value={`${records.learners}`} />
        </div>
        <p className="text-sm text-gray-600">
          學生的練習記錄會自動留檔（包含開始及結束作答時間、課題、題型及答對／答錯的題目），
          教師可在「學習記錄」頁查閱及下載 CSV。
        </p>
        <div>
          <Link href="/teacher/records" className="btn btn-primary">
            查看學習記錄
          </Link>
        </div>
      </section>

      <section className="card flex flex-col gap-3">
        <h2 className="font-semibold">常用操作</h2>
        <div className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((action) => (
            <Link key={action.href} href={action.href} className="btn">
              {action.label}
            </Link>
          ))}
        </div>
      </section>

      <section className="card flex flex-col gap-3">
        <div>
          <h2 className="font-semibold">📱 課堂一鍵派發（QR Code 投影）</h2>
          <p className="text-sm text-gray-600">
            點擊以下任一模組即可產生全屏 QR Code，方便學生於課堂上以學校 iPad 掃碼直達指定活動。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {CLASSROOM_QR_PRESETS.map((preset) => (
            <button
              key={preset.path}
              type="button"
              className="btn"
              onClick={() => setQrPreset(preset)}
            >
              📱 {preset.title}
            </button>
          ))}
        </div>
      </section>

      <ShareQrModal
        open={qrPreset !== null}
        title={qrPreset?.title ?? ""}
        subtitle={qrPreset?.subtitle}
        relativePath={qrPreset?.path ?? "/"}
        onClose={() => setQrPreset(null)}
      />
    </div>
  );
}
