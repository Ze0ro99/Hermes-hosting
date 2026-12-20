# Foresight Home Remote Agent

وكيل Windows محلي يتصل بمستودع GitHub خاص عبر HTTPS صادر فقط. ينفذ مهامًا محددة مسبقًا ويرجع النتائج كتعليقات على Issue، حتى تستطيع إرسال الطلبات من الهاتف أو ChatGPT أثناء وجودك خارج المنزل.

## آلية العمل

- الحاسوب المنزلي يتصل بـ GitHub كل 60 ثانية؛ لا يوجد منفذ وارد في الراوتر ولا Docker socket مكشوف.
- المستودع المستخدم خاص: Ze0ro99/Hermes-hosting.
- يقبل الوكيل Issues من الحساب Ze0ro99 فقط، بعنوان يبدأ بـ [REMOTE-OPS]، مع بروتوكول ومعرّف جهاز وUUID ووقت انتهاء لا يتجاوز 15 دقيقة.
- يعالج طلبًا واحدًا في الدورة ويحفظ سجل منع التكرار محليًا.
- حد ثابت: 20 مهمة يوميًا بتوقيت UTC و60 استعلام قائمة Issues في الساعة.
- لا يستدعي Firecrawl أو Tavily أو Exa أو Gemini أو OpenRouter أو Supabase أو Pi APIs؛ لا يستهلك حصص تلك الخدمات.
- لا يستخدم GitHub Actions Runner أو دقائق CI لتشغيل الوكيل.

## المتطلبات

- Windows PowerShell 5.1 أو أحدث.
- Docker Desktop وDocker CLI.
- اتصال HTTPS صادر إلى api.github.com.
- يبقى الجهاز يعمل ومتصلًا وحساب Windows نفسه مسجل الدخول. قفل الشاشة مسموح؛ النوم أو الإيقاف أو تسجيل الخروج يوقف الوكيل.

## التثبيت

استخدم حساب Windows الحالي. لا ينشئ المثبّت حسابًا جديدًا ولا يرفع صلاحياته ولا يغير سياسة تنفيذ PowerShell الدائمة.

1. نزّل ZIP للفرع بعد مراجعة PR وفك مجلد remote-agent.
2. أنشئ Fine-grained PAT لصاحب الحساب Ze0ro99، مع حصره في Hermes-hosting فقط: Issues Read/Write، Contents Read-only، Metadata Read-only. اختر مدة انتهاء قصيرة وجدّد الرمز قبل انتهائه.
3. افتح PowerShell داخل المجلد وشغّل:

    Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
    .\Install.ps1

يدخل الرمز بحقل مخفي ويُخزّن بتشفير Windows DPAPI للمستخدم الحالي. ينشئ المثبّت Scheduled Task محدود الصلاحيات عند تسجيل الدخول.

لا تلصق الرمز في ChatGPT أو Issues أو التعليقات أو السجلات.

## المهام المسموحة

- host_audit: سياق Docker وإصداره ومعلومات المحرك والحاويات واستهلاك الموارد وdocker system df والمساحة الحرة في C:.
- hermes_audit: حالة Hermes وSoloHost واستهلاك CPU/الذاكرة وفحص loopback للمنافذ 18787 و18642 و48292.
- pi_network_diagnostics: بيانات Pi Node ورمز الخروج وOOM وعدد إعادة التشغيل ووجهات mounts ووجود المسارات وسطور سجل منتقاة ومنقحة. لا يقرأ محتويات البيانات.
- backup_inventory: أسماء وأحجام وتواريخ ملفات النسخ في Documents وDownloads وC:\ServerAutomation. لا يفتح المحتويات.
- check_agent_update: مقارنة بيان الإصدار المحلي ببيان main، أو فرع الإعداد إذا لم يُدمج بعد؛ لا ينزّل أو يشغّل كودًا جديدًا.
- restart_hermes_webui: الحاوية المطابقة للصورة ghcr.io/nesquena/hermes-webui:0.52.458 فقط، وتتطلب التأكيد الحرفي RESTART_HERMES_WEBUI.

## محظورات دائمة

- تشغيل أو إعادة تشغيل أو تغيير testnet2 أو Pi Node أو Stellar Core أو Horizon أو pi-network.
- قراءة أو تعديل محتوى /opt/stellar أو /history أو مجلدات Pi المرتبطة.
- PowerShell أو CMD اعتباطي، docker exec، أو تمرير نص Issue إلى shell.
- docker compose up/down، سحب أو بناء صور، prune، حذف حاويات أو volumes، أو إعادة تشغيل Docker Engine.
- الوصول إلى المحافظ أو توقيع معاملات أو مدفوعات Pi أو الكتابة إلى Supabase أو تغيير الاشتراكات والاستحقاقات.
- سياقات Docker البعيدة أو DOCKER_HOST مخصص.

حاوية Pi Node testnet التي أبلغت عنها خرجت بالرمز 255 ولها bind mount على /opt/stellar. تبقى محمية من أي تشغيل أو إعادة تشغيل عن بُعد.

## إرسال طلب من الهاتف أو ChatGPT

أنشئ Issue في المستودع الخاص Ze0ro99/Hermes-hosting بعنوان يبدأ بـ [REMOTE-OPS]. ضع JSON خامًا في جسم القضية دون Markdown fences. استبدل DEVICE_ID بالقيمة التي يطبعها المثبّت، واستخدم UUID جديدًا وانتهاءً بعد نحو 10 دقائق بتوقيت UTC:

    {
      "protocol": "foresight.remote-ops.v1",
      "device_id": "DEVICE_ID",
      "requested_by": "Ze0ro99",
      "request_id": "00000000-0000-4000-8000-000000000001",
      "expires_at_utc": "2026-12-20T19:00:00Z",
      "task": "host_audit"
    }

المهام المقبولة: host_audit وhermes_audit وpi_network_diagnostics وbackup_inventory وcheck_agent_update وrestart_hermes_webui.

لإعادة تشغيل WebUI فقط، أضف confirm بالقيمة RESTART_HERMES_WEBUI.

يتجاهل الوكيل الطلبات التي لا ينشئها Ze0ro99 أو لا تخص الجهاز المسجل أو انتهت صلاحيتها. ينشر النتيجة في تعليق ويغلق القضية. يمكن لموصل GitHub المتصل في ChatGPT إنشاء القضية وقراءة تعليقها، كما يمكن تنفيذ ذلك من GitHub Mobile.

## التحديث والإزالة

الوكيل لا يحدّث نفسه تلقائيًا. تُراجع تحديثاته في PR ونتائج CI ثم تُثبت يدويًا. لإزالة Scheduled Task فقط شغّل:

    .\Install.ps1 -Uninstall

تبقى الحالة المحلية والرمز المشفر للمراجعة؛ احذف مجلد التثبيت يدويًا فقط بعد التأكد من توقف الوكيل.

## حدود التشغيل

هذا طابور أوامر محلي وليس حاسوبًا سحابيًا دائمًا. يعمل فقط عندما يكون Windows والمستخدم المسجل وDocker Desktop والإنترنت متاحة. لن يعمل أثناء نوم الجهاز أو إيقافه أو تسجيل الخروج.