import { describe, expect, it } from "vitest";

import { getScopedDseHotspotTip } from "@/lib/history-scaffolds";

describe("getScopedDseHotspotTip", () => {
  it("scopes hs-topic-4 Interwar (1919–1939) prompts away from Cold War and 1900–1914 Balkan angles", () => {
    const tip = getScopedDseHotspotTip(
      "hs-topic-4",
      "兩次大戰間集體安全機制失效的主因：以國際聯盟與綏靖政策為例（1919–1939）",
    );
    expect(tip).not.toBeNull();
    const combined = [...tip!.frequentAngles, ...tip!.overlookedAngles].join(" ");
    expect(combined).toContain("國聯");
    expect(combined).toContain("綏靖");
    expect(combined).not.toContain("冷戰");
    expect(combined).not.toContain("巴爾幹危機");
  });

  it("scopes hs-topic-4 Pre-WWI (1900–1914) prompts to WWI causes only", () => {
    const tip = getScopedDseHotspotTip("hs-topic-4", "1900–1914 年巴爾幹危機與同盟體系如何導致第一次世界大戰？");
    const combined = [...tip!.frequentAngles, ...tip!.overlookedAngles].join(" ");
    expect(combined).toContain("巴爾幹危機");
    expect(combined).not.toContain("冷戰");
  });

  it("scopes hs-topic-4 Cold War prompts away from Interwar/WWI angles", () => {
    const tip = getScopedDseHotspotTip("hs-topic-4", "評估冷戰時期古巴導彈危機與緩和政策的影響");
    const combined = [...tip!.frequentAngles, ...tip!.overlookedAngles].join(" ");
    expect(combined).toContain("冷戰");
    expect(combined).not.toContain("巴爾幹危機");
  });

  it("falls back to topic-level tip when no single sub-period dominates or for other topics", () => {
    const fallback4 = getScopedDseHotspotTip("hs-topic-4", "二十世紀國際衝突總論");
    expect(fallback4?.overlookedAngles.join(" ")).toContain("冷戰");

    const topic1 = getScopedDseHotspotTip("hs-topic-1", "戰後香港工業化");
    expect(topic1?.topicId).toBe("hs-topic-1");

    expect(getScopedDseHotspotTip("unknown-topic", "test")).toBeNull();
  });
});
