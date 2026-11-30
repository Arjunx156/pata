import type { Lang } from "../../shared/schema";

export const LANGUAGES: { code: Lang; bcp: string; native: string; english: string }[] = [
  { code: "ml", bcp: "ml-IN", native: "മലയാളം", english: "Malayalam" },
  { code: "hi", bcp: "hi-IN", native: "हिन्दी", english: "Hindi" },
  { code: "ta", bcp: "ta-IN", native: "தமிழ்", english: "Tamil" },
  { code: "kn", bcp: "kn-IN", native: "ಕನ್ನಡ", english: "Kannada" },
  { code: "en", bcp: "en-IN", native: "English", english: "English" },
];

export const langInfo = (code: Lang) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[4];

type Line =
  | "chosen"
  | "recordIntro"
  | "keepGoing"
  | "confirm"
  | "linkReady"
  | "savedOffline"
  | "followStart"
  | "sayAgain"
  | "arrived"
  | "skipped"
  | "notMentioned"
  | "shareText"
  | "scanCard"
  | "gateLabel"
  | "floorLabel"
  | "bellLabel";

// What Pata says aloud. Shown on screen too, so nothing depends on hearing alone.
export const LINES: Record<Lang, Record<Line, string>> = {
  ml: {
    chosen: "ശരി, ഞാൻ മലയാളത്തിൽ പറയാം.",
    recordIntro: "പ്രധാന റോഡിൽ നിന്ന് തുടങ്ങൂ. സ്റ്റാർട്ട് അമർത്തി, ഗേറ്റ് വരെ നടക്കുമ്പോൾ വഴി പറഞ്ഞു തരൂ.",
    keepGoing: "വഴി പറഞ്ഞുകൊണ്ടിരിക്കൂ, അല്ലെങ്കിൽ സ്റ്റോപ്പ് അമർത്തൂ.",
    confirm: "എല്ലാം ശരിയാണോ? തിരുത്താൻ ബട്ടൺ അമർത്തിപ്പിടിച്ച് പറയൂ.",
    linkReady: "നിങ്ങളുടെ ലിങ്ക് തയ്യാർ. വാട്സാപ്പിൽ അയക്കാം.",
    savedOffline: "സേവ് ചെയ്തു. സിഗ്നൽ കിട്ടുമ്പോൾ അയക്കാം.",
    followStart: "തുടങ്ങുന്നു. ഓരോ തിരിവിലും എത്തുമ്പോൾ ഞാൻ പറയാം.",
    sayAgain: "ഒന്നുകൂടി പറയാമോ?",
    arrived: "നിങ്ങൾ എത്തി.",
    skipped: "ഒരു സ്റ്റെപ്പ് കടന്നു.",
    notMentioned: "അത് അവർ പറഞ്ഞിട്ടില്ല.",
    shareText: "എന്റെ വീട്ടിലേക്കുള്ള വഴി. ഓരോ തിരിവിലും നിങ്ങളുടെ ഭാഷയിൽ പറഞ്ഞുതരും:",
    scanCard: "ഈ വീട്ടിലേക്കുള്ള വഴി കേൾക്കാൻ സ്കാൻ ചെയ്യൂ",
    gateLabel: "ഗേറ്റ്",
    floorLabel: "നില",
    bellLabel: "ബെൽ",
  },
  hi: {
    chosen: "ठीक है, मैं हिंदी में बोलूँगा।",
    recordIntro: "मेन रोड पर खड़े होइए, स्टार्ट दबाइए, और गेट तक चलते हुए रास्ता बताइए।",
    keepGoing: "रास्ता बताते रहिए, या स्टॉप दबाइए।",
    confirm: "क्या सब सही है? बदलना हो तो बटन दबाकर बोलिए।",
    linkReady: "आपका लिंक तैयार है। व्हाट्सऐप पर भेजिए।",
    savedOffline: "सेव हो गया। सिग्नल मिलते ही भेज दूँगा।",
    followStart: "चलिए शुरू करते हैं। हर मोड़ पर पहुँचते ही बताऊँगा।",
    sayAgain: "एक बार फिर बोलिए?",
    arrived: "आप पहुँच गए।",
    skipped: "एक स्टेप आगे बढ़ गए।",
    notMentioned: "उन्होंने यह नहीं बताया।",
    shareText: "मेरे घर का रास्ता। हर मोड़ पर आपकी भाषा में बोलकर बताएगा:",
    scanCard: "इस घर का रास्ता सुनने के लिए स्कैन करें",
    gateLabel: "गेट",
    floorLabel: "मंज़िल",
    bellLabel: "घंटी",
  },
  ta: {
    chosen: "சரி, நான் தமிழில் பேசுகிறேன்.",
    recordIntro: "மெயின் ரோட்டில் நின்று, ஸ்டார்ட் அழுத்தி, கேட் வரை நடக்கும்போது வழியைச் சொல்லுங்கள்.",
    keepGoing: "வழியைச் சொல்லிக்கொண்டே இருங்கள், அல்லது ஸ்டாப் அழுத்துங்கள்.",
    confirm: "எல்லாம் சரியா? மாற்ற வேண்டுமென்றால் பட்டனை அழுத்திப் பிடித்துச் சொல்லுங்கள்.",
    linkReady: "உங்கள் லிங்க் தயார். வாட்ஸ்அப்பில் அனுப்பலாம்.",
    savedOffline: "சேமிக்கப்பட்டது. சிக்னல் கிடைத்ததும் அனுப்புகிறேன்.",
    followStart: "தொடங்குகிறோம். ஒவ்வொரு திருப்பத்திலும் சொல்கிறேன்.",
    sayAgain: "மீண்டும் ஒருமுறை சொல்ல முடியுமா?",
    arrived: "நீங்கள் வந்துவிட்டீர்கள்.",
    skipped: "ஒரு ஸ்டெப் தாண்டினோம்.",
    notMentioned: "அதை அவர்கள் சொல்லவில்லை.",
    shareText: "என் வீட்டுக்கு வழி. ஒவ்வொரு திருப்பத்திலும் உங்கள் மொழியில் சொல்லும்:",
    scanCard: "இந்த வீட்டுக்கு வழி கேட்க ஸ்கேன் செய்யுங்கள்",
    gateLabel: "கேட்",
    floorLabel: "மாடி",
    bellLabel: "பெல்",
  },
  kn: {
    chosen: "ಸರಿ, ನಾನು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡುತ್ತೇನೆ.",
    recordIntro: "ಮುಖ್ಯ ರಸ್ತೆಯಲ್ಲಿ ನಿಂತು, ಸ್ಟಾರ್ಟ್ ಒತ್ತಿ, ಗೇಟ್ ವರೆಗೆ ನಡೆಯುತ್ತಾ ದಾರಿ ಹೇಳಿ.",
    keepGoing: "ದಾರಿ ಹೇಳುತ್ತಲೇ ಇರಿ, ಅಥವಾ ಸ್ಟಾಪ್ ಒತ್ತಿ.",
    confirm: "ಎಲ್ಲಾ ಸರಿಯಾಗಿದೆಯೇ? ಬದಲಾಯಿಸಲು ಬಟನ್ ಒತ್ತಿ ಹಿಡಿದು ಹೇಳಿ.",
    linkReady: "ನಿಮ್ಮ ಲಿಂಕ್ ಸಿದ್ಧವಾಗಿದೆ. ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಕಳುಹಿಸಿ.",
    savedOffline: "ಸೇವ್ ಆಯಿತು. ಸಿಗ್ನಲ್ ಸಿಕ್ಕಾಗ ಕಳುಹಿಸುತ್ತೇನೆ.",
    followStart: "ಶುರು ಮಾಡೋಣ. ಪ್ರತಿ ತಿರುವಿಗೆ ತಲುಪಿದಾಗ ಹೇಳುತ್ತೇನೆ.",
    sayAgain: "ಇನ್ನೊಮ್ಮೆ ಹೇಳುತ್ತೀರಾ?",
    arrived: "ನೀವು ತಲುಪಿದ್ದೀರಿ.",
    skipped: "ಒಂದು ಹೆಜ್ಜೆ ಮುಂದೆ ಹೋದೆವು.",
    notMentioned: "ಅದನ್ನು ಅವರು ಹೇಳಿಲ್ಲ.",
    shareText: "ನನ್ನ ಮನೆಗೆ ದಾರಿ. ಪ್ರತಿ ತಿರುವಿನಲ್ಲೂ ನಿಮ್ಮ ಭಾಷೆಯಲ್ಲಿ ಹೇಳುತ್ತದೆ:",
    scanCard: "ಈ ಮನೆಯ ದಾರಿ ಕೇಳಲು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ",
    gateLabel: "ಗೇಟ್",
    floorLabel: "ಮಹಡಿ",
    bellLabel: "ಬೆಲ್",
  },
  en: {
    chosen: "Okay, I'll speak English.",
    recordIntro: "Stand on the main road, tap Start, and tell me the way as you walk to your gate.",
    keepGoing: "Keep describing the way, or tap Stop.",
    confirm: "Is everything right? To change something, hold the button and tell me.",
    linkReady: "Your link is ready. Share it on WhatsApp.",
    savedOffline: "Saved. I'll send it when you have signal.",
    followStart: "Starting. I'll tell you each turn as you reach it.",
    sayAgain: "Could you say that again?",
    arrived: "You have arrived.",
    skipped: "Skipped ahead a step.",
    notMentioned: "They didn't mention that.",
    shareText: "Directions to my home, spoken at every turn in your language:",
    scanCard: "Scan to hear the way to this home",
    gateLabel: "Gate",
    floorLabel: "Floor",
    bellLabel: "Bell",
  },
};

// The phone's own Indian language, if it is one Pata speaks: a good first guess for a rider.
export function phoneLang(): Lang | null {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const code = tag.slice(0, 2).toLowerCase();
    if (code === "ml" || code === "hi" || code === "ta" || code === "kn") return code;
  }
  return null;
}
