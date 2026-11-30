import { distance } from "../../shared/geo";
import type { Lang, Route, Spoken, TrailPoint } from "../../shared/schema";

// An illustrative route on real Kochi streets (path from OpenStreetMap via OSRM).
// The landmarks and household are made up, and the app labels it as a sample.
const PATH: [number, number][] = [
  [9.98503, 76.29509],
  [9.98539, 76.29498],
  [9.98622, 76.2948],
  [9.98654, 76.29472],
  [9.98718, 76.2946],
  [9.98779, 76.2945],
  [9.98809, 76.2944],
  [9.98824, 76.29484],
  [9.98839, 76.29532],
  [9.98844, 76.29558],
  [9.9885, 76.29578],
  [9.98869, 76.29612],
  [9.98889, 76.29642],
  [9.989, 76.29659],
  [9.98908, 76.29682],
  [9.98921, 76.29721],
  [9.98927, 76.29745],
  [9.98904, 76.29755],
  [9.98858, 76.29778],
  [9.9881, 76.29786],
  [9.98804, 76.29792],
  [9.98752, 76.29798],
  [9.98704, 76.29804],
  [9.98704, 76.2978],
];

const WALK = 1.3; // metres per second

function walk(path: [number, number][]): TrailPoint[] {
  let t = 0;
  return path.map(([lat, lng], i) => {
    if (i > 0) t += distance({ lat: path[i - 1][0], lng: path[i - 1][1] }, { lat, lng }) / WALK;
    return { t: Math.round(t), lat, lng };
  });
}

const trail = walk(PATH);
const at = (lat: number, lng: number) => trail.find((p) => p.lat === lat && p.lng === lng) ?? trail[0];

const STEPS = [
  {
    turn: "start",
    pt: at(9.98503, 76.29509),
    d: null,
    landmark: "പള്ളിയുടെ മുന്നിലെ ബസ് സ്റ്റോപ്പ്",
    instruction: "പള്ളിയുടെ മുന്നിലെ ബസ് സ്റ്റോപ്പിൽ നിന്ന് നേരെ നടക്കൂ.",
    instruction_en: "From the bus stop in front of the church, walk straight.",
    source_text: "പള്ളിയുടെ മുന്നിലെ ബസ് സ്റ്റോപ്പിൽ നിന്ന് നേരെ വാ",
  },
  {
    turn: "right",
    pt: at(9.98809, 76.2944),
    d: 348,
    landmark: "മിൽമ ബൂത്ത്",
    instruction: "മിൽമ ബൂത്ത് കഴിഞ്ഞ് വലത്തോട്ട് തിരിയൂ.",
    instruction_en: "Turn right after the Milma booth.",
    source_text: "മിൽമ ബൂത്ത് കഴിഞ്ഞാൽ റൈറ്റ് എടുക്കണം",
  },
  {
    turn: "right",
    pt: at(9.98927, 76.29745),
    d: 362,
    landmark: "റേഷൻ കട",
    instruction: "റോഡ് തീരുന്നിടത്ത്, റേഷൻ കടയുടെ അടുത്ത് വലത്തോട്ട്.",
    instruction_en: "At the end of the road, by the ration shop, turn right.",
    source_text: "റോഡ് തീരുമ്പോ റേഷൻ കടയുടെ അടുത്ത് വീണ്ടും റൈറ്റ്",
  },
  {
    turn: "right",
    pt: at(9.98804, 76.29792),
    d: 148,
    landmark: "അമ്പലത്തിന്റെ അടുത്തുള്ള ഇടവഴി",
    instruction: "അമ്പലത്തിന്റെ അടുത്തുള്ള ഇടവഴിയിലേക്ക് വലത്തോട്ട് കയറൂ.",
    instruction_en: "Bear right into the lane beside the temple.",
    source_text: "അമ്പലത്തിന്റെ സൈഡിലുള്ള ഇടവഴിയിലേക്ക് കയറണം",
  },
  {
    turn: "right",
    pt: at(9.98704, 76.29804),
    d: 111,
    landmark: "മഞ്ഞ മതിലുള്ള വീട്",
    instruction: "മഞ്ഞ മതിലുള്ള വീടിന്റെ അടുത്ത് വലത്തോട്ട് തിരിയൂ.",
    instruction_en: "Turn right at the house with the yellow wall.",
    source_text: "മഞ്ഞ മതിലുള്ള വീടിന്റെ അവിടെ റൈറ്റ്",
  },
  {
    turn: "arrive",
    pt: at(9.98704, 76.2978),
    d: 27,
    landmark: "നീല ഗേറ്റ്",
    instruction: "ഇടതുവശത്തെ നീല ഗേറ്റ് ആണ് വീട്.",
    instruction_en: "The blue gate on the left is the home.",
    source_text: "ലെഫ്റ്റ് സൈഡിൽ നീല ഗേറ്റ്, അതാണ് വീട്",
  },
] as const;

export const SAMPLE_ROUTE: Route = {
  v: 1,
  language: "ml",
  created_at: "2026-11-30T00:00:00.000Z",
  sample: true,
  gate: { lat: 9.98704, lng: 76.2978 },
  steps: STEPS.map((s, i) => ({
    order: i + 1,
    landmark: s.landmark,
    turn: s.turn,
    instruction: s.instruction,
    instruction_en: s.instruction_en,
    source_text: s.source_text,
    said_at_s: s.pt.t,
    lat: s.pt.lat,
    lng: s.pt.lng,
    distance_m: s.d,
  })),
  last_metres: {
    gate: "നീല ഗേറ്റ്, ഇടതുവശത്ത്",
    floor: "രണ്ടാം നില",
    bell: "മുകളിലെ ബെൽ",
    notes: "പട്ടിയുണ്ട്, കെട്ടിയിട്ടിരിക്കുകയാണ്, പേടിക്കേണ്ട",
  },
  trail,
};

const spoken = (says: string[], last: string, gate: string, floor: string, bell: string): Spoken => ({
  steps: says.map((say, i) => ({ order: i + 1, say })),
  last_metres_say: last,
  gate,
  floor,
  bell,
});

// Hand-checked spoken versions, so the sample works with no API key.
export const SAMPLE_SPOKEN: Record<Lang, Spoken> = {
  ml: spoken(
    STEPS.map((s) => s.instruction),
    "നീല ഗേറ്റ്, രണ്ടാം നില, മുകളിലെ ബെൽ അടിക്കൂ. പട്ടിയുണ്ട്, പക്ഷേ കെട്ടിയിട്ടിരിക്കുകയാണ്.",
    "ഇടതുവശത്തെ നീല ഗേറ്റ്",
    "രണ്ടാം നില",
    "മുകളിലെ ബെൽ",
  ),
  hi: spoken(
    [
      "चर्च के सामने वाले बस स्टॉप से सीधा चलिए।",
      "मिल्मा बूथ के बाद राइट लीजिए।",
      "रोड खत्म होने पर, राशन दुकान के पास राइट लीजिए।",
      "मंदिर के बगल वाली गली में राइट से अंदर जाइए।",
      "पीली दीवार वाले घर के पास राइट लीजिए।",
      "लेफ्ट साइड में नीला गेट, वही घर है।",
    ],
    "नीला गेट, दूसरी मंज़िल, ऊपर वाली घंटी बजाइए। कुत्ता है, पर बंधा हुआ है।",
    "लेफ्ट साइड में नीला गेट",
    "दूसरी मंज़िल",
    "ऊपर वाली घंटी",
  ),
  ta: spoken(
    [
      "சர்ச் முன்னாடி இருக்கிற பஸ் ஸ்டாப்பிலிருந்து நேரா போங்க.",
      "மில்மா பூத் தாண்டி ரைட் எடுங்க.",
      "ரோடு முடியற இடத்துல, ரேஷன் கடை பக்கத்துல ரைட் எடுங்க.",
      "கோவில் பக்கத்து சந்துக்குள்ள ரைட்டா போங்க.",
      "மஞ்சள் சுவர் வீட்டுகிட்ட ரைட் எடுங்க.",
      "லெஃப்ட் சைடுல நீல கேட், அதுதான் வீடு.",
    ],
    "நீல கேட், ரெண்டாவது மாடி, மேல இருக்கிற பெல் அடிங்க. நாய் இருக்கு, ஆனா கட்டிப் போட்டிருக்காங்க.",
    "லெஃப்ட் சைடுல நீல கேட்",
    "ரெண்டாவது மாடி",
    "மேல இருக்கிற பெல்",
  ),
  kn: spoken(
    [
      "ಚರ್ಚ್ ಮುಂದಿನ ಬಸ್ ಸ್ಟಾಪ್‌ನಿಂದ ನೇರವಾಗಿ ಹೋಗಿ.",
      "ಮಿಲ್ಮಾ ಬೂತ್ ದಾಟಿದ ಮೇಲೆ ರೈಟ್ ತಗೊಳ್ಳಿ.",
      "ರಸ್ತೆ ಮುಗಿಯೋ ಕಡೆ, ರೇಷನ್ ಅಂಗಡಿ ಹತ್ತಿರ ರೈಟ್ ತಗೊಳ್ಳಿ.",
      "ದೇವಸ್ಥಾನದ ಪಕ್ಕದ ಗಲ್ಲಿಗೆ ರೈಟ್ ಆಗಿ ಹೋಗಿ.",
      "ಹಳದಿ ಗೋಡೆ ಮನೆ ಹತ್ತಿರ ರೈಟ್ ತಗೊಳ್ಳಿ.",
      "ಲೆಫ್ಟ್ ಸೈಡ್‌ನಲ್ಲಿ ನೀಲಿ ಗೇಟ್, ಅದೇ ಮನೆ.",
    ],
    "ನೀಲಿ ಗೇಟ್, ಎರಡನೇ ಮಹಡಿ, ಮೇಲಿನ ಬೆಲ್ ಒತ್ತಿ. ನಾಯಿ ಇದೆ, ಆದರೆ ಕಟ್ಟಿ ಹಾಕಿದ್ದಾರೆ.",
    "ಲೆಫ್ಟ್ ಸೈಡ್‌ನಲ್ಲಿ ನೀಲಿ ಗೇಟ್",
    "ಎರಡನೇ ಮಹಡಿ",
    "ಮೇಲಿನ ಬೆಲ್",
  ),
  en: spoken(
    STEPS.map((s) => s.instruction_en),
    "Blue gate, second floor, ring the top bell. There's a dog, but it's tied up.",
    "Blue gate, on the left",
    "Second floor",
    "Top bell",
  ),
};
