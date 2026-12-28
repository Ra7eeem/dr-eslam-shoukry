import { v4 as uuidv4 } from 'uuid';
import { ClinicalTerm, ClinicalTermCategory, Setting } from '../models';
import { BadRequestError } from '../utils/errors';

export type CustomExamSectionKey = 'kub' | 'prostate' | 'scrotum';

export interface CustomExamFieldDef {
  id: string;
  section: CustomExamSectionKey;
  label: string;
  fieldType: 'input' | 'textarea';
}

const CLINICAL_TERMS_SEEDED_KEY = 'urology_clinical_terms_seeded_v1';
const CUSTOM_FIELDS_SETTING_KEY = 'urology_permanent_custom_fields_v1';

const STARTER_TERMS: Record<ClinicalTermCategory, string[]> = {
  complaint: [
    'Rt Renal Colic',
    'Lt Renal Colic',
    'Dysuria / Burning',
    'Frequency & Urgency',
    'Nocturia',
    'Weak Stream (LUTS)',
    'Hematuria',
    'Urethral Discharge',
    'Scrotal Pain / Swelling',
    'ED / Premature Ejaculation',
    'Male Infertility',
    'Urinary Incontinence',
    'Nocturnal Enuresis',
    'Acute Urinary Retention',
  ],
  hpi: [
    'Acute onset',
    'Gradual / Chronic',
    'Fever & Chills',
    'Nausea / Vomiting',
    'Passing gravel / stones',
    'With blood clots',
    'Post-void dribbling',
    'Foley catheter in situ',
    'DJ stent in situ',
  ],
  investigation: [
    'Urine Analysis',
    'Urine C&S',
    'KUB Ultrasound',
    'CT KUB (CTUT) Non-Contrast',
    'CT Urography',
    'S. Creatinine & Urea',
    'Total & Free PSA',
    'S. Uric Acid',
    'Semen Analysis',
    'Uroflowmetry',
    'CBC & Coagulation',
    'FSH, LH, Testosterone, Prolactin',
  ],
};

function normalizeTerm(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const VALID_CATEGORIES = new Set<ClinicalTermCategory>(['complaint', 'hpi', 'investigation']);
const VALID_SECTIONS = new Set<CustomExamSectionKey>(['kub', 'prostate', 'scrotum']);

export class ClinicalTermsService {
  private static seededChecked = false;

  static async ensureSeeded(): Promise<void> {
    if (this.seededChecked) return;
    const marker = await Setting.findById(CLINICAL_TERMS_SEEDED_KEY).lean();
    if (marker) {
      this.seededChecked = true;
      return;
    }

    const existingCount = await ClinicalTerm.countDocuments();
    if (existingCount === 0) {
      const bulkDocs: any[] = [];
      for (const category of ['complaint', 'hpi', 'investigation'] as ClinicalTermCategory[]) {
        for (const text of STARTER_TERMS[category]) {
          const clean = normalizeTerm(text);
          if (!clean) continue;
          bulkDocs.push({
            _id: uuidv4(),
            category,
            text: clean,
            normalizedText: clean.toLowerCase(),
            usageCount: 0,
            lastUsedAt: new Date(0),
            isActive: true,
          });
        }
      }
      if (bulkDocs.length > 0) {
        await ClinicalTerm.insertMany(bulkDocs, { ordered: false }).catch(() => {});
      }
    }

    await Setting.findByIdAndUpdate(
      CLINICAL_TERMS_SEEDED_KEY,
      { _id: CLINICAL_TERMS_SEEDED_KEY, value: 'true' },
      { upsert: true },
    );
    this.seededChecked = true;
  }

  static async listTerms(params: {
    category: ClinicalTermCategory;
    q?: string;
    limit?: number;
  }) {
    const { category, q = '', limit = 100 } = params;
    if (!VALID_CATEGORIES.has(category)) {
      throw new BadRequestError('Invalid clinical term category');
    }

    await this.ensureSeeded();

    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
    const docs = await ClinicalTerm.find({ category, isActive: true })
      .sort({ usageCount: -1, lastUsedAt: -1, text: 1 })
      .lean();

    const cleanQuery = normalizeTerm(q).toLowerCase();
    if (!cleanQuery) {
      return docs.slice(0, safeLimit).map((d: any) => ({
        id: d._id,
        category: d.category,
        text: d.text,
        usageCount: Number(d.usageCount || 0),
        lastUsedAt: d.lastUsedAt,
      }));
    }

    const wordRegex = new RegExp(`(?:^|[\\s/(&,\\-])${escapeRegExp(cleanQuery)}`, 'i');
    const ranked = docs
      .map((d: any) => {
        const norm = String(d.normalizedText || d.text || '').toLowerCase();
        let rank = -1;
        if (norm.startsWith(cleanQuery)) rank = 0;
        else if (wordRegex.test(norm)) rank = 1;
        else if (norm.includes(cleanQuery)) rank = 2;
        return { doc: d, rank };
      })
      .filter((x) => x.rank >= 0)
      .sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        const countDiff = Number(b.doc.usageCount || 0) - Number(a.doc.usageCount || 0);
        if (countDiff !== 0) return countDiff;
        const timeA = a.doc.lastUsedAt ? new Date(a.doc.lastUsedAt).getTime() : 0;
        const timeB = b.doc.lastUsedAt ? new Date(b.doc.lastUsedAt).getTime() : 0;
        if (timeA !== timeB) return timeB - timeA;
        return String(a.doc.text || '').localeCompare(String(b.doc.text || ''));
      });

    return ranked.slice(0, safeLimit).map(({ doc }) => ({
      id: doc._id,
      category: doc.category,
      text: doc.text,
      usageCount: Number(doc.usageCount || 0),
      lastUsedAt: doc.lastUsedAt,
    }));
  }

  static async recordTerms(params: {
    category: ClinicalTermCategory;
    texts: string | string[];
  }) {
    const { category, texts } = params;
    if (!VALID_CATEGORIES.has(category)) {
      throw new BadRequestError('Invalid clinical term category');
    }

    await this.ensureSeeded();

    const rawList = Array.isArray(texts) ? texts : [texts];
    const uniqueNormalized = new Map<string, string>();

    for (const rawItem of rawList) {
      if (typeof rawItem !== 'string') continue;
      const pieces =
        category === 'investigation'
          ? rawItem.split(/[\r\n]+/)
          : rawItem.split(/[\r\n•]+/);

      for (const piece of pieces) {
        const clean = normalizeTerm(piece);
        if (clean.length < 2) continue;
        const norm = clean.toLowerCase();
        if (!uniqueNormalized.has(norm)) {
          uniqueNormalized.set(norm, clean);
        }
      }
    }

    if (uniqueNormalized.size === 0) {
      return [];
    }

    const now = new Date();
    const saved: any[] = [];
    for (const [normalizedText, text] of uniqueNormalized.entries()) {
      const doc = await ClinicalTerm.findOneAndUpdate(
        { category, normalizedText },
        {
          $setOnInsert: { _id: uuidv4() },
          $set: {
            category,
            text,
            normalizedText,
            isActive: true,
            lastUsedAt: now,
          },
          $inc: { usageCount: 1 },
        },
        { upsert: true, returnDocument: 'after' },
      );
      if (doc) saved.push(doc.toJSON());
    }

    return saved;
  }

  static async deleteTerm(id: string): Promise<void> {
    await ClinicalTerm.deleteOne({ _id: id });
  }

  static async getCustomFields(): Promise<CustomExamFieldDef[]> {
    const doc = await Setting.findById(CUSTOM_FIELDS_SETTING_KEY).lean();
    if (!doc?.value) return [];
    try {
      const parsed = JSON.parse(doc.value);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item: any) =>
          item &&
          typeof item.id === 'string' &&
          VALID_SECTIONS.has(item.section) &&
          typeof item.label === 'string' &&
          item.label.trim().length > 0 &&
          (item.fieldType === 'input' || item.fieldType === 'textarea'),
      );
    } catch {
      return [];
    }
  }

  static async addCustomField(input: {
    section: CustomExamSectionKey;
    label: string;
    fieldType: 'input' | 'textarea';
  }): Promise<CustomExamFieldDef[]> {
    const section = input.section;
    const label = normalizeTerm(input.label);
    const fieldType = input.fieldType === 'textarea' ? 'textarea' : 'input';

    if (!VALID_SECTIONS.has(section)) {
      throw new BadRequestError('Invalid examination section');
    }
    if (!label) {
      throw new BadRequestError('Field label is required');
    }

    const current = await this.getCustomFields();
    const newField: CustomExamFieldDef = {
      id: `cf_${section}_${uuidv4().slice(0, 8)}`,
      section,
      label,
      fieldType,
    };
    const next = [...current, newField];

    await Setting.findByIdAndUpdate(
      CUSTOM_FIELDS_SETTING_KEY,
      { _id: CUSTOM_FIELDS_SETTING_KEY, value: JSON.stringify(next) },
      { upsert: true, returnDocument: 'after' },
    );

    return next;
  }

  static async deleteCustomField(id: string): Promise<CustomExamFieldDef[]> {
    const current = await this.getCustomFields();
    const next = current.filter((f) => f.id !== id);
    await Setting.findByIdAndUpdate(
      CUSTOM_FIELDS_SETTING_KEY,
      { _id: CUSTOM_FIELDS_SETTING_KEY, value: JSON.stringify(next) },
      { upsert: true, returnDocument: 'after' },
    );
    return next;
  }
}
