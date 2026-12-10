"use client";

import Link from "next/link";

import { LEARNING_STATE_LABELS, type SkillProgressSummary } from "@/lib/types";

interface SkillProgressCardProps {
  skills: SkillProgressSummary[];
  title?: string;
}

export function SkillProgressCard({
  skills,
  title = "歷史思維技能診斷",
}: SkillProgressCardProps) {
  const practiced = skills.filter((s) => s.attemptedQuestions > 0);
  if (practiced.length === 0) return null;

  const weakest = practiced
    .filter((s) => s.incorrectQuestions > 0)
    .sort((a, b) => b.incorrectQuestions - a.incorrectQuestions)[0];

  return (
    <section className="card flex flex-col gap-3">
      <div className="card__heading">
        <div>
          <p className="eyebrow">後設認知與自學規劃</p>
          <h2 className="card__title">🧠 {title}</h2>
        </div>
        {weakest ? (
          <Link
            href={`/tutor?prefill=${encodeURIComponent(`我在「${weakest.skill}」這項歷史思維技能較常失分，請說明具體應對策略並舉例指導。`)}`}
            className="btn btn-sm"
          >
            🏛️ 問學伴強化最弱技能
          </Link>
        ) : null}
      </div>

      {weakest ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950">
          <strong>建議優先補強：</strong>
          {weakest.skill}（已答 {weakest.attemptedQuestions} 題，錯 {weakest.incorrectQuestions} 題
          {weakest.sufficientEvidence ? "" : "；題數尚少，可繼續多練作證據"}）
        </p>
      ) : null}

      <div className="grid gap-2.5 md:grid-cols-2">
        {practiced.map((item) => {
          const pct =
            item.attemptedQuestions > 0
              ? Math.round((item.correctQuestions / item.attemptedQuestions) * 100)
              : 0;
          const badgeClass =
            item.state === "repeatedly-demonstrated"
              ? "badge-success"
              : item.state === "needs-review"
                ? "badge-warning"
                : "badge-accent";
          return (
            <div key={item.skill} className="rounded-xl border border-slate-200 p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold leading-snug">{item.skill}</p>
                <span className={`badge shrink-0 ${badgeClass}`}>
                  {LEARNING_STATE_LABELS[item.state]}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${pct}%`,
                    background:
                      item.state === "needs-review"
                        ? "var(--warning)"
                        : item.state === "repeatedly-demonstrated"
                          ? "var(--success)"
                          : "var(--accent)",
                  }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
                <span>
                  答對 {item.correctQuestions} / {item.attemptedQuestions} 題（{pct}%）
                </span>
                <Link
                  href={`/tutor?prefill=${encodeURIComponent(`請指導我如何掌握歷史技能：「${item.skill}」`)}`}
                  className="text-blue-700 hover:underline"
                >
                  問學伴 →
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
