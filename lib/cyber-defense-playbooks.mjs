const PLAYBOOKS = {
  en: {
    title: 'Layered cyber-defense playbooks',
    description: 'Operator-ready response templates for containment, continuity, clean rebuild, migration, and monitoring.',
    safety: 'Planning aid only. It does not isolate devices, revoke credentials, deploy infrastructure, or move data. Every operational action requires an authorized owner and a verified recovery path.',
    progress: 'Checklist progress',
    copy: 'Copy response checklist',
    copied: 'Checklist copied.',
    copyFailed: 'Copy is unavailable in this browser. You can still work through the checklist below.',
    stages: [
      {
        id: 'isolate',
        title: '1. Isolate and preserve evidence',
        objective: 'Limit further exposure while keeping evidence and a trusted management path intact.',
        when: 'Use when compromise is suspected or confirmed; scope isolation narrowly before applying it.',
        tasks: [
          'Assign an incident lead and record the incident start time, affected services, and decision log.',
          'Identify affected hosts, accounts, networks, workloads, and data stores; separate confirmed facts from hypotheses.',
          'Apply owner-approved network or workload isolation to affected assets without disrupting unrelated services.',
          'Preserve volatile and persistent evidence, relevant logs, snapshots, and timestamps before rebuilding.',
          'Disable or restrict confirmed-compromised credentials through the identity owner; preserve a separate clean admin channel.',
        ],
        exit: 'Affected scope is contained, evidence is preserved, and an authorized clean management path remains available.',
      },
      {
        id: 'support',
        title: '2. Support and continuity',
        objective: 'Keep people informed and maintain essential operations without spreading the incident.',
        when: 'Start in parallel with containment for any incident affecting users or business-critical services.',
        tasks: [
          'Name technical, business, communications, and legal/privacy contacts with clear decision authority.',
          'Identify critical services, recovery priorities, dependencies, and acceptable outage windows.',
          'Use a known-clean communication channel; do not coordinate recovery from a potentially compromised account.',
          'Prepare a concise internal status update and user notification only after the incident lead approves the facts.',
          'Record decisions, approvals, evidence custody, and any temporary business workarounds.',
        ],
        exit: 'A responsible team, approved communications path, and documented continuity priorities are in place.',
      },
      {
        id: 'clean-layer',
        title: '3. Build a clean recovery layer',
        objective: 'Prepare a trusted environment from known-good sources rather than reusing potentially compromised components.',
        when: 'Begin after the incident scope and recovery requirements are understood.',
        tasks: [
          'Provision isolated recovery infrastructure from organization-approved, verified base images and repositories.',
          'Patch exploited and high-risk vulnerabilities; verify versions against the asset inventory and authoritative advisories.',
          'Rotate affected secrets, signing keys, API tokens, and service credentials using the relevant owners and secret manager.',
          'Apply least-privilege identities, MFA, network segmentation, logging, backups, and endpoint protections.',
          'Scan and validate the clean layer before importing data or reconnecting production dependencies.',
        ],
        exit: 'The recovery environment passes owner-defined security checks and has no unresolved critical finding.',
      },
      {
        id: 'migrate',
        title: '4. Migrate and cut over',
        objective: 'Move validated workloads and data into the clean layer with integrity checks and a reversible cutover.',
        when: 'Proceed only after the recovery layer is approved and the source data is assessed for persistence or tampering.',
        tasks: [
          'Select restore points and data sources with documented provenance; exclude untrusted executables and persistence artifacts.',
          'Validate backups, checksums, schema compatibility, access controls, and application-level integrity.',
          'Migrate in small batches and record source, destination, validation result, and responsible approver.',
          'Run functional, security, authentication, and observability checks before exposing the migrated service.',
          'Use a staged traffic or DNS cutover with a documented rollback condition and a tested rollback owner.',
        ],
        exit: 'The migrated service is verified, the cutover is approved, and rollback remains available until stability is confirmed.',
      },
      {
        id: 'monitor',
        title: '5. Monitor and harden',
        objective: 'Detect recurrence, validate recovery, and turn incident findings into durable controls.',
        when: 'Continue through recovery and for an owner-defined heightened-monitoring period.',
        tasks: [
          'Monitor authentication, privilege changes, endpoint telemetry, network egress, application errors, and data access.',
          'Alert on reappearing indicators, unexpected persistence, new privileged accounts, and unusual outbound connections.',
          'Verify backups and recovery points are clean, protected, and restorable.',
          'Review access grants, rotate any remaining exposed secrets, and close temporary exceptions.',
          'Complete a post-incident review with root cause, control gaps, owners, due dates, and evidence links.',
        ],
        exit: 'Monitoring is active, temporary access is removed, recovery is verified, and remediation owners are assigned.',
      },
    ],
  },
  ar: {
    title: 'قوالب الدفاع السيبراني متعدد الطبقات',
    description: 'قوائم تشغيل عملية للعزل، واستمرارية الدعم، وبناء بيئة نظيفة، والنقل، والمراقبة.',
    safety: 'هذه أداة تخطيط فقط؛ لا تعزل الأجهزة ولا تلغي بيانات الاعتماد ولا تنشر بنية تحتية ولا تنقل البيانات تلقائياً. كل إجراء تشغيلي يحتاج موافقة مالك مخوّل ومسار استعادة موثوقاً.',
    progress: 'تقدم قائمة التحقق',
    copy: 'نسخ قائمة الاستجابة',
    copied: 'تم نسخ القائمة.',
    copyFailed: 'النسخ غير متاح في هذا المتصفح؛ يمكنك متابعة القائمة أدناه.',
    stages: [
      {
        id: 'isolate',
        title: '1. العزل وحفظ الأدلة',
        objective: 'تقليل التعرض مع الحفاظ على الأدلة وقناة إدارة موثوقة.',
        when: 'عند الاشتباه باختراق أو تأكيده؛ حدّد نطاق العزل بدقة قبل تطبيقه.',
        tasks: [
          'تعيين قائد للحادث وتسجيل وقت البداية والخدمات المتأثرة وسجل القرارات.',
          'تحديد الأجهزة والحسابات والشبكات والأحمال ومخازن البيانات المتأثرة، وفصل الحقائق عن الفرضيات.',
          'تطبيق عزل الشبكة أو الحمل المتأثر بعد موافقة المالك، دون تعطيل الخدمات غير المرتبطة.',
          'حفظ الأدلة والسجلات واللقطات الزمنية قبل إعادة البناء.',
          'تقييد بيانات الاعتماد المؤكد اختراقها بالتنسيق مع مالك الهوية، مع إبقاء قناة إدارة نظيفة مستقلة.',
        ],
        exit: 'تم احتواء النطاق وحفظ الأدلة وبقي مسار إدارة نظيف ومصرح به.',
      },
      {
        id: 'support',
        title: '2. الدعم واستمرارية العمل',
        objective: 'دعم الأشخاص واستمرار الخدمات الأساسية دون توسيع نطاق الحادث.',
        when: 'ابدأ بالتوازي مع العزل إذا تأثر المستخدمون أو الخدمات الحرجة.',
        tasks: [
          'تحديد مسؤولي التقنية والأعمال والاتصالات والخصوصية والصلاحيات لكل قرار.',
          'تحديد الخدمات الحرجة والأولويات والاعتماديات وفترات الانقطاع المقبولة.',
          'استخدام قناة تواصل معروفة ونظيفة، وعدم تنسيق الاستعادة من حساب مشتبه باختراقه.',
          'إعداد تحديث داخلي موجز وإشعار المستخدمين بعد اعتماد قائد الحادث للحقائق.',
          'توثيق القرارات والموافقات وسلسلة حفظ الأدلة والحلول المؤقتة.',
        ],
        exit: 'تم تحديد الفريق وقناة الاتصال وأولويات استمرارية العمل وتوثيقها.',
      },
      {
        id: 'clean-layer',
        title: '3. بناء طبقة استعادة نظيفة',
        objective: 'إنشاء بيئة موثوقة من مصادر معتمدة بدلاً من إعادة استخدام مكونات قد تكون مخترقة.',
        when: 'ابدأ بعد فهم نطاق الحادث ومتطلبات الاستعادة.',
        tasks: [
          'إنشاء بنية استعادة معزولة من صور ومستودعات أساسية موثوقة ومعتمدة.',
          'ترقيع الثغرات المستغلة وعالية الخطورة والتحقق من الإصدارات وفق جرد الأصول والتنبيهات الرسمية.',
          'تدوير الأسرار ومفاتيح التوقيع ورموز API وبيانات اعتماد الخدمات المتأثرة عبر مالكيها ومدير الأسرار.',
          'تطبيق أقل الصلاحيات والمصادقة متعددة العوامل وتقسيم الشبكة والتسجيل والنسخ الاحتياطي وحماية الأجهزة.',
          'فحص الطبقة النظيفة واعتمادها قبل استيراد البيانات أو إعادة ربط الاعتماديات الإنتاجية.',
        ],
        exit: 'اجتازت بيئة الاستعادة فحوص الأمان المحددة من المالك ولا توجد ثغرة حرجة غير معالجة.',
      },
      {
        id: 'migrate',
        title: '4. النقل والتحويل',
        objective: 'نقل الأحمال والبيانات المتحقق منها إلى الطبقة النظيفة مع فحوص سلامة وخطة رجوع.',
        when: 'لا تبدأ قبل اعتماد الطبقة النظيفة وفحص البيانات لاحتمال العبث أو الاستمرارية الخبيثة.',
        tasks: [
          'اختيار نقاط استعادة ومصادر بيانات موثقة المصدر، واستبعاد الملفات التنفيذية أو آثار الاستمرارية غير الموثوقة.',
          'التحقق من النسخ الاحتياطية والبصمات وتوافق المخطط والصلاحيات وسلامة التطبيق.',
          'النقل على دفعات صغيرة وتسجيل المصدر والوجهة ونتيجة الفحص والمسؤول المعتمد.',
          'اختبار الوظائف والأمان والمصادقة والمراقبة قبل إتاحة الخدمة المنقولة.',
          'تنفيذ تحويل تدريجي للحركة أو DNS مع شرط رجوع موثق ومسؤول رجوع محدد.',
        ],
        exit: 'تم التحقق من الخدمة واعتماد التحويل وبقي الرجوع متاحاً حتى تأكيد الاستقرار.',
      },
      {
        id: 'monitor',
        title: '5. المراقبة والتحصين',
        objective: 'اكتشاف عودة الاختراق والتحقق من الاستعادة وتحويل الدروس إلى ضوابط دائمة.',
        when: 'استمر أثناء الاستعادة وخلال فترة المراقبة المشددة التي يحددها المالك.',
        tasks: [
          'مراقبة الدخول وتغييرات الصلاحيات وقياس الأجهزة وحركة الشبكة وأخطاء التطبيق والوصول إلى البيانات.',
          'التنبيه عند عودة مؤشرات الاختراق أو ظهور استمرارية غير متوقعة أو حسابات مميزة أو اتصالات صادرة غير معتادة.',
          'التحقق من أن النسخ الاحتياطية ونقاط الاستعادة نظيفة ومحمية وقابلة للاسترجاع.',
          'مراجعة الصلاحيات وتدوير الأسرار المكشوفة وإغلاق الاستثناءات المؤقتة.',
          'إكمال مراجعة ما بعد الحادث مع السبب الجذري والفجوات والمالكين والمواعيد وروابط الأدلة.',
        ],
        exit: 'المراقبة فعالة، والصلاحيات المؤقتة أزيلت، والاستعادة موثقة، وملاك المعالجة محددون.',
      },
    ],
  },
};

export function getCyberDefensePlaybooks(locale = 'en') {
  return locale === 'ar' ? PLAYBOOKS.ar : PLAYBOOKS.en;
}


/**
 * Create a reviewable, source-linked response draft from selected CISA KEV items.
 * KEV membership is global evidence; it does not prove that the user's assets are affected.
 * This helper does not isolate hosts, change configurations, patch systems, or revoke credentials.
 *
 * @param {Array<any>} vulnerabilities
 * @param {string[]} selectedCveIds
 * @param {string|null} fetchedAtUtc
 */
export function buildCyberDefenseIndicatorDraft(vulnerabilities = [], selectedCveIds = [], fetchedAtUtc = null) {
  if (!Array.isArray(vulnerabilities) || !Array.isArray(selectedCveIds)) return null;
  const selected = new Set(selectedCveIds.filter((id) => typeof id === 'string').slice(0, 5));
  const records = vulnerabilities
    .filter((item) => item && typeof item.cveID === 'string' && selected.has(item.cveID))
    .slice(0, 5);
  if (!records.length) return null;

  const evidence = records.map((item) => ({
    cveID: item.cveID.slice(0, 32),
    vendorProject: typeof item.vendorProject === 'string' ? item.vendorProject.slice(0, 160) : '',
    product: typeof item.product === 'string' ? item.product.slice(0, 160) : '',
    vulnerabilityName: typeof item.vulnerabilityName === 'string' ? item.vulnerabilityName.slice(0, 240) : '',
    shortDescription: typeof item.shortDescription === 'string' ? item.shortDescription.slice(0, 600) : '',
    requiredAction: typeof item.requiredAction === 'string' ? item.requiredAction.slice(0, 800) : '',
    dateAdded: typeof item.dateAdded === 'string' ? item.dateAdded : null,
    dueDate: typeof item.dueDate === 'string' ? item.dueDate : null,
    ransomwareCampaignUse: item.knownRansomwareCampaignUse === 'Known' ? 'Known' : 'Not confirmed by this catalog',
    sourceUrl: typeof item.nvdUrl === 'string' && /^https:\/\/nvd\.nist\.gov\//i.test(item.nvdUrl)
      ? item.nvdUrl
      : null,
  }));

  const tasks = evidence.flatMap((item) => {
    const ransomwareKnown = item.ransomwareCampaignUse === 'Known';
    return [
      {
        id: item.cveID + ':scope',
        stageId: 'isolate',
        cveID: item.cveID,
        title: 'Confirm asset exposure and preserve evidence',
        instruction: 'Check the asset inventory, product name and affected version against this catalog entry. KEV membership alone does not prove that an asset is present or vulnerable. Preserve relevant logs and owner approval before any containment.',
        ownerApprovalRequired: true,
      },
      {
        id: item.cveID + ':remediate',
        stageId: 'clean-layer',
        cveID: item.cveID,
        title: 'Plan the vendor/CISA-required remediation',
        instruction: item.requiredAction || 'Review the authoritative vendor advisory and define a remediation plan for the confirmed affected assets.',
        dueDate: item.dueDate,
        ownerApprovalRequired: true,
      },
      {
        id: item.cveID + ':verify',
        stageId: 'monitor',
        cveID: item.cveID,
        title: 'Verify remediation and monitor for recurrence',
        instruction: 'Record the fixed version/configuration, validation evidence, remaining exceptions, and a monitoring owner. Re-scan only the confirmed affected asset scope.',
        ransomwareContext: ransomwareKnown,
        ownerApprovalRequired: true,
      },
    ];
  });

  return {
    title: 'CISA KEV layered response draft — ' + evidence.map((item) => item.cveID).join(', '),
    status: 'draft_only',
    source: 'CISA Known Exploited Vulnerabilities Catalog',
    fetchedAtUtc: typeof fetchedAtUtc === 'string' ? fetchedAtUtc : null,
    evidence,
    tasks,
    notice: 'Global catalog evidence only. Validate asset exposure locally. Every action is a manual owner-approved task; nothing is executed.',
  };
}
