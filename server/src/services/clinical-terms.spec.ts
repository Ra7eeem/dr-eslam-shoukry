process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/clinic-dr-omar-test-clinical-terms';

import mongoose from 'mongoose';
import { connectDB } from '../db/connection';
import { ClinicalTerm, Setting } from '../models';
import { ClinicalTermsService } from './clinical-terms.service';

describe('ClinicalTermsService & Permanent Custom Fields', () => {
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

  it('records complaints/HPI/investigations, increments usageCount, and sorts prefix-first & most-used first', async () => {
    (ClinicalTermsService as any).seededChecked = false;
    await Setting.deleteMany({});
    await ClinicalTerm.deleteMany({});

    // Record custom complaints
    await ClinicalTermsService.recordTerms({
      category: 'complaint',
      texts: 'Kidney Stone Pain • Keep monitoring flank',
    });
    await ClinicalTermsService.recordTerms({
      category: 'complaint',
      texts: 'Kidney Stone Pain',
    });
    await ClinicalTermsService.recordTerms({
      category: 'complaint',
      texts: 'Rt Renal Colic',
    });

    // Top list without query returns most used first
    const allComplaints = await ClinicalTermsService.listTerms({
      category: 'complaint',
      q: '',
      limit: 50,
    });
    expect(allComplaints[0].text).toBe('Kidney Stone Pain');
    expect(allComplaints[0].usageCount).toBe(2);

    // Prefix search with 'k' returns 'K...' terms first
    const kMatches = await ClinicalTermsService.listTerms({
      category: 'complaint',
      q: 'k',
      limit: 50,
    });
    expect(kMatches.length).toBeGreaterThanOrEqual(2);
    expect(kMatches[0].text).toBe('Kidney Stone Pain');
    expect(kMatches.slice(0, 2).every((x) => x.text.toLowerCase().startsWith('k'))).toBe(true);

    // HPI Details recording & search
    await ClinicalTermsService.recordTerms({
      category: 'hpi',
      texts: 'Radiating to groin • Intermittent bouts',
    });
    const hpiMatches = await ClinicalTermsService.listTerms({
      category: 'hpi',
      q: 'rad',
      limit: 20,
    });
    expect(hpiMatches[0].text).toBe('Radiating to groin');
    expect(hpiMatches[0].usageCount).toBe(1);

    // Investigations: new CT test is saved and appears under 'ct' prefix search
    await ClinicalTermsService.recordTerms({
      category: 'investigation',
      texts: 'CT Pelvis With Contrast',
    });
    const ctMatches = await ClinicalTermsService.listTerms({
      category: 'investigation',
      q: 'ct',
      limit: 20,
    });
    expect(ctMatches.some((x) => x.text === 'CT Pelvis With Contrast')).toBe(true);
    expect(ctMatches.every((x) => x.text.toLowerCase().includes('ct'))).toBe(true);
    // Prefix 'CT...' items appear before 'Non-Contrast CT...'
    const firstNonPrefixIdx = ctMatches.findIndex(
      (x) => !x.text.toLowerCase().startsWith('ct'),
    );
    if (firstNonPrefixIdx !== -1) {
      expect(
        ctMatches.slice(firstNonPrefixIdx).every((x) => !x.text.toLowerCase().startsWith('ct')),
      ).toBe(true);
    }

    // Delete a term
    const target = ctMatches.find((x) => x.text === 'CT Pelvis With Contrast');
    expect(target).toBeDefined();
    await ClinicalTermsService.deleteTerm(target!.id);
    const afterDelete = await ClinicalTermsService.listTerms({
      category: 'investigation',
      q: 'CT Pelvis With Contrast',
      limit: 20,
    });
    expect(afterDelete.some((x) => x.text === 'CT Pelvis With Contrast')).toBe(false);
  });

  it('persists and deletes permanent custom exam fields across patients', async () => {
    const afterAdd1 = await ClinicalTermsService.addCustomField({
      section: 'kub',
      label: 'Nephrostomy Output',
      fieldType: 'input',
    });
    expect(afterAdd1).toHaveLength(1);
    expect(afterAdd1[0]).toMatchObject({
      section: 'kub',
      label: 'Nephrostomy Output',
      fieldType: 'input',
    });

    const afterAdd2 = await ClinicalTermsService.addCustomField({
      section: 'prostate',
      label: 'Bladder Neck Notes',
      fieldType: 'textarea',
    });
    expect(afterAdd2).toHaveLength(2);

    const fetched = await ClinicalTermsService.getCustomFields();
    expect(fetched).toHaveLength(2);

    await ClinicalTermsService.deleteCustomField(afterAdd1[0].id);
    const afterDelete = await ClinicalTermsService.getCustomFields();
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0].label).toBe('Bladder Neck Notes');
  });
});
