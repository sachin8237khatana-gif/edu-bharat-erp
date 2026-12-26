import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Check as Tick, ExternalLink, ImagePlus, Share2, Sparkles, X } from "lucide-react";
import { saveServiceKey } from "@/lib/edubharat/power-api";
import { checkSocialApp, joinTelegram, leaveSocial, pickMeta, postEverywhere, saveLinks, sendAgain, socialDesk, socialOwner, startMeta, writeCaption } from "@/lib/edubharat/social-api";
import { cannotSend, LINK_KINDS, PLACE, type LinkKind, type PostKind } from "@/lib/edubharat/social";
import { Area, Badge, Btn, Card, Check, Empty, Field, Fold, PageTitle, SectionTitle, Waiting } from "./bits";
import { PlaceTile } from "./place-tile";
import { useCampus } from "./provider";
import { takeDraft } from "./social-draft";
import { shrink, useBusy, useLoad, useT } from "./use-load";
import { toast, trLine } from "./words";

/** Instagram takes shapes from 4:5 to 1.91:1. A taller or wider photo gets a plain border instead of losing its edges. */
async function fitShape(data: string): Promise<string> {
  const image = new Image();
  image.src = data;
  await image.decode();
  const shape = image.width / image.height;
  if (shape >= 0.8 && shape <= 1.9) return data;
  const canvas = document.createElement("canvas");
  canvas.width = shape < 0.8 ? Math.ceil(image.height * 0.8) : image.width;
  canvas.height = shape > 1.9 ? Math.ceil(image.width / 1.9) : image.height;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, (canvas.width - image.width) / 2, (canvas.height - image.height) / 2);
  return canvas.toDataURL("image/jpeg", 0.8);
}

/** One post, and the school's own pages. What one school joins is never seen by another. */
export function SocialDesk() {
  const { school } = useCampus();
  const { t } = useT();
  const schoolId = school?.id ?? "";
  const search = useSearch({ strict: false }) as { social?: string };
  const back = search.social ?? "";
  const pick = back.length === 64 ? back : "";
  const navigate = useNavigate();
  const { data, error, reload } = useLoad(`social-${schoolId}-${pick}`, () => socialDesk({ data: { schoolId, pick } }));
  const clear = () => void navigate({ to: "/app", search: { section: "social" }, replace: true });
  if (error) return <Empty action={<Btn kind="line" onClick={() => void reload()}>{t("Try again", "फिर कोशिश करें")}</Btn>}>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening social media", "सोशल मीडिया खुल रहा है")} />;
  const news = back === "no" ? t("Facebook did not give permission, so nothing was joined.", "Facebook ने अनुमति नहीं दी, इसलिए कुछ नहीं जुड़ा।") : back === "none" ? t("This Facebook login has no page. Make a page for the school first.", "इस Facebook लॉगिन में कोई पेज नहीं है। पहले स्कूल का पेज बनाएँ।") : back === "again" || (pick && !data.found.length) ? t("This took too long. Connect once more.", "ज़्यादा देर हो गई। फिर से जोड़ें।") : "";
  return (
    <div>
      <PageTitle title={t("Social media", "सोशल मीडिया")} eyebrow={t("Write once, post everywhere", "एक बार लिखें, हर जगह पोस्ट")} />
      {news ? <p role="status" className="mb-3 rounded-card bg-yellow-tint p-4">{news}</p> : null}
      {data.found.length ? <ChoosePages found={data.found} state={pick} schoolId={schoolId} onDone={clear} /> : null}
      {data.accounts.length ? <Composer desk={data} schoolId={schoolId} onSent={reload} /> : null}
      <Accounts desk={data} schoolId={schoolId} onSaved={reload} />
      {data.posts.length ? <Sent desk={data} schoolId={schoolId} onSaved={reload} /> : null}
    </div>
  );
}
type Desk = Awaited<ReturnType<typeof socialDesk>>;

function ChoosePages({ found, state, schoolId, onDone }: { found: Desk["found"]; state: string; schoolId: string; onDone: () => void }) {
  const { t } = useT();
  const { busy, run } = useBusy();
  const [ids, setIds] = useState<string[]>([]);
  return (
    <Card className="mb-3 ring-2 ring-green">
      <h2 className="text-lg">{t("Which of these belong to this school?", "इनमें से इस स्कूल के कौन से हैं?")}</h2>
      {found.map((row) => <Check key={row.id} label={<span className="flex items-center gap-3 py-1"><PlaceTile kind={row.kind} /><span><span className="block font-semibold">{row.name}</span><span className="text-sm text-muted">{PLACE[row.kind]}</span></span></span>} on={ids.includes(row.id)} onChange={(on) => setIds(on ? [...ids, row.id] : ids.filter((id) => id !== row.id))} />)}
      <Btn className="mt-2 w-full" disabled={busy || !ids.length} onClick={() => void run(async () => { await pickMeta({ data: { schoolId, state, ids } }); toast.success("Connected. You can post now."); onDone(); })}>{t("Join these", "इन्हें जोड़ें")}</Btn>
    </Card>
  );
}

function Composer({ desk, schoolId, onSent }: { desk: Desk; schoolId: string; onSent: () => Promise<void> }) {
  const { hi, t } = useT();
  const { busy, run } = useBusy();
  const [body, setBody] = useState("");
  const [image, setImage] = useState("");
  const [agreed, setAgreed] = useState(false);
  const good = desk.accounts.filter((row) => !row.problem);
  const [off, setOff] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { const draft = takeDraft(); if (draft) { setBody(draft.body); if (draft.image) void fitShape(draft.image).then(setImage); } }, []);
  const chosen = good.filter((row) => !off.includes(row.id));
  const stops = chosen.map((row) => ({ row, why: cannotSend(row.kind, body, Boolean(image)) })).filter((item) => item.why);
  const ready = chosen.filter((row) => !stops.some((item) => item.row.id === row.id));
  const share = async () => {
    const files = image ? [new File([await (await fetch(image)).blob()], "post.jpg", { type: "image/jpeg" })] : undefined;
    const pack = { text: body, ...(files && navigator.canShare?.({ files }) ? { files } : {}) };
    if (!navigator.share) { toast(t("This browser has no share button. Use the app on a phone.", "इस ब्राउज़र में शेयर नहीं है। फ़ोन पर ऐप से करें।")); return; }
    await navigator.share(pack).catch((error: Error) => { if (error.name !== "AbortError") throw error; });
  };
  return (
    <Card className="mb-3">
      <h2 className="mb-2 text-lg">{t("New post", "नई पोस्ट")}</h2>
      <Area label={t("What do you want to say?", "क्या लिखना है?")} value={body} maxLength={5000} onChange={(event) => setBody(event.target.value)} />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Btn kind="line" disabled={busy || body.trim().length < 4} onClick={() => void run(async () => setBody((await writeCaption({ data: { schoolId, about: body, lang: hi ? "hi" : "en" } })).text))}><Sparkles aria-hidden className="h-5 w-5" />{busy ? t("Please wait…", "थोड़ा रुकें…") : t("Write with AI", "एआई से लिखें")}</Btn>
        <Btn kind="line" disabled={busy} onClick={() => file.current?.click()}><ImagePlus aria-hidden className="h-5 w-5" />{image ? t("Change photo", "फ़ोटो बदलें") : t("Add a photo", "फ़ोटो जोड़ें")}</Btn>
      </div>
      <input ref={file} type="file" accept="image/*" aria-label={t("Photo for the post", "पोस्ट की फ़ोटो")} className="sr-only" tabIndex={-1} onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ""; if (picked) void run(async () => { setImage(await fitShape(await shrink(picked, 1080, 620_000))); setAgreed(false); }); }} />
      {image ? (
        <div className="mt-3">
          <div className="relative w-fit"><img src={image} alt={t("The photo of this post", "इस पोस्ट की फ़ोटो")} className="max-h-72 max-w-full rounded-xl" /><button type="button" aria-label={t("Remove the photo", "फ़ोटो हटाएँ")} onClick={() => setImage("")} className="absolute top-2 right-2 grid h-11 w-11 place-items-center rounded-full bg-black/65 text-white"><X className="h-5 w-5" /></button></div>
          <Check label={t("Any child in this photo has the family's permission", "फ़ोटो में जो बच्चे हैं, उनके परिवार की अनुमति है")} on={agreed} onChange={setAgreed} />
        </div>
      ) : null}
      <p className="mt-3 mb-1 font-medium">{t("Post on", "कहाँ पोस्ट करें")}</p>
      <div className="flex flex-wrap gap-2">
        {good.map((row) => {
          const on = !off.includes(row.id);
          return <button key={row.id} type="button" aria-pressed={on} onClick={() => setOff(on ? [...off, row.id] : off.filter((id) => id !== row.id))} className={`flex min-h-12 max-w-full items-center gap-2 rounded-xl border py-1 pr-3 pl-1.5 ${on ? "border-green bg-mint" : "border-line opacity-60"}`}><PlaceTile kind={row.kind} className="h-9 w-9" /><span className="truncate font-semibold">{row.name}</span>{on ? <Tick aria-hidden className="h-4 w-4 shrink-0 text-green" /> : null}</button>;
        })}
      </div>
      {body.trim() || image ? stops.map(({ row, why }) => <p key={row.id} className="mt-2 text-sm text-marigold">{row.name}: {trLine(why)}</p>) : null}
      <Btn className="mt-3 w-full" disabled={busy || !ready.length || (Boolean(image) && !agreed)} onClick={() => void run(async () => {
        const result = await postEverywhere({ data: { schoolId, body, image, ids: ready.map((row) => row.id), origin: window.location.origin } });
        if (result.sent === result.all) toast.success(t(`Posted in ${result.sent} places`, `${result.sent} जगह पोस्ट हो गई`)); else toast.error(t(`Posted in ${result.sent} of ${result.all} places. See below.`, `${result.all} में से ${result.sent} जगह पोस्ट हुई। नीचे देखें।`));
        if (result.sent) { setBody(""); setImage(""); setAgreed(false); }
        await onSent();
      })}>{busy ? t("Posting…", "पोस्ट हो रही है…") : ready.length ? t(`Post in ${ready.length} places`, `${ready.length} जगह पोस्ट करें`) : t("Post", "पोस्ट करें")}</Btn>
      {body.trim() || image ? <Btn kind="ghost" className="mt-1 w-full" disabled={busy || (Boolean(image) && !agreed)} onClick={() => void run(share)}><Share2 aria-hidden className="h-5 w-5" />{t("Share to WhatsApp status, X and others", "WhatsApp स्टेटस, X और बाक़ी पर भेजें")}</Btn> : null}
    </Card>
  );
}

function Accounts({ desk, schoolId, onSaved }: { desk: Desk; schoolId: string; onSaved: () => Promise<void> }) {
  const { t } = useT();
  const { busy, run } = useBusy();
  const [token, setToken] = useState("");
  const [channel, setChannel] = useState("");
  const [links, setLinks] = useState<Partial<Record<LinkKind, string>>>(desk.links);
  return (
    <>
      <SectionTitle title={t("The school's accounts", "स्कूल के अकाउंट")} />
      {desk.accounts.length ? (
        <Card className="mb-3">
          {desk.accounts.map((row) => (
            <div key={row.id} className="flex items-center gap-3 border-b border-line py-2.5 first:pt-0 last:border-0 last:pb-0">
              <PlaceTile kind={row.kind} />
              <span className="min-w-0 flex-1 leading-tight"><a href={row.link} target="_blank" rel="noreferrer" className="block truncate font-semibold">{row.name}</a><span className={`text-sm ${row.problem ? "text-berry" : "text-muted"}`}>{row.problem ? trLine(row.problem) : PLACE[row.kind]}</span></span>
              <Btn kind="ghost" className="px-2 text-berry" disabled={busy} aria-label={`${t("Remove", "हटाएँ")} ${row.name}`} onClick={() => { if (window.confirm(t(`Stop posting to ${row.name} from here?`, `यहाँ से ${row.name} पर पोस्ट करना बंद करें?`))) void run(async () => { await leaveSocial({ data: { schoolId, id: row.id } }); await onSaved(); }); }}>{t("Remove", "हटाएँ")}</Btn>
            </div>
          ))}
        </Card>
      ) : <p className="mb-3 rounded-card bg-mint p-4">{t("Join the school's accounts once. After that, one tap posts in all of them.", "स्कूल के अकाउंट एक बार जोड़ लें। फिर एक बटन से सब पर पोस्ट जाएगी।")}</p>}

      <Card>
        <div className="flex items-center gap-3"><PlaceTile kind="facebook" /><PlaceTile kind="instagram" /><h2 className="text-lg">{t("Facebook page and Instagram", "Facebook पेज और Instagram")}</h2></div>
        {desk.meta ? (
          <>
            <p className="mt-2 text-sm text-muted">{t("Sign in on Facebook's own page and choose the school's page. Instagram joins with it when it is a professional account linked to that page.", "Facebook के अपने पेज पर लॉगिन करके स्कूल का पेज चुनें। Instagram तभी जुड़ेगा जब वह प्रोफ़ेशनल अकाउंट हो और उसी पेज से जुड़ा हो।")}</p>
            <Btn className="mt-3 w-full" disabled={busy} onClick={() => void run(async () => { const { url } = await startMeta({ data: { schoolId, origin: window.location.origin } }); window.location.assign(url); })}>{t("Connect with Facebook", "Facebook से जोड़ें")}</Btn>
          </>
        ) : <p className="mt-2 text-sm text-muted">{t("Edu Bharat's owner has to switch this on once for all schools. It opens here after that.", "इसे Edu Bharat का मालिक एक बार सब स्कूलों के लिए चालू करेगा। उसके बाद यहीं खुल जाएगा।")}</p>}
      </Card>

      <Fold title={t("Telegram channel", "Telegram चैनल")} hint={t("Free, takes five minutes", "मुफ़्त, पाँच मिनट का काम")}>
        <ol className="mb-3 list-decimal space-y-1.5 pl-5">
          <li>{t("In Telegram, open @BotFather, send /newbot and copy the key it gives.", "Telegram में @BotFather खोलें, /newbot भेजें और जो token मिले उसे कॉपी करें।")}</li>
          <li>{t("Open your channel, then Administrators, and add that bot. Let it post messages.", "अपना चैनल खोलें, Administrators में वही बॉट जोड़ें और उसे पोस्ट करने दें।")}</li>
          <li>{t("Write both here.", "दोनों बातें यहाँ लिखें।")}</li>
        </ol>
        <div className="grid gap-2">
          <Field label={t("Bot key", "बॉट का token")} type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} />
          <Field label={t("Channel", "चैनल")} value={channel} placeholder="@myschool" onChange={(event) => setChannel(event.target.value)} />
          <Btn disabled={busy || !token.trim() || !channel.trim()} onClick={() => void run(async () => { await joinTelegram({ data: { schoolId, token, channel } }); setToken(""); setChannel(""); toast.success("Connected. You can post now."); await onSaved(); })}>{t("Connect Telegram", "Telegram जोड़ें")}</Btn>
        </div>
      </Fold>

      <Fold title={t("YouTube, WhatsApp channel, X and LinkedIn", "YouTube, WhatsApp चैनल, X और LinkedIn")} hint={t("Their links show on the school's page", "इनके लिंक स्कूल के पेज पर दिखेंगे")}>
        <p className="mb-2 text-sm text-muted">{t("These do not let an app like this post for free. Use the share button above for them.", "ये साइटें ऐप से मुफ़्त में पोस्ट नहीं करने देतीं। इनके लिए ऊपर का शेयर बटन दबाएँ।")}</p>
        <div className="grid gap-2">
          {LINK_KINDS.map((kind) => <Field key={kind} label={PLACE[kind]} inputMode="url" value={links[kind] ?? ""} placeholder={{ youtube: "youtube.com/@myschool", whatsapp: "whatsapp.com/channel/…", x: "x.com/myschool", linkedin: "linkedin.com/school/myschool" }[kind]} onChange={(event) => setLinks({ ...links, [kind]: event.target.value })} />)}
          <Btn disabled={busy} onClick={() => void run(async () => { await saveLinks({ data: { schoolId, links: links as Record<string, string> } }); toast.success("Saved."); await onSaved(); })}>{t("Save links", "लिंक सहेजें")}</Btn>
        </div>
      </Fold>
    </>
  );
}

function Sent({ desk, schoolId, onSaved }: { desk: Desk; schoolId: string; onSaved: () => Promise<void> }) {
  const { hi, t } = useT();
  const { busy, run } = useBusy();
  return (
    <>
      <SectionTitle title={t("Posted so far", "अब तक की पोस्ट")} />
      {desk.posts.map((post) => (
        <Card key={post.id} className="mb-2">
          <div className="flex gap-3">
            {post.image ? <img src={post.image} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg object-cover" /> : null}
            <div className="min-w-0 flex-1"><p className="line-clamp-2 leading-snug">{post.body || t("Photo only", "सिर्फ़ फ़ोटो")}</p><p className="text-sm text-muted">{new Date(post.at).toLocaleString(hi ? "hi-IN" : "en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p></div>
          </div>
          {post.sends.map((send) => (
            <div key={send.socialId} className="mt-2 flex items-center gap-2">
              <PlaceTile kind={send.kind} className="h-8 w-8" />
              <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-sm font-semibold">{send.name}</span>{send.detail ? <span className="block text-sm text-berry">{trLine(send.detail)}</span> : null}</span>
              {send.status === "sent" ? <a href={send.link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-blue">{t("See it", "देखें")}<ExternalLink aria-hidden className="h-4 w-4" /></a> : send.status === "failed" ? <Btn kind="line" disabled={busy} onClick={() => void run(async () => { const { ok } = await sendAgain({ data: { schoolId, postId: post.id, socialId: send.socialId, origin: window.location.origin } }); if (ok) toast.success("Posted."); await onSaved(); })}>{t("Try again", "फिर भेजें")}</Btn> : <Badge>{t("On its way", "जा रही है")}</Badge>}
            </div>
          ))}
        </Card>
      ))}
    </>
  );
}

/* ---------- The platform owner ---------- */

export function SocialOwnerDesk() {
  const { t } = useT();
  const { data, error, reload } = useLoad("social-owner", () => socialOwner());
  const { busy, run } = useBusy();
  const [values, setValues] = useState<Record<string, string>>({});
  if (error) return <Empty>{error}</Empty>;
  if (!data) return <Waiting label={t("Opening the setup", "सेटअप खुल रहा है")} />;
  const back = `${window.location.origin}${data.back}`;
  const field = (name: string, label: string, now: string, secret = false) => <Field key={name} label={label} type={secret ? "password" : "text"} autoComplete="off" value={values[name] ?? ""} placeholder={now || t("Not set", "नहीं भरा")} onChange={(event) => setValues({ ...values, [name]: event.target.value })} />;
  return (
    <div>
      <PageTitle title={t("Facebook and Instagram setup", "Facebook और Instagram सेटअप")} eyebrow={t(`${data.schools} schools have joined ${data.accounts} accounts`, `${data.schools} स्कूलों ने ${data.accounts} अकाउंट जोड़े`)} />
      <Card>
        <h2 className="text-lg">{t("Do this once, for all schools", "एक बार करें, सब स्कूलों के लिए")}</h2>
        <ol className="mt-2 list-decimal space-y-2 pl-5">
          <li>{t("On developers.facebook.com, open your app and add Facebook Login for Business.", "developers.facebook.com पर अपना ऐप खोलें और Facebook Login for Business जोड़ें।")}</li>
          <li>{t("In its settings, paste this under Valid OAuth Redirect URIs:", "उसकी सेटिंग में Valid OAuth Redirect URIs में यह चिपकाएँ:")}<button type="button" onClick={() => void navigator.clipboard?.writeText(back).then(() => toast.success("Copied."))} className="mt-1 block w-full rounded-lg bg-sunk px-3 py-2.5 text-left font-semibold break-all">{back}</button></li>
          <li>{t("Copy the App ID and App secret from Settings, Basic, and save them here.", "Settings, Basic से App ID और App secret कॉपी करके यहाँ सहेजें।")}</li>
          <li>{t("Until Meta approves the app, only people added under App roles can connect. For every school, finish Business verification and App Review for these permissions: pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic, instagram_content_publish.", "Meta की मंज़ूरी तक सिर्फ़ App roles में जोड़े लोग ही जोड़ पाएँगे। सब स्कूलों के लिए Business verification और इन अनुमतियों का App Review पूरा करें: pages_show_list, pages_read_engagement, pages_manage_posts, instagram_basic, instagram_content_publish.")}</li>
        </ol>
        <div className="mt-3 grid gap-2">
          {field("SOCIAL_APP_ID", "App ID", data.id)}
          {field("SOCIAL_APP_SECRET", "App secret", data.secret ? t("Saved", "सहेजा हुआ") : "", true)}
          {field("SOCIAL_LOGIN_CONFIG", t("Login configuration ID, if Meta gave one", "Login configuration ID, अगर Meta ने दिया हो"), data.config)}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Btn disabled={busy || !Object.values(values).some((value) => value.trim())} onClick={() => void run(async () => { for (const [name, value] of Object.entries(values)) if (value.trim()) await saveServiceKey({ data: { name, value: value.trim() } }); setValues({}); toast.success("Saved."); await reload(); })}>{t("Save", "सहेजें")}</Btn>
          <Btn kind="line" disabled={busy || !data.id || !data.secret} onClick={() => void run(async () => { await checkSocialApp(); toast.success("Meta knows this app. Schools can connect now."); })}>{t("Check", "जाँचें")}</Btn>
        </div>
      </Card>
      <p className="mt-3 text-sm text-muted">{t("Telegram needs nothing here. Each school joins its own bot.", "Telegram के लिए यहाँ कुछ नहीं करना। हर स्कूल अपना बॉट जोड़ता है।")}</p>
    </div>
  );
}
