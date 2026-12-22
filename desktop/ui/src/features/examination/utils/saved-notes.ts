import { emitClinicSyncEvent, normalizeSearchText } from '@/shared/utils/search.utils';

export interface SavedClinicNoteItem {
  id?: string;
  text: string;
  usageCount?: number;
}

export const DEFAULT_CLINIC_NOTES: string[] = [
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

const LEGACY_ENT_NOTE_NORMS = new Set(
  [
    'تجنب المأكولات الحارة- الدسمة- المياه الغازية- الحمضيات- القهوة- الزنجبيل- النعناع',
    'تجنب النوم بعد الطعام مباشرة (فاصل زمني 3 ساعات)',
    'متابعة التنفس أثناء النوم',
    'CBC, PT, PTT, INR, SGPT, Creat., Random bl sugar',
    'الراحة الصوتية التامة وتجنب التحدث بصوت مرتفع',
    'استنشاق بخار ماء دافئ وتجنب التيارات الهوائية المباشرة والأتربة',
    'عدم استخدام أعواد تنظيف الأذن أو إدخال الماء للأذن',
  ].map((s) => normalizeSearchText(s))
);

const NOTES_CACHE_KEY = 'clinic_saved_notes_cache_v2';
const NOTES_LEGACY_CACHE_KEY = 'clinic_saved_notes_cache_v1';
const NOTES_DELETED_KEY = 'clinic_deleted_notes_cache_v1';
const NOTES_SEEDED_KEY = 'clinic_notes_urology_seeded_v1';

export function normalizeClinicNoteText(text?: string | null): string {
  return String(text || '')
    .trim()
    .replace(/\s+/g, ' ');
}

function readDeletedNorms(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(NOTES_DELETED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.map((x) => normalizeSearchText(String(x))).filter(Boolean));
    }
  } catch {}
  return new Set();
}

function writeDeletedNorms(norms: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NOTES_DELETED_KEY, JSON.stringify(Array.from(norms)));
  } catch {}
}

function writeNotesCache(notes: SavedClinicNoteItem[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NOTES_CACHE_KEY, JSON.stringify(notes));
  } catch {}
}

/**
 * Loads saved notes immediately from localStorage cache (seeding starter Urology defaults once
 * and migrating away from legacy ENT defaults while keeping any custom doctor notes).
 */
export function loadCachedClinicNotesSync(): SavedClinicNoteItem[] {
  if (typeof window === 'undefined') {
    return DEFAULT_CLINIC_NOTES.map((text, idx) => ({
      id: `default-${idx}`,
      text,
      usageCount: DEFAULT_CLINIC_NOTES.length - idx,
    }));
  }

  const deleted = readDeletedNorms();

  try {
    const raw = localStorage.getItem(NOTES_CACHE_KEY);
    const seeded = localStorage.getItem(NOTES_SEEDED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned: SavedClinicNoteItem[] = parsed
          .filter((n) => n && typeof n.text === 'string' && n.text.trim().length > 0)
          .filter((n) => !deleted.has(normalizeSearchText(n.text)))
          .map((n) => ({
            id: n.id,
            text: n.text,
            usageCount: Number(n.usageCount || 0),
          }));
        if (cleaned.length > 0 || seeded) {
          return cleaned;
        }
      }
    }

    // Preserve user-written custom notes from legacy v1 cache while removing ENT defaults
    let preservedCustom: SavedClinicNoteItem[] = [];
    const legacyRaw = localStorage.getItem(NOTES_LEGACY_CACHE_KEY);
    if (legacyRaw) {
      try {
        const legacyParsed = JSON.parse(legacyRaw);
        if (Array.isArray(legacyParsed)) {
          preservedCustom = legacyParsed
            .filter(
              (n) =>
                n &&
                typeof n.text === 'string' &&
                n.text.trim().length > 0 &&
                !LEGACY_ENT_NOTE_NORMS.has(normalizeSearchText(n.text)) &&
                !deleted.has(normalizeSearchText(n.text))
            )
            .map((n) => ({
              id: n.id,
              text: n.text,
              usageCount: Number(n.usageCount || 1),
            }));
        }
      } catch {}
    }

    const existingNorms = new Set(preservedCustom.map((n) => normalizeSearchText(n.text)));
    const defaults = DEFAULT_CLINIC_NOTES
      .filter((text) => !deleted.has(normalizeSearchText(text)) && !existingNorms.has(normalizeSearchText(text)))
      .map((text, idx) => ({
        id: `local-default-${idx}`,
        text,
        usageCount: DEFAULT_CLINIC_NOTES.length - idx,
      }));
    const merged = [...preservedCustom, ...defaults];
    localStorage.setItem(NOTES_SEEDED_KEY, '1');
    writeNotesCache(merged);
    return merged;
  } catch {
    return DEFAULT_CLINIC_NOTES.map((text, idx) => ({
      id: `local-default-${idx}`,
      text,
      usageCount: DEFAULT_CLINIC_NOTES.length - idx,
    }));
  }
}

function upsertNoteIntoLocalCache(note: SavedClinicNoteItem): SavedClinicNoteItem[] {
  const cleanText = normalizeClinicNoteText(note.text);
  const norm = normalizeSearchText(cleanText);
  if (!norm) return loadCachedClinicNotesSync();

  const deleted = readDeletedNorms();
  if (deleted.has(norm)) {
    deleted.delete(norm);
    writeDeletedNorms(deleted);
  }

  const current = loadCachedClinicNotesSync();
  const idx = current.findIndex((item) => normalizeSearchText(item.text) === norm);
  let next: SavedClinicNoteItem[];
  if (idx >= 0) {
    next = current.map((item, i) =>
      i === idx
        ? {
            ...item,
            id: note.id && !String(note.id).startsWith('local-') ? note.id : item.id,
            text: cleanText,
            usageCount: Math.max(item.usageCount || 0, note.usageCount || 1),
          }
        : item
    );
  } else {
    next = [
      {
        id: note.id || `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: cleanText,
        usageCount: note.usageCount || 1,
      },
      ...current,
    ];
  }
  writeNotesCache(next);
  return next;
}

export async function fetchSavedClinicNotes(): Promise<SavedClinicNoteItem[]> {
  const localNotes = loadCachedClinicNotesSync();
  const deleted = readDeletedNorms();

  try {
    const res = await fetch('/api/drugs/notes?limit=500', { cache: 'no-store' });
    if (!res.ok) {
      return localNotes;
    }

    const data = await res.json();
    const rawList = Array.isArray(data?.payload)
      ? data.payload
      : Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data)
      ? data
      : null;

    if (!rawList) {
      return localNotes;
    }

    const serverNotes: SavedClinicNoteItem[] = rawList
      .filter((n: any) => n && typeof n.text === 'string' && n.text.trim().length > 0)
      .filter((n: any) => !deleted.has(normalizeSearchText(n.text)))
      .map((n: any) => ({
        id: n.id || n._id,
        text: n.text,
        usageCount: Number(n.usageCount || 0),
      }));

    // مزامنة أي ملاحظات محلية مضافة مسبقاً أثناء العمل بدون إعادة تشغيل الخادم إلى قاعدة البيانات
    const serverNorms = new Set(serverNotes.map((n) => normalizeSearchText(n.text)));
    const merged: SavedClinicNoteItem[] = [...serverNotes];

    for (const local of localNotes) {
      const norm = normalizeSearchText(local.text);
      if (norm && !serverNorms.has(norm) && !String(local.id || '').startsWith('local-default-')) {
        merged.unshift(local);
        // رفع صامت في الخلفية لقاعدة البيانات
        fetch('/api/drugs/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: local.text }),
        }).catch(() => {});
      }
    }

    if (merged.length === 0 && localNotes.length > 0) {
      return localNotes;
    }

    writeNotesCache(merged);
    return merged;
  } catch {
    return localNotes;
  }
}

/**
 * Saves a single patient instruction permanently (both localStorage & backend DB when online).
 */
export async function saveClinicNoteIfUntracked(
  rawText: string,
  knownNotes?: SavedClinicNoteItem[]
): Promise<SavedClinicNoteItem | null> {
  const cleanText = normalizeClinicNoteText(rawText);
  if (cleanText.length < 2) return null;

  const normIncoming = normalizeSearchText(cleanText);
  if (
    knownNotes &&
    knownNotes.some((n) => normalizeSearchText(n.text) === normIncoming)
  ) {
    return null;
  }

  const localItem: SavedClinicNoteItem = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: cleanText,
    usageCount: 1,
  };
  upsertNoteIntoLocalCache(localItem);

  try {
    const res = await fetch('/api/drugs/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText }),
    });
    if (res.ok) {
      const data = await res.json();
      const saved = data?.payload || data;
      if (saved?.text) {
        const dbItem: SavedClinicNoteItem = {
          id: saved.id || saved._id,
          text: saved.text,
          usageCount: saved.usageCount || 1,
        };
        upsertNoteIntoLocalCache(dbItem);
        emitClinicSyncEvent('notes');
        return dbItem;
      }
    }
  } catch {
    // fallback to local item below
  }

  emitClinicSyncEvent('notes');
  return localItem;
}

/**
 * Deletes a saved instruction permanently from local cache and backend DB.
 */
export async function deleteSavedClinicNote(
  noteId?: string,
  noteText?: string
): Promise<boolean> {
  const deleted = readDeletedNorms();
  if (noteText) {
    deleted.add(normalizeSearchText(noteText));
    writeDeletedNorms(deleted);
  }

  const current = loadCachedClinicNotesSync();
  const next = current.filter(
    (n) =>
      (noteId ? n.id !== noteId : true) &&
      (noteText ? normalizeSearchText(n.text) !== normalizeSearchText(noteText) : true)
  );
  writeNotesCache(next);

  if (noteId && !noteId.startsWith('local-') && !noteId.startsWith('default-')) {
    try {
      await fetch(`/api/drugs/notes/${encodeURIComponent(noteId)}`, {
        method: 'DELETE',
      });
    } catch {}
  }

  emitClinicSyncEvent('notes');
  return true;
}

/**
 * Splits multiline treatmentNotes and persists any newly written lines so they appear in future autocomplete.
 */
export async function syncUntrackedClinicNotes(
  rawTreatmentNotes?: string,
  knownNotes?: SavedClinicNoteItem[]
): Promise<SavedClinicNoteItem[]> {
  if (!rawTreatmentNotes) return [];

  const lines = Array.from(
    new Set(
      rawTreatmentNotes
        .split(/\r?\n/)
        .map((line) => normalizeClinicNoteText(line))
        .filter((line) => line.length >= 2)
    )
  );
  if (lines.length === 0) return [];

  const referenceList = knownNotes ?? loadCachedClinicNotesSync();
  const newlySaved: SavedClinicNoteItem[] = [];

  for (const line of lines) {
    const combinedKnown = [...referenceList, ...newlySaved];
    const saved = await saveClinicNoteIfUntracked(line, combinedKnown);
    if (saved) {
      newlySaved.push(saved);
    }
  }

  return newlySaved;
}
