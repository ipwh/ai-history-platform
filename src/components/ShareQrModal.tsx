"use client";

import { useMemo, useState } from "react";

import { encodeQrMatrix } from "@/lib/qr-svg";

interface ShareQrModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  relativePath: string;
  onClose: () => void;
}

export function ShareQrModal({
  open,
  title,
  subtitle,
  relativePath,
  onClose,
}: ShareQrModalProps) {
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return relativePath;
    return `${window.location.origin}${relativePath.startsWith("/") ? relativePath : `/${relativePath}`}`;
  }, [relativePath]);

  const matrix = useMemo(() => encodeQrMatrix(shareUrl), [shareUrl]);

  if (!open) return null;

  const modules = matrix.length;
  const quiet = 4;
  const total = modules + quiet * 2;

  async function handleCopy() {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
        return;
      }
    } catch {
      // Fallback below
    }
    try {
      const input = document.createElement("input");
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore if blocked
    }
  }

  return (
    <div
      className="qr-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
      onClick={onClose}
    >
      <div
        className={`card qr-modal-card ${fullscreen ? "qr-modal-card--fullscreen" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">課堂一鍵派發</p>
            <h2 id="qr-modal-title" className="text-lg font-bold">
              {title}
            </h2>
            {subtitle && <p className="text-meta mt-0.5">{subtitle}</p>}
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            關閉
          </button>
        </div>

        <div className="flex flex-col items-center gap-3 py-3">
          <div className="rounded-xl border border-gray-200 bg-white p-3 shadow-sm">
            <svg
              viewBox={`0 0 ${total} ${total}`}
              width={fullscreen ? 360 : 220}
              height={fullscreen ? 360 : 220}
              role="img"
              aria-label={`課堂派發二維碼：${title}`}
            >
              <rect width={total} height={total} fill="#ffffff" />
              <g fill="#161c28">
                {matrix.map((row, r) =>
                  row.map((on, c) =>
                    on ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c + quiet}
                        y={r + quiet}
                        width={1}
                        height={1}
                      />
                    ) : null,
                  ),
                )}
              </g>
            </svg>
          </div>
          <p className="text-meta text-center">
            學生以學校 iPad 相機掃描二維碼並登入 Google 帳戶後，將直接進入指定學習內容。
          </p>
          <code className="w-full break-all rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
            {shareUrl}
          </code>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            className="btn"
            onClick={() => setFullscreen((prev) => !prev)}
          >
            {fullscreen ? "縮小檢視" : "全屏投影"}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleCopy}>
            {copied ? "✓ 已複製連結" : "複製連結"}
          </button>
        </div>
      </div>
    </div>
  );
}
