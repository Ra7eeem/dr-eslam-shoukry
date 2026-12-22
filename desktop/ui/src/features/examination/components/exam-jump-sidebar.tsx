'use client';

import React from 'react';

interface ExamJumpSidebarProps {
  activeTab: 'exam' | 'prescription';
  onJumpToSection: (sectionId: string, focusSelector?: string) => void;
  onGoToPrescription: () => void;
  fontScale?: number;
  onFontScaleChange?: (scale: number) => void;
  sonarNewCount?: number;
  sonarWatching?: boolean;
}

const JUMP_SECTIONS: Array<{
  id: string;
  letter: string;
  sectionId: string;
  focusSelector: string;
  title: string;
  tooltip: string;
  colorClass: string;
}> = [
  {
    id: 'vitals',
    letter: 'V',
    sectionId: 'section-vitals',
    focusSelector: 'input, textarea',
    title: 'العلامات الحيوية Vitals (اضغط V أو Alt+V)',
    tooltip: 'Vital Signs (V)',
    colorClass: 'bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-800 border-rose-200',
  },
  {
    id: 'complaint',
    letter: 'C',
    sectionId: 'section-complaint',
    focusSelector: 'textarea',
    title: 'الشكوى Complaint (اضغط C أو Alt+C)',
    tooltip: 'Complaint (C)',
    colorClass: 'bg-teal-50 hover:bg-teal-600 hover:text-white text-teal-800 border-teal-200',
  },
  {
    id: 'history',
    letter: 'H',
    sectionId: 'section-history',
    focusSelector: 'textarea',
    title: 'التاريخ المرضي History (اضغط H أو Alt+H)',
    tooltip: 'History of Illness (H)',
    colorClass: 'bg-sky-50 hover:bg-sky-600 hover:text-white text-sky-800 border-sky-200',
  },
  {
    id: 'kub',
    letter: 'K',
    sectionId: 'section-kub',
    focusSelector: 'textarea, input',
    title: 'الكلى والمثانة KUB (اضغط K أو Alt+K)',
    tooltip: 'Kidneys & KUB (K)',
    colorClass: 'bg-emerald-50 hover:bg-[#0B7B5E] hover:text-white text-[#0B7B5E] border-emerald-200',
  },
  {
    id: 'prostate',
    letter: 'G',
    sectionId: 'section-prostate',
    focusSelector: 'textarea, input',
    title: 'البروستاتا والأعضاء التناسلية (اضغط G أو Alt+G)',
    tooltip: 'Prostate & Genitalia (G)',
    colorClass: 'bg-cyan-50 hover:bg-cyan-700 hover:text-white text-cyan-800 border-cyan-200',
  },
  {
    id: 'scrotum',
    letter: 'U',
    sectionId: 'section-scrotum',
    focusSelector: 'textarea, input',
    title: 'الخصيتين والذكورة Scrotum (اضغط U أو Alt+U)',
    tooltip: 'Scrotum & Testes (U)',
    colorClass: 'bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-800 border-indigo-200',
  },
  {
    id: 'sonar',
    letter: 'S',
    sectionId: 'section-sonar',
    focusSelector: 'textarea, input',
    title: 'السونار المباشر والموجات الصوتية Sonar & US (اضغط S أو Alt+S)',
    tooltip: 'Live Sonar & US (S)',
    colorClass: 'bg-cyan-50 hover:bg-cyan-600 hover:text-white text-cyan-900 border-cyan-300',
  },
  {
    id: 'investigations',
    letter: 'I',
    sectionId: 'section-investigations',
    focusSelector: 'textarea, input',
    title: 'التحاليل والفحوصات Investigations (اضغط I أو Alt+I)',
    tooltip: 'Investigations (I)',
    colorClass: 'bg-orange-50 hover:bg-orange-600 hover:text-white text-orange-800 border-orange-200',
  },
  {
    id: 'diagnosis',
    letter: 'D',
    sectionId: 'section-diagnosis',
    focusSelector: 'textarea, input',
    title: 'التشخيص والعلاج Diagnosis (اضغط D أو Alt+D)',
    tooltip: 'Diagnosis & Plan (D)',
    colorClass: 'bg-purple-50 hover:bg-purple-600 hover:text-white text-purple-800 border-purple-200',
  },
  {
    id: 'visits',
    letter: 'F',
    sectionId: 'section-visits',
    focusSelector: 'textarea, input',
    title: 'سجل المريض والزيارات بالتاريخ (اضغط F أو Alt+F)',
    tooltip: 'Visits History (F)',
    colorClass: 'bg-amber-50 hover:bg-amber-600 hover:text-white text-amber-800 border-amber-200',
  },
];

/**
 * شريط التنقل السريع (JUMP) الموحد بين شاشة كشف المسالك البولية والروشتة الطبية
 */
export function ExamJumpSidebar({
  activeTab,
  onJumpToSection,
  onGoToPrescription,
  fontScale = 100,
  onFontScaleChange,
  sonarNewCount = 0,
  sonarWatching = false,
}: ExamJumpSidebarProps) {
  return (
    <aside
      dir="ltr"
      aria-label="اختصارات الانتقال السريع"
      className="sticky top-[62px] md:top-20 z-30 print:hidden shrink-0 w-full md:w-10 flex flex-row md:flex-col flex-wrap items-center justify-center gap-1 p-1 md:py-1.5 bg-white/95 backdrop-blur-md border border-slate-200 rounded-xl shadow-md transition-all"
    >
      <div className="text-[8px] font-black text-slate-400 uppercase tracking-wider px-1 md:pb-1 md:border-b border-slate-200 text-center select-none font-sans">
        JUMP
      </div>

      {JUMP_SECTIONS.map((sec) => {
        const isSonar = sec.id === 'sonar';
        return (
          <button
            key={sec.id}
            type="button"
            onClick={() => onJumpToSection(sec.sectionId, sec.focusSelector)}
            title={sec.title}
            className={`group relative w-7 h-7 rounded-lg border flex items-center justify-center font-black text-xs font-sans transition-all cursor-pointer active:scale-95 ${
              isSonar && sonarNewCount > 0
                ? 'bg-cyan-600 text-white border-cyan-500 ring-2 ring-cyan-300 animate-pulse'
                : sec.colorClass
            }`}
          >
            <span>{sec.letter}</span>
            {isSonar && sonarNewCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[15px] h-[15px] px-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center border border-white">
                {sonarNewCount}
              </span>
            )}
            {isSonar && sonarNewCount === 0 && sonarWatching && (
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 border border-white" />
            )}
            <span className="hidden md:block absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-[10px] font-bold rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity shadow-lg z-50 font-sans">
              {sec.tooltip}
            </span>
          </button>
        );
      })}

      {/* Rx -> الانتقال الفوري للروشتة */}
      <button
        type="button"
        onClick={onGoToPrescription}
        title="الروشتة الطبية (اضغط Alt+R)"
        className={`group relative w-7 h-7 rounded-lg border flex items-center justify-center font-black text-[10px] font-sans transition-all cursor-pointer shadow-xs active:scale-95 md:mt-0.5 ${
          activeTab === 'prescription'
            ? 'bg-[#074C3A] text-white border-emerald-300 ring-2 ring-emerald-500/40'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-400'
        }`}
      >
        <span>Rx</span>
        <span className="hidden md:block absolute left-full ml-2 px-2 py-1 bg-slate-900 text-white text-[10px] font-bold rounded-md whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity shadow-lg z-50 font-sans">
          الروشتة الطبية (Alt+R)
        </span>
      </button>

      {/* أزرار تكبير وتصغير حجم الخط */}
      {onFontScaleChange && (
        <div className="flex flex-row md:flex-col items-center gap-1 md:pt-1 md:border-t border-slate-200 md:mt-0.5 pl-1 md:pl-0 border-l md:border-l-0 select-none font-sans">
          <button
            type="button"
            onClick={() => onFontScaleChange(Math.min(140, fontScale + 10))}
            title="تكبير خط الاستمارة (A+)"
            className="w-7 h-6 rounded-md bg-amber-50 hover:bg-amber-500 hover:text-white text-amber-900 border border-amber-200 flex items-center justify-center font-black text-[10px] transition-all cursor-pointer active:scale-95"
          >
            A+
          </button>
          <button
            type="button"
            onClick={() => onFontScaleChange(100)}
            title="إعادة ضبط حجم الخط 100%"
            className="text-[9px] font-black font-mono text-slate-600 hover:text-amber-800 transition-colors cursor-pointer px-0.5"
          >
            {fontScale}%
          </button>
          <button
            type="button"
            onClick={() => onFontScaleChange(Math.max(80, fontScale - 10))}
            title="تصغير خط الاستمارة (A-)"
            className="w-7 h-6 rounded-md bg-amber-50 hover:bg-amber-500 hover:text-white text-amber-900 border border-amber-200 flex items-center justify-center font-black text-[10px] transition-all cursor-pointer active:scale-95"
          >
            A-
          </button>
        </div>
      )}
    </aside>
  );
}
