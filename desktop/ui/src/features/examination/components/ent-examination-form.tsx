'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  ArrowLeft,
  Save,
  CheckCircle2,
  Printer,
  FileDown,
  Stethoscope,
  Pill,
  FileText,
  User,
  Clock,
  Check,
  AlertCircle,
  LogIn,
  ExternalLink,
  Phone,
  Radio,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAppLocale } from '@/shared/hooks/use-app-locale';
import {
  EntExaminationData,
  PreviousVisitSummary,
  SonarMediaAttachment,
} from '../types/ent-examination.types';
import { getClinicTodayDate } from '@/shared/utils/clinic-date';
import { useSonarWatcher } from '../hooks/use-sonar-watcher';
import {
  encodeFrameUrlsToWebmBlob,
  compressImageBlobToJpegIfNeeded,
} from '../utils/dicom-browser-utils';
import {
  formatReceptionNotesForNb,
  ReceptionBookingNoteItem,
} from '../utils/reception-notes';
import { UrologyPaperSheet } from './urology-paper-sheet';
import { ExamJumpSidebar } from './exam-jump-sidebar';
import { PrescriptionView, PrintablePrescriptionSlip } from './prescription-view';
import { emitClinicSyncEvent } from '@/shared/utils/search.utils';
import { syncUntrackedClinicNotes } from '../utils/saved-notes';
import { usePrescriptionLayout } from '../hooks/use-prescription-layout';
import {
  saveAppointmentExaminationAction,
  finishAndSubmitExamAction,
  getPatientPrescriptionHistoryAction,
} from '../apis/examination.action';
import { admitAppointmentAction } from '@/features/appointments/apis/appointment.action';
import { updatePatientAction } from '@/features/patient/apis/patient.action';
import { setActiveHeaderPatient } from '@/shared/utils/active-patient-header';
import { appConfirm } from '@/shared/components/confirm-dialog-provider';

interface EntExaminationFormProps {
  appointment: any;
  patient: any;
  doctor: any;
  visit: any;
  receptionNotes?: ReceptionBookingNoteItem[];
  previousVisits?: PreviousVisitSummary[];
}

export function EntExaminationForm({
  appointment,
  patient,
  doctor,
  visit,
  receptionNotes = [],
  previousVisits = [],
}: EntExaminationFormProps) {
  const { isAr, dir, tr } = useAppLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams?.get('tab');

  // الحالة النشطة: 'exam' (شيت الكشف الطبي) أو 'prescription' (الروشتة)
  const [activeTab, setActiveTab] = useState<'exam' | 'prescription'>(
    requestedTab === 'prescription' ? 'prescription' : 'exam'
  );

  // هدف الطباعة: 'exam' (شيت الكشف طبق الأصل الورقي) أو 'prescription' (الروشتة الطبية)
  const [printTarget, setPrintTarget] = useState<'exam' | 'prescription'>(
    requestedTab === 'prescription' ? 'prescription' : 'exam'
  );
  const [rxPrintMode, setRxPrintMode] = useState<'full' | 'plain'>('full');
  const [rxPrintPageMode, setRxPrintPageMode] = useState<'all' | 'front' | 'back'>('all');
  const [externalRxPrintReq, setExternalRxPrintReq] = useState<{ seq: number; mode: 'full' | 'plain' } | null>(null);

  // الحالة الابتدائية لبيانات الفحص
  const existingExam = visit?.entExamination || {};
  const defaultFileNo =
    (patient as any)?.fileNumber ||
    existingExam.fileNo ||
    (patient?.id ? patient.id.slice(-4) : '101');

  const [livePatientFileNumber, setLivePatientFileNumber] = useState<string>(
    String((patient as any)?.fileNumber || defaultFileNo || '').trim()
  );
  const lastSyncedFileNoRef = useRef<string>(
    String((patient as any)?.fileNumber || existingExam.fileNo || '').trim()
  );
  const effectivePatient = useMemo(
    () =>
      patient
        ? { ...patient, fileNumber: livePatientFileNumber || (patient as any).fileNumber }
        : patient,
    [patient, livePatientFileNumber]
  );

  // إعدادات الطباعة المحفوظة
  const { layout: rxLayout } = usePrescriptionLayout();
  const [activePrintLayout, setActivePrintLayout] = useState<import('../hooks/use-prescription-layout').RxLayout | undefined>(undefined);

  const defaultMarital =
    existingExam.maritalStatus ||
    (patient?.maritalStatus === 'SINGLE'
      ? 'Single'
      : patient?.maritalStatus === 'WIDOWED'
      ? 'Widowed'
      : patient?.maritalStatus === 'DIVORCED'
      ? 'Divorced'
      : 'Married');

  const initialFormattedNb = formatReceptionNotesForNb(
    receptionNotes.length > 0
      ? receptionNotes
      : appointment?.notes
        ? [{ clinicDate: appointment?.clinicDate, note: appointment.notes }]
        : []
  );
  const savedNb = typeof existingExam.nb === 'string' ? existingExam.nb : '';
  const savedNbSnapshot =
    typeof existingExam.nbAutoSnapshot === 'string' ? existingExam.nbAutoSnapshot : '';
  const shouldUseFreshNb =
    !savedNb.trim() ||
    (Boolean(savedNbSnapshot.trim()) && savedNb.trim() === savedNbSnapshot.trim());

  const [examData, setExamData] = useState<EntExaminationData>({
    fileNo: defaultFileNo,
    date: existingExam.date || appointment?.clinicDate || new Date().toISOString().slice(0, 10),
    residence: existingExam.residence || patient?.address || '',
    maritalStatus: defaultMarital,
    work: existingExam.work || (patient as any)?.occupation || '',
    habits: existingExam.habits || '',
    smokingIndex: existingExam.smokingIndex || '',

    nb: shouldUseFreshNb ? initialFormattedNb : savedNb,
    nbAutoSnapshot: initialFormattedNb,
    complaint: existingExam.complaint || visit?.complaint || '',
    historyOfPresentIllness: existingExam.historyOfPresentIllness || '',

    medicalProblems: existingExam.medicalProblems || (patient?.chronicConditions?.join('، ') || ''),
    drugs: existingExam.drugs || '',
    allergies: existingExam.allergies || (patient?.allergies?.join('، ') || ''),
    previousOperationsNotRelated: existingExam.previousOperationsNotRelated || '',
    previousOperationsRelated: existingExam.previousOperationsRelated || '',
    familyHistory: existingExam.familyHistory || '',

    urology: existingExam.urology || undefined,

    ear: existingExam.ear,

    nose: existingExam.nose,

    oropharynx: existingExam.oropharynx,

    larynx: existingExam.larynx,

    investigations: existingExam.investigations || {},

    prescriptionItems: existingExam.prescriptionItems || [],
    treatmentNotes: existingExam.treatmentNotes || visit?.notes || '',

    diagnosis: existingExam.diagnosis || visit?.diagnosis || '',
    followUpDate: existingExam.followUpDate || '',
    operationNeeded: existingExam.operationNeeded || '',
    operativeData: existingExam.operativeData || '',
    secondVisitNotes: existingExam.secondVisitNotes || '',
    thirdVisitNotes: existingExam.thirdVisitNotes || '',
    additionalVisits: existingExam.additionalVisits || [],
    sonarMedia: Array.isArray(existingExam.sonarMedia) ? existingExam.sonarMedia : [],
    activeEntryDate:
      existingExam.activeEntryDate ||
      existingExam.date ||
      appointment?.clinicDate ||
      getClinicTodayDate(),
    activeEntryMode: existingExam.activeEntryMode === 'added_now' ? 'added_now' : 'current_visit',
    datedEntries: Array.isArray(existingExam.datedEntries) ? existingExam.datedEntries : [],
  });

  // ربط مراقب مجلد السونار المباشر + الإرفاق التلقائي للزيارة باسم المريض وتاريخ الزيارة
  const activeVisitDateRef = useRef<string>(
    examData.activeEntryDate || examData.date || appointment?.clinicDate || getClinicTodayDate()
  );
  activeVisitDateRef.current =
    examData.activeEntryDate || examData.date || appointment?.clinicDate || getClinicTodayDate();

  const patientNameRef = useRef<string>(
    String(effectivePatient?.fullName || patient?.fullName || '').trim()
  );
  patientNameRef.current = String(effectivePatient?.fullName || patient?.fullName || '').trim();

  const handleAutoAttachSonarFile = React.useCallback(
    async (file: import('../hooks/use-sonar-watcher').SonarWatchFile) => {
      try {
        const visitDate = String(activeVisitDateRef.current || getClinicTodayDate()).slice(0, 10);
        const patientName = String(patientNameRef.current || '').trim();

        let uploadBlob: Blob;
        let uploadMime = file.mimeType || 'application/octet-stream';
        let uploadName = file.name;
        let uploadExt = file.ext || '';
        let uploadKind: 'video' | 'image' = file.kind;

        if (file.isDicomCine && file.dicomCineFrames && file.dicomCineFrames.length > 1) {
          const encoded = await encodeFrameUrlsToWebmBlob(
            file.dicomCineFrames,
            file.dicomCineFps || 15
          );
          uploadBlob = encoded.blob;
          uploadMime = encoded.mimeType;
          uploadExt = encoded.ext;
          uploadKind = encoded.kind;
          uploadName = file.name.replace(/\.[^.]+$/, '') + encoded.ext;
        } else {
          const localResp = await fetch(file.streamUrl);
          if (!localResp.ok) return;
          const rawBlob = await localResp.blob();
          if (uploadKind === 'image') {
            const compressed = await compressImageBlobToJpegIfNeeded(
              rawBlob,
              uploadName,
              uploadMime,
              uploadExt
            );
            uploadBlob = compressed.blob;
            uploadName = compressed.fileName;
            uploadMime = compressed.mimeType;
            uploadExt = compressed.ext;
          } else {
            uploadBlob = rawBlob;
          }
        }

        const res = await fetch('/api/attachments/upload-stream', {
          method: 'POST',
          headers: {
            'x-file-name': encodeURIComponent(uploadName),
            'x-file-category': 'sonar',
            'x-visit-date': visitDate,
            ...(patientName ? { 'x-patient-name': encodeURIComponent(patientName) } : {}),
            'content-type': uploadMime,
          },
          body: uploadBlob,
        });
        const data = await res.json();
        if (!res.ok || !data?.status || !data?.payload?.attachment) return;

        const att = data.payload.attachment;
        const savedVisitDate = att.visitDate || visitDate;
        const fallbackDisplayName = patientName
          ? `${patientName} - ${savedVisitDate}${uploadExt}`
          : uploadName;
        const newItem: SonarMediaAttachment = {
          id: att.id || `sonar_${Date.now()}`,
          fileName: att.fileName || fallbackDisplayName,
          originalFileName: file.name,
          url: att.url,
          mimeType: att.mimeType || uploadMime,
          kind: (att.mimeType || uploadMime).startsWith('video/') ? 'video' : uploadKind,
          fileSize: att.fileSize || uploadBlob.size,
          visitDate: savedVisitDate,
          capturedAt: new Date().toISOString(),
          label: '',
          notes: '',
        };

        setExamData((prev) => {
          const cur = prev.sonarMedia || [];
          if (
            cur.some(
              (m) =>
                (m.originalFileName || m.fileName) === file.name &&
                (m.fileSize === newItem.fileSize || m.visitDate === savedVisitDate)
            )
          ) {
            return prev;
          }
          const preExistingSummary =
            prev.urology?.ultrasound?.videoSummaries?.[file.name] || '';
          return {
            ...prev,
            sonarMedia: [{ ...newItem, notes: preExistingSummary }, ...cur],
          };
        });

        setTimeout(() => {
          void handleSaveRef.current(false);
        }, 450);

        toast.success(`📡 تم جلب وإرفاق "${newItem.fileName}" تلقائياً بملف المريض ✓`, {
          duration: 5000,
        });
      } catch {
        toast.error(`تعذر الإرفاق التلقائي للملف "${file.name}"`);
      }
    },
    []
  );

  const sonarWatcher = useSonarWatcher({
    onJumpToSonar: () => handleJumpToExamSection('section-sonar'),
    onAutoAttachFile: handleAutoAttachSonarFile,
  });

  const [version, setVersion] = useState<number>(visit?.version || 1);
  const [currentVisitId, setCurrentVisitId] = useState<string>(
    visit?.id || visit?._id || appointment?.visitId || ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [isAdmitting, setIsAdmitting] = useState(false);
  const [isPrintExamMounted, setIsPrintExamMounted] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<string>(appointment?.status || 'IN_PROGRESS');
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [patientRxHistory, setPatientRxHistory] = useState<any[]>([]);
  const isSaveInFlightRef = useRef(false);
  const versionRef = useRef<number>(version);
  versionRef.current = version;
  const lastSavedExamJsonRef = useRef<string>('');

  const targetPatientId =
    patient?.id || (patient as any)?._id || appointment?.patientId || '';
  const targetAppointmentId = appointment?.id || appointment?._id || '';

  useEffect(() => {
    if (!targetPatientId) return;
    let isMounted = true;
    getPatientPrescriptionHistoryAction(String(targetPatientId))
      .then((res) => {
        if (!isMounted) return;
        if (res && res.status && res.payload) {
          const list = Array.isArray(res.payload)
            ? res.payload
            : Array.isArray((res.payload as any).data)
            ? (res.payload as any).data
            : [];
          setPatientRxHistory(list);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [targetPatientId]);

  // حجم خط استمارة الكشف الطبي مع الحفظ في localStorage
  const [examFontScale, setExamFontScale] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('clinic:exam-font-scale');
        if (saved) {
          const val = parseInt(saved, 10);
          if (val >= 80 && val <= 140) return val;
        }
      } catch {}
    }
    return 100;
  });

  const handleFontScaleChange = (scale: number) => {
    setExamFontScale(scale);
    try {
      localStorage.setItem('clinic:exam-font-scale', String(scale));
    } catch {}
  };

  // ألوان مخصصة لكتابة الطبيب وللعناوين في ورقة الكشف (تحفظ تلقائياً وتُطبق على الشاشة والطباعة وملف PDF)
  const [examTextColor, setExamTextColor] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('clinic:exam-text-color') || '';
      } catch {}
    }
    return '';
  });

  const [examLabelColor, setExamLabelColor] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem('clinic:exam-label-color') || '';
      } catch {}
    }
    return '';
  });

  const handleExamTextColorChange = (color: string) => {
    setExamTextColor(color);
    try {
      if (color) localStorage.setItem('clinic:exam-text-color', color);
      else localStorage.removeItem('clinic:exam-text-color');
    } catch {}
  };

  const handleExamLabelColorChange = (color: string) => {
    setExamLabelColor(color);
    try {
      if (color) localStorage.setItem('clinic:exam-label-color', color);
      else localStorage.removeItem('clinic:exam-label-color');
    } catch {}
  };

  const examColorScopeStyle = useMemo(
    () =>
      ({
        ...(examTextColor ? { '--exam-input-color': examTextColor } : {}),
        ...(examLabelColor ? { '--exam-label-color': examLabelColor } : {}),
      }) as React.CSSProperties,
    [examTextColor, examLabelColor]
  );

  // استجابة فورية لتغيير تبويب الرابط (tab=prescription أو tab=exam)
  useEffect(() => {
    if (requestedTab === 'prescription') {
      setActiveTab('prescription');
      setPrintTarget('prescription');
    } else if (requestedTab === 'exam') {
      setActiveTab('exam');
      setPrintTarget('exam');
    }
  }, [requestedTab]);

  // اختصارات لوحة المفاتيح
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Alt+R: التبديل السريع بين شيت الكشف والروشتة
      if (e.altKey && (e.key === 'r' || e.key === 'R' || e.key === 'ق')) {
        e.preventDefault();
        setActiveTab((prev) => {
          const next = prev === 'exam' ? 'prescription' : 'exam';
          setPrintTarget(next);
          return next;
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      // Alt+P: طباعة فورية للشيت أو الروشتة حسب التبويب النشط
      if (e.altKey && (e.key === 'p' || e.key === 'P' || e.key === 'ح')) {
        e.preventDefault();
        if (activeTab === 'exam') {
          handlePrintExam();
        } else {
          setExternalRxPrintReq((prev) => ({ seq: (prev?.seq || 0) + 1, mode: 'plain' }));
        }
      }
      // Alt+S: حفظ سريع
      if (e.altKey && (e.key === 's' || e.key === 'S' || e.key === 'س')) {
        e.preventDefault();
        handleSave(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTab]);

  // مزامنة فورية لـ File NO عند تحديث كود المريض من الخادم (router.refresh) أو عبر Socket.IO (الاستقبال <-> الطبيب)
  useEffect(() => {
    const incoming = String((patient as any)?.fileNumber || '').trim();
    if (incoming && incoming !== lastSyncedFileNoRef.current) {
      lastSyncedFileNoRef.current = incoming;
      setLivePatientFileNumber(incoming);
      setExamData((prev) => (prev.fileNo === incoming ? prev : { ...prev, fileNo: incoming }));
    }
  }, [(patient as any)?.fileNumber]);

  useEffect(() => {
    const patientId = patient?.id || (patient as any)?._id;
    if (!patientId) return;

    const onPatientUpdated = (e: Event) => {
      const detail = (e as CustomEvent<any>)?.detail;
      if (!detail || detail.patientId !== patientId) return;
      const incoming = String(detail.fileNumber ?? detail.code ?? '').trim();
      if (!incoming || incoming === lastSyncedFileNoRef.current) return;

      lastSyncedFileNoRef.current = incoming;
      setLivePatientFileNumber(incoming);
      setExamData((prev) => (prev.fileNo === incoming ? prev : { ...prev, fileNo: incoming }));
      toast.info(
        tr(
          `تم تحديث كود المريض إلى #${incoming}`,
          `Patient file # updated to #${incoming}`
        )
      );
      router.refresh();
    };

    window.addEventListener('clinic:patient-updated', onPatientUpdated);
    return () => window.removeEventListener('clinic:patient-updated', onPatientUpdated);
  }, [patient?.id, (patient as any)?._id, router, tr]);

  // مزامنة ملاحظات الاستقبال في حقل NB تلقائياً عند تحديث بيانات الحجز
  useEffect(() => {
    const fallbackNotes =
      receptionNotes.length > 0
        ? receptionNotes
        : appointment?.notes
          ? [{ clinicDate: appointment?.clinicDate, note: appointment.notes }]
          : [];
    const nextFormatted = formatReceptionNotesForNb(fallbackNotes);

    setExamData((prev) => {
      const currentNb = String(prev.nb || '').trim();
      const prevSnap = String(prev.nbAutoSnapshot || '').trim();
      const shouldSyncNb = !currentNb || currentNb === prevSnap;

      if (shouldSyncNb) {
        if (prev.nb === nextFormatted && prev.nbAutoSnapshot === nextFormatted) {
          return prev;
        }
        return {
          ...prev,
          nb: nextFormatted,
          nbAutoSnapshot: nextFormatted,
        };
      }

      return prev.nbAutoSnapshot === nextFormatted
        ? prev
        : { ...prev, nbAutoSnapshot: nextFormatted };
    });
  }, [receptionNotes, appointment?.notes, appointment?.clinicDate]);

  // تحديث عنوان نافذة المتصفح باسم المريض دون تكرار اسمه في الشريط العلوي للوحة التحكم
  useEffect(() => {
    const pName = effectivePatient?.fullName || patient?.fullName;
    if (pName && typeof document !== 'undefined') {
      document.title = `${activeTab === 'prescription' ? 'روشتة' : 'كشف'}: ${pName} · ميدورا (Medora)`;
    }
    setActiveHeaderPatient(null);
    return () => {
      setActiveHeaderPatient(null);
    };
  }, [effectivePatient?.fullName, patient?.fullName, activeTab]);

  // حفظ كود المريض فوراً في ملف المريض عند تعديل حقل File NO في استمارة الكشف وبث التحديث للجميع
  const handleFileNoCommit = async (rawValue: string) => {
    const nextCode = String(rawValue || '').trim();
    const patientId = patient?.id || (patient as any)?._id;
    if (!nextCode) {
      if (lastSyncedFileNoRef.current) {
        setExamData((prev) => ({ ...prev, fileNo: lastSyncedFileNoRef.current }));
      }
      return;
    }
    if (!patientId || nextCode === lastSyncedFileNoRef.current) {
      return;
    }

    const prevSynced = lastSyncedFileNoRef.current;
    lastSyncedFileNoRef.current = nextCode;
    setLivePatientFileNumber(nextCode);

    try {
      const res = await updatePatientAction(patientId, { fileNumber: nextCode });
      if (res.status) {
        void syncUntrackedClinicNotes(examData.treatmentNotes);
        toast.success(
          tr(
            `تم تحديث كود المريض إلى #${nextCode}`,
            `Patient file # updated to #${nextCode}`
          )
        );
        router.refresh();
      } else {
        lastSyncedFileNoRef.current = prevSynced;
        setLivePatientFileNumber(prevSynced);
        setExamData((prev) => ({ ...prev, fileNo: prevSynced }));
        toast.error(res.message || tr('تعذر تحديث كود المريض', 'Failed to update patient file #'));
      }
    } catch {
      lastSyncedFileNoRef.current = prevSynced;
      setLivePatientFileNumber(prevSynced);
      setExamData((prev) => ({ ...prev, fileNo: prevSynced }));
      toast.error(
        tr(
          'تعذر الاتصال بالخادم لتحديث كود المريض',
          'Could not connect to server to update patient file #'
        )
      );
    }
  };

  // إدخال المريض وبدء الكشف
  const handleAdmit = async () => {
    const targetApptId = appointment?.id || appointment?._id || '';
    if (!targetApptId) return;
    setIsAdmitting(true);
    try {
      const res = await admitAppointmentAction(targetApptId);
      if (res.status) {
        void syncUntrackedClinicNotes(examData.treatmentNotes);
        toast.success(
          tr('تم إدخال المريض وبدء الكشف بنجاح 🚪', 'Patient admitted and examination started 🚪')
        );
        setCurrentStatus('IN_PROGRESS');
        router.refresh();
      } else {
        toast.error(res.message || tr('فشل إدخال المريض', 'Failed to admit patient'));
      }
    } catch {
      toast.error(tr('حدث خطأ أثناء إدخال المريض', 'An error occurred while admitting patient'));
    } finally {
      setIsAdmitting(false);
    }
  };

  // دالة الحفظ (استخدام API route سريع في الحفظ التلقائي لتجنب ثقل Server Actions وإعادة تحميل الصفحة)
  const handleSave = async (showToast = true) => {
    const targetApptId = appointment?.id || appointment?._id || '';
    const targetVisitId = currentVisitId || visit?.id || visit?._id || appointment?.visitId || targetApptId;
    if (!targetApptId && !targetVisitId) {
      if (showToast) toast.error(tr('تعذر تحديد رقم الموعد', 'Unable to identify appointment ID'));
      return false;
    }

    const serializedExam = JSON.stringify(examData);
    if (!showToast) {
      if (isSaveInFlightRef.current) return false;
      if (lastSavedExamJsonRef.current && serializedExam === lastSavedExamJsonRef.current) {
        return true;
      }
    }

    isSaveInFlightRef.current = true;
    if (showToast) {
      setIsSaving(true);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('clinic:flush-clinical-terms'));
      }
    }
    try {
      let res: ApiResponse<any>;
      if (showToast) {
        res = await saveAppointmentExaminationAction(
          targetApptId || targetVisitId,
          targetVisitId,
          versionRef.current,
          examData
        );
      } else {
        const httpRes = await fetch('/api/examination/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appointmentId: targetApptId || targetVisitId,
            visitId: targetVisitId,
            version: versionRef.current,
            examData,
          }),
        });
        res = await httpRes.json();
      }

      if (res.status) {
        lastSavedExamJsonRef.current = serializedExam;
        if (showToast) toast.success(tr('تم حفظ التعديلات بنجاح', 'Changes saved successfully'));
        if ((res as any).payload?.id) {
          setCurrentVisitId((res as any).payload.id);
        }
        const savedCode = String(examData.fileNo || '').trim();
        if (savedCode) {
          lastSyncedFileNoRef.current = savedCode;
          setLivePatientFileNumber(savedCode);
        }
        setVersion((v) => v + 1);
        setLastSavedTime(
          new Date().toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
            hour: '2-digit',
            minute: '2-digit',
          })
        );
        if (showToast) {
          void syncUntrackedClinicNotes(examData.treatmentNotes);
        }
        if (activeTab === 'prescription' && examData.prescriptionItems?.some((it) => it.drugName?.trim())) {
          emitClinicSyncEvent('drugs');
        }
        return true;
      } else {
        if (showToast) toast.error(res.message || tr('فشل حفظ الكشف', 'Failed to save examination'));
        return false;
      }
    } catch {
      if (showToast) toast.error(tr('حدث خطأ أثناء الحفظ', 'An error occurred while saving'));
      return false;
    } finally {
      isSaveInFlightRef.current = false;
      if (showToast) setIsSaving(false);
    }
  };

  // الحفظ التلقائي في الخلفية عند التعديل بدون تعطيل الطبيب
  const isInitialMount = useRef(true);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      lastSavedExamJsonRef.current = JSON.stringify(examData);
      return;
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      void handleSave(false);
    }, 3500);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [examData]);

  const handleSaveRef = useRef(handleSave);
  handleSaveRef.current = handleSave;
  const triggerQuickSave = React.useCallback(() => {
    setTimeout(() => {
      void handleSaveRef.current(false);
    }, 120);
  }, []);

  // الانتقال إلى كتابة الروشتة مع حفظ التعديلات
  const handleProceedToPrescription = async () => {
    await handleSave(false);
    setActiveTab('prescription');
    toast.success(
      tr(
        'تم حفظ الكشف، يمكنك الآن كتابة الروشتة والأدوية',
        'Examination saved; you can now write the prescription'
      )
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // إنهاء الكشف وتسليم للاستقبال
  const handleFinish = async () => {
    const confirmed = await appConfirm({
      title: tr('تأكيد إنهاء الكشف', 'Confirm Finish Examination'),
      message: tr(
        'هل أنت متأكد من إنهاء الكشف وتسليم المريض للاستقبال؟ لن تتمكن من تعديل الحالة لاحقاً.',
        'Are you sure you want to finish the examination and send the patient to reception? You will not be able to edit this case later.'
      ),
      confirmText: tr('نعم، إنهاء الكشف', 'Finish Examination'),
      variant: 'default',
    });
    if (!confirmed) {
      return;
    }

    const targetApptId = appointment?.id || appointment?._id || '';
    const targetVisitId = currentVisitId || visit?.id || visit?._id || appointment?.visitId || targetApptId;
    if (!targetApptId && !targetVisitId) {
      toast.error(tr('تعذر تحديد رقم الموعد', 'Unable to identify appointment ID'));
      return;
    }

    setIsFinishing(true);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('clinic:flush-clinical-terms'));
    }
    try {
      const res = await finishAndSubmitExamAction(
        targetApptId || targetVisitId,
        targetVisitId,
        version,
        examData
      );
      if (res.status) {
        void syncUntrackedClinicNotes(examData.treatmentNotes);
        toast.success(
          tr(
            'تم إنهاء الكشف بنجاح ونقل المريض للاستقبال لتسوية الحساب',
            'Examination completed and patient transferred to reception for checkout'
          )
        );
        const electronApi = (window as any).electronAPI;
        let closedSecondary = false;
        if (electronApi?.closeIfSecondaryWindow) {
          try {
            closedSecondary = await electronApi.closeIfSecondaryWindow();
          } catch {}
        }
        if (!closedSecondary) {
          if (typeof window !== 'undefined' && window.opener && !window.opener.closed) {
            window.close();
          } else {
            router.push('/dashboard');
            router.refresh();
          }
        }
      } else {
        toast.error(res.message || tr('فشل اعتماد الكشف', 'Failed to finalize examination'));
      }
    } catch {
      toast.error(tr('حدث خطأ أثناء إنهاء الكشف', 'An error occurred while finishing examination'));
    } finally {
      setIsFinishing(false);
    }
  };

  // تجهيز نسخة الطباعة من شيت الكشف عند الطباعة فقط لتخفيف العبء أثناء الكتابة
  useEffect(() => {
    const onBeforePrint = () => {
      if (printTarget === 'exam') {
        flushSync(() => setIsPrintExamMounted(true));
      }
    };
    const onAfterPrint = () => {
      setIsPrintExamMounted(false);
    };
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [printTarget]);

  // طباعة شيت الكشف طبق الأصل (وش وضهر على ورقتين A4)
  const handlePrintExam = () => {
    flushSync(() => {
      setPrintTarget('exam');
      setIsPrintExamMounted(true);
    });
    setTimeout(() => {
      const electronApi = (window as any).electronAPI;
      if (electronApi?.printCurrentWindow) {
        electronApi.printCurrentWindow({ duplexMode: 'longEdge' }).catch(() => window.print());
      } else {
        window.print();
      }
    }, 120);
  };

  // تصدير ورقة الكشف كملف PDF جاهز للإرسال السريع عبر واتساب
  const handleExportExamPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    const patientNameClean = String(
      effectivePatient?.fullName || patient?.fullName || 'patient'
    )
      .replace(/[<>:"/\\|?*]/g, ' ')
      .replace(/\s+/g, '-')
      .trim();
    const visitDateClean = String(
      examData.activeEntryDate || examData.date || appointment?.clinicDate || getClinicTodayDate()
    ).slice(0, 10);
    const defaultFileName = `ورقة-كشف-${patientNameClean}-${visitDateClean}.pdf`;

    try {
      flushSync(() => {
        setPrintTarget('exam');
        setIsPrintExamMounted(true);
      });
      if (typeof document !== 'undefined' && (document as any).fonts?.ready) {
        await (document as any).fonts.ready.catch(() => {});
      }
      await new Promise((r) => setTimeout(r, 180));

      const electronApi = (window as any).electronAPI;
      if (electronApi?.exportCurrentWindowPdf) {
        const res = await electronApi.exportCurrentWindowPdf({
          defaultFileName,
          openFolder: true,
        });
        if (res?.success) {
          toast.success(
            tr(
              'تم حفظ ورقة الكشف PDF وفتح المجلد — اسحب الملف مباشرة إلى واتساب ✓',
              'Examination PDF saved & folder opened — drag it straight into WhatsApp ✓'
            ),
            {
              duration: 7000,
              action: {
                label: tr('فتح واتساب ويب', 'Open WhatsApp Web'),
                onClick: () => window.open('https://web.whatsapp.com', '_blank'),
              },
            }
          );
        } else if (!res?.canceled) {
          toast.error(
            res?.error ||
              tr('تعذر تصدير ملف PDF، يرجى المحاولة مرة أخرى', 'Failed to export PDF')
          );
        }
      } else {
        const prevTitle = document.title;
        document.title = defaultFileName.replace(/\.pdf$/i, '');
        toast.info(
          tr(
            'اختر "Save as PDF" من نافذة الطباعة لحفظ ورقة الكشف ومشاركتها عبر واتساب',
            'Choose "Save as PDF" in the print dialog to export and share via WhatsApp'
          )
        );
        window.print();
        setTimeout(() => {
          document.title = prevTitle;
        }, 1000);
      }
    } catch {
      toast.error(tr('حدث خطأ أثناء تصدير ورقة الكشف PDF', 'Error exporting examination PDF'));
    } finally {
      setIsPrintExamMounted(false);
      setIsExportingPdf(false);
    }
  };

  // طباعة الروشتة الطبية (كاملة، أو الوجه فقط، أو الظهر فقط، أو Duplex)
  const handlePrintRx = (
    mode: 'full' | 'plain' = 'full',
    pageMode: 'all' | 'front' | 'back' = 'all',
    useDuplex = false,
    layout?: import('../hooks/use-prescription-layout').RxLayout
  ) => {
    // flushSync يضمن تحديث الـ DOM قبل window.print()
    flushSync(() => {
      setRxPrintMode(mode);
      setRxPrintPageMode(pageMode);
      setActivePrintLayout(layout ?? rxLayout);
      setPrintTarget('prescription');
    });
    const electronApi = (window as any).electronAPI;
    if (useDuplex && electronApi?.printCurrentWindow) {
      electronApi.printCurrentWindow({ duplexMode: 'longEdge' }).catch(() => window.print());
    } else {
      window.print();
    }
  };

  // الانتقال الفوري من أي تبويب (الكشف أو الروشتة) إلى القسم المحدد داخل شيت الكشف مع التركيز
  const handleJumpToExamSection = (sectionId: string, focusSelector?: string) => {
    const runScrollAndFocus = () => {
      const el = document.getElementById(sectionId);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add(
        'ring-4',
        'ring-[#0B7B5E]/60',
        'bg-emerald-50/50',
        'rounded-xl',
        'transition-all'
      );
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

    if (activeTab !== 'exam') {
      setActiveTab('exam');
      setPrintTarget('exam');
      setTimeout(runScrollAndFocus, 60);
    } else {
      runScrollAndFocus();
    }
  };

  return (
    <div dir={dir} className="space-y-6 pb-28 max-w-6xl mx-auto print:p-0 print:m-0 print:max-w-none">
      {/* ============================================================== */}
      {/* 1. الشريط العلوي الموحّد والمبسّط والأنيق (يُخفى تماماً عند الطباعة) */}
      {/* ============================================================== */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm print:hidden space-y-3.5">
        {/* الصف الأول: بيانات المريض + زر العودة + حالة الحفظ */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3 flex-wrap">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs hover:shadow-xs cursor-pointer shrink-0"
              title={tr('العودة لشاشة الطبيب', 'Back to Doctor Dashboard')}
            >
              {isAr ? (
                <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
              ) : (
                <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{tr('شاشة الطبيب', 'Doctor Dashboard')}</span>
            </Link>

            <div className="h-4 w-px bg-slate-200 hidden sm:block" />

            <div className="flex items-center gap-2 flex-wrap">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="text-base sm:text-lg font-black text-[#074C3A]">
                {patient?.fullName || tr('مريض غير محدد', 'Unnamed Patient')}
              </span>
              <span className="text-xs text-slate-500 font-bold">
                (
                {patient?.age
                  ? tr(`${patient.age} سنة`, `${patient.age} yrs`)
                  : tr('عمر غير محدد', 'Age N/A')}
                )
              </span>
              {(effectivePatient?.fileNumber || examData.fileNo) && (
                <span className="text-xs font-mono font-black text-[#0B7B5E] bg-[#E3F5EE] border border-[#CBE7DB] px-2.5 py-0.5 rounded-full">
                  #{effectivePatient?.fileNumber || examData.fileNo}
                </span>
              )}
              {(effectivePatient?.phone || patient?.phone) && (
                <span
                  dir="ltr"
                  className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full"
                >
                  <Phone className="w-3 h-3 text-[#0B7B5E]" />
                  <span>{effectivePatient?.phone || patient?.phone}</span>
                </span>
              )}

              {/* زر الانتقال لملف المريض الكامل في نافذة مستقلة باسم المريض ومطابقة للنافذة الرئيسية */}
              {(effectivePatient?.id || patient?.id || appointment?.patientId) && (
                <button
                  type="button"
                  onClick={() => {
                    const patientId = effectivePatient?.id || patient?.id || appointment?.patientId;
                    const patientName = effectivePatient?.fullName || patient?.fullName || 'المريض';
                    const patientUrl = `/dashboard/view-patients/${patientId}`;
                    const windowTitle = `ملف المريض: ${patientName} · ميدورا (Medora)`;
                    if (typeof window !== 'undefined' && (window as any).electronAPI?.openNewWindow) {
                      (window as any).electronAPI.openNewWindow(patientUrl, windowTitle);
                    } else {
                      window.open(patientUrl, '_blank');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white hover:bg-emerald-50 hover:text-[#0B7B5E] border border-slate-200 hover:border-emerald-300 text-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer shrink-0"
                  title={tr('فتح الملف الطبي الكامل للمريض في نافذة مستقلة', 'Open full patient file in a new window')}
                >
                  <User className="w-3.5 h-3.5 text-[#0B7B5E]" />
                  <span>{tr('ملف المريض', 'Patient File')}</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </button>
              )}
            </div>
          </div>

          {/* شارة السونار المباشر + حالة الحفظ التلقائي الهادئة */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleJumpToExamSection('section-sonar')}
              className={`inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full border transition-all cursor-pointer ${
                sonarWatcher.newFileNames.length > 0
                  ? 'bg-cyan-600 text-white border-cyan-700 animate-pulse shadow-sm'
                  : sonarWatcher.state.isWatching
                  ? 'bg-cyan-50 text-cyan-900 border-cyan-300 hover:bg-cyan-100'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              title="الانتقال الفوري لقسم جهاز السونار المباشر"
            >
              <Radio
                className={`w-3.5 h-3.5 ${
                  sonarWatcher.state.isWatching ? 'text-cyan-600' : 'text-slate-400'
                } ${sonarWatcher.newFileNames.length > 0 ? '!text-white' : ''}`}
              />
              <span>
                {sonarWatcher.newFileNames.length > 0
                  ? `فيديو سونار جديد (${sonarWatcher.newFileNames.length})`
                  : sonarWatcher.state.isWatching
                  ? 'السونار متصل ✓'
                  : 'ربط السونار'}
              </span>
            </button>

            {lastSavedTime ? (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-3 py-1 rounded-full font-bold shadow-2xs">
                <Check className="w-3.5 h-3.5 stroke-[3] text-emerald-600" />
                <span>{tr('تم الحفظ تلقائياً', 'Autosaved')}</span>
              </span>
            ) : (
              <span className="text-xs text-slate-400 font-bold hidden sm:inline-block">
                {tr('الحفظ التلقائي مفعّل ✓', 'Autosave active ✓')}
              </span>
            )}
          </div>
        </div>

        {/* الصف الثاني: التبويبات مع أداة الخط في المنتصف + أزرار العمليات مصفوفة بأريحية */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* التبويبات + أداة الخط (فقط في استمارة الكشف) */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-2xl border border-slate-200 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('exam');
                  setPrintTarget('exam');
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  activeTab === 'exam'
                    ? 'bg-white text-[#074C3A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Stethoscope className={`w-4 h-4 ${activeTab === 'exam' ? 'text-[#0B7B5E]' : 'text-slate-400'}`} />
                <span>{tr('1. استمارة الكشف الطبي', '1. Examination Form')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('prescription');
                  setPrintTarget('prescription');
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  activeTab === 'prescription'
                    ? 'bg-white text-[#074C3A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Pill className={`w-4 h-4 ${activeTab === 'prescription' ? 'text-[#0B7B5E]' : 'text-slate-400'}`} />
                <span>{tr('2. الروشتة (Rx)', '2. Prescription (Rx)')}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                  (examData.prescriptionItems?.length || 0) > 0
                    ? 'bg-[#E3F5EE] text-[#0B7B5E] border border-[#CBE7DB]'
                    : 'bg-slate-200 text-slate-600'
                }`}>
                  {examData.prescriptionItems?.length || 0}
                </span>
              </button>
            </div>

            {/* أداة الخط متاحة في شريط JUMP الجانبي حتى لا تتكرر هنا */}
          </div>

          {/* أزرار العمليات (في صف مستقل مريح تماماً وبدون أي تكدس رأسي) */}
          <div className="flex items-center gap-2 flex-nowrap shrink-0">
            {(currentStatus === 'WAITING' || currentStatus === 'BOOKED') && (
              <button
                type="button"
                onClick={handleAdmit}
                disabled={isAdmitting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black transition-all shadow-2xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <LogIn className={`w-3.5 h-3.5 ${isAdmitting ? 'animate-spin' : ''}`} />
                <span>
                  {isAdmitting ? tr('إدخال...', 'Admitting...') : tr('إدخال للكشف 🚪', 'Admit 🚪')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-2xs"
              title={tr('حفظ التعديلات (Alt+S)', 'Save changes (Alt+S)')}
            >
              <Save className="w-3.5 h-3.5 text-slate-600" />
              <span>
                {isSaving ? tr('جاري الحفظ...', 'Saving...') : tr('حفظ التعديلات', 'Save')}
              </span>
            </button>

            <button
              type="button"
              onClick={
                activeTab === 'exam'
                  ? handlePrintExam
                  : () => setExternalRxPrintReq((prev) => ({ seq: (prev?.seq || 0) + 1, mode: 'plain' }))
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer whitespace-nowrap"
              title={tr('طباعة (Alt+P)', 'Print (Alt+P)')}
            >
              <Printer className="w-3.5 h-3.5 text-slate-500" />
              <span>{tr('طباعة', 'Print')}</span>
            </button>

            {activeTab === 'exam' && (
              <button
                type="button"
                onClick={() => void handleExportExamPdf()}
                disabled={isExportingPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#074C3A] text-xs font-black transition-all shadow-2xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
                title={tr('تصدير ورقة الكشف كملف PDF لمشاركتها سريعاً على واتساب', 'Export examination sheet as PDF to share on WhatsApp')}
              >
                <FileDown className={`w-3.5 h-3.5 text-emerald-700 ${isExportingPdf ? 'animate-bounce' : ''}`} />
                <span>
                  {isExportingPdf
                    ? tr('جاري التصدير...', 'Exporting...')
                    : tr('تصدير PDF (واتساب)', 'Export PDF')}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleFinish}
              disabled={isFinishing || isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B7B5E] hover:bg-[#09634C] active:scale-95 text-white text-xs font-black transition-all shadow-xs cursor-pointer disabled:opacity-60 whitespace-nowrap"
              title={tr('إنهاء الكشف واعتماد الروشتة وتسليم المريض للاستقبال', 'Finish examination and submit to reception')}
            >
              <CheckCircle2 className={`w-4 h-4 ${isFinishing ? 'animate-spin' : ''}`} />
              <span>{tr('إنهاء الكشف ✓', 'Finish Exam ✓')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. محتوى التبويب النشط (على الشاشة) مع إبقاء شريط Jump ظاهراً دائماً */}
      {/* ============================================================== */}
      <div
        dir="ltr"
        className="w-full flex flex-col md:flex-row items-start gap-2 print:block print:space-y-0"
      >
        <ExamJumpSidebar
          activeTab={activeTab}
          onJumpToSection={handleJumpToExamSection}
          onGoToPrescription={() => {
            if (activeTab !== 'prescription') {
              handleProceedToPrescription();
            } else {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          fontScale={examFontScale}
          onFontScaleChange={handleFontScaleChange}
          textColor={examTextColor}
          onTextColorChange={handleExamTextColorChange}
          labelColor={examLabelColor}
          onLabelColorChange={handleExamLabelColorChange}
          sonarNewCount={sonarWatcher.newFileNames.length}
          sonarWatching={sonarWatcher.state.isWatching}
        />

        <div className="flex-1 min-w-0 w-full" dir={dir}>
          {/* الحالة A: استمارة الكشف الطبي (المسالك البولية + السونار المباشر) */}
          <div className={activeTab === 'exam' ? 'space-y-6 print:hidden' : 'hidden'}>

            {/* شيت الكشف الورقي التفاعلي للمسالك البولية مع التحكم في حجم الخط والألوان */}
            <div
              className="exam-color-scope"
              style={examColorScopeStyle}
              data-has-custom-input-color={examTextColor ? 'true' : undefined}
              data-has-custom-label-color={examLabelColor ? 'true' : undefined}
            >
              <UrologyPaperSheet
                examData={examData}
                patient={effectivePatient}
                doctor={doctor}
                previousVisits={previousVisits}
                onChange={setExamData}
                onFileNoCommit={handleFileNoCommit}
                onRequestQuickSave={triggerQuickSave}
                onGoToPrescription={handleProceedToPrescription}
                onJumpToSection={handleJumpToExamSection}
                patientRxHistory={patientRxHistory}
                currentVisitId={currentVisitId}
                currentAppointmentId={targetAppointmentId}
                fontScale={examFontScale}
                onFontScaleChange={handleFontScaleChange}
                sonarWatcher={sonarWatcher}
              />
            </div>

            {/* شريط الإجراءات في أسفل استمارة الكشف */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-3xl border border-slate-200 shadow-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handlePrintExam}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-300 bg-emerald-50/80 hover:bg-emerald-100/80 text-[#074C3A] text-xs font-black transition-all shadow-2xs cursor-pointer"
                  title={tr('طباعة استمارة الكشف في ورقتين وش وضهر A4', 'Print 2-page duplex A4 examination sheet')}
                >
                  <Printer className="w-4 h-4 text-[#0B7B5E]" />
                  <span>{tr('طباعة استمارة الكشف (وش وضهر A4)', 'Print Exam Sheet (Duplex A4)')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportExamPdf()}
                  disabled={isExportingPdf}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-teal-300 bg-teal-50/90 hover:bg-teal-100 text-teal-900 text-xs font-black transition-all shadow-2xs cursor-pointer disabled:opacity-60"
                  title={tr('تصدير ورقة الكشف كملف PDF لمشاركتها سريعاً على واتساب', 'Export examination sheet as PDF for WhatsApp')}
                >
                  <FileDown className="w-4 h-4 text-teal-700" />
                  <span>
                    {isExportingPdf
                      ? tr('جاري التصدير...', 'Exporting PDF...')
                      : tr('تصدير PDF للمشاركة (واتساب)', 'Export PDF (WhatsApp)')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4 text-slate-600" />
                  <span>{isSaving ? tr('جاري الحفظ...', 'Saving...') : tr('حفظ مسودة الكشف', 'Save Draft')}</span>
                </button>
              </div>

              {/* أزرار الحفظ والانتقال والإنهاء */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={handleFinish}
                  disabled={isFinishing || isSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-black shadow-md transition-all cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                  <span>
                    {isFinishing
                      ? tr('جاري الإنهاء...', 'Finishing...')
                      : tr('إنهاء الكشف وتسليم للاستقبال ✓', 'Finish & Send to Reception ✓')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleProceedToPrescription}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#0B7B5E] hover:bg-[#09634C] active:scale-95 text-white text-xs font-black shadow-md transition-all cursor-pointer"
                >
                  <span>{tr('حفظ ومتابعة إلى كتابة الروشتة (Rx)', 'Save & Continue to Prescription (Rx)')}</span>
                  {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* الحالة B: الروشتة الطبية (شاشة مستقلة ومركزة) */}
          <div className={activeTab === 'prescription' ? 'space-y-6 print:hidden' : 'hidden'}>
            <PrescriptionView
              examData={examData}
              patient={effectivePatient}
              doctor={doctor}
              onChange={setExamData}
              onBackToExam={() => {
                setActiveTab('exam');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSave={() => handleSave(true)}
              onFinish={handleFinish}
              onPrintRx={handlePrintRx}
              externalPrintRequest={externalRxPrintReq}
              isSaving={isSaving}
              isFinishing={isFinishing}
              fontScale={examFontScale}
            />
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. قسم الطباعة المخصص (@media print)                           */}
      {/* ============================================================== */}

      {/* هدف الطباعة 1: شيت الكشف الطبي طبق الأصل (ورقتين وش وضهر A4) - يُركّب عند الطباعة فقط */}
      {printTarget === 'exam' && isPrintExamMounted && (
        <div
          className="hidden print:block print:w-full print:m-0 print:p-0 exam-color-scope"
          style={examColorScopeStyle}
          data-has-custom-input-color={examTextColor ? 'true' : undefined}
          data-has-custom-label-color={examLabelColor ? 'true' : undefined}
        >
          <style dangerouslySetInnerHTML={{ __html: `
            @page {
              size: A4 portrait;
              margin: 4mm 5mm;
            }
            @media print {
              html, body {
                width: 100% !important;
                height: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
                background-color: #ffffff !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                overflow: visible !important;
              }
              .sheet-print-page {
                width: 100% !important;
                height: calc(297mm - 8mm) !important;
                max-height: calc(297mm - 8mm) !important;
                min-height: calc(297mm - 8mm) !important;
                box-sizing: border-box !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                overflow: hidden !important;
                border: 2px solid #000000 !important;
                background: #ffffff !important;
                padding: 4mm 5mm !important;
                margin: 0 !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
              }
              .sheet-page-1 {
                page-break-after: always !important;
                break-after: page !important;
                page-break-before: avoid !important;
                break-before: avoid !important;
              }
              .sheet-page-2 {
                page-break-before: always !important;
                break-before: page !important;
                page-break-after: avoid !important;
                break-after: avoid !important;
              }
            }
          `}} />
          <UrologyPaperSheet
            examData={examData}
            patient={effectivePatient}
            doctor={doctor}
            previousVisits={previousVisits}
            onChange={setExamData}
            patientRxHistory={patientRxHistory}
            currentVisitId={currentVisitId}
            currentAppointmentId={targetAppointmentId}
            isPrintOnly={true}
            fontScale={examFontScale}
          />
        </div>
      )}

      {/* هدف الطباعة 2: الروشتة الطبية الرسمية للمريض */}
      {printTarget === 'prescription' && (
        <div className="hidden print:block">
          <PrintablePrescriptionSlip
            examData={examData}
            patient={effectivePatient}
            doctor={doctor}
            printMode={rxPrintMode}
            pageMode={rxPrintPageMode}
            fontScale={examFontScale}
            layout={activePrintLayout ?? rxLayout}
          />
        </div>
      )}
    </div>
  );
}

export const UrologyExaminationForm = EntExaminationForm;
