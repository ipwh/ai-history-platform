import { NextResponse } from "next/server";

import { handleRoute, privateResponseHeaders } from "@/server/http";
import { listStudentEssayRecords } from "@/server/repositories/essays";
import { requireSeniorEssayAccess } from "@/server/services/essay-access";
import { buildStudentEssayPortfolioPdf } from "@/server/services/essay-export";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const actor = await requireSeniorEssayAccess(request, url.searchParams.get("learnerId"));
    const records = listStudentEssayRecords(actor.learnerId);
    const label = actor.user
      ? [actor.user.className, actor.user.studentNumber, actor.user.name || actor.user.email]
          .filter(Boolean)
          .join(" ")
      : actor.learnerId;

    const pdf = await buildStudentEssayPortfolioPdf(records, label);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `dse-history-essay-portfolio-${dateStamp}.pdf`;

    return new NextResponse(new Uint8Array(pdf), {
      status: 200,
      headers: privateResponseHeaders({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      }),
    });
  });
}
