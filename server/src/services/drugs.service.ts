import { Appointment, ClinicNote, Drug, DrugForm, Patient, Prescription, Setting } from '../models';
import { ConflictError } from '../utils/errors';

const DEFAULT_CLINIC_NOTES: string[] = [
  'الإكثار من شرب الماء والسوائل (2.5 إلى 3 لتر يومياً) وعدم حبس البول',
  'تجنب الأملاح الزائدة، المخللات، الطماطم، المانجو، الفراولة، السبانخ، والشاي والقهوة والمياه الغازية',
  'الالتزام بموعد الدواء وشرب الفوار في نصف كوب ماء بانتظام',
  'تقليل شرب السوائل قبل النوم بساعتين وتفريغ المثانة جيداً قبل النوم',
  'مراجعة الطبيب فوراً في حالة ارتفاع درجة الحرارة أو احتباس البول أو مغص شديد غير مستجيب للعلاج',
  'Urine Analysis + Urine Culture & Sensitivity (C&S)',
  'KUB Ultrasound + Post-Void Residual Urine (PVR)',
  'Serum Creatinine, Urea, Uric Acid, CBC, Random Blood Sugar',
  'Total & Free PSA (تُجرى قبل فحص البروستاتا الشرجي أو القسطرة)',
  'Semen Analysis (بعد امتناع جنسي من 3 إلى 5 أيام)',
  'Non-Contrast CT KUB (CTUT) للكلى والحالب والمثانة بدون صبغة',
  'العناية بقسطرة البول والحفاظ على كيس البول أسفل مستوى المثانة دائماً',
];

const LEGACY_ENT_NOTES_TO_REMOVE: string[] = [
  'تجنب المأكولات الحارة- الدسمة- المياه الغازية- الحمضيات- القهوة- الزنجبيل- النعناع',
  'تجنب النوم بعد الطعام مباشرة (فاصل زمني 3 ساعات)',
  'متابعة التنفس أثناء النوم',
  'CBC, PT, PTT, INR, SGPT, Creat., Random bl sugar',
  'الراحة الصوتية التامة وتجنب التحدث بصوت مرتفع',
  'استنشاق بخار ماء دافئ وتجنب التيارات الهوائية المباشرة والأتربة',
  'عدم استخدام أعواد تنظيف الأذن أو إدخال الماء للأذن',
];

const LEGACY_ENT_DRUG_PATTERNS: RegExp[] = [
  /^otrivin/i,
  /^otocort/i,
  /^flixonase/i,
  /^bbc\b/i,
  /^congestal/i,
  /^tobrex/i,
  /^nasonex/i,
  /^avamys/i,
  /^betaserc/i,
  /^otal\b/i,
  /^viotic/i,
  /^nasacort/i,
  /^rhinocort/i,
  /^iliadin/i,
  /^waxol/i,
  /^ciprodex/i,
  /^sinupret/i,
  /^antinal/i,
];

const LEGACY_ENT_ONLY_FORM_NAMES: string[] = [
  'Ear Drops',
  'Ear Spray',
  'Nasal Drops',
  'Nasal Spray',
  'Nasal Gel',
  'Nasal Wash',
  'Eye Drops',
  'Eye Ointment',
  'Inhaler',
  'Nebulizer Solution',
  'Inhalation Solution',
  'Mouthwash',
  'Oral Spray',
  'Lozenges',
  'Gargle',
];

export const UROLOGY_STARTER_DRUGS: Array<{
  name: string;
  form: string;
  concentration: string;
  dose: string;
  frequency: string;
  duration: string;
  instructions: string;
}> = [
  { name: 'Tamsulin', form: 'Capsule', concentration: '0.4mg', dose: '1 كبسولة', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'بعد العشاء بنصف ساعة' },
  { name: 'Omnic Ocas', form: 'Tablet', concentration: '0.4mg', dose: 'قرص واحد', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'مساءً بعد الأكل' },
  { name: 'Xatral XL', form: 'Tablet', concentration: '10mg', dose: 'قرص واحد', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'بعد العشاء مباشرة' },
  { name: 'Urorec (Silodosin)', form: 'Capsule', concentration: '8mg', dose: '1 كبسولة', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'مع وجبة الطعام' },
  { name: 'Avodart', form: 'Capsule', concentration: '0.5mg', dose: '1 كبسولة', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'في نفس الموعد يومياً' },
  { name: 'Duodart', form: 'Capsule', concentration: '0.5mg/0.4mg', dose: '1 كبسولة', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'بعد الأكل بنصف ساعة' },
  { name: 'Prostacure', form: 'Capsule', concentration: '300mg', dose: '1 كبسولة', frequency: 'مرتين في اليوم', duration: 'لمدة شهر', instructions: 'بعد الأكل' },
  { name: 'Pepon Plus', form: 'Capsule', concentration: '', dose: '1 كبسولة', frequency: 'مرتين في اليوم', duration: 'لمدة شهر', instructions: 'بعد الأكل' },
  { name: 'Ciprobay', form: 'Tablet', concentration: '500mg', dose: 'قرص واحد', frequency: 'كل 12 ساعة', duration: 'لمدة 7 أيام', instructions: 'مع كوب ماء كامل' },
  { name: 'Tavanic', form: 'Tablet', concentration: '500mg', dose: 'قرص واحد', frequency: 'مرة واحدة في اليوم', duration: 'لمدة 7 أيام', instructions: 'مع الإكثار من شرب الماء' },
  { name: 'Monuril', form: 'Sachet', concentration: '3gm', dose: 'كيس واحد في نصف كوب ماء', frequency: 'مرة واحدة قبل النوم', duration: 'يوم واحد', instructions: 'بعد تفريغ المثانة على معدة فارغة' },
  { name: 'Uvamin Retard', form: 'Capsule', concentration: '100mg', dose: '1 كبسولة', frequency: 'كل 12 ساعة', duration: 'لمدة 7 أيام', instructions: 'وسط الأكل' },
  { name: 'Suprax', form: 'Capsule', concentration: '400mg', dose: '1 كبسولة', frequency: 'مرة واحدة في اليوم', duration: 'لمدة 7 أيام', instructions: 'بعد الأكل' },
  { name: 'Augmentin', form: 'Tablet', concentration: '1gm', dose: 'قرص واحد', frequency: 'كل 12 ساعة', duration: 'لمدة 7 أيام', instructions: 'بعد الأكل مباشرة' },
  { name: 'Rowatinex', form: 'Capsule', concentration: '', dose: '1 كبسولة', frequency: '3 مرات في اليوم', duration: 'لمدة أسبوعين', instructions: 'قبل الأكل بنصف ساعة مع الإكثار من الماء' },
  { name: 'Uricol', form: 'Sachet', concentration: '', dose: 'كيس واحد في نصف كوب ماء', frequency: '3 مرات في اليوم', duration: 'لمدة أسبوعين', instructions: 'قبل الأكل بنصف ساعة' },
  { name: 'Epimag', form: 'Sachet', concentration: '2.125gm', dose: 'كيس واحد في نصف كوب ماء', frequency: '3 مرات في اليوم', duration: 'لمدة أسبوعين', instructions: 'بعد الأكل' },
  { name: 'Proxamol', form: 'Sachet', concentration: '', dose: 'كيس واحد في نصف كوب ماء', frequency: '3 مرات في اليوم', duration: 'لمدة أسبوعين', instructions: 'فوار مذيب لأملاح الأوكسالات' },
  { name: 'Kelacolin', form: 'Sachet', concentration: '', dose: 'كيس واحد في نصف كوب ماء', frequency: '3 مرات في اليوم', duration: 'لمدة أسبوعين', instructions: 'قبل الأكل' },
  { name: 'Urinex', form: 'Capsule', concentration: '', dose: '1 كبسولة', frequency: '3 مرات في اليوم', duration: 'لمدة 10 أيام', instructions: 'قبل الأكل' },
  { name: 'Spasmocure', form: 'Tablet', concentration: '10mg', dose: 'قرص واحد', frequency: '3 مرات في اليوم', duration: 'لمدة 5 أيام', instructions: 'مضاد لتقلصات المسالك البولية' },
  { name: 'Cataflam', form: 'Tablet', concentration: '50mg', dose: 'قرص واحد', frequency: 'عند اللزوم', duration: 'لمدة 5 أيام', instructions: 'بعد الأكل عند المغص الكلوي' },
  { name: 'Voltaren', form: 'Ampoule', concentration: '75mg', dose: 'حقنة واحدة', frequency: 'عند اللزوم', duration: 'لمدة 3 أيام', instructions: 'حقنة عضل للمغص الكلوي الحاد' },
  { name: 'Voltaren', form: 'Suppository', concentration: '100mg', dose: 'لبوسة واحدة', frequency: 'عند اللزوم', duration: 'لمدة 5 أيام', instructions: 'مسكن للمغص الكلوي' },
  { name: 'Vesicare', form: 'Tablet', concentration: '5mg', dose: 'قرص واحد', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'للتحكم في نشاط المثانة' },
  { name: 'Betmiga', form: 'Tablet', concentration: '50mg', dose: 'قرص واحد', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'يُبلع كاملاً بدون مضغ' },
  { name: 'Detrusitol', form: 'Tablet', concentration: '2mg', dose: 'قرص واحد', frequency: 'مرتين في اليوم', duration: 'لمدة شهر', instructions: 'لعلاج فرط نشاط المثانة' },
  { name: 'Minirin Melt', form: 'ODT', concentration: '120mcg', dose: 'قرص واحد يذوب بالفم', frequency: 'مساءً قبل النوم', duration: 'لمدة شهر', instructions: 'تقليل شرب السوائل قبل النوم بساعة' },
  { name: 'Cialis', form: 'Tablet', concentration: '5mg', dose: 'قرص واحد', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'في نفس الموعد يومياً' },
  { name: 'Decongestyl', form: 'Suppository', concentration: '', dose: 'لبوسة واحدة', frequency: 'مساءً قبل النوم', duration: 'لمدة 10 أيام', instructions: 'لاحتقان والتهاب البروستاتا' },
  { name: 'L-Carnitine Plus', form: 'Tablet', concentration: '1000mg', dose: 'قرص واحد', frequency: 'مرتين في اليوم', duration: 'لمدة شهر', instructions: 'بعد الأكل' },
  { name: 'No-Uric (Allopurinol)', form: 'Tablet', concentration: '100mg', dose: 'قرص واحد', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'بعد الأكل مع شرب ماء كثير' },
  { name: 'Feburic', form: 'Tablet', concentration: '80mg', dose: 'قرص واحد', frequency: 'مرة واحدة في اليوم', duration: 'لمدة شهر', instructions: 'بعد الأكل يومياً' },
];

const DEFAULT_DRUG_FORMS: Array<{ name: string; nameAr: string; defaultDose: string; isCustom: boolean }> = [
  { name: 'Tablet', nameAr: 'أقراص', defaultDose: 'قرص واحد', isCustom: false },
  { name: 'ODT', nameAr: 'أقراص تذوب في الفم', defaultDose: 'قرص واحد يذوب بالفم', isCustom: false },
  { name: 'Capsule', nameAr: 'كبسولات', defaultDose: '1 كبسولة', isCustom: false },
  { name: 'Sachet', nameAr: 'أكياس فوار', defaultDose: 'كيس واحد في نصف كوب ماء', isCustom: false },
  { name: 'Effervescent Tablet', nameAr: 'أقراص فوارة', defaultDose: 'قرص فوار في نصف كوب ماء', isCustom: false },
  { name: 'Granules', nameAr: 'حبيبات فوارة', defaultDose: 'كيس واحد في نصف كوب ماء', isCustom: false },
  { name: 'Powder', nameAr: 'مسحوق', defaultDose: 'كيس واحد في نصف كوب ماء', isCustom: false },
  { name: 'Syrup', nameAr: 'شراب', defaultDose: '5 سم', isCustom: false },
  { name: 'Suspension', nameAr: 'معلق', defaultDose: '5 سم', isCustom: false },
  { name: 'Oral Drops', nameAr: 'نقط بالفم', defaultDose: '5 نقط بالفم', isCustom: false },
  { name: 'Oral Solution', nameAr: 'محلول فموي', defaultDose: '5 سم', isCustom: false },
  { name: 'Injection', nameAr: 'حقن', defaultDose: 'حقنة واحدة', isCustom: false },
  { name: 'Ampoule', nameAr: 'أمبول', defaultDose: 'حقنة واحدة', isCustom: false },
  { name: 'Vial', nameAr: 'فيال', defaultDose: 'حقنة واحدة', isCustom: false },
  { name: 'Suppository', nameAr: 'لبوس', defaultDose: 'لبوسة واحدة', isCustom: false },
  { name: 'Urethral Gel', nameAr: 'جل لمجرى البول', defaultDose: 'دهان جل موضعي بمجرى البول', isCustom: false },
  { name: 'Gel', nameAr: 'جل موضعي', defaultDose: 'دهان جل موضعي طبقة رقيقة على المكان المصاب', isCustom: false },
  { name: 'Cream', nameAr: 'كريم', defaultDose: 'دهان موضعي طبقة رقيقة صباحاً ومساءً', isCustom: false },
  { name: 'Ointment', nameAr: 'مرهم', defaultDose: 'دهان موضعي خفيف على المنطقة المصابة', isCustom: false },
  { name: 'Lotion', nameAr: 'لوشن', defaultDose: 'دهان لوشن موضعي مع التدليك الخفيف', isCustom: false },
  { name: 'Patch', nameAr: 'لصقات جلدية', defaultDose: 'لصقة واحدة موضعية تُغير يومياً', isCustom: false },
  { name: 'Chewable Tablet', nameAr: 'أقراص للمضغ', defaultDose: 'قرص للمضغ', isCustom: false },
  { name: 'Sublingual Tablet', nameAr: 'أقراص تحت اللسان', defaultDose: 'قرص تحت اللسان', isCustom: false },
];

export class DrugsService {
  private static catalogSetupPromise: Promise<void> | null = null;
  private static lastUsageRecalcAt = 0;
  private static usageRecalcInFlight: Promise<void> | null = null;
  private static readonly USAGE_RECALC_MIN_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

  private static normalizeDrugForm(form?: string | null): string {
    return (form || '').trim() || 'Tablet';
  }

  private static makeDrugKey(name?: string | null, form?: string | null): string {
    return `${(name || '').toLowerCase().trim()}::${this.normalizeDrugForm(form).toLowerCase()}`;
  }

  private static buildExactInsensitiveRegex(value: string): RegExp {
    const escaped = value.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`^${escaped}$`, 'i');
  }

  /**
   * تهيئة فهارس الأدوية لمرة واحدة:
   * 1. إزالة فهرس name_1 الفريد القديم للسماح بنفس الاسم بأشكال دوائية مختلفة (مثل Tablet و Nasal Spray).
   * 2. دمج أي سجلات قديمة متطابقة في (الاسم + الشكل الدوائي) وتوحيد الشكل الفارغ إلى Tablet.
   */
  static async ensureDrugCatalogSetup(): Promise<void> {
    if (!this.catalogSetupPromise) {
      this.catalogSetupPromise = (async () => {
        try {
          const indexes = await Drug.collection.indexes();
          if (indexes.some((idx) => idx.name === 'name_1')) {
            await Drug.collection.dropIndex('name_1');
          }
        } catch {
          // تجاهل إذا كان الجدول أو الفهرس غير موجود بعد
        }

        // توحيد الشكل الدوائي الفارغ ومعالجة التكرارات القديمة المتطابقة تماماً في الاسم والشكل
        const allDrugs = await Drug.find().sort({ updatedAt: -1, createdAt: 1 });
        const keptByKey = new Map<string, any>();
        const deleteIds: string[] = [];
        const updates: any[] = [];

        for (const d of allDrugs) {
          const normalizedForm = this.normalizeDrugForm(d.form);
          const key = this.makeDrugKey(d.name, normalizedForm);
          const existing = keptByKey.get(key);

          if (!existing) {
            keptByKey.set(key, d);
            if ((d.form || '').trim() !== normalizedForm) {
              updates.push({
                updateOne: {
                  filter: { _id: d._id },
                  update: { $set: { form: normalizedForm } },
                },
              });
            }
          } else {
            // الاحتفاظ بالأكثر اكتمالاً في البيانات (التركيز/الجرعة/الاسم بحروف واضحة) وحذف النسخة المكررة المتطابقة
            const mergeSet: Record<string, any> = {};
            if (!existing.concentration && d.concentration) mergeSet.concentration = d.concentration;
            if (!existing.dose && d.dose) mergeSet.dose = d.dose;
            if (!existing.frequency && d.frequency) mergeSet.frequency = d.frequency;
            if (!existing.duration && d.duration) mergeSet.duration = d.duration;
            if (!existing.instructions && d.instructions) mergeSet.instructions = d.instructions;
            if (Object.keys(mergeSet).length > 0) {
              Object.assign(existing, mergeSet);
              updates.push({
                updateOne: {
                  filter: { _id: existing._id },
                  update: { $set: mergeSet },
                },
              });
            }
            deleteIds.push(String(d._id));
          }
        }

        if (updates.length > 0) {
          await Drug.bulkWrite(updates);
        }
        if (deleteIds.length > 0) {
          await Drug.deleteMany({ _id: { $in: deleteIds } });
        }

        // ترحيل وتهيئة كتالوج المسالك البولية لمرة واحدة: حذف أدوية الأنف والأذن الموروثة وإضافة أدوية المسالك البولية
        await this.ensureUrologyDrugsSeeded();
      })().catch((err) => {
        this.catalogSetupPromise = null;
        throw err;
      });
    }
    return this.catalogSetupPromise;
  }

  /**
   * إزالة أدوية الأنف والأذن والحنجرة الموروثة وتعبئة قاموس أدوية المسالك البولية لمرة واحدة
   */
  static async ensureUrologyDrugsSeeded(): Promise<void> {
    const migrationFlag = await Setting.findById('urology_catalog_migrated_v1');
    if (migrationFlag) return;

    await Drug.deleteMany({
      $or: LEGACY_ENT_DRUG_PATTERNS.map((rx) => ({ name: rx })),
    });

    await DrugForm.deleteMany({
      isCustom: false,
      name: { $in: LEGACY_ENT_ONLY_FORM_NAMES },
    });

    for (const d of UROLOGY_STARTER_DRUGS) {
      await Drug.findOneAndUpdate(
        {
          name: this.buildExactInsensitiveRegex(d.name),
          form: this.buildExactInsensitiveRegex(d.form),
        },
        {
          $setOnInsert: {
            name: d.name,
            form: d.form,
            concentration: d.concentration,
            dose: d.dose,
            frequency: d.frequency,
            duration: d.duration,
            instructions: d.instructions,
            usageCount: 0,
            isActive: true,
          },
        },
        { upsert: true },
      );
    }

    await Setting.findByIdAndUpdate(
      'urology_catalog_migrated_v1',
      { $set: { value: 'true' } },
      { upsert: true },
    );
  }

  /**
   * تجميع مرات الصرف الحقيقية لكل دواء بحسب (الاسم + الشكل الدوائي)
   * مع استبعاد المرضى المحذوفين، المواعيد الملغاة، ونسخ الحفظ التلقائي المكررة لنفس الزيارة.
   */
  private static async aggregateRealDispensedCounts(dateRange?: {
    from?: Date | null;
    to?: Date | null;
  }) {
    const [deletedPatients, invalidAppointments] = await Promise.all([
      Patient.find({ deletedAt: { $ne: null } }).select('_id').lean(),
      Appointment.find({
        $or: [{ status: 'CANCELLED' }, { deletedAt: { $ne: null } }],
      })
        .select('_id')
        .lean(),
    ]);

    const deletedPatientIds = deletedPatients.map((p: any) => String(p._id));
    const invalidApptIds = invalidAppointments.map((a: any) => String(a._id));

    const match: any = {};
    if (deletedPatientIds.length > 0) {
      match.patientId = { $nin: deletedPatientIds };
    }
    if (invalidApptIds.length > 0) {
      match.appointmentId = { $nin: invalidApptIds };
    }

    const pipeline: any[] = [];
    if (Object.keys(match).length > 0) {
      pipeline.push({ $match: match });
    }
    if (dateRange?.from || dateRange?.to) {
      const exprAnd: any[] = [];
      if (dateRange.from) {
        exprAnd.push({ $gte: [{ $toDate: '$createdAt' }, dateRange.from] });
      }
      if (dateRange.to) {
        exprAnd.push({ $lte: [{ $toDate: '$createdAt' }, dateRange.to] });
      }
      if (exprAnd.length > 0) {
        pipeline.push({ $match: { $expr: { $and: exprAnd } } });
      }
    }

    const [result] = await Prescription.aggregate([
      ...pipeline,
      { $sort: { versionNumber: -1, createdAt: -1 } },
      {
        $group: {
          _id: { $ifNull: ['$visitId', '$_id'] },
          items: { $first: '$items' },
          createdAt: { $first: '$createdAt' },
        },
      },
      { $unwind: '$items' },
      {
        $project: {
          visitKey: '$_id',
          createdAt: '$createdAt',
          name: { $trim: { input: { $ifNull: ['$items.drugName', ''] } } },
          drugKey: { $toLower: { $trim: { input: { $ifNull: ['$items.drugName', ''] } } } },
          form: {
            $let: {
              vars: { f: { $trim: { input: { $ifNull: ['$items.form', ''] } } } },
              in: { $cond: [{ $eq: ['$$f', ''] }, 'Tablet', '$$f'] },
            },
          },
          concentration: { $trim: { input: { $ifNull: ['$items.concentration', ''] } } },
        },
      },
      { $match: { drugKey: { $ne: '' } } },
      {
        $addFields: {
          formKey: { $toLower: '$form' },
        },
      },
      {
        $group: {
          _id: { visitKey: '$visitKey', drugKey: '$drugKey', formKey: '$formKey' },
          name: { $first: '$name' },
          form: { $first: '$form' },
          concentration: { $first: '$concentration' },
          createdAt: { $first: '$createdAt' },
        },
      },
      {
        $facet: {
          byDrugForm: [
            {
              $group: {
                _id: { drugKey: '$_id.drugKey', formKey: '$_id.formKey' },
                name: { $first: '$name' },
                form: { $first: '$form' },
                concentration: { $first: '$concentration' },
                count: { $sum: 1 },
                lastPrescribed: { $max: '$createdAt' },
              },
            },
            { $sort: { count: -1, name: 1 } },
          ],
          distinctVisits: [
            { $group: { _id: '$_id.visitKey' } },
            { $count: 'total' },
          ],
        },
      },
    ]).option({ allowDiskUse: true });

    return {
      byDrugForm: result?.byDrugForm || [],
      totalDistinctPrescriptions: result?.distinctVisits?.[0]?.total || 0,
    };
  }

  /**
   * إعادة حساب عدد مرات الصرف الحقيقي لكل دواء بناءً على أحدث نسخة روشتة لكل زيارة فقط
   * وحسب (اسم الدواء + الشكل الدوائي) دون تضخم من الحفظ التلقائي أو خلط الأشكال الدوائية.
   * مزود بآلية حماية (Throttle + Dedup) لمنع إبطاء قاعدة البيانات عند تراكم مئات الآلاف من الروشتات.
   */
  static async recalculateAllUsageCounts(force = false): Promise<void> {
    if (
      !force &&
      this.lastUsageRecalcAt > 0 &&
      Date.now() - this.lastUsageRecalcAt < this.USAGE_RECALC_MIN_INTERVAL_MS
    ) {
      return;
    }

    if (this.usageRecalcInFlight) {
      return this.usageRecalcInFlight;
    }

    this.usageRecalcInFlight = (async () => {
      await this.ensureDrugCatalogSetup();
      const { byDrugForm } = await this.aggregateRealDispensedCounts();

      const realCountMap = new Map<string, number>();
      for (const row of byDrugForm) {
        if (row?._id?.drugKey) {
          const key = `${String(row._id.drugKey).toLowerCase().trim()}::${String(row._id.formKey || 'tablet').toLowerCase().trim()}`;
          realCountMap.set(key, row.count || 0);
        }
      }

      const allDrugs = await Drug.find().select('_id name form usageCount').lean();
      const ops: any[] = [];
      for (const d of allDrugs) {
        const key = this.makeDrugKey(d.name, d.form);
        const targetCount = realCountMap.get(key) ?? 0;
        if ((d.usageCount || 0) !== targetCount) {
          ops.push({
            updateOne: {
              filter: { _id: d._id },
              update: { $set: { usageCount: targetCount } },
            },
          });
        }
      }

      if (ops.length > 0) {
        await Drug.bulkWrite(ops);
      }

      this.lastUsageRecalcAt = Date.now();
    })().finally(() => {
      this.usageRecalcInFlight = null;
    });

    return this.usageRecalcInFlight;
  }

  static async searchDrugs(query = '', limit = 5000) {
    await this.ensureDrugCatalogSetup();
    const filter: any = { isActive: true };

    if (query.trim()) {
      const tokens = query.trim().split(/\s+/).filter(Boolean);
      const buildTokenOr = (tok: string) => {
        const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const flexible = escaped
          .replace(/[اأإآ]/g, '[اأإآ]')
          .replace(/[هة]/g, '[هة]')
          .replace(/[يى]/g, '[يى]')
          .replace(/(\d)(mg|gm|g|ml|mcg|iu|%)/gi, '$1\\s*$2');
        const rx = new RegExp(flexible, 'i');
        return [
          { name: rx },
          { concentration: rx },
          { form: rx },
          { dose: rx },
          { instructions: rx },
        ];
      };
      if (tokens.length === 1) {
        filter.$or = buildTokenOr(tokens[0]);
      } else if (tokens.length > 1) {
        filter.$and = tokens.map((tok) => ({ $or: buildTokenOr(tok) }));
      }
    }

    const drugs = await Drug.find(filter)
      .sort({ usageCount: -1, name: 1 })
      .limit(limit);

    return drugs.map((d) => ({
      id: d.id,
      name: d.name,
      form: d.form || 'Tablet',
      concentration: d.concentration || '',
      dose: d.dose || '',
      frequency: d.frequency || '',
      duration: d.duration || '',
      instructions: d.instructions || '',
      usageCount: d.usageCount || 0,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    }));
  }

  static async deleteDrug(id: string) {
    await Drug.findByIdAndDelete(id);
    return { success: true };
  }

  static async saveDrug(dto: {
    name: string;
    form?: string;
    concentration?: string;
    dose?: string;
    frequency?: string;
    duration?: string;
    instructions?: string;
    incrementUsage?: boolean;
  }) {
    await this.ensureDrugCatalogSetup();
    const name = dto.name.trim();
    if (!name) return null;

    const form = this.normalizeDrugForm(dto.form);
    const updateOps: any = {
      $setOnInsert: { name, usageCount: 0 },
      $set: {
        isActive: true,
        form,
        concentration: dto.concentration || '',
        dose: dto.dose || '',
        frequency: dto.frequency || '',
        duration: dto.duration || '',
        instructions: dto.instructions || '',
      },
    };

    const drug = await Drug.findOneAndUpdate(
      {
        name: this.buildExactInsensitiveRegex(name),
        form: this.buildExactInsensitiveRegex(form),
      },
      updateOps,
      { upsert: true, new: true }
    );

    void this.recalculateAllUsageCounts(false).catch(() => {});
    return drug.toJSON();
  }

  static async updateDrug(
    id: string,
    dto: {
      name?: string;
      form?: string;
      concentration?: string;
      dose?: string;
      frequency?: string;
      duration?: string;
      instructions?: string;
    }
  ) {
    await this.ensureDrugCatalogSetup();
    const existing = await Drug.findById(id);
    if (!existing) return null;

    const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
    const nextForm = dto.form !== undefined ? this.normalizeDrugForm(dto.form) : this.normalizeDrugForm(existing.form);

    const duplicate = await Drug.findOne({
      _id: { $ne: id },
      name: this.buildExactInsensitiveRegex(nextName),
      form: this.buildExactInsensitiveRegex(nextForm),
    }).lean();

    if (duplicate) {
      throw new ConflictError('يوجد دواء مسجل مسبقاً بنفس الاسم والشكل الدوائي');
    }

    const updateData: any = {};
    if (dto.name !== undefined) updateData.name = nextName;
    if (dto.form !== undefined) updateData.form = nextForm;
    if (dto.concentration !== undefined) updateData.concentration = dto.concentration;
    if (dto.dose !== undefined) updateData.dose = dto.dose;
    if (dto.frequency !== undefined) updateData.frequency = dto.frequency;
    if (dto.duration !== undefined) updateData.duration = dto.duration;
    if (dto.instructions !== undefined) updateData.instructions = dto.instructions;

    const updated = await Drug.findByIdAndUpdate(id, { $set: updateData }, { new: true });
    if (!updated) return null;

    void this.recalculateAllUsageCounts(false).catch(() => {});
    return updated.toJSON();
  }

  static async getDrugAnalytics(query: {
    period?: 'month' | '6months' | '1year' | 'custom';
    startDate?: string;
    endDate?: string;
  }) {
    await this.ensureDrugCatalogSetup();
    const now = new Date();
    let from: Date | null = null;
    let to: Date = now;

    if (query.startDate && query.endDate) {
      from = new Date(query.startDate + 'T00:00:00.000Z');
      to = new Date(query.endDate + 'T23:59:59.999Z');
    } else if (query.period === '6months') {
      from = new Date();
      from.setMonth(from.getMonth() - 6);
    } else if (query.period === '1year') {
      from = new Date();
      from.setFullYear(from.getFullYear() - 1);
    } else {
      // Default: last 30 days / month
      from = new Date();
      from.setMonth(from.getMonth() - 1);
    }

    // تجميع الأدوية الأكثر وصفاً من أحدث نسخة روشتة لكل زيارة فعلية في هذه الفترة حسب (الاسم + الشكل الدوائي)
    const { byDrugForm, totalDistinctPrescriptions } = await this.aggregateRealDispensedCounts(
      from ? { from, to } : undefined
    );
    const items = byDrugForm.slice(0, 50).map((a: any) => ({
      name: a.name,
      form: a.form || 'Tablet',
      concentration: a.concentration || '',
      count: a.count || 0,
      lastPrescribed: a.lastPrescribed,
    }));

    const totalItemsPrescribed = byDrugForm.reduce(
      (sum: number, item: any) => sum + (item.count || 0),
      0
    );

    return {
      period: query.period || 'month',
      from: from?.toISOString(),
      to: to.toISOString(),
      totalPrescriptions: totalDistinctPrescriptions,
      totalItemsPrescribed,
      items,
    };
  }

  static async getForms() {
    await this.ensureUrologyDrugsSeeded();
    const count = await DrugForm.countDocuments();
    if (count === 0) {
      try {
        await DrugForm.insertMany(DEFAULT_DRUG_FORMS, { ordered: false });
      } catch {
        // ignore duplicate seed errors
      }
    } else {
      for (const def of DEFAULT_DRUG_FORMS) {
        await DrugForm.findOneAndUpdate(
          { name: def.name },
          { $setOnInsert: def },
          { upsert: true },
        ).catch(() => {});
      }
    }
    // توحيد الصيغ الافتراضية القديمة لـ 10 سم أو ملعقة صغيرة للأنواع السائلة لتكون متغيرة بالسم
    await DrugForm.updateMany(
      { isCustom: false, defaultDose: { $in: ['10 سم بالفم', '5 سم (ملعقة صغيرة)'] } },
      { $set: { defaultDose: '5 سم' } }
    );
    const customForms = await DrugForm.find().sort({ isCustom: -1, createdAt: 1 });
    return customForms.map((f) => ({
      id: f.id,
      name: f.name,
      nameAr: f.nameAr,
      defaultDose: f.defaultDose || '',
      defaultInstructions: f.defaultInstructions || '',
      isCustom: Boolean(f.isCustom),
    }));
  }

  static async saveForm(dto: {
    name: string;
    nameAr: string;
    defaultDose?: string;
    defaultInstructions?: string;
  }) {
    const name = dto.name.trim();
    const nameAr = dto.nameAr.trim();

    const form = await DrugForm.findOneAndUpdate(
      { name },
      {
        $set: {
          name,
          nameAr,
          defaultDose: dto.defaultDose || '',
          defaultInstructions: dto.defaultInstructions || '',
          isCustom: true,
        },
      },
      { upsert: true, new: true }
    );

    return {
      id: form.id,
      name: form.name,
      nameAr: form.nameAr,
      defaultDose: form.defaultDose || '',
      defaultInstructions: form.defaultInstructions || '',
      isCustom: Boolean(form.isCustom),
    };
  }

  static async updateForm(
    id: string,
    dto: {
      name?: string;
      nameAr?: string;
      defaultDose?: string;
      defaultInstructions?: string;
    }
  ) {
    const existing = await DrugForm.findById(id);
    if (!existing) return null;

    const updateData: any = {};
    if (dto.name !== undefined) updateData.name = dto.name.trim();
    if (dto.nameAr !== undefined) updateData.nameAr = dto.nameAr.trim();
    if (dto.defaultDose !== undefined) updateData.defaultDose = dto.defaultDose.trim();
    if (dto.defaultInstructions !== undefined) updateData.defaultInstructions = dto.defaultInstructions.trim();

    const form = await DrugForm.findByIdAndUpdate(id, { $set: updateData }, { new: true });
    if (!form) return null;

    // إذا تم تعديل اسم الشكل الدوائي، نحدّث جميع الأدوية المرتبطة بالاسم القديم تلقائياً
    if (updateData.name && existing.name && updateData.name !== existing.name) {
      await Drug.updateMany(
        { form: existing.name },
        { $set: { form: updateData.name } }
      );
    }

    return {
      id: form.id,
      name: form.name,
      nameAr: form.nameAr,
      defaultDose: form.defaultDose || '',
      defaultInstructions: form.defaultInstructions || '',
      isCustom: Boolean(form.isCustom),
    };
  }

  static async deleteForm(id: string) {
    await DrugForm.findByIdAndDelete(id);
    return { success: true };
  }

  private static async seedDefaultNotesIfNeeded() {
    const urologyNotesFlag = await Setting.findById('urology_clinic_notes_v1');
    if (!urologyNotesFlag) {
      await ClinicNote.deleteMany({ text: { $in: LEGACY_ENT_NOTES_TO_REMOVE } });
      for (let idx = 0; idx < DEFAULT_CLINIC_NOTES.length; idx++) {
        const text = DEFAULT_CLINIC_NOTES[idx];
        const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        await ClinicNote.findOneAndUpdate(
          { text: { $regex: `^${escaped}$`, $options: 'i' } },
          {
            $setOnInsert: {
              text,
              usageCount: DEFAULT_CLINIC_NOTES.length - idx,
              isActive: true,
            },
          },
          { upsert: true },
        ).catch(() => {});
      }
      await Setting.findByIdAndUpdate(
        'urology_clinic_notes_v1',
        { $set: { value: 'true' } },
        { upsert: true }
      );
      return;
    }

    const existingCount = await ClinicNote.countDocuments();
    if (existingCount > 0) return;

    const alreadySeeded = await Setting.findById('clinic_notes_seeded_v1');
    if (alreadySeeded) return;

    try {
      await ClinicNote.insertMany(
        DEFAULT_CLINIC_NOTES.map((text, idx) => ({
          text,
          usageCount: DEFAULT_CLINIC_NOTES.length - idx,
          isActive: true,
        })),
        { ordered: false }
      );
    } catch {
      // ignore duplicate seed errors
    }

    await Setting.findByIdAndUpdate(
      'clinic_notes_seeded_v1',
      { $set: { value: 'true' } },
      { upsert: true }
    );
  }

  static async searchNotes(query = '', limit = 500) {
    await DrugsService.seedDefaultNotesIfNeeded();

    const filter: any = { isActive: true };
    if (query.trim()) {
      const tokens = query.trim().split(/\s+/).filter(Boolean);
      const buildTokenRegex = (tok: string) => {
        const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const flexible = escaped
          .replace(/[اأإآ]/g, '[اأإآ]')
          .replace(/[هة]/g, '[هة]')
          .replace(/[يى]/g, '[يى]');
        return { text: new RegExp(flexible, 'i') };
      };
      if (tokens.length === 1) {
        Object.assign(filter, buildTokenRegex(tokens[0]));
      } else if (tokens.length > 1) {
        filter.$and = tokens.map((tok) => buildTokenRegex(tok));
      }
    }

    const notes = await ClinicNote.find(filter)
      .sort({ usageCount: -1, updatedAt: -1, text: 1 })
      .limit(limit);

    return notes.map((n) => ({
      id: n.id,
      text: n.text,
      usageCount: n.usageCount || 0,
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    }));
  }

  static async saveNote(dto: { text: string; incrementUsage?: boolean }) {
    const cleaned = String(dto?.text || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (cleaned.length < 2) return null;

    const escaped = cleaned.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const existing = await ClinicNote.findOne({
      text: { $regex: `^${escaped}$`, $options: 'i' },
    });

    if (existing) {
      existing.isActive = true;
      if (dto.incrementUsage) {
        existing.usageCount = (existing.usageCount || 0) + 1;
      }
      await existing.save();
      return {
        id: existing.id,
        text: existing.text,
        usageCount: existing.usageCount || 0,
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
      };
    }

    const created = await ClinicNote.create({
      text: cleaned,
      usageCount: 1,
      isActive: true,
    });

    return {
      id: created.id,
      text: created.text,
      usageCount: created.usageCount || 1,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
    };
  }

  static async updateNote(id: string, dto: { text?: string }) {
    const cleaned = String(dto?.text || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (cleaned.length < 2) return null;

    const updated = await ClinicNote.findByIdAndUpdate(
      id,
      { $set: { text: cleaned, isActive: true } },
      { new: true }
    );
    return updated
      ? {
          id: updated.id,
          text: updated.text,
          usageCount: updated.usageCount || 0,
          createdAt: updated.createdAt,
          updatedAt: updated.updatedAt,
        }
      : null;
  }

  static async deleteNote(id: string) {
    await ClinicNote.findByIdAndDelete(id);
    return { success: true };
  }
}
