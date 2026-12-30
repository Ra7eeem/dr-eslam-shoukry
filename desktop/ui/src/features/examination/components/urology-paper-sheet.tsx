'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Pill,
  Sparkles,
  CheckCircle2,
  Calculator,
  ChevronDown,
  Stethoscope,
  Waves,
  FlaskConical,
  FileText,
  CalendarClock,
  Calendar,
  Video,
  Image as ImageIcon,
  Play,
  ExternalLink,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { getClinicTodayDate } from '@/shared/utils/clinic-date';
import { appConfirm } from '@/shared/components/confirm-dialog-provider';
import {
  AdditionalVisit,
  CustomExamFieldDef,
  CustomExamSectionKey,
  DatedClinicalEntry,
  EntExaminationData,
  PreviousVisitSummary,
  SonarMediaAttachment,
  UrologyExam,
  UrologyUltrasoundExam,
} from '../types/ent-examination.types';
import { IpssCalculatorModal } from './urology-examination-diagrams';
import {
  ClinicalAutocompleteTextarea,
  CustomSectionFieldsBlock,
  useClinicalDictionary,
} from './clinical-autocomplete';
import { SonarLiveHub } from './sonar-live-hub';
import { SonarWatchFile, SonarWatchState } from '../hooks/use-sonar-watcher';

interface UrologyPaperSheetProps {
  examData: EntExaminationData;
  patient: any;
  doctor?: any;
  previousVisits?: PreviousVisitSummary[];
  onChange: (updater: (prev: EntExaminationData) => EntExaminationData) => void;
  onFileNoCommit?: (nextFileNo: string) => void;
  onRequestQuickSave?: () => void;
  onGoToPrescription?: () => void;
  onJumpToSection?: (sectionId: string, focusSelector?: string) => void;
  patientRxHistory?: any[];
  currentVisitId?: string;
  currentAppointmentId?: string;
  isPrintOnly?: boolean;
  fontScale?: number;
  onFontScaleChange?: (scale: number) => void;
  sonarWatcher?: {
    isElectronAvailable: boolean;
    state: SonarWatchState;
    isLoading: boolean;
    newFileNames: string[];
    latestDetectedFile: SonarWatchFile | null;
    selectFolder: () => Promise<any>;
    setAutoAttach: (enabled: boolean) => Promise<void>;
    refreshState: () => Promise<void>;
    openFolderInExplorer: () => Promise<void>;
    openFileExternally: (fileName: string) => Promise<void>;
    deleteFilesFromSharing?: (
      fileKeys: string[]
    ) => Promise<{ deletedCount: number; deletedFolders: number; state: SonarWatchState } | null>;
    cleanupOldSharingFiles?: (
      olderThanDays: number
    ) => Promise<{ deletedCount: number; deletedFolders: number; state: SonarWatchState } | null>;
    markSeen: (fileName?: string) => void;
  };
}

const FontScaleContext = React.createContext<number>(100);

const EMPTY_UROLOGY_EXAM: UrologyExam = {
  vitalSigns: { bp: '', temp: '', pulse: '', catheterInSitu: 'None' },
  ipss: { totalScore: '', severity: '', qol: '', scores: [0, 0, 0, 0, 0, 0, 0] },
  kub: {
    summary: '',
    rt: { loinTenderness: '', bimanualPalpation: '', scarSwellingPcn: '', others: '' },
    lt: { loinTenderness: '', bimanualPalpation: '', scarSwellingPcn: '', others: '' },
    bladder: { suprapubicTenderness: '', palpableBladder: '', catheterScar: '', pelvicFindings: '' },
    drawing: '',
    drawingHistory: [],
  },
  prostateGenitalia: {
    prostateSize: '',
    consistency: '',
    medianSulcus: '',
    tenderness: '',
    rectalMucosa: '',
    urethralMeatus: '',
    penisShaft: '',
    hernialOrifices: '',
    others: '',
    drawing: '',
    drawingHistory: [],
  },
  scrotum: {
    rt: { testis: '', epididymis: '', varicocele: '', hydroceleMass: '' },
    lt: { testis: '', epididymis: '', varicocele: '', hydroceleMass: '' },
    drawing: '',
    drawingHistory: [],
  },
  ultrasound: {
    rtKidney: '',
    ltKidney: '',
    bladderPvr: '',
    prostateSizeGm: '',
    uroflowQmax: '',
    scrotalDoppler: '',
    others: '',
    summary: '',
    videoSummaries: {},
  },
};

function mergeUrology(u?: UrologyExam): UrologyExam {
  return {
    vitalSigns: { ...EMPTY_UROLOGY_EXAM.vitalSigns, ...(u?.vitalSigns || {}) },
    ipss: { ...EMPTY_UROLOGY_EXAM.ipss, ...(u?.ipss || {}) },
    kub: {
      summary: u?.kub?.summary ?? '',
      rt: { ...EMPTY_UROLOGY_EXAM.kub.rt, ...(u?.kub?.rt || {}) },
      lt: { ...EMPTY_UROLOGY_EXAM.kub.lt, ...(u?.kub?.lt || {}) },
      bladder: { ...EMPTY_UROLOGY_EXAM.kub.bladder, ...(u?.kub?.bladder || {}) },
      drawing: u?.kub?.drawing || '',
      drawingHistory: u?.kub?.drawingHistory || [],
    },
    prostateGenitalia: {
      ...EMPTY_UROLOGY_EXAM.prostateGenitalia,
      ...(u?.prostateGenitalia || {}),
      drawingHistory: u?.prostateGenitalia?.drawingHistory || [],
    },
    scrotum: {
      rt: { ...EMPTY_UROLOGY_EXAM.scrotum.rt, ...(u?.scrotum?.rt || {}) },
      lt: { ...EMPTY_UROLOGY_EXAM.scrotum.lt, ...(u?.scrotum?.lt || {}) },
      drawing: u?.scrotum?.drawing || '',
      drawingHistory: u?.scrotum?.drawingHistory || [],
    },
    ultrasound: {
      ...EMPTY_UROLOGY_EXAM.ultrasound,
      ...(u?.ultrasound || {}),
      videoSummaries: { ...(u?.ultrasound?.videoSummaries || {}) },
    },
  };
}

function hasNonEmptyUrologyUs(us?: UrologyUltrasoundExam): boolean {
  if (!us) return false;
  return Object.entries(us).some(
    ([k, val]) => k !== 'videoSummaries' && String(val || '').trim().length > 0
  );
}

function formatShortDate(rawDate?: string): string {
  const s = String(rawDate || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}

function summarizeLegacyKub(u?: UrologyExam): string {
  if (!u?.kub) return '';
  const parts: string[] = [];
  if (u.kub.rt?.loinTenderness) parts.push(`Rt CVA: ${u.kub.rt.loinTenderness}`);
  if (u.kub.rt?.bimanualPalpation) parts.push(`Rt Palp: ${u.kub.rt.bimanualPalpation}`);
  if (u.kub.rt?.scarSwellingPcn) parts.push(`Rt Scar/PCN: ${u.kub.rt.scarSwellingPcn}`);
  if (u.kub.lt?.loinTenderness) parts.push(`Lt CVA: ${u.kub.lt.loinTenderness}`);
  if (u.kub.lt?.bimanualPalpation) parts.push(`Lt Palp: ${u.kub.lt.bimanualPalpation}`);
  if (u.kub.lt?.scarSwellingPcn) parts.push(`Lt Scar/PCN: ${u.kub.lt.scarSwellingPcn}`);
  if (u.kub.bladder?.suprapubicTenderness) parts.push(`Suprapubic: ${u.kub.bladder.suprapubicTenderness}`);
  if (u.kub.bladder?.palpableBladder) parts.push(`Bladder: ${u.kub.bladder.palpableBladder}`);
  if (u.kub.bladder?.catheterScar) parts.push(`SPC/Scar: ${u.kub.bladder.catheterScar}`);
  if (u.kub.bladder?.pelvicFindings) parts.push(`Pelvic: ${u.kub.bladder.pelvicFindings}`);
  return parts.join(' · ');
}

function summarizeKub(u?: UrologyExam): string {
  if (u?.kub?.summary?.trim()) return u.kub.summary.trim();
  return summarizeLegacyKub(u);
}

function summarizeProstate(u?: UrologyExam): string {
  if (!u?.prostateGenitalia) return '';
  const p = u.prostateGenitalia;
  const parts: string[] = [];
  if (p.prostateSize) parts.push(`Size: ${p.prostateSize}`);
  if (p.medianSulcus) parts.push(`Median Sulcus: ${p.medianSulcus}`);
  if (p.consistency) parts.push(p.consistency);
  if (p.tenderness) parts.push(`Tend: ${p.tenderness}`);
  if (p.urethralMeatus) parts.push(`Meatus: ${p.urethralMeatus}`);
  return parts.join(' · ');
}

function summarizeScrotum(u?: UrologyExam): string {
  if (!u?.scrotum) return '';
  const parts: string[] = [];
  if (u.scrotum.rt?.varicocele && u.scrotum.rt.varicocele !== 'None') {
    parts.push(`Rt Cord/Varicocele: ${u.scrotum.rt.varicocele}`);
  }
  if (u.scrotum.lt?.varicocele && u.scrotum.lt.varicocele !== 'None') {
    parts.push(`Lt Cord/Varicocele: ${u.scrotum.lt.varicocele}`);
  }
  if (u.scrotum.rt?.testis) parts.push(`Rt Testis: ${u.scrotum.rt.testis}`);
  if (u.scrotum.lt?.testis) parts.push(`Lt Testis: ${u.scrotum.lt.testis}`);
  return parts.join(' · ');
}

function summarizeInvestigations(inv?: EntExaminationData['investigations']): string {
  if (!inv) return '';
  const parts: string[] = [];
  const present = (inv.presentList || []).filter((x) => x?.name?.trim());
  if (present.length > 0) {
    parts.push(
      `Present: ${present
        .map((x) => (x.revealed?.trim() ? `${x.name} (${x.revealed})` : x.name))
        .join(', ')}`
    );
  }
  const need = (inv.needList || []).filter((x) => x?.name?.trim());
  if (need.length > 0) {
    parts.push(`Need: ${need.map((x) => x.name).join(', ')}`);
  }
  return parts.join(' | ');
}

/**
 * مكون حقل كتابة متعدد الأسطر يتمدد تلقائياً بدون اسكرول، مع مظهر نظيف وعصري
 */
const PaperTextarea = React.memo(
  function PaperTextarea({
    value,
    onChange,
    onFocus,
    className = '',
    placeholder = '',
    rows = 1,
    readOnly = false,
    baseFontSize = 13.5,
  }: {
    value?: string;
    onChange?: (val: string) => void;
    onFocus?: () => void;
    className?: string;
    placeholder?: string;
    rows?: number;
    readOnly?: boolean;
    baseFontSize?: number;
  }) {
    const ref = React.useRef<HTMLTextAreaElement>(null);
    const onChangeRef = React.useRef(onChange);
    const onFocusRef = React.useRef(onFocus);
    onChangeRef.current = onChange;
    onFocusRef.current = onFocus;

    const fontScale = React.useContext(FontScaleContext) || 100;
    const scale = fontScale / 100;

    const syncHeight = React.useCallback(() => {
      const el = ref.current;
      if (!el || el.offsetParent === null) return;
      el.style.height = 'auto';
      const minHeight = rows * Math.round(baseFontSize * 1.48 * scale);
      el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
    }, [rows, baseFontSize, scale]);

    React.useLayoutEffect(() => {
      syncHeight();
    }, [value, syncHeight]);

    React.useEffect(() => {
      if (readOnly) return;
      const el = ref.current;
      if (!el || typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(() => {
        syncHeight();
      });
      ro.observe(el);
      return () => ro.disconnect();
    }, [readOnly, syncHeight]);

    if (readOnly) {
      return (
        <div
          data-exam-value="true"
          style={{
            fontSize: `calc(${baseFontSize}px * ${scale})`,
            lineHeight: 1.48,
            fontWeight: 700,
            minHeight: `${rows * Math.round(baseFontSize * 1.48 * scale)}px`,
          }}
          className={`w-full border-b border-dotted border-black bg-transparent px-1 py-0.5 font-bold text-slate-900 whitespace-pre-wrap break-words ${className}`}
        >
          {value || ''}
        </div>
      );
    }

    return (
      <textarea
        ref={ref}
        rows={rows}
        value={value || ''}
        readOnly={readOnly}
        placeholder={readOnly ? '' : placeholder}
        onFocus={() => onFocusRef.current?.()}
        onChange={(e) => {
          onChangeRef.current?.(e.target.value);
          e.target.style.height = 'auto';
          const minHeight = rows * Math.round(baseFontSize * 1.48 * scale);
          e.target.style.height = `${Math.max(e.target.scrollHeight, minHeight)}px`;
        }}
        style={{
          fontSize: `calc(${baseFontSize}px * ${scale})`,
          lineHeight: 1.48,
          fontWeight: 700,
        }}
        className={`w-full rounded-xl border border-slate-200 bg-white focus:border-[#0B7B5E] focus:ring-2 focus:ring-emerald-500/15 px-2.5 py-1 font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none resize-none overflow-hidden transition-colors print:rounded-none print:border-0 print:border-b print:border-dotted print:border-black print:bg-transparent print:px-1 print:py-0.5 print:placeholder:text-transparent ${className}`}
      />
    );
  },
  (prev, next) =>
    prev.value === next.value &&
    prev.readOnly === next.readOnly &&
    prev.rows === next.rows &&
    prev.placeholder === next.placeholder &&
    prev.className === next.className &&
    prev.baseFontSize === next.baseFontSize
);

function QuickChips({
  chips,
  currentValue,
  onSelect,
  mode = 'append',
  colorClass = 'bg-slate-50 hover:bg-[#E3F5EE] text-slate-700 hover:text-[#074C3A] border-slate-200 hover:border-[#0B7B5E]',
}: {
  chips: readonly string[];
  currentValue?: string;
  onSelect: (nextValue: string) => void;
  mode?: 'append' | 'replace';
  colorClass?: string;
}) {
  const normCurrent = (currentValue || '').toLowerCase();

  return (
    <div className="flex flex-wrap items-center gap-1 pt-1 print:hidden" dir="ltr">
      {chips.map((chip) => {
        const isActive =
          mode === 'replace'
            ? (currentValue || '').trim().toLowerCase() === chip.toLowerCase()
            : normCurrent.includes(chip.toLowerCase());
        return (
          <button
            key={chip}
            type="button"
            onClick={() => {
              if (mode === 'replace') {
                onSelect(chip);
                return;
              }
              const trimmed = (currentValue || '').trim();
              if (!trimmed) {
                onSelect(chip);
              } else if (!trimmed.toLowerCase().includes(chip.toLowerCase())) {
                onSelect(`${trimmed} • ${chip}`);
              } else {
                const parts = trimmed
                  .split(/\s*•\s*/)
                  .filter((p) => p.trim().toLowerCase() !== chip.toLowerCase());
                onSelect(parts.join(' • '));
              }
            }}
            className={`px-2 py-0.5 rounded-lg border text-[10.5px] font-bold transition-all cursor-pointer active:scale-95 ${
              isActive
                ? 'bg-[#0B7B5E] text-white border-[#0B7B5E] shadow-2xs'
                : colorClass
            }`}
          >
            {isActive ? '✓ ' : '+ '}
            {chip}
          </button>
        );
      })}
    </div>
  );
}

const PAST_MEDICAL_CHIPS = [
  'DM',
  'HTN',
  'CKD',
  'Cardiac / Anticoagulants',
  'Gout / Hyperuricemia',
  'Bilharziasis',
  'Recurrent Stones',
  'BPH',
] as const;

const PAST_URO_OPS_CHIPS = [
  'URS + Laser',
  'PCNL',
  'ESWL',
  'DJ Stent',
  'TURP',
  'Varicocelectomy',
  'Cystoscopy',
  'Hydrocelectomy',
  'Nephrectomy',
] as const;

const DIAGNOSIS_CHIPS = [
  'Rt Renal / Ureteric Stone',
  'Lt Renal / Ureteric Stone',
  'Acute Cystitis / UTI',
  'Acute Pyelonephritis',
  'BPH (Benign Prostatic Hyperplasia)',
  'Acute / Chronic Prostatitis',
  'Lt Varicocele',
  'Bilateral Varicocele',
  'Hydrocele',
  'Overactive Bladder (OAB)',
  'Erectile Dysfunction / PE',
  'Male Infertility (OAT)',
  'Urethral Stricture',
  'Nocturnal Enuresis',
] as const;

const PROCEDURE_CHIPS = [
  'URS + Laser Lithotripsy',
  'PCNL',
  'ESWL (Shock Wave)',
  'DJ Stent Insertion',
  'DJ Stent Removal',
  'TURP / Bipolar Prostatectomy',
  'Diagnostic Cystoscopy',
  'Microscopic Varicocelectomy',
  'Hydrocelectomy',
  'Urethral Dilatation / VIU',
] as const;

const VISIT_PROGRESS_CHIPS = [
  'تحسن ملحوظ في الأعراض',
  'نزول الحصوة بالكامل',
  'استمرار الحرقان / الأعراض',
  'تحسن تيار البول',
  'مراجعة التحاليل والأشعة',
  'توقف النزيف البولي',
  'تحديد موعد منظار / عملية',
  'إزالة القسطرة / الدعامة',
] as const;

interface DatedUsRow {
  id: string;
  date: string;
  time?: string;
  badgeText: string;
  us: UrologyUltrasoundExam;
  isEditableDate: boolean;
  isDeletable: boolean;
}

interface UnifiedHistoryCard {
  id: string;
  date: string;
  time?: string;
  badgeText: string;
  badgeClass: string;
  complaint?: string;
  historyOfPresentIllness?: string;
  kubSummary?: string;
  prostateSummary?: string;
  scrotumSummary?: string;
  customFieldsSummary?: string;
  ultrasound?: UrologyUltrasoundExam;
  investigationsSummary?: string;
  sonarMedia?: SonarMediaAttachment[];
  diagnosis?: string;
  operationNeeded?: string;
  operativeData?: string;
  followUpDate?: string;
  prescriptionItems?: Array<{ drugName: string }>;
  additionalVisits?: AdditionalVisit[];
}

/**
 * شيت الكشف الطبي الكامل لعيادة المسالك البولية والتناسلية والذكورة - د. إسلام شكري
 * صفحة واحدة شاملة بدون تكرار، مع تلوين الأقسام وعناوين واضحة لكل حقل، ونظام الزيارات والأرقام بالتاريخ
 */
export function UrologyPaperSheet({
  examData,
  patient,
  doctor,
  previousVisits = [],
  onChange,
  onFileNoCommit,
  onRequestQuickSave,
  onGoToPrescription,
  onJumpToSection,
  patientRxHistory = [],
  currentVisitId,
  currentAppointmentId,
  isPrintOnly = false,
  fontScale = 100,
  sonarWatcher,
}: UrologyPaperSheetProps) {
  const [isIpssOpen, setIsIpssOpen] = useState(false);
  const [collapsedHistoryIds, setCollapsedHistoryIds] = useState<Record<string, boolean>>({});
  const [showAllOlderCards, setShowAllOlderCards] = useState(false);
  const [showQuickAdditionalVisits, setShowQuickAdditionalVisits] = useState(() =>
    Boolean(
      examData.secondVisitNotes?.trim() ||
        examData.additionalVisits?.some((v) => String(v.notes || '').trim())
    )
  );
  const [collapsedVisitIds, setCollapsedVisitIds] = useState<Record<string, boolean>>({});
  const [expandedStructuredVisitIds, setExpandedStructuredVisitIds] = useState<Record<string, boolean>>({});
  const [previewHistorySonar, setPreviewHistorySonar] = useState<SonarMediaAttachment | null>(null);
  const [selectedSonarVideo, setSelectedSonarVideo] = useState<{
    key: string;
    title: string;
    subtitle?: string;
    attachedId?: string;
  } | null>(null);
  const [useGeneralSonarSummary, setUseGeneralSonarSummary] = useState(false);

  const rtKidneyUsInputRef = useRef<HTMLInputElement | null>(null);

  const {
    termsByCategory,
    permanentCustomFields,
    recordTerms,
    deleteTerm,
    addPermanentCustomField,
    deletePermanentCustomField,
  } = useClinicalDictionary(currentVisitId || currentAppointmentId, isPrintOnly);

  const complaintSuggestions = termsByCategory.complaint;
  const hpiSuggestions = termsByCategory.hpi;
  const investigationSuggestions = termsByCategory.investigation;

  const complaintTopChips = useMemo(
    () => complaintSuggestions.slice(0, 14).map((t) => t.text),
    [complaintSuggestions]
  );
  const hpiTopChips = useMemo(
    () => hpiSuggestions.slice(0, 12).map((t) => t.text),
    [hpiSuggestions]
  );
  const investigationTopChips = useMemo(
    () => investigationSuggestions.slice(0, 14).map((t) => t.text),
    [investigationSuggestions]
  );

  const visitCustomFields: CustomExamFieldDef[] = useMemo(
    () => (Array.isArray(examData.visitCustomFields) ? examData.visitCustomFields : []),
    [examData.visitCustomFields]
  );
  const customFieldValues: Record<string, string> = useMemo(
    () =>
      examData.customFieldValues && typeof examData.customFieldValues === 'object'
        ? examData.customFieldValues
        : {},
    [examData.customFieldValues]
  );

  const handleCustomFieldValueChange = (fieldId: string, val: string) => {
    onChange((prev) => ({
      ...prev,
      customFieldValues: {
        ...(prev.customFieldValues || {}),
        [fieldId]: val,
      },
    }));
  };

  const handleAddVisitCustomField = (input: {
    section: CustomExamSectionKey;
    label: string;
    fieldType: 'input' | 'textarea';
  }) => {
    const newField: CustomExamFieldDef = {
      id: `vcf_${input.section}_${Date.now()}`,
      section: input.section,
      label: input.label,
      fieldType: input.fieldType,
    };
    onChange((prev) => ({
      ...prev,
      visitCustomFields: [...(prev.visitCustomFields || []), newField],
    }));
  };

  const handleDeleteVisitCustomField = (fieldId: string) => {
    onChange((prev) => {
      const nextVals = { ...(prev.customFieldValues || {}) };
      delete nextVals[fieldId];
      return {
        ...prev,
        visitCustomFields: (prev.visitCustomFields || []).filter((f) => f.id !== fieldId),
        customFieldValues: nextVals,
      };
    });
  };

  const u = useMemo(() => mergeUrology(examData.urology), [examData.urology]);
  const sonarMedia: SonarMediaAttachment[] = examData.sonarMedia || [];
  const datedEntries: DatedClinicalEntry[] = useMemo(
    () => (Array.isArray(examData.datedEntries) ? examData.datedEntries : []),
    [examData.datedEntries]
  );

  const currentVisitNum = previousVisits.length + 1;
  const activeEntryDate = examData.activeEntryDate || examData.date || getClinicTodayDate();
  const isAddedNowMode = examData.activeEntryMode === 'added_now';

  useEffect(() => {
    if (!selectedSonarVideo && sonarMedia.length > 0) {
      const first = sonarMedia[0];
      setSelectedSonarVideo({
        key: first.originalFileName || first.id,
        title: first.label || first.fileName,
        subtitle: first.visitDate,
        attachedId: first.id,
      });
    }
  }, [sonarMedia, selectedSonarVideo]);

  const isEditingVideoSummary = Boolean(selectedSonarVideo && !useGeneralSonarSummary);
  const activeAttachedSonarItem = selectedSonarVideo
    ? sonarMedia.find(
        (m) =>
          m.id === selectedSonarVideo.attachedId ||
          (m.originalFileName || m.id) === selectedSonarVideo.key
      )
    : undefined;
  const activeSonarSummaryText =
    isEditingVideoSummary && selectedSonarVideo
      ? activeAttachedSonarItem?.notes ??
        u.ultrasound.videoSummaries?.[selectedSonarVideo.key] ??
        ''
      : u.ultrasound.summary || u.ultrasound.others || '';

  const updateUrology = (updater: (prevU: UrologyExam) => UrologyExam) => {
    onChange((prev) => ({
      ...prev,
      urology: updater(mergeUrology(prev.urology)),
    }));
  };

  const handleActiveSonarSummaryChange = (val: string) => {
    if (isEditingVideoSummary && selectedSonarVideo) {
      const targetKey = selectedSonarVideo.key;
      const targetId = selectedSonarVideo.attachedId;
      onChange((prev) => {
        const baseU = mergeUrology(prev.urology);
        const prevMap = baseU.ultrasound.videoSummaries || {};
        const updatedMedia = Array.isArray(prev.sonarMedia)
          ? prev.sonarMedia.map((m) =>
              m.id === targetId || (m.originalFileName || m.id) === targetKey
                ? { ...m, notes: val }
                : m
            )
          : prev.sonarMedia;

        return {
          ...prev,
          sonarMedia: updatedMedia,
          urology: {
            ...baseU,
            ultrasound: {
              ...baseU.ultrasound,
              videoSummaries: {
                ...prevMap,
                [targetKey]: val,
              },
            },
          },
        };
      });
    } else {
      updateUrology((p) => ({
        ...p,
        ultrasound: { ...p.ultrasound, summary: val, others: val },
      }));
    }
  };

  // سجل قياسات السونار واليوروفلو السابقة بالتاريخ
  const ultrasoundHistoryRows: DatedUsRow[] = useMemo(() => {
    const rows: DatedUsRow[] = [];
    for (const entry of datedEntries) {
      if (!hasNonEmptyUrologyUs(entry.ultrasound)) continue;
      rows.push({
        id: entry.id,
        date: entry.recordedDate || getClinicTodayDate(),
        time: entry.recordedTime,
        badgeText: 'سونار مسجل',
        us: entry.ultrasound!,
        isEditableDate: true,
        isDeletable: true,
      });
    }
    for (const pv of previousVisits) {
      const pvUs = pv.urology?.ultrasound;
      if (hasNonEmptyUrologyUs(pvUs)) {
        rows.push({
          id: `pv_us_${pv.id}`,
          date: pv.activeEntryDate || pv.clinicDate || '',
          badgeText: `زيارة #${pv.visitNumber}`,
          us: pvUs!,
          isEditableDate: false,
          isDeletable: false,
        });
      }
      if (Array.isArray(pv.datedEntries)) {
        for (const sub of pv.datedEntries) {
          if (!hasNonEmptyUrologyUs(sub.ultrasound)) continue;
          rows.push({
            id: `pv_subus_${pv.id}_${sub.id}`,
            date: sub.recordedDate || pv.clinicDate || '',
            time: sub.recordedTime,
            badgeText: `زيارة #${pv.visitNumber} · إضافة`,
            us: sub.ultrasound!,
            isEditableDate: false,
            isDeletable: false,
          });
        }
      }
    }
    return rows.sort(
      (a, b) =>
        (b.date || '').localeCompare(a.date || '') ||
        (b.time || '').localeCompare(a.time || '')
    );
  }, [datedEntries, previousVisits]);

  const latestPriorUs = ultrasoundHistoryRows[0]?.us;

  // السجل الكامل الملموم لكل الزيارات والإضافات المؤرخة
  const unifiedHistoryCards: UnifiedHistoryCard[] = useMemo(() => {
    const formatCustomValuesSummary = (
      vals?: Record<string, string>,
      localDefs?: CustomExamFieldDef[]
    ) => {
      if (!vals || typeof vals !== 'object') return '';
      const defMap = new Map<string, string>();
      for (const f of permanentCustomFields) defMap.set(f.id, f.label);
      for (const f of localDefs || []) defMap.set(f.id, f.label);
      const parts: string[] = [];
      for (const [k, v] of Object.entries(vals)) {
        const cleanVal = String(v || '').trim();
        if (!cleanVal) continue;
        const lbl = defMap.get(k);
        parts.push(lbl ? `${lbl}: ${cleanVal}` : cleanVal);
      }
      return parts.join(' · ');
    };

    const cards: UnifiedHistoryCard[] = [];

    for (const entry of datedEntries) {
      const hasClinical =
        entry.kind === 'full_visit_snapshot' ||
        Boolean(
          entry.complaint?.trim() ||
            entry.diagnosis?.trim() ||
            entry.kubSummary?.trim() ||
            entry.prostateSummary?.trim() ||
            entry.scrotumSummary?.trim() ||
            entry.investigationsSummary?.trim() ||
            entry.operationNeeded?.trim() ||
            entry.operativeData?.trim() ||
            (Array.isArray(entry.sonarMedia) && entry.sonarMedia.length > 0) ||
            hasNonEmptyUrologyUs(entry.ultrasound)
        );
      if (!hasClinical) continue;
      cards.push({
        id: entry.id,
        date: entry.recordedDate || getClinicTodayDate(),
        time: entry.recordedTime,
        badgeText:
          entry.kind === 'full_visit_snapshot'
            ? 'تفاصيل مسجلة بالتاريخ'
            : 'سونار بالتاريخ',
        badgeClass: 'bg-indigo-50 text-indigo-900 border-indigo-200',
        complaint: entry.complaint,
        historyOfPresentIllness: entry.historyOfPresentIllness,
        kubSummary: entry.kubSummary,
        prostateSummary: entry.prostateSummary,
        scrotumSummary: entry.scrotumSummary,
        ultrasound: entry.ultrasound,
        investigationsSummary: entry.investigationsSummary,
        sonarMedia: Array.isArray(entry.sonarMedia) ? entry.sonarMedia : undefined,
        diagnosis: entry.diagnosis,
        operationNeeded: entry.operationNeeded,
        operativeData: entry.operativeData,
        followUpDate: entry.followUpDate,
      });
    }

    for (const pv of previousVisits) {
      const pvU = pv.urology || undefined;
      cards.push({
        id: pv.id || pv.visitId || `pv_${pv.visitNumber}`,
        date: pv.activeEntryDate || pv.clinicDate,
        badgeText: `زيارة #${pv.visitNumber}`,
        badgeClass: 'bg-[#E3F5EE] text-[#074C3A] border-[#B7E1D2]',
        complaint: pv.complaint,
        historyOfPresentIllness: pv.historyOfPresentIllness,
        kubSummary: summarizeKub(pvU),
        prostateSummary: summarizeProstate(pvU),
        scrotumSummary: summarizeScrotum(pvU),
        customFieldsSummary: formatCustomValuesSummary(pv.customFieldValues, pv.visitCustomFields),
        ultrasound: pvU?.ultrasound,
        investigationsSummary: summarizeInvestigations(pv.investigations || undefined),
        sonarMedia: pv.sonarMedia,
        diagnosis: pv.diagnosis,
        operationNeeded: pv.operationNeeded,
        operativeData: pv.operativeData,
        followUpDate: pv.followUpDate,
        prescriptionItems: pv.prescriptionItems,
        additionalVisits: pv.additionalVisits,
      });

      if (Array.isArray(pv.datedEntries)) {
        for (const sub of pv.datedEntries) {
          const hasSubContent =
            sub.kind === 'full_visit_snapshot' ||
            Boolean(
              sub.complaint?.trim() ||
                sub.diagnosis?.trim() ||
                sub.kubSummary?.trim() ||
                sub.prostateSummary?.trim() ||
                sub.scrotumSummary?.trim() ||
                hasNonEmptyUrologyUs(sub.ultrasound) ||
                (Array.isArray(sub.sonarMedia) && sub.sonarMedia.length > 0)
            );
          if (!hasSubContent) continue;
          cards.push({
            id: `${pv.id}_${sub.id}`,
            date: sub.recordedDate || pv.clinicDate,
            time: sub.recordedTime,
            badgeText: `زيارة #${pv.visitNumber} · إضافة بالتاريخ`,
            badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
            complaint: sub.complaint,
            historyOfPresentIllness: sub.historyOfPresentIllness,
            kubSummary: sub.kubSummary,
            prostateSummary: sub.prostateSummary,
            scrotumSummary: sub.scrotumSummary,
            ultrasound: sub.ultrasound,
            investigationsSummary: sub.investigationsSummary,
            sonarMedia: Array.isArray(sub.sonarMedia) ? sub.sonarMedia : undefined,
            diagnosis: sub.diagnosis,
            operationNeeded: sub.operationNeeded,
            operativeData: sub.operativeData,
            followUpDate: sub.followUpDate,
          });
        }
      }
    }

    return cards.sort(
      (a, b) =>
        (b.date || '').localeCompare(a.date || '') ||
        (b.time || '').localeCompare(a.time || '')
    );
  }, [datedEntries, previousVisits, permanentCustomFields]);

  // تجميع أسماء الأدوية فقط مرتبة بتاريخ كتابة الروشتة (التاريخ + اسم الدواء فقط)
  const treatmentDrugsByDate = useMemo(() => {
    const byDate = new Map<string, { names: string[]; seen: Set<string> }>();

    const normalizeDateKey = (rawDate?: string | null): string => {
      const str = String(rawDate || '').trim();
      if (!str) return getClinicTodayDate();
      const isoMatch = str.match(/^\d{4}-\d{2}-\d{2}/);
      return isoMatch ? isoMatch[0] : str.slice(0, 10);
    };

    const addDrugForDate = (dateKey: string, rawName?: string | null) => {
      const cleanName = String(rawName || '').trim();
      if (!cleanName) return;
      const lower = cleanName.toLowerCase();
      let bucket = byDate.get(dateKey);
      if (!bucket) {
        bucket = { names: [], seen: new Set<string>() };
        byDate.set(dateKey, bucket);
      }
      if (!bucket.seen.has(lower)) {
        bucket.seen.add(lower);
        bucket.names.push(cleanName);
      }
    };

    for (const rx of patientRxHistory) {
      if (!rx || !Array.isArray(rx.items)) continue;
      const isCurrentVisit =
        (currentVisitId && rx.visitId && String(rx.visitId) === String(currentVisitId)) ||
        (currentAppointmentId &&
          rx.appointmentId &&
          String(rx.appointmentId) === String(currentAppointmentId));
      if (isCurrentVisit) continue;

      const dateKey = normalizeDateKey(rx.visitDate || rx.createdAt);
      for (const it of rx.items) {
        addDrugForDate(dateKey, it?.drugName);
      }
    }

    const currentDateKey = normalizeDateKey(examData.date);
    for (const it of examData.prescriptionItems || []) {
      addDrugForDate(currentDateKey, it?.drugName);
    }

    return Array.from(byDate.entries())
      .map(([date, bucket]) => ({ date, drugNames: bucket.names }))
      .filter((entry) => entry.drugNames.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [patientRxHistory, currentVisitId, currentAppointmentId, examData.date, examData.prescriptionItems]);

  const setField = <K extends keyof EntExaminationData>(key: K, value: EntExaminationData[K]) => {
    onChange((prev) => ({ ...prev, [key]: value }));
  };

  const handleActiveDateChange = (nextDate: string) => {
    onChange((prev) => ({
      ...prev,
      activeEntryDate: nextDate,
      date: nextDate,
    }));
  };

  const handleAddNewUltrasoundEntry = () => {
    const today = getClinicTodayDate();
    const prevDate = activeEntryDate || today;
    const nowTime = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const hadUs = hasNonEmptyUrologyUs(u.ultrasound) || sonarMedia.length > 0;

    onChange((prev) => {
      const baseU = mergeUrology(prev.urology);
      const existingEntries = Array.isArray(prev.datedEntries) ? prev.datedEntries : [];
      const nextEntries = hadUs
        ? [
            {
              id: `entry_us_${Date.now()}`,
              recordedDate: prevDate,
              recordedTime: nowTime,
              kind: 'ultrasound_only' as const,
              ultrasound: { ...baseU.ultrasound },
              sonarMedia: Array.isArray(prev.sonarMedia)
                ? prev.sonarMedia.map((m) => ({
                    ...m,
                    visitDate: m.visitDate || prevDate,
                  }))
                : [],
            },
            ...existingEntries,
          ]
        : existingEntries;

      return {
        ...prev,
        activeEntryDate: today,
        activeEntryMode: 'added_now',
        datedEntries: nextEntries,
        sonarMedia: hadUs ? [] : prev.sonarMedia,
        urology: {
          ...baseU,
          ultrasound: hadUs
            ? {
                rtKidney: '',
                ltKidney: '',
                bladderPvr: '',
                prostateSizeGm: '',
                uroflowQmax: '',
                scrotalDoppler: '',
                others: '',
                summary: '',
                videoSummaries: baseU.ultrasound.videoSummaries || {},
              }
            : baseU.ultrasound,
        },
      };
    });

    if (hadUs) {
      toast.success(`تم حفظ قياسات السونار السابقة بتاريخ ${prevDate} — أدخل القياسات الجديدة الآن ✓`);
    } else {
      toast.info(`جاهز لإدخال قياسات السونار الجديدة (البيانات الآن · ${today})`);
    }
    onRequestQuickSave?.();
    setTimeout(() => rtKidneyUsInputRef.current?.focus(), 80);
  };

  const handleAddFullVisitEntry = () => {
    const today = getClinicTodayDate();
    const prevDate = activeEntryDate || today;
    const nowTime = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const kubStr = summarizeKub(u);
    const prostateStr = summarizeProstate(u);
    const scrotumStr = summarizeScrotum(u);
    const invStr = summarizeInvestigations(examData.investigations);

    const hadAnyData = Boolean(
      examData.complaint?.trim() ||
        examData.historyOfPresentIllness?.trim() ||
        examData.diagnosis?.trim() ||
        examData.operationNeeded?.trim() ||
        examData.operativeData?.trim() ||
        examData.followUpDate?.trim() ||
        kubStr ||
        prostateStr ||
        scrotumStr ||
        invStr ||
        hasNonEmptyUrologyUs(u.ultrasound) ||
        sonarMedia.length > 0
    );

    onChange((prev) => {
      const prevU = mergeUrology(prev.urology);
      const existingEntries = Array.isArray(prev.datedEntries) ? prev.datedEntries : [];
      const nextEntries = hadAnyData
        ? [
            {
              id: `entry_full_${Date.now()}`,
              recordedDate: prevDate,
              recordedTime: nowTime,
              kind: 'full_visit_snapshot' as const,
              ultrasound: { ...prevU.ultrasound },
              complaint: prev.complaint || '',
              historyOfPresentIllness: prev.historyOfPresentIllness || '',
              kubSummary: kubStr,
              prostateSummary: prostateStr,
              scrotumSummary: scrotumStr,
              investigationsSummary: invStr,
              diagnosis: prev.diagnosis || '',
              operationNeeded: prev.operationNeeded || '',
              operativeData: prev.operativeData || '',
              followUpDate: prev.followUpDate || '',
              sonarMedia: Array.isArray(prev.sonarMedia)
                ? prev.sonarMedia.map((m) => ({
                    ...m,
                    visitDate: m.visitDate || prevDate,
                  }))
                : [],
            },
            ...existingEntries,
          ]
        : existingEntries;

      if (!hadAnyData) {
        return {
          ...prev,
          activeEntryDate: today,
          activeEntryMode: 'added_now',
        };
      }

      return {
        ...prev,
        date: today,
        activeEntryDate: today,
        activeEntryMode: 'added_now',
        datedEntries: nextEntries,
        complaint: '',
        historyOfPresentIllness: '',
        diagnosis: '',
        followUpDate: '',
        operationNeeded: '',
        operativeData: '',
        sonarMedia: [],
        investigations: {},
        urology: {
          ...EMPTY_UROLOGY_EXAM,
          kub: {
            ...EMPTY_UROLOGY_EXAM.kub,
            drawingHistory: prevU.kub.drawingHistory || [],
          },
          prostateGenitalia: {
            ...EMPTY_UROLOGY_EXAM.prostateGenitalia,
            drawingHistory: prevU.prostateGenitalia.drawingHistory || [],
          },
          scrotum: {
            ...EMPTY_UROLOGY_EXAM.scrotum,
            drawingHistory: prevU.scrotum.drawingHistory || [],
          },
        },
      };
    });

    if (hadAnyData) {
      toast.success(`تم حفظ بيانات الزيارة السابقة بتاريخ ${prevDate} — اكتب الآن البيانات الجديدة ✓`);
    } else {
      toast.info(`الصفحة جاهزة الآن لإدخال البيانات الجديدة (البيانات الآن · ${today})`);
    }
    onRequestQuickSave?.();
  };

  const handleUpdateDatedEntryDate = (entryId: string, nextDate: string) => {
    onChange((prev) => ({
      ...prev,
      datedEntries: (prev.datedEntries || []).map((entry) =>
        entry.id === entryId ? { ...entry, recordedDate: nextDate } : entry
      ),
    }));
    onRequestQuickSave?.();
  };

  const handleDeleteDatedEntry = async (entryId: string, dateLabel: string) => {
    const ok = await appConfirm({
      title: 'حذف السجل المؤرخ',
      message: `هل تريد حذف القراءة المسجلة بتاريخ ${dateLabel}؟`,
      confirmText: 'حذف السجل',
      variant: 'danger',
    });
    if (!ok) return;
    onChange((prev) => ({
      ...prev,
      datedEntries: (prev.datedEntries || []).filter((entry) => entry.id !== entryId),
    }));
    onRequestQuickSave?.();
  };

  // وظيفة القفز الفوري لأقسام الشيت
  const jumpToSection = (sectionId: string, focusSelector?: string) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('ring-4', 'ring-[#0B7B5E]/60', 'bg-emerald-50/50', 'rounded-xl', 'transition-all');
    setTimeout(() => {
      el.classList.remove('ring-4', 'ring-[#0B7B5E]/60', 'bg-emerald-50/50');
    }, 1500);

    if (focusSelector) {
      setTimeout(() => {
        const input = el.querySelector<HTMLInputElement | HTMLTextAreaElement>(focusSelector);
        if (input) input.focus();
      }, 350);
    }
  };

  const onJumpToSectionRef = React.useRef(onJumpToSection);
  onJumpToSectionRef.current = onJumpToSection;

  // اختصارات لوحة المفاتيح الخاصة بالمسالك البولية
  useEffect(() => {
    if (isPrintOnly) return;
    const triggerJump = (sectionId: string, focusSelector?: string) => {
      if (onJumpToSectionRef.current) {
        onJumpToSectionRef.current(sectionId, focusSelector);
      } else {
        jumpToSection(sectionId, focusSelector);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement)?.tagName?.toUpperCase();
      const isInputFocused =
        targetTag === 'INPUT' ||
        targetTag === 'TEXTAREA' ||
        targetTag === 'SELECT' ||
        (e.target as HTMLElement)?.isContentEditable;

      const key = e.key.toUpperCase();
      const match = (letter: string) =>
        (e.altKey && key === letter) ||
        (!isInputFocused && !e.ctrlKey && !e.altKey && !e.metaKey && key === letter);

      if (match('C')) {
        e.preventDefault();
        triggerJump('section-complaint', 'textarea');
      } else if (match('H')) {
        e.preventDefault();
        triggerJump('section-history', 'textarea');
      } else if (match('K')) {
        e.preventDefault();
        triggerJump('section-kub', 'textarea, input');
      } else if (match('G')) {
        e.preventDefault();
        triggerJump('section-prostate', 'textarea, input');
      } else if (match('U')) {
        e.preventDefault();
        triggerJump('section-scrotum', 'textarea, input');
      } else if (match('S') && !e.altKey) {
        e.preventDefault();
        triggerJump('section-sonar', 'textarea, input');
      } else if (match('I')) {
        e.preventDefault();
        triggerJump('section-investigations', 'textarea, input');
      } else if (match('D')) {
        e.preventDefault();
        triggerJump('section-diagnosis', 'textarea, input');
      } else if (match('F')) {
        e.preventDefault();
        triggerJump('section-visits', 'textarea, input');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPrintOnly]);

  // تعبئة سريعة للفحص الطبيعي بدون مسح أي بيانات كتبها الطبيب مسبقاً
  const fillNormalKub = () => {
    updateUrology((prev) => ({
      ...prev,
      kub: {
        ...prev.kub,
        summary:
          prev.kub.summary?.trim() ||
          'Normal KUB examination (-ve bilateral CVA tenderness, bladder not palpable)',
      },
    }));
    toast.success('تم تعبئة الفحص الطبيعي للكلى والمثانة ✓');
  };

  const fillNormalProstateGenitalia = () => {
    updateUrology((prev) => ({
      ...prev,
      prostateGenitalia: {
        ...prev.prostateGenitalia,
        prostateSize: prev.prostateGenitalia.prostateSize || 'Normal',
        medianSulcus: prev.prostateGenitalia.medianSulcus || 'Preserved',
      },
    }));
    toast.success('تم تعبئة الفحص الطبيعي للبروستاتا ✓');
  };

  const fillNormalScrotum = () => {
    updateUrology((prev) => ({
      ...prev,
      scrotum: {
        ...prev.scrotum,
        rt: {
          ...prev.scrotum.rt,
          varicocele: prev.scrotum.rt.varicocele || 'None',
        },
        lt: {
          ...prev.scrotum.lt,
          varicocele: prev.scrotum.lt.varicocele || 'None',
        },
      },
    }));
    toast.success('تم تعبئة الفحص الطبيعي للحبل المنوي ✓');
  };

  const fillNormalAll = () => {
    updateUrology((prev) => ({
      ...prev,
      kub: {
        ...prev.kub,
        summary:
          prev.kub.summary?.trim() ||
          'Normal KUB examination (-ve bilateral CVA tenderness, bladder not palpable)',
      },
      prostateGenitalia: {
        ...prev.prostateGenitalia,
        prostateSize: prev.prostateGenitalia.prostateSize || 'Normal',
        medianSulcus: prev.prostateGenitalia.medianSulcus || 'Preserved',
      },
      scrotum: {
        ...prev.scrotum,
        rt: {
          ...prev.scrotum.rt,
          varicocele: prev.scrotum.rt.varicocele || 'None',
        },
        lt: {
          ...prev.scrotum.lt,
          varicocele: prev.scrotum.lt.varicocele || 'None',
        },
      },
    }));
    toast.success('تم تعبئة كافة أقسام الفحص الطبيعي للعيادة بنجاح ✓');
  };

  // قوائم الفحوصات المتعددة (Investigations: Present & Need)
  const presentList =
    examData.investigations?.presentList && examData.investigations.presentList.length > 0
      ? examData.investigations.presentList
      : examData.investigations?.present
        ? [
            {
              id: 'p1',
              name: examData.investigations.present,
              revealed: examData.investigations.presentRevealed || '',
            },
          ]
        : [{ id: 'p1', name: '', revealed: '' }];

  const needList =
    examData.investigations?.needList && examData.investigations.needList.length > 0
      ? examData.investigations.needList
      : examData.investigations?.need
        ? [
            {
              id: 'n1',
              name: examData.investigations.need,
              revealed: examData.investigations.needRevealed || '',
            },
          ]
        : [{ id: 'n1', name: '', revealed: '' }];

  const updatePresentItem = (index: number, field: 'name' | 'revealed', value: string) => {
    const updated = [...presentList];
    updated[index] = { ...updated[index], [field]: value };
    onChange((prev) => ({
      ...prev,
      investigations: {
        ...prev.investigations,
        presentList: updated,
        present: updated[0]?.name || '',
        presentRevealed: updated[0]?.revealed || '',
      },
    }));
  };

  const addPresentItem = (prefillName = '') => {
    if (
      prefillName &&
      presentList.length === 1 &&
      !presentList[0].name.trim() &&
      !presentList[0].revealed?.trim()
    ) {
      updatePresentItem(0, 'name', prefillName);
      return;
    }
    const updated = [...presentList, { id: 'p_' + Date.now(), name: prefillName, revealed: '' }];
    onChange((prev) => ({
      ...prev,
      investigations: {
        ...prev.investigations,
        presentList: updated,
        present: updated[0]?.name || '',
        presentRevealed: updated[0]?.revealed || '',
      },
    }));
  };

  const removePresentItem = (index: number) => {
    const updated = presentList.filter((_, i) => i !== index);
    const final = updated.length > 0 ? updated : [{ id: 'p_' + Date.now(), name: '', revealed: '' }];
    onChange((prev) => ({
      ...prev,
      investigations: {
        ...prev.investigations,
        presentList: final,
        present: final[0]?.name || '',
        presentRevealed: final[0]?.revealed || '',
      },
    }));
  };

  const updateNeedItem = (index: number, field: 'name' | 'revealed', value: string) => {
    const updated = [...needList];
    updated[index] = { ...updated[index], [field]: value };
    onChange((prev) => ({
      ...prev,
      investigations: {
        ...prev.investigations,
        needList: updated,
        need: updated[0]?.name || '',
        needRevealed: updated[0]?.revealed || '',
      },
    }));
  };

  const addNeedItem = (prefillName = '') => {
    if (
      prefillName &&
      needList.length === 1 &&
      !needList[0].name.trim() &&
      !needList[0].revealed?.trim()
    ) {
      updateNeedItem(0, 'name', prefillName);
      return;
    }
    const updated = [...needList, { id: 'n_' + Date.now(), name: prefillName, revealed: '' }];
    onChange((prev) => ({
      ...prev,
      investigations: {
        ...prev.investigations,
        needList: updated,
        need: updated[0]?.name || '',
        needRevealed: updated[0]?.revealed || '',
      },
    }));
  };

  const removeNeedItem = (index: number) => {
    const updated = needList.filter((_, i) => i !== index);
    const final = updated.length > 0 ? updated : [{ id: 'n_' + Date.now(), name: '', revealed: '' }];
    onChange((prev) => ({
      ...prev,
      investigations: {
        ...prev.investigations,
        needList: final,
        need: final[0]?.name || '',
        needRevealed: final[0]?.revealed || '',
      },
    }));
  };

  // ملاحظات متابعة يدوية إضافية داخل الزيارة
  const getOrdinalLabel = (n: number) => {
    if (n === 1) return '1st Visit:';
    if (n === 2) return '2nd Visit:';
    if (n === 3) return '3rd Visit:';
    return `${n}th Visit:`;
  };

  const getTodayVisitDate = () => {
    const iso = getClinicTodayDate();
    const [yyyy, mm, dd] = iso.split('-');
    return dd && mm && yyyy ? `${dd}/${mm}/${yyyy}` : iso;
  };

  const visitsList: AdditionalVisit[] =
    examData.additionalVisits && examData.additionalVisits.length > 0
      ? examData.additionalVisits
      : [
          {
            id: 'v2',
            visitNumber: 2,
            label: '2nd Visit:',
            date: '',
            notes: examData.secondVisitNotes || '',
          },
        ];

  const updateVisitField = (
    index: number,
    field: 'date' | 'notes' | 'complaintUpdate' | 'examUpdate' | 'diagnosisUpdate',
    val: string
  ) => {
    const updated = [...visitsList];
    const currentItem = updated[index];
    const shouldAutoFillDate =
      field !== 'date' && val.trim().length > 0 && !String(currentItem?.date || '').trim();

    updated[index] = {
      ...currentItem,
      [field]: val,
      ...(shouldAutoFillDate ? { date: getTodayVisitDate() } : {}),
    };
    onChange((prev) => ({
      ...prev,
      additionalVisits: updated,
      secondVisitNotes: updated[0]?.notes || '',
      thirdVisitNotes: updated[1]?.notes || '',
    }));
  };

  const addVisit = () => {
    const todayStr = getTodayVisitDate();
    const nextNum = visitsList.length + 2;
    const newId = 'v_' + Date.now();
    const updated = [
      ...visitsList,
      {
        id: newId,
        visitNumber: nextNum,
        label: getOrdinalLabel(nextNum),
        date: todayStr,
        notes: '',
      },
    ];
    onChange((prev) => ({
      ...prev,
      additionalVisits: updated,
      secondVisitNotes: updated[0]?.notes || '',
      thirdVisitNotes: updated[1]?.notes || '',
    }));
  };

  const removeVisit = async (index: number) => {
    const target = visitsList[index];
    const hasContent = Boolean(
      target?.notes?.trim() ||
        target?.complaintUpdate?.trim() ||
        target?.examUpdate?.trim() ||
        target?.diagnosisUpdate?.trim()
    );
    if (hasContent) {
      const ok = await appConfirm({
        title: 'تأكيد حذف الزيارة',
        message: 'تحتوي هذه الزيارة على بيانات مسجلة. هل أنت متأكد من حذفها؟',
        confirmText: 'نعم، حذف',
        variant: 'danger',
      });
      if (!ok) return;
    }
    const updated = visitsList
      .filter((_, i) => i !== index)
      .map((v, i) => ({
        ...v,
        visitNumber: i + 2,
        label: getOrdinalLabel(i + 2),
      }));
    onChange((prev) => ({
      ...prev,
      additionalVisits: updated,
      secondVisitNotes: updated[0]?.notes || '',
      thirdVisitNotes: updated[1]?.notes || '',
    }));
  };

  const latestTermsSnapshotRef = useRef<{
    complaint?: string;
    hpi?: string;
    invNames: string[];
  }>({ complaint: '', hpi: '', invNames: [] });
  latestTermsSnapshotRef.current = {
    complaint: examData.complaint || '',
    hpi: examData.historyOfPresentIllness || '',
    invNames: [
      ...(examData.investigations?.presentList || []).map((x) => x?.name || ''),
      ...(examData.investigations?.needList || []).map((x) => x?.name || ''),
      examData.investigations?.present || '',
      examData.investigations?.need || '',
    ].filter(Boolean),
  };

  useEffect(() => {
    if (isPrintOnly) return;
    const onFlush = () => {
      const snap = latestTermsSnapshotRef.current;
      if (snap.complaint) void recordTerms('complaint', snap.complaint);
      if (snap.hpi) void recordTerms('hpi', snap.hpi);
      if (snap.invNames.length > 0) void recordTerms('investigation', snap.invNames);
    };
    window.addEventListener('clinic:flush-clinical-terms', onFlush);
    return () => window.removeEventListener('clinic:flush-clinical-terms', onFlush);
  }, [isPrintOnly, recordTerms]);

  const displayedHistoryCards = showAllOlderCards
    ? unifiedHistoryCards
    : unifiedHistoryCards.slice(0, 10);

  return (
    <FontScaleContext.Provider value={fontScale}>
      <div
        dir="ltr"
        style={{
          zoom: !isPrintOnly && fontScale && fontScale !== 100 ? `${fontScale}%` : undefined,
        }}
        className={
          isPrintOnly
            ? 'w-full text-black font-serif select-text space-y-0 p-0 m-0 relative'
            : 'w-full text-slate-900 select-text space-y-3 print:space-y-0 print:p-0 print:m-0 relative'
        }
      >
        {/* ============================================================== */}
        {/* ترويسة الطباعة الرسمية (تظهر عند الطباعة فقط دون تكرار في الشاشة) */}
        {/* ============================================================== */}
        <div
          dir="rtl"
          className="hidden print:flex items-center justify-between border-b-2 border-black pb-2 mb-2 font-sans"
        >
          <div>
            <h1 className="text-lg font-black">عيادة د. إسلام شكري — جراحة المسالك البولية والتناسلية والذكورة</h1>
            <p className="text-xs font-bold">
              المريض: {patient?.fullName || '—'} ·{' '}
              {patient?.age ? `${patient.age} سنة` : ''}{' '}
              {patient?.gender === 'MALE' ? '· ذكر' : patient?.gender === 'FEMALE' ? '· أنثى' : ''}
              {patient?.phone ? ` · ${patient.phone}` : ''}
            </p>
          </div>
          <div className="text-left text-xs font-mono font-bold">
            <div>File #: {examData.fileNo || '—'}</div>
            <div>Date: {activeEntryDate}</div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* الورقة الأولى (Sheet 1): الحالة، الحيوية، الشكوى، التاريخ، KUB */}
        {/* ============================================================== */}
        <div
          className={`sheet-page-1 ${
            isPrintOnly
              ? 'sheet-print-page w-full'
              : 'space-y-3'
          } transition-all duration-150 origin-top`}
        >
          {/* 0. شريط حالة الزيارة والتاريخ والبيانات الديموغرافية (بدون تكرار اسم المريض) */}
          <section
            dir="rtl"
            className="bg-white rounded-2xl border border-emerald-200/80 border-s-4 border-s-emerald-600 shadow-2xs p-3 space-y-2.5 font-sans print:rounded-none print:border print:border-black print:p-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0B7B5E] text-white font-black text-[11px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse print:hidden" />
                  <span>
                    {isAddedNowMode
                      ? 'البيانات الآن'
                      : `الزيارة الحالية${currentVisitNum > 1 ? ` (#${currentVisitNum})` : ''}`}
                  </span>
                </span>

                <label className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                  <span className="text-[11px] font-black text-emerald-800">رقم الملف (File NO):</span>
                  <input
                    type="text"
                    dir="ltr"
                    readOnly={isPrintOnly}
                    value={examData.fileNo || ''}
                    onChange={(e) => setField('fileNo', e.target.value)}
                    onBlur={(e) => onFileNoCommit?.(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    className="w-16 bg-transparent font-mono font-black text-emerald-950 focus:outline-none"
                  />
                </label>

                {!isPrintOnly ? (
                  <label className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-0.5 text-[11px] font-black text-slate-700">
                    <Calendar className="w-3 h-3 text-[#0B7B5E]" />
                    <span>تاريخ الكشف:</span>
                    <input
                      type="date"
                      dir="ltr"
                      value={activeEntryDate}
                      onChange={(e) => handleActiveDateChange(e.target.value)}
                      className="font-mono font-black text-slate-900 focus:outline-none bg-transparent"
                    />
                  </label>
                ) : (
                  <span dir="ltr" className="font-mono font-bold text-xs">
                    {activeEntryDate}
                  </span>
                )}
              </div>

              {!isPrintOnly && (
                <div className="flex items-center gap-1.5 flex-wrap print:hidden">
                  <button
                    type="button"
                    onClick={handleAddFullVisitEntry}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#074C3A] hover:bg-[#0B7B5E] text-white text-[11px] font-black cursor-pointer"
                    title="حفظ بيانات الزيارة الحالية بالتاريخ وفتح صفحة إدخال جديدة (البيانات الآن)"
                  >
                    <Plus className="w-3 h-3 stroke-[2.5]" />
                    <span>+ زيارة / تفاصيل جديدة بالتاريخ</span>
                  </button>

                  <button
                    type="button"
                    onClick={fillNormalAll}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#074C3A] border border-emerald-300 text-[11px] font-black transition-all cursor-pointer active:scale-95"
                    title="يملأ الحقول الفارغة بالفحص الطبيعي المعتاد في ضغطة واحدة دون مسح ما كتبته"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#0B7B5E]" />
                    <span>Normal All ✓</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsIpssOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-black transition-all cursor-pointer"
                    title="حاسبة مؤشر أعراض البروستاتا الدولي IPSS"
                  >
                    <Calculator className="w-3.5 h-3.5 text-amber-700" />
                    <span>
                      {u.ipss?.totalScore
                        ? `IPSS: ${u.ipss.totalScore}/35 (${u.ipss.severity})`
                        : 'حاسبة IPSS'}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* البيانات الديموغرافية بعناوين ظاهرة (بدون تكرار اسم المريض) */}
            <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
              <label className="flex flex-col gap-0.5">
                <span className="text-[10.5px] font-black text-slate-600">Residence (العنوان):</span>
                <input
                  type="text"
                  readOnly={isPrintOnly}
                  value={examData.residence || ''}
                  onChange={(e) => setField('residence', e.target.value)}
                  placeholder="العنوان / محل الإقامة..."
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10.5px] font-black text-slate-600">Marital Status (الحالة الاجتماعية):</span>
                <input
                  type="text"
                  readOnly={isPrintOnly}
                  value={examData.maritalStatus || ''}
                  onChange={(e) => setField('maritalStatus', e.target.value)}
                  placeholder="Married / Single..."
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10.5px] font-black text-slate-600">Work (العمل):</span>
                <input
                  type="text"
                  readOnly={isPrintOnly}
                  value={examData.work || ''}
                  onChange={(e) => setField('work', e.target.value)}
                  placeholder="الوظيفة..."
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10.5px] font-black text-slate-600">Habits (العادات):</span>
                <input
                  type="text"
                  readOnly={isPrintOnly}
                  value={examData.habits || ''}
                  onChange={(e) => setField('habits', e.target.value)}
                  placeholder="Smoker / Non-smoker..."
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className="text-[10.5px] font-black text-slate-600">Smoking Index (معدل التدخين):</span>
                <input
                  type="text"
                  readOnly={isPrintOnly}
                  value={examData.smokingIndex || ''}
                  onChange={(e) => setField('smokingIndex', e.target.value)}
                  placeholder="Pack-years..."
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </label>
            </div>

            {/* NB (ملاحظات الاستقبال المجمعة) */}
            <div
              id="section-nb"
              dir="rtl"
              className={`space-y-0.5 scroll-mt-24 transition-all duration-300 ${
                !(examData.nb || '').trim() ? 'print:hidden' : ''
              }`}
            >
              <label className="block">
                <span className="text-[10.5px] font-black text-amber-900 block mb-0.5">
                  NB — ملاحظات الاستقبال عند الحجز:
                </span>
                <PaperTextarea
                  rows={1}
                  value={examData.nb || ''}
                  readOnly={isPrintOnly}
                  onChange={(val) => setField('nb', val)}
                  placeholder="ملاحظات الاستقبال عند الحجز (تتجمع تلقائياً)..."
                  className="bg-amber-50/60 border-amber-200"
                />
              </label>
            </div>
          </section>

          {/* 2. الشكوى الرئيسية (Teal) + التاريخ المرضي (Sky) */}
          <section
            dir="ltr"
            className="bg-white rounded-2xl border border-teal-200/80 border-s-4 border-s-teal-600 shadow-2xs p-3 space-y-3 font-sans print:rounded-none print:border print:border-black print:p-2"
          >
            {/* Complaint */}
            <div id="section-complaint" className="space-y-1 scroll-mt-24 transition-all duration-300">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-xs inline-block px-2.5 py-0.5 rounded-lg bg-teal-50 text-teal-900 border border-teal-200 print:bg-transparent print:border-none print:text-black print:p-0 print:underline">
                  Complaint ({isAddedNowMode ? 'البيانات الآن' : 'الزيارة الحالية'}):
                </span>
              </div>
              <label className="block">
                <span className="text-[10.5px] font-black text-slate-600 block mb-0.5">
                  Chief Complaint (الشكوى الرئيسية):
                </span>
                <ClinicalAutocompleteTextarea
                  rows={1}
                  value={examData.complaint || ''}
                  readOnly={isPrintOnly}
                  fontScale={fontScale}
                  suggestions={complaintSuggestions}
                  multiValue={true}
                  emptyHint="الشكاوى المسجلة (الأكثر استخداماً أولاً)"
                  onChange={(val) => setField('complaint', val)}
                  onSelectSuggestion={(text) => void recordTerms('complaint', text)}
                  onBlurCommit={(val) => void recordTerms('complaint', val)}
                  onDeleteSuggestion={(id) => void deleteTerm('complaint', id)}
                  placeholder="اكتب الشكوى أو أول حرف للبحث في الشكاوى المسجلة..."
                />
              </label>
              {!isPrintOnly && complaintTopChips.length > 0 && (
                <QuickChips
                  chips={complaintTopChips}
                  currentValue={examData.complaint}
                  onSelect={(val) => {
                    setField('complaint', val);
                    void recordTerms('complaint', val);
                  }}
                />
              )}
            </div>

            {/* History of present illness */}
            <div
              id="section-history"
              className="pt-2 border-t border-slate-100 border-s-4 border-s-sky-500 ps-2.5 -ms-0.5 space-y-1 scroll-mt-24 transition-all duration-300"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-xs inline-block px-2.5 py-0.5 rounded-lg bg-sky-50 text-sky-900 border border-sky-200 print:bg-transparent print:border-none print:text-black print:p-0 print:underline">
                  History of present illness:
                </span>
                {u.ipss?.totalScore && (
                  <span className="text-[11px] font-black font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-300 print:bg-transparent print:border-black">
                    IPSS: {u.ipss.totalScore}/35 ({u.ipss.severity}) · QoL: {u.ipss.qol}
                  </span>
                )}
              </div>
              <label className="block">
                <span className="text-[10.5px] font-black text-slate-600 block mb-0.5">
                  HPI Details (تفاصيل الشكوى والمدة والأعراض المصاحبة):
                </span>
                <ClinicalAutocompleteTextarea
                  rows={1}
                  value={examData.historyOfPresentIllness || ''}
                  readOnly={isPrintOnly}
                  fontScale={fontScale}
                  suggestions={hpiSuggestions}
                  multiValue={true}
                  emptyHint="تفاصيل HPI المسجلة (الأكثر استخداماً أولاً)"
                  onChange={(val) => setField('historyOfPresentIllness', val)}
                  onSelectSuggestion={(text) => void recordTerms('hpi', text)}
                  onBlurCommit={(val) => void recordTerms('hpi', val)}
                  onDeleteSuggestion={(id) => void deleteTerm('hpi', id)}
                  placeholder="اكتب تفاصيل الشكوى أو أول حرف للاقتراح من المسجل مسبقاً..."
                />
              </label>
              {!isPrintOnly && hpiTopChips.length > 0 && (
                <QuickChips
                  chips={hpiTopChips}
                  currentValue={examData.historyOfPresentIllness}
                  onSelect={(val) => {
                    setField('historyOfPresentIllness', val);
                    void recordTerms('hpi', val);
                  }}
                />
              )}
            </div>

            {/* Past history */}
            <div
              id="section-past-history"
              className="pt-2 border-t border-slate-100 border-s-4 border-s-sky-400 ps-2.5 -ms-0.5 space-y-2 text-[12px] scroll-mt-24 transition-all duration-300"
            >
              <span className="font-black text-xs inline-block px-2.5 py-0.5 rounded-lg bg-sky-50 text-sky-900 border border-sky-200 print:bg-transparent print:border-none print:text-black print:p-0 print:underline">
                Past & Family History (البيانات الثابتة):
              </span>

              <div>
                <label className="block space-y-0.5">
                  <span className="text-[10.5px] font-black text-slate-700 block">
                    Medical Problems (الأمراض المزمنة):
                  </span>
                  <PaperTextarea
                    rows={1}
                    value={examData.medicalProblems || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) => setField('medicalProblems', val)}
                    placeholder="DM, HTN, CKD..."
                  />
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    chips={PAST_MEDICAL_CHIPS}
                    currentValue={examData.medicalProblems}
                    onSelect={(val) => setField('medicalProblems', val)}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="block space-y-0.5">
                  <span className="text-[10.5px] font-black text-slate-700 block">
                    Current Drugs (الأدوية المستمرة):
                  </span>
                  <PaperTextarea
                    rows={1}
                    value={examData.drugs || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) => setField('drugs', val)}
                    placeholder="Anticoagulants, Alpha blockers..."
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-[10.5px] font-black text-rose-800 block print:text-black">
                    Drug Allergies (الحساسية الدوائية):
                  </span>
                  <PaperTextarea
                    rows={1}
                    value={examData.allergies || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) => setField('allergies', val)}
                    placeholder="NKDA / Sulfa / Penicillin..."
                  />
                </label>
              </div>

              <div>
                <label className="block space-y-0.5">
                  <span className="text-[10.5px] font-black text-slate-700 block">
                    Previous Urological Operations (عمليات مسالك سابقة):
                  </span>
                  <PaperTextarea
                    rows={1}
                    value={examData.previousOperationsRelated || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) => setField('previousOperationsRelated', val)}
                    placeholder="URS, PCNL, TURP..."
                  />
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    chips={PAST_URO_OPS_CHIPS}
                    currentValue={examData.previousOperationsRelated}
                    onSelect={(val) => setField('previousOperationsRelated', val)}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="block space-y-0.5">
                  <span className="text-[10.5px] font-black text-slate-700 block">
                    Other Operations (عمليات جراحية أخرى):
                  </span>
                  <PaperTextarea
                    rows={1}
                    value={examData.previousOperationsNotRelated || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) => setField('previousOperationsNotRelated', val)}
                    placeholder="Appendectomy, Hernia..."
                  />
                </label>
                <label className="block space-y-0.5">
                  <span className="text-[10.5px] font-black text-slate-700 block">
                    Family History (التاريخ العائلي):
                  </span>
                  <PaperTextarea
                    rows={1}
                    value={examData.familyHistory || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) => setField('familyHistory', val)}
                    placeholder="Stones, Prostate CA, DM..."
                  />
                </label>
              </div>
            </div>
          </section>

          {/* 3. Kidneys, Ureters & Bladder (KUB) (Emerald) */}
          <section
            id="section-kub"
            dir="ltr"
            className="bg-white rounded-2xl border border-emerald-200/80 border-s-4 border-s-emerald-600 shadow-2xs p-3 space-y-2 scroll-mt-24 font-sans transition-all duration-300 print:rounded-none print:border print:border-black print:p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-black text-xs px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-950 border border-emerald-200 print:bg-transparent print:border-none print:text-black print:p-0 print:underline">
                <Stethoscope className="w-3.5 h-3.5 text-[#0B7B5E] print:hidden" />
                <span>1. Kidneys, Loins & Urinary Bladder (KUB):</span>
              </span>
              {!isPrintOnly && (
                <button
                  type="button"
                  onClick={fillNormalKub}
                  className="text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#074C3A] border border-emerald-200 cursor-pointer print:hidden"
                >
                  ✓ Normal KUB
                </button>
              )}
            </div>

            <label className="block space-y-0.5">
              <span className="font-black text-[10.5px] text-slate-700 block">
                Examination Summary (ملخص الفحص):
              </span>
              <PaperTextarea
                rows={2}
                baseFontSize={13.5}
                value={u.kub.summary !== undefined && u.kub.summary !== '' ? u.kub.summary : summarizeLegacyKub(u)}
                readOnly={isPrintOnly}
                onChange={(val) =>
                  updateUrology((p) => ({
                    ...p,
                    kub: { ...p.kub, summary: val },
                  }))
                }
                placeholder="ملخص فحص الكلى والحالب والمثانة (CVA tenderness, palpable kidney/bladder, scars...)"
              />
            </label>

            <CustomSectionFieldsBlock
              section="kub"
              permanentFields={permanentCustomFields}
              visitFields={visitCustomFields}
              values={customFieldValues}
              isPrintOnly={isPrintOnly}
              fontScale={fontScale}
              onChangeValue={handleCustomFieldValueChange}
              onAddPermanentField={addPermanentCustomField}
              onDeletePermanentField={deletePermanentCustomField}
              onAddVisitField={handleAddVisitCustomField}
              onDeleteVisitField={handleDeleteVisitCustomField}
            />
          </section>
        </div>

        {/* ============================================================== */}
        {/* الورقة الثانية (Sheet 2): البروستاتا، الذكورة، السونار، التحاليل، التشخيص، الزيارات */}
        {/* ============================================================== */}
        <div
          className={`sheet-page-2 ${
            isPrintOnly
              ? 'sheet-print-page w-full'
              : 'space-y-3'
          } transition-all duration-150 origin-top`}
        >
          {/* 4. Prostate (DRE) & External Genitalia (Cyan) */}
          <section
            id="section-prostate"
            dir="ltr"
            className="bg-white rounded-2xl border border-cyan-200/80 border-s-4 border-s-cyan-600 shadow-2xs p-3 space-y-2 scroll-mt-24 font-sans transition-all duration-300 print:rounded-none print:border print:border-black print:p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-xs inline-block px-2.5 py-0.5 rounded-lg bg-cyan-50 text-cyan-950 border border-cyan-200 print:bg-transparent print:border-none print:text-black print:p-0 print:underline">
                2. Prostate (DRE) & External Genitalia:
              </span>
              {!isPrintOnly && (
                <button
                  type="button"
                  onClick={fillNormalProstateGenitalia}
                  className="text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#074C3A] border border-emerald-200 cursor-pointer print:hidden"
                >
                  ✓ Normal DRE
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11.5px]">
              <label className="block space-y-0.5">
                <span className="font-black text-[10.5px] text-slate-700 block">Prostate Size (DRE):</span>
                <PaperTextarea
                  rows={1}
                  baseFontSize={13}
                  value={u.prostateGenitalia.prostateSize || ''}
                  readOnly={isPrintOnly}
                  onChange={(val) =>
                    updateUrology((p) => ({
                      ...p,
                      prostateGenitalia: { ...p.prostateGenitalia, prostateSize: val },
                    }))
                  }
                  placeholder="Normal / Grade I-III..."
                />
              </label>

              <label className="block space-y-0.5">
                <span className="font-black text-[10.5px] text-slate-700 block">Median Sulcus:</span>
                <PaperTextarea
                  rows={1}
                  baseFontSize={13}
                  value={u.prostateGenitalia.medianSulcus || ''}
                  readOnly={isPrintOnly}
                  onChange={(val) =>
                    updateUrology((p) => ({
                      ...p,
                      prostateGenitalia: { ...p.prostateGenitalia, medianSulcus: val },
                    }))
                  }
                  placeholder="Preserved / Obliterated..."
                />
              </label>
            </div>

            <CustomSectionFieldsBlock
              section="prostate"
              permanentFields={permanentCustomFields}
              visitFields={visitCustomFields}
              values={customFieldValues}
              isPrintOnly={isPrintOnly}
              fontScale={fontScale}
              onChangeValue={handleCustomFieldValueChange}
              onAddPermanentField={addPermanentCustomField}
              onDeletePermanentField={deletePermanentCustomField}
              onAddVisitField={handleAddVisitCustomField}
              onDeleteVisitField={handleDeleteVisitCustomField}
            />
          </section>

          {/* 5. Scrotum, Testes & Andrology (Indigo) */}
          <section
            id="section-scrotum"
            dir="ltr"
            className="bg-white rounded-2xl border border-indigo-200/80 border-s-4 border-s-indigo-600 shadow-2xs p-3 space-y-2 scroll-mt-24 font-sans transition-all duration-300 print:rounded-none print:border print:border-black print:p-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-xs inline-block px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-950 border border-indigo-200 print:bg-transparent print:border-none print:text-black print:p-0 print:underline">
                3. Scrotum, Testes & Andrology:
              </span>
              {!isPrintOnly && (
                <button
                  type="button"
                  onClick={fillNormalScrotum}
                  className="text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#074C3A] border border-emerald-200 cursor-pointer print:hidden"
                >
                  ✓ Normal Cord
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11.5px]">
              <div>
                <label className="block space-y-0.5">
                  <span className="font-black text-[10.5px] text-slate-700 block">
                    Rt Cord / Varicocele:
                  </span>
                  <PaperTextarea
                    rows={1}
                    baseFontSize={12.5}
                    value={u.scrotum.rt.varicocele || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        scrotum: { ...p.scrotum, rt: { ...p.scrotum.rt, varicocele: val } },
                      }))
                    }
                    placeholder="None / Grade I-III..."
                  />
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    mode="replace"
                    chips={['None', 'Grade I', 'Grade II', 'Grade III']}
                    currentValue={u.scrotum.rt.varicocele}
                    onSelect={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        scrotum: { ...p.scrotum, rt: { ...p.scrotum.rt, varicocele: val } },
                      }))
                    }
                  />
                )}
              </div>

              <div>
                <label className="block space-y-0.5">
                  <span className="font-black text-[10.5px] text-slate-700 block">
                    Lt Cord / Varicocele:
                  </span>
                  <PaperTextarea
                    rows={1}
                    baseFontSize={12.5}
                    value={u.scrotum.lt.varicocele || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        scrotum: { ...p.scrotum, lt: { ...p.scrotum.lt, varicocele: val } },
                      }))
                    }
                    placeholder="None / Grade I-III..."
                  />
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    mode="replace"
                    chips={['None', 'Grade I', 'Grade II', 'Grade III']}
                    currentValue={u.scrotum.lt.varicocele}
                    onSelect={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        scrotum: { ...p.scrotum, lt: { ...p.scrotum.lt, varicocele: val } },
                      }))
                    }
                  />
                )}
              </div>
            </div>

            <CustomSectionFieldsBlock
              section="scrotum"
              permanentFields={permanentCustomFields}
              visitFields={visitCustomFields}
              values={customFieldValues}
              isPrintOnly={isPrintOnly}
              fontScale={fontScale}
              onChangeValue={handleCustomFieldValueChange}
              onAddPermanentField={addPermanentCustomField}
              onDeletePermanentField={deletePermanentCustomField}
              onAddVisitField={handleAddVisitCustomField}
              onDeleteVisitField={handleDeleteVisitCustomField}
            />
          </section>

          {/* 6. Office Ultrasound, Live Sonar & Uroflowmetry (Cyan) */}
          <section
            id="section-sonar"
            dir="rtl"
            className="bg-white rounded-2xl border border-cyan-200/80 border-s-4 border-s-cyan-600 shadow-2xs p-3 space-y-2.5 scroll-mt-24 font-sans transition-all duration-300 print:rounded-none print:border print:border-black print:p-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-950">
                <Waves className="w-3.5 h-3.5 text-cyan-600 print:hidden" />
                <h2 className="text-xs font-black">
                  4. السونار المباشر والموجات الصوتية ({isAddedNowMode ? 'البيانات الآن' : 'البيانات الحالية'})
                </h2>
              </span>

              {!isPrintOnly && (
                <button
                  type="button"
                  onClick={handleAddNewUltrasoundEntry}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-[11px] font-black cursor-pointer print:hidden"
                  title="حفظ قياسات السونار الحالية بالتاريخ وإدخال قراءة جديدة الآن"
                >
                  <Plus className="w-3 h-3 stroke-[2.5]" />
                  <span>+ سونار / قياسات جديدة بالتاريخ</span>
                </button>
              )}
            </div>

            {!isPrintOnly && sonarWatcher && (
              <SonarLiveHub
                attachedMedia={sonarMedia}
                visitDate={activeEntryDate}
                patientName={patient?.fullName || ''}
                selectedVideoKey={selectedSonarVideo?.key || null}
                videoSummaries={u.ultrasound.videoSummaries}
                onSelectVideo={(info) => {
                  setSelectedSonarVideo(info);
                  setUseGeneralSonarSummary(false);
                }}
                onChangeAttached={(next) => setField('sonarMedia', next)}
                onAfterAttach={onRequestQuickSave}
                isElectronAvailable={sonarWatcher.isElectronAvailable}
                watchState={sonarWatcher.state}
                isWatcherLoading={sonarWatcher.isLoading}
                newFileNames={sonarWatcher.newFileNames}
                latestDetectedFile={sonarWatcher.latestDetectedFile}
                onSelectFolder={sonarWatcher.selectFolder}
                onToggleAutoAttach={sonarWatcher.setAutoAttach}
                onRefreshWatcher={sonarWatcher.refreshState}
                onOpenFolder={sonarWatcher.openFolderInExplorer}
                onOpenExternal={sonarWatcher.openFileExternally}
                onDeleteSharingFiles={sonarWatcher.deleteFilesFromSharing}
                onCleanupOldSharing={sonarWatcher.cleanupOldSharingFiles}
                onMarkSeen={sonarWatcher.markSeen}
              />
            )}

            {/* ملخص الفيديو المحدد أو الملخص العام للسونار */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10.5px] font-black text-slate-700">
                    {isEditingVideoSummary && selectedSonarVideo
                      ? 'ملخص الفيديو المحدد:'
                      : 'ملخص تقرير السونار العام:'}
                  </span>
                  {isEditingVideoSummary && selectedSonarVideo && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-50 border border-cyan-200 text-cyan-950 text-[10.5px] font-black">
                      <Video className="w-3 h-3 text-cyan-600" />
                      <span className="max-w-[240px] truncate">{selectedSonarVideo.title}</span>
                      {selectedSonarVideo.subtitle && (
                        <span dir="ltr" className="font-mono text-[10px] text-cyan-700">
                          ({selectedSonarVideo.subtitle})
                        </span>
                      )}
                    </span>
                  )}
                </div>

                {!isPrintOnly && selectedSonarVideo && (
                  <button
                    type="button"
                    onClick={() => setUseGeneralSonarSummary((v) => !v)}
                    className="text-[10.5px] font-bold text-cyan-700 hover:underline cursor-pointer print:hidden"
                  >
                    {useGeneralSonarSummary
                      ? 'العودة لملخص الفيديو المحدد ↩'
                      : 'عرض/كتابة الملخص العام للسونار'}
                  </button>
                )}
              </div>

              <PaperTextarea
                rows={1}
                value={activeSonarSummaryText}
                readOnly={isPrintOnly}
                onChange={handleActiveSonarSummaryChange}
                placeholder={
                  isEditingVideoSummary && selectedSonarVideo
                    ? `اكتب ملخص الفيديو (${selectedSonarVideo.title})...`
                    : 'ملخص تقرير السونار (KUB / TRUS / Doppler)...'
                }
              />

              {isPrintOnly &&
                sonarMedia.some((m) => String(m.notes || '').trim().length > 0) && (
                  <div className="space-y-0.5 pt-1 text-[11px]">
                    {sonarMedia
                      .filter((m) => String(m.notes || '').trim().length > 0)
                      .map((m) => (
                        <div key={m.id}>
                          <strong>{m.label || m.fileName}:</strong> {m.notes}
                        </div>
                      ))}
                  </div>
                )}
            </div>

            {/* حقول السونار التفصيلية + التلميح السابق */}
            <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[11.5px]">
              <div>
                <label className="block space-y-0.5">
                  <span className="font-black text-[10.5px] text-slate-700 block">Rt Kidney US:</span>
                  <input
                    ref={rtKidneyUsInputRef}
                    type="text"
                    readOnly={isPrintOnly}
                    value={u.ultrasound.rtKidney || ''}
                    onChange={(e) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, rtKidney: e.target.value },
                      }))
                    }
                    placeholder="Normal / HN / Stone..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-cyan-500"
                  />
                  {latestPriorUs?.rtKidney && (
                    <span dir="rtl" className="text-[9.5px] font-mono font-bold text-slate-500 block truncate print:hidden">
                      السابق: {latestPriorUs.rtKidney}
                    </span>
                  )}
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    chips={['Normal', 'Gr I HN', 'Gr II HN', 'Gr III HN', 'Stone']}
                    currentValue={u.ultrasound.rtKidney}
                    onSelect={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, rtKidney: val },
                      }))
                    }
                  />
                )}
              </div>

              <div>
                <label className="block space-y-0.5">
                  <span className="font-black text-[10.5px] text-slate-700 block">Lt Kidney US:</span>
                  <PaperTextarea
                    rows={1}
                    baseFontSize={12.5}
                    value={u.ultrasound.ltKidney || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, ltKidney: val },
                      }))
                    }
                    placeholder="Normal / HN / Stone..."
                  />
                  {latestPriorUs?.ltKidney && (
                    <span dir="rtl" className="text-[9.5px] font-mono font-bold text-slate-500 block truncate print:hidden">
                      السابق: {latestPriorUs.ltKidney}
                    </span>
                  )}
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    chips={['Normal', 'Gr I HN', 'Gr II HN', 'Gr III HN', 'Stone']}
                    currentValue={u.ultrasound.ltKidney}
                    onSelect={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, ltKidney: val },
                      }))
                    }
                  />
                )}
              </div>

              <div>
                <label className="block space-y-0.5">
                  <span className="font-black text-[10.5px] text-slate-700 block">Bladder & PVR (ml):</span>
                  <PaperTextarea
                    rows={1}
                    baseFontSize={12.5}
                    value={u.ultrasound.bladderPvr || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, bladderPvr: val },
                      }))
                    }
                    placeholder="Normal wall / PVR < 50ml..."
                  />
                  {latestPriorUs?.bladderPvr && (
                    <span dir="rtl" className="text-[9.5px] font-mono font-bold text-slate-500 block truncate print:hidden">
                      السابق: {latestPriorUs.bladderPvr}
                    </span>
                  )}
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    chips={['Normal wall', 'PVR < 50ml', 'PVR > 100ml', 'Bladder stone']}
                    currentValue={u.ultrasound.bladderPvr}
                    onSelect={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, bladderPvr: val },
                      }))
                    }
                  />
                )}
              </div>

              <div>
                <label className="block space-y-0.5">
                  <span className="font-black text-[10.5px] text-slate-700 block">Prostate US Size (gm):</span>
                  <PaperTextarea
                    rows={1}
                    baseFontSize={12.5}
                    value={u.ultrasound.prostateSizeGm || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, prostateSizeGm: val },
                      }))
                    }
                    placeholder="Normal <25gm / 40gm..."
                  />
                  {latestPriorUs?.prostateSizeGm && (
                    <span dir="rtl" className="text-[9.5px] font-mono font-bold text-slate-500 block truncate print:hidden">
                      السابق: {latestPriorUs.prostateSizeGm}
                    </span>
                  )}
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    chips={['Normal <25gm', '40gm', '60gm+', 'IPP +ve']}
                    currentValue={u.ultrasound.prostateSizeGm}
                    onSelect={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, prostateSizeGm: val },
                      }))
                    }
                  />
                )}
              </div>

              <div>
                <label className="block space-y-0.5">
                  <span className="font-black text-[10.5px] text-slate-700 block">Uroflowmetry (Qmax):</span>
                  <PaperTextarea
                    rows={1}
                    baseFontSize={12.5}
                    value={u.ultrasound.uroflowQmax || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, uroflowQmax: val },
                      }))
                    }
                    placeholder="Qmax > 15 ml/s..."
                  />
                  {latestPriorUs?.uroflowQmax && (
                    <span dir="rtl" className="text-[9.5px] font-mono font-bold text-slate-500 block truncate print:hidden">
                      السابق: {latestPriorUs.uroflowQmax}
                    </span>
                  )}
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    mode="replace"
                    chips={['Qmax > 15 ml/s', 'Qmax 10-15 ml/s', 'Qmax < 10 ml/s']}
                    currentValue={u.ultrasound.uroflowQmax}
                    onSelect={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, uroflowQmax: val },
                      }))
                    }
                  />
                )}
              </div>

              <div>
                <label className="block space-y-0.5">
                  <span className="font-black text-[10.5px] text-slate-700 block">Scrotal Doppler US:</span>
                  <PaperTextarea
                    rows={1}
                    baseFontSize={12.5}
                    value={u.ultrasound.scrotalDoppler || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, scrotalDoppler: val },
                      }))
                    }
                    placeholder="Normal / Reflux +ve..."
                  />
                  {latestPriorUs?.scrotalDoppler && (
                    <span dir="rtl" className="text-[9.5px] font-mono font-bold text-slate-500 block truncate print:hidden">
                      السابق: {latestPriorUs.scrotalDoppler}
                    </span>
                  )}
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    chips={['Normal', 'Lt Reflux +ve', 'Bilat Reflux +ve']}
                    currentValue={u.ultrasound.scrotalDoppler}
                    onSelect={(val) =>
                      updateUrology((p) => ({
                        ...p,
                        ultrasound: { ...p.ultrasound, scrotalDoppler: val },
                      }))
                    }
                  />
                )}
              </div>
            </div>

            {/* جدول مقارنة قياسات السونار عبر التواريخ */}
            {ultrasoundHistoryRows.length > 0 && (
              <div className="rounded-xl border border-cyan-200/75 bg-cyan-50/20 overflow-hidden print:rounded-none print:border-black print:bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-cyan-50/80 border-b border-cyan-100 text-cyan-950 font-black">
                        <th className="py-1 px-2 whitespace-nowrap">التاريخ / الحالة</th>
                        <th className="py-1 px-2 whitespace-nowrap text-center">Rt Kidney</th>
                        <th className="py-1 px-2 whitespace-nowrap text-center">Lt Kidney</th>
                        <th className="py-1 px-2 whitespace-nowrap text-center">Bladder/PVR</th>
                        <th className="py-1 px-2 whitespace-nowrap text-center">Prostate US</th>
                        <th className="py-1 px-2 whitespace-nowrap text-center">Qmax</th>
                        <th className="py-1 px-2 whitespace-nowrap text-center">Doppler</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cyan-100/70">
                      <tr className="bg-emerald-50/75 font-bold">
                        <td className="py-1 px-2 whitespace-nowrap">
                          <span className="px-1.5 py-0.2 rounded bg-[#0B7B5E] text-white text-[10px] font-black me-1">
                            {isAddedNowMode ? 'البيانات الآن' : 'الحالية'}
                          </span>
                          <span dir="ltr" className="font-mono font-black text-emerald-950">
                            {activeEntryDate}
                          </span>
                        </td>
                        <td dir="ltr" className="py-1 px-2 text-center font-mono">
                          {u.ultrasound.rtKidney || '—'}
                        </td>
                        <td dir="ltr" className="py-1 px-2 text-center font-mono">
                          {u.ultrasound.ltKidney || '—'}
                        </td>
                        <td dir="ltr" className="py-1 px-2 text-center font-mono">
                          {u.ultrasound.bladderPvr || '—'}
                        </td>
                        <td dir="ltr" className="py-1 px-2 text-center font-mono">
                          {u.ultrasound.prostateSizeGm || '—'}
                        </td>
                        <td dir="ltr" className="py-1 px-2 text-center font-mono">
                          {u.ultrasound.uroflowQmax || '—'}
                        </td>
                        <td dir="ltr" className="py-1 px-2 text-center font-mono">
                          {u.ultrasound.scrotalDoppler || '—'}
                        </td>
                      </tr>
                      {ultrasoundHistoryRows.map((row) => (
                        <tr key={row.id} className="bg-white hover:bg-slate-50/70">
                          <td className="py-1 px-2 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <span className="px-1.5 py-0.2 rounded bg-cyan-50 border border-cyan-200 text-cyan-900 text-[10px] font-black">
                                {row.badgeText}
                              </span>
                              {row.isEditableDate && !isPrintOnly ? (
                                <input
                                  type="date"
                                  dir="ltr"
                                  value={row.date}
                                  onChange={(e) => handleUpdateDatedEntryDate(row.id, e.target.value)}
                                  className="font-mono font-bold text-slate-700 bg-transparent border-b border-dotted border-slate-300 focus:outline-none text-[10.5px]"
                                />
                              ) : (
                                <span dir="ltr" className="font-mono font-bold text-slate-700">
                                  {row.date || '—'}
                                </span>
                              )}
                              {row.isDeletable && !isPrintOnly && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDatedEntry(row.id, row.date)}
                                  className="text-slate-300 hover:text-rose-600 cursor-pointer print:hidden"
                                  title="حذف"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </td>
                          <td dir="ltr" className="py-1 px-2 text-center font-mono font-bold">
                            {row.us.rtKidney || '—'}
                          </td>
                          <td dir="ltr" className="py-1 px-2 text-center font-mono font-bold">
                            {row.us.ltKidney || '—'}
                          </td>
                          <td dir="ltr" className="py-1 px-2 text-center font-mono font-bold">
                            {row.us.bladderPvr || '—'}
                          </td>
                          <td dir="ltr" className="py-1 px-2 text-center font-mono font-bold">
                            {row.us.prostateSizeGm || '—'}
                          </td>
                          <td dir="ltr" className="py-1 px-2 text-center font-mono font-bold">
                            {row.us.uroflowQmax || '—'}
                          </td>
                          <td dir="ltr" className="py-1 px-2 text-center font-mono font-bold">
                            {row.us.scrotalDoppler || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          {/* 7. Investigations (Orange) */}
          <section
            id="section-investigations"
            dir="ltr"
            className="bg-white rounded-2xl border border-orange-200/80 border-s-4 border-s-orange-500 shadow-2xs p-3 space-y-2 text-[12px] scroll-mt-24 font-sans transition-all duration-300 print:rounded-none print:border print:border-black print:p-2"
          >
            <span className="inline-flex items-center gap-1.5 font-black text-xs px-2.5 py-0.5 rounded-lg bg-orange-50 text-orange-950 border border-orange-200 print:bg-transparent print:border-none print:text-black print:p-0 print:underline">
              <FlaskConical className="w-3.5 h-3.5 text-orange-600 print:hidden" />
              <span>Investigations (التحاليل والأشعة):</span>
            </span>

            {/* Present */}
            <div className="space-y-1.5 pl-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[11px] text-slate-800 uppercase">- Present:</span>
                {!isPrintOnly && (
                  <button
                    type="button"
                    onClick={() => addPresentItem('')}
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#0B7B5E] hover:text-[#074C3A] cursor-pointer print:hidden"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ Add Present</span>
                  </button>
                )}
              </div>

              {presentList.map((item, idx) => (
                <div key={item.id || idx} className="grid grid-cols-12 gap-2 items-end">
                  <label className="col-span-6 flex flex-col gap-0.5">
                    <span className="text-[10px] font-black text-slate-600">
                      {idx + 1}. Investigation Name:
                    </span>
                    <ClinicalAutocompleteTextarea
                      rows={1}
                      baseFontSize={12}
                      value={item.name || ''}
                      readOnly={isPrintOnly}
                      fontScale={fontScale}
                      suggestions={investigationSuggestions}
                      multiValue={false}
                      emptyHint="قائمة التحاليل والأشعة المسجلة (اكتب مثلاً CT...)"
                      onChange={(val) => updatePresentItem(idx, 'name', val)}
                      onSelectSuggestion={(text) => void recordTerms('investigation', text)}
                      onBlurCommit={(val) => void recordTerms('investigation', val)}
                      onDeleteSuggestion={(id) => void deleteTerm('investigation', id)}
                      placeholder="Urine Analysis / CT KUB / PSA..."
                      className="text-[11.5px]"
                    />
                  </label>
                  <div className="col-span-6 flex items-end gap-1">
                    <label className="flex-1 flex flex-col gap-0.5">
                      <span className="text-[10px] font-black text-slate-600">Revealed / Result:</span>
                      <PaperTextarea
                        rows={1}
                        value={item.revealed || ''}
                        readOnly={isPrintOnly}
                        onChange={(val) => updatePresentItem(idx, 'revealed', val)}
                        placeholder="Results / Findings..."
                        className="text-[11.5px]"
                      />
                    </label>
                    {!isPrintOnly && presentList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removePresentItem(idx)}
                        title="حذف هذا الفحص"
                        className="text-slate-400 hover:text-rose-600 transition-colors p-1.5 cursor-pointer print:hidden"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {!isPrintOnly && investigationTopChips.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5 print:hidden">
                  {investigationTopChips.slice(0, 8).map((inv) => (
                    <button
                      key={`pres-${inv}`}
                      type="button"
                      onClick={() => {
                        addPresentItem(inv);
                        void recordTerms('investigation', inv);
                      }}
                      className="px-2 py-0.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-[#E3F5EE] hover:border-[#0B7B5E] text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      + {inv}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Need */}
            <div className="space-y-1.5 pl-1 pt-1.5 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[11px] text-slate-800 uppercase">- Need:</span>
                {!isPrintOnly && (
                  <button
                    type="button"
                    onClick={() => addNeedItem('')}
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#0B7B5E] hover:text-[#074C3A] cursor-pointer print:hidden"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ Add Need</span>
                  </button>
                )}
              </div>

              {needList.map((item, idx) => (
                <div key={item.id || idx} className="grid grid-cols-12 gap-2 items-end">
                  <label className="col-span-6 flex flex-col gap-0.5">
                    <span className="text-[10px] font-black text-slate-600">
                      {idx + 1}. Needed Investigation:
                    </span>
                    <ClinicalAutocompleteTextarea
                      rows={1}
                      baseFontSize={12}
                      value={item.name || ''}
                      readOnly={isPrintOnly}
                      fontScale={fontScale}
                      suggestions={investigationSuggestions}
                      multiValue={false}
                      emptyHint="قائمة التحاليل والأشعة المسجلة (اكتب مثلاً CT...)"
                      onChange={(val) => updateNeedItem(idx, 'name', val)}
                      onSelectSuggestion={(text) => void recordTerms('investigation', text)}
                      onBlurCommit={(val) => void recordTerms('investigation', val)}
                      onDeleteSuggestion={(id) => void deleteTerm('investigation', id)}
                      placeholder="Investigation needed..."
                      className="text-[11.5px]"
                    />
                  </label>
                  <div className="col-span-6 flex items-end gap-1">
                    <label className="flex-1 flex flex-col gap-0.5">
                      <span className="text-[10px] font-black text-slate-600">Notes / Target:</span>
                      <PaperTextarea
                        rows={1}
                        value={item.revealed || ''}
                        readOnly={isPrintOnly}
                        onChange={(val) => updateNeedItem(idx, 'revealed', val)}
                        placeholder="Results if any..."
                        className="text-[11.5px]"
                      />
                    </label>
                    {!isPrintOnly && needList.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeNeedItem(idx)}
                        title="حذف هذا الفحص"
                        className="text-slate-400 hover:text-rose-600 transition-colors p-1.5 cursor-pointer print:hidden"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {!isPrintOnly && investigationTopChips.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5 print:hidden">
                  {investigationTopChips.map((inv) => (
                    <button
                      key={`need-${inv}`}
                      type="button"
                      onClick={() => {
                        addNeedItem(inv);
                        void recordTerms('investigation', inv);
                      }}
                      className="px-2 py-0.5 rounded-lg border border-orange-200 bg-orange-50/60 hover:bg-orange-100 text-[10px] font-bold text-orange-950 cursor-pointer"
                    >
                      + {inv}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 8. Diagnosis, Treatment (Drug names only per date) & Procedures (Purple) */}
          <section
            id="section-diagnosis"
            dir="rtl"
            className="bg-white rounded-2xl border border-purple-200/80 border-s-4 border-s-purple-600 shadow-2xs p-3 space-y-2.5 scroll-mt-24 font-sans transition-all duration-300 print:rounded-none print:border print:border-black print:p-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-black text-xs px-2.5 py-0.5 rounded-lg bg-purple-50 text-purple-950 border border-purple-200 print:bg-transparent print:border-none print:text-black print:p-0 print:underline">
                <FileText className="w-3.5 h-3.5 text-purple-600 print:hidden" />
                <span>
                  Diagnosis, Treatment & Plan ({isAddedNowMode ? 'البيانات الآن' : 'الزيارة الحالية'}):
                </span>
              </span>
              {!isPrintOnly && onGoToPrescription && (
                <button
                  type="button"
                  onClick={onGoToPrescription}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0B7B5E] hover:bg-[#09634C] text-white text-xs font-black cursor-pointer print:hidden"
                >
                  <Pill className="w-3.5 h-3.5" />
                  <span>الروشتة (Rx)</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
              <div className="md:col-span-3 space-y-0.5">
                <label className="block space-y-0.5">
                  <span className="text-[10.5px] font-black text-slate-600 block">
                    التشخيص الطبي (Diagnosis):
                  </span>
                  <PaperTextarea
                    rows={1}
                    value={examData.diagnosis || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) => setField('diagnosis', val)}
                    placeholder="اكتب التشخيص الطبي للحالة أو اختر من التشخيصات الشائعة..."
                    baseFontSize={14}
                  />
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    chips={DIAGNOSIS_CHIPS}
                    currentValue={examData.diagnosis}
                    onSelect={(val) => setField('diagnosis', val)}
                  />
                )}
              </div>

              <label className="flex flex-col gap-0.5">
                <span className="text-[10.5px] font-black text-slate-600">موعد المتابعة (Follow up):</span>
                <input
                  type="text"
                  readOnly={isPrintOnly}
                  value={examData.followUpDate || ''}
                  onChange={(e) => setField('followUpDate', e.target.value)}
                  placeholder="مثال: بعد أسبوعين..."
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 font-bold text-slate-900 focus:outline-none focus:border-[#0B7B5E]"
                />
              </label>
            </div>

            {/* Treatment: أسماء الأدوية فقط في سطر واحد لكل تاريخ (بدون جرعات أو إرشادات) */}
            <div className="rounded-xl bg-emerald-50/45 border border-emerald-200 px-2.5 py-1.5 space-y-0.5">
              <span className="text-[10.5px] font-black text-emerald-950 block">
                العلاج (Treatment — أسماء الأدوية بالتاريخ):
              </span>
              {treatmentDrugsByDate.length > 0 ? (
                treatmentDrugsByDate.map((group) => (
                  <div
                    key={group.date}
                    className="text-[11px] leading-snug font-bold text-slate-900 truncate"
                    title={`${formatShortDate(group.date)}: ${group.drugNames.join(' • ')}`}
                  >
                    <span dir="ltr" className="font-mono font-black text-[#074C3A] me-1.5">
                      {formatShortDate(group.date)}:
                    </span>
                    <span>{group.drugNames.join(' • ')}</span>
                  </div>
                ))
              ) : (
                <p className="text-[11px] text-slate-400 italic print:hidden">
                  تظهر هنا أسماء الأدوية المكتوبة في الروشتة تلقائياً مرتبة بالتاريخ فور إضافتها...
                </p>
              )}
            </div>

            {/* Procedures / Operations & Stent Data */}
            <div dir="ltr" className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100">
              <div>
                <label className="block space-y-0.5">
                  <span className="text-[10.5px] font-black text-slate-700 block">
                    Procedure / Operation Needed:
                  </span>
                  <PaperTextarea
                    rows={1}
                    value={examData.operationNeeded || ''}
                    readOnly={isPrintOnly}
                    onChange={(val) => setField('operationNeeded', val)}
                    placeholder="العملية أو المنظار المطلوب إن وجد..."
                    className="text-[12px]"
                  />
                </label>
                {!isPrintOnly && (
                  <QuickChips
                    chips={PROCEDURE_CHIPS}
                    currentValue={examData.operationNeeded}
                    onSelect={(val) => setField('operationNeeded', val)}
                  />
                )}
              </div>

              <label className="block space-y-0.5">
                <span className="text-[10.5px] font-black text-slate-700 block">
                  Operative / Stent Data:
                </span>
                <PaperTextarea
                  rows={1}
                  value={examData.operativeData || ''}
                  readOnly={isPrintOnly}
                  onChange={(val) => setField('operativeData', val)}
                  placeholder="تفاصيل التدخل الجراحي، مقاس ونوع الدعامة، وتاريخ رفعها..."
                  className="text-[12px]"
                />
              </label>
            </div>
          </section>

          {/* 9. سجل المريض الكامل بالتاريخ في نفس الصفحة (Amber) */}
          <section
            id="section-visits"
            dir="rtl"
            className="bg-white rounded-2xl border border-amber-200/80 border-s-4 border-s-amber-500 shadow-2xs p-3 space-y-2 scroll-mt-24 font-sans transition-all duration-300 print:rounded-none print:border print:border-black print:p-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-950">
                <CalendarClock className="w-3.5 h-3.5 text-amber-700 print:hidden" />
                <h2 className="text-xs font-black">
                  5. سجل المريض الكامل بالتاريخ ({unifiedHistoryCards.length})
                </h2>
              </span>

              {!isPrintOnly && (
                <div className="flex items-center gap-2 print:hidden">
                  {unifiedHistoryCards.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const anyOpen = displayedHistoryCards.some((c) => !collapsedHistoryIds[c.id]);
                        const nextMap: Record<string, boolean> = {};
                        if (anyOpen) {
                          for (const c of displayedHistoryCards) nextMap[c.id] = true;
                        }
                        setCollapsedHistoryIds(nextMap);
                      }}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {displayedHistoryCards.some((c) => !collapsedHistoryIds[c.id])
                        ? 'طيّ الكل ▲'
                        : 'عرض الكل ▼'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowQuickAdditionalVisits((v) => !v)}
                    className="text-[11px] font-bold text-slate-500 hover:text-[#0B7B5E] cursor-pointer"
                  >
                    {showQuickAdditionalVisits ? 'إخفاء المتابعة اليدوية ▲' : '+ ملاحظات متابعة'}
                  </button>
                </div>
              )}
            </div>

            {unifiedHistoryCards.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                هذه أول زيارة مسجلة للمريض. كل زيارة قادمة أو قراءة جديدة تُضاف بالتاريخ ستظهر هنا ملمومة في نفس الصفحة.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 overflow-hidden">
                {displayedHistoryCards.map((card) => {
                  const isCollapsed = !isPrintOnly && Boolean(collapsedHistoryIds[card.id]);

                  const usParts: string[] = [];
                  if (card.ultrasound?.rtKidney) usParts.push(`Rt K: ${card.ultrasound.rtKidney}`);
                  if (card.ultrasound?.ltKidney) usParts.push(`Lt K: ${card.ultrasound.ltKidney}`);
                  if (card.ultrasound?.bladderPvr) usParts.push(`UB/PVR: ${card.ultrasound.bladderPvr}`);
                  if (card.ultrasound?.prostateSizeGm) usParts.push(`Prostate: ${card.ultrasound.prostateSizeGm}`);
                  if (card.ultrasound?.uroflowQmax) usParts.push(`Qmax: ${card.ultrasound.uroflowQmax}`);
                  if (card.ultrasound?.scrotalDoppler) usParts.push(`Doppler: ${card.ultrasound.scrotalDoppler}`);

                  return (
                    <div key={card.id} className="bg-white text-[11.5px]">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedHistoryIds((prev) => ({ ...prev, [card.id]: !isCollapsed }))
                        }
                        className="w-full px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-start bg-slate-50/80 hover:bg-slate-100/80 cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`font-black px-1.5 py-0.2 rounded border text-[10.5px] ${card.badgeClass}`}
                          >
                            {card.badgeText}
                          </span>
                          <span dir="ltr" className="font-mono font-black text-slate-800">
                            {card.date || '—'}
                          </span>
                          {card.time && (
                            <span dir="ltr" className="font-mono text-[10px] text-slate-400">
                              {card.time}
                            </span>
                          )}
                          {card.diagnosis && (
                            <span className="font-black text-purple-900">• {card.diagnosis}</span>
                          )}
                        </div>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-slate-400 transition-transform print:hidden ${
                            !isCollapsed ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {!isCollapsed && (
                        <div className="px-3 py-1.5 space-y-1 text-slate-800 leading-snug">
                          {card.complaint && (
                            <div>
                              <strong className="text-slate-600">الشكوى:</strong> {card.complaint}
                              {card.historyOfPresentIllness ? ` — ${card.historyOfPresentIllness}` : ''}
                            </div>
                          )}
                          {(card.kubSummary || card.prostateSummary || card.scrotumSummary || card.customFieldsSummary) && (
                            <div>
                              <strong className="text-emerald-800">الفحص:</strong>{' '}
                              <span dir="ltr" className="font-mono">
                                {[card.kubSummary, card.prostateSummary, card.scrotumSummary, card.customFieldsSummary]
                                  .filter(Boolean)
                                  .join(' | ')}
                              </span>
                            </div>
                          )}
                          {(usParts.length > 0 ||
                            card.ultrasound?.summary ||
                            (card.sonarMedia?.length || 0) > 0) && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <strong className="text-cyan-900">السونار:</strong>
                              {usParts.length > 0 && (
                                <span dir="ltr" className="font-mono font-bold">
                                  {usParts.join(' · ')}
                                </span>
                              )}
                              {card.ultrasound?.summary && <span>· {card.ultrasound.summary}</span>}
                              {(card.sonarMedia?.length || 0) > 0 &&
                                !isPrintOnly &&
                                card.sonarMedia!.map((m) => (
                                  <button
                                    key={m.id || m.fileName}
                                    type="button"
                                    onClick={() => setPreviewHistorySonar(m)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-900 text-[10.5px] font-bold cursor-pointer print:hidden"
                                    title={m.notes || m.fileName}
                                  >
                                    {m.kind === 'video' ? (
                                      <Play className="w-2.5 h-2.5" />
                                    ) : (
                                      <ImageIcon className="w-2.5 h-2.5" />
                                    )}
                                    <span className="max-w-[180px] truncate">{m.fileName}</span>
                                    {m.notes && (
                                      <span className="text-emerald-700 font-black">· {m.notes}</span>
                                    )}
                                  </button>
                                ))}
                            </div>
                          )}
                          {card.investigationsSummary && (
                            <div>
                              <strong className="text-orange-800">الفحوصات:</strong>{' '}
                              <span dir="ltr">{card.investigationsSummary}</span>
                            </div>
                          )}
                          {(card.prescriptionItems?.length || 0) > 0 && (
                            <div className="text-[11px]">
                              <strong className="text-emerald-900">العلاج:</strong>{' '}
                              {card.prescriptionItems!
                                .map((it) => String(it?.drugName || '').trim())
                                .filter(Boolean)
                                .join(' • ')}
                            </div>
                          )}
                          {(card.operationNeeded || card.operativeData) && (
                            <div className="text-[11px] text-slate-700">
                              <strong className="text-purple-900">التدخل الجراحي:</strong>{' '}
                              {[card.operationNeeded, card.operativeData].filter(Boolean).join(' · ')}
                            </div>
                          )}
                          {card.followUpDate && (
                            <div className="text-slate-600 text-[11px]">
                              <span>المتابعة: {card.followUpDate}</span>
                            </div>
                          )}
                          {card.additionalVisits &&
                            card.additionalVisits.some((av) => String(av.notes || '').trim()) &&
                            card.additionalVisits
                              .filter((av) => String(av.notes || '').trim())
                              .map((av, idx) => (
                                <div key={idx} className="text-slate-700">
                                  <strong className="text-purple-900">
                                    {av.label || 'متابعة'} ({av.date || '—'}):
                                  </strong>{' '}
                                  {av.notes}
                                </div>
                              ))}
                        </div>
                      )}
                    </div>
                  );
                })}

                {!isPrintOnly && unifiedHistoryCards.length > 10 && (
                  <div className="p-2 flex justify-center bg-slate-50 print:hidden">
                    <button
                      type="button"
                      onClick={() => setShowAllOlderCards((v) => !v)}
                      className="px-3 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-black cursor-pointer"
                    >
                      {showAllOlderCards
                        ? 'إخفاء الزيارات الأقدم ▲'
                        : `عرض جميع السجلات (${unifiedHistoryCards.length}) ▼`}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ملاحظات متابعة يدوية سريعة داخل الزيارة */}
            {showQuickAdditionalVisits && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-700">ملاحظات متابعة إضافية:</span>
                  {!isPrintOnly && (
                    <button
                      type="button"
                      onClick={addVisit}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-950 text-[11px] font-bold border border-amber-200 cursor-pointer print:hidden"
                    >
                      <Plus className="w-3 h-3" />
                      <span>+ سطر متابعة</span>
                    </button>
                  )}
                </div>

                {visitsList.map((visit, idx) => {
                  const vKey = String(visit.id || idx);
                  const isCollapsed = !isPrintOnly && Boolean(collapsedVisitIds[vKey]);
                  const showStructured =
                    Boolean(expandedStructuredVisitIds[vKey]) ||
                    Boolean(
                      visit.complaintUpdate?.trim() ||
                        visit.examUpdate?.trim() ||
                        visit.diagnosisUpdate?.trim()
                    );

                  return (
                    <div
                      key={vKey}
                      className="space-y-1.5 border border-slate-200 rounded-xl p-2 bg-slate-50/60"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          {!isPrintOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedVisitIds((prev) => ({ ...prev, [vKey]: !prev[vKey] }))
                              }
                              className="p-0.5 rounded text-slate-500 hover:bg-slate-200 cursor-pointer"
                            >
                              <ChevronDown
                                className={`w-3.5 h-3.5 transition-transform ${!isCollapsed ? 'rotate-180' : ''}`}
                              />
                            </button>
                          )}
                          <span dir="ltr" className="text-xs font-black text-purple-900">
                            {visit.label || getOrdinalLabel(visit.visitNumber || idx + 2)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {!isPrintOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedStructuredVisitIds((prev) => ({
                                  ...prev,
                                  [vKey]: !prev[vKey],
                                }))
                              }
                              className="text-[10px] font-bold px-2 py-0.5 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 cursor-pointer"
                            >
                              {showStructured ? 'إخفاء الحقول المفصلة' : '+ حقول مفصلة'}
                            </button>
                          )}
                          <label className="inline-flex items-center gap-1">
                            <span className="text-[10px] font-black text-slate-600">التاريخ:</span>
                            <input
                              type="text"
                              dir="ltr"
                              readOnly={isPrintOnly}
                              value={visit.date || ''}
                              onChange={(e) => updateVisitField(idx, 'date', e.target.value)}
                              placeholder="DD/MM/YYYY"
                              className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-xs font-mono font-bold focus:outline-none"
                            />
                          </label>
                          {!isPrintOnly && visitsList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeVisit(idx)}
                              className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {!isCollapsed && (
                        <div className="space-y-1.5">
                          {showStructured && (
                            <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
                              <label className="flex flex-col gap-0.5">
                                <span className="font-bold text-slate-600">Complaint:</span>
                                <PaperTextarea
                                  rows={1}
                                  baseFontSize={12}
                                  value={visit.complaintUpdate || ''}
                                  readOnly={isPrintOnly}
                                  onChange={(val) => updateVisitField(idx, 'complaintUpdate', val)}
                                  placeholder="الشكوى في الزيارة..."
                                />
                              </label>
                              <label className="flex flex-col gap-0.5">
                                <span className="font-bold text-slate-600">Exam / US:</span>
                                <PaperTextarea
                                  rows={1}
                                  baseFontSize={12}
                                  value={visit.examUpdate || ''}
                                  readOnly={isPrintOnly}
                                  onChange={(val) => updateVisitField(idx, 'examUpdate', val)}
                                  placeholder="الفحص أو السونار..."
                                />
                              </label>
                              <label className="flex flex-col gap-0.5">
                                <span className="font-bold text-slate-600">Diagnosis:</span>
                                <PaperTextarea
                                  rows={1}
                                  baseFontSize={12}
                                  value={visit.diagnosisUpdate || ''}
                                  readOnly={isPrintOnly}
                                  onChange={(val) => updateVisitField(idx, 'diagnosisUpdate', val)}
                                  placeholder="التشخيص / القرار..."
                                />
                              </label>
                            </div>
                          )}

                          <label className="block space-y-0.5">
                            <span className="text-[10px] font-black text-slate-600 block">
                              ملاحظات المتابعة:
                            </span>
                            <PaperTextarea
                              rows={1}
                              value={visit.notes || ''}
                              readOnly={isPrintOnly}
                              onChange={(val) => updateVisitField(idx, 'notes', val)}
                              placeholder="اكتب ملاحظات المتابعة..."
                              baseFontSize={12}
                            />
                          </label>

                          {!isPrintOnly && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {VISIT_PROGRESS_CHIPS.map((chip) => (
                                <button
                                  key={chip}
                                  type="button"
                                  onClick={() => {
                                    const cur = (visit.notes || '').trim();
                                    const next = cur
                                      ? cur.includes(chip)
                                        ? cur
                                        : `${cur} • ${chip}`
                                      : chip;
                                    updateVisitField(idx, 'notes', next);
                                  }}
                                  className="px-2 py-0.5 rounded-lg border border-purple-200 bg-white hover:bg-purple-50 text-[10px] font-bold text-purple-900 cursor-pointer"
                                >
                                  + {chip}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* توقيع الطبيب عند الطباعة */}
            <div className="hidden print:flex pt-2 border-t border-black items-center justify-between text-xs font-bold">
              <span>التاريخ: {activeEntryDate}</span>
              <span>توقيع الطبيب: {doctor?.name || 'د. إسلام شكري'}</span>
            </div>
          </section>
        </div>

        {/* معاينة فيديوهات/صور السونار السابقة داخل نفس الصفحة */}
        {!isPrintOnly && previewHistorySonar && (
          <div
            dir="rtl"
            className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
            onClick={() => setPreviewHistorySonar(null)}
          >
            <div
              className="relative max-w-4xl w-full bg-slate-900 rounded-3xl overflow-hidden border border-slate-700 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3 bg-slate-950/80 border-b border-slate-800 text-white text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-black truncate">{previewHistorySonar.fileName}</span>
                  {(previewHistorySonar.visitDate || previewHistorySonar.capturedAt) && (
                    <span dir="ltr" className="font-mono text-[11px] bg-cyan-900/70 text-cyan-200 px-2 py-0.5 rounded">
                      {previewHistorySonar.visitDate || String(previewHistorySonar.capturedAt).slice(0, 10)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={previewHistorySonar.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>فتح منفصل</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewHistorySonar(null)}
                    className="p-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="p-3 flex items-center justify-center bg-black min-h-[320px] max-h-[75vh]">
                {previewHistorySonar.kind === 'video' ? (
                  <video
                    src={previewHistorySonar.url}
                    controls
                    autoPlay
                    className="max-h-[70vh] w-full rounded-xl"
                  />
                ) : (
                  <img
                    src={previewHistorySonar.url}
                    alt={previewHistorySonar.fileName}
                    className="max-h-[70vh] w-auto object-contain rounded-xl"
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* حاسبة IPSS المنبثقة */}
        <IpssCalculatorModal
          isOpen={isIpssOpen}
          onClose={() => setIsIpssOpen(false)}
          initialScores={u.ipss?.scores}
          initialQol={u.ipss?.qol}
          onApply={(data) => {
            updateUrology((p) => ({ ...p, ipss: data }));
            const ipssTag = `IPSS: ${data.totalScore}/35 (${data.severity}), QoL: ${data.qol}`;
            const curHpi = (examData.historyOfPresentIllness || '').trim();
            const cleanedHpi = curHpi.replace(/IPSS:\s*\d+\/35\s*\([^)]+\),\s*QoL:\s*\d+/gi, '').replace(/\s*•\s*$/, '').trim();
            setField('historyOfPresentIllness', cleanedHpi ? `${cleanedHpi} • ${ipssTag}` : ipssTag);
            toast.success(`تم تطبيق نتيجة ${ipssTag}`);
          }}
        />
      </div>
    </FontScaleContext.Provider>
  );
}
