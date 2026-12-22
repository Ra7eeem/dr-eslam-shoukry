import {
  ClinicFacility,
  HeroStat,
  NavLinkItem,
  PatientReview,
  ServiceItem,
  TimelineMilestone,
} from './types';

/**
 * الموقع الرسمي للشركة المطورة لمنظومة نَفَس (Vyro Software)
 */
export const COMPANY_WEBSITE_URL = 'https://www.vyro.software/en';

/**
 * رسالة التنبيه عند طلب التجربة المباشرة للنظام
 */
export const TRY_DEMO_TOAST_MESSAGE = {
  ar: 'تواصل مع فريق تطوير Vyro Software لتجربة المنظومة ومعرفة كل التفاصيل: https://www.vyro.software/en',
  en: 'Contact the Vyro Software development team to try the system and learn all the details: https://www.vyro.software/en',
} as const;

/**
 * رقم واتساب العيادة المخصص للحجز والاستفسارات
 */
export const CLINIC_WHATSAPP_NUMBER = '201050792622';

/**
 * دالة لإنشاء رابط الواتساب المباشر مع رسالة مسبقة تدعم اللغتين
 */
export const getWhatsAppUrl = (message?: string, locale: string = 'ar'): string => {
  const defaultMsg =
    locale === 'en'
      ? 'Hello Dr. Islam Shoukry, I would like to book an appointment at the Urology clinic.'
      : 'مرحباً د. إسلام شكري، أود حجز موعد كشف في عيادة المسالك البولية والتناسلية.';
  const text = message ? encodeURIComponent(message) : encodeURIComponent(defaultMsg);
  return `https://wa.me/${CLINIC_WHATSAPP_NUMBER}?text=${text}`;
};

/**
 * روابط شريط التنقل العلوي
 */
export const NAV_LINKS: NavLinkItem[] = [
  { label: 'الرئيسية', href: '#hero' },
  { label: 'نبذة', href: '#about' },
  { label: 'المؤهلات', href: '#qualifications' },
  { label: 'الخدمات', href: '#services' },
  { label: 'العيادة', href: '#clinic' },
  { label: 'آراء المرضى', href: '#reviews' },
];

export const NAV_LINKS_EN: NavLinkItem[] = [
  { label: 'Home', href: '#hero' },
  { label: 'About', href: '#about' },
  { label: 'Qualifications', href: '#qualifications' },
  { label: 'Services', href: '#services' },
  { label: 'Clinic', href: '#clinic' },
  { label: 'Patient Reviews', href: '#reviews' },
];

export const getNavLinks = (isAr: boolean): NavLinkItem[] =>
  isAr ? NAV_LINKS : NAV_LINKS_EN;

/**
 * مميزات سريعة في شاشة الهيرو
 */
export const HERO_STATS: HeroStat[] = [
  {
    title: 'مناظير المسالك',
    subtitle: 'كلى · حالب · مثانة',
  },
  {
    title: 'تفتيت الحصوات',
    subtitle: 'بالليزر والموجات التصادمية',
  },
  {
    title: 'ذكورة وعقم',
    subtitle: 'تشخيص وعلاج متكامل',
  },
];

export const HERO_STATS_EN: HeroStat[] = [
  {
    title: 'Endourology',
    subtitle: 'Kidney · Ureter · Bladder',
  },
  {
    title: 'Stone Lithotripsy',
    subtitle: 'Laser & ESWL',
  },
  {
    title: 'Andrology & Fertility',
    subtitle: 'Comprehensive Care',
  },
];

export const getHeroStats = (isAr: boolean): HeroStat[] =>
  isAr ? HERO_STATS : HERO_STATS_EN;

/**
 * قائمة الخدمات الطبية التسع بنفس الترتيب والألوان والتصميم
 */
export const SERVICES_LIST: ServiceItem[] = [
  {
    id: 's-01',
    number: '01',
    title: 'مناظير الكلى والحالب والمثانة',
    description: 'تشخيص وعلاج حصوات وضيق الحالب والمثانة بالمنظار المرن والصلب.',
    theme: 'white',
    badgeColor: 'blue',
    linkColor: 'blue',
  },
  {
    id: 's-02',
    number: '02',
    title: 'تفتيت الحصوات بالليزر والموجات',
    description: 'تفتيت واستخراج حصوات الكلى والحالب والمثانة بأحدث تقنيات الليزر.',
    theme: 'navy',
    badgeColor: 'yellow',
    linkColor: 'yellow',
  },
  {
    id: 's-03',
    number: '03',
    title: 'تشخيص وعلاج تضخم البروستاتا',
    description: 'العلاج الدوائي واستئصال البروستاتا بالمنظار بأقل تدخل جراحي.',
    theme: 'white',
    badgeColor: 'navy',
    linkColor: 'blue',
  },
  {
    id: 's-04',
    number: '04',
    title: 'جراحات دوالي الخصية بالميكروسكوب',
    description: 'ربط الدوالي الجراحي بالميكروسكوب بدقة عالية لتحسين الخصوبة.',
    theme: 'navy',
    badgeColor: 'yellow',
    linkColor: 'yellow',
  },
  {
    id: 's-05',
    number: '05',
    title: 'التهابات المسالك البولية والمثانة',
    description: 'فحص وعلاج التهابات الكلى والمثانة والبروستاتا الحادة والمزمنة.',
    theme: 'white',
    badgeColor: 'blue',
    linkColor: 'blue',
  },
  {
    id: 's-06',
    number: '06',
    title: 'تأخر الإنجاب وأمراض الذكورة',
    description: 'تقييم وعلاج مشاكل الخصوبة وضعف الانتصاب وسرعة القذف.',
    theme: 'navy',
    badgeColor: 'yellow',
    linkColor: 'yellow',
  },
  {
    id: 's-07',
    number: '07',
    title: 'السلس البولي والمثانة العصبية',
    description: 'تقييم ديناميكية التبول وعلاج فرط نشاط المثانة وسلس البول.',
    theme: 'white',
    badgeColor: 'navy',
    linkColor: 'blue',
  },
  {
    id: 's-08',
    number: '08',
    title: 'مسالك بولية للأطفال',
    description: 'علاج التبول اللاإرادي، الإحليل السفلي، والخصية المعلقة للأطفال.',
    theme: 'navy',
    badgeColor: 'yellow',
    linkColor: 'yellow',
  },
  {
    id: 's-09',
    number: '09',
    title: 'سونار المسالك وأورام البولية',
    description: 'فحص الموجات فوق الصوتية (KUB) ومتابعة أورام الكلى والمثانة والبروستاتا.',
    theme: 'white',
    badgeColor: 'blue',
    linkColor: 'blue',
  },
];

export const SERVICES_LIST_EN: ServiceItem[] = [
  {
    id: 's-01',
    number: '01',
    title: 'Kidney, Ureter & Bladder Endoscopy',
    description: 'Endoscopic diagnosis and treatment of ureteral stones, strictures, and bladder lesions.',
    theme: 'white',
    badgeColor: 'blue',
    linkColor: 'blue',
  },
  {
    id: 's-02',
    number: '02',
    title: 'Laser & Shockwave Lithotripsy',
    description: 'Minimally invasive laser and ESWL stone fragmentation for kidney and ureter stones.',
    theme: 'navy',
    badgeColor: 'yellow',
    linkColor: 'yellow',
  },
  {
    id: 's-03',
    number: '03',
    title: 'Prostate Enlargement (BPH) Care',
    description: 'Medical management and minimally invasive endoscopic TURP / laser prostate procedures.',
    theme: 'white',
    badgeColor: 'navy',
    linkColor: 'blue',
  },
  {
    id: 's-04',
    number: '04',
    title: 'Microscopic Varicocelectomy',
    description: 'Precision microsurgical varicocele repair to relieve pain and improve fertility.',
    theme: 'navy',
    badgeColor: 'yellow',
    linkColor: 'yellow',
  },
  {
    id: 's-05',
    number: '05',
    title: 'Urinary Tract & Bladder Infections',
    description: 'Targeted treatment of acute and recurrent UTIs, cystitis, and prostatitis.',
    theme: 'white',
    badgeColor: 'blue',
    linkColor: 'blue',
  },
  {
    id: 's-06',
    number: '06',
    title: 'Andrology & Male Infertility',
    description: 'Comprehensive evaluation and treatment of male fertility and sexual health.',
    theme: 'navy',
    badgeColor: 'yellow',
    linkColor: 'yellow',
  },
  {
    id: 's-07',
    number: '07',
    title: 'Urinary Incontinence & OAB',
    description: 'Urodynamic assessment and management of overactive bladder and incontinence.',
    theme: 'white',
    badgeColor: 'navy',
    linkColor: 'blue',
  },
  {
    id: 's-08',
    number: '08',
    title: 'Pediatric Urology',
    description: 'Management of nocturnal enuresis, hypospadias, and undescended testis in children.',
    theme: 'navy',
    badgeColor: 'yellow',
    linkColor: 'yellow',
  },
  {
    id: 's-09',
    number: '09',
    title: 'Urology Ultrasound & Uro-Oncology',
    description: 'KUB bedside ultrasound, PVR evaluation, and screening for urological tumors.',
    theme: 'white',
    badgeColor: 'blue',
    linkColor: 'blue',
  },
];

export const getServicesList = (isAr: boolean): ServiceItem[] =>
  isAr ? SERVICES_LIST : SERVICES_LIST_EN;

/**
 * المحطات التعليمية والمهنية للطبيب
 */
export const TIMELINE_MILESTONES: TimelineMilestone[] = [
  {
    id: 'm-1',
    year: '[السنة]',
    degree: '[بكالوريوس الطب والجراحة]',
    institution: '[الجامعة]',
  },
  {
    id: 'm-2',
    year: '[السنة]',
    degree: '[الماجستير / الدبلوم]',
    institution: '[الجهة]',
  },
  {
    id: 'm-3',
    year: '[السنة]',
    degree: '[الدكتوراه / الزمالة]',
    institution: '[الجهة]',
  },
  {
    id: 'm-4',
    year: '[السنة — الحاضر]',
    degree: '[الوظيفة الحالية]',
    institution: '[المستشفى / العيادة]',
    isCurrent: true,
  },
];

export const TIMELINE_MILESTONES_EN: TimelineMilestone[] = [
  {
    id: 'm-1',
    year: '[Year]',
    degree: '[Bachelor of Medicine & Surgery (MBBCh)]',
    institution: '[University]',
  },
  {
    id: 'm-2',
    year: '[Year]',
    degree: "[Master's Degree / Diploma]",
    institution: '[Institution]',
  },
  {
    id: 'm-3',
    year: '[Year]',
    degree: '[Doctorate / Fellowship]',
    institution: '[Authority]',
  },
  {
    id: 'm-4',
    year: '[Year — Present]',
    degree: '[Current Position]',
    institution: '[Hospital / Clinic]',
    isCurrent: true,
  },
];

export const getTimelineMilestones = (isAr: boolean): TimelineMilestone[] =>
  isAr ? TIMELINE_MILESTONES : TIMELINE_MILESTONES_EN;

/**
 * أقسام ومرافق العيادة
 */
export const CLINIC_FACILITIES: ClinicFacility[] = [
  {
    id: 'c-main',
    title: '[صورة الواجهة / الاستقبال]',
    isFeatured: true,
  },
  {
    id: 'c-checkup',
    title: '[غرفة الكشف]',
  },
  {
    id: 'c-devices',
    title: '[الأجهزة]',
  },
  {
    id: 'c-endoscopy',
    title: '[المناظير]',
  },
  {
    id: 'c-waiting',
    title: '[صالة الانتظار]',
  },
];

export const CLINIC_FACILITIES_EN: ClinicFacility[] = [
  {
    id: 'c-main',
    title: '[Reception & Front Desk Photo]',
    isFeatured: true,
  },
  {
    id: 'c-checkup',
    title: '[Examination Room]',
  },
  {
    id: 'c-devices',
    title: '[Medical Devices]',
  },
  {
    id: 'c-endoscopy',
    title: '[Endoscopy Suite]',
  },
  {
    id: 'c-waiting',
    title: '[Waiting Lounge]',
  },
];

export const getClinicFacilities = (isAr: boolean): ClinicFacility[] =>
  isAr ? CLINIC_FACILITIES : CLINIC_FACILITIES_EN;

/**
 * آراء المرضى وتقييماتهم
 */
export const PATIENT_REVIEWS: PatientReview[] = [
  {
    id: 'r-1',
    accent: 'yellow',
    rating: 5,
    text: '[اكتب هنا رأي المريض كما كتبه]',
    patientName: '[اسم المريض]',
  },
  {
    id: 'r-2',
    accent: 'blue',
    rating: 5,
    text: '[اكتب هنا رأي المريض كما كتبه]',
    patientName: '[اسم المريض]',
  },
  {
    id: 'r-3',
    accent: 'navy',
    rating: 5,
    text: '[اكتب هنا رأي المريض كما كتبه]',
    patientName: '[اسم المريض]',
  },
];

export const PATIENT_REVIEWS_EN: PatientReview[] = [
  {
    id: 'r-1',
    accent: 'yellow',
    rating: 5,
    text: '[Patient review statement as written]',
    patientName: '[Patient Name]',
  },
  {
    id: 'r-2',
    accent: 'blue',
    rating: 5,
    text: '[Patient review statement as written]',
    patientName: '[Patient Name]',
  },
  {
    id: 'r-3',
    accent: 'navy',
    rating: 5,
    text: '[Patient review statement as written]',
    patientName: '[Patient Name]',
  },
];

export const getPatientReviews = (isAr: boolean): PatientReview[] =>
  isAr ? PATIENT_REVIEWS : PATIENT_REVIEWS_EN;

