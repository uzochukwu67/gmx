import { Router } from 'express';
import { telegramController } from '../controllers/telegram.controller';

const router = Router();

// Connect Telegram bot to a project
router.post('/connect', (req, res) => telegramController.connectBot(req, res));

// Send message to Telegram group/channel
router.post('/send', (req, res) => telegramController.sendMessage(req, res));

// Send photo with caption
router.post('/send-photo', (req, res) => telegramController.sendPhoto(req, res));

// Get bot and chat information
router.get('/info/:projectId', (req, res) => telegramController.getBotInfo(req, res));

// Test connection
router.post('/test', (req, res) => telegramController.testConnection(req, res));

// Disconnect bot
router.delete('/disconnect/:projectId', (req, res) => telegramController.disconnectBot(req, res));

export default router;
