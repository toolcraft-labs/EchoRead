import type { ResolvedUiLocale, UiLocaleSetting } from './types';

export interface UiOption {
  value: UiLocaleSetting;
  label: string;
}

export const UI_LOCALE_OPTIONS: UiOption[] = [
  { value: 'auto', label: 'Auto (Browser)' },
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी (Hindi)' },
  { value: 'es', label: 'Español (Spanish)' },
  { value: 'fr', label: 'Français (French)' },
  { value: 'de', label: 'Deutsch (German)' },
  { value: 'pt', label: 'Português (Portuguese)' },
  { value: 'ja', label: '日本語 (Japanese)' },
  { value: 'ar', label: 'العربية (Arabic)' },
];

export type TranslationKey =
  | 'appSubtitle'
  | 'tabListen'
  | 'tabVoices'
  | 'tabQueue'
  | 'tabSettings'
  | 'emptyTitle'
  | 'emptyDesc'
  | 'listenToPage'
  | 'scanning'
  | 'modeFull'
  | 'modeDialogue'
  | 'modeBrief'
  | 'modePodcast'
  | 'detectedLabel'
  | 'audioLangLabel'
  | 'originalAuto'
  | 'translating'
  | 'translated'
  | 'addTab'
  | 'queueTitle'
  | 'queueEmpty'
  | 'autoPlayNext'
  | 'exportWav'
  | 'downloadModel'
  | 'loaded'
  | 'localizedVoicesTitle'
  | 'localizedVoicesDesc'
  | 'setDefaultForLang'
  | 'defaultForLang'
  | 'langSectionTitle'
  | 'uiLanguageLabel'
  | 'preferredAudioLabel'
  | 'autoTranslateLabel'
  | 'autoTranslateDesc'
  | 'filtersTitle'
  | 'experienceTitle'
  | 'shortcutsTitle'
  | 'privacyBanner'
  | 'ready';

type Dict = Record<TranslationKey, string>;

const DICTIONARIES: Record<ResolvedUiLocale, Dict> = {
  en: {
    appSubtitle: 'Local AI Audio Studio',
    tabListen: 'Listen',
    tabVoices: 'Voices',
    tabQueue: 'Queue',
    tabSettings: 'Settings',
    emptyTitle: 'Turn any page into studio audio',
    emptyDesc: 'Free local AI voices with Kokoro-82M plus localized voices for every language. Zero cloud uploads, zero word caps.',
    listenToPage: 'Listen to This Page',
    scanning: 'Scanning Page…',
    modeFull: 'Full',
    modeDialogue: 'Dialogue',
    modeBrief: 'Brief',
    modePodcast: '2-Host',
    detectedLabel: 'Detected',
    audioLangLabel: 'Audio Language',
    originalAuto: 'Original',
    translating: 'Translating…',
    translated: 'Translated',
    addTab: 'Add Tab',
    queueTitle: 'Listen-Later Queue',
    queueEmpty: 'Your queue is empty',
    autoPlayNext: 'Auto-play next article',
    exportWav: 'Export WAV',
    downloadModel: 'Download AI Model',
    loaded: 'Loaded',
    localizedVoicesTitle: 'Localized System Voices',
    localizedVoicesDesc: 'EchoRead uses Kokoro-82M for English and automatically switches to your chosen native voice for Hindi, Spanish, French, Japanese, Arabic, and more.',
    setDefaultForLang: 'Set Default',
    defaultForLang: 'Default',
    langSectionTitle: 'Language & Localization',
    uiLanguageLabel: 'Interface language',
    preferredAudioLabel: 'Preferred audio language',
    autoTranslateLabel: 'Auto-translate to preferred language',
    autoTranslateDesc: 'Uses Chrome on-device Translator API when available',
    filtersTitle: 'Smart Listener Filters',
    experienceTitle: 'Reading Experience',
    shortcutsTitle: 'Keyboard Shortcuts',
    privacyBanner: '100% Local & Private. Zero tracking, zero accounts, zero page data sent to external servers.',
    ready: 'Ready',
  },
  hi: {
    appSubtitle: 'लोकल AI ऑडियो स्टूडियो',
    tabListen: 'सुनें',
    tabVoices: 'आवाज़ें',
    tabQueue: 'कतार',
    tabSettings: 'सेटिंग्स',
    emptyTitle: 'किसी भी पेज को स्टूडियो ऑडियो में बदलें',
    emptyDesc: 'Kokoro-82M लोकल AI और हर भाषा के लिए देसी आवाज़ें — बिल्कुल मुफ़्त, निजी और बिना किसी सीमा के।',
    listenToPage: 'यह पेज सुनें',
    scanning: 'पेज स्कैन हो रहा है…',
    modeFull: 'पूरा',
    modeDialogue: 'संवाद',
    modeBrief: 'सारांश',
    modePodcast: '2-होस्ट',
    detectedLabel: 'भाषा',
    audioLangLabel: 'ऑडियो भाषा',
    originalAuto: 'मूल भाषा',
    translating: 'अनुवाद हो रहा है…',
    translated: 'अनूदित',
    addTab: 'टैब जोड़ें',
    queueTitle: 'बाद में सुनें',
    queueEmpty: 'आपकी कतार खाली है',
    autoPlayNext: 'अगला लेख अपने-आप चलाएं',
    exportWav: 'WAV सेव करें',
    downloadModel: 'AI मॉडल डाउनलोड करें',
    loaded: 'लोड हो गया',
    localizedVoicesTitle: 'लोकल सिस्टम आवाज़ें (सभी भाषाएँ)',
    localizedVoicesDesc: 'अंग्रेज़ी के लिए Kokoro-82M और हिन्दी, स्पैनिश, फ़्रेंच, जापानी जैसी भाषाओं के लिए आपकी चुनी हुई देसी आवाज़ अपने-आप उपयोग होती है।',
    setDefaultForLang: 'डिफ़ॉल्ट चुनें',
    defaultForLang: 'डिफ़ॉल्ट',
    langSectionTitle: 'भाषा और लोकलाइज़ेशन',
    uiLanguageLabel: 'इंटरफ़ेस भाषा',
    preferredAudioLabel: 'पसंदीदा ऑडियो भाषा',
    autoTranslateLabel: 'पसंदीदा भाषा में स्वतः अनुवाद',
    autoTranslateDesc: 'उपलब्ध होने पर Chrome ऑन-डिवाइस Translator का उपयोग करता है',
    filtersTitle: 'स्मार्ट लिसनर फ़िल्टर',
    experienceTitle: 'पढ़ने का अनुभव',
    shortcutsTitle: 'कीबोर्ड शॉर्टकट',
    privacyBanner: '100% लोकल और निजी। कोई ट्रैकिंग नहीं, कोई अकाउंट नहीं।',
    ready: 'तैयार',
  },
  es: {
    appSubtitle: 'Estudio de Audio IA Local',
    tabListen: 'Escuchar',
    tabVoices: 'Voces',
    tabQueue: 'Cola',
    tabSettings: 'Ajustes',
    emptyTitle: 'Convierte cualquier página en audio de estudio',
    emptyDesc: 'Voces IA locales gratis con Kokoro-82M y voces nativas para cada idioma. Sin nube ni límites.',
    listenToPage: 'Escuchar esta página',
    scanning: 'Analizando página…',
    modeFull: 'Completo',
    modeDialogue: 'Diálogo',
    modeBrief: 'Resumen',
    modePodcast: '2 Voces',
    detectedLabel: 'Detectado',
    audioLangLabel: 'Idioma de audio',
    originalAuto: 'Original',
    translating: 'Traduciendo…',
    translated: 'Traducido',
    addTab: 'Añadir pestaña',
    queueTitle: 'Lista para escuchar luego',
    queueEmpty: 'Tu cola está vacía',
    autoPlayNext: 'Reproducir siguiente artículo',
    exportWav: 'Exportar WAV',
    downloadModel: 'Descargar modelo IA',
    loaded: 'Cargado',
    localizedVoicesTitle: 'Voces localizadas del sistema',
    localizedVoicesDesc: 'Usa Kokoro-82M para inglés y cambia automáticamente a tu voz nativa preferida en español, hindi, francés y más.',
    setDefaultForLang: 'Usar por defecto',
    defaultForLang: 'Por defecto',
    langSectionTitle: 'Idioma y localización',
    uiLanguageLabel: 'Idioma de la interfaz',
    preferredAudioLabel: 'Idioma de audio preferido',
    autoTranslateLabel: 'Traducir automáticamente al idioma preferido',
    autoTranslateDesc: 'Usa la API Translator local de Chrome cuando esté disponible',
    filtersTitle: 'Filtros inteligentes',
    experienceTitle: 'Experiencia de lectura',
    shortcutsTitle: 'Atajos de teclado',
    privacyBanner: '100% local y privado. Sin rastreo ni cuentas.',
    ready: 'Listo',
  },
  fr: {
    appSubtitle: 'Studio Audio IA Local',
    tabListen: 'Écouter',
    tabVoices: 'Voix',
    tabQueue: 'File',
    tabSettings: 'Réglages',
    emptyTitle: 'Transformez chaque page en audio studio',
    emptyDesc: 'Voix IA locales gratuites avec Kokoro-82M et voix natives pour toutes les langues.',
    listenToPage: 'Écouter cette page',
    scanning: 'Analyse de la page…',
    modeFull: 'Complet',
    modeDialogue: 'Dialogue',
    modeBrief: 'Résumé',
    modePodcast: '2 Hôtes',
    detectedLabel: 'Détecté',
    audioLangLabel: 'Langue audio',
    originalAuto: 'Originale',
    translating: 'Traduction…',
    translated: 'Traduit',
    addTab: 'Ajouter',
    queueTitle: 'À écouter plus tard',
    queueEmpty: 'Votre file est vide',
    autoPlayNext: 'Lire l’article suivant',
    exportWav: 'Exporter WAV',
    downloadModel: 'Télécharger le modèle IA',
    loaded: 'Chargé',
    localizedVoicesTitle: 'Voix localisées du système',
    localizedVoicesDesc: 'EchoRead utilise Kokoro-82M pour l’anglais et bascule vers votre voix native pour le français, l’hindi, l’espagnol, etc.',
    setDefaultForLang: 'Définir par défaut',
    defaultForLang: 'Par défaut',
    langSectionTitle: 'Langue et localisation',
    uiLanguageLabel: 'Langue de l’interface',
    preferredAudioLabel: 'Langue audio préférée',
    autoTranslateLabel: 'Traduire automatiquement',
    autoTranslateDesc: 'Utilise l’API Translator locale de Chrome si disponible',
    filtersTitle: 'Filtres intelligents',
    experienceTitle: 'Expérience de lecture',
    shortcutsTitle: 'Raccourcis clavier',
    privacyBanner: '100% local et privé. Aucun suivi, aucun compte.',
    ready: 'Prêt',
  },
  de: {
    appSubtitle: 'Lokales KI-Audiostudio',
    tabListen: 'Hören',
    tabVoices: 'Stimmen',
    tabQueue: 'Liste',
    tabSettings: 'Optionen',
    emptyTitle: 'Jede Webseite als Studio-Audio hören',
    emptyDesc: 'Kostenlose lokale KI-Stimmen mit Kokoro-82M und native Stimmen für viele Sprachen.',
    listenToPage: 'Diese Seite vorlesen',
    scanning: 'Seite wird gescannt…',
    modeFull: 'Voll',
    modeDialogue: 'Dialog',
    modeBrief: 'Kurz',
    modePodcast: '2 Hosts',
    detectedLabel: 'Erkannt',
    audioLangLabel: 'Audiosprache',
    originalAuto: 'Original',
    translating: 'Übersetzen…',
    translated: 'Übersetzt',
    addTab: 'Tab hinzu',
    queueTitle: 'Später anhören',
    queueEmpty: 'Deine Warteschlange ist leer',
    autoPlayNext: 'Nächsten Artikel automatisch abspielen',
    exportWav: 'WAV exportieren',
    downloadModel: 'KI-Modell laden',
    loaded: 'Geladen',
    localizedVoicesTitle: 'Lokalisierte Systemstimmen',
    localizedVoicesDesc: 'Nutzt Kokoro-82M für Englisch und wechselt automatisch zur passenden Stimme für Deutsch, Spanisch, Hindi und mehr.',
    setDefaultForLang: 'Als Standard',
    defaultForLang: 'Standard',
    langSectionTitle: 'Sprache & Lokalisierung',
    uiLanguageLabel: 'Oberflächensprache',
    preferredAudioLabel: 'Bevorzugte Audiosprache',
    autoTranslateLabel: 'Automatisch übersetzen',
    autoTranslateDesc: 'Nutzt die lokale Chrome Translator-API falls verfügbar',
    filtersTitle: 'Intelligente Filter',
    experienceTitle: 'Leseerlebnis',
    shortcutsTitle: 'Tastenkürzel',
    privacyBanner: '100% lokal und privat. Kein Tracking, kein Konto.',
    ready: 'Bereit',
  },
  pt: {
    appSubtitle: 'Estúdio de Áudio IA Local',
    tabListen: 'Ouvir',
    tabVoices: 'Vozes',
    tabQueue: 'Fila',
    tabSettings: 'Ajustes',
    emptyTitle: 'Transforme qualquer página em áudio',
    emptyDesc: 'Vozes IA locais gratuitas com Kokoro-82M e vozes nativas para vários idiomas.',
    listenToPage: 'Ouvir esta página',
    scanning: 'Analisando página…',
    modeFull: 'Completo',
    modeDialogue: 'Diálogo',
    modeBrief: 'Resumo',
    modePodcast: '2 Hosts',
    detectedLabel: 'Detectado',
    audioLangLabel: 'Idioma do áudio',
    originalAuto: 'Original',
    translating: 'Traduzindo…',
    translated: 'Traduzido',
    addTab: 'Adicionar',
    queueTitle: 'Ouvir mais tarde',
    queueEmpty: 'Sua fila está vazia',
    autoPlayNext: 'Reproduzir próximo artigo',
    exportWav: 'Exportar WAV',
    downloadModel: 'Baixar modelo IA',
    loaded: 'Carregado',
    localizedVoicesTitle: 'Vozes localizadas do sistema',
    localizedVoicesDesc: 'Usa Kokoro-82M para inglês e muda automaticamente para sua voz nativa em português, hindi, espanhol e mais.',
    setDefaultForLang: 'Definir padrão',
    defaultForLang: 'Padrão',
    langSectionTitle: 'Idioma e localização',
    uiLanguageLabel: 'Idioma da interface',
    preferredAudioLabel: 'Idioma de áudio preferido',
    autoTranslateLabel: 'Traduzir automaticamente',
    autoTranslateDesc: 'Usa a API Translator local do Chrome quando disponível',
    filtersTitle: 'Filtros inteligentes',
    experienceTitle: 'Experiência de leitura',
    shortcutsTitle: 'Atalhos de teclado',
    privacyBanner: '100% local e privado. Sem rastreamento ou contas.',
    ready: 'Pronto',
  },
  ja: {
    appSubtitle: 'ローカルAIオーディオスタジオ',
    tabListen: '再生',
    tabVoices: '音声',
    tabQueue: 'キュー',
    tabSettings: '設定',
    emptyTitle: 'あらゆるページを自然な音声に',
    emptyDesc: 'Kokoro-82Mの無料ローカルAI音声と各言語のネイティブ音声に対応。',
    listenToPage: 'このページを聴く',
    scanning: 'ページを解析中…',
    modeFull: '全文',
    modeDialogue: '対話',
    modeBrief: '要約',
    modePodcast: '2人会話',
    detectedLabel: '検出言語',
    audioLangLabel: '音声言語',
    originalAuto: '原文',
    translating: '翻訳中…',
    translated: '翻訳済',
    addTab: '追加',
    queueTitle: 'あとで聴く',
    queueEmpty: 'キューは空です',
    autoPlayNext: '次の記事を自動再生',
    exportWav: 'WAV出力',
    downloadModel: 'AIモデルを取得',
    loaded: '準備完了',
    localizedVoicesTitle: '多言語システム音声',
    localizedVoicesDesc: '英語はKokoro-82M、日本語・ヒンディー語・スペイン語などは自動でネイティブ音声に切り替わります。',
    setDefaultForLang: '既定にする',
    defaultForLang: '既定',
    langSectionTitle: '言語とローカライズ',
    uiLanguageLabel: '表示言語',
    preferredAudioLabel: '優先音声言語',
    autoTranslateLabel: '優先言語へ自動翻訳',
    autoTranslateDesc: '利用可能な場合Chromeのローカル翻訳APIを使用',
    filtersTitle: 'スマートフィルター',
    experienceTitle: '再生体験',
    shortcutsTitle: 'キーボード操作',
    privacyBanner: '100%ローカル＆プライバシー保護。外部送信なし。',
    ready: '待機中',
  },
  ar: {
    appSubtitle: 'استوديو صوتي محلي بالذكاء الاصطناعي',
    tabListen: 'استماع',
    tabVoices: 'الأصوات',
    tabQueue: 'القائمة',
    tabSettings: 'الإعدادات',
    emptyTitle: 'حوّل أي صفحة إلى صوت بجودة الاستوديو',
    emptyDesc: 'أصوات ذكاء اصطناعي محلية مجانية مع Kokoro-82M وأصوات أصلية لكل لغة بدون حدود.',
    listenToPage: 'استمع لهذه الصفحة',
    scanning: 'جارٍ تحليل الصفحة…',
    modeFull: 'كامل',
    modeDialogue: 'حوار',
    modeBrief: 'ملخص',
    modePodcast: 'مذيعان',
    detectedLabel: 'اللغة المكتشفة',
    audioLangLabel: 'لغة الصوت',
    originalAuto: 'الأصلية',
    translating: 'جارٍ الترجمة…',
    translated: 'مترجم',
    addTab: 'إضافة',
    queueTitle: 'قائمة الاستماع لاحقًا',
    queueEmpty: 'القائمة فارغة',
    autoPlayNext: 'تشغيل المقال التالي تلقائيًا',
    exportWav: 'تصدير WAV',
    downloadModel: 'تحميل نموذج الذكاء',
    loaded: 'تم التحميل',
    localizedVoicesTitle: 'الأصوات المحلية للنظام',
    localizedVoicesDesc: 'يستخدم Kokoro-82M للإنجليزية ويتحول تلقائيًا لصوتك المفضل للعربية والهندية والإسبانية وغيرها.',
    setDefaultForLang: 'تعيين كافتراضي',
    defaultForLang: 'افتراضي',
    langSectionTitle: 'اللغة والتوطين',
    uiLanguageLabel: 'لغة الواجهة',
    preferredAudioLabel: 'لغة الصوت المفضلة',
    autoTranslateLabel: 'ترجمة تلقائية للغة المفضلة',
    autoTranslateDesc: 'يستخدم مترجم Chrome المحلي عند توفره',
    filtersTitle: 'فلاتر ذكية',
    experienceTitle: 'تجربة القراءة',
    shortcutsTitle: 'اختصارات لوحة المفاتيح',
    privacyBanner: '100% محلي وخاص. بدون تتبع أو حسابات.',
    ready: 'جاهز',
  },
};

export function resolveUiLocale(setting: UiLocaleSetting): ResolvedUiLocale {
  if (setting !== 'auto') return setting;
  const raw =
    (typeof chrome !== 'undefined' && chrome.i18n?.getUILanguage?.()) ||
    (typeof navigator !== 'undefined' && navigator.language) ||
    'en';
  const base = raw.toLowerCase().split('-')[0] as ResolvedUiLocale;
  if (base in DICTIONARIES) return base;
  return 'en';
}

export function isRtlLocale(locale: ResolvedUiLocale): boolean {
  return locale === 'ar';
}

export function t(locale: ResolvedUiLocale, key: TranslationKey): string {
  return DICTIONARIES[locale]?.[key] ?? DICTIONARIES.en[key];
}

export function getAllLocaleKeys(): TranslationKey[] {
  return Object.keys(DICTIONARIES.en) as TranslationKey[];
}

export function getSupportedResolvedLocales(): ResolvedUiLocale[] {
  return Object.keys(DICTIONARIES) as ResolvedUiLocale[];
}
