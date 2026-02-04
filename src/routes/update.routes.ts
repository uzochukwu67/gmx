import { Router } from 'express';
import { updateController } from '../controllers/update.controller';

const router = Router();

router.post('/', updateController.createUpdate);
router.get('/:projectId', updateController.getProjectUpdates);

export default router;
