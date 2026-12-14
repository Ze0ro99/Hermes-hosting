'use client';

import type {
  AppLocale,
  GlobalSensedSignal,
  HypothesisRanking,
  MathTrajectoryMetrics,
  PlatformImpactSummary,
  ScenarioProbabilities,
  LiveEvent,
  ForecastBranch,
  SelectedMapItem,
} from '@/lib/types';
import { getScenarioCopy } from '@/lib/i18n';
import { computeSelectedRiskIndicators } from '@/lib/selected-risk-indicators.mjs';
import { computeSelectedTemporalIndicators } from '@/lib/selected-risk-temporal.mjs';
import ObservatoryCharts from '@/components/observatory/ObservatoryCharts';

interface ObservatoryAnalyticsPanelProps {
  locale: AppLocale;
  eventCount: number;
  events: LiveEvent[];
  globalSignals: GlobalSensedSignal[];
  forecasts: ForecastBranch[];
  selectedItem: SelectedMapItem | null;
  onSelectItem: (item: SelectedMapItem) => void;
  forecastCount: number;
  probabilities: ScenarioProbabilities;
  metrics: MathTrajectoryMetrics;
  hypotheses: HypothesisRanking[];
  platformImpact: PlatformImpactSummary[];
  lastSenseUtc: string | null;
  coverageNote: string | null;
  sourceCounts: { usgsCount?: number; eonetCount?: number; osintCount?: number } | null;
}

const COPY: Record<AppLocale, {
  eyebrow: string; title: string; subtitle: string; inputs: string;
  records: string; recordsNote: string; signals: string; signalsNote: string;
  branches: string; branchesNote: string; distribution: string; distributionNote: string; evidenceNote: string;
  model: string;
  resilience: string; resilienceNote: string;
  disinfo: string; disinfoNote: string;
  impact: string; impactNote: string;
  narrative: string; narrativeNote: string;
  economic: string; economicNote: string;
  span: string; spanNote: string;
  risk: string; riskNote: string; phase: string; phaseNote: string;
  entropy: string; entropyNote: string; resonance: string; resonanceNote: string;
  platform: string; platformNote: string; ach: string; achNote: string;
  rank: string; hypothesis: string; supports: string; falsifies: string; score: string;
  formulas: string; sourceMix: string; refreshed: string; notFetched: string;
  coverage: string; noCoverage: string; eventsCount: string; signalsCount: string; forecastsCount: string;
}> = {
  en: {
    eyebrow: 'OBSERVATORY / ANALYTICS', title: 'Indicators and analysis', subtitle: 'A transparent view of the current workspace inputs, external source returns, and model-derived indicators.',
    inputs: 'Current workspace inputs', records: 'Analysis records', recordsNote: 'May include demonstration records or items added in this session.',
    signals: 'External source signals', signalsNote: 'Returned by connected feeds; availability and coverage vary by source.',
    branches: 'Scenario branches', branchesNote: 'Generated analytical branches, not verified predictions.',
    distribution: 'Scenario model weights', distributionNote: 'Normalized model allocation, not calibrated real-world event probabilities.', evidenceNote: 'Included evidence: {included}; excluded non-empirical or unclassified records: {excluded}. Weights are heuristic and uncalibrated.',
    model: 'Model-derived indicators',
    resilience: 'Model resilience score', resilienceNote: 'A bounded heuristic derived from scenario balance, source-grade weighting and weighted impact inputs; not a measured resilience rating.',
    disinfo: 'Disinformation input peak', disinfoNote: 'The maximum disinformation-velocity value entered among current records; it is not measured platform-wide activity.',
    impact: 'Weighted impact input (bps)', impactNote: 'The weighted sum of market-impact inputs stored in workspace records; not a live market measurement.',
    narrative: 'Narrative-map coupling', narrativeNote: 'A constructed indicator based on symbolic map-marker weights; it is not an observed network statistic or causal proof.',
    economic: 'Economic-marker vector', economicNote: 'A constructed index using artifact marker weights and model inputs; it is not a published economic indicator.',
    span: 'Modeled geodesic span', spanNote: 'The sum of calculated geodesic links between current workspace events; not a measured path of real-world propagation.', risk: 'Next-cascade heuristic', riskNote: 'Internal score derived from the current inputs; not a measured incident likelihood.',
    phase: 'Pi-phase harmonic', phaseNote: 'Exploratory mathematical output; not a Pi Network measurement or blockchain metric.',
    entropy: 'Model entropy (base π)', entropyNote: 'Internal dispersion measure used by this model, not a calibrated confidence score.',
    resonance: 'Cross-map resonance', resonanceNote: 'Constructed from marker weights; not proof of a real-world causal correlation.',
    platform: 'Platform impact matrix', platformNote: 'Weighted analytical pressure from workspace records, not live infrastructure telemetry.',
    ach: 'Competing hypotheses (ACH)', achNote: 'The ordering reflects current support and falsification inputs. A low falsification score is not proof that a hypothesis is true.',
    rank: 'Rank', hypothesis: 'Hypothesis', supports: 'Supports', falsifies: 'Falsifies', score: 'Falsification score',
    formulas: 'Show formulas and interpretations', sourceMix: 'External source mix', refreshed: 'Last source refresh (UTC)', notFetched: 'No successful source refresh recorded in this session.',
    coverage: 'Coverage note', noCoverage: 'No additional coverage note was returned.',
    eventsCount: 'records', signalsCount: 'signals', forecastsCount: 'branches',
  },
  ar: {
    eyebrow: 'المرصد / التحليلات', title: 'المؤشرات والتحليلات', subtitle: 'عرض شفاف لمدخلات مساحة العمل الحالية وإشارات المصادر الخارجية والمؤشرات التي ينتجها النموذج.',
    inputs: 'مدخلات مساحة العمل الحالية', records: 'سجلات التحليل', recordsNote: 'قد تتضمن سجلات تجريبية أو عناصر أضيفت خلال الجلسة.',
    signals: 'إشارات المصادر الخارجية', signalsNote: 'بيانات أعادتها المصادر المتصلة؛ يختلف التوافر ومستوى التغطية حسب المصدر.',
    branches: 'فروع السيناريوهات', branchesNote: 'مسارات تحليلية مولّدة وليست تنبؤات مؤكدة.',
    distribution: 'أوزان السيناريوهات النموذجية', distributionNote: 'توزيع نموذجي مُطبّع، وليس احتمالات معايرة لوقوع أحداث في العالم الحقيقي.', evidenceNote: 'الأدلة الداخلة في الحساب: {included}؛ السجلات غير التجريبية أو غير المصنفة المستبعدة: {excluded}. الأوزان استدلالية وغير معايرة.',
    model: 'مؤشرات مشتقة من النموذج',
    resilience: 'مؤشر المرونة النموذجي', resilienceNote: 'درجة استدلالية محدودة مشتقة من توازن السيناريوهات وأوزان موثوقية السجلات ومدخلات الأثر؛ وليست قياساً فعلياً للمرونة.',
    disinfo: 'ذروة مدخلات ضغط التضليل', disinfoNote: 'أعلى قيمة لسرعة التضليل أُدخلت ضمن السجلات الحالية؛ وليست قياساً شاملاً لنشاط المنصات.',
    impact: 'مدخل الأثر الموزون (نقطة أساس)', impactNote: 'مجموع موزون لمدخلات الأثر المسجلة في مساحة العمل؛ وليس قياساً مباشراً للسوق.',
    narrative: 'اقتران خريطة السرديات', narrativeNote: 'مؤشر مركب من أوزان علامات رمزية على الخرائط؛ ولا يمثل إحصاءً مرصوداً لشبكة أو دليلاً سببياً.',
    economic: 'متجه العلامات الاقتصادية', economicNote: 'مؤشر مركب من أوزان علامات المواد المرجعية ومدخلات النموذج؛ وليس مؤشراً اقتصادياً منشوراً.',
    span: 'الامتداد الجيوديسي النموذجي', spanNote: 'مجموع المسافات الجيوديسية المحسوبة بين أحداث مساحة العمل الحالية؛ وليس مسار انتشار حقيقياً مقاساً.', risk: 'مؤشر التصاعد المتسلسل', riskNote: 'درجة داخلية مشتقة من المدخلات الحالية وليست احتمالاً مقاساً لوقوع حادث.',
    phase: 'التوافق الطوري مع π', phaseNote: 'ناتج رياضي استكشافي؛ ليس قياساً لشبكة Pi أو مؤشراً على سلسلة الكتل.',
    entropy: 'إنتروبيا النموذج (أساس π)', entropyNote: 'مقياس داخلي للتشتت يستخدمه النموذج، وليس درجة ثقة معايرة.',
    resonance: 'الرنين بين الخرائط', resonanceNote: 'مؤشر مركب من أوزان العلامات؛ لا يثبت وجود ارتباط سببي في الواقع.',
    platform: 'مصفوفة تأثير المنصات', platformNote: 'ضغط تحليلي موزون من سجلات مساحة العمل، وليس بيانات قياس مباشرة للبنية التحتية.',
    ach: 'الفرضيات المتنافسة (ACH)', achNote: 'يعكس الترتيب أدلة الدعم والتفنيد الحالية. انخفاض درجة التفنيد لا يثبت صحة الفرضية.',
    rank: 'الترتيب', hypothesis: 'الفرضية', supports: 'أدلة داعمة', falsifies: 'أدلة مفنّدة', score: 'درجة التفنيد',
    formulas: 'عرض المعادلات والتفسيرات', sourceMix: 'توزيع المصادر الخارجية', refreshed: 'آخر تحديث للمصادر (UTC)', notFetched: 'لا يوجد تحديث ناجح مسجل للمصادر في هذه الجلسة.',
    coverage: 'ملاحظة التغطية', noCoverage: 'لم تُرجع المصادر ملاحظة إضافية عن التغطية.',
    eventsCount: 'سجلات', signalsCount: 'إشارات', forecastsCount: 'فروع',
  },
  fr: {
    eyebrow: 'OBSERVATOIRE / ANALYSES', title: 'Indicateurs et analyses', subtitle: 'Vue transparente des entrées de l’espace de travail, des sources externes et des indicateurs produits par le modèle.',
    inputs: 'Entrées actuelles', records: 'Dossiers d’analyse', recordsNote: 'Peuvent inclure des exemples ou des éléments ajoutés pendant cette session.',
    signals: 'Signaux de sources externes', signalsNote: 'Résultats des flux connectés; disponibilité et couverture variables.',
    branches: 'Branches de scénario', branchesNote: 'Branches analytiques générées, pas des prédictions vérifiées.',
    distribution: 'Pondérations du modèle de scénario', distributionNote: 'Répartition normalisée du modèle, pas des probabilités réelles calibrées.', evidenceNote: 'Éléments inclus : {included} ; éléments non empiriques ou non classés exclus : {excluded}. Pondérations heuristiques non calibrées.',
    model: 'Indicateurs dérivés du modèle',
    resilience: 'Score de résilience du modèle', resilienceNote: 'Heuristique bornée dérivée de l’équilibre des scénarios, des pondérations de fiabilité et des entrées d’impact; ce n’est pas une mesure observée.',
    disinfo: 'Pic des entrées de désinformation', disinfoNote: 'Valeur maximale de vitesse de désinformation saisie dans les dossiers; ce n’est pas une mesure de l’activité globale des plateformes.',
    impact: 'Entrée d’impact pondérée (pb)', impactNote: 'Somme pondérée des entrées d’impact enregistrées; ce n’est pas une mesure de marché en direct.',
    narrative: 'Couplage de la carte narrative', narrativeNote: 'Indicateur construit à partir de poids de marqueurs symboliques; il ne constitue ni une statistique de réseau observée ni une preuve causale.',
    economic: 'Vecteur de marqueurs économiques', economicNote: 'Indice construit à partir des poids des marqueurs et des entrées du modèle; ce n’est pas un indicateur économique publié.',
    span: 'Portée géodésique modélisée', spanNote: 'Somme des distances géodésiques calculées entre les événements actuels; ce n’est pas une propagation réelle mesurée.', risk: 'Heuristique de cascade', riskNote: 'Score interne issu des entrées actuelles, pas une probabilité mesurée d’incident.',
    phase: 'Harmonique de phase π', phaseNote: 'Résultat mathématique exploratoire, pas une mesure du réseau Pi ni de la blockchain.',
    entropy: 'Entropie du modèle (base π)', entropyNote: 'Mesure interne de dispersion, pas un score de confiance calibré.',
    resonance: 'Résonance inter-cartes', resonanceNote: 'Construite à partir de poids de marqueurs; ne prouve pas une causalité réelle.',
    platform: 'Matrice d’impact des plateformes', platformNote: 'Pression analytique pondérée par les dossiers, pas une télémétrie d’infrastructure en direct.',
    ach: 'Hypothèses concurrentes (ACH)', achNote: 'Le classement reflète les éléments actuels. Un faible score de réfutation ne prouve pas qu’une hypothèse est vraie.',
    rank: 'Rang', hypothesis: 'Hypothèse', supports: 'Appuie', falsifies: 'Réfute', score: 'Score de réfutation',
    formulas: 'Afficher les formules et interprétations', sourceMix: 'Répartition des sources externes', refreshed: 'Dernière actualisation des sources (UTC)', notFetched: 'Aucune actualisation réussie enregistrée pour cette session.',
    coverage: 'Note de couverture', noCoverage: 'Aucune note de couverture supplémentaire.',
    eventsCount: 'dossiers', signalsCount: 'signaux', forecastsCount: 'branches',
  },
  id: {
    eyebrow: 'OBSERVATORIUM / ANALITIK', title: 'Indikator dan analisis', subtitle: 'Tampilan transparan atas input ruang kerja, hasil sumber eksternal, dan indikator yang dihasilkan model.',
    inputs: 'Input ruang kerja saat ini', records: 'Catatan analisis', recordsNote: 'Dapat mencakup data contoh atau item yang ditambahkan selama sesi ini.',
    signals: 'Sinyal sumber eksternal', signalsNote: 'Hasil dari feed yang terhubung; ketersediaan dan cakupan berbeda menurut sumber.',
    branches: 'Cabang skenario', branchesNote: 'Cabang analitis yang dihasilkan, bukan prediksi terverifikasi.',
    distribution: 'Bobot model skenario', distributionNote: 'Alokasi model yang dinormalisasi, bukan probabilitas kejadian dunia nyata yang terkalibrasi.', evidenceNote: 'Bukti yang disertakan: {included}; catatan non-empiris atau tidak terklasifikasi yang dikecualikan: {excluded}. Bobot bersifat heuristik dan tidak terkalibrasi.',
    model: 'Indikator turunan model',
    resilience: 'Skor ketahanan model', resilienceNote: 'Heuristik terbatas dari keseimbangan skenario, bobot tingkat sumber, dan input dampak; bukan pengukuran ketahanan nyata.',
    disinfo: 'Puncak input disinformasi', disinfoNote: 'Nilai kecepatan disinformasi tertinggi yang dimasukkan pada catatan saat ini; bukan pengukuran aktivitas seluruh platform.',
    impact: 'Input dampak berbobot (bps)', impactNote: 'Jumlah berbobot dari input dampak dalam catatan ruang kerja; bukan pengukuran pasar langsung.',
    narrative: 'Kopling peta naratif', narrativeNote: 'Indikator konstruksi dari bobot penanda peta simbolis; bukan statistik jaringan teramati atau bukti kausal.',
    economic: 'Vektor penanda ekonomi', economicNote: 'Indeks konstruksi dari bobot penanda artefak dan input model; bukan indikator ekonomi yang diterbitkan.',
    span: 'Rentang geodesik model', spanNote: 'Jumlah jarak geodesik yang dihitung antara peristiwa ruang kerja saat ini; bukan lintasan propagasi nyata yang diukur.', risk: 'Heuristik eskalasi berantai', riskNote: 'Skor internal dari input saat ini, bukan kemungkinan insiden yang diukur.',
    phase: 'Harmonik fase π', phaseNote: 'Hasil matematis eksploratif; bukan pengukuran Pi Network atau metrik blockchain.',
    entropy: 'Entropi model (basis π)', entropyNote: 'Ukuran sebaran internal, bukan skor keyakinan terkalibrasi.',
    resonance: 'Resonansi lintas peta', resonanceNote: 'Dibentuk dari bobot penanda; bukan bukti korelasi sebab-akibat nyata.',
    platform: 'Matriks dampak platform', platformNote: 'Tekanan analitis berbobot dari catatan ruang kerja, bukan telemetri infrastruktur langsung.',
    ach: 'Hipotesis bersaing (ACH)', achNote: 'Urutan mencerminkan bukti dukungan dan falsifikasi saat ini. Skor falsifikasi rendah bukan bukti bahwa hipotesis benar.',
    rank: 'Peringkat', hypothesis: 'Hipotesis', supports: 'Mendukung', falsifies: 'Menyanggah', score: 'Skor falsifikasi',
    formulas: 'Tampilkan rumus dan interpretasi', sourceMix: 'Komposisi sumber eksternal', refreshed: 'Pembaruan sumber terakhir (UTC)', notFetched: 'Belum ada pembaruan sumber yang berhasil tercatat pada sesi ini.',
    coverage: 'Catatan cakupan', noCoverage: 'Tidak ada catatan cakupan tambahan.',
    eventsCount: 'catatan', signalsCount: 'sinyal', forecastsCount: 'cabang',
  },
  vi: {
    eyebrow: 'ĐÀI QUAN SÁT / PHÂN TÍCH', title: 'Chỉ số và phân tích', subtitle: 'Hiển thị minh bạch dữ liệu đầu vào hiện tại, kết quả nguồn bên ngoài và chỉ số do mô hình tạo ra.',
    inputs: 'Dữ liệu đầu vào hiện tại', records: 'Hồ sơ phân tích', recordsNote: 'Có thể bao gồm dữ liệu minh họa hoặc mục được thêm trong phiên này.',
    signals: 'Tín hiệu từ nguồn bên ngoài', signalsNote: 'Kết quả từ nguồn đã kết nối; mức khả dụng và phạm vi có thể khác nhau.',
    branches: 'Nhánh kịch bản', branchesNote: 'Nhánh phân tích được tạo ra, không phải dự đoán đã xác minh.',
    distribution: 'Trọng số mô hình kịch bản', distributionNote: 'Phân bổ chuẩn hóa của mô hình, không phải xác suất sự kiện thực tế đã hiệu chỉnh.', evidenceNote: 'Bằng chứng được tính: {included}; hồ sơ phi thực nghiệm hoặc chưa phân loại bị loại: {excluded}. Trọng số chỉ mang tính heuristic, chưa được hiệu chuẩn.',
    model: 'Chỉ số do mô hình tạo ra',
    resilience: 'Điểm khả năng chống chịu của mô hình', resilienceNote: 'Chỉ số heuristic có giới hạn từ cân bằng kịch bản, trọng số độ tin cậy nguồn và dữ liệu tác động; không phải phép đo thực tế.',
    disinfo: 'Đỉnh dữ liệu đầu vào tin giả', disinfoNote: 'Giá trị tốc độ tin giả cao nhất được nhập trong hồ sơ hiện tại; không phải phép đo hoạt động trên toàn nền tảng.',
    impact: 'Dữ liệu tác động có trọng số (bps)', impactNote: 'Tổng có trọng số của dữ liệu tác động trong hồ sơ; không phải phép đo thị trường trực tiếp.',
    narrative: 'Liên kết bản đồ tường thuật', narrativeNote: 'Chỉ số được tạo từ trọng số dấu hiệu bản đồ biểu tượng; không phải thống kê mạng được quan sát hay bằng chứng nhân quả.',
    economic: 'Vector dấu hiệu kinh tế', economicNote: 'Chỉ số được tạo từ trọng số dấu hiệu hiện vật và dữ liệu mô hình; không phải chỉ báo kinh tế được công bố.',
    span: 'Phạm vi trắc địa mô hình', spanNote: 'Tổng khoảng cách trắc địa tính toán giữa các sự kiện hiện tại; không phải đường lan truyền thực tế được đo lường.', risk: 'Chỉ số heuristic về chuỗi leo thang', riskNote: 'Điểm nội bộ từ dữ liệu đầu vào hiện tại, không phải xác suất sự cố được đo lường.',
    phase: 'Hài hòa pha π', phaseNote: 'Kết quả toán học mang tính khám phá; không phải phép đo Pi Network hay chỉ số blockchain.',
    entropy: 'Entropy mô hình (cơ số π)', entropyNote: 'Thước đo phân tán nội bộ, không phải điểm tin cậy đã hiệu chỉnh.',
    resonance: 'Cộng hưởng liên bản đồ', resonanceNote: 'Được xây dựng từ trọng số dấu hiệu; không chứng minh quan hệ nhân quả ngoài thực tế.',
    platform: 'Ma trận tác động nền tảng', platformNote: 'Áp lực phân tích có trọng số từ hồ sơ hiện tại, không phải telemetry hạ tầng trực tiếp.',
    ach: 'Các giả thuyết cạnh tranh (ACH)', achNote: 'Thứ hạng phản ánh bằng chứng hỗ trợ và bác bỏ hiện tại. Điểm bác bỏ thấp không chứng minh giả thuyết đúng.',
    rank: 'Hạng', hypothesis: 'Giả thuyết', supports: 'Ủng hộ', falsifies: 'Bác bỏ', score: 'Điểm bác bỏ',
    formulas: 'Hiển thị công thức và diễn giải', sourceMix: 'Cơ cấu nguồn bên ngoài', refreshed: 'Lần làm mới nguồn gần nhất (UTC)', notFetched: 'Chưa ghi nhận lần làm mới nguồn thành công trong phiên này.',
    coverage: 'Ghi chú phạm vi', noCoverage: 'Không có ghi chú phạm vi bổ sung.',
    eventsCount: 'hồ sơ', signalsCount: 'tín hiệu', forecastsCount: 'nhánh',
  },
};

function numberText(value: number, locale: AppLocale, digits = 0): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
}

const FOCUS_COPY: Record<AppLocale, {
  title: string; notFound: string; event: string; signal: string; forecast: string; symbolic: string;
  escalation: string; fragility: string; misinformation: string; influence: string; density: string;
  unavailable: string; records: string; coverage: string; related: string; openOnMap: string;
  linkedEvent: string; nearbyContext: string; distance: string; note: string;
}> = {
  en: {
    title: 'Selected map item — focused indicators', notFound: 'The selected item is no longer in the current data set.',
    event: 'Workspace event', signal: 'Source signal', forecast: 'Scenario projection', symbolic: 'Interpretive marker',
    escalation: 'Escalation composite', fragility: 'Fragility input', misinformation: 'Disinformation input',
    influence: 'Impact input index', density: 'Nearby records', unavailable: 'Not available', records: 'records',
    coverage: 'input coverage', related: 'Related map records', openOnMap: 'Focus on map', linkedEvent: 'Linked event', nearbyContext: 'Nearby context', distance: 'km',
    note: 'Scores are bounded analytical proxies, not calibrated probabilities or live telemetry. Nearby records count other workspace records within 250 km; they do not measure physical incident density. Unsupported values are left unavailable.',
  },
  ar: {
    title: 'العنصر المحدد على الخريطة — مؤشرات مركّزة', notFound: 'العنصر المحدد لم يعد موجوداً ضمن مجموعة البيانات الحالية.',
    event: 'حدث في مساحة العمل', signal: 'إشارة من مصدر', forecast: 'مسار سيناريو متوقع', symbolic: 'علامة تفسيرية',
    escalation: 'مؤشر التصعيد المركّب', fragility: 'مدخل الهشاشة', misinformation: 'مدخل التضليل',
    influence: 'مؤشر مدخل الأثر', density: 'السجلات القريبة', unavailable: 'غير متاح', records: 'سجلات',
    coverage: 'تغطية المدخلات', related: 'سجلات مرتبطة على الخريطة', openOnMap: 'عرض على الخريطة', linkedEvent: 'حدث مرتبط', nearbyContext: 'سياق جغرافي قريب', distance: 'كم',
    note: 'القيم درجات تحليلية محدودة وليست احتمالات معايرة أو قياسات لحظية. الكثافة تحصي سجلات مساحة العمل الأخرى ضمن 250 كم، ولا تقيس كثافة الحوادث المادية. لا تُقدّر القيم التي لا يدعمها المصدر.',
  },
  fr: {
    title: 'Élément cartographique sélectionné — indicateurs ciblés', notFound: 'L’élément sélectionné ne figure plus dans les données actuelles.',
    event: 'Événement de l’espace de travail', signal: 'Signal de source', forecast: 'Projection de scénario', symbolic: 'Marqueur interprétatif',
    escalation: 'Indice composite d’escalade', fragility: 'Entrée de fragilité', misinformation: 'Entrée de désinformation',
    influence: 'Indice d’impact', density: 'Enregistrements proches', unavailable: 'Indisponible', records: 'enregistrements',
    coverage: 'couverture des entrées', related: 'Enregistrements cartographiques liés', openOnMap: 'Voir sur la carte', linkedEvent: 'Événement lié', nearbyContext: 'Contexte proche', distance: 'km',
    note: 'Les scores sont des indicateurs analytiques bornés, pas des probabilités calibrées ni de la télémétrie en direct. La densité compte les autres enregistrements de l’espace de travail dans un rayon de 250 km, pas les incidents physiques.',
  },
  id: {
    title: 'Item peta terpilih — indikator terfokus', notFound: 'Item yang dipilih tidak lagi tersedia dalam kumpulan data saat ini.',
    event: 'Peristiwa ruang kerja', signal: 'Sinyal sumber', forecast: 'Proyeksi skenario', symbolic: 'Penanda interpretatif',
    escalation: 'Indeks eskalasi gabungan', fragility: 'Masukan kerapuhan', misinformation: 'Masukan disinformasi',
    influence: 'Indeks masukan dampak', density: 'Catatan terdekat', unavailable: 'Tidak tersedia', records: 'catatan',
    coverage: 'cakupan input', related: 'Catatan peta terkait', openOnMap: 'Fokus di peta', linkedEvent: 'Peristiwa terkait', nearbyContext: 'Konteks sekitar', distance: 'km',
    note: 'Skor adalah proksi analitis terbatas, bukan probabilitas terkalibrasi atau telemetri langsung. Kepadatan menghitung catatan ruang kerja lain dalam radius 250 km, bukan kepadatan insiden fisik.',
  },
  vi: {
    title: 'Mục bản đồ đã chọn — chỉ số tập trung', notFound: 'Mục đã chọn không còn trong tập dữ liệu hiện tại.',
    event: 'Sự kiện trong không gian làm việc', signal: 'Tín hiệu nguồn', forecast: 'Dự phóng kịch bản', symbolic: 'Dấu mốc diễn giải',
    escalation: 'Chỉ số leo thang tổng hợp', fragility: 'Đầu vào tính dễ tổn thương', misinformation: 'Đầu vào thông tin sai lệch',
    influence: 'Chỉ số đầu vào tác động', density: 'Bản ghi lân cận', unavailable: 'Không có dữ liệu', records: 'bản ghi',
    coverage: 'mức bao phủ đầu vào', related: 'Bản ghi bản đồ liên quan', openOnMap: 'Tập trung trên bản đồ', linkedEvent: 'Sự kiện liên kết', nearbyContext: 'Ngữ cảnh lân cận', distance: 'km',
    note: 'Điểm số là chỉ báo phân tích có giới hạn, không phải xác suất đã hiệu chuẩn hay dữ liệu đo trực tiếp. Mật độ đếm các bản ghi khác trong không gian làm việc trong bán kính 250 km, không phải mật độ sự cố vật lý.',
  },
};

export default function ObservatoryAnalyticsPanel({
  locale, eventCount, events, globalSignals, forecasts, selectedItem, onSelectItem, forecastCount, probabilities, metrics,
  hypotheses, platformImpact, lastSenseUtc, coverageNote, sourceCounts,
}: ObservatoryAnalyticsPanelProps) {
  const copy = COPY[locale] ?? COPY.en;
  const counts = {
    gdacs: globalSignals.filter((signal) => signal.source === 'GDACS').length,
    usgs: sourceCounts?.usgsCount ?? globalSignals.filter((signal) => signal.source === 'USGS_Seismic').length,
    eonet: sourceCounts?.eonetCount ?? globalSignals.filter((signal) => signal.source === 'NASA_EONET').length,
    osint: sourceCounts?.osintCount ?? globalSignals.filter((signal) => signal.source === 'OSINT_Relay').length,
  };
  const focusedSnapshot = selectedItem
    ? computeSelectedRiskIndicators({ selectedItem, events, signals: globalSignals, forecasts })
    : null;
  const focusedTemporal = selectedItem
    ? computeSelectedTemporalIndicators({ selectedItem, events, signals: globalSignals })
    : null;
  const temporalLabels = locale === 'ar'
    ? { age: 'عمر السجل (ساعة)', current: 'سجلات آخر ساعة', previous: 'الساعة السابقة', change: 'التغير خلال ساعة', short: 'آخر 15 دقيقة', baseline: '45 دقيقة سابقة', shortChange: 'تغير السرعة القصيرة', impact: 'الأثر الاقتصادي المصدر (نقطة أساس)', source: 'أساس الوقت', future: 'توقيت مستقبلي غير صالح لحساب العمر', unavailable: 'غير متاح', basis: 'تُقارن السجلات ذات أساس التوقيت نفسه فقط؛ هذا معدل وصول بيانات وليس معدل حوادث أو توقعاً.' }
    : locale === 'fr'
      ? { age: 'Âge du dossier (h)', current: 'Dossiers dernière heure', previous: 'Heure précédente', change: 'Variation sur une heure', short: 'Dernières 15 minutes', baseline: '45 minutes précédentes', shortChange: 'Variation à court terme', impact: 'Impact économique source (pb)', source: 'Base temporelle', future: 'Horodatage futur non valide pour l’âge', unavailable: 'Indisponible', basis: 'Seuls les dossiers partageant la même base temporelle sont comparés; il s’agit d’un rythme d’arrivée des données, pas d’un taux d’incident ni d’une prévision.' }
      : locale === 'id'
        ? { age: 'Usia catatan (jam)', current: 'Catatan satu jam terakhir', previous: 'Jam sebelumnya', change: 'Perubahan satu jam', short: '15 menit terakhir', baseline: '45 menit sebelumnya', shortChange: 'Perubahan jangka pendek', impact: 'Dampak ekonomi sumber (bps)', source: 'Dasar waktu', future: 'Waktu masa depan tidak valid untuk usia', unavailable: 'Tidak tersedia', basis: 'Hanya catatan dengan dasar waktu yang sama yang dibandingkan; ini laju kedatangan data, bukan tingkat insiden atau prediksi.' }
        : locale === 'vi'
          ? { age: 'Tuổi bản ghi (giờ)', current: 'Bản ghi trong giờ qua', previous: 'Giờ trước đó', change: 'Thay đổi trong một giờ', short: '15 phút gần nhất', baseline: '45 phút trước đó', shortChange: 'Thay đổi ngắn hạn', impact: 'Tác động kinh tế từ nguồn (bps)', source: 'Cơ sở thời gian', future: 'Dấu thời gian tương lai không hợp lệ để tính tuổi', unavailable: 'Không có dữ liệu', basis: 'Chỉ so sánh bản ghi có cùng cơ sở thời gian; đây là tốc độ dữ liệu đến, không phải tỷ lệ sự cố hay dự báo.' }
          : { age: 'Record age (hours)', current: 'Records in last hour', previous: 'Previous hour', change: '1h velocity change', short: 'Last 15 minutes', baseline: 'Previous 45 minutes', shortChange: 'Short-window change', impact: 'Source economic impact (bps)', source: 'Timestamp basis', future: 'Future timestamp: age unavailable', unavailable: 'Unavailable', basis: 'Only records with the same timestamp basis are compared; this is a data-arrival rate, not an incident rate or forecast.' };
  const focusedCopy = FOCUS_COPY[locale] ?? FOCUS_COPY.en;
  const focusedKind = focusedSnapshot
    ? ({
        event: focusedCopy.event,
        global_signal: focusedCopy.signal,
        forecast: focusedCopy.forecast,
        encrypted_node: focusedCopy.symbolic,
      } as Record<string, string>)[focusedSnapshot.kind] ?? focusedCopy.event
    : '';
  const focusedMetrics = focusedSnapshot
    ? [
        { key: 'escalation', label: focusedCopy.escalation, value: focusedSnapshot.indicators.escalation, coverage: focusedSnapshot.escalationCoveragePct ?? null },
        { key: 'fragility', label: focusedCopy.fragility, value: focusedSnapshot.indicators.fragility, coverage: null },
        { key: 'misinformation', label: focusedCopy.misinformation, value: focusedSnapshot.indicators.misinformation, coverage: null },
        { key: 'influence', label: focusedCopy.influence, value: focusedSnapshot.indicators.influence, coverage: null },
        { key: 'density', label: focusedCopy.density, value: focusedSnapshot.indicators.density, coverage: null },
      ]
    : [];
  const focusedRelatedRecords = focusedSnapshot && Array.isArray(focusedSnapshot.relatedRecords)
    ? focusedSnapshot.relatedRecords as Array<{ kind: 'event' | 'global_signal'; id: string; title: string; source: string | null; distanceKm: number | null; relationship: 'linked_event' | 'nearby_context' }>
    : [];

  const scenarios = [
    { id: 'adaptation' as const, value: probabilities.adaptation, name: getScenarioCopy('adaptation', locale).title },
    { id: 'fragmentation' as const, value: probabilities.fragmentation, name: getScenarioCopy('fragmentation', locale).title },
    { id: 'fragility' as const, value: probabilities.fragility, name: getScenarioCopy('fragility', locale).title },
  ];
  const modelCards = [
    { label: copy.risk, value: numberText(metrics.nextCascadeRiskPct, locale) + '%', note: copy.riskNote },
    { label: copy.resilience, value: numberText(probabilities.resilienceIndex, locale), note: copy.resilienceNote },
    { label: copy.disinfo, value: numberText(probabilities.disinfoPressure, locale), note: copy.disinfoNote },
    { label: copy.impact, value: numberText(probabilities.contagionRiskBps, locale), note: copy.impactNote },
    { label: copy.phase, value: numberText(metrics.piPhaseHarmonic, locale, 3), note: copy.phaseNote },
    { label: copy.entropy, value: numberText(metrics.entropyBasePi, locale, 3), note: copy.entropyNote },
    { label: copy.resonance, value: numberText(metrics.crossMapResonance, locale, 3), note: copy.resonanceNote },
    { label: copy.narrative, value: numberText(metrics.qanonClusterCoupling, locale, 3), note: copy.narrativeNote },
    { label: copy.economic, value: numberText(metrics.economistVectorIndex, locale, 3), note: copy.economicNote },
    { label: copy.span, value: numberText(metrics.totalGeodesicSpanKm, locale) + ' km', note: copy.spanNote },
  ];
  const refreshedText = lastSenseUtc
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(lastSenseUtc))
    : copy.notFetched;

  return (
    <section id="observatory-analytics" dir={locale === 'ar' ? 'rtl' : 'ltr'} className="scroll-mt-28 border-t border-white/10 bg-[#090D17] px-3 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[1600px] space-y-7">
        <header>
          <p className="mb-2 text-[10px] font-bold tracking-[0.2em] text-cyan-200/75">{copy.eyebrow}</p>
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">{copy.title}</h2>
          <p className="mt-2 max-w-4xl text-sm leading-7 text-slate-300">{copy.subtitle}</p>
        </header>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: copy.records, value: eventCount, unit: copy.eventsCount, note: copy.recordsNote },
            { label: copy.signals, value: globalSignals.length, unit: copy.signalsCount, note: copy.signalsNote },
            { label: copy.branches, value: forecastCount, unit: copy.forecastsCount, note: copy.branchesNote },
          ].map((item) => (
            <article key={item.label} className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
              <p className="text-xs font-semibold text-slate-300">{item.label}</p>
              <p className="mt-2 flex items-baseline gap-2 text-2xl font-bold tabular-nums text-white">
                {numberText(item.value, locale)} <span className="text-xs font-medium text-slate-400">{item.unit}</span>
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-400">{item.note}</p>
            </article>
          ))}
        </div>

        <ObservatoryCharts locale={locale} events={events} signals={globalSignals} />

        {selectedItem && (
          <section
            aria-live="polite"
            aria-label={focusedCopy.title}
            className="rounded-xl border border-cyan-300/20 bg-cyan-300/[0.035] p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-[0.16em] text-cyan-200/75">{focusedCopy.title}</p>
                <h3 className="mt-2 text-base font-bold text-white">{focusedSnapshot?.title ?? focusedCopy.notFound}</h3>
                {focusedSnapshot && (
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    {[focusedKind, focusedSnapshot.source, focusedSnapshot.epistemicTier, focusedSnapshot.reliabilityGrade, focusedSnapshot.publishedAtUtc]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
              {focusedSnapshot?.severityLabel && (
                <span className="rounded-md border border-amber-300/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100">
                  {focusedSnapshot.severityLabel}
                </span>
              )}
            </div>
            {focusedSnapshot ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {focusedMetrics.map((item) => (
                  <article key={item.key} className="rounded-lg border border-white/10 bg-black/20 p-3">
                    <p className="text-[11px] font-semibold text-slate-300">{item.label}</p>
                    <p className="mt-2 text-xl font-bold tabular-nums text-white">
                      {item.value === null
                        ? focusedCopy.unavailable
                        : item.key === 'density'
                          ? numberText(item.value, locale) + ' ' + focusedCopy.records
                          : numberText(item.value, locale) + ' / 100'}
                    </p>
                    {item.coverage !== null && <p className="mt-1 text-[10px] text-slate-500">{focusedCopy.coverage}: {numberText(item.coverage, locale)}%</p>}
                    {item.value !== null && item.key !== 'density' && (
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-cyan-300 transition-[width] duration-300 ease-out"
                          style={{ width: Math.max(0, Math.min(100, item.value)) + '%' }}
                        />
                      </div>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-amber-100/80">{focusedCopy.notFound}</p>
            )}
            {focusedTemporal && (
              <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5" aria-live="polite">
                {[
                  { key: 'age', value: focusedTemporal.ageHours === null ? (focusedTemporal.timestampInFuture ? temporalLabels.future : null) : focusedTemporal.ageHours.toFixed(1) },
                  { key: 'current', value: focusedTemporal.recordsLastHour },
                  { key: 'previous', value: focusedTemporal.recordsPreviousHour },
                  { key: 'change', value: focusedTemporal.velocityChangePct === null ? null : focusedTemporal.velocityChangePct.toFixed(1) + '%' },
                  { key: 'short', value: focusedTemporal.recordsLast15Minutes },
                  { key: 'baseline', value: focusedTemporal.recordsPrevious45Minutes },
                  { key: 'shortChange', value: focusedTemporal.shortWindowVelocityChangePct === null ? null : focusedTemporal.shortWindowVelocityChangePct.toFixed(1) + '%' },
                  { key: 'impact', value: focusedTemporal.economicImpactBps },
                ].map((item) => (
                  <div key={item.key} className="rounded-lg border border-white/10 bg-black/20 p-3">
                    <p className="text-[10px] font-semibold text-slate-400">{temporalLabels[item.key as keyof typeof temporalLabels]}</p>
                    <p className="mt-1 text-sm font-bold tabular-nums text-white">{item.value === null ? temporalLabels.unavailable : typeof item.value === 'number' ? numberText(item.value, locale, 1) : item.value}</p>
                  </div>
                ))}
                <p className="sm:col-span-2 xl:col-span-5 text-[10px] leading-4 text-slate-500">{temporalLabels.source}: {focusedTemporal.timestampBasis ?? temporalLabels.unavailable}. {temporalLabels.basis}</p>
              </div>
            )}
            {focusedRelatedRecords.length > 0 && <div className="mt-4 rounded-lg border border-white/10 bg-black/20 p-3">
              <h4 className="text-xs font-semibold text-slate-200">{focusedCopy.related}</h4>
              <div className="mt-2 grid gap-2 md:grid-cols-2">
                {focusedRelatedRecords.map((item) => <button
                  key={item.kind + ':' + item.id}
                  type="button"
                  onClick={() => onSelectItem({ kind: item.kind, id: item.id })}
                  className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-white/[0.025] px-3 py-2 text-start hover:border-cyan-300/25 hover:bg-cyan-300/[0.04]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-white">{item.title}</span>
                    <span className="mt-1 block truncate text-[10px] text-slate-500">{item.relationship === 'linked_event' ? focusedCopy.linkedEvent : focusedCopy.nearbyContext}{item.source ? ' · ' + item.source : ''}{item.distanceKm === null ? '' : ' · ' + numberText(item.distanceKm, locale, 1) + ' ' + focusedCopy.distance}</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-semibold text-cyan-100">{focusedCopy.openOnMap}</span>
                </button>)}
              </div>
              <p className="mt-2 text-[10px] leading-4 text-slate-500">{focusedCopy.note}</p>
            </div>}
            <p className="mt-3 text-[11px] leading-5 text-slate-400">{focusedCopy.note}</p>
          </section>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
            <h3 className="text-sm font-bold text-white">{copy.distribution}</h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">{copy.distributionNote}</p>
            <p className="mt-2 text-[11px] leading-5 text-amber-200/80">{copy.evidenceNote
              .replace('{included}', numberText(probabilities.evidenceBackedEventCount ?? 0, locale))
              .replace('{excluded}', numberText(probabilities.excludedNonEmpiricalEventCount ?? 0, locale))}</p>
            <div className="mt-5 space-y-4">
              {scenarios.map((scenario) => (
                <div key={scenario.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-slate-200">{scenario.name}</span>
                    <span className="font-bold tabular-nums text-white">{numberText(scenario.value, locale)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-cyan-300" style={{ width: Math.max(0, Math.min(100, scenario.value)) + '%' }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
            <h3 className="text-sm font-bold text-white">{copy.model}</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {modelCards.map((item) => (
                <article key={item.label} className="rounded-lg border border-violet-300/15 bg-violet-300/[0.035] p-3">
                  <p className="text-xs font-semibold text-violet-100">{item.label}</p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-white">{item.value}</p>
                  <p className="mt-2 text-[11px] leading-5 text-slate-400">{item.note}</p>
                </article>
              ))}
            </div>
            <details className="mt-4 rounded-lg border border-white/10 bg-black/20 p-3">
              <summary className="cursor-pointer text-xs font-semibold text-cyan-100">{copy.formulas}</summary>
              <div className="mt-3 space-y-3">
                {metrics.equationSteps.map((equation) => (
                  <div key={equation.id} className="border-t border-white/10 pt-3 first:border-0 first:pt-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <strong className="text-xs text-white">{equation.name}</strong>
                      <span className="text-xs font-bold tabular-nums text-cyan-100">{numberText(equation.computedValue, locale, 3)} {equation.unit}</span>
                    </div>
                    <code className="mt-2 block overflow-x-auto rounded bg-black/30 p-2 text-[11px] text-slate-200">{equation.formula}</code>
                    <p className="mt-2 text-xs leading-5 text-slate-400">{equation.interpretation}</p>
                  </div>
                ))}
              </div>
            </details>
          </section>
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
            <h3 className="text-sm font-bold text-white">{copy.platform}</h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">{copy.platformNote}</p>
            <div className="mt-4 space-y-4">
              {platformImpact.map((layer) => (
                <div key={layer.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                    <span className="min-w-0 font-semibold text-slate-200">{layer.label}</span>
                    <span className="shrink-0 font-bold tabular-nums text-white">{numberText(layer.pressurePct, locale)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-violet-300" style={{ width: Math.max(0, Math.min(100, layer.pressurePct)) + '%' }} />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">{numberText(layer.eventCount, locale)} {copy.records.toLocaleLowerCase(locale)}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
            <h3 className="text-sm font-bold text-white">{copy.ach}</h3>
            <p className="mt-1 text-xs leading-5 text-slate-400">{copy.achNote}</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-start text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="px-2 py-2 text-start font-semibold">{copy.rank}</th>
                    <th className="px-2 py-2 text-start font-semibold">{copy.hypothesis}</th>
                    <th className="px-2 py-2 text-end font-semibold">{copy.supports}</th>
                    <th className="px-2 py-2 text-end font-semibold">{copy.falsifies}</th>
                    <th className="px-2 py-2 text-end font-semibold">{copy.score}</th>
                  </tr>
                </thead>
                <tbody>
                  {hypotheses.map((hypothesis) => (
                    <tr key={hypothesis.id} className="border-b border-white/5 text-slate-200 last:border-0">
                      <td className="px-2 py-2 font-bold tabular-nums">{numberText(hypothesis.rank, locale)}</td>
                      <td className="max-w-[240px] px-2 py-2">
                        <span className="font-semibold text-white">{hypothesis.label}</span>
                        <span className="mt-1 block text-[10px] leading-4 text-slate-500">{hypothesis.description}</span>
                      </td>
                      <td className="px-2 py-2 text-end tabular-nums">{numberText(hypothesis.supportCount, locale)}</td>
                      <td className="px-2 py-2 text-end tabular-nums">{numberText(hypothesis.falsifyCount, locale)}</td>
                      <td className="px-2 py-2 text-end tabular-nums">{numberText(hypothesis.falsificationScore, locale, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section className="rounded-xl border border-white/10 bg-black/20 p-4 sm:p-5">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
            <div>
              <h3 className="text-sm font-bold text-white">{copy.sourceMix}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200">GDACS <strong className="ms-1 tabular-nums text-white">{numberText(counts.gdacs, locale)}</strong></span>
                <span className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200">USGS <strong className="ms-1 tabular-nums text-white">{numberText(counts.usgs, locale)}</strong></span>
                <span className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200">NASA EONET <strong className="ms-1 tabular-nums text-white">{numberText(counts.eonet, locale)}</strong></span>
                <span className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200">OSINT <strong className="ms-1 tabular-nums text-white">{numberText(counts.osint, locale)}</strong></span>
              </div>
            </div>
            <div className="text-xs leading-6 text-slate-300 md:text-end">
              <p className="font-semibold text-white">{copy.refreshed}</p>
              <p className="mt-1 tabular-nums">{refreshedText}</p>
            </div>
          </div>
          <div className="mt-4 border-t border-white/10 pt-3">
            <p className="text-xs font-semibold text-slate-300">{copy.coverage}</p>
            <p className="mt-1 text-xs leading-6 text-slate-400">{coverageNote || copy.noCoverage}</p>
          </div>
        </section>
      </div>
    </section>
  );
}
