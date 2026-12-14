const COPY = {
  en: {
    welcome: "Hello! I’m the Foresight Paths guide. Ask about the observatory, maps, evidence labels, agents, contracts, the catalogue, or Hermes. I explain the current app capabilities and their safety limits.",
    basics: "Start with the Observatory overview, then open News & Signals for attributed reports, Global Map for mapped events, and Scenarios for evidence-labelled possibilities. Check each source and timestamp before relying on a conclusion.",
    evidence: "Foresight labels information as documented, plausible, disputed, speculative, or symbolic. A scenario is not a confirmed event. Prefer multiple independent sources, compare publication and event dates, and keep confidence separate from impact.",
    agents: "The catalogue contains 10,000 smart-contract agent blueprints, 10,000 Soroban contract drafts, and 10,000 defensive AI-agent blueprints. Add an item to your workspace to keep a personal draft. All generated entries are draft-only; Testnet/Mainnet execution is disabled until review and testing.",
    payments: "The app offers a one-time Pi Mainnet U2A Premium pass for 0.0001 Pi and 30 days, with manual renewal. The server verifies payment completion/read-back and grants access from the private entitlement ledger. This is not native recurring billing. A2U remains disabled; wallet signing/transfers, PFO top-ups/settlement and x402 are also disabled.",
    hermes: "Hermes runs separately on your device through SoloHost. The current connector reads public Foresight datasets; it does not receive wallet seeds, Pi API keys, or Supabase service credentials. Signed runtime receipts are provisional until the reward policy and evidence review are approved.",
    rewards: "Hermes PFO rewards and the three-month subscription reward are designed but not activated. The owner must approve the PFO-per-compute-unit rate, the qualifying workload threshold, and the evidence policy. PFOs are internal credits, not withdrawable Pi.",
    languages: "You can ask in Arabic, English, French, Indonesian, or Vietnamese. I detect the language of each message and reply in that language.",
    unknown: "I can guide you through the observatory, sources and evidence labels, agents and contract drafts, the 30,000-item catalogue, Pi payment safeguards, and Hermes. Ask about one of those topics and I’ll explain the steps and limitations."
  },
  ar: {
    welcome: "مرحبًا! أنا مرشد Foresight Paths. اسألني عن المرصد والخرائط وتصنيف الأدلة والوكلاء والعقود والكتالوج أو Hermes. سأشرح الإمكانات المتاحة وحدود الأمان.",
    basics: "ابدأ بواجهة المرصد، ثم افتح الأخبار والإشارات للاطلاع على التقارير المنسوبة إلى مصادرها، والخريطة العالمية للأحداث الجغرافية، والسيناريوهات للاحتمالات المصنفة بالأدلة. راجع المصدر والتوقيت قبل اعتماد أي استنتاج.",
    evidence: "يصنف التطبيق المعلومات إلى موثقة، ومعقولة، ومتنازع عليها، وتخمينية، ورمزية. السيناريو ليس حدثًا مؤكدًا. قارن عدة مصادر مستقلة، وميّز تاريخ النشر عن تاريخ وقوع الحدث، ولا تخلط الثقة بحجم التأثير.",
    agents: "يحتوي الكتالوج على 10,000 نموذج لوكلاء العقود الذكية، و10,000 مسودة عقود Soroban، و10,000 نموذج لوكلاء الذكاء الاصطناعي الدفاعيين. أضف العنصر إلى مساحة عملك للاحتفاظ بمسودتك. كل العناصر مسودات فقط؛ تشغيل Testnet وMainnet معطل حتى المراجعة والاختبار.",
    payments: "يتوفر في التطبيق تصريح Premium عبر U2A على Mainnet بدفعة واحدة قدرها 0.0001 Pi لمدة 30 يومًا مع تجديد يدوي. يتحقق الخادم من إكمال الدفع وإعادة قراءته، ولا يمنح الوصول إلا من سجل الاستحقاق الخاص. هذا ليس اشتراكًا متكررًا أصليًا. يظل A2U وتوقيع وتحويل المحافظ وشحن وتسوية PFO وx402 معطلة.",
    hermes: "يعمل Hermes بصورة مستقلة على جهازك عبر SoloHost. الموصل الحالي يقرأ مجموعات بيانات Foresight العامة فقط، ولا يحصل على بذور المحافظ أو مفاتيح Pi أو بيانات Supabase الإدارية. إيصالات التشغيل الموقعة مؤقتة إلى أن تعتمد سياسة المكافآت والتحقق من الأدلة.",
    rewards: "تم تصميم مكافآت PFO لوكلاء Hermes ومكافأة الاشتراك لثلاثة أشهر، لكنهما غير مفعلتين. يجب اعتماد معدل PFO لكل وحدة حوسبة، وحد العمل المطلوب، وسياسة إثبات التشغيل أولًا. PFOs نقاط داخلية وليست Pi قابلة للسحب.",
    languages: "يمكنك السؤال بالعربية أو الإنجليزية أو الفرنسية أو الإندونيسية أو الفيتنامية. أتعرف على لغة كل رسالة وأجيب باللغة نفسها.",
    unknown: "أرشدك إلى المرصد، والمصادر وتصنيف الأدلة، والوكلاء ومسودات العقود، وكتالوج العناصر الثلاثين ألفًا، وضوابط مدفوعات Pi، وHermes. اسأل عن أحدها وسأشرح الخطوات والحدود."
  },
  fr: {
    welcome: "Bonjour ! Je suis le guide Foresight Paths. Posez vos questions sur l’observatoire, les cartes, les niveaux de preuve, les agents, les contrats, le catalogue ou Hermes.",
    basics: "Commencez par l’Observatoire, puis consultez Actualités et signaux, la carte mondiale et les scénarios. Vérifiez toujours la source et les dates avant de retenir une conclusion.",
    evidence: "Les informations sont classées comme documentées, plausibles, contestées, spéculatives ou symboliques. Un scénario n’est pas un fait confirmé. Comparez plusieurs sources indépendantes et distinguez date de publication et date de l’événement.",
    agents: "Le catalogue contient 10 000 modèles d’agents de contrats intelligents, 10 000 brouillons Soroban et 10 000 modèles d’agents IA défensifs. Ajoutez un élément à votre espace pour conserver un brouillon. L’exécution Testnet et Mainnet reste désactivée en attente de révision et de tests.",
    payments: "L’application propose un pass Premium U2A Mainnet ponctuel de 0,0001 Pi pour 30 jours, avec renouvellement manuel. Le serveur vérifie l’achèvement et la relecture du paiement avant d’accorder l’accès depuis le registre privé. Ce n’est pas un abonnement récurrent natif. A2U, les transferts/signatures, le règlement PFO et x402 restent désactivés.",
    hermes: "Hermes fonctionne séparément sur votre appareil via SoloHost. Le connecteur actuel lit uniquement les jeux de données publics. Il ne reçoit aucune graine de portefeuille ni clé administrative. Les reçus signés restent provisoires jusqu’à validation de la politique de récompense.",
    rewards: "Les récompenses PFO et les trois mois d’abonnement sont conçus mais désactivés. Le taux PFO par unité de calcul, le seuil d’activité et les preuves doivent être approuvés. Les PFO sont des crédits internes non retirables.",
    languages: "Vous pouvez écrire en arabe, anglais, français, indonésien ou vietnamien. Je détecte la langue de chaque message et j’y réponds.",
    unknown: "Je peux expliquer l’observatoire, les sources, les preuves, les agents, les brouillons de contrats, le catalogue de 30 000 modèles, les protections de paiement Pi et Hermes."
  },
  id: {
    welcome: "Halo! Saya panduan Foresight Paths. Tanyakan tentang observatorium, peta, label bukti, agen, kontrak, katalog, atau Hermes.",
    basics: "Mulailah dari Observatorium, lalu buka Berita & Sinyal, Peta Global, dan Skenario. Periksa sumber dan tanggal sebelum mengandalkan kesimpulan.",
    evidence: "Informasi diberi label terdokumentasi, masuk akal, diperdebatkan, spekulatif, atau simbolis. Skenario bukan peristiwa yang terkonfirmasi. Bandingkan sumber independen dan bedakan tanggal publikasi dari tanggal kejadian.",
    agents: "Katalog berisi 10.000 cetak biru agen kontrak pintar, 10.000 draf kontrak Soroban, dan 10.000 cetak biru agen AI defensif. Tambahkan item ke ruang kerja untuk menyimpan draf. Eksekusi Testnet dan Mainnet tetap dinonaktifkan sampai ditinjau dan diuji.",
    payments: "Aplikasi menyediakan pass Premium U2A Mainnet satu kali sebesar 0,0001 Pi untuk 30 hari dengan perpanjangan manual. Server memverifikasi penyelesaian dan pembacaan ulang pembayaran sebelum memberikan akses dari ledger entitlement privat. Ini bukan langganan berulang asli. A2U, tanda tangan/transfer dompet, penyelesaian PFO dan x402 tetap dinonaktifkan.",
    hermes: "Hermes berjalan terpisah di perangkat melalui SoloHost. Konektor saat ini hanya membaca data publik. Hermes tidak menerima seed dompet atau kunci administratif. Bukti bertanda tangan masih bersifat sementara sampai kebijakan hadiah disetujui.",
    rewards: "Hadiah PFO dan langganan gratis tiga bulan telah dirancang tetapi belum diaktifkan. Tarif PFO per unit komputasi, ambang pekerjaan, dan kebijakan bukti harus disetujui. PFO adalah kredit internal yang tidak dapat ditarik.",
    languages: "Anda dapat bertanya dalam bahasa Arab, Inggris, Prancis, Indonesia, atau Vietnam. Saya mendeteksi bahasa setiap pesan dan membalas dalam bahasa yang sama.",
    unknown: "Saya dapat membantu menjelaskan observatorium, sumber, label bukti, agen, draf kontrak, katalog 30.000 item, perlindungan pembayaran Pi, dan Hermes."
  },
  vi: {
    welcome: "Xin chào! Tôi là hướng dẫn viên Foresight Paths. Hãy hỏi về đài quan sát, bản đồ, nhãn bằng chứng, tác nhân, hợp đồng, danh mục hoặc Hermes.",
    basics: "Bắt đầu từ Đài quan sát, sau đó mở Tin tức & Tín hiệu, Bản đồ Toàn cầu và Kịch bản. Hãy kiểm tra nguồn và ngày tháng trước khi dựa vào kết luận.",
    evidence: "Thông tin được phân loại là đã ghi nhận, hợp lý, còn tranh cãi, suy đoán hoặc biểu tượng. Kịch bản không phải sự kiện đã xác nhận. Hãy so sánh nhiều nguồn độc lập và phân biệt ngày đăng với ngày sự kiện.",
    agents: "Danh mục có 10.000 mẫu tác nhân hợp đồng thông minh, 10.000 bản nháp hợp đồng Soroban và 10.000 mẫu tác nhân AI phòng thủ. Thêm mục vào không gian làm việc để lưu bản nháp. Thực thi Testnet và Mainnet vẫn bị tắt cho đến khi được rà soát và kiểm thử.",
    payments: "Ứng dụng cung cấp gói Premium U2A Mainnet một lần với giá 0,0001 Pi trong 30 ngày, gia hạn thủ công. Máy chủ xác minh việc hoàn tất và đọc lại khoản thanh toán trước khi cấp quyền từ sổ entitlement riêng. Đây không phải đăng ký định kỳ gốc. A2U, ký/chuyển ví, thanh toán PFO và x402 vẫn bị tắt.",
    hermes: "Hermes chạy riêng trên thiết bị qua SoloHost. Bộ kết nối hiện chỉ đọc dữ liệu công khai. Hermes không nhận seed ví hoặc khóa quản trị. Biên nhận có chữ ký vẫn chỉ là tạm thời cho đến khi chính sách thưởng được phê duyệt.",
    rewards: "Phần thưởng PFO và đăng ký miễn phí ba tháng đã được thiết kế nhưng chưa bật. Cần phê duyệt tỷ lệ PFO trên mỗi đơn vị tính toán, ngưỡng công việc và chính sách bằng chứng. PFO là tín dụng nội bộ không thể rút.",
    languages: "Bạn có thể hỏi bằng tiếng Ả Rập, tiếng Anh, tiếng Pháp, tiếng Indonesia hoặc tiếng Việt. Tôi nhận diện ngôn ngữ của từng tin nhắn và trả lời bằng ngôn ngữ đó.",
    unknown: "Tôi có thể hướng dẫn về đài quan sát, nguồn dữ liệu, nhãn bằng chứng, tác nhân, bản nháp hợp đồng, danh mục 30.000 mẫu, biện pháp bảo vệ thanh toán Pi và Hermes."
  }
};

export function detectGuideLocale(input = "") {
  const value = String(input);
  if (/[\u0600-\u06FF]/u.test(value)) return "ar";
  if (/[ăâđêôơưàáạảãằắặẳẵầấậẩẫèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/iu.test(value)) return "vi";
  if (/\b(selamat|tolong|bagaimana|apakah|terima kasih|panduan|agen|peta)\b/i.test(value)) return "id";
  if (/[àâçéèêëîïôûùüÿœ]/iu.test(value) || /\b(bonjour|comment|merci|contrat|carte|preuves)\b/i.test(value)) return "fr";
  return "en";
}

export function buildGuideReply(input = "") {
  const message = String(input).trim();
  const locale = detectGuideLocale(message);
  const copy = COPY[locale] || COPY.en;
  const text = message.toLowerCase();
  let topic = "unknown";
  if (!message) topic = "welcome";
  else if (/\b(evidence|source|confidence|documented|disputed|speculative|symbolic|preuve|source|bukti|bằng chứng)\b/i.test(text) || ["أدلة","مصدر","موثوق","موثقية","موثق","تخميني","رمزي","تصنيف"].some((word) => message.includes(word))) topic = "evidence";
  else if (/\b(agent|agents|contract|contracts|catalog|catalogue|soroban|agen|kontrak|tác nhân|hợp đồng)\b/i.test(text) || ["وكيل","وكلاء","عقد","العقود","كتالوج"].some((word) => message.includes(word))) topic = "agents";
  else if (/\b(payments?|wallet|pi|u2a|a2u|pay|paiement|ví|thanh toán|pembayaran)\b/i.test(text) || ["محفظ","دفع","تحويل","مدفوع"].some((word) => message.includes(word))) topic = "payments";
  else if (/\b(reward|rewards|pfo|subscription|récompense|inscription|hadiah|langganan|phần thưởng|đăng ký)\b/i.test(text) || ["مكاف","اشتراك","نقاط"].some((word) => message.includes(word))) topic = "rewards";
  else if (/\b(hermes|solohost|runtime|device)\b/i.test(text) || ["جهاز","هيرمس","سولوهوست"].some((word) => message.includes(word))) topic = "hermes";
  else if (/\b(map|observatory|dashboard|start|getting started|carte|observatoire|peta|bản đồ)\b/i.test(text) || ["خريطة","المرصد","ابدأ","واجهة"].some((word) => message.includes(word))) topic = "basics";
  else if (/\b(language|langue|bahasa|ngôn ngữ)\b/i.test(text) || message.includes("لغة")) topic = "languages";
  return { locale, topic, answer: copy[topic] || copy.unknown };
}
