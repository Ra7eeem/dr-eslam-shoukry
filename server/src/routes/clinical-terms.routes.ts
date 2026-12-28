import { Router } from 'express';
import { clinicalTermsController } from '../controllers/clinical-terms.controller';
import { authMiddleware, requireRoles } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

router.get('/custom-fields', requireRoles('ADMIN', 'DOCTOR'), clinicalTermsController.getCustomFields);
router.post('/custom-fields', requireRoles('ADMIN', 'DOCTOR'), clinicalTermsController.addCustomField);
router.delete('/custom-fields/:id', requireRoles('ADMIN', 'DOCTOR'), clinicalTermsController.deleteCustomField);

router.get('/', requireRoles('ADMIN', 'DOCTOR'), clinicalTermsController.listTerms);
router.post('/record', requireRoles('ADMIN', 'DOCTOR'), clinicalTermsController.recordTerms);
router.delete('/:id', requireRoles('ADMIN', 'DOCTOR'), clinicalTermsController.deleteTerm);

export default router;
