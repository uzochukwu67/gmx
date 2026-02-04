import TelegramBot from 'node-telegram-bot-api';
import config from '../config';
import { PrismaClient } from '@prisma/client';
import { decrypt } from '../utils/encryption';

const prisma = new PrismaClient();

interface SendMessageOptions {
    parseMode?: 'Markdown' | 'HTML';
    disableWebPagePreview?: boolean;
    disableNotification?: boolean;
    replyMarkup?: TelegramBot.InlineKeyboardMarkup;
}

interface SendPhotoOptions {
    caption?: string;
    parseMode?: 'Markdown' | 'HTML';
    replyMarkup?: TelegramBot.InlineKeyboardMarkup;
}

export class TelegramService {
    private bots: Map<string, TelegramBot> = new Map();

    /**
     * Get or create a Telegram bot instance for a project
     */
    private async getBotForProject(projectId: string): Promise<{ bot: TelegramBot; chatId: string }> {
        const socialAccount = await prisma.socialAccount.findFirst({
            where: {
                projectId,
                platform: 'telegram',
                isActive: true,
            },
        });

        if (!socialAccount) {
            throw new Error('No active Telegram account found for this project');
        }

        const botToken = decrypt(socialAccount.accessToken);
        const chatId = socialAccount.username; // We store chatId in username field

        // Reuse existing bot instance if available
        if (!this.bots.has(projectId)) {
            const bot = new TelegramBot(botToken, { polling: false });
            this.bots.set(projectId, bot);
        }

        return {
            bot: this.bots.get(projectId)!,
            chatId,
        };
    }

    /**
     * Get default bot (using config token)
     */
    private getDefaultBot(): TelegramBot {
        if (!config.telegram.botToken) {
            throw new Error('Telegram bot token not configured');
        }

        if (!this.bots.has('default')) {
            const bot = new TelegramBot(config.telegram.botToken, { polling: false });
            this.bots.set('default', bot);
        }

        return this.bots.get('default')!;
    }

    /**
     * Send a text message to a Telegram chat
     */
    async sendMessage(
        projectId: string,
        message: string,
        options?: SendMessageOptions
    ): Promise<TelegramBot.Message> {
        const { bot, chatId } = await this.getBotForProject(projectId);

        const sendOptions: TelegramBot.SendMessageOptions = {
            parse_mode: options?.parseMode,
            disable_web_page_preview: options?.disableWebPagePreview,
            disable_notification: options?.disableNotification,
            reply_markup: options?.replyMarkup,
        };

        return await bot.sendMessage(chatId, message, sendOptions);
    }

    /**
     * Send a photo with optional caption
     */
    async sendPhoto(
        projectId: string,
        photoUrl: string,
        options?: SendPhotoOptions
    ): Promise<TelegramBot.Message> {
        const { bot, chatId } = await this.getBotForProject(projectId);

        const sendOptions: TelegramBot.SendPhotoOptions = {
            caption: options?.caption,
            parse_mode: options?.parseMode,
            reply_markup: options?.replyMarkup,
        };

        return await bot.sendPhoto(chatId, photoUrl, sendOptions);
    }

    /**
     * Send multiple photos as a media group
     */
    async sendMediaGroup(
        projectId: string,
        mediaUrls: string[],
        caption?: string
    ): Promise<TelegramBot.Message[]> {
        const { bot, chatId } = await this.getBotForProject(projectId);

        const media: TelegramBot.InputMedia[] = mediaUrls.map((url, index) => ({
            type: 'photo',
            media: url,
            caption: index === 0 ? caption : undefined,
        }));

        return await bot.sendMediaGroup(chatId, media);
    }

    /**
     * Send a message with inline keyboard buttons
     */
    async sendMessageWithButtons(
        projectId: string,
        message: string,
        buttons: Array<Array<{ text: string; url?: string; callbackData?: string }>>
    ): Promise<TelegramBot.Message> {
        const { bot, chatId } = await this.getBotForProject(projectId);

        const inlineKeyboard: TelegramBot.InlineKeyboardButton[][] = buttons.map(row =>
            row.map(btn => {
                if (btn.url) {
                    return { text: btn.text, url: btn.url };
                } else if (btn.callbackData) {
                    return { text: btn.text, callback_data: btn.callbackData };
                }
                return { text: btn.text, callback_data: 'noop' };
            })
        );

        return await bot.sendMessage(chatId, message, {
            parse_mode: 'HTML',
            reply_markup: {
                inline_keyboard: inlineKeyboard,
            },
        });
    }

    /**
     * Get bot information
     */
    async getBotInfo(projectId?: string): Promise<TelegramBot.User> {
        if (projectId) {
            const { bot } = await this.getBotForProject(projectId);
            return await bot.getMe();
        } else {
            const bot = this.getDefaultBot();
            return await bot.getMe();
        }
    }

    /**
     * Get chat information
     */
    async getChatInfo(projectId: string): Promise<TelegramBot.Chat> {
        const { bot, chatId } = await this.getBotForProject(projectId);
        return await bot.getChat(chatId);
    }

    /**
     * Test connection by sending a test message
     */
    async testConnection(chatId: string): Promise<boolean> {
        try {
            const bot = this.getDefaultBot();
            await bot.sendMessage(chatId, '✅ Bot connected successfully!');
            return true;
        } catch (error) {
            console.error('Failed to test Telegram connection:', error);
            return false;
        }
    }

    /**
     * Format message with Telegram HTML
     */
    formatHTML(text: string): string {
        // Escape special HTML characters
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    /**
     * Format message with Telegram Markdown
     */
    formatMarkdown(text: string): string {
        // Telegram uses MarkdownV2 which requires escaping special characters
        const specialChars = ['_', '*', '[', ']', '(', ')', '~', '`', '>', '#', '+', '-', '=', '|', '{', '}', '.', '!'];
        let formatted = text;

        for (const char of specialChars) {
            formatted = formatted.replace(new RegExp(`\\${char}`, 'g'), `\\${char}`);
        }

        return formatted;
    }

    /**
     * Split long messages into chunks (Telegram limit is 4096 characters)
     */
    splitMessage(message: string, maxLength: number = 4096): string[] {
        if (message.length <= maxLength) {
            return [message];
        }

        const chunks: string[] = [];
        let currentChunk = '';

        const lines = message.split('\n');

        for (const line of lines) {
            if ((currentChunk + line + '\n').length > maxLength) {
                if (currentChunk) {
                    chunks.push(currentChunk.trim());
                    currentChunk = '';
                }

                // If a single line is longer than maxLength, split it
                if (line.length > maxLength) {
                    for (let i = 0; i < line.length; i += maxLength) {
                        chunks.push(line.substring(i, i + maxLength));
                    }
                } else {
                    currentChunk = line + '\n';
                }
            } else {
                currentChunk += line + '\n';
            }
        }

        if (currentChunk) {
            chunks.push(currentChunk.trim());
        }

        return chunks;
    }

    /**
     * Send long message (automatically splits if needed)
     */
    async sendLongMessage(
        projectId: string,
        message: string,
        options?: SendMessageOptions
    ): Promise<TelegramBot.Message[]> {
        const chunks = this.splitMessage(message);
        const messages: TelegramBot.Message[] = [];

        for (const chunk of chunks) {
            const msg = await this.sendMessage(projectId, chunk, options);
            messages.push(msg);

            // Small delay between messages
            if (chunks.length > 1) {
                await this.sleep(500);
            }
        }

        return messages;
    }

    /**
     * Sleep utility
     */
    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

export const telegramService = new TelegramService();
