export interface DrawingSnapshot {
  id: string;
  date: string;
  drawing: string;
  label?: string;
  notes?: string;
}

export interface EntEarSide {
  swelling?: string;
  tenderness?: string;
  discharge?: string;
  rinne?: '+ve' | '-ve' | string;
  fistula?: string;
  deformity?: string;
  battleSign?: string;
  facialPalsy?: string;
  others?: string;
}

export interface EntEarExam {
  rt: EntEarSide;
  lt: EntEarSide;
  weber?: 'Centralized' | 'Lateralized Rt' | 'Lateralized Lt' | string;
  drawing?: string; // Base64 transparent drawing layer by the doctor
  drawingHistory?: DrawingSnapshot[]; // أرشيف تاريخ الرسومات السابقة للمريض
  vestibular: {
    rombergTest?: string;
    dexahallpike?: string;
    highSteppage?: string;
    headShaking?: string;
    headThrust?: string;
    caloricTest?: string;
    others?: string;
  };
}

export interface EntNoseSide {
  septum?: string;
  infTurbinate?: string;
  bleeders?: string;
  discharge?: string;
  polypsGrade?: 'Grade I' | 'Grade II' | 'Grade III' | 'Grade IV' | string;
  mass?: string;
  eye?: string;
  nasopharynx?: string;
  edema?: string;
}

export interface EntNoseExam {
  rt: EntNoseSide;
  lt: EntNoseSide;
  deformity?: string;
  drawing?: string; // Base64 transparent drawing layer by the doctor
  drawingHistory?: DrawingSnapshot[];
}

export interface EntOropharynxExam {
  mallampati?: 'Class I' | 'Class II' | 'Class III' | 'Class IV' | string;
  drawing?: string; // Base64 drawing layer
  drawingHistory?: DrawingSnapshot[];
  tonsils?: string;
  adenoid?: string;
  softPalate?: string;
  uvula?: string;
  tongue?: string;
  sublingualArea?: string;
  buccalMucosa?: string;
  signsOfReflux?: string;
}

export interface EntLarynxExam {
  lymphNode?: string;
  swelling?: string;
  mouresSign?: string;
  thyroid?: string;
  parotid?: string;
  submandibular?: string;
  indirectLaryngoscope?: string;
  others?: string;
  drawing?: string; // Base64 transparent drawing layer by the doctor
  drawingHistory?: DrawingSnapshot[];
}

export interface InvestigationItem {
  id: string;
  name: string;
  revealed?: string;
}

export interface EntInvestigations {
  present?: string;
  presentRevealed?: string;
  need?: string;
  needRevealed?: string;
  presentList?: InvestigationItem[];
  needList?: InvestigationItem[];
}

export interface AdditionalVisit {
  id: string;
  visitNumber: number;
  label?: string;
  date?: string;
  notes?: string;
  complaintUpdate?: string;
  examUpdate?: string;
  diagnosisUpdate?: string;
  treatmentUpdate?: string;
}

export interface UrologyVitalSigns {
  bp?: string;
  temp?: string;
  pulse?: string;
  catheterInSitu?: string;
}

export interface UrologyIpss {
  totalScore?: string;
  severity?: string;
  qol?: string;
  scores?: number[];
}

export interface UrologyKubSide {
  loinTenderness?: string;
  bimanualPalpation?: string;
  scarSwellingPcn?: string;
  others?: string;
}

export interface UrologyBladderExam {
  suprapubicTenderness?: string;
  palpableBladder?: string;
  catheterScar?: string;
  pelvicFindings?: string;
}

export interface UrologyKubExam {
  summary?: string;
  rt: UrologyKubSide;
  lt: UrologyKubSide;
  bladder: UrologyBladderExam;
  drawing?: string;
  drawingHistory?: DrawingSnapshot[];
}

export type CustomExamSectionKey = 'kub' | 'prostate' | 'scrotum';

export interface CustomExamFieldDef {
  id: string;
  section: CustomExamSectionKey;
  label: string;
  fieldType: 'input' | 'textarea';
}

export interface UrologyProstateGenitaliaExam {
  prostateSize?: string;
  consistency?: string;
  medianSulcus?: string;
  tenderness?: string;
  rectalMucosa?: string;
  urethralMeatus?: string;
  penisShaft?: string;
  hernialOrifices?: string;
  others?: string;
  drawing?: string;
  drawingHistory?: DrawingSnapshot[];
}

export interface UrologyScrotumSide {
  testis?: string;
  epididymis?: string;
  varicocele?: string;
  hydroceleMass?: string;
}

export interface UrologyScrotumExam {
  rt: UrologyScrotumSide;
  lt: UrologyScrotumSide;
  drawing?: string;
  drawingHistory?: DrawingSnapshot[];
}

export interface UrologyUltrasoundExam {
  rtKidney?: string;
  ltKidney?: string;
  bladderPvr?: string;
  prostateSizeGm?: string;
  uroflowQmax?: string;
  scrotalDoppler?: string;
  others?: string;
  summary?: string;
  videoSummaries?: Record<string, string>;
}

export interface SonarMediaAttachment {
  id: string;
  fileName: string;
  originalFileName?: string;
  url: string;
  mimeType: string;
  kind: 'video' | 'image';
  fileSize?: number;
  visitDate?: string;
  capturedAt: string;
  label?: string;
  notes?: string;
}

export interface DatedClinicalEntry {
  id: string;
  recordedDate: string;
  recordedTime?: string;
  kind: 'vitals_only' | 'ultrasound_only' | 'full_visit_snapshot';
  label?: string;
  vitalSigns?: UrologyVitalSigns;
  ultrasound?: UrologyUltrasoundExam;
  complaint?: string;
  historyOfPresentIllness?: string;
  kubSummary?: string;
  prostateSummary?: string;
  scrotumSummary?: string;
  investigationsSummary?: string;
  diagnosis?: string;
  operationNeeded?: string;
  operativeData?: string;
  followUpDate?: string;
  sonarMedia?: SonarMediaAttachment[];
}

export interface UrologyExam {
  vitalSigns?: UrologyVitalSigns;
  ipss?: UrologyIpss;
  kub: UrologyKubExam;
  prostateGenitalia: UrologyProstateGenitaliaExam;
  scrotum: UrologyScrotumExam;
  ultrasound: UrologyUltrasoundExam;
}

export interface PrescriptionMedicine {
  id: string;
  drugName: string;
  form?: string;
  concentration?: string;
  dose: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface EntExaminationData {
  // 1. Demographics & Header
  fileNo?: string;
  date?: string;
  residence?: string;
  maritalStatus?: string;
  work?: string;
  habits?: string;
  smokingIndex?: string;

  // 2. Complaint & Illness History
  nb?: string;
  nbAutoSnapshot?: string;
  complaint?: string;
  historyOfPresentIllness?: string;

  // 3. Past & Family History
  medicalProblems?: string;
  drugs?: string;
  allergies?: string;
  previousOperationsNotRelated?: string;
  previousOperationsRelated?: string;
  familyHistory?: string;

  // 3.5 Urology Examination (Primary Specialty)
  urology?: UrologyExam;

  // 4. Legacy ENT fields (kept optional for backward compatibility)
  ear?: EntEarExam;
  nose?: EntNoseExam;
  oropharynx?: EntOropharynxExam;
  larynx?: EntLarynxExam;

  // 8. Investigations
  investigations: EntInvestigations;

  // 9. Treatment & Prescription
  prescriptionItems: PrescriptionMedicine[];
  treatmentNotes?: string;

  // 10. Diagnosis & Surgical Plan & Follow up
  diagnosis?: string;
  followUpDate?: string;
  operationNeeded?: string;
  operativeData?: string;
  secondVisitNotes?: string;
  thirdVisitNotes?: string;
  additionalVisits?: AdditionalVisit[];

  // 11. Sonar media attachments & dated tracking
  sonarMedia?: SonarMediaAttachment[];
  activeEntryDate?: string;
  activeEntryMode?: 'current_visit' | 'added_now';
  datedEntries?: DatedClinicalEntry[];

  // 12. Custom per-visit & permanent section fields
  visitCustomFields?: CustomExamFieldDef[];
  customFieldValues?: Record<string, string>;
}

export interface PreviousVisitSummary {
  id: string;
  visitId?: string;
  appointmentId?: string;
  visitNumber: number;
  clinicDate: string;
  activeEntryDate?: string;
  appointmentType: string;
  status?: string;
  complaint?: string;
  historyOfPresentIllness?: string;
  diagnosis?: string;
  treatmentNotes?: string;
  operationNeeded?: string;
  operativeData?: string;
  followUpDate?: string;
  urology?: UrologyExam | null;
  investigations?: EntInvestigations | null;
  sonarMedia?: SonarMediaAttachment[];
  prescriptionItems?: PrescriptionMedicine[];
  datedEntries?: DatedClinicalEntry[];
  additionalVisits?: AdditionalVisit[];
  visitCustomFields?: CustomExamFieldDef[];
  customFieldValues?: Record<string, string>;
}

export type UrologyExaminationData = EntExaminationData;

