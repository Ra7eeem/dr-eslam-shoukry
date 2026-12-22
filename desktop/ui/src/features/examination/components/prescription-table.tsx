'use client';

import React from 'react';
import { Plus, Trash2, Pill, Printer, Sparkles } from 'lucide-react';
import { useAppLocale } from '@/shared/hooks/use-app-locale';
import { PrescriptionMedicine } from '../types/ent-examination.types';

interface PrescriptionTableProps {
  items: PrescriptionMedicine[];
  onChange: (items: PrescriptionMedicine[]) => void;
  onPrint?: () => void;
}

const COMMON_UROLOGY_DRUGS: Array<Omit<PrescriptionMedicine, 'id'>> = [
  { drugName: 'Tamsulin 0.4mg', dose: '1 كبسولة', frequency: 'مرة واحدة مساءً', duration: 'شهر', instructions: 'بعد العشاء بنصف ساعة' },
  { drugName: 'Ciprobay 500mg', dose: '1 قرص', frequency: 'كل 12 ساعة', duration: '7 أيام', instructions: 'مع كوب ماء كامل' },
  { drugName: 'Rowatinex', dose: '1 كبسولة', frequency: '3 مرات يومياً', duration: 'أسبوعين', instructions: 'قبل الأكل مع الإكثار من الماء' },
  { drugName: 'Uricol Effervescent', dose: '1 كيس في نصف كوب ماء', frequency: '3 مرات يومياً', duration: 'أسبوعين', instructions: 'قبل الأكل بنصف ساعة' },
  { drugName: 'Monuril 3gm', dose: '1 كيس في نصف كوب ماء', frequency: 'مرة واحدة قبل النوم', duration: 'يوم واحد', instructions: 'بعد تفريغ المثانة' },
  { drugName: 'Vesicare 5mg', dose: '1 قرص', frequency: 'مرة واحدة يومياً', duration: 'شهر', instructions: 'لتحكم أفضل في المثانة' },
  { drugName: 'Voltaren 75mg Ampoule', dose: 'حقنة عضل', frequency: 'عند اللزوم', duration: '3 أيام', instructions: 'عند المغص الكلوي الحاد' },
];

export function PrescriptionTable({ items, onChange, onPrint }: PrescriptionTableProps) {
  const { dir, tr } = useAppLocale();

  const addItem = () => {
    const newItem: PrescriptionMedicine = {
      id: Math.random().toString(36).substring(2, 9),
      drugName: '',
      dose: '',
      frequency: '',
      duration: '',
      instructions: '',
    };
    onChange([...items, newItem]);
  };

  const updateItem = (id: string, field: keyof PrescriptionMedicine, value: string) => {
    onChange(
      items.map((it) => (it.id === id ? { ...it, [field]: value } : it))
    );
  };

  const removeItem = (id: string) => {
    onChange(items.filter((it) => it.id !== id));
  };

  const addQuickDrug = (drug: Omit<PrescriptionMedicine, 'id'>) => {
    const newItem: PrescriptionMedicine = {
      ...drug,
      id: Math.random().toString(36).substring(2, 9),
    };
    onChange([...items, newItem]);
  };

  return (
    <div className="space-y-4" dir={dir}>
      {/* رأس قسم الروشتة والأدوية السريعة */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Pill className="w-5 h-5 text-[#0B7B5E]" />
          <h4 className="font-black text-sm text-[#074C3A]">
            {tr('العلاج والروشتة الطبية (Rx)', 'Treatment & Prescription (Rx)')}
          </h4>
          <span className="px-2 py-0.5 rounded-full bg-[#E3F5EE] text-[#0B7B5E] text-xs font-bold">
            {tr(`${items.length} أصناف`, `${items.length} ${items.length === 1 ? 'item' : 'items'}`)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onPrint && (
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>{tr('طباعة الروشتة', 'Print Prescription')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={addItem}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B7B5E] hover:bg-[#09634C] active:scale-95 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{tr('إضافة دواء جديد', 'Add New Medication')}</span>
          </button>
        </div>
      </div>

      {/* اختصارات أدوية المسالك البولية الأكثر شيوعاً */}
      <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl">
        <div className="flex items-center gap-1.5 mb-2 text-xs font-bold text-slate-500">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>{tr('أدوية مسالك بولية سريعة شائعة بالعيادة (اضغط للإضافة الفورية):', 'Common urology clinic medications (click to add):')}</span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {COMMON_UROLOGY_DRUGS.map((d, i) => (
            <button
              key={i}
              type="button"
              onClick={() => addQuickDrug(d)}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#D0E5DC] hover:bg-[#E3F5EE]/50 text-[11px] font-bold text-slate-700 transition-all cursor-pointer shadow-2xs"
            >
              + {d.drugName}
            </button>
          ))}
        </div>
      </div>

      {/* جدول الأدوية */}
      {items.length === 0 ? (
        <div className="p-8 border-2 border-dashed border-slate-200 rounded-2xl text-center text-slate-400 text-xs font-medium">
          {tr(
            'لم يتم إضافة أي أدوية بعد. اضغط على «إضافة دواء جديد» أو اختر من الأدوية السريعة أعلاه.',
            'No medications added yet. Click "Add New Medication" or choose from the quick drugs above.'
          )}
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white shadow-2xs">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500 font-black">
                <th className="py-2.5 px-3 text-start w-10">#</th>
                <th className="py-2.5 px-3 text-start min-w-[180px]">{tr('اسم الدواء', 'Drug Name')}</th>
                <th className="py-2.5 px-3 text-start min-w-[110px]">{tr('الجرعة', 'Dose')}</th>
                <th className="py-2.5 px-3 text-start min-w-[120px]">{tr('التكرار', 'Frequency')}</th>
                <th className="py-2.5 px-3 text-start min-w-[90px]">{tr('المدة', 'Duration')}</th>
                <th className="py-2.5 px-3 text-start min-w-[160px]">{tr('ملاحظات وتعليمات', 'Instructions')}</th>
                <th className="py-2.5 px-3 text-center w-12">{tr('حذف', 'Delete')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-50/50">
                  <td className="py-2 px-3 font-mono font-bold text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      placeholder={tr('مثال: Augmentin 1gm', 'e.g. Augmentin 1gm')}
                      value={item.drugName}
                      onChange={(e) => updateItem(item.id, 'drugName', e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-bold text-[#074C3A] focus:outline-none focus:border-[#0B7B5E]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      placeholder={tr('مثال: 1 قرص', 'e.g. 1 tablet')}
                      value={item.dose}
                      onChange={(e) => updateItem(item.id, 'dose', e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium focus:outline-none focus:border-[#0B7B5E]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      placeholder={tr('مثال: كل 12 ساعة', 'e.g. Every 12 hours')}
                      value={item.frequency}
                      onChange={(e) => updateItem(item.id, 'frequency', e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium focus:outline-none focus:border-[#0B7B5E]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      placeholder={tr('مثال: 7 أيام', 'e.g. 7 days')}
                      value={item.duration}
                      onChange={(e) => updateItem(item.id, 'duration', e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium focus:outline-none focus:border-[#0B7B5E]"
                    />
                  </td>
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      placeholder={tr('مثال: بعد الأكل', 'e.g. After meals')}
                      value={item.instructions || ''}
                      onChange={(e) => updateItem(item.id, 'instructions', e.target.value)}
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium focus:outline-none focus:border-[#0B7B5E]"
                    />
                  </td>
                  <td className="py-2 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      title={tr('حذف', 'Delete')}
                      className="w-7 h-7 mx-auto rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-all cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

