import { Router } from 'express';
import { contentController } from '../controllers/content.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

router.use(requireAuth);

router.get('/all', contentController.getAllContent);
router.get('/:projectId', contentController.getProjectContent);
router.put('/:id/approve', contentController.approveContent);
router.delete('/:id', contentController.deleteContent);

export default router;
