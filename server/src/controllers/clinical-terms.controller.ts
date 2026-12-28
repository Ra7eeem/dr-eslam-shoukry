import { Request, Response } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { sendSuccess } from '../utils/response';
import { ClinicalTermsService } from '../services/clinical-terms.service';
import { ClinicalTermCategory } from '../models';

export class ClinicalTermsController {
  listTerms = asyncHandler(async (req: Request, res: Response) => {
    const category = (req.query.category as ClinicalTermCategory) || 'complaint';
    const q = (req.query.q as string) || '';
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;
    const terms = await ClinicalTermsService.listTerms({ category, q, limit });
    sendSuccess(res, terms);
  });

  recordTerms = asyncHandler(async (req: Request, res: Response) => {
    const category = req.body?.category as ClinicalTermCategory;
    const texts = req.body?.texts ?? req.body?.text ?? '';
    const saved = await ClinicalTermsService.recordTerms({ category, texts });
    sendSuccess(res, saved, { message: 'Clinical terms recorded' });
  });

  deleteTerm = asyncHandler(async (req: Request, res: Response) => {
    await ClinicalTermsService.deleteTerm(req.params.id);
    sendSuccess(res, { success: true });
  });

  getCustomFields = asyncHandler(async (_req: Request, res: Response) => {
    const fields = await ClinicalTermsService.getCustomFields();
    sendSuccess(res, fields);
  });

  addCustomField = asyncHandler(async (req: Request, res: Response) => {
    const fields = await ClinicalTermsService.addCustomField({
      section: req.body?.section,
      label: req.body?.label,
      fieldType: req.body?.fieldType,
    });
    sendSuccess(res, fields, { message: 'Custom field saved permanently' });
  });

  deleteCustomField = asyncHandler(async (req: Request, res: Response) => {
    const fields = await ClinicalTermsService.deleteCustomField(req.params.id);
    sendSuccess(res, fields, { message: 'Custom field deleted' });
  });
}

export const clinicalTermsController = new ClinicalTermsController();
