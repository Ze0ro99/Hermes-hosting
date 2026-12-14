const COPY = {
  en: {
    summary: (host, count) => `A deterministic review of ${host} found ${count} item(s) to review. Gemini was unavailable for this request, so these are rule-based suggestions from the supplied passive scan only.`,
    fallback: 'Gemini could not complete this request. A deterministic fallback was returned; no AI-generated analysis was performed.',
    passive: 'The scan is passive metadata only. It does not verify source code, Pi approval, business demand, or exploitability.',
    architecture: 'Keep Pi authentication, payment verification, entitlement checks, and all credentials server-side. Do not collect wallet seeds or enable signing/transfers through this roadmap.',
    fixes: {
      unreachable: ['Confirm public reachability', 'The inspected endpoint did not return a successful reachable status.', ['Verify DNS and TLS configuration.', 'Check the hosting provider response and application health route.', 'Repeat the passive scan after the service is restored.']],
      https: ['Enforce HTTPS', 'The inspected endpoint did not report HTTPS transport.', ['Install and renew a valid TLS certificate.', 'Redirect HTTP to HTTPS at the edge.', 'Enable HSTS only after all relevant subdomains are HTTPS-ready.']],
      hsts: ['Add a considered HSTS policy', 'The response did not include Strict-Transport-Security.', ['Verify HTTPS on every covered hostname.', 'Start with an appropriate max-age and includeSubDomains only when safe.', 'Add preload only after reviewing its long-lived impact.']],
      csp: ['Define a restrictive Content Security Policy', 'The response did not include a Content-Security-Policy header.', ['Inventory required script, style, image, and connection origins.', 'Start with report-only mode and review violations.', 'Enforce a minimal policy and test Pi Browser flows.']],
      nosniff: ['Set X-Content-Type-Options', 'The response did not include the nosniff header.', ['Return X-Content-Type-Options: nosniff.', 'Ensure each asset is served with the correct Content-Type.', 'Re-test document and asset responses.']],
      frame: ['Review frame embedding protection', 'The scan did not detect frame-embedding protection.', ['Define an explicit frame-ancestors policy.', 'Allow only the embedding origins required by the product.', 'Test the intended Pi Browser and PiNet experience.']],
      piSdk: ['Complete Pi SDK initialization', 'The passive scan did not detect a Pi SDK script reference.', ['Load the official Pi SDK in the documented client entry point.', 'Initialize it for the app network registered in the Developer Portal.', 'Test inside Pi Browser without exposing server credentials.']],
      piInit: ['Verify Pi SDK initialization', 'The passive scan did not detect a Pi.init() call.', ['Initialize the SDK once during client startup.', 'Use the registered network and matching sandbox setting.', 'Handle initialization failures without blocking public content.']],
      piAuth: ['Complete Pi authentication handling', 'The passive scan did not detect a Pi.authenticate() call.', ['Request only the scopes needed for the current feature.', 'Verify the access token on the server before granting access.', 'Never trust a client-supplied UID or entitlement flag.']],
      privacy: ['Publish a clear privacy policy', 'The scan did not detect a privacy-policy indicator.', ['Explain the data collected and the purpose of each field.', 'Document retention, deletion, and third-party processors.', 'Link the policy near onboarding and account controls.']],
      viewport: ['Add mobile viewport metadata', 'The scan did not detect a mobile viewport declaration.', ['Add a responsive viewport meta tag.', 'Test narrow screens and Pi Browser safe areas.', 'Check touch targets, scrolling, and dialogs.']],
      noFindings: ['Keep the release checks continuous', 'The passive scan did not report a configuration gap in the measured signals.', ['Run the same checks after each production deployment.', 'Add authenticated end-to-end tests for Pi sign-in and entitlement gates.', 'Review real user error rates without collecting unnecessary personal data.']]
    },
    product: {
      name: 'Mainnet readiness and service-health panel',
      problem: 'Users and maintainers need a clear view of which integrations are verified, limited, or unavailable.',
      benefit: 'Makes service limitations visible without implying that draft capabilities are live.',
      features: ['Show Pi identity, data, and AI states separately.', 'Label preview-only agents and draft contracts clearly.', 'Link each readiness state to a safe verification checklist.']
    }
  },
  ar: {
    summary: (host, count) => `أظهر الفحص القاعدي لـ ${host} وجود ${count} نقطة تستحق المراجعة. تعذر استخدام Gemini في هذا الطلب، لذا فهذه توصيات مبنية على قواعد ثابتة ونتائج الفحص السلبي فقط.`,
    fallback: 'تعذر على Gemini إكمال الطلب. أُعيدت توصيات احتياطية حتمية؛ لم يُجرَ تحليل مولّد بالذكاء الاصطناعي.',
    passive: 'الفحص سلبي ويعتمد على بيانات وصفية فقط؛ ولا يثبت سلامة الشيفرة أو موافقة Pi أو الطلب التجاري أو قابلية الاستغلال.',
    architecture: 'أبقِ مصادقة Pi والتحقق من الدفع والاستحقاقات وجميع بيانات الاعتماد على الخادم. لا تطلب عبارة استرداد المحفظة ولا تفعّل التوقيع أو التحويلات من خلال هذه الخارطة.',
    fixes: {
      unreachable: ['التحقق من إمكانية الوصول العامة', 'لم تُظهر نقطة الفحص استجابة ناجحة قابلة للوصول.', ['تحقق من DNS وإعداد TLS.', 'راجع استجابة الاستضافة ومسار صحة التطبيق.', 'أعد الفحص السلبي بعد استعادة الخدمة.']],
      https: ['فرض اتصال HTTPS', 'لم يُظهر الفحص استخدام اتصال HTTPS.', ['ثبت شهادة TLS صالحة وجدّدها.', 'حوّل اتصالات HTTP إلى HTTPS عند الحافة.', 'فعّل HSTS بعد التأكد من جاهزية النطاقات الفرعية.']],
      hsts: ['إضافة سياسة HSTS مدروسة', 'لم تتضمن الاستجابة ترويسة Strict-Transport-Security.', ['تحقق من HTTPS لكل اسم مضيف مشمول.', 'ابدأ بمدة مناسبة ولا تضف النطاقات الفرعية إلا عند جاهزيتها.', 'لا تطلب الإدراج المسبق قبل مراجعة أثره طويل الأمد.']],
      csp: ['تحديد سياسة CSP مقيدة', 'لم تتضمن الاستجابة ترويسة Content-Security-Policy.', ['احصر مصادر البرامج النصية والأنماط والصور والاتصالات المطلوبة.', 'ابدأ بوضع report-only وراجع المخالفات.', 'فعّل سياسة دنيا واختبر تدفقات Pi Browser.']],
      nosniff: ['ضبط ترويسة منع تخمين نوع المحتوى', 'لم تتضمن الاستجابة ترويسة nosniff.', ['أرسل X-Content-Type-Options: nosniff.', 'تأكد من نوع المحتوى الصحيح لكل ملف.', 'أعد اختبار المستندات والملفات.']],
      frame: ['مراجعة حماية التضمين داخل الإطارات', 'لم يكتشف الفحص حماية واضحة من تضمين الإطارات.', ['حدد سياسة frame-ancestors صريحة.', 'اسمح فقط بمصادر التضمين المطلوبة.', 'اختبر تجربة Pi Browser وPiNet المقصودة.']],
      piSdk: ['إكمال تحميل Pi SDK', 'لم يكتشف الفحص مرجعًا إلى سكربت Pi SDK.', ['حمّل Pi SDK الرسمي في نقطة دخول الواجهة.', 'هيئه وفق الشبكة المسجلة في Developer Portal.', 'اختبر داخل Pi Browser دون كشف أسرار الخادم.']],
      piInit: ['التحقق من تهيئة Pi SDK', 'لم يكتشف الفحص استدعاء Pi.init().', ['هيئ SDK مرة واحدة عند بدء الواجهة.', 'استخدم الشبكة وإعداد Sandbox المطابقين للتطبيق.', 'تعامل مع فشل التهيئة دون حجب المحتوى العام.']],
      piAuth: ['إكمال معالجة مصادقة Pi', 'لم يكتشف الفحص استدعاء Pi.authenticate().', ['اطلب الصلاحيات الضرورية للميزة فقط.', 'تحقق من رمز الوصول على الخادم قبل منح الصلاحية.', 'لا تثق في UID أو استحقاق يرسله العميل.']],
      privacy: ['نشر سياسة خصوصية واضحة', 'لم يكتشف الفحص مؤشرًا لسياسة الخصوصية.', ['اشرح البيانات المجموعة والغرض من كل حقل.', 'وضح الاحتفاظ والحذف والمعالجين الخارجيين.', 'ضع رابط السياسة قرب التسجيل وإعدادات الحساب.']],
      viewport: ['إضافة بيانات العرض للهواتف', 'لم يكتشف الفحص تعريف عرض مناسبًا للأجهزة المحمولة.', ['أضف وسم viewport متجاوبًا.', 'اختبر الشاشات الضيقة ومناطق Pi Browser الآمنة.', 'راجع الأزرار والتمرير والنوافذ.']],
      noFindings: ['استمرار فحوصات الإصدار', 'لم يرصد الفحص السلبي فجوة في الإشارات التي قاسها.', ['أعد الفحوصات بعد كل نشر إنتاجي.', 'أضف اختبارات شاملة لمصادقة Pi وبوابات الاستحقاق.', 'راقب أخطاء المستخدمين دون جمع بيانات شخصية غير ضرورية.']]
    },
    product: {
      name: 'لوحة جاهزية Mainnet وصحة الخدمات',
      problem: 'يحتاج المستخدمون والمشرفون إلى رؤية واضحة للتكاملات الموثقة والمقيدة وغير المتاحة.',
      benefit: 'توضح حدود الخدمات دون الإيحاء بأن الميزات المسودة تعمل فعليًا.',
      features: ['عرض حالات هوية Pi والبيانات والذكاء الاصطناعي كلٌّ على حدة.', 'وضع علامة معاينة على الوكلاء والمسودات بوضوح.', 'ربط كل حالة بقائمة تحقق آمنة.']
    }
  },
  fr: {
    summary: (host, count) => `L’examen déterministe de ${host} a relevé ${count} point(s) à examiner. Gemini était indisponible ; ces conseils proviennent uniquement des signaux passifs fournis.`,
    fallback: 'Gemini n’a pas pu terminer cette demande. Une solution de repli déterministe a été renvoyée ; aucune analyse générée par IA n’a été effectuée.',
    passive: 'L’analyse est passive et limitée aux métadonnées. Elle ne vérifie ni le code source, ni l’approbation Pi, ni la demande commerciale, ni l’exploitabilité.',
    architecture: 'Gardez l’authentification Pi, la vérification des paiements, les droits et les identifiants côté serveur. Ne demandez jamais de phrase de récupération et n’activez pas signature ou transferts via cette feuille de route.',
    fixes: {
      unreachable: ['Vérifier l’accessibilité publique', 'Le point inspecté n’a pas renvoyé un état accessible avec succès.', ['Vérifiez DNS et TLS.', 'Contrôlez la réponse de l’hébergeur et la route de santé.', 'Relancez l’analyse passive après rétablissement.']],
      https: ['Imposer HTTPS', 'Le transport HTTPS n’a pas été détecté.', ['Installez un certificat TLS valide.', 'Redirigez HTTP vers HTTPS à la périphérie.', 'Activez HSTS seulement lorsque les sous-domaines sont prêts.']],
      hsts: ['Ajouter une politique HSTS réfléchie', 'La réponse ne contenait pas Strict-Transport-Security.', ['Vérifiez HTTPS sur tous les hôtes concernés.', 'Choisissez une durée adaptée et n’incluez les sous-domaines que s’ils sont prêts.', 'N’activez pas preload sans examiner son impact durable.']],
      csp: ['Définir une CSP restrictive', 'La réponse ne contenait pas Content-Security-Policy.', ['Inventoriez les origines nécessaires.', 'Commencez en report-only et examinez les violations.', 'Appliquez une politique minimale et testez Pi Browser.']],
      nosniff: ['Définir X-Content-Type-Options', 'L’en-tête nosniff était absent.', ['Renvoyez X-Content-Type-Options: nosniff.', 'Servez chaque ressource avec le bon Content-Type.', 'Retestez les documents et ressources.']],
      frame: ['Examiner la protection contre l’intégration en iframe', 'Aucune protection claire contre l’intégration en iframe n’a été détectée.', ['Définissez frame-ancestors explicitement.', 'N’autorisez que les origines nécessaires.', 'Testez l’intégration Pi Browser et PiNet prévue.']],
      piSdk: ['Terminer le chargement du SDK Pi', 'Aucune référence au SDK Pi n’a été détectée.', ['Chargez le SDK Pi officiel dans le point d’entrée client.', 'Initialisez-le selon le réseau enregistré.', 'Testez dans Pi Browser sans exposer les secrets serveur.']],
      piInit: ['Vérifier l’initialisation du SDK Pi', 'Aucun appel Pi.init() n’a été détecté.', ['Initialisez le SDK une fois au démarrage.', 'Utilisez le réseau et le mode Sandbox enregistrés.', 'Gérez les échecs sans bloquer le contenu public.']],
      piAuth: ['Terminer le flux d’authentification Pi', 'Aucun appel Pi.authenticate() n’a été détecté.', ['Demandez uniquement les scopes nécessaires.', 'Vérifiez le jeton côté serveur avant d’accorder l’accès.', 'Ne faites pas confiance à un UID ou droit fourni par le client.']],
      privacy: ['Publier une politique de confidentialité', 'Aucun indicateur de politique de confidentialité n’a été détecté.', ['Expliquez les données collectées et leur usage.', 'Documentez conservation, suppression et sous-traitants.', 'Placez le lien près de l’inscription et du compte.']],
      viewport: ['Ajouter les métadonnées viewport mobile', 'Aucune déclaration viewport mobile n’a été détectée.', ['Ajoutez une balise viewport responsive.', 'Testez les petits écrans et les zones sûres Pi Browser.', 'Vérifiez les cibles tactiles et les dialogues.']],
      noFindings: ['Maintenir les contrôles de livraison', 'Aucune lacune n’a été signalée dans les signaux passifs mesurés.', ['Relancez ces contrôles après chaque déploiement.', 'Ajoutez des tests de connexion Pi et de droits.', 'Surveillez les erreurs sans collecter de données superflues.']]
    },
    product: {
      name: 'Tableau de préparation Mainnet et santé des services',
      problem: 'Les utilisateurs et mainteneurs ont besoin de distinguer les intégrations vérifiées, limitées et indisponibles.',
      benefit: 'Expose les limites sans présenter les fonctions brouillon comme actives.',
      features: ['Afficher séparément les états identité Pi, données et IA.', 'Étiqueter clairement les agents en aperçu et contrats brouillon.', 'Relier chaque état à une liste de vérification sûre.']
    }
  },
  id: {
    summary: (host, count) => `Pemeriksaan deterministik terhadap ${host} menemukan ${count} hal untuk ditinjau. Gemini tidak tersedia untuk permintaan ini; saran berasal hanya dari sinyal pemindaian pasif.`,
    fallback: 'Gemini tidak dapat menyelesaikan permintaan ini. Sistem mengembalikan cadangan deterministik; tidak ada analisis yang dihasilkan AI.',
    passive: 'Pemindaian bersifat pasif dan hanya menggunakan metadata. Ini tidak memverifikasi kode sumber, persetujuan Pi, permintaan pasar, atau kemungkinan eksploitasi.',
    architecture: 'Pertahankan autentikasi Pi, verifikasi pembayaran, hak akses, dan kredensial di sisi server. Jangan meminta seed wallet atau mengaktifkan tanda tangan/transfer melalui roadmap ini.',
    fixes: {
      unreachable: ['Periksa akses publik', 'Titik yang diperiksa tidak menunjukkan status berhasil dijangkau.', ['Periksa DNS dan konfigurasi TLS.', 'Periksa respons host dan endpoint kesehatan aplikasi.', 'Ulangi pemindaian setelah layanan pulih.']],
      https: ['Wajibkan HTTPS', 'Pemindaian tidak mendeteksi transport HTTPS.', ['Pasang dan perbarui sertifikat TLS yang valid.', 'Arahkan HTTP ke HTTPS di edge.', 'Aktifkan HSTS setelah semua subdomain siap.']],
      hsts: ['Tambahkan kebijakan HSTS dengan hati-hati', 'Respons tidak menyertakan Strict-Transport-Security.', ['Pastikan HTTPS untuk semua host terkait.', 'Pilih max-age yang sesuai dan sertakan subdomain hanya jika siap.', 'Jangan aktifkan preload tanpa meninjau dampak jangka panjang.']],
      csp: ['Tentukan Content Security Policy yang ketat', 'Respons tidak menyertakan Content-Security-Policy.', ['Daftar asal skrip, gaya, gambar, dan koneksi yang diperlukan.', 'Mulai dengan report-only dan tinjau pelanggaran.', 'Terapkan kebijakan minimal dan uji Pi Browser.']],
      nosniff: ['Atur X-Content-Type-Options', 'Header nosniff tidak ditemukan.', ['Kirim X-Content-Type-Options: nosniff.', 'Pastikan setiap aset memiliki Content-Type yang benar.', 'Uji ulang dokumen dan aset.']],
      frame: ['Tinjau perlindungan penyematan frame', 'Pemindaian tidak menemukan perlindungan frame yang jelas.', ['Tentukan kebijakan frame-ancestors secara eksplisit.', 'Izinkan hanya origin penyematan yang dibutuhkan.', 'Uji pengalaman Pi Browser dan PiNet yang dimaksud.']],
      piSdk: ['Selesaikan pemuatan Pi SDK', 'Pemindaian tidak menemukan referensi skrip Pi SDK.', ['Muat Pi SDK resmi di entry point klien.', 'Inisialisasi sesuai jaringan yang terdaftar.', 'Uji di Pi Browser tanpa mengekspos rahasia server.']],
      piInit: ['Verifikasi inisialisasi Pi SDK', 'Pemindaian tidak menemukan pemanggilan Pi.init().', ['Inisialisasi SDK sekali saat startup.', 'Gunakan jaringan dan pengaturan Sandbox yang sesuai.', 'Tangani kegagalan tanpa memblokir konten publik.']],
      piAuth: ['Selesaikan alur autentikasi Pi', 'Pemindaian tidak menemukan Pi.authenticate().', ['Minta hanya scope yang diperlukan.', 'Verifikasi token di server sebelum memberi akses.', 'Jangan percaya UID atau status entitlement dari klien.']],
      privacy: ['Publikasikan kebijakan privasi', 'Pemindaian tidak menemukan indikator kebijakan privasi.', ['Jelaskan data yang dikumpulkan dan tujuannya.', 'Dokumentasikan retensi, penghapusan, dan pemroses pihak ketiga.', 'Tautkan kebijakan di dekat onboarding dan kontrol akun.']],
      viewport: ['Tambahkan metadata viewport seluler', 'Pemindaian tidak menemukan deklarasi viewport seluler.', ['Tambahkan meta viewport responsif.', 'Uji layar kecil dan safe area Pi Browser.', 'Periksa target sentuh dan dialog.']],
      noFindings: ['Pertahankan pemeriksaan rilis berkelanjutan', 'Pemindaian pasif tidak melaporkan celah pada sinyal yang diukur.', ['Jalankan pemeriksaan setelah setiap deployment produksi.', 'Tambahkan tes end-to-end untuk Pi sign-in dan entitlement.', 'Pantau kesalahan tanpa mengumpulkan data pribadi berlebihan.']]
    },
    product: {
      name: 'Panel kesiapan Mainnet dan kesehatan layanan',
      problem: 'Pengguna dan maintainer perlu melihat integrasi yang terverifikasi, dibatasi, atau tidak tersedia.',
      benefit: 'Menampilkan batas layanan tanpa menyatakan fitur draft sudah aktif.',
      features: ['Tampilkan status identitas Pi, data, dan AI secara terpisah.', 'Tandai agen preview dan kontrak draft dengan jelas.', 'Hubungkan setiap status ke daftar pemeriksaan yang aman.']
    }
  },
  vi: {
    summary: (host, count) => `Đánh giá xác định đối với ${host} phát hiện ${count} mục cần xem xét. Gemini không khả dụng cho yêu cầu này; các đề xuất chỉ dựa trên tín hiệu quét thụ động đã cung cấp.`,
    fallback: 'Gemini không thể hoàn tất yêu cầu. Hệ thống trả về phương án dự phòng xác định; không có phân tích do AI tạo ra.',
    passive: 'Đây là quét thụ động chỉ dựa trên siêu dữ liệu. Nó không xác minh mã nguồn, phê duyệt Pi, nhu cầu thị trường hoặc khả năng khai thác.',
    architecture: 'Giữ xác thực Pi, xác minh thanh toán, quyền truy cập và thông tin xác thực ở phía máy chủ. Không yêu cầu seed ví và không bật ký/chuyển tiền thông qua lộ trình này.',
    fixes: {
      unreachable: ['Kiểm tra khả năng truy cập công khai', 'Điểm được kiểm tra không trả về trạng thái truy cập thành công.', ['Kiểm tra DNS và cấu hình TLS.', 'Kiểm tra phản hồi của máy chủ và health route.', 'Chạy lại quét thụ động sau khi dịch vụ hoạt động trở lại.']],
      https: ['Bắt buộc sử dụng HTTPS', 'Không phát hiện kết nối HTTPS.', ['Cài đặt và gia hạn chứng chỉ TLS hợp lệ.', 'Chuyển hướng HTTP sang HTTPS ở edge.', 'Chỉ bật HSTS khi các subdomain liên quan đã sẵn sàng.']],
      hsts: ['Thêm chính sách HSTS thận trọng', 'Phản hồi không có Strict-Transport-Security.', ['Xác minh HTTPS trên mọi hostname được áp dụng.', 'Chọn max-age phù hợp và chỉ gồm subdomain đã sẵn sàng.', 'Không bật preload khi chưa xem xét tác động dài hạn.']],
      csp: ['Thiết lập Content Security Policy chặt chẽ', 'Phản hồi không có Content-Security-Policy.', ['Liệt kê các origin cần thiết cho script, style, ảnh và kết nối.', 'Bắt đầu ở chế độ report-only và xem xét vi phạm.', 'Áp dụng chính sách tối thiểu và kiểm thử Pi Browser.']],
      nosniff: ['Thiết lập X-Content-Type-Options', 'Không phát hiện header nosniff.', ['Trả về X-Content-Type-Options: nosniff.', 'Đảm bảo mỗi tài nguyên có Content-Type chính xác.', 'Kiểm tra lại tài liệu và tài nguyên.']],
      frame: ['Rà soát bảo vệ nhúng iframe', 'Không phát hiện bảo vệ nhúng iframe rõ ràng.', ['Thiết lập frame-ancestors rõ ràng.', 'Chỉ cho phép origin nhúng cần thiết.', 'Kiểm thử trải nghiệm Pi Browser và PiNet dự kiến.']],
      piSdk: ['Hoàn tất tải Pi SDK', 'Không phát hiện tham chiếu đến script Pi SDK.', ['Tải Pi SDK chính thức tại điểm vào client.', 'Khởi tạo theo mạng đã đăng ký.', 'Kiểm thử trong Pi Browser mà không để lộ bí mật máy chủ.']],
      piInit: ['Xác minh khởi tạo Pi SDK', 'Không phát hiện lời gọi Pi.init().', ['Khởi tạo SDK một lần khi ứng dụng bắt đầu.', 'Dùng đúng mạng và cấu hình Sandbox.', 'Xử lý lỗi khởi tạo mà không chặn nội dung công khai.']],
      piAuth: ['Hoàn tất xử lý xác thực Pi', 'Không phát hiện Pi.authenticate().', ['Chỉ yêu cầu scope cần thiết.', 'Xác minh access token ở máy chủ trước khi cấp quyền.', 'Không tin UID hoặc entitlement do client gửi.']],
      privacy: ['Công bố chính sách quyền riêng tư', 'Không phát hiện chỉ báo chính sách quyền riêng tư.', ['Giải thích dữ liệu thu thập và mục đích.', 'Mô tả lưu trữ, xóa và bên xử lý thứ ba.', 'Đặt liên kết chính sách gần onboarding và cài đặt tài khoản.']],
      viewport: ['Thêm metadata viewport cho di động', 'Không phát hiện khai báo viewport di động.', ['Thêm thẻ viewport responsive.', 'Kiểm thử màn hình nhỏ và safe area Pi Browser.', 'Kiểm tra vùng chạm và hộp thoại.']],
      noFindings: ['Duy trì kiểm tra phát hành liên tục', 'Quét thụ động không báo khoảng trống trong các tín hiệu đã đo.', ['Chạy lại kiểm tra sau mỗi lần triển khai production.', 'Thêm kiểm thử end-to-end cho đăng nhập Pi và entitlement.', 'Theo dõi lỗi mà không thu thập dữ liệu cá nhân không cần thiết.']]
    },
    product: {
      name: 'Bảng điều khiển sẵn sàng Mainnet và sức khỏe dịch vụ',
      problem: 'Người dùng và người vận hành cần biết tích hợp nào đã xác minh, bị giới hạn hoặc không khả dụng.',
      benefit: 'Hiển thị giới hạn dịch vụ mà không tuyên bố các tính năng bản nháp đã hoạt động.',
      features: ['Hiển thị riêng trạng thái danh tính Pi, dữ liệu và AI.', 'Gắn nhãn rõ ràng cho agent preview và hợp đồng bản nháp.', 'Liên kết từng trạng thái với checklist xác minh an toàn.']
    }
  }
};

function safeText(value, max = 220) {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
    : '';
}

export function buildDeterministicProjectRoadmap(scanSummary, locale = 'en') {
  const language = Object.hasOwn(COPY, locale) ? locale : 'en';
  const copy = COPY[language];
  const app = scanSummary?.app && typeof scanSummary.app === 'object' ? scanSummary.app : {};
  const headers = scanSummary?.securityHeaders && typeof scanSummary.securityHeaders === 'object'
    ? scanSummary.securityHeaders
    : {};
  const status = Number.isFinite(scanSummary?.httpStatus) ? scanSummary.httpStatus : null;
  const https = scanSummary?.https === true;
  const host = safeText(scanSummary?.host, 253) || 'the inspected application';
  const fixes = [];
  const add = (key, priority = 'high') => {
    const item = copy.fixes[key];
    if (item) fixes.push({ title: item[0], reason: item[1], priority, steps: item[2] });
  };

  if (scanSummary?.reachability !== 'reachable' || (status !== null && status >= 400)) add('unreachable');
  if (!https) add('https');
  if (headers.hsts !== true) add('hsts', 'medium');
  if (headers.csp !== true) add('csp');
  if (headers.nosniff !== true) add('nosniff', 'medium');
  if (headers.frameProtection !== true) add('frame', 'medium');
  if (app.hasPiSdk !== true) add('piSdk');
  if (app.hasPiInit !== true) add('piInit');
  if (app.hasPiAuthenticate !== true) add('piAuth');
  if (app.hasPrivacyPolicy !== true) add('privacy', 'medium');
  if (app.hasViewport !== true) add('viewport', 'medium');
  if (fixes.length === 0) add('noFindings', 'low');

  return {
    executiveSummary: copy.summary(host, fixes.length),
    priorityFixes: fixes.slice(0, 8),
    productIdeas: [{
      name: copy.product.name,
      problem: copy.product.problem,
      benefit: copy.product.benefit,
      priority: 'medium',
      complexity: 'medium',
      features: copy.product.features
    }],
    architectureNotes: [copy.architecture],
    caveats: [copy.fallback, copy.passive]
  };
}
