import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { toCsv } from "@/features/transactions/csv";
import { parseMonth } from "@/features/transactions/month";
import { getFilteredTransactions } from "@/features/transactions/queries";
import { filtersSchema } from "@/features/transactions/schemas";

/** HU-5: CSV of the current filters. */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });

  const params = filtersSchema.parse(Object.fromEntries(request.nextUrl.searchParams));
  const month = parseMonth(params.mes);
  const txs = await getFilteredTransactions({ month, kind: params.tipo, categoryId: params.categoria, q: params.q });

  return new NextResponse(toCsv(txs), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="mycash-${month}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
