import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, Mail, MapPin, Phone, X } from "lucide-react";
import { Mark } from "@/components/edu/bits";
import { openSite, sitePhoto } from "@/lib/edubharat/studio-api";
import { LangSwitch, useSay } from "@/components/edu/public";
import { tr } from "@/components/edu/words";

export const Route = createFileRoute("/school/$org")({
  loader: ({ params }) => openSite({ data: { org: params.org } }),
  head: ({ loaderData: page }) => ({
    meta: page
      ? [{ title: `${page.name}, ${page.city}` }, { name: "description", content: page.site.line || page.site.about.slice(0, 150) }, { property: "og:title", content: page.name }, { property: "og:description", content: page.site.line || page.site.about.slice(0, 150) }]
      : [{ title: "School page" }, { name: "robots", content: "noindex" }],
  }),
  component: SchoolPage,
});

const listed = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean);

function SchoolPage() {
  const page = Route.useLoaderData();
  const { org } = Route.useParams();
  const say = useSay();
  const [view, setView] = useState<{ title: string; image: string } | null>(null);
  if (!page) return <main className="grid min-h-dvh place-items-center bg-bg px-6 text-center"><div><p className="text-lg">{tr("This school page is not open.")}</p><Link to="/" className="mt-3 inline-flex min-h-11 items-center font-semibold text-blue">{tr("Go to Edu Bharat")}</Link></div></main>;
  const { site } = page;
  const tel = site.phone.replace(/[^\d+]/g, "");
  const facts: [string, string][] = [["Board", page.board], ["Medium", page.medium], ["Timings", site.timings], ["Place", [page.city, page.state].filter(Boolean).join(", ")]];
  const band = "mx-auto max-w-5xl px-4 py-9";
  return (
    <main lang={say.lang} className="min-h-dvh bg-bg text-ink">
      <header className="relative overflow-hidden text-white" style={{ background: page.color }}>
        <img src={page.photos[0]?.thumb ?? "/photos/classroom.webp"} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <span aria-hidden className="absolute inset-0 bg-black/30" />
        <div className="relative mx-auto max-w-5xl px-4 pt-4 pb-10">
          <div className="mb-3 flex justify-end"><LangSwitch lang={say.lang} choose={say.choose} className="bg-white/85 !text-[#17224d]" /></div>
          <div className="flex items-center gap-4">
            {page.logo ? <img src={page.logo} alt="" className="h-20 w-20 rounded-2xl bg-white object-contain p-1" /> : null}
            <div><h1 className="text-[2.2rem] leading-[1.08] font-bold md:text-5xl">{page.name}</h1><p className="mt-1 text-white/90">{[page.city, page.state].filter(Boolean).join(", ")}</p></div>
          </div>
          {site.line ? <p className="mt-5 max-w-2xl text-xl leading-snug">{site.line}</p> : null}
          <div className="mt-6 flex flex-wrap gap-2">
            {site.admission ? <Link to="/admit" search={{ org: page.org.replace(/\D/g, "") }} className="inline-flex min-h-12 items-center rounded-xl bg-white px-5 font-semibold text-[#17224d]">{tr("Apply for admission")}</Link> : null}
            {tel ? <a href={`tel:${tel}`} className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/60 px-5 font-semibold"><Phone aria-hidden className="h-5 w-5" />{tr("Call the school")}</a> : null}
            <Link to="/login" search={{ org: page.org }} className="inline-flex min-h-12 items-center px-3 font-semibold">{tr("Parent or student sign in")}</Link>
          </div>
          {site.admission && site.admissionNote ? <p className="mt-4 font-semibold">{site.admissionNote}</p> : null}
        </div>
      </header>
      <dl className="mx-auto grid max-w-5xl grid-cols-2 border-b border-line px-4 md:grid-cols-4">
        {facts.filter(([, value]) => value).map(([label, value]) => <div key={label} className="py-4 pr-3"><dt className="text-sm text-muted">{tr(label)}</dt><dd className="font-semibold">{value}</dd></div>)}
      </dl>
      <section className={`${band} md:grid md:grid-cols-[1.4fr_1fr] md:gap-12`}>
        <div><h2 className="text-2xl">{tr("About the school")}</h2><p className="mt-2 text-lg leading-relaxed whitespace-pre-line">{site.about}</p></div>
        {listed(site.facilities).length ? <div className="mt-8 md:mt-0"><h2 className="text-2xl">{tr("At this school")}</h2><ul className="mt-2">{listed(site.facilities).map((item) => <li key={item} className="border-b border-line py-2.5 last:border-0">{item}</li>)}</ul></div> : null}
      </section>
      {site.message ? <section className="bg-surface"><figure className={band}><blockquote className="max-w-3xl text-xl leading-relaxed whitespace-pre-line">{site.message}</blockquote><figcaption className="mt-3 font-semibold">{site.principal ? tr("{0}, principal", site.principal) : tr("Principal")}</figcaption></figure></section> : null}
      {page.photos.length ? <section className={band}><h2 className="mb-3 text-2xl">{tr("Photos")}</h2><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{page.photos.map((photo) => <button key={photo.id} type="button" className="aspect-square overflow-hidden rounded-xl" onClick={() => void sitePhoto({ data: { org, id: photo.id } }).then((full) => setView({ title: photo.title, image: full.image })).catch(() => undefined)}><img src={photo.thumb} alt={photo.title || tr("School photo")} loading="lazy" className="h-full w-full object-cover" /></button>)}</div></section> : null}
      {listed(site.results).length ? <section className={band}><h2 className="text-2xl">{tr("Results")}</h2><ul className="mt-2 max-w-3xl">{listed(site.results).map((item) => <li key={item} className="border-b border-line py-2.5 text-lg last:border-0">{item}</li>)}</ul></section> : null}
      {page.notices.length ? <section className={band}><h2 className="text-2xl">{tr("Notices")}</h2><ul className="mt-2 max-w-3xl">{page.notices.map((notice) => <li key={notice.on + notice.title} className="border-b border-line py-3 last:border-0"><p className="text-sm text-muted">{new Date(`${notice.on}T00:00:00Z`).toLocaleDateString(say.hi ? "hi-IN" : "en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</p><p className="font-semibold">{notice.title}</p><p>{notice.body}</p></li>)}</ul></section> : null}
      {site.address || tel || site.email || site.map ? (
        <section className="bg-surface"><div className={band}>
          <h2 className="text-2xl">{tr("Visit or contact")}</h2>
          <ul className="mt-2 grid gap-1">
            {site.address ? <li className="flex min-h-11 items-center gap-3"><MapPin aria-hidden className="h-5 w-5 shrink-0 text-muted" />{site.address}</li> : null}
            {tel ? <li><a className="flex min-h-11 items-center gap-3 font-semibold text-blue" href={`tel:${tel}`}><Phone aria-hidden className="h-5 w-5 shrink-0" />{site.phone}</a></li> : null}
            {site.email ? <li><a className="flex min-h-11 items-center gap-3 font-semibold break-all text-blue" href={`mailto:${site.email}`}><Mail aria-hidden className="h-5 w-5 shrink-0" />{site.email}</a></li> : null}
            {site.timings ? <li className="flex min-h-11 items-center gap-3"><Clock aria-hidden className="h-5 w-5 shrink-0 text-muted" />{site.timings}</li> : null}
          </ul>
          {site.map ? <a className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-semibold" href={site.map} target="_blank" rel="noopener noreferrer nofollow">{tr("Open in Google Maps")}</a> : null}
        </div></section>
      ) : null}
      <footer className="px-4 py-6 text-sm text-muted"><Link to="/" className="mx-auto flex max-w-5xl items-center gap-2"><Mark className="h-7 w-7" />{tr("This page is written by the school and runs on Edu Bharat.")}</Link></footer>
      {view ? <div role="dialog" aria-modal="true" aria-label={view.title || tr("School photo")} className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-3" onClick={() => setView(null)}><img src={view.image} alt={view.title} className="max-h-[88dvh] max-w-full rounded-lg object-contain" /><button type="button" autoFocus aria-label={tr("Close photo")} className="absolute top-3 right-3 grid h-12 w-12 place-items-center rounded-full bg-black/60 text-white"><X aria-hidden className="h-6 w-6" /></button></div> : null}
    </main>
  );
}
