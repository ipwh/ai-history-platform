import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  classifyHistDbqFile,
  DEFAULT_HIST_SCAN_OPTIONS,
} from "@/lib/hist-dbq-scanner";
import { closeDefaultDatabase, getDb } from "@/server/db/connection";
import { listDbqMediaItems, listDbqReferenceSamples } from "@/server/repositories/dbq";
import {
  mirrorDbqAssetToGcs,
  restoreDbqAssetFromGcs,
} from "@/server/storage/dbq-asset-gcs-mirror";

/** 產生有效且大於 4 KB 的真實 PNG 影像（供 DOCX 內嵌圖片擷取測試使用） */
function makeValidLargePngBuffer(width = 128, height = 128): Buffer {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  function crc32(buf: Buffer): number {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      crc ^= buf[i];
      for (let b = 0; b < 8; b += 1) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function makeChunk(type: string, data: Buffer): Buffer {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, "ascii");
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowStride = 1 + width * 3;
  const raw = Buffer.alloc(rowStride * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * rowStride;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 3;
      raw[px] = (x * 7 + y * 3) % 256;
      raw[px + 1] = (x * 13 + y * 5) % 256;
      raw[px + 2] = (x * 19 + y * 11) % 256;
    }
  }
  const idat = zlib.deflateSync(raw, { level: 0 });
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", idat),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

async function buildSampleSchoolDocxBuffer(
  heading = "校本資料題：冷戰時期軍備統計與漫畫分析",
): Promise<Buffer> {
  const zip = new JSZip();
  const pngBytes = makeValidLargePngBuffer(140, 140);
  expect(pngBytes.byteLength).toBeGreaterThan(4096);

  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );

  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );

  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>
</Relationships>`,
  );

  zip.file("word/media/image1.png", pngBytes);

  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
            xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
            xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
            xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    <w:p><w:r><w:t>${heading}</w:t></w:r></w:p>
    <w:p><w:r><w:drawing><wp:inline><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:blipFill><a:blip r:embed="rIdImg1"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>
    <w:tbl>
      <w:tr>
        <w:tc><w:p><w:r><w:t>年份</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>美國國防開支</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>蘇聯國防開支</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>1950</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>145</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:t>155</w:t></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>1960</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>455</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>380</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
  </w:body>
</w:document>`,
  );

  return zip.generateAsync({ type: "nodebuffer" });
}

async function buildSamplePublisherPipeDocxBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>|題號|資料|題目|分值|</w:t></w:r></w:p>
    <w:p><w:r><w:t>|Q1|資料A漫畫顯示1938年慕尼黑協定後歐洲局勢緊張|根據資料A，試推斷作者對綏靖政策的態度。（3分）試就你所知，分析集體安全失敗的原因。（6分）|3+6|</w:t></w:r></w:p>
  </w:body>
</w:document>`,
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

describe("HIST 資料夾 DBQ 素材掃描、DOCX 擷取、出版社隔離及 GCS 鏡像", () => {
  let tempDir: string;
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    closeDefaultDatabase();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "hk-history-hist-dbq-"));
    for (const key of [
      "APP_DATABASE_PATH",
      "APP_UPLOADS_DIR",
      "HISTORY_ALLOW_UNSAFE_DEMO_MODE",
      "AUTH_SECRET",
      "GOOGLE_CLIENT_ID",
      "GOOGLE_CLIENT_SECRET",
      "BACKUP_BUCKET",
      "BACKUP_ENABLED",
    ]) {
      savedEnv[key] = process.env[key];
    }
    process.env.APP_DATABASE_PATH = path.join(tempDir, "test.db");
    process.env.APP_UPLOADS_DIR = path.join(tempDir, "uploads");
    process.env.HISTORY_ALLOW_UNSAFE_DEMO_MODE = "true";
    delete process.env.AUTH_SECRET;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.BACKUP_BUCKET;
    process.env.BACKUP_ENABLED = "false";
    getDb();
  });

  afterEach(() => {
    closeDefaultDatabase();
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("路徑分類器正確分流地圖／校本教材／出版社題庫，並自動排除名單、佳作與不教課題", () => {
    const hkMap = classifyHistDbqFile({
      relativePath: "HIST/高中/地圖/1 香港的現代化與蛻變/Theme A-p120-map-C.jpg",
      size: 237239,
    });
    expect(hkMap.track).toBe("media-image");
    expect(hkMap.stage).toBe("senior");
    expect(hkMap.topicId).toBe("hs-topic-1");
    expect(hkMap.sourceType).toBe("map");
    expect(hkMap.title).toContain("香港的現代化與蛻變 地圖");

    const conflictMap = classifyHistDbqFile({
      relativePath: "HIST/高中/地圖/4 主要衝突與和平的訴求/Theme B-p104-map-C.jpg",
      size: 917099,
    });
    expect(conflictMap.track).toBe("media-image");
    expect(conflictMap.stage).toBe("senior");
    expect(conflictMap.topicId).toBe("hs-topic-4");
    expect(conflictMap.sourceType).toBe("map");

    const juniorMap = classifyHistDbqFile({
      relativePath: "HIST/初中/中三/課題9 20 世紀的國際紛爭及危機 (I) — 兩次世界大戰/參考資料/其它教學材料/地圖/1900年歐洲.png",
      size: 28545,
    });
    expect(juniorMap.track).toBe("media-image");
    expect(juniorMap.stage).toBe("junior");
    expect(juniorMap.topicId).toBe("topic-9");
    expect(juniorMap.sourceType).toBe("map");

    const introMap = classifyHistDbqFile({
      relativePath: "HIST/高中/地圖/0 引言︰現代世界的孕育/Theme A-p14-map-C.jpg",
      size: 620519,
    });
    expect(introMap.track).toBe("skip");

    const seAsiaRef = classifyHistDbqFile({
      relativePath: "HIST/高中/雅集問題庫/引言及主題甲：二十世紀亞洲的現代化與蛻變/3.2 東南亞/dbq.docx",
      size: 50000,
    });
    expect(seAsiaRef.track).toBe("skip");

    const studentWork = classifyHistDbqFile({
      relativePath: "HIST/初中/高階思維/2526/佳作/IMG_0003.png",
      size: 2227884,
    });
    expect(studentWork.track).toBe("skip");

    const rosterExcel = classifyHistDbqFile({
      relativePath: "HIST/高中/F.4_HIST_修讀名單.xlsx",
      size: 10262,
    });
    expect(rosterExcel.track).toBe("skip");

    const adminFile = classifyHistDbqFile({
      relativePath: "HIST/其它文件/早讀/早讀素材.docx",
      size: 30000,
    });
    expect(adminFile.track).toBe("skip");

    const schoolDocx = classifyHistDbqFile({
      relativePath: "HIST/初中/中三/課題10 20 世紀的國際紛爭及危機 (II) — 冷戰及後冷戰時代/課題10校本課業.docx",
      size: 120000,
    });
    expect(schoolDocx.track).toBe("school-docx");
    expect(schoolDocx.stage).toBe("junior");
    expect(schoolDocx.topicId).toBe("topic-10");

    const aristoDbq = classifyHistDbqFile({
      relativePath: "HIST/高中/雅集問題庫/主題乙：二十世紀世界的衝突與合作/4.2 兩次世界大戰/雅集資料題.docx",
      size: 90000,
    });
    expect(aristoDbq.track).toBe("publisher-ref-docx");
    expect(aristoDbq.stage).toBe("senior");
    expect(aristoDbq.topicId).toBe("hs-topic-4");
    expect(aristoDbq.originType).toBe("publisher");

    const aristoEssay = classifyHistDbqFile({
      relativePath: "HIST/高中/雅集書本論述題/4.2_interwar_essay-ans/essay.docx",
      size: 80000,
    });
    expect(aristoEssay.track).toBe("skip");

    const mockPp1 = classifyHistDbqFile({
      relativePath: "HIST/高中/模擬試題/2026-HIST-HKDSE_MT-PP1_Q&A_CHI.docx",
      size: 90000,
    });
    expect(mockPp1.track).toBe("publisher-ref-docx");
    expect(mockPp1.stage).toBe("senior");

    const mockPp2 = classifyHistDbqFile({
      relativePath: "HIST/高中/模擬試題/2026-HIST-HKDSE_MT-PP2_Q&A_CHI.docx",
      size: 90000,
    });
    expect(mockPp2.track).toBe("skip");

    const exhibDefault = classifyHistDbqFile(
      {
        relativePath: "HIST/初中/課題8 直至二十世紀初香港的成長與發展/old files/太古「信望香港 信望未來」展覽/PXL_20210829_030159368.jpg",
        size: 560641,
      },
      DEFAULT_HIST_SCAN_OPTIONS,
    );
    expect(exhibDefault.track).toBe("skip");

    const exhibIncluded = classifyHistDbqFile(
      {
        relativePath: "HIST/初中/課題8 直至二十世紀初香港的成長與發展/old files/太古「信望香港 信望未來」展覽/PXL_20210829_030159368.jpg",
        size: 560641,
      },
      { ...DEFAULT_HIST_SCAN_OPTIONS, includeExhibitionPhotos: true },
    );
    expect(exhibIncluded.track).toBe("media-image");
    expect(exhibIncluded.topicId).toBe("topic-8");
  });

  it("import-docx API 擷取 DOCX 內嵌圖像與數據表、自動產生 SVG 圖表，並支援重複去重與批次核實", async () => {
    const docxBuffer = await buildSampleSchoolDocxBuffer();
    const importRoute = await import("@/app/api/teacher/dbq/media/import-docx/route");
    const batchVerifyRoute = await import("@/app/api/teacher/dbq/media/batch-verify/route");

    const makeFormReq = () => {
      const form = new FormData();
      form.append(
        "file",
        new File([new Uint8Array(docxBuffer)], "冷戰軍備校本課業.docx", {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        }),
      );
      form.append(
        "relativePath",
        "HIST/初中/中三/課題10 20 世紀的國際紛爭及危機 (II) — 冷戰及後冷戰時代/冷戰軍備校本課業.docx",
      );
      return new Request("http://localhost/api/teacher/dbq/media/import-docx", {
        method: "POST",
        body: form,
      });
    };

    const firstRes = await importRoute.POST(makeFormReq());
    expect(firstRes.status).toBe(201);
    const firstBody = (await firstRes.json()) as {
      createdImages: number;
      createdTables: number;
      createdItemIds: string[];
      skippedDuplicates: number;
      items: { id: string; stage: string; topicId: string; sourceType: string; assetId: string | null; chartData: unknown }[];
    };
    expect(firstBody.createdImages).toBe(1);
    expect(firstBody.createdTables).toBe(1);
    expect(firstBody.skippedDuplicates).toBe(0);
    expect(firstBody.createdItemIds).toEqual(firstBody.items.map((item) => item.id));
    expect(firstBody.items[0]?.stage).toBe("junior");
    expect(firstBody.items[0]?.topicId).toBe("topic-10");
    expect(firstBody.items[0]?.assetId).toBeTruthy();
    expect(firstBody.items[1]?.sourceType).toBe("chart");
    expect(firstBody.items[1]?.chartData).not.toBeNull();

    // 第二次匯入同一份 DOCX 應自動略過重複項目
    const secondRes = await importRoute.POST(makeFormReq());
    expect(secondRes.status).toBe(201);
    const secondBody = (await secondRes.json()) as {
      createdImages: number;
      createdTables: number;
      createdItemIds: string[];
      skippedDuplicates: number;
    };
    expect(secondBody.createdImages).toBe(0);
    expect(secondBody.createdTables).toBe(0);
    expect(secondBody.skippedDuplicates).toBe(2);
    expect(secondBody.createdItemIds).toEqual([]);

    const storedItems = listDbqMediaItems();
    expect(storedItems).toHaveLength(2);
    expect(storedItems.every((i) => !i.verifiedForStudents)).toBe(true);

    // 批次核實
    const verifyRes = await batchVerifyRoute.POST(
      new Request("http://localhost/api/teacher/dbq/media/batch-verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ids: storedItems.map((i) => i.id),
          verifiedForStudents: true,
        }),
      }),
    );
    expect(verifyRes.status).toBe(200);
    const verifyBody = (await verifyRes.json()) as { updatedCount: number };
    expect(verifyBody.updatedCount).toBe(2);
    expect(listDbqMediaItems().every((i) => i.verifiedForStudents)).toBe(true);
  });

  it("一般檔名的 DOCX 使用教師選定課題並保持未核實", async () => {
    const docxBuffer = await buildSampleSchoolDocxBuffer();
    const importRoute = await import("@/app/api/teacher/dbq/media/import-docx/route");
    const form = new FormData();
    form.append("file", new File([new Uint8Array(docxBuffer)], "source.docx"));
    form.append("relativePath", "source.docx");
    form.append("stage", "senior");
    form.append("topicId", "hs-topic-2");
    const response = await importRoute.POST(new Request("http://localhost/api/teacher/dbq/media/import-docx", {
      method: "POST",
      body: form,
    }));
    expect(response.status).toBe(201);
    const body = await response.json() as { items: { stage: string; topicId: string; verifiedForStudents: boolean }[] };
    expect(body.items).toHaveLength(2);
    expect(body.items.every((item) => item.stage === "senior" && item.topicId === "hs-topic-2" && !item.verifiedForStudents)).toBe(true);
  });

  it("一般 DOCX 圖像匯入拒絕出版社路徑及被改名的出版社文件", async () => {
    const importRoute = await import("@/app/api/teacher/dbq/media/import-docx/route");
    const schoolDocx = await buildSampleSchoolDocxBuffer();
    const publisherTextDocx = await buildSampleSchoolDocxBuffer("雅集出版社模擬試題：資料A及問題");

    const makeRequest = (buffer: Buffer, fileName: string, relativePath: string) => {
      const form = new FormData();
      form.append("file", new File([new Uint8Array(buffer)], fileName));
      form.append("relativePath", relativePath);
      return new Request("http://localhost/api/teacher/dbq/media/import-docx", {
        method: "POST",
        body: form,
      });
    };

    const pathResponse = await importRoute.POST(
      makeRequest(schoolDocx, "source.docx", "HIST/高中/雅集問題庫/source.docx"),
    );
    expect(pathResponse.status).toBe(400);

    const contentResponse = await importRoute.POST(
      makeRequest(publisherTextDocx, "source.docx", "HIST/高中/課題4/source.docx"),
    );
    expect(contentResponse.status).toBe(400);
    expect(listDbqMediaItems()).toHaveLength(0);
  });

  it("references API 支援傳入 relativePath 推斷階段與課題，且不重複寫入相同參考題", async () => {
    const refDocx = await buildSamplePublisherPipeDocxBuffer();
    const refRoute = await import("@/app/api/teacher/dbq/references/route");

    const makeReq = () => {
      const form = new FormData();
      form.append(
        "file",
        new File([new Uint8Array(refDocx)], "雅集資料題.docx", {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        }),
      );
      form.append(
        "relativePath",
        "HIST/高中/雅集問題庫/主題乙：二十世紀世界的衝突與合作/4.2 兩次世界大戰/雅集資料題.docx",
      );
      form.append("originType", "publisher");
      return new Request("http://localhost/api/teacher/dbq/references", {
        method: "POST",
        body: form,
      });
    };

    const res1 = await refRoute.POST(makeReq());
    expect(res1.status).toBe(201);
    const body1 = (await res1.json()) as {
      count: number;
      insertedCount: number;
      skippedDuplicatesCount: number;
    };
    expect(body1.count).toBe(1);
    expect(body1.insertedCount).toBe(1);
    expect(body1.skippedDuplicatesCount).toBe(0);

    const refs = listDbqReferenceSamples();
    expect(refs).toHaveLength(1);
    expect(refs[0]?.stage).toBe("senior");
    expect(refs[0]?.topicId).toBe("hs-topic-4");
    expect(refs[0]?.sampleSummary).toContain("資料類型：");
    expect(refs[0]?.sampleSummary).not.toContain("慕尼黑協定後歐洲局勢緊張");

    const res2 = await refRoute.POST(makeReq());
    expect(res2.status).toBe(201);
    const body2 = (await res2.json()) as {
      insertedCount: number;
      skippedDuplicatesCount: number;
    };
    expect(body2.insertedCount).toBe(0);
    expect(body2.skippedDuplicatesCount).toBe(1);
  });

  it("DBQ 圖片 GCS 鏡像與冷啟動還原正常運作（模擬 BACKUP_BUCKET）", async () => {
    const store = new Map<string, Buffer>();
    const backupConfig = {
      enabled: true,
      bucket: "test-history-backup",
      prefix: "history",
      intervalSeconds: 300,
      minSpacingSeconds: 60,
      restoreOnStart: true,
      preferCloud: false,
    };

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (init?.method === "POST" && url.includes("/upload/storage/v1/b/")) {
        const nameParam = new URL(url).searchParams.get("name") ?? "";
        const buf = Buffer.from(init.body as Uint8Array);
        store.set(nameParam, buf);
        return new Response(JSON.stringify({ name: nameParam }), { status: 200 });
      }
      if ((!init?.method || init.method === "GET") && url.includes("alt=media")) {
        const marker = `/${backupConfig.bucket}/`;
        const idx = url.indexOf(marker);
        const objName = decodeURIComponent(url.slice(idx + marker.length).split("?")[0]);
        const found = store.get(objName);
        if (!found) return new Response("Not Found", { status: 404 });
        return new Response(new Uint8Array(found), { status: 200 });
      }
      return new Response("Unsupported", { status: 400 });
    };

    const sampleBytes = Buffer.from("png-mock-payload");
    const saved = await mirrorDbqAssetToGcs("dbq-assets/dbqimg_abc123.png", sampleBytes, {
      fetchImpl: mockFetch,
      tokenProvider: async () => "fake-token",
      backupConfig,
    });
    expect(saved).toBe(true);
    expect(store.has("history/dbq-assets/dbqimg_abc123.png")).toBe(true);

    const restored = await restoreDbqAssetFromGcs(
      "/tmp/data/uploads/dbq-assets/dbqimg_abc123.png",
      {
        fetchImpl: mockFetch,
        tokenProvider: async () => "fake-token",
        backupConfig,
      },
    );
    expect(restored?.equals(sampleBytes)).toBe(true);
  });
});
