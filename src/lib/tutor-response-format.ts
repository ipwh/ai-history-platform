export interface TutorResponseSections {
  content: string;
  coreKnowledge: string | null;
  selfCheckQuestion: string | null;
}

function extractSection(
  content: string,
  marker: string,
  maxLength: number,
  allowMultiLine = false,
): { content: string; value: string | null } {
  const lines = content.split(/\r?\n/);
  const markerIndex = lines.findIndex((line) => line.trim() === marker);
  if (markerIndex < 0) return { content, value: null };

  if (!allowMultiLine) {
    const value = lines[markerIndex + 1]?.trim() ?? "";
    const followingLine = lines[markerIndex + 2]?.trim();
    if (
      value.length === 0 ||
      value.length > maxLength ||
      (followingLine !== undefined && followingLine.length > 0)
    ) {
      return { content, value: null };
    }

    const start = markerIndex > 0 && lines[markerIndex - 1]?.trim() === ""
      ? markerIndex - 1
      : markerIndex;
    const end = followingLine === "" ? markerIndex + 3 : markerIndex + 2;
    return {
      content: [...lines.slice(0, start), ...lines.slice(end)]
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim(),
      value,
    };
  }

  // 多行區塊：從 marker 下一行起收集，直至遇上空白行或另一個 `【…】` 標題為止。
  const collected: string[] = [];
  let cursor = markerIndex + 1;
  while (cursor < lines.length) {
    const line = lines[cursor] ?? "";
    const trimmed = line.trim();
    if (trimmed.length === 0) break;
    if (/^【[^】]+】/.test(trimmed)) break;
    collected.push(trimmed);
    cursor += 1;
  }

  const value = collected.join("\n").trim();
  if (value.length === 0 || value.length > maxLength) {
    return { content, value: null };
  }

  const start = markerIndex > 0 && lines[markerIndex - 1]?.trim() === ""
    ? markerIndex - 1
    : markerIndex;
  const end = lines[cursor]?.trim() === "" ? cursor + 1 : cursor;
  return {
    content: [...lines.slice(0, start), ...lines.slice(end)]
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    value,
  };
}

/** Extracts the two explicitly marked learning blocks while preserving unmarked answers. */
export function parseTutorResponseSections(content: string): TutorResponseSections {
  const selfCheck = extractSection(content, "【自我檢查題】", 240, false);
  const coreKnowledge = extractSection(
    selfCheck.content,
    "【核心知識】",
    600,
    true,
  );
  return {
    content: coreKnowledge.content,
    coreKnowledge: coreKnowledge.value,
    selfCheckQuestion: selfCheck.value,
  };
}

export function buildTutorSelfCheckSubmission(question: string, answer: string): string {
  const trimmedQuestion = question.trim();
  const trimmedAnswer = answer.trim();
  if (trimmedQuestion.length === 0 || trimmedAnswer.length === 0) return "";

  return [
    "【自我檢查作答】",
    `題目：${trimmedQuestion}`,
    `我的答案：${trimmedAnswer}`,
    "",
    "請按本對話可見的教材依據，給我形成性回饋：指出一項答得準確的重點、一項仍需補充或修正之處，以及一個下一步提示。若教材不足以判斷，請明確說明。不要給分數或完整標準答案。",
  ].join("\n");
}
