import { createFileRoute } from "@tanstack/react-router";
import { openReceipt } from "@/lib/edubharat/power-api";

export const Route = createFileRoute("/receipt/$token")({
  loader: ({ params }) => openReceipt({ data: { token: params.token } }),
  head: ({ loaderData }) => ({ meta: [{ title: loaderData ? `Fee receipt ${loaderData.receiptNo}` : "Fee receipt" }, { name: "robots", content: "noindex, nofollow" }, { name: "referrer", content: "no-referrer" }] }),
  component: Receipt,
});

function Receipt() {
  const row = Route.useLoaderData();
  if (!row) return <main className="grid min-h-dvh place-items-center bg-bg px-6 text-center"><p>This receipt was not found. Ask the school to send the link again.</p></main>;
  const lines: [string, string][] = [["Student / विद्यार्थी", row.child], ["Class / कक्षा", row.classLabel], ["Roll no. / रोल नं.", row.rollNo], ["For / किसकी फीस", row.title], ["Paid on / तारीख़", new Date(`${row.paidOn}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })], ["Paid by / कैसे", [row.method, row.reference ? `ending ${row.reference}` : ""].filter(Boolean).join(", ")], ["Session / सत्र", row.year]];
  return (
    <main className="min-h-dvh bg-bg px-4 py-6 text-[#17224d]">
      <article className="mx-auto max-w-md overflow-hidden rounded-card border border-[#145a41] bg-white">
        <div className="bg-[#145a41] px-5 py-4 text-white"><h1 className="text-2xl leading-tight">{row.school}</h1><p className="text-sm text-white/85">{row.district}</p></div>
        <div className="p-5">
          <p className="flex items-baseline justify-between gap-3"><span className="text-lg font-semibold">Fee receipt / फीस रसीद</span><span className="font-semibold">{row.receiptNo}</span></p>
          <p className="mt-3 rounded-xl bg-[#e2f3eb] p-4 text-center"><span className="block text-[2.4rem] leading-none font-bold text-[#14694b] tabular-nums">₹{(row.amountPaise / 100).toLocaleString("en-IN")}</span><span className="mt-1 block font-semibold text-[#14694b]">Paid / जमा</span></p>
          <dl className="mt-4">{lines.filter(([, value]) => value).map(([label, value]) => <div key={label} className="flex justify-between gap-4 border-b border-[#d9e0ec] py-2"><dt className="text-[#56617f]">{label}</dt><dd className="text-right font-semibold">{value}</dd></div>)}</dl>
          <p className="mt-4 text-sm text-[#56617f]">This is the school's own record of money it received. Questions about it go to the school office.</p>
        </div>
      </article>
      <button type="button" onClick={() => window.print()} className="no-print mx-auto mt-4 block min-h-12 w-full max-w-md rounded-xl bg-green font-semibold text-green-ink">Print or save PDF</button>
    </main>
  );
}
