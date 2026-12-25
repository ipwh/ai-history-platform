"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { api, getLearnerId } from "@/lib/api-client";
import { DBQ_STAGE_LABELS, type DbqStage } from "@/lib/dbq-types";
import { EmptyState, ErrorNotice, Loading } from "@/components/ui";

interface DbqRecordItem {
  attemptId: string;
  promptId: string;
  status: string;
  updatedAt: string;
  promptTitle: string;
  stage: DbqStage;
  topicId: string;
  versionCount: number;
  latestScore: number | null;
  latestMaxScore: number | null;
}

export function StudentDbqRecords() {
  const [records, setRecords] = useState<DbqRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const learnerId = getLearnerId();
    api
      .get<{ records: DbqRecordItem[] }>(
        `/api/dbq/records?learnerId=${encodeURIComponent(learnerId)}`,
      )
      .then((data) => {
        if (!active) return;
        setRecords(data.records ?? []);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "無法載入資料回應題記錄");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <Loading label="載入資料回應題記錄中…" />;
  if (error) return <ErrorNotice error={error} />;
  if (records.length === 0) {
    return (
      <EmptyState title="未有資料回應題記錄">
        前往「進階訓練」開始第一份資料回應題練習，記錄會自動顯示於此。
      </EmptyState>
    );
  }

  return (
    <section className="card space-y-3" aria-label="資料回應題自學記錄">
      <div className="card__heading">
        <h2 className="card__title">資料回應題（DBQ）記錄</h2>
        <span className="badge">{records.length} 份題組</span>
      </div>
      <div className="space-y-2.5">
        {records.map((item) => (
          <article
            key={item.attemptId}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-900">{item.promptTitle}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                  {DBQ_STAGE_LABELS[item.stage] ?? item.stage}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                狀態：{item.status === "submitted" ? "已提交" : item.status === "revised" ? "已修訂" : "草稿"}
                ｜提交版本：{item.versionCount} 次
                {item.latestScore !== null && item.latestMaxScore !== null
                  ? `｜最新參考得分：${item.latestScore} / ${item.latestMaxScore}`
                  : "｜尚未評分"}
              </p>
            </div>
            <Link className="btn btn-sm" href={`/dbq/${encodeURIComponent(item.promptId)}`}>
              開啟題組
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
