import dotenv from 'dotenv';
dotenv.config();

import path from 'path';
import argon2 from 'argon2';
import { connectDB } from '../db/connection';
import { User, Setting, ExpenseCategory, DoctorStatus } from '../models';
import { DrugsService } from '../services/drugs.service';

export async function ensureSeedData() {
  console.log('--- Ensuring MongoDB Database Seed Data ---');

  // 1. Seed Users
  const usersToSeed = [
    {
      username: (process.env.SEED_ADMIN_USERNAME || 'admin').toLowerCase().trim(),
      password: process.env.SEED_ADMIN_PASSWORD || 'Admin@123456',
      name: 'System Administrator',
      role: 'ADMIN',
    },
    {
      username: (process.env.SEED_DOCTOR_USERNAME || 'doctor').toLowerCase().trim(),
      password: process.env.SEED_DOCTOR_PASSWORD || 'Doctor@123456',
      name: 'د. إسلام شكري',
      role: 'DOCTOR',
    },
    {
      username: (process.env.SEED_RECEPTION_USERNAME || 'reception').toLowerCase().trim(),
      password: process.env.SEED_RECEPTION_PASSWORD || 'Reception@123456',
      name: 'Reception Staff',
      role: 'RECEPTION',
    },
  ];

  for (const u of usersToSeed) {
    const existing = await User.findOne({ username: u.username });

    if (!existing) {
      const passwordHash = await argon2.hash(u.password);
      const user = await User.create({
        name: u.name,
        username: u.username,
        passwordHash,
        role: u.role,
        isActive: true,
      });
      console.log(`Created user: ${u.username} (${u.role}) [ID: ${user.id}]`);

      if (u.role === 'DOCTOR') {
        await DoctorStatus.findByIdAndUpdate(
          user.id,
          { _id: user.id, status: 'AVAILABLE' },
          { upsert: true },
        );
      }
    } else {
      let needsSave = false;
      if (!existing.passwordHash) {
        existing.passwordHash = await argon2.hash(u.password);
        needsSave = true;
      }
      if (!existing.isActive) {
        existing.isActive = true;
        needsSave = true;
      }
      if (needsSave) {
        await existing.save();
        console.log(`Updated existing user: ${u.username} (${u.role}) [ID: ${existing.id}]`);
      }

      if (u.role === 'DOCTOR') {
        const hasStatus = await DoctorStatus.exists({ _id: existing.id });
        if (!hasStatus) {
          await DoctorStatus.findByIdAndUpdate(
            existing.id,
            { _id: existing.id, status: 'AVAILABLE' },
            { upsert: true },
          );
        }
      }
    }
  }

  // 2. Seed Settings & 3. Expense Categories (parallelized for faster startup)
  const settingsToSeed: Record<string, string> = {
    clinicName: 'عيادة د. إسلام شكري لجراحة المسالك البولية',
    doctorDisplayName: 'د. إسلام شكري',
    specialty: 'جراحة المسالك البولية والتناسلية والذكورة',
    address: 'القاهرة - مصر',
    phone: '01000000000',
    workingHoursText: 'السبت - الخميس: ٩ صباحاً - ٩ مساءً',
    defaultConsultationFee: '300',
    currencyCode: 'EGP',
    receptionMonthlyExpenseLimit: '1000',
  };

  const categories = [
    'مستلزمات طبية وأدوية',
    'أدوات مكتبية ومطبوعات',
    'صيانة ونظافة',
    'كهرباء ومياه وإنترنت',
    'مصروفات نثرية وضيافة',
  ];

  await Promise.all([
    ...Object.entries(settingsToSeed).map(([key, value]) =>
      Setting.findByIdAndUpdate(key, { _id: key, value }, { upsert: true }),
    ),
    ...categories.map((catName) =>
      ExpenseCategory.findOneAndUpdate(
        { name: catName },
        { name: catName, isActive: true },
        { upsert: true },
      ),
    ),
  ]);

  // 4. Seed Urology Drugs Catalog, Forms & Notes (and remove any ENT drugs)
  await DrugsService.ensureDrugCatalogSetup();
  await DrugsService.getForms();
  await DrugsService.searchNotes('', 50);

  console.log('✅ [SEED] Database Seed Verified & Ready.');
}

export default ensureSeedData;

// Run directly from CLI only if explicitly executing the seed script
if (require.main === module && process.argv[1] && path.basename(process.argv[1]).toLowerCase().includes('seed')) {
  (async () => {
    await connectDB();
    await ensureSeedData();
    process.exit(0);
  })().catch((err) => {
    console.error('Seed script error:', err);
    process.exit(1);
  });
}
