/** Everything a small child hears and sees. Words and rhymes are written for this app. */
export type KidCard = { big: string; word?: string; second?: string; art?: string; say: [text: string, lang: "hi" | "en"][]; ink?: string };
export type Deck = { id: string; en: string; hi: string; art: string; color: string; trace?: boolean; cards: KidCard[] };

const abc: [string, string, string][] = [
  ["A", "Apple", "🍎"], ["B", "Ball", "⚽"], ["C", "Cat", "🐱"], ["D", "Dog", "🐶"], ["E", "Elephant", "🐘"], ["F", "Fish", "🐟"], ["G", "Goat", "🐐"], ["H", "House", "🏠"], ["I", "Ice cream", "🍦"], ["J", "Jeep", "🚙"],
  ["K", "Key", "🔑"], ["L", "Lion", "🦁"], ["M", "Moon", "🌙"], ["N", "Nose", "👃"], ["O", "Orange", "🍊"], ["P", "Parrot", "🦜"], ["Q", "Queen", "👸"], ["R", "Rainbow", "🌈"], ["S", "Sun", "☀️"], ["T", "Tiger", "🐯"],
  ["U", "Umbrella", "☂️"], ["V", "Van", "🚐"], ["W", "Watch", "⌚"], ["X", "Box", "📦"], ["Y", "Yo-yo", "🪀"], ["Z", "Zebra", "🦓"],
];
const swar: [string, string, string][] = [
  ["अ", "अनानास", "🍍"], ["आ", "आम", "🥭"], ["इ", "इमारत", "🏢"], ["ई", "ईंट", "🧱"], ["उ", "उल्लू", "🦉"], ["ऊ", "ऊन", "🧶"], ["ऋ", "ऋषि", "🧘"], ["ए", "एक", "1️⃣"], ["ऐ", "ऐनक", "👓"], ["ओ", "ओस", "💧"], ["औ", "औज़ार", "🛠️"], ["अं", "अंगूर", "🍇"], ["अः", "", ""],
];
const vyanjan: [string, string, string][] = [
  ["क", "कबूतर", "🕊️"], ["ख", "खरगोश", "🐰"], ["ग", "गाय", "🐄"], ["घ", "घर", "🏠"], ["ङ", "", ""], ["च", "चम्मच", "🥄"], ["छ", "छाता", "☂️"], ["ज", "जहाज़", "🚢"], ["झ", "झंडा", "🚩"], ["ञ", "", ""],
  ["ट", "टमाटर", "🍅"], ["ठ", "ठेला", "🛒"], ["ड", "डिब्बा", "📦"], ["ढ", "ढोल", "🥁"], ["ण", "", ""], ["त", "तितली", "🦋"], ["थ", "थैला", "👜"], ["द", "दरवाज़ा", "🚪"], ["ध", "धनुष", "🏹"], ["न", "नाव", "⛵"],
  ["प", "पतंग", "🪁"], ["फ", "फूल", "🌸"], ["ब", "बकरी", "🐐"], ["भ", "भालू", "🐻"], ["म", "मछली", "🐟"], ["य", "यान", "🚀"], ["र", "रेल", "🚂"], ["ल", "लोमड़ी", "🦊"], ["व", "वन", "🌳"], ["श", "शेर", "🦁"],
  ["ष", "षट्कोण", "🛑"], ["स", "सेब", "🍎"], ["ह", "हाथी", "🐘"], ["क्ष", "", ""], ["त्र", "त्रिशूल", "🔱"], ["ज्ञ", "ज्ञान", "📖"],
];
const ginti = ["एक", "दो", "तीन", "चार", "पाँच", "छह", "सात", "आठ", "नौ", "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस", "बीस"];
const count = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen", "Twenty"];
const things = ["🍎", "⚽", "🌸", "🐟", "⭐", "🐥", "🎈", "🍌", "🚗", "🦋"];
const pair = (hi: string, en: string, art: string): KidCard => ({ big: art, word: hi, second: en, say: [[hi, "hi"], [en, "en"]] });
const letters = (rows: [string, string, string][]): KidCard[] => rows.map(([big, word, art]) => ({ big, word, art, say: [[word ? `${big}, ${big} से ${word}` : big, "hi"]] }));
const paint = (hi: string, en: string, ink: string): KidCard => ({ big: "", ink, word: hi, second: en, say: [[hi, "hi"], [en, "en"]] });

export const DECKS: Deck[] = [
  { id: "abc", en: "A B C", hi: "ए बी सी", art: "🔤", color: "#2549c9", trace: true, cards: abc.map(([big, word, art]) => ({ big, word, art, say: [[`${big}. ${big} for ${word}.`, "en"]] })) },
  { id: "swar", en: "अ आ इ", hi: "अ आ इ", art: "🖍️", color: "#b4491a", trace: true, cards: letters(swar) },
  { id: "vyanjan", en: "क ख ग", hi: "क ख ग", art: "✏️", color: "#a3245f", trace: true, cards: letters(vyanjan) },
  { id: "ginti", en: "1 2 3", hi: "गिनती", art: "🔢", color: "#14694b", trace: true, cards: ginti.map((word, index) => ({ big: String(index + 1), word, second: count[index], art: index < 10 ? things[index]!.repeat(index + 1) : "", say: [[word, "hi"], [count[index]!, "en"]] })) },
  { id: "colours", en: "Colours", hi: "रंग", art: "🎨", color: "#6a37b0", cards: [paint("लाल", "Red", "#e02436"), paint("पीला", "Yellow", "#f7c81e"), paint("नीला", "Blue", "#2563eb"), paint("हरा", "Green", "#1f9d4d"), paint("नारंगी", "Orange", "#f97316"), paint("गुलाबी", "Pink", "#f472b6"), paint("बैंगनी", "Purple", "#7e3bd0"), paint("भूरा", "Brown", "#8b5a2b"), paint("काला", "Black", "#111111"), paint("सफ़ेद", "White", "#ffffff")] },
  { id: "animals", en: "Animals", hi: "जानवर", art: "🐘", color: "#8a5a00", cards: [pair("गाय", "Cow", "🐄"), pair("कुत्ता", "Dog", "🐕"), pair("बिल्ली", "Cat", "🐈"), pair("हाथी", "Elephant", "🐘"), pair("शेर", "Lion", "🦁"), pair("घोड़ा", "Horse", "🐎"), pair("ऊँट", "Camel", "🐪"), pair("बंदर", "Monkey", "🐒"), pair("मोर", "Peacock", "🦚"), pair("मेंढक", "Frog", "🐸"), pair("कछुआ", "Turtle", "🐢"), pair("मुर्गा", "Rooster", "🐓")] },
  { id: "fruits", en: "Fruits", hi: "फल और सब्ज़ी", art: "🥭", color: "#b4491a", cards: [pair("आम", "Mango", "🥭"), pair("केला", "Banana", "🍌"), pair("सेब", "Apple", "🍎"), pair("अंगूर", "Grapes", "🍇"), pair("संतरा", "Orange", "🍊"), pair("तरबूज़", "Watermelon", "🍉"), pair("गाजर", "Carrot", "🥕"), pair("टमाटर", "Tomato", "🍅"), pair("आलू", "Potato", "🥔"), pair("बैंगन", "Brinjal", "🍆"), pair("प्याज़", "Onion", "🧅"), pair("मक्का", "Corn", "🌽")] },
  { id: "body", en: "My body", hi: "मेरा शरीर", art: "👂", color: "#0b7285", cards: [pair("आँख", "Eye", "👁️"), pair("कान", "Ear", "👂"), pair("नाक", "Nose", "👃"), pair("मुँह", "Mouth", "👄"), pair("जीभ", "Tongue", "👅"), pair("दाँत", "Tooth", "🦷"), pair("हाथ", "Hand", "✋"), pair("पैर", "Foot", "🦶")] },
];

export const RHYMES: { id: string; title: string; art: string; lang: "hi" | "en"; lines: string[] }[] = [
  { id: "chidiya", title: "चूँ-चूँ चिड़िया", art: "🐦", lang: "hi", lines: ["चूँ-चूँ चिड़िया डाल पे आई,", "मीठी-मीठी धुन सुनाई।", "उठो बच्चो, सूरज आया,", "नया सवेरा संग में लाया।"] },
  { id: "bag", title: "My red bag", art: "🎒", lang: "en", lines: ["Little red bag upon my back,", "Step by step along the track.", "Hello teacher, hello friends,", "We will play till school day ends."] },
  { id: "haath", title: "हाथ धोएँ", art: "🧼", lang: "hi", lines: ["पानी डालो, साबुन लाओ,", "दोनों हाथ रगड़ते जाओ।", "झाग बने और मैल बहाए,", "साफ़ हाथ से खाना खाएँ।"] },
];
