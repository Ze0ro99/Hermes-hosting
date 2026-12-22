# Foresight Home Remote Agent

وكيل Windows محلي محدود الصلاحيات، يتصل بمستودع GitHub خاص عبر HTTPS صادر فقط. ينفّذ قائمة صغيرة من مهام التشخيص المسموح بها، ويرسل النتائج إلى Issues في المستودع. ليس هذا الوكيل سطح تحكم عامًا للحاسوب، ولا يوفّر تنفيذ أوامر اعتباطية.

**الإصدار:** 0.1.1  
**المصدر:** Ze0ro99/Hermes-hosting — الفرع feature/phone-controlled-home-agent  
**البروتوكول:** foresight.remote-ops.v1

## تنبيه سلامة الحزمة

لا تشغّل Install.ps1 مباشرة من ZIP قديم أو من نسخة لم تُراجع. يجب التحقق من ملف المثبّت نفسه من مصدر مستقل قبل تشغيله؛ لا يستطيع أي سكربت إثبات سلامة نفسه بمجرد فحص ملفات الحزمة المجاورة.

احصل على معرّف Git blob SHA-256 المعتمد لملف Install.ps1 من رسالة الإصدار/المراجعة المستقلة، ثم نفّذ الفحص التالي داخل مجلد remote-agent في PowerShell:

    $expectedInstallerBlob = 'ضع Git blob SHA-256 المعتمد هنا'
    $installerPath = (Resolve-Path .\Install.ps1).Path
    $bytes = [IO.File]::ReadAllBytes($installerPath)
    $header = [Text.Encoding]::ASCII.GetBytes(('blob ' + $bytes.Length + [char]0))
    $payload = New-Object byte[] ($header.Length + $bytes.Length)
    [Buffer]::BlockCopy($header, 0, $payload, 0, $header.Length)
    [Buffer]::BlockCopy($bytes, 0, $payload, $header.Length, $bytes.Length)
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $actualInstallerBlob = ([BitConverter]::ToString($sha.ComputeHash($payload))).Replace('-', '').ToLowerInvariant()
    }
    finally {
        $sha.Dispose()
    }
    if ($actualInstallerBlob -ne $expectedInstallerBlob.ToLowerInvariant()) {
        throw 'رفض التشغيل: ملف Install.ps1 لا يطابق معرّف المصدر المعتمد.'
    }
    'تم التحقق من ملف المثبّت.'

بعد نجاح المقارنة الخارجية فقط، شغّل المثبّت مع تمرير المعرّف نفسه. سيعيد المثبّت فحص نفسه، ثم يتحقق من Git blob SHA-256 لبقية الملفات المطلوبة قبل فحص Docker، أو طلب رمز GitHub، أو إنشاء أي ملفات تثبيت. أي ملف مفقود أو مختلف يؤدي إلى إيقاف العملية دون تثبيت.

    .\Install.ps1 -ExpectedInstallerBlobSha256 $expectedInstallerBlob

تتطلب الحزمة الكاملة وجود:
- remote-agent/Agent.ps1
- remote-agent/Install.ps1
- remote-agent/agent-version.json
- remote-agent/README-AR.md
- tests/remote-agent-contract.test.mjs

استخدم ZIP جديدًا من Commit المراجع بعد الإصلاح، ولا تخلط ملفات من إصدارات مختلفة. لا تعدّل الملفات أو تحوّل ترميزها/نهايات أسطرها بعد تنزيلها؛ تُقارن البايتات وفق Git blob SHA-256.

## آلية العمل وحدود الاتصال

- يتصل الحاسوب بـ GitHub كل 60 ثانية عبر HTTPS صادر فقط؛ لا يتطلب منفذًا واردًا في الراوتر ولا يكشف Docker socket.
- المستودع المثبّت داخل الوكيل هو Ze0ro99/Hermes-hosting.
- يقبل Issues التي أنشأها الحساب Ze0ro99 فقط، ويشترط عنوانًا يبدأ بـ [REMOTE-OPS]، والبروتوكول الصحيح، ومعرّف الجهاز، وUUID للطلب، ووقت انتهاء صالحًا لا يتجاوز 15 دقيقة.
- ينفذ طلبًا واحدًا في الدورة، ويحفظ سجل منع التكرار محليًا.
- الحد الأقصى 20 مهمة يوميًا و60 استعلامًا لقائمة Issues في الساعة.
- لا يستدعي Firecrawl أو Tavily أو Exa أو Gemini أو OpenRouter أو Supabase أو Pi APIs، ولا يستخدم GitHub Actions Runner لتشغيل الوكيل.
- لا ينفذ تعليمات shell أو PowerShell يرسلها محتوى Issue.

## المتطلبات

- Windows PowerShell 5.1 أو أحدث.
- Docker Desktop وDocker CLI محليان.
- اتصال HTTPS صادر إلى api.github.com.
- بقاء الحاسوب قيد التشغيل والاتصال بالإنترنت، مع بقاء مستخدم Windows نفسه مسجل الدخول. قفل الشاشة مسموح؛ النوم أو الإيقاف أو تسجيل الخروج يوقف الوكيل.

## التثبيت بعد التحقق

1. فك ZIP كاملًا إلى مجلد جديد دون دمج ملفات من إصدار سابق.
2. افتح PowerShell داخل remote-agent.
3. أكمل التحقق الخارجي لملف Install.ps1 حسب القسم السابق.
4. أنشئ Fine-grained PAT مخصصًا للمستودع Ze0ro99/Hermes-hosting فقط، بأقل صلاحيات لازمة:
   - Issues: Read and write
   - Contents: Read-only
   - Metadata: Read-only (إلزامية)
5. لا تلصق الرمز في ChatGPT أو Issues أو التعليقات أو السجلات. أدخله فقط في مطالبة الإدخال المخفي داخل المثبّت.

يستخدم المثبّت حساب Windows الحالي، ولا ينشئ مستخدمًا جديدًا، ولا يرفع مستوى الصلاحيات، ولا يغير سياسة تنفيذ PowerShell الدائمة. يُخزن الرمز بتشفير Windows DPAPI للمستخدم الحالي، وتُنشأ مهمة مجدولة تفاعلية محدودة الصلاحيات عند تسجيل الدخول.

## المهام المسموحة

- host_audit: معلومات Docker وإصداره وسياقه والحاويات واستهلاك الموارد وdocker system df والمساحة الحرة على C:.
- hermes_audit: حالة فحوص Hermes/SoloHost ومنافذ loopback 18787 و18642 و48292.
- pi_network_diagnostics: بيانات وصفية عن حاويات Pi وحالة الخروج وOOM وعدد إعادة التشغيل ووجهات mounts وسطور سجل منتقاة ومنقحة. لا يقرأ محتويات مجلدات البيانات أو وحدات التخزين.
- backup_inventory: أسماء وأحجام وتواريخ ملفات النسخ في Documents وDownloads وC:\ServerAutomation دون فتح محتوياتها.
- check_agent_update: مقارنة بيان الإصدار المحلي ببيان main، مع الرجوع إلى فرع التطوير عند الحاجة؛ لا ينزّل أو يشغّل كودًا تلقائيًا.
- restart_hermes_webui: الحاوية المطابقة للصورة ghcr.io/nesquena/hermes-webui:0.52.458 فقط، وتتطلب التأكيد الحرفي RESTART_HERMES_WEBUI. لا تنطبق هذه المهمة على Pi Node أو Stellar أو Horizon.

## محظورات دائمة

- تشغيل أو إعادة تشغيل أو تغيير testnet2 أو Pi Node أو Stellar Core أو Horizon أو pi-network.
- قراءة أو تعديل محتوى /opt/stellar أو /history أو مجلدات Pi المرتبطة.
- PowerShell أو CMD اعتباطي، أو docker exec، أو تمرير نص Issue إلى shell.
- docker compose up/down، أو سحب/بناء صور، أو prune، أو حذف حاويات أو volumes، أو إعادة تشغيل Docker Engine.
- الوصول إلى المحافظ أو توقيع المعاملات أو مدفوعات Pi أو الكتابة إلى Supabase أو تغيير الاشتراكات والاستحقاقات.
- سياقات Docker البعيدة أو DOCKER_HOST مخصص.

حاوية Pi Node التي أُبلغ عن خروجها بالرمز 255 تبقى خارج نطاق أي إجراء تغيير أو إعادة تشغيل. يقتصر التشخيص على البيانات الوصفية وسطور السجل المنقحة.

## إرسال طلب من الهاتف أو ChatGPT

أنشئ Issue في المستودع الخاص Ze0ro99/Hermes-hosting بعنوان يبدأ بـ [REMOTE-OPS]. ضع JSON خامًا في جسم القضية دون Markdown fences. استبدل DEVICE_ID بالقيمة التي يعرضها المثبّت، واستخدم UUID جديدًا ووقت انتهاء قريبًا بتوقيت UTC:

    {
      "protocol": "foresight.remote-ops.v1",
      "device_id": "DEVICE_ID",
      "requested_by": "Ze0ro99",
      "request_id": "00000000-0000-4000-8000-000000000001",
      "expires_at_utc": "2026-12-20T19:00:00Z",
      "task": "host_audit"
    }

المهام المقبولة هي الأسماء المذكورة في قسم المهام المسموحة. لإعادة تشغيل WebUI فقط، أضف الحقل التالي إلى JSON:

    "confirm": "RESTART_HERMES_WEBUI"

يتجاهل الوكيل الطلبات التي لا ينشئها Ze0ro99 أو لا تخص الجهاز المسجل أو انتهت صلاحيتها. ينشر النتيجة في تعليق ويغلق القضية. يمكن استخدام موصل GitHub المتصل في ChatGPT أو تطبيق GitHub Mobile لإدارة Issues.

## التحديث والإزالة

- لا يحدّث الوكيل نفسه تلقائيًا. تُراجع التحديثات في Commit/PR ونتائج الاختبارات، ثم تُنزّل وتُثبت يدويًا بعد إعادة التحقق من سلامة الحزمة.
- لإزالة Scheduled Task فقط، تحقّق من المثبّت أولًا، ثم شغّل: .\Install.ps1 -ExpectedInstallerBlobSha256 $expectedInstallerBlob -Uninstall.
- إزالة المهمة لا تحذف مجلد التثبيت أو الرمز المشفّر أو السجلات. احذف مجلد التثبيت يدويًا فقط بعد التحقق من توقف الوكيل والتأكد من عدم الحاجة إلى ملفات الحالة.

## حدود التشغيل

هذا طابور مهام محلي، وليس حاسوبًا سحابيًا دائمًا. يعمل فقط عندما يكون Windows والمستخدم المسجل وDocker Desktop والإنترنت متاحة. لن يعمل أثناء نوم الجهاز أو إيقافه أو تسجيل الخروج.
