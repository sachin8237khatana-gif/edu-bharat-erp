import { createFileRoute } from "@tanstack/react-router";
import { PublicPage, useSay } from "@/components/edu/public";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "Privacy, Edu Bharat" }, { name: "description", content: "What Edu Bharat keeps about a child, who can see it, and how to stop WhatsApp messages." }] }),
  component: Privacy,
});

/** Only what the app really does. Change this page whenever that changes. */
function Privacy() {
  const say = useSay();
  const { t } = say;
  const parts: [string, string][] = [
    [t("What is kept", "क्या रखा जाता है"), t("What the school writes: the child's name, class, roll number and date of birth, the parents' names, mobile and address, attendance, homework, marks, fees and receipts, and photos or papers the school adds. Aadhaar-like numbers in file names are hidden.", "जो स्कूल लिखता है: बच्चे का नाम, कक्षा, रोल नंबर और जन्म तिथि, माता-पिता के नाम, मोबाइल और पता, हाज़िरी, गृहकार्य, अंक, फीस और रसीद, और स्कूल की डाली हुई फ़ोटो या काग़ज़। फ़ाइल के नाम में आधार जैसे नंबर छिपा दिए जाते हैं।")],
    [t("Who can see it", "कौन देख सकता है"), t("The child's own school. A parent sees only their own child. A teacher sees only the classes the office gives. Another school sees nothing. The Edu Bharat team runs the service and can see a school's settings.", "बच्चे का अपना स्कूल। अभिभावक सिर्फ़ अपना बच्चा देखते हैं। शिक्षक सिर्फ़ वही कक्षाएँ देखते हैं जो दफ़्तर देता है। दूसरा स्कूल कुछ नहीं देखता। Edu Bharat की टीम सेवा चलाती है और स्कूल की सेटिंग देख सकती है।")],
    [t("What it is used for", "किस काम आता है"), t("Only to run the school. It is not sold, and no advertisement is shown to children.", "सिर्फ़ स्कूल चलाने में। इसे बेचा नहीं जाता और बच्चों को विज्ञापन नहीं दिखाया जाता।")],
    [t("Other companies that help", "दूसरी कंपनियाँ जो मदद करती हैं"), t("The app runs on Vercel and its database host. When the school or Edu Bharat turns them on, a message goes through WhatsApp (Meta), a call or SMS through Fast2SMS, and a question to the AI teacher through an AI company. Each gets only what it needs for that work.", "ऐप Vercel और डेटाबेस कंपनी पर चलता है। स्कूल या Edu Bharat चालू करे तो संदेश WhatsApp (Meta) से, कॉल या SMS Fast2SMS से, और एआई शिक्षक का सवाल एआई कंपनी से जाता है। हर एक को उतना ही मिलता है जितना उस काम में चाहिए।")],
    [t("WhatsApp messages", "WhatsApp के संदेश"), t("A school sends updates such as absence, fees and homework to the parent's mobile after the parents agree. Reply STOP to any message, or switch it off in the app, and they stop. Reply START to get them again.", "अभिभावकों की सहमति के बाद स्कूल अनुपस्थिति, फीस और गृहकार्य जैसे अपडेट उनके मोबाइल पर भेजता है। किसी भी संदेश पर STOP लिखें या ऐप में बंद करें, तो संदेश रुक जाते हैं। फिर चाहिए तो START लिखें।")],
    [t("To correct or remove something", "कुछ ठीक करना या हटाना हो"), t("Ask the school office. It can correct a record, or remove the child from the app together with the attendance, fees and marks.", "स्कूल के दफ़्तर से कहें। वे रिकॉर्ड ठीक कर सकते हैं, या बच्चे को हाज़िरी, फीस और अंकों के साथ ऐप से हटा सकते हैं।")],
  ];
  return (
    <PublicPage wide say={say} scene="school" title={t("Your child's information", "आपके बच्चे की जानकारी")}>
      <div className="rounded-card bg-surface p-5 shadow-lift">
        {parts.map(([title, body]) => <section key={title} className="border-b border-line py-4 first:pt-0 last:border-0 last:pb-0"><h2 className="text-xl">{title}</h2><p className="mt-1 text-lg leading-snug">{body}</p></section>)}
      </div>
    </PublicPage>
  );
}
