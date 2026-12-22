process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/clinic-dr-omar-test-urology';

import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { connectDB } from '../db/connection';
import {
  Appointment,
  ClinicNote,
  Drug,
  DrugForm,
  Patient,
  Prescription,
  Setting,
  User,
  Visit,
} from '../models';
import { DrugsService } from './drugs.service';
import { AppointmentsService } from './appointments.service';
import { VisitsService } from './visits.service';

describe('Urology Catalog, Multi-Visit History & Clinical Search', () => {
  beforeAll(async () => {
    await connectDB();
    await mongoose.connection.dropDatabase();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  it('1. Removes legacy ENT drugs/forms/notes and seeds Urology catalog', async () => {
    // Seed legacy ENT items first to verify migration removes them cleanly
    await Drug.create([
      { name: 'Otrivin', form: 'Nasal Drops', dose: 'نقطتين' },
      { name: 'Otocort', form: 'Ear Drops', dose: '3 نقط' },
      { name: 'Congestal', form: 'Tablet', dose: 'قرص' },
    ]);
    await DrugForm.create({
      name: 'Nasal Spray',
      nameAr: 'بخاخ أنف',
      defaultDose: 'بخة',
      defaultInstructions: 'في كل فتحة أنف',
      isCustom: false,
    });
    await ClinicNote.create({
      text: 'عدم استخدام أعواد تنظيف الأذن أو إدخال الماء للأذن',
      isActive: true,
    });

    (DrugsService as any).catalogSetupPromise = null;
    await Setting.deleteMany({
      _id: { $in: ['urology_catalog_migrated_v1', 'urology_clinic_notes_v1'] },
    });

    await DrugsService.ensureDrugCatalogSetup();
    const forms = await DrugsService.getForms();
    const notes = await DrugsService.searchNotes('', 100);
    const allDrugs = await DrugsService.searchDrugs('', 200);

    const drugNames = allDrugs.map((d) => d.name.toLowerCase());
    expect(drugNames).not.toContain('otrivin');
    expect(drugNames).not.toContain('otocort');
    expect(drugNames).not.toContain('congestal');
    expect(drugNames).toContain('tamsulin');
    expect(drugNames).toContain('ciprobay');
    expect(drugNames).toContain('rowatinex');

    const formNames = forms.map((f) => f.name);
    expect(formNames).not.toContain('Nasal Spray');
    expect(formNames).toContain('Urethral Gel');
    expect(formNames).toContain('Sachet');

    const noteTexts = notes.map((n) => n.text);
    expect(noteTexts).not.toContain('عدم استخدام أعواد تنظيف الأذن أو إدخال الماء للأذن');
    expect(noteTexts).toContain('الإكثار من شرب الماء والسوائل (2.5 إلى 3 لتر يومياً) وعدم حبس البول');
    expect(noteTexts).toContain('KUB Ultrasound + Post-Void Residual Urine (PVR)');
  });

  it('2. Preserves patientVisitsHistory and inherits prior urology sheet without duplicating Rx', async () => {
    const doctorId = uuidv4();
    const patientId = uuidv4();

    await User.create({
      _id: doctorId,
      name: 'د. عمر',
      username: `dr_omar_${doctorId.slice(0, 8)}`,
      passwordHash: 'hash',
      role: 'DOCTOR',
      isActive: true,
    });

    await Patient.create({
      _id: patientId,
      fileNumber: 'U-101',
      fullName: 'محمود حسن إبراهيم',
      searchName: 'محمود حسن ابراهيم',
      phone: '01099887766',
      gender: 'MALE',
      age: 58,
      createdById: doctorId,
    });

    const appt1Id = uuidv4();
    const visit1Id = uuidv4();
    await Appointment.create({
      _id: appt1Id,
      patientId,
      doctorId,
      clinicDate: '2026-10-01',
      source: 'WALK_IN',
      type: 'EXAMINATION',
      status: 'COMPLETED',
      queueNumber: 1,
      queueOrder: 1,
      createdById: doctorId,
    });

    await Visit.create({
      _id: visit1Id,
      appointmentId: appt1Id,
      patientId,
      doctorId,
      complaint: 'Weak stream & nocturia x4',
      diagnosis: 'BPH with LUTS',
      status: 'CLOSED',
      entExamination: {
        complaint: 'Weak stream & nocturia x4',
        diagnosis: 'BPH with LUTS',
        urology: {
          ipss: { totalScore: '22', qolScore: '4', severity: 'Severe' },
          prostateGenitalia: {
            prostateSize: 'Enlarged Gr II (+45g)',
            consistency: 'Firm Benign Smooth',
          },
          ultrasound: {
            rtKidney: 'Gr II HN',
            uroflowQmax: '8.5 ml/s',
            bladderPvr: '95 ml',
          },
        },
        additionalVisits: [
          {
            id: uuidv4(),
            date: '2026-10-08',
            label: 'متابعة 1',
            complaintUpdate: 'تحسن بسيط في التبول الليلي',
            examUpdate: 'PVR reduced to 40 ml',
            diagnosisUpdate: 'Responding BPH',
            notes: 'PVR reduced to 40 ml',
          },
        ],
        prescriptionItems: [
          {
            id: uuidv4(),
            drugName: 'Tamsulin',
            form: 'Capsule',
            concentration: '0.4 mg',
            dose: 'كبسولة واحدة',
            frequency: 'مرة يومياً مساءً',
            duration: 'شهر',
          },
        ],
      },
    });

    await Prescription.create({
      visitId: visit1Id,
      appointmentId: appt1Id,
      patientId,
      doctorId,
      versionNumber: 1,
      items: [
        {
          drugName: 'Tamsulin',
          form: 'Capsule',
          concentration: '0.4 mg',
          dose: 'كبسولة واحدة',
          frequency: 'مرة يومياً مساءً',
          duration: 'شهر',
          sortOrder: 0,
        },
      ],
    });

    const appt2Id = uuidv4();
    await Appointment.create({
      _id: appt2Id,
      patientId,
      doctorId,
      clinicDate: '2026-10-15',
      source: 'SCHEDULED',
      type: 'FOLLOW_UP',
      status: 'IN_PROGRESS',
      queueNumber: 2,
      queueOrder: 2,
      createdById: doctorId,
    });
    await Visit.create({
      appointmentId: appt2Id,
      patientId,
      doctorId,
      status: 'OPEN',
      entExamination: {},
    });

    const loaded = await AppointmentsService.getAppointmentById(appt2Id);

    // الزيارة الجديدة تبدأ نظيفة بدون نسخ قياسات أو سونار الزيارة السابقة فوقها
    expect(loaded.visit?.entExamination?.urology?.ultrasound?.rtKidney).toBe('');
    expect(loaded.visit?.entExamination?.complaint || '').toBe('');
    expect(loaded.visit?.entExamination?.prescriptionItems).toEqual([]);
    expect(loaded.previousVisits).toHaveLength(1);
    expect(loaded.patientVisitsHistory).toHaveLength(1);
    expect(loaded.patientVisitsHistory[0]).toMatchObject({
      visitId: visit1Id,
      clinicDate: '2026-10-01',
      diagnosis: 'BPH with LUTS',
    });
    expect(loaded.patientVisitsHistory[0].urology?.ultrasound?.rtKidney).toBe('Gr II HN');
    expect(loaded.patientVisitsHistory[0].prescriptionItems[0].drugName).toBe('Tamsulin');

    const byKidney = await VisitsService.clinicalSearch('Gr II HN', doctorId);
    expect(byKidney.length).toBeGreaterThanOrEqual(1);
    expect(byKidney.some((r: any) => r.patientId === patientId)).toBe(true);

    const byFollowup = await VisitsService.clinicalSearch('Responding BPH', doctorId);
    expect(byFollowup.some((r: any) => r.patientId === patientId)).toBe(true);
  });
});
