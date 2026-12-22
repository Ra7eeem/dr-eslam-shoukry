'use client';

import React, { useState } from 'react';
import { DrawingCanvasOverlay } from './drawing-canvas-overlay';
import { DrawingSnapshot } from '../types/ent-examination.types';
import { useAppLocale } from '@/shared/hooks/use-app-locale';
import { Calculator, X, Check } from 'lucide-react';

/**
 * رسومات تشريحية تفاعلية لعيادة المسالك البولية والتناسلية والذكورة
 * تدعم الرسم الحر بالقلم والممحاة وحفظ لقطات متعددة بتواريخ الزيارات
 */

export function KubAnatomyDiagram({
  drawing,
  onSaveDrawing,
  drawingHistory = [],
  onAddSnapshot,
  readOnly = false,
}: {
  drawing?: string;
  onSaveDrawing?: (dataUrl: string) => void;
  drawingHistory?: DrawingSnapshot[];
  onAddSnapshot?: (snapshot: DrawingSnapshot) => void;
  readOnly?: boolean;
}) {
  const { dir, tr } = useAppLocale();

  return (
    <div className="flex flex-col items-center justify-center p-1.5 bg-slate-50/70 border border-slate-200 rounded-2xl select-none print:border-none print:p-0 print:bg-transparent w-full">
      <div className="text-center mb-1 flex items-center gap-2">
        <span className="font-serif text-xl sm:text-2xl font-black text-black underline decoration-double underline-offset-4 tracking-wide">
          KUB Anatomy
        </span>
        <span dir={dir} className="text-[10px] font-bold text-[#0B7B5E] print:hidden">
          {tr('(متاح الرسم على الكلى والحالب والمثانة ✍️)', '(Pen Drawing Enabled ✍️)')}
        </span>
      </div>

      <DrawingCanvasOverlay
        initialDrawing={drawing}
        onSaveDrawing={onSaveDrawing}
        drawingHistory={drawingHistory}
        onAddSnapshot={onAddSnapshot}
        width={420}
        height={270}
        readOnly={readOnly}
      >
        <div dir="ltr" className="relative w-full h-full flex items-center justify-center text-slate-900">
          <svg
            viewBox="0 0 420 270"
            className="w-full h-full"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Central Spine / Anatomical Reference (Subtle Dashed Line) */}
            <line
              x1="210"
              y1="14"
              x2="210"
              y2="255"
              stroke="#CBD5E1"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />

            {/* Side Labels */}
            <text x="52" y="28" fontSize="16" fontWeight="900" fontFamily="serif" fill="#0F172A">
              Rt
            </text>
            <text x="348" y="28" fontSize="16" fontWeight="900" fontFamily="serif" fill="#0F172A">
              Lt
            </text>

            {/* Right Kidney (slightly lower anatomically) */}
            <g stroke="#1E293B" strokeWidth="2.4" fill="#FEF2F2" fillOpacity="0.6">
              <path d="M138 56 C106 46, 82 68, 84 102 C86 136, 114 150, 140 134 C150 128, 152 114, 143 106 C136 100, 136 90, 143 84 C151 77, 150 61, 138 56 Z" />
            </g>
            {/* Right Kidney Pelvis & Calyces */}
            <path
              d="M114 78 Q128 88 144 96 M110 96 Q126 96 144 96 M115 115 Q128 106 144 96"
              stroke="#64748B"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Left Kidney (slightly higher anatomically) */}
            <g stroke="#1E293B" strokeWidth="2.4" fill="#FEF2F2" fillOpacity="0.6">
              <path d="M282 46 C314 36, 338 58, 336 92 C334 126, 306 140, 280 124 C270 118, 268 104, 277 96 C284 90, 284 80, 277 74 C269 67, 270 51, 282 46 Z" />
            </g>
            {/* Left Kidney Pelvis & Calyces */}
            <path
              d="M306 68 Q292 78 276 86 M310 86 Q294 86 276 86 M305 105 Q292 96 276 86"
              stroke="#64748B"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Right Ureter */}
            <path
              d="M144 96 C158 102, 162 128, 165 154 C168 178, 174 196, 188 212"
              stroke="#1E293B"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Left Ureter */}
            <path
              d="M276 86 C262 92, 258 122, 255 150 C252 176, 246 196, 232 212"
              stroke="#1E293B"
              strokeWidth="2.2"
              strokeLinecap="round"
            />

            {/* Urinary Bladder */}
            <path
              d="M174 202 C170 184, 250 184, 246 202 C252 222, 236 240, 210 242 C184 240, 168 222, 174 202 Z"
              stroke="#1E293B"
              strokeWidth="2.4"
              fill="#EFF6FF"
              fillOpacity="0.65"
            />

            {/* Bladder Base / Prostate Outline */}
            <path
              d="M196 242 C194 252, 200 258, 210 258 C220 258, 226 252, 224 242"
              stroke="#475569"
              strokeWidth="1.8"
              strokeDasharray="3 2"
              fill="#F8FAFC"
            />

            {/* Subtle Urethra Line */}
            <line x1="210" y1="242" x2="210" y2="266" stroke="#1E293B" strokeWidth="1.8" />

            {/* Reference Micro-Labels */}
            <text x="150" y="156" fontSize="9.5" fontWeight="700" fill="#64748B">
              Rt Ureter
            </text>
            <text x="230" y="156" fontSize="9.5" fontWeight="700" fill="#64748B">
              Lt Ureter
            </text>
            <text x="210" y="217" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#1E293B">
              Bladder
            </text>
          </svg>
        </div>
      </DrawingCanvasOverlay>
    </div>
  );
}

export function ProstateBladderDiagram({
  selectedGrade,
  onSelectGrade,
  drawing,
  onSaveDrawing,
  drawingHistory = [],
  onAddSnapshot,
  readOnly = false,
}: {
  selectedGrade?: string;
  onSelectGrade?: (val: string) => void;
  drawing?: string;
  onSaveDrawing?: (dataUrl: string) => void;
  drawingHistory?: DrawingSnapshot[];
  onAddSnapshot?: (snapshot: DrawingSnapshot) => void;
  readOnly?: boolean;
}) {
  const { dir, tr } = useAppLocale();

  const grades = [
    { id: 'Normal', label: 'Normal' },
    { id: 'Mild (+)', label: '+ Mild' },
    { id: 'Moderate (++)', label: '++ Mod' },
    { id: 'Marked (+++)', label: '+++ Marked' },
    { id: 'Hard / Nodular', label: 'Nodular' },
  ];

  return (
    <div className="flex flex-col items-center justify-center p-2 bg-slate-50/70 border border-slate-200 rounded-2xl select-none print:border-none print:p-0 print:bg-transparent w-full">
      <span
        dir={dir}
        className="text-[11px] font-black text-[#074C3A] uppercase tracking-wider mb-1 print:hidden"
      >
        {tr('البروستاتا وعنق المثانة (متاح الرسم ✍️)', 'Prostate & Bladder Neck (Pen Drawing ✍️)')}
      </span>

      <DrawingCanvasOverlay
        initialDrawing={drawing}
        onSaveDrawing={onSaveDrawing}
        drawingHistory={drawingHistory}
        onAddSnapshot={onAddSnapshot}
        width={300}
        height={210}
        readOnly={readOnly}
      >
        <div dir="ltr" className="relative w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 300 210" className="w-full h-full" fill="none">
            {/* Bladder Lower Dome */}
            <path
              d="M72 24 C65 76, 108 106, 150 106 C192 106, 235 76, 228 24"
              stroke="#1E293B"
              strokeWidth="2.4"
              fill="#EFF6FF"
              fillOpacity="0.65"
            />
            <text x="150" y="56" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1E293B">
              Bladder Neck
            </text>

            {/* Prostate Lobes */}
            <path
              d="M112 102 C86 112, 86 154, 118 164 C136 169, 146 164, 150 158 C154 164, 164 169, 182 164 C214 154, 214 112, 188 102 Z"
              stroke="#1E293B"
              strokeWidth="2.4"
              fill="#FEF3C7"
              fillOpacity="0.55"
            />
            {/* Median Sulcus / Prostatic Urethra */}
            <line x1="150" y1="92" x2="150" y2="200" stroke="#0F172A" strokeWidth="2.2" />
            <line
              x1="150"
              y1="104"
              x2="150"
              y2="158"
              stroke="#64748B"
              strokeWidth="1.4"
              strokeDasharray="3 2"
            />

            {/* External Sphincter */}
            <ellipse cx="150" cy="176" rx="18" ry="6" stroke="#334155" strokeWidth="1.8" fill="#E2E8F0" />

            <text x="114" y="138" textAnchor="middle" fontSize="10" fontWeight="800" fill="#334155">
              Rt Lobe
            </text>
            <text x="186" y="138" textAnchor="middle" fontSize="10" fontWeight="800" fill="#334155">
              Lt Lobe
            </text>
            <text x="150" y="204" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#475569">
              Urethra
            </text>
          </svg>
        </div>
      </DrawingCanvasOverlay>

      {!readOnly && (
        <div dir={dir} className="flex flex-wrap items-center justify-center gap-1 mt-2 print:hidden">
          {grades.map((g) => {
            const isSelected = selectedGrade === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectGrade?.(g.id)}
                className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-[#0B7B5E] text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ScrotumAnatomyDiagram({
  drawing,
  onSaveDrawing,
  drawingHistory = [],
  onAddSnapshot,
  readOnly = false,
}: {
  drawing?: string;
  onSaveDrawing?: (dataUrl: string) => void;
  drawingHistory?: DrawingSnapshot[];
  onAddSnapshot?: (snapshot: DrawingSnapshot) => void;
  readOnly?: boolean;
}) {
  const { dir, tr } = useAppLocale();

  return (
    <div className="flex flex-col items-center justify-center p-2 bg-slate-50/70 border border-slate-200 rounded-2xl select-none print:border-none print:p-0 print:bg-transparent w-full">
      <span
        dir={dir}
        className="text-[11px] font-black text-[#074C3A] uppercase tracking-wider mb-1 print:hidden"
      >
        {tr('الخصيتان والحبل المنوي (متاح الرسم ✍️)', 'Testes & Spermatic Cord (Pen Drawing ✍️)')}
      </span>

      <DrawingCanvasOverlay
        initialDrawing={drawing}
        onSaveDrawing={onSaveDrawing}
        drawingHistory={drawingHistory}
        onAddSnapshot={onAddSnapshot}
        width={320}
        height={210}
        readOnly={readOnly}
      >
        <div dir="ltr" className="relative w-full h-full flex items-center justify-center">
          <svg viewBox="0 0 320 210" className="w-full h-full" fill="none">
            <text x="42" y="24" fontSize="15" fontWeight="900" fontFamily="serif" fill="#0F172A">
              Rt
            </text>
            <text x="262" y="24" fontSize="15" fontWeight="900" fontFamily="serif" fill="#0F172A">
              Lt
            </text>

            {/* Scrotal Sac Outline */}
            <path
              d="M72 42 C58 100, 58 175, 114 192 C142 200, 156 186, 160 176 C164 186, 178 200, 206 192 C262 175, 262 100, 248 42"
              stroke="#64748B"
              strokeWidth="1.8"
              strokeDasharray="4 3"
              fill="#F8FAFC"
            />
            {/* Median Raphe */}
            <line x1="160" y1="70" x2="160" y2="176" stroke="#CBD5E1" strokeWidth="1.4" strokeDasharray="3 3" />

            {/* Rt Spermatic Cord & Pampiniform Plexus */}
            <path d="M104 20 L104 102 M112 20 L112 102" stroke="#1E293B" strokeWidth="1.8" />
            <path d="M108 38 C100 50, 116 62, 108 74 C100 84, 116 94, 108 102" stroke="#3B82F6" strokeWidth="1.4" />
            {/* Rt Testis */}
            <ellipse cx="108" cy="140" rx="26" ry="36" stroke="#1E293B" strokeWidth="2.4" fill="#FFFBEB" />
            {/* Rt Epididymis */}
            <path
              d="M90 106 C76 114, 74 152, 92 170"
              stroke="#0F172A"
              strokeWidth="3.2"
              strokeLinecap="round"
            />

            {/* Lt Spermatic Cord & Pampiniform Plexus */}
            <path d="M208 20 L208 108 M216 20 L216 108" stroke="#1E293B" strokeWidth="1.8" />
            <path d="M212 38 C204 50, 220 62, 212 74 C204 86, 220 96, 212 106" stroke="#3B82F6" strokeWidth="1.4" />
            {/* Lt Testis (anatomically slightly lower) */}
            <ellipse cx="212" cy="146" rx="26" ry="36" stroke="#1E293B" strokeWidth="2.4" fill="#FFFBEB" />
            {/* Lt Epididymis */}
            <path
              d="M230 112 C244 120, 246 158, 228 176"
              stroke="#0F172A"
              strokeWidth="3.2"
              strokeLinecap="round"
            />

            <text x="108" y="144" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1E293B">
              Rt Testis
            </text>
            <text x="212" y="150" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1E293B">
              Lt Testis
            </text>
          </svg>
        </div>
      </DrawingCanvasOverlay>
    </div>
  );
}

const IPSS_QUESTIONS = [
  {
    id: 0,
    ar: '1. عدم تفريغ المثانة بالكامل بعد التبول',
    en: '1. Incomplete emptying sensation',
  },
  {
    id: 1,
    ar: '2. تكرار التبول خلال أقل من ساعتين',
    en: '2. Frequency (urinating < 2 hrs)',
  },
  {
    id: 2,
    ar: '3. تقطع تيار البول أثناء التبول',
    en: '3. Intermittency (stopping & starting)',
  },
  {
    id: 3,
    ar: '4. صعوبة تأجيل التبول (إلحاح بولي)',
    en: '4. Urgency (difficult to postpone)',
  },
  {
    id: 4,
    ar: '5. ضعف اندفاع وتيار البول',
    en: '5. Weak urinary stream',
  },
  {
    id: 5,
    ar: '6. الحزق أو الضغط لبدء التبول',
    en: '6. Straining to begin urination',
  },
  {
    id: 6,
    ar: '7. عدد مرات الاستيقاظ ليلاً للتبول (Nocturia)',
    en: '7. Nocturia (times waking up at night)',
  },
];

export function IpssCalculatorModal({
  isOpen,
  onClose,
  initialScores,
  initialQol,
  onApply,
}: {
  isOpen: boolean;
  onClose: () => void;
  initialScores?: number[];
  initialQol?: string;
  onApply: (data: { totalScore: string; severity: string; qol: string; scores: number[] }) => void;
}) {
  const { dir, tr } = useAppLocale();
  const [scores, setScores] = useState<number[]>(() =>
    Array.isArray(initialScores) && initialScores.length === 7 ? initialScores : [0, 0, 0, 0, 0, 0, 0]
  );
  const [qol, setQol] = useState<string>(initialQol || '3');

  if (!isOpen) return null;

  const total = scores.reduce((a, b) => a + (Number(b) || 0), 0);
  const severity = total <= 7 ? 'Mild' : total <= 19 ? 'Moderate' : 'Severe';
  const severityAr = total <= 7 ? 'بسيطة' : total <= 19 ? 'متوسطة' : 'شديدة';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
      dir={dir}
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[#E3F5EE] text-[#0B7B5E] flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base text-[#074C3A]">
                {tr('مؤشر أعراض البروستاتا الدولي (IPSS Score)', 'International Prostate Symptom Score (IPSS)')}
              </h3>
              <p className="text-[11px] text-slate-500 font-bold">
                {tr('اضغط على الدرجة (0 إلى 5) لكل عرض لحساب الشدة تلقائياً', 'Tap 0–5 for each symptom to compute severity')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {IPSS_QUESTIONS.map((q, idx) => (
            <div
              key={q.id}
              className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <span className="text-xs font-bold text-slate-800">{tr(q.ar, q.en)}</span>
              <div className="flex items-center gap-1 shrink-0">
                {[0, 1, 2, 3, 4, 5].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() =>
                      setScores((prev) => prev.map((s, i) => (i === idx ? val : s)))
                    }
                    className={`w-8 h-8 rounded-lg text-xs font-black transition-all cursor-pointer ${
                      scores[idx] === val
                        ? 'bg-[#0B7B5E] text-white shadow-xs scale-105'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-emerald-50'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
          ))}

          {/* Quality of Life */}
          <div className="p-2.5 rounded-2xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-black text-amber-950">
              {tr('تأثير الأعراض على جودة الحياة (QoL 0–6):', 'Quality of Life due to urinary symptoms (QoL 0–6):')}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {['0', '1', '2', '3', '4', '5', '6'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQol(val)}
                  className={`w-7 h-7 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    qol === val
                      ? 'bg-amber-600 text-white shadow-xs scale-105'
                      : 'bg-white border border-amber-200 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#E3F5EE] border border-[#CBE7DB] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#074C3A]">
              {tr('النتيجة الإجمالية:', 'Total Score:')}
            </span>
            <span className="text-lg font-black font-mono text-[#074C3A]">{total} / 35</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                total <= 7
                  ? 'bg-emerald-600 text-white'
                  : total <= 19
                  ? 'bg-amber-500 text-white'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {severity} ({severityAr})
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              onApply({
                totalScore: String(total),
                severity,
                qol,
                scores,
              });
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B7B5E] hover:bg-[#09634C] text-white text-xs font-black shadow-xs cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{tr('تطبيق النتيجة في الكشف', 'Apply to Exam Sheet')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
