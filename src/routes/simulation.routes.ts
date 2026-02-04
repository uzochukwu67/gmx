import { Router } from 'express';
import { simulationController } from '../controllers/simulation.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

router.post('/blockchain', requireAuth, simulationController.triggerBlockchainEvent);
router.post('/github', requireAuth, simulationController.triggerGithubPR);

export default router;
