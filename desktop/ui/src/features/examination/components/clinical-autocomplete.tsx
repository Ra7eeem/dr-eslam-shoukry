'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Trash2, Check, X, Sparkles, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { normalizeSearchText } from '@/shared/utils/search.utils';
import { appConfirm } from '@/shared/components/confirm-dialog-provider';
import {
  CustomExamFieldDef,
  CustomExamSectionKey,
} from '../types/ent-examination.types';

export type ClinicalTermCategory = 'complaint' | 'hpi' | 'investigation';

export interface ClinicalTermItem {
  id: string;
  category: ClinicalTermCategory;
  text: string;
  usageCount: number;
  lastUsedAt?: string;
}

const FALLBACK_TERMS: Record<ClinicalTermCategory, string[]> = {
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

function makeFallbackItems(category: ClinicalTermCategory): ClinicalTermItem[] {
  return FALLBACK_TERMS[category].map((text, idx) => ({
    id: `fallback_${category}_${idx}`,
    category,
    text,
    usageCount: 0,
  }));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function emitDictionarySync(topic: 'terms' | 'custom-fields') {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(`clinic:clinical-${topic}-updated`));
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('clinic-clinical-dictionary-sync');
      ch.postMessage({ topic, ts: Date.now() });
      ch.close();
    }
  } catch {}
}

export function splitTermsForCategory(
  category: ClinicalTermCategory,
  rawValue?: string | null
): string[] {
  const str = String(rawValue || '').trim();
  if (!str) return [];
  const rawParts =
    category === 'investigation' ? str.split(/[\r\n]+/) : str.split(/[\r\n•]+/);
  return rawParts
    .map((p) => p.trim().replace(/\s+/g, ' '))
    .filter((p) => p.length >= 2);
}

/**
 * هوك مشترك لجلب وتسجيل مصطلحات الشكوى وتفاصيلها والتحاليل + الحقول المخصصة الدائمة من قاعدة البيانات
 */
export function useClinicalDictionary(visitKey?: string, disabled = false) {
  const [termsByCategory, setTermsByCategory] = useState<
    Record<ClinicalTermCategory, ClinicalTermItem[]>
  >(() => ({
    complaint: makeFallbackItems('complaint'),
    hpi: makeFallbackItems('hpi'),
    investigation: makeFallbackItems('investigation'),
  }));
  const [permanentCustomFields, setPermanentCustomFields] = useState<CustomExamFieldDef[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const recordedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    recordedKeysRef.current = new Set();
  }, [visitKey]);

  const fetchCategory = useCallback(async (category: ClinicalTermCategory) => {
    try {
      const res = await fetch(`/api/clinical-terms?category=${category}&limit=300`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.status && Array.isArray(json.payload)) {
        setTermsByCategory((prev) => ({
          ...prev,
          [category]: json.payload,
        }));
      }
    } catch {}
  }, []);

  const fetchCustomFields = useCallback(async () => {
    try {
      const res = await fetch('/api/clinical-terms/custom-fields', {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.status && Array.isArray(json.payload)) {
        setPermanentCustomFields(json.payload);
      }
    } catch {}
  }, []);

  const refreshAll = useCallback(async () => {
    if (disabled) return;
    await Promise.all([
      fetchCategory('complaint'),
      fetchCategory('hpi'),
      fetchCategory('investigation'),
      fetchCustomFields(),
    ]);
    setIsLoaded(true);
  }, [disabled, fetchCategory, fetchCustomFields]);

  useEffect(() => {
    if (disabled) return;
    void refreshAll();

    const onTermsSync = () => {
      void fetchCategory('complaint');
      void fetchCategory('hpi');
      void fetchCategory('investigation');
    };
    const onCustomFieldsSync = () => {
      void fetchCustomFields();
    };

    window.addEventListener('clinic:clinical-terms-updated', onTermsSync);
    window.addEventListener('clinic:clinical-custom-fields-updated', onCustomFieldsSync);

    let ch: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        ch = new BroadcastChannel('clinic-clinical-dictionary-sync');
        ch.onmessage = (ev) => {
          if (ev?.data?.topic === 'terms') onTermsSync();
          else if (ev?.data?.topic === 'custom-fields') onCustomFieldsSync();
        };
      }
    } catch {}

    return () => {
      window.removeEventListener('clinic:clinical-terms-updated', onTermsSync);
      window.removeEventListener('clinic:clinical-custom-fields-updated', onCustomFieldsSync);
      if (ch) {
        try {
          ch.close();
        } catch {}
      }
    };
  }, [disabled, refreshAll, fetchCategory, fetchCustomFields]);

  const recordTerms = useCallback(
    async (category: ClinicalTermCategory, rawValueOrList: string | string[]) => {
      if (disabled) return;
      const rawInputs = Array.isArray(rawValueOrList) ? rawValueOrList : [rawValueOrList];
      const toSend: string[] = [];

      for (const raw of rawInputs) {
        for (const token of splitTermsForCategory(category, raw)) {
          const dedupeKey = `${visitKey || 'session'}::${category}::${normalizeSearchText(token)}`;
          if (recordedKeysRef.current.has(dedupeKey)) continue;
          recordedKeysRef.current.add(dedupeKey);
          toSend.push(token);
        }
      }

      if (toSend.length === 0) return;

      try {
        const res = await fetch('/api/clinical-terms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category, texts: toSend }),
        });
        if (res.ok) {
          await fetchCategory(category);
          emitDictionarySync('terms');
        }
      } catch {}
    },
    [disabled, visitKey, fetchCategory]
  );

  const deleteTerm = useCallback(
    async (category: ClinicalTermCategory, id: string) => {
      if (disabled || id.startsWith('fallback_')) return;
      setTermsByCategory((prev) => ({
        ...prev,
        [category]: prev[category].filter((item) => item.id !== id),
      }));
      try {
        await fetch(`/api/clinical-terms/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        emitDictionarySync('terms');
      } catch {}
    },
    [disabled]
  );

  const addPermanentCustomField = useCallback(
    async (input: {
      section: CustomExamSectionKey;
      label: string;
      fieldType: 'input' | 'textarea';
    }) => {
      if (disabled) return;
      const res = await fetch('/api/clinical-terms/custom-fields', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (res.ok && json?.status && Array.isArray(json.payload)) {
        setPermanentCustomFields(json.payload);
        emitDictionarySync('custom-fields');
        toast.success('تم حفظ الحقل الدائم وسيظهر في كشف كل المرضى ✓');
      } else {
        toast.error(json?.message || 'تعذر حفظ الحقل الدائم');
      }
    },
    [disabled]
  );

  const deletePermanentCustomField = useCallback(
    async (id: string) => {
      if (disabled) return;
      const res = await fetch(`/api/clinical-terms/custom-fields/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (res.ok && json?.status && Array.isArray(json.payload)) {
        setPermanentCustomFields(json.payload);
        emitDictionarySync('custom-fields');
        toast.success('تم حذف الحقل الدائم من كشف المرضى');
      } else {
        toast.error(json?.message || 'تعذر حذف الحقل الدائم');
      }
    },
    [disabled]
  );

  return {
    isLoaded,
    termsByCategory,
    permanentCustomFields,
    recordTerms,
    deleteTerm,
    addPermanentCustomField,
    deletePermanentCustomField,
  };
}

function extractActiveToken(fullValue: string, multiValue: boolean): { prefix: string; token: string } {
  if (!multiValue) {
    return { prefix: '', token: fullValue };
  }
  const lastBullet = fullValue.lastIndexOf('•');
  const lastNewline = fullValue.lastIndexOf('\n');
  const sepIdx = Math.max(lastBullet, lastNewline);
  if (sepIdx === -1) {
    return { prefix: '', token: fullValue };
  }
  const sepChar = fullValue[sepIdx];
  const rawPrefix = fullValue.slice(0, sepIdx + 1);
  const formattedPrefix = sepChar === '•' ? `${rawPrefix.trimEnd()} ` : rawPrefix;
  return {
    prefix: formattedPrefix,
    token: fullValue.slice(sepIdx + 1).replace(/^\s+/, ''),
  };
}

export function ClinicalAutocompleteTextarea({
  value = '',
  onChange,
  onBlurCommit,
  onSelectSuggestion,
  onDeleteSuggestion,
  suggestions,
  multiValue = true,
  placeholder = '',
  rows = 1,
  readOnly = false,
  fontScale = 100,
  baseFontSize = 13.5,
  className = '',
  dir = 'ltr',
  emptyHint = 'ابدأ بالكتابة للبحث أو اختر من القائمة المحفوظة',
}: {
  value?: string;
  onChange: (val: string) => void;
  onBlurCommit?: (val: string) => void;
  onSelectSuggestion?: (selectedText: string) => void;
  onDeleteSuggestion?: (id: string) => void;
  suggestions: ClinicalTermItem[];
  multiValue?: boolean;
  placeholder?: string;
  rows?: number;
  readOnly?: boolean;
  fontScale?: number;
  baseFontSize?: number;
  className?: string;
  dir?: 'ltr' | 'rtl';
  emptyHint?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const blurTimerRef = useRef<NodeJS.Timeout | null>(null);

  const scale = (fontScale || 100) / 100;

  const syncHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el || el.offsetParent === null) return;
    el.style.height = 'auto';
    const minHeight = rows * Math.round(baseFontSize * 1.48 * scale);
    el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
  }, [rows, baseFontSize, scale]);

  React.useLayoutEffect(() => {
    syncHeight();
  }, [value, syncHeight]);

  useEffect(() => {
    if (readOnly) return;
    const el = textareaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => syncHeight());
    ro.observe(el);
    return () => ro.disconnect();
  }, [readOnly, syncHeight]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  const { prefix, token } = useMemo(
    () => extractActiveToken(value || '', multiValue),
    [value, multiValue]
  );

  const filteredSuggestions = useMemo(() => {
    const cleanQuery = normalizeSearchText(token);
    const existingSet = new Set(
      (multiValue ? (value || '').split(/[\r\n•]+/) : [])
        .map((s) => normalizeSearchText(s))
        .filter(Boolean)
    );

    if (!cleanQuery) {
      return suggestions
        .filter((item) => !existingSet.has(normalizeSearchText(item.text)))
        .slice(0, 30);
    }

    const wordRegex = new RegExp(`(?:^|[\\s/(&,\\-])${escapeRegExp(cleanQuery)}`, 'i');

    const ranked = suggestions
      .map((item) => {
        const normText = normalizeSearchText(item.text);
        if (multiValue && existingSet.has(normText) && normText !== cleanQuery) {
          return { item, rank: -1 };
        }
        let rank = -1;
        if (normText.startsWith(cleanQuery)) rank = 0;
        else if (wordRegex.test(normText)) rank = 1;
        else if (normText.includes(cleanQuery)) rank = 2;
        return { item, rank };
      })
      .filter((entry) => entry.rank >= 0)
      .sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        const countDiff = (b.item.usageCount || 0) - (a.item.usageCount || 0);
        if (countDiff !== 0) return countDiff;
        return a.item.text.localeCompare(b.item.text);
      });

    return ranked.map((r) => r.item).slice(0, 30);
  }, [suggestions, token, value, multiValue]);

  const applySuggestion = (item: ClinicalTermItem) => {
    if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    const nextValue = multiValue
      ? prefix
        ? `${prefix}${item.text}`
        : item.text
      : item.text;
    onChange(nextValue);
    onSelectSuggestion?.(item.text);
    setHighlightedIdx(-1);
    setIsOpen(false);
    setTimeout(() => textareaRef.current?.focus(), 10);
  };

  if (readOnly) {
    return (
      <textarea
        ref={textareaRef}
        rows={rows}
        value={value || ''}
        readOnly
        style={{
          fontSize: `calc(${baseFontSize}px * ${scale})`,
          lineHeight: 1.48,
          fontWeight: 700,
        }}
        className={`w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-900 focus:outline-none resize-none overflow-hidden print:rounded-none print:border-0 print:border-b print:border-dotted print:border-black print:bg-transparent print:px-1 print:py-0.5 print:placeholder:text-transparent ${className}`}
      />
    );
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <textarea
          ref={textareaRef}
          rows={rows}
          dir={dir}
          value={value || ''}
          placeholder={placeholder}
          onFocus={() => {
            if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
            setIsOpen(true);
            setHighlightedIdx(-1);
          }}
          onBlur={() => {
            blurTimerRef.current = setTimeout(() => {
              setIsOpen(false);
              setHighlightedIdx(-1);
              onBlurCommit?.(value || '');
            }, 150);
          }}
          onChange={(e) => {
            const nextVal = e.target.value;
            onChange(nextVal);
            e.target.style.height = 'auto';
            const minHeight = rows * Math.round(baseFontSize * 1.48 * scale);
            e.target.style.height = `${Math.max(e.target.scrollHeight, minHeight)}px`;
            setIsOpen(true);
            setHighlightedIdx(-1);
          }}
          onKeyDown={(e) => {
            if (!isOpen && e.key === 'ArrowDown' && filteredSuggestions.length > 0) {
              e.preventDefault();
              setIsOpen(true);
              setHighlightedIdx(0);
              return;
            }
            if (!isOpen || filteredSuggestions.length === 0) return;

            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHighlightedIdx((prev) =>
                prev < filteredSuggestions.length - 1 ? prev + 1 : 0
              );
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHighlightedIdx((prev) =>
                prev > 0 ? prev - 1 : filteredSuggestions.length - 1
              );
            } else if (e.key === 'Enter' && highlightedIdx >= 0) {
              e.preventDefault();
              const chosen = filteredSuggestions[highlightedIdx];
              if (chosen) applySuggestion(chosen);
            } else if (e.key === 'Escape') {
              setIsOpen(false);
              setHighlightedIdx(-1);
            }
          }}
          style={{
            fontSize: `calc(${baseFontSize}px * ${scale})`,
            lineHeight: 1.48,
            fontWeight: 700,
          }}
          className={`w-full rounded-xl border border-slate-200 bg-white focus:border-[#0B7B5E] focus:ring-2 focus:ring-emerald-500/15 pe-7 px-2.5 py-1 font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none resize-none overflow-hidden transition-colors print:rounded-none print:border-0 print:border-b print:border-dotted print:border-black print:bg-transparent print:px-1 print:py-0.5 print:placeholder:text-transparent ${className}`}
        />
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => {
            e.preventDefault();
            if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
            setIsOpen((prev) => !prev);
            textareaRef.current?.focus();
          }}
          title="عرض كل الاقتراحات المحفوظة"
          className="absolute right-1.5 top-1.5 p-0.5 rounded text-slate-400 hover:text-[#0B7B5E] hover:bg-emerald-50 transition-colors cursor-pointer print:hidden"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {isOpen && (
        <div
          dir="ltr"
          className="absolute left-0 right-0 top-full mt-1 z-50 rounded-xl border border-emerald-200 bg-white shadow-xl overflow-hidden print:hidden"
        >
          <div
            dir="rtl"
            className="flex items-center justify-between px-2.5 py-1 bg-slate-50 border-b border-slate-100 text-[10px] font-bold text-slate-500"
          >
            <span>
              {token.trim()
                ? `نتائج "${token.trim()}" (${filteredSuggestions.length})`
                : `${emptyHint} (${filteredSuggestions.length})`}
            </span>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setIsOpen(false);
              }}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>

          {filteredSuggestions.length > 0 ? (
            <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
              {filteredSuggestions.map((item, idx) => {
                const isHighlighted = idx === highlightedIdx;
                return (
                  <div
                    key={item.id}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applySuggestion(item);
                    }}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                      isHighlighted
                        ? 'bg-[#E3F5EE] text-[#074C3A]'
                        : 'hover:bg-emerald-50/70 text-slate-800'
                    }`}
                  >
                    <span className="font-bold truncate">{item.text}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.usageCount > 0 && (
                        <span
                          dir="ltr"
                          className="px-1.5 py-0.2 rounded bg-emerald-100 text-[#074C3A] text-[9.5px] font-mono font-black"
                        >
                          ×{item.usageCount}
                        </span>
                      )}
                      {onDeleteSuggestion && !item.id.startsWith('fallback_') && (
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onDeleteSuggestion(item.id);
                          }}
                          title="حذف هذا الاقتراح من القاموس"
                          className="p-0.5 rounded text-slate-300 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div dir="rtl" className="px-3 py-2 text-[11px] font-bold text-emerald-800 bg-emerald-50/50">
              لا توجد نتائج مطابقة — سيتم حفظ «{token.trim()}» تلقائياً في قاعدة البيانات عند الانتقال أو الحفظ ✓
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * قسم إضافة حقول مخصصة داخل أقسام الفحص (Input أو Textarea مع Label + خيار حفظ دائم لكل المرضى)
 */
export function CustomSectionFieldsBlock({
  section,
  permanentFields,
  visitFields,
  values,
  isPrintOnly = false,
  fontScale = 100,
  onChangeValue,
  onAddPermanentField,
  onDeletePermanentField,
  onAddVisitField,
  onDeleteVisitField,
}: {
  section: CustomExamSectionKey;
  permanentFields: CustomExamFieldDef[];
  visitFields: CustomExamFieldDef[];
  values: Record<string, string>;
  isPrintOnly?: boolean;
  fontScale?: number;
  onChangeValue: (fieldId: string, val: string) => void;
  onAddPermanentField: (input: {
    section: CustomExamSectionKey;
    label: string;
    fieldType: 'input' | 'textarea';
  }) => Promise<void>;
  onDeletePermanentField: (fieldId: string) => Promise<void>;
  onAddVisitField: (input: {
    section: CustomExamSectionKey;
    label: string;
    fieldType: 'input' | 'textarea';
  }) => void;
  onDeleteVisitField: (fieldId: string) => void;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState<'input' | 'textarea'>('input');
  const [isPermanent, setIsPermanent] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const scale = (fontScale || 100) / 100;

  const sectionPermanent = useMemo(
    () => permanentFields.filter((f) => f.section === section),
    [permanentFields, section]
  );
  const sectionVisit = useMemo(
    () => visitFields.filter((f) => f.section === section),
    [visitFields, section]
  );

  const combined = useMemo(
    () => [
      ...sectionPermanent.map((f) => ({ ...f, isPermanent: true })),
      ...sectionVisit.map((f) => ({ ...f, isPermanent: false })),
    ],
    [sectionPermanent, sectionVisit]
  );

  const handleCreate = async () => {
    const cleanLabel = newLabel.trim();
    if (!cleanLabel) {
      toast.error('يرجى كتابة اسم الحقل (Label) أولاً');
      return;
    }

    if (isPermanent) {
      setIsSubmitting(true);
      try {
        await onAddPermanentField({
          section,
          label: cleanLabel,
          fieldType: newType,
        });
      } finally {
        setIsSubmitting(false);
      }
    } else {
      onAddVisitField({
        section,
        label: cleanLabel,
        fieldType: newType,
      });
      toast.success('تم إضافة الحقل لهذا الكشف فقط ✓');
    }

    setNewLabel('');
    setNewType('input');
    setIsPermanent(false);
    setIsAdding(false);
  };

  if (isPrintOnly && combined.length === 0) return null;

  return (
    <div className="space-y-2 pt-1.5 border-t border-slate-100">
      {combined.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px]">
          {combined.map((field) => {
            const val = values?.[field.id] || '';
            if (isPrintOnly && !val.trim()) return null;
            return (
              <div
                key={field.id}
                className={`space-y-0.5 ${field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-black text-[10.5px] text-slate-700 flex items-center gap-1.5">
                    <span>{field.label}:</span>
                    {!isPrintOnly && (
                      <span
                        dir="rtl"
                        className={`px-1.5 py-0.2 rounded text-[9px] font-black print:hidden ${
                          field.isPermanent
                            ? 'bg-emerald-50 text-[#074C3A] border border-emerald-200'
                            : 'bg-amber-50 text-amber-900 border border-amber-200'
                        }`}
                      >
                        {field.isPermanent ? 'دائم · كل المرضى' : 'لهذا المريض فقط'}
                      </span>
                    )}
                  </span>

                  {!isPrintOnly && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (field.isPermanent) {
                          const ok = await appConfirm({
                            title: 'حذف حقل دائم',
                            message: `هل تريد حذف الحقل الدائم "${field.label}" من شيت الكشف لجميع المرضى؟`,
                            confirmText: 'حذف من جميع المرضى',
                            variant: 'danger',
                          });
                          if (!ok) return;
                          await onDeletePermanentField(field.id);
                        } else {
                          onDeleteVisitField(field.id);
                        }
                      }}
                      title={field.isPermanent ? 'حذف الحقل الدائم' : 'حذف الحقل من هذا الكشف'}
                      className="text-slate-300 hover:text-rose-600 p-0.5 cursor-pointer print:hidden"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {field.fieldType === 'textarea' ? (
                  <textarea
                    rows={1}
                    readOnly={isPrintOnly}
                    value={val}
                    onChange={(e) => {
                      onChangeValue(field.id, e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.max(e.target.scrollHeight, 30)}px`;
                    }}
                    placeholder={isPrintOnly ? '' : `اكتب ${field.label}...`}
                    style={{
                      fontSize: `calc(13px * ${scale})`,
                      lineHeight: 1.48,
                      fontWeight: 700,
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white focus:border-[#0B7B5E] focus:ring-2 focus:ring-emerald-500/15 px-2.5 py-1 font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none resize-none overflow-hidden print:rounded-none print:border-0 print:border-b print:border-dotted print:border-black print:bg-transparent print:px-1 print:py-0.5"
                  />
                ) : (
                  <input
                    type="text"
                    readOnly={isPrintOnly}
                    value={val}
                    onChange={(e) => onChangeValue(field.id, e.target.value)}
                    placeholder={isPrintOnly ? '' : `${field.label}...`}
                    style={{
                      fontSize: `calc(13px * ${scale})`,
                      fontWeight: 700,
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white focus:border-[#0B7B5E] focus:ring-2 focus:ring-emerald-500/15 px-2.5 py-1 font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none print:rounded-none print:border-0 print:border-b print:border-dotted print:border-black print:bg-transparent print:px-1 print:py-0.5"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {!isPrintOnly && (
        <div dir="rtl" className="print:hidden">
          {!isAdding ? (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-slate-300 bg-slate-50/80 hover:bg-emerald-50 hover:border-emerald-400 text-[11px] font-black text-slate-700 hover:text-[#074C3A] transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3 stroke-[2.5]" />
              <span>+ إضافة حقل مخصص (Input / Textarea)</span>
            </button>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-2.5 space-y-2 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                <label className="sm:col-span-6 flex flex-col gap-0.5">
                  <span className="text-[10.5px] font-black text-slate-700">اسم الحقل (Label):</span>
                  <input
                    type="text"
                    dir="auto"
                    autoFocus
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleCreate();
                      } else if (e.key === 'Escape') {
                        setIsAdding(false);
                      }
                    }}
                    placeholder="مثال: Rt CVA Tenderness أو Post-Void Residual..."
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#0B7B5E]"
                  />
                </label>

                <div className="sm:col-span-6 flex flex-col gap-0.5">
                  <span className="text-[10.5px] font-black text-slate-700">نوع الحقل:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setNewType('input')}
                      className={`flex-1 py-1 px-2 rounded-lg border text-[11px] font-black cursor-pointer transition-colors ${
                        newType === 'input'
                          ? 'bg-[#0B7B5E] text-white border-[#0B7B5E]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      سطر واحد (Input)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewType('textarea')}
                      className={`flex-1 py-1 px-2 rounded-lg border text-[11px] font-black cursor-pointer transition-colors ${
                        newType === 'textarea'
                          ? 'bg-[#0B7B5E] text-white border-[#0B7B5E]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      مربع نص (Textarea)
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-emerald-200/70">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={isPermanent}
                    onChange={(e) => setIsPermanent(e.target.checked)}
                    className="w-4 h-4 accent-[#0B7B5E] rounded cursor-pointer"
                  />
                  <span className="inline-flex items-center gap-1 text-[11px] font-black text-slate-800">
                    {isPermanent ? (
                      <Lock className="w-3 h-3 text-[#0B7B5E]" />
                    ) : (
                      <Sparkles className="w-3 h-3 text-amber-600" />
                    )}
                    <span>حفظ دائم (يفضل موجود دائماً في كشف كل المرضى)</span>
                  </span>
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAdding(false);
                      setNewLabel('');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-600 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleCreate()}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0B7B5E] hover:bg-[#074C3A] text-white text-[11px] font-black cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-3 h-3" />
                    <span>{isSubmitting ? 'جاري الحفظ...' : 'إضافة الحقل ✓'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
