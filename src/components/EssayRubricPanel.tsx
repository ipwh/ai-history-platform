"use client";

import {
  ESSAY_COMPARISON_TOOLKIT,
  ESSAY_FEEDBACK_DISCLAIMER,
  ESSAY_GRADE_BAND_META,
  ESSAY_JUNIOR_FEEDBACK_DISCLAIMER,
  ESSAY_TYPES,
  ESSAY_TYPE_LABELS,
  HKDSE_BAND_CAP_RULES,
  HKDSE_ESSAY_RUBRIC_CRITERIA,
  HKDSE_QUESTION_TYPE_RUBRIC_GUIDES,
  type EssayType,
} from "@/lib/essay-types";

export function EssayRubricPanel({
  activeEssayType,
  isJunior = false,
}: {
  activeEssayType?: EssayType;
  isJunior?: boolean;
}) {
  const activeGuide = activeEssayType ? HKDSE_QUESTION_TYPE_RUBRIC_GUIDES[activeEssayType] : null;

  return (
    <details className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
      <summary className="cursor-pointer font-bold text-slate-800">
        {isJunior ? "📋 初中論述批改準則與寫作重點" : "📋 批改準則與題型重點（25 分制）"}
      </summary>
      <div className="mt-3 space-y-3.5">
        {!isJunior && activeEssayType && activeGuide ? (
          <div className="rounded-lg border border-blue-200 bg-blue-50/90 p-3 text-slate-800 space-y-1.5">
            <p className="font-bold text-blue-950">
              🎯 本題型高分關鍵：{ESSAY_TYPE_LABELS[activeEssayType]}
            </p>
            <p>
              <span className="font-semibold">高分達標準則：</span>
              {activeGuide.highBandCriteria}
            </p>
            <p>
              <span className="font-semibold">建議結構：</span>
              {activeGuide.recommendedStructure}
            </p>
            <p>
              <span className="font-semibold text-amber-900">封頂警號：</span>
              {activeGuide.capTrigger}
            </p>
            <p className="text-slate-600">
              <span className="font-semibold">推薦比較工具：</span>
              {activeGuide.recommendedTool}
            </p>
          </div>
        ) : null}

        {isJunior ? (
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white/90 p-2.5 space-y-1">
              <p className="font-semibold text-slate-900">一、切題與立場</p>
              <p className="text-slate-700 leading-relaxed">
                開首清楚回應題目提問及指定時期，判斷立場清晰，並兼顧不同角度或正反兩面。
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white/90 p-2.5 space-y-1">
              <p className="font-semibold text-slate-900">二、史實舉例</p>
              <p className="text-slate-700 leading-relaxed">
                引用準確的歷史人物、事件、條約或年份支持論點，切忌空泛描述或出現年代錯置。
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white/90 p-2.5 space-y-1">
              <p className="font-semibold text-slate-900">三、PEEL 結構與表達</p>
              <p className="text-slate-700 leading-relaxed">
                每段按「觀點（P）→ 史實（E）→ 解釋（E）→ 扣題（L）」鋪排，語句通順清晰。
              </p>
            </div>
          </div>
        ) : (
          <>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-300 text-slate-700">
                <th className="py-1.5 pr-3 font-semibold">評級層級</th>
                <th className="py-1.5 pr-3 font-semibold">一、切題與論證</th>
                <th className="py-1.5 pr-3 font-semibold">二、史實與時空覆蓋</th>
                <th className="py-1.5 pr-3 font-semibold">三、結構與表達</th>
                <th className="py-1.5 font-semibold">升階突破關鍵</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {HKDSE_ESSAY_RUBRIC_CRITERIA.map((row) => (
                <tr key={row.band}>
                  <td className="py-2 pr-3 font-semibold whitespace-nowrap align-top">
                    {ESSAY_GRADE_BAND_META[row.band].label}
                    <div className="font-normal text-slate-500">{row.tier}</div>
                  </td>
                  <td className="py-2 pr-3 leading-relaxed align-top">{row.argument}</td>
                  <td className="py-2 pr-3 leading-relaxed align-top">{row.evidence}</td>
                  <td className="py-2 pr-3 leading-relaxed align-top">{row.structure}</td>
                  <td className="py-2 leading-relaxed align-top text-slate-800">{row.upgradeTip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-2">
          <p className="font-semibold text-slate-800">🧭 六大 HKDSE 卷二題型批改重心一覽：</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ESSAY_TYPES.map((typeKey) => {
              const guide = HKDSE_QUESTION_TYPE_RUBRIC_GUIDES[typeKey];
              const isCurrent = typeKey === activeEssayType;
              return (
                <div
                  key={typeKey}
                  className={`rounded-lg border p-2.5 space-y-1 ${
                    isCurrent
                      ? "border-blue-300 bg-blue-50/70"
                      : "border-slate-200 bg-white/80"
                  }`}
                >
                  <p className="font-semibold text-slate-900">{ESSAY_TYPE_LABELS[typeKey]}</p>
                  <p className="text-slate-700 leading-relaxed">{guide.highBandCriteria}</p>
                  <p className="text-amber-900 leading-relaxed">
                    <span className="font-semibold">留意：</span>
                    {guide.capTrigger}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="font-semibold text-slate-800">⚖️ 高階比較準則工具箱（Level 5+ 常用權衡維度）：</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {ESSAY_COMPARISON_TOOLKIT.map((tool) => (
              <div key={tool.id} className="rounded-lg border border-slate-200 bg-white/80 p-2">
                <p className="font-semibold text-slate-800">{tool.title}</p>
                <p className="text-slate-600 mt-0.5 leading-relaxed">{tool.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-950">
          <p className="font-semibold">⚠️ DSE 常見封頂檢查規則（系統自動護欄）：</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {HKDSE_BAND_CAP_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
          </>
        )}

        <p className="text-[11px] text-slate-500 leading-relaxed">
          {isJunior ? ESSAY_JUNIOR_FEEDBACK_DISCLAIMER : ESSAY_FEEDBACK_DISCLAIMER}
        </p>
      </div>
    </details>
  );
}
