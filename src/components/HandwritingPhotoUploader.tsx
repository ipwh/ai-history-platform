"use client";

import { useRef, useState } from "react";

import { getLearnerId } from "@/lib/api-client";

interface HandwritingOcrResponse {
  text: string;
  provider: "vision-llm" | "google-vision" | "demo";
  warnings: string[];
  error?: string;
}

async function compressImageForOcr(file: File): Promise<File> {
  if (typeof window === "undefined" || !file.type.startsWith("image/")) {
    return file;
  }
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("讀取圖片失敗"));
      reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("解碼圖片失敗"));
      el.src = dataUrl;
    });

    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height, 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.84),
    );
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
      type: "image/jpeg",
    });
  } catch {
    return file;
  }
}

export function HandwritingPhotoUploader({
  contextHint,
  buttonLabel = "📷 拍照／上載手寫答題紙（OCR 轉錄）",
  onTranscribed,
}: {
  contextHint: "essay" | "dbq";
  buttonLabel?: string;
  onTranscribed: (text: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [recognizing, setRecognizing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const selected = Array.from(fileList).slice(0, 3);
    setRecognizing(true);
    setError(null);
    setNotice(null);

    try {
      const compressed = await Promise.all(selected.map((f) => compressImageForOcr(f)));
      const form = new FormData();
      form.append("contextHint", contextHint);
      form.append("learnerId", getLearnerId());
      for (const file of compressed) {
        form.append("files", file);
      }

      const res = await fetch("/api/handwriting/ocr", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as HandwritingOcrResponse;
      if (!res.ok) {
        throw new Error(data.error || "手寫文字辨識失敗，請稍後再試。");
      }

      if (data.text) {
        onTranscribed(data.text);
      }
      const warnSuffix = data.warnings?.length ? `（${data.warnings.join("；")}）` : "";
      setNotice(
        `已完成 ${selected.length} 頁手寫相片轉錄，請先核對人名、年份與錯字再按提交批改${warnSuffix}。`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "手寫文字辨識失敗");
    } finally {
      setRecognizing(false);
      event.target.value = "";
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          capture="environment"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e)}
        />
        <button
          type="button"
          className="btn btn-sm"
          disabled={recognizing}
          onClick={() => inputRef.current?.click()}
        >
          {recognizing ? "正在辨識手寫文字…" : buttonLabel}
        </button>
        <span className="text-[11px] text-slate-500">
          支援最多 3 頁手寫紙張照片（只作即時轉錄，不會永久保存相片）
        </span>
      </div>
      {notice && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-900">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
