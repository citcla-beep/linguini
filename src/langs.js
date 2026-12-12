// Le lingue di Linguini: tutto quello che serve per una lingua sta qui, in un posto solo.
// Lo leggono l'app, gli script in tools/ e i test, e anche Waytinery (per proporre il corso
// giusto in base al paese della tappa). Per aggiungere una lingua: una voce qui, poi le frasi
// in content.js, `npm test` e `npm run audio`.
//
//   name, hello, place  come compare nella scelta della lingua
//   regions             paesi (codici ISO) in cui proporre il corso
//   bcp47               lingua per la voce del dispositivo e il riconoscimento vocale
//   voice               voce Azure per `npm run audio`
//   script              scrittura che ogni frase deve contenere (controllata dai test)
//   review              { name, font } per i fogli di revisione dei madrelingua; assente = niente foglio
//   joiner              con che cosa si uniscono i blocchi della frase ('' per le scritture senza spazi)
//   lead                'text' = prima la frase scritta, 'pron' = prima la pronuncia
//   tones               toni da segnare con le frecce: { from: 'text'|'pron', none, marks }
//                       marks: segno diacritico (NFD) → [freccia, descrizione]; none = sillaba senza segno
//   legend, intro       come leggere la pronuncia
//   emergency           numeri di emergenza [numero, a che cosa serve]

const VI_TONES = {
  from: 'text',
  none: ['→', 'piatto'],
  marks: {
    '̀': ['↘', 'scende piano'],
    '́': ['↗', 'sale'],
    '̉': ['∪', 'scende e risale'],
    '̃': ['≀', 'sale con uno stacco in gola'],
    '̣': ['↓', 'basso e troncato'],
  },
};

const ZH_TONES = {
  from: 'pron',
  none: ['·', 'leggero e breve (nessun segno)'],
  marks: {
    '̄': ['→', 'alto e piatto (ā)'],
    '́': ['↗', 'sale, come una domanda (á)'],
    '̌': ['∪', 'scende e risale (ǎ)'],
    '̀': ['↘', 'scende deciso, come un ordine (à)'],
  },
};

export const LANGS = {
  vi: {
    name: 'Vietnamita', hello: 'Xin chào', place: 'Vietnam', regions: ['VN'],
    bcp47: 'vi-VN', voice: 'vi-VN-HoaiMyNeural', script: /[A-Za-zÀ-ỹ]/, review: { name: 'Vietnamese', font: 'Arial' },
    joiner: ' ', lead: 'text', tones: VI_TONES,
    legend: [
      ['ö', 'vocale neutra, come la “e” del francese “le”'],
      ['ü', 'una “u” detta con le labbra tese, come per dire “i”'],
      ['kh', 'una “c” raschiata in gola'],
      ['th', '“t” seguita da un soffio'],
      ['z', '“s” dolce di “rosa” (al sud diventa “i”)'],
      ['ci / ce', 'come in “ciao”'],
      ['h', 'sempre aspirata, mai muta'],
    ],
    intro: 'In vietnamita il tono cambia il significato: segui le frecce, una per sillaba. La pronuncia è quella del nord (Hanoi); al sud qualche suono cambia.',
    emergency: [['113', 'Polizia'], ['114', 'Vigili del fuoco'], ['115', 'Ambulanza']],
  },
  km: {
    name: 'Cambogiano', hello: 'សួស្តី', place: 'Cambogia', regions: ['KH'],
    bcp47: 'km-KH', voice: 'km-KH-SreymomNeural', script: /\p{Script=Khmer}/u, review: { name: 'Khmer', font: 'Khmer UI' },
    joiner: '', lead: 'pron', tones: null,
    legend: [
      ['kh, ph, th', '“k”, “p”, “t” seguite da un soffio (ph non è “f”)'],
      ['c’', '“c” di “ciao”, anche senza vocale dopo'],
      ['ci / ce', 'come in “ciao”'],
      ['eu', 'una “u” detta con le labbra tese'],
      ['aa', '“a” lunga'],
      ['h', 'sempre aspirata; alla fine è un soffio breve'],
    ],
    intro: 'Il cambogiano (khmer) non ha toni. Leggi la pronuncia: la scrittura khmer serve soprattutto per mostrare la frase a chi hai davanti.',
    emergency: [['117', 'Polizia'], ['118', 'Vigili del fuoco'], ['119', 'Ambulanza']],
  },
  zh: {
    name: 'Cinese', hello: '你好', place: 'Cina e Taiwan (mandarino)', regions: ['CN', 'TW'],
    bcp47: 'zh-CN', voice: 'zh-CN-XiaoxiaoNeural', script: /\p{Script=Han}/u, review: { name: 'Chinese (Mandarin)', font: 'Microsoft YaHei' },
    joiner: '', lead: 'pron', tones: ZH_TONES,
    legend: [
      ['x', '“sc” di “scena”, con le labbra tese in un sorriso'],
      ['sh', '“sc” di “scena”, con la punta della lingua all’indietro'],
      ['j', '“g” di “gelato”'],
      ['q', '“c” di “ciao” seguita da un soffio'],
      ['zh', '“g” di “gelato”, con la punta della lingua all’indietro'],
      ['ch', '“c” di “ciao”, con la lingua all’indietro e un soffio'],
      ['z', '“z” di “pizza”'],
      ['c', '“z” di “pizza” seguita da un soffio'],
      ['h', 'aspirata, quasi raschiata in gola'],
      ['e', 'vocale neutra, come la “e” del francese “le”'],
      ['ü', 'una “u” detta con le labbra tese, come per dire “i”'],
      ['r', 'a metà tra la “r” e la “j” del francese “jour”'],
      ['zi, ci, si, zhi, chi, shi, ri', 'la “i” quasi non si sente: resta un ronzio'],
    ],
    intro: 'In cinese il tono cambia il significato: segui le frecce, una per sillaba. La pronuncia è in pinyin, il sistema ufficiale che vedrai anche su cartelli e menù; sotto trovi le lettere che si leggono diversamente dall’italiano. I toni di “yī” e “bù” sono già scritti come si dicono nella frase (“yí xià”, “bú shì”). Quando due terzi toni sono vicini, il primo si dice ascendente: “nǐ hǎo” suona “ní hǎo”. A Taiwan si usano i caratteri tradizionali, ma le frasi a voce sono le stesse.',
    emergency: [['110', 'Polizia'], ['119', 'Vigili del fuoco (a Taiwan anche ambulanza)'], ['120', 'Ambulanza']],
  },
  ja: {
    name: 'Giapponese', hello: 'こんにちは', place: 'Giappone', regions: ['JP'],
    bcp47: 'ja-JP', voice: 'ja-JP-NanamiNeural', script: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, review: { name: 'Japanese', font: 'Yu Gothic' },
    joiner: '', lead: 'pron', tones: null,
    legend: [
      ['sci / scia / scio', 'come in “scienza”'],
      ['ci / cia / cio', 'come in “ciao”'],
      ['gi / gia / gio', 'come in “giardino”'],
      ['ghi / ghe', '“g” dura, come in “ghiro”'],
      ['z', 'come in “zanzara” o in “pizza”: vanno bene tutte e due'],
      ['u', 'leggera, con le labbra poco arrotondate; a fine frase quasi sparisce (“des”, “mas”)'],
      ['r', 'una “r” leggerissima, quasi una “l”'],
      ['aa, ii, uu, ee, oo', 'vocale lunga: tienila il doppio'],
      ['h', 'sempre aspirata, mai muta'],
    ],
    intro: 'Il giapponese si legge quasi come l’italiano: le eccezioni sono qui sotto. Non ci sono toni da imparare; parla in modo regolare, senza calcare gli accenti. La scrittura giapponese serve soprattutto per mostrare la frase a chi hai davanti.',
    emergency: [['110', 'Polizia'], ['119', 'Vigili del fuoco e ambulanza']],
  },
  es: {
    name: 'Spagnolo', hello: 'Hola', place: 'Spagna e America Latina', regions: [
      'ES', 'MX', 'AR', 'CO', 'PE', 'CL', 'CU', 'VE', 'EC', 'BO', 'PY', 'UY', 'CR', 'PA', 'GT', 'HN', 'SV', 'NI', 'DO', 'PR',
    ],
    bcp47: 'es-ES', voice: 'es-ES-ElviraNeural', script: /[A-Za-zÁ-ú]/, review: { name: 'Spanish', font: 'Arial' },
    joiner: ' ', lead: 'text', tones: null,
    legend: [
      ['kh', 'una “c” raschiata in gola: è la “j” spagnola'],
      ['gi', 'la “ll” e la “y”; in Argentina diventano “sc” di “scena”'],
      ['gn', 'come in “gnocchi”: è la “ñ”'],
      ['c’', '“c” di “ciao”, anche senza vocale dopo'],
      ['s', 'sempre come in “sasso”. In Spagna la “z” e la “c” di “ce, ci” si dicono con la lingua tra i denti'],
      ['b', 'anche la “v” si dice quasi come una “b”'],
      ['à, è, ì, ò, ù', 'la sillaba da accentare'],
    ],
    intro: 'Lo spagnolo si legge quasi come si scrive, e la “h” non si pronuncia mai. La pronuncia indicata è quella dell’America Latina, capita anche in Spagna. Dove le parole cambiano da un paese all’altro, lo trovi nelle note.',
    emergency: [['112', 'Spagna: tutte le emergenze'], ['911', 'Messico, Argentina e molti paesi dell’America: verifica il numero del paese']],
  },
  en: {
    name: 'Inglese', hello: 'Hello', place: 'Ovunque', regions: ['GB', 'IE', 'US', 'CA', 'AU', 'NZ', 'SG'],
    bcp47: 'en-US', voice: 'en-US-JennyNeural', script: /[A-Za-z]/, review: null,
    joiner: ' ', lead: 'text', tones: null,
    legend: [
      ['th', 'lingua tra i denti'],
      ['h', 'sempre aspirata, mai muta'],
      ['ii / uu', 'vocale lunga'],
      ['sh', 'come “sc” di “scena”'],
      ['ö', 'vocale neutra, appena accennata'],
      ['c’', '“c” di “ciao”, anche senza vocale dopo'],
    ],
    intro: 'Frasi brevi e dirette, facili da capire anche per chi non è madrelingua.',
    emergency: [],
  },
};
