import type { AppLocale } from './types';

export type PrivacySection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type PrivacyPageCopy = {
  back: string;
  brand: string;
  title: string;
  lastUpdated: string;
  introduction: string;
  sections: PrivacySection[];
  footer: string;
};

export const PRIVACY_PAGE_COPY: Record<AppLocale, PrivacyPageCopy> = {
  en: {
    back: '← Back to Foresight Paths Observatory',
    brand: 'Foresight Paths Observatory',
    title: 'Privacy Policy',
    lastUpdated: 'Last updated: December 2, 2026',
    introduction: 'This policy explains how Foresight Paths Observatory processes information when you use the Mainnet application. The application is a research and intelligence workspace. It is not a financial service or a source of guaranteed predictions.',
    sections: [
      {
        title: '1. Information we process',
        bullets: [
          'Pi sign-in information returned by the official Pi Platform API, including your Pi UID and username, to establish an authenticated application session.',
          'Information you choose to submit, such as research notes, event descriptions, project URLs, agent configurations, proposals, and feedback.',
          'Operational records needed to provide the workbench, such as agent run metadata, marketplace listing details, and non-payment subscription previews.',
          'Public-source information retrieved from providers such as GDELT, BBC News RSS, USGS, NASA EONET, and CISA, including source URLs and observation timestamps.',
          'Basic page-view and performance telemetry provided by Vercel Analytics.',
        ],
      },
      {
        title: '2. Pi identity and sessions',
        paragraphs: [
          'Pi authentication is verified server-side with the Pi Platform API. The application uses the verified identity to create an encrypted, HttpOnly session cookie. Do not share your Pi passphrase, wallet secret seed, private keys, or one-time authentication codes with this application. We do not ask for or store your personal Pi Wallet passphrase.',
        ],
      },
      {
        title: '3. AI analysis and external services',
        paragraphs: [
          'When you request AI analysis or an AI project roadmap, the event description, relevant context you submit, and bounded public-page metadata from an app scan may be sent to Google Gemini to generate suggestions. Do not submit passwords, private keys, payment credentials, confidential personal information, or material you are not authorized to share. Public URL inspection fetches limited public page metadata on the server; it does not execute the target site’s code or perform penetration testing.',
          'The application is hosted by Vercel and uses Supabase for selected application data and server-side functions. Pi identity is verified through Pi Network services. Each provider processes information under its own terms and privacy documentation.',
        ],
      },
      {
        title: '4. Payments and wallet information',
        paragraphs: [
          'In this release, Pi payments, automatic recurring subscriptions, App-to-User payouts, wallet signing, transfers, paid entitlement activation, and x402 settlement are disabled. Subscription and marketplace screens are previews only and do not charge Pi or grant paid access. We do not collect wallet passphrases or private signing keys.',
        ],
      },
      {
        title: '5. How information is used',
        bullets: [
          'Authenticate users and protect application sessions.',
          'Provide source-attributed news, event mapping, analysis, and project workbench features.',
          'Enforce rate limits, prevent abuse, troubleshoot failures, and maintain application security.',
          'Improve reliability and understand aggregate application performance.',
        ],
      },
      {
        title: '6. Sharing and retention',
        paragraphs: [
          'Information is shared only with the service providers needed to operate the features you request or when disclosure is required by law. Application records are retained for as long as needed to provide the relevant feature, maintain security, and meet applicable obligations. Retention periods may differ by record type and provider. We do not sell personal information.',
        ],
      },
      {
        title: '7. Your choices and privacy requests',
        paragraphs: [
          'You can stop using the application and sign out of your Pi session at any time. For access, correction, or deletion requests, use the privacy contact method shown in the official Pi Developer Portal listing for this application. Do not post personal information, access tokens, or account details in public GitHub issues.',
        ],
      },
      {
        title: '8. Security and policy updates',
        paragraphs: [
          'We use server-side credential storage, encrypted sessions, bounded request handling, and access controls appropriate to the features currently enabled. No internet service can guarantee absolute security. This policy may be updated when the application adds or changes features; the latest version will be published on this page.',
        ],
      },
    ],
    footer: 'Return to the application',
  },
  ar: {
    back: '← العودة إلى مرصد مسارات الاستشراف',
    brand: 'مرصد مسارات الاستشراف',
    title: 'سياسة الخصوصية',
    lastUpdated: 'آخر تحديث: 2 ديسمبر 2026',
    introduction: 'توضح هذه السياسة كيفية معالجة مرصد مسارات الاستشراف للمعلومات عند استخدام تطبيق Mainnet. التطبيق مساحة عمل للبحث والاستخبارات وتحليل المصادر، وليس خدمة مالية أو مصدراً لتوقعات مضمونة.',
    sections: [
      {
        title: '1. المعلومات التي نعالجها',
        bullets: [
          'معلومات تسجيل الدخول عبر Pi التي يعيدها Pi Platform API الرسمي، بما في ذلك معرّف Pi UID واسم المستخدم، لإنشاء جلسة موثّقة داخل التطبيق.',
          'المعلومات التي تختار إرسالها، مثل ملاحظات البحث ووصف الأحداث وروابط المشاريع وإعدادات الوكلاء والمقترحات والتعليقات.',
          'السجلات التشغيلية اللازمة لتقديم مساحة العمل، مثل بيانات تشغيل الوكلاء وتفاصيل عروض السوق ومعاينات الاشتراك غير المدفوعة.',
          'المعلومات المتاحة من المصادر العامة مثل GDELT وBBC News RSS وUSGS وNASA EONET وCISA، بما في ذلك روابط المصادر وأوقات رصدها.',
          'بيانات أساسية عن مشاهدات الصفحات والأداء توفرها Vercel Analytics.',
        ],
      },
      {
        title: '2. هوية Pi والجلسات',
        paragraphs: [
          'يتم التحقق من مصادقة Pi على الخادم باستخدام Pi Platform API. ويستخدم التطبيق الهوية التي تم التحقق منها لإنشاء ملف جلسة مشفّر من نوع HttpOnly. لا تشارك عبارة مرور Pi أو العبارة السرية للمحفظة أو المفاتيح الخاصة أو رموز التحقق لمرة واحدة مع التطبيق. نحن لا نطلب عبارة مرور Pi Wallet الشخصية ولا نخزنها.',
        ],
      },
      {
        title: '3. تحليل الذكاء الاصطناعي والخدمات الخارجية',
        paragraphs: [
          'عند طلب تحليل بالذكاء الاصطناعي أو خارطة طريق لمشروع، قد يُرسل وصف الحدث والسياق ذي الصلة الذي تقدمه والبيانات الوصفية المحدودة من صفحة عامة يفحصها التطبيق إلى Google Gemini لإنشاء اقتراحات. لا ترسل كلمات المرور أو المفاتيح الخاصة أو بيانات الدفع أو المعلومات الشخصية السرية أو أي مواد لا تملك صلاحية مشاركتها. يجلب فحص الرابط العام بيانات محدودة من الصفحة على الخادم؛ ولا يشغّل شيفرة الموقع المستهدف ولا يجري اختبار اختراق.',
          'تستضيف Vercel التطبيق، ويستخدم Supabase لبعض بيانات التطبيق والوظائف على الخادم. ويتم التحقق من هوية Pi من خلال خدمات Pi Network. يعالج كل مزود المعلومات وفق شروطه ووثائق الخصوصية الخاصة به.',
        ],
      },
      {
        title: '4. المدفوعات ومعلومات المحفظة',
        paragraphs: [
          'في هذا الإصدار، مدفوعات Pi والاشتراكات التلقائية المتكررة ومدفوعات التطبيق إلى المستخدم وتوقيع المحفظة والتحويلات وتفعيل الاستحقاقات المدفوعة وتسوية x402 معطلة. صفحات الاشتراك والسوق للمعاينة فقط، ولا تخصم Pi ولا تمنح وصولاً مدفوعاً. لا نجمع عبارات مرور المحافظ أو مفاتيح التوقيع الخاصة.',
        ],
      },
      {
        title: '5. كيفية استخدام المعلومات',
        bullets: [
          'مصادقة المستخدمين وحماية جلسات التطبيق.',
          'تقديم الأخبار المنسوبة إلى مصادرها وخرائط الأحداث والتحليلات وميزات مساحة عمل المشاريع.',
          'تطبيق حدود الاستخدام ومنع إساءة الاستخدام ومعالجة الأعطال والحفاظ على أمن التطبيق.',
          'تحسين الاعتمادية وفهم الأداء الإجمالي للتطبيق.',
        ],
      },
      {
        title: '6. المشاركة والاحتفاظ بالمعلومات',
        paragraphs: [
          'لا تتم مشاركة المعلومات إلا مع مزودي الخدمات اللازمين لتشغيل الميزات التي تطلبها أو عندما يفرض القانون الإفصاح عنها. نحتفظ بسجلات التطبيق للمدة اللازمة لتقديم الميزة المعنية والحفاظ على الأمان والوفاء بالالتزامات المنطبقة. وقد تختلف مدة الاحتفاظ بحسب نوع السجل ومزود الخدمة. نحن لا نبيع المعلومات الشخصية.',
        ],
      },
      {
        title: '7. خياراتك وطلبات الخصوصية',
        paragraphs: [
          'يمكنك التوقف عن استخدام التطبيق وتسجيل الخروج من جلسة Pi في أي وقت. لطلبات الوصول إلى البيانات أو تصحيحها أو حذفها، استخدم وسيلة التواصل الخاصة بالخصوصية الظاهرة في القائمة الرسمية للتطبيق على Pi Developer Portal. لا تنشر المعلومات الشخصية أو رموز الوصول أو تفاصيل الحساب في مشكلات GitHub العامة.',
        ],
      },
      {
        title: '8. الأمان وتحديثات السياسة',
        paragraphs: [
          'نستخدم تخزيناً آمناً لبيانات الاعتماد على الخادم وجلسات مشفرة ومعالجة محدودة للطلبات وضوابط وصول تناسب الميزات المفعلة حالياً. لا يمكن لأي خدمة عبر الإنترنت ضمان الأمان المطلق. قد يتم تحديث هذه السياسة عند إضافة ميزات للتطبيق أو تغييرها، وستُنشر أحدث نسخة في هذه الصفحة.',
        ],
      },
    ],
    footer: 'العودة إلى التطبيق',
  },
  fr: {
    back: '← Retour à l’Observatoire Foresight Paths',
    brand: 'Observatoire Foresight Paths',
    title: 'Politique de confidentialité',
    lastUpdated: 'Dernière mise à jour : 2 décembre 2026',
    introduction: 'Cette politique explique comment l’Observatoire Foresight Paths traite les informations lorsque vous utilisez l’application Mainnet. L’application est un espace de recherche et de veille stratégique. Ce n’est ni un service financier ni une source de prévisions garanties.',
    sections: [
      {
        title: '1. Informations traitées',
        bullets: [
          'Les informations de connexion Pi renvoyées par l’API officielle Pi Platform, notamment votre Pi UID et votre nom d’utilisateur, afin d’établir une session authentifiée.',
          'Les informations que vous choisissez de fournir, telles que notes de recherche, descriptions d’événements, URL de projets, configurations d’agents, propositions et commentaires.',
          'Les données opérationnelles nécessaires à l’espace de travail, telles que les métadonnées des exécutions d’agents, les fiches du marché et les aperçus d’abonnement sans paiement.',
          'Les informations publiques provenant de GDELT, BBC News RSS, USGS, NASA EONET et CISA, y compris les URL sources et les horodatages d’observation.',
          'Les données élémentaires de consultation et de performance fournies par Vercel Analytics.',
        ],
      },
      {
        title: '2. Identité Pi et sessions',
        paragraphs: [
          'L’authentification Pi est vérifiée côté serveur auprès de l’API Pi Platform. L’application utilise l’identité vérifiée pour créer un cookie de session chiffré HttpOnly. Ne partagez pas votre phrase secrète Pi, la phrase de récupération de votre portefeuille, vos clés privées ni vos codes d’authentification à usage unique avec cette application. Nous ne demandons ni ne stockons la phrase secrète personnelle de votre Pi Wallet.',
        ],
      },
      {
        title: '3. Analyse IA et services externes',
        paragraphs: [
          'Lorsque vous demandez une analyse IA ou une feuille de route de projet, la description de l’événement, le contexte pertinent que vous fournissez et certaines métadonnées limitées d’une page publique analysée peuvent être envoyés à Google Gemini afin de produire des suggestions. N’envoyez pas de mots de passe, clés privées, identifiants de paiement, informations personnelles confidentielles ni de contenu que vous n’êtes pas autorisé à partager. L’inspection d’une URL publique récupère côté serveur des métadonnées limitées ; elle n’exécute pas le code du site cible et n’effectue aucun test d’intrusion.',
          'L’application est hébergée par Vercel et utilise Supabase pour certaines données et fonctions côté serveur. L’identité Pi est vérifiée via les services Pi Network. Chaque fournisseur traite les informations selon ses propres conditions et documents de confidentialité.',
        ],
      },
      {
        title: '4. Paiements et informations de portefeuille',
        paragraphs: [
          'Dans cette version, les paiements Pi, les abonnements récurrents automatiques, les versements de l’application vers l’utilisateur, la signature du portefeuille, les transferts, l’activation de droits payants et le règlement x402 sont désactivés. Les pages d’abonnement et du marché sont uniquement des aperçus : aucun Pi n’est débité et aucun accès payant n’est accordé. Nous ne collectons pas les phrases secrètes de portefeuille ni les clés privées de signature.',
        ],
      },
      {
        title: '5. Utilisation des informations',
        bullets: [
          'Authentifier les utilisateurs et protéger les sessions de l’application.',
          'Fournir des actualités attribuées à leurs sources, des cartes d’événements, des analyses et les fonctions de l’espace de travail.',
          'Appliquer des limites d’utilisation, prévenir les abus, résoudre les incidents et maintenir la sécurité.',
          'Améliorer la fiabilité et comprendre les performances globales de l’application.',
        ],
      },
      {
        title: '6. Partage et conservation',
        paragraphs: [
          'Les informations ne sont partagées qu’avec les fournisseurs nécessaires aux fonctions que vous demandez ou lorsque la loi l’exige. Les dossiers de l’application sont conservés aussi longtemps que nécessaire pour fournir la fonction concernée, maintenir la sécurité et respecter les obligations applicables. Les durées de conservation peuvent varier selon le type de dossier et le fournisseur. Nous ne vendons pas les informations personnelles.',
        ],
      },
      {
        title: '7. Vos choix et demandes relatives à la confidentialité',
        paragraphs: [
          'Vous pouvez cesser d’utiliser l’application et vous déconnecter de votre session Pi à tout moment. Pour demander l’accès, la rectification ou la suppression de vos données, utilisez le moyen de contact relatif à la confidentialité indiqué dans la fiche officielle de cette application sur le Pi Developer Portal. Ne publiez pas d’informations personnelles, de jetons d’accès ni de données de compte dans les tickets GitHub publics.',
        ],
      },
      {
        title: '8. Sécurité et mises à jour de la politique',
        paragraphs: [
          'Nous utilisons le stockage des identifiants côté serveur, des sessions chiffrées, un traitement limité des requêtes et des contrôles d’accès adaptés aux fonctions actuellement activées. Aucun service Internet ne peut garantir une sécurité absolue. Cette politique peut être mise à jour lorsque l’application ajoute ou modifie des fonctions ; la dernière version sera publiée sur cette page.',
        ],
      },
    ],
    footer: 'Retourner à l’application',
  },
  id: {
    back: '← Kembali ke Observatorium Foresight Paths',
    brand: 'Observatorium Foresight Paths',
    title: 'Kebijakan Privasi',
    lastUpdated: 'Terakhir diperbarui: 2 Desember 2026',
    introduction: 'Kebijakan ini menjelaskan cara Observatorium Foresight Paths memproses informasi saat Anda menggunakan aplikasi Mainnet. Aplikasi ini merupakan ruang kerja riset dan intelijen. Aplikasi ini bukan layanan keuangan dan bukan sumber prediksi yang dijamin.',
    sections: [
      {
        title: '1. Informasi yang kami proses',
        bullets: [
          'Informasi masuk Pi yang dikembalikan oleh Pi Platform API resmi, termasuk Pi UID dan nama pengguna Anda, untuk membuat sesi aplikasi yang terautentikasi.',
          'Informasi yang Anda pilih untuk kirimkan, seperti catatan riset, deskripsi peristiwa, URL proyek, konfigurasi agen, proposal, dan umpan balik.',
          'Catatan operasional yang diperlukan untuk menyediakan workbench, seperti metadata proses agen, detail daftar marketplace, dan pratinjau langganan tanpa pembayaran.',
          'Informasi sumber publik dari GDELT, BBC News RSS, USGS, NASA EONET, dan CISA, termasuk URL sumber dan waktu pengamatan.',
          'Telemetri dasar tampilan halaman dan kinerja yang disediakan oleh Vercel Analytics.',
        ],
      },
      {
        title: '2. Identitas Pi dan sesi',
        paragraphs: [
          'Autentikasi Pi diverifikasi di sisi server menggunakan Pi Platform API. Aplikasi menggunakan identitas yang telah diverifikasi untuk membuat cookie sesi terenkripsi HttpOnly. Jangan bagikan frasa sandi Pi, seed rahasia dompet, kunci privat, atau kode autentikasi sekali pakai kepada aplikasi ini. Kami tidak meminta atau menyimpan frasa sandi pribadi Pi Wallet Anda.',
        ],
      },
      {
        title: '3. Analisis AI dan layanan eksternal',
        paragraphs: [
          'Saat Anda meminta analisis AI atau peta jalan proyek AI, deskripsi peristiwa, konteks relevan yang Anda kirimkan, dan metadata terbatas dari halaman publik yang dipindai dapat dikirim ke Google Gemini untuk menghasilkan saran. Jangan kirim kata sandi, kunci privat, kredensial pembayaran, informasi pribadi rahasia, atau materi yang tidak berhak Anda bagikan. Pemeriksaan URL publik hanya mengambil metadata halaman terbatas di server; proses ini tidak menjalankan kode situs tujuan atau melakukan pengujian penetrasi.',
          'Aplikasi dihosting oleh Vercel dan menggunakan Supabase untuk sebagian data aplikasi serta fungsi sisi server. Identitas Pi diverifikasi melalui layanan Pi Network. Setiap penyedia memproses informasi berdasarkan ketentuan dan dokumentasi privasinya sendiri.',
        ],
      },
      {
        title: '4. Pembayaran dan informasi dompet',
        paragraphs: [
          'Pada rilis ini, pembayaran Pi, langganan berulang otomatis, pembayaran aplikasi-ke-pengguna, penandatanganan dompet, transfer, aktivasi hak berbayar, dan penyelesaian x402 dinonaktifkan. Halaman langganan dan marketplace hanya pratinjau; tidak ada Pi yang dipotong dan tidak ada akses berbayar yang diberikan. Kami tidak mengumpulkan frasa sandi dompet atau kunci penandatanganan privat.',
        ],
      },
      {
        title: '5. Cara informasi digunakan',
        bullets: [
          'Mengautentikasi pengguna dan melindungi sesi aplikasi.',
          'Menyediakan berita dengan atribusi sumber, pemetaan peristiwa, analisis, dan fitur ruang kerja proyek.',
          'Menerapkan batas penggunaan, mencegah penyalahgunaan, memecahkan masalah, dan menjaga keamanan aplikasi.',
          'Meningkatkan keandalan dan memahami kinerja aplikasi secara agregat.',
        ],
      },
      {
        title: '6. Berbagi dan penyimpanan',
        paragraphs: [
          'Informasi hanya dibagikan kepada penyedia layanan yang diperlukan untuk menjalankan fitur yang Anda minta atau jika diwajibkan oleh hukum. Catatan aplikasi disimpan selama diperlukan untuk menyediakan fitur terkait, menjaga keamanan, dan memenuhi kewajiban yang berlaku. Masa penyimpanan dapat berbeda menurut jenis catatan dan penyedia. Kami tidak menjual informasi pribadi.',
        ],
      },
      {
        title: '7. Pilihan dan permintaan privasi Anda',
        paragraphs: [
          'Anda dapat berhenti menggunakan aplikasi dan keluar dari sesi Pi kapan saja. Untuk permintaan akses, koreksi, atau penghapusan, gunakan metode kontak privasi yang tercantum pada daftar aplikasi resmi di Pi Developer Portal. Jangan memposting informasi pribadi, token akses, atau detail akun dalam issue GitHub publik.',
        ],
      },
      {
        title: '8. Keamanan dan pembaruan kebijakan',
        paragraphs: [
          'Kami menggunakan penyimpanan kredensial di sisi server, sesi terenkripsi, penanganan permintaan yang dibatasi, dan kontrol akses yang sesuai dengan fitur yang sedang diaktifkan. Tidak ada layanan internet yang dapat menjamin keamanan mutlak. Kebijakan ini dapat diperbarui ketika aplikasi menambahkan atau mengubah fitur; versi terbaru akan diterbitkan di halaman ini.',
        ],
      },
    ],
    footer: 'Kembali ke aplikasi',
  },
  vi: {
    back: '← Quay lại Đài quan sát Foresight Paths',
    brand: 'Đài quan sát Foresight Paths',
    title: 'Chính sách quyền riêng tư',
    lastUpdated: 'Cập nhật lần cuối: ngày 2 tháng 12 năm 2026',
    introduction: 'Chính sách này giải thích cách Đài quan sát Foresight Paths xử lý thông tin khi bạn sử dụng ứng dụng Mainnet. Đây là không gian làm việc nghiên cứu và tình báo. Ứng dụng không phải dịch vụ tài chính và không cung cấp dự đoán được bảo đảm.',
    sections: [
      {
        title: '1. Thông tin chúng tôi xử lý',
        bullets: [
          'Thông tin đăng nhập Pi do Pi Platform API chính thức trả về, bao gồm Pi UID và tên người dùng của bạn, để thiết lập phiên ứng dụng đã xác thực.',
          'Thông tin bạn tự nguyện gửi, chẳng hạn như ghi chú nghiên cứu, mô tả sự kiện, URL dự án, cấu hình tác nhân, đề xuất và phản hồi.',
          'Bản ghi vận hành cần thiết cho không gian làm việc, như metadata lượt chạy tác nhân, chi tiết danh sách trên chợ và bản xem trước gói đăng ký không thanh toán.',
          'Thông tin nguồn công khai từ GDELT, BBC News RSS, USGS, NASA EONET và CISA, bao gồm URL nguồn và dấu thời gian quan sát.',
          'Dữ liệu cơ bản về lượt xem trang và hiệu suất do Vercel Analytics cung cấp.',
        ],
      },
      {
        title: '2. Danh tính Pi và phiên',
        paragraphs: [
          'Việc xác thực Pi được kiểm tra ở phía máy chủ thông qua Pi Platform API. Ứng dụng sử dụng danh tính đã xác minh để tạo cookie phiên mã hóa HttpOnly. Không chia sẻ mật khẩu Pi, seed bí mật của ví, khóa riêng tư hoặc mã xác thực dùng một lần với ứng dụng này. Chúng tôi không yêu cầu hoặc lưu trữ mật khẩu Pi Wallet cá nhân của bạn.',
        ],
      },
      {
        title: '3. Phân tích AI và dịch vụ bên ngoài',
        paragraphs: [
          'Khi bạn yêu cầu phân tích AI hoặc lộ trình dự án AI, mô tả sự kiện, ngữ cảnh liên quan bạn cung cấp và metadata giới hạn từ trang công khai được quét có thể được gửi đến Google Gemini để tạo đề xuất. Không gửi mật khẩu, khóa riêng tư, thông tin thanh toán, thông tin cá nhân bí mật hoặc nội dung bạn không có quyền chia sẻ. Việc kiểm tra URL công khai chỉ lấy metadata trang giới hạn ở phía máy chủ; không chạy mã của trang đích và không thực hiện kiểm thử xâm nhập.',
          'Ứng dụng được lưu trữ bởi Vercel và sử dụng Supabase cho một số dữ liệu ứng dụng và chức năng phía máy chủ. Danh tính Pi được xác minh thông qua dịch vụ Pi Network. Mỗi nhà cung cấp xử lý thông tin theo điều khoản và tài liệu quyền riêng tư riêng của họ.',
        ],
      },
      {
        title: '4. Thanh toán và thông tin ví',
        paragraphs: [
          'Trong phiên bản này, thanh toán Pi, đăng ký định kỳ tự động, khoản chi từ ứng dụng đến người dùng, ký ví, chuyển tiền, kích hoạt quyền trả phí và thanh toán x402 đều bị tắt. Các trang đăng ký và chợ chỉ là bản xem trước; không trừ Pi và không cấp quyền trả phí. Chúng tôi không thu thập mật khẩu ví hoặc khóa ký riêng tư.',
        ],
      },
      {
        title: '5. Cách sử dụng thông tin',
        bullets: [
          'Xác thực người dùng và bảo vệ phiên ứng dụng.',
          'Cung cấp tin tức có dẫn nguồn, bản đồ sự kiện, phân tích và tính năng không gian làm việc dự án.',
          'Áp dụng giới hạn tốc độ, ngăn chặn lạm dụng, khắc phục sự cố và duy trì bảo mật ứng dụng.',
          'Cải thiện độ tin cậy và hiểu hiệu suất tổng thể của ứng dụng.',
        ],
      },
      {
        title: '6. Chia sẻ và lưu giữ',
        paragraphs: [
          'Thông tin chỉ được chia sẻ với nhà cung cấp dịch vụ cần thiết để vận hành các tính năng bạn yêu cầu hoặc khi pháp luật bắt buộc. Hồ sơ ứng dụng được lưu giữ trong thời gian cần thiết để cung cấp tính năng liên quan, duy trì bảo mật và đáp ứng nghĩa vụ hiện hành. Thời hạn lưu giữ có thể khác nhau tùy loại hồ sơ và nhà cung cấp. Chúng tôi không bán thông tin cá nhân.',
        ],
      },
      {
        title: '7. Lựa chọn và yêu cầu quyền riêng tư của bạn',
        paragraphs: [
          'Bạn có thể ngừng sử dụng ứng dụng và đăng xuất khỏi phiên Pi bất cứ lúc nào. Để yêu cầu truy cập, chỉnh sửa hoặc xóa dữ liệu, hãy dùng phương thức liên hệ về quyền riêng tư được nêu trong danh sách ứng dụng chính thức trên Pi Developer Portal. Không đăng thông tin cá nhân, token truy cập hoặc chi tiết tài khoản trong issue GitHub công khai.',
        ],
      },
      {
        title: '8. Bảo mật và cập nhật chính sách',
        paragraphs: [
          'Chúng tôi sử dụng lưu trữ thông tin xác thực phía máy chủ, phiên mã hóa, xử lý yêu cầu có giới hạn và kiểm soát truy cập phù hợp với các tính năng hiện được bật. Không dịch vụ Internet nào có thể bảo đảm an toàn tuyệt đối. Chính sách này có thể được cập nhật khi ứng dụng bổ sung hoặc thay đổi tính năng; phiên bản mới nhất sẽ được đăng trên trang này.',
        ],
      },
    ],
    footer: 'Quay lại ứng dụng',
  },
};
