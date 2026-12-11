"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { api, getLearnerId } from "@/lib/api-client";
import {
  ESSAY_ATTEMPT_STATUS_LABELS,
  ESSAY_GRADE_BAND_META,
  ESSAY_STAGE_LABELS,
  ESSAY_TYPE_LABELS,
  type StudentEssayRecordItem,
} from "@/lib/essay-types";
import { EmptyState, ErrorNotice, Loading, Notice } from "@/components/ui";

interface RecordsPayload {
  staffPreview: boolean;
  essayMode?: "full" | "s3-bridge" | "denied";
  records: StudentEssayRecordItem[];
}

export function StudentEssayRecords() {
  const [data, setData] = useState<RecordsPayload | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    const learnerId = getLearnerId();
    api
      .get<RecordsPayload>(`/api/essay/records?learnerId=${encodeURIComponent(learnerId)}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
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
  if (!data) return <Loading label="正在載入你的論述自學 (Beta) 記錄…" />;

  const exportHref = `/api/essay/records/export?learnerId=${encodeURIComponent(getLearnerId())}`;
  const isS3Bridge = data.essayMode === "s3-bridge";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">
            ✍️ {isS3Bridge ? "我的初中論述自學記錄 (Beta)" : "我的 DSE 論述自學記錄 (Beta)"}
          </h2>
          <p className="text-xs text-gray-500">
            此記錄完全獨立於選擇題／填充題的每日題數與答對率統計，可匯出作個人試前溫習集。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/essay" className="btn text-xs">
            前往論述工作坊 (Beta)
          </Link>
          {data.records.length > 0 ? (
            <a href={exportHref} className="btn btn-primary text-xs">
              ⬇ 下載個人論述溫習集（PDF）
            </a>
          ) : null}
        </div>
      </div>

      {!isS3Bridge ? (
        <Notice tone="info">
          高中完整論述估算等級區間僅供自學參考，並非香港考評局（HKEAA）正式評分。
        </Notice>
      ) : null}

      {data.records.length === 0 ? (
        <EmptyState
          icon="✍️"
          title="尚未有論述自學 (Beta) 記錄"
          action={
            <Link href="/essay" className="btn btn-primary">
              前往論述工作坊開始練習
            </Link>
          }
        >
          {isS3Bridge
            ? "你可以先由「審題拆解」或「單段 PEEL 精練」起步，每次草稿與修訂版本都會自動留存。"
            : "你可以先由「審題拆解」或「論綱與史實配對」起步，每次草稿與修訂版本都會自動留存。"}
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-3">
          {data.records.map((item) => {
            const bandMeta = item.latestEstimatedBand
              ? ESSAY_GRADE_BAND_META[item.latestEstimatedBand]
              : null;
            return (
              <article key={item.attemptId} className="card flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="badge badge-accent">{ESSAY_STAGE_LABELS[item.stage]}</span>
                    <span className="badge">{ESSAY_TYPE_LABELS[item.essayType]}</span>
                    <span
                      className={`badge ${
                        item.status === "revised"
                          ? "badge-success"
                          : item.status === "submitted"
                            ? "badge-accent"
                            : "badge-warning"
                      }`}
                    >
                      {ESSAY_ATTEMPT_STATUS_LABELS[item.status]}
                    </span>
                    {bandMeta ? (
                      <span className="badge badge-success">
                        參考區間：{bandMeta.label}（{bandMeta.dseRange}）
                      </span>
                    ) : null}
                  </div>
                  <span className="text-xs text-gray-500">
                    更新：{new Date(item.updatedAt).toLocaleString("zh-HK")}
                  </span>
                </div>

                <h3 className="font-bold text-base">{item.promptTitle}</h3>
                <p className="text-xs text-gray-600">{item.promptText}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600 pt-1">
                  <span>
                    已提交 {item.submissionCount} 版｜最新約 {item.wordCount} 字
                  </span>
                  <Link href={`/essay/${item.promptId}`} className="btn text-xs">
                    檢視回饋或繼續修訂 →
                  </Link>
                </div>

                {item.latestTeacherNote ? (
                  <p className="text-xs p-2 rounded bg-emerald-50 border border-emerald-200 text-emerald-900">
                    <strong>👩‍🏫 教師批註：</strong>
                    {item.latestTeacherNote}
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
