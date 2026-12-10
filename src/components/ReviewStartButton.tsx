"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, getLearnerId } from "@/lib/api-client";
import type { AssembledPractice } from "@/lib/types";

interface ReviewStartButtonProps {
  topicId: string;
  count: number;
  label?: string;
  primary?: boolean;
}

export function ReviewStartButton({
  topicId,
  count,
  label,
  primary = false,
}: ReviewStartButtonProps) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStart() {
    if (starting) return;
    setStarting(true);
    setError(null);
    try {
      const practice = await api.post<AssembledPractice>("/api/practice", {
        learnerId: getLearnerId(),
        topicId,
        sectionIds: ["all"],
        questionTypes: ["mc", "fill"],
        difficulty: "advanced",
        questionCount: Math.max(1, Math.min(10, count)),
        mode: "review-due",
        questionSource: "bank",
        sourceSessionId: null,
      });
      router.push(`/practice/${practice.session.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "無法啟動重溫練習，請稍後再試");
      setStarting(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={`btn ${primary ? "btn-primary" : "btn-sm"}`}
        disabled={starting || count <= 0}
        onClick={() => void handleStart()}
      >
        {starting
          ? "正在組合到期題目…"
          : label ?? `🚀 一鍵開始今日到期錯題（${Math.min(10, count)} 題）`}
      </button>
      {error ? <span className="text-xs text-red-700">{error}</span> : null}
    </div>
  );
}
