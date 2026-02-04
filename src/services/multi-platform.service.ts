import { PrismaClient } from '@prisma/client';
import { aiService } from './ai.service';
import { twitterService } from './twitter.service';
import { telegramService } from './telegram.service';
import { PromptContext } from '../utils/prompts';

const prisma = new PrismaClient();

export class MultiPlatformService {
    /**
     * Orchestrate auto-posting for a project after development activity or manual update
     */
    async orchestrateAutoPost(projectId: string, updateId?: string) {
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                socialAccounts: {
                    where: { isActive: true }
                }
            }
        });

        if (!project || !project.autoPostEnabled) {
            return { message: 'Auto-posting is disabled for this project' };
        }

        const platforms = project.autoPostPlatforms;
        if (platforms.length === 0) {
            return { message: 'No platforms selected for auto-posting' };
        }

        // Get update context if available
        let updateContext = '';
        if (updateId) {
            const update = await prisma.update.findUnique({
                where: { id: updateId }
            });
            if (update) {
                updateContext = update.content;
            }
        }

        const context: PromptContext = {
            projectName: project.name,
            projectDescription: project.description || '',
            tone: project.tone || 'professional',
            targetAudience: project.targetAudience || 'developers',
            updateContent: updateContext,
            updateType: 'auto_post',
            blockchain: project.blockchain || undefined,
        };

        const results: any[] = [];

        for (const platform of platforms) {
            const socialAccount = project.socialAccounts.find(sa => sa.platform === platform);
            if (!socialAccount) continue;

            try {
                // Determine content type (default to casual_update for auto-posts)
                const contentType = project.autoPostContentTypes[0] || 'casual_update';

                // 1. Generate content for this platform
                const variations = await aiService.generateContent(contentType, {
                    ...context,
                    platform: platform as 'twitter' | 'telegram'
                });

                const contentText = variations[0]; // Take the first variation for auto-posting
                const isThread = variations.length > 1 && platform === 'twitter';

                // 2. Save generated content
                const generatedContent = await prisma.generatedContent.create({
                    data: {
                        content: isThread ? JSON.stringify(variations) : contentText,
                        contentType,
                        platform,
                        isThread,
                        threadParts: isThread ? variations : undefined,
                        status: project.autoPostReviewRequired ? 'pending' : 'approved',
                        projectId,
                        updateId,
                        socialAccountId: socialAccount.id
                    }
                });

                // 3. Post immediately if review is not required
                if (!project.autoPostReviewRequired) {
                    const postResult = await this.postContent(generatedContent.id);
                    results.push({ platform, status: 'posted', postId: postResult.postId });
                } else {
                    results.push({ platform, status: 'pending', contentId: generatedContent.id });
                }
            } catch (error: any) {
                console.error(`Auto-posting failed for ${platform}:`, error);
                results.push({ platform, status: 'failed', error: error.message });
            }
        }

        return { results };
    }

    /**
     * Post a specific generated content piece to its target platform
     */
    async postContent(contentId: string) {
        const content = await prisma.generatedContent.findUnique({
            where: { id: contentId },
            include: { project: true }
        });

        if (!content) throw new Error('Content not found');
        if (content.status === 'posted') throw new Error('Content already posted');

        let postId: string | undefined;

        if (content.platform === 'twitter') {
            if (content.isThread && content.threadParts) {
                const threadParts = Array.isArray(content.threadParts)
                    ? content.threadParts as string[]
                    : JSON.parse(content.content);
                postId = await twitterService.postThread(content.projectId, threadParts);
            } else {
                postId = await twitterService.postTweet(content.projectId, content.content);
            }
        } else if (content.platform === 'telegram') {
            const msg = await telegramService.sendLongMessage(content.projectId, content.content);
            postId = msg[0].message_id.toString();
        }

        // Update status to posted
        await prisma.generatedContent.update({
            where: { id: contentId },
            data: { status: 'posted' }
        });

        // Record in history
        await prisma.postHistory.create({
            data: {
                platform: content.platform,
                platformPostId: postId,
                content: content.content,
                isThread: content.isThread,
                threadParts: content.threadParts || undefined,
                projectId: content.projectId,
                // scheduledPostId is now optional
            }
        });

        return { postId };
    }
}

export const multiPlatformService = new MultiPlatformService();
