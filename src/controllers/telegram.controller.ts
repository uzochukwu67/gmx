import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { telegramService } from '../services/telegram.service';
import { encrypt } from '../utils/encryption';

const prisma = new PrismaClient();

export class TelegramController {
    /**
     * Connect a Telegram bot to a project
     */
    async connectBot(req: Request, res: Response) {
        try {
            const { projectId, botToken, chatId } = req.body;

            if (!projectId || !botToken || !chatId) {
                return res.status(400).json({
                    error: 'Missing required fields: projectId, botToken, chatId'
                });
            }

            // Test the connection first
            const isValid = await telegramService.testConnection(chatId);
            if (!isValid) {
                return res.status(400).json({
                    error: 'Failed to connect to Telegram. Please check your bot token and chat ID.'
                });
            }

            // Check if account already exists
            const existing = await prisma.socialAccount.findFirst({
                where: {
                    projectId,
                    platform: 'telegram',
                },
            });

            if (existing) {
                // Update existing account
                const updated = await prisma.socialAccount.update({
                    where: { id: existing.id },
                    data: {
                        accessToken: encrypt(botToken),
                        username: chatId,
                        isActive: true,
                    },
                });

                return res.json({
                    message: 'Telegram bot updated successfully',
                    account: { id: updated.id, platform: updated.platform }
                });
            }

            // Create new account
            const account = await prisma.socialAccount.create({
                data: {
                    projectId,
                    platform: 'telegram',
                    username: chatId, // Store chatId in username field
                    accessToken: encrypt(botToken),
                    isActive: true,
                },
            });

            res.json({
                message: 'Telegram bot connected successfully',
                account: { id: account.id, platform: account.platform }
            });
        } catch (error) {
            console.error('Error connecting Telegram bot:', error);
            res.status(500).json({ error: 'Failed to connect Telegram bot' });
        }
    }

    /**
     * Send a message to Telegram group/channel
     */
    async sendMessage(req: Request, res: Response) {
        try {
            const { projectId, message, parseMode, buttons } = req.body;

            if (!projectId || !message) {
                return res.status(400).json({
                    error: 'Missing required fields: projectId, message'
                });
            }

            let result;

            if (buttons && buttons.length > 0) {
                result = await telegramService.sendMessageWithButtons(
                    projectId,
                    message,
                    buttons
                );
            } else {
                result = await telegramService.sendMessage(projectId, message, {
                    parseMode: parseMode || 'HTML',
                });
            }

            res.json({
                message: 'Message sent successfully',
                messageId: result.message_id,
                chatId: result.chat.id
            });
        } catch (error) {
            console.error('Error sending Telegram message:', error);
            res.status(500).json({ error: 'Failed to send message' });
        }
    }

    /**
     * Send a photo with caption
     */
    async sendPhoto(req: Request, res: Response) {
        try {
            const { projectId, photoUrl, caption, parseMode } = req.body;

            if (!projectId || !photoUrl) {
                return res.status(400).json({
                    error: 'Missing required fields: projectId, photoUrl'
                });
            }

            const result = await telegramService.sendPhoto(projectId, photoUrl, {
                caption,
                parseMode: parseMode || 'HTML',
            });

            res.json({
                message: 'Photo sent successfully',
                messageId: result.message_id
            });
        } catch (error) {
            console.error('Error sending Telegram photo:', error);
            res.status(500).json({ error: 'Failed to send photo' });
        }
    }

    /**
     * Get bot information
     */
    async getBotInfo(req: Request, res: Response) {
        try {
            const { projectId } = req.params;

            const botInfo = await telegramService.getBotInfo(projectId);
            const chatInfo = await telegramService.getChatInfo(projectId);

            res.json({
                bot: {
                    id: botInfo.id,
                    username: botInfo.username,
                    firstName: botInfo.first_name,
                },
                chat: {
                    id: chatInfo.id,
                    title: chatInfo.title,
                    type: chatInfo.type,
                }
            });
        } catch (error) {
            console.error('Error getting Telegram info:', error);
            res.status(500).json({ error: 'Failed to get bot information' });
        }
    }

    /**
     * Test connection
     */
    async testConnection(req: Request, res: Response) {
        try {
            const { chatId } = req.body;

            if (!chatId) {
                return res.status(400).json({ error: 'Missing chatId' });
            }

            const isValid = await telegramService.testConnection(chatId);

            if (isValid) {
                res.json({ message: 'Connection successful' });
            } else {
                res.status(400).json({ error: 'Connection failed' });
            }
        } catch (error) {
            console.error('Error testing connection:', error);
            res.status(500).json({ error: 'Failed to test connection' });
        }
    }

    /**
     * Disconnect Telegram bot
     */
    async disconnectBot(req: Request, res: Response) {
        try {
            const { projectId } = req.params;

            await prisma.socialAccount.updateMany({
                where: {
                    projectId,
                    platform: 'telegram',
                },
                data: {
                    isActive: false,
                },
            });

            res.json({ message: 'Telegram bot disconnected successfully' });
        } catch (error) {
            console.error('Error disconnecting Telegram bot:', error);
            res.status(500).json({ error: 'Failed to disconnect bot' });
        }
    }
}

export const telegramController = new TelegramController();
