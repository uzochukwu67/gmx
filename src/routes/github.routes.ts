import { Router } from 'express';
import { githubController } from '../controllers/github.controller';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

// Repository management
router.get('/repositories', requireAuth, githubController.listRepositories);
router.post('/connect', requireAuth, githubController.connectRepository);
router.delete('/disconnect/:projectId', requireAuth, githubController.disconnectRepository);

// Commit syncing
router.post('/sync/:projectId', requireAuth, githubController.syncCommits);
router.get('/commits/:projectId', requireAuth, githubController.getCommits);

// Webhook management
router.post('/webhook/install/:projectId', requireAuth, githubController.installWebhook);
router.delete('/webhook/uninstall/:projectId', requireAuth, githubController.uninstallWebhook);

// Webhook endpoint (public - no auth required)
router.post('/webhook', githubController.handleWebhook);

export default router;
