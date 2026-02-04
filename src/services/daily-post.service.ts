import { PrismaClient, Project } from '@prisma/client';
import { aiService } from './ai.service';
import { twitterService } from './twitter.service';
import { telegramService } from './telegram.service';

const prisma = new PrismaClient();

export class DailyPostService {
    /**
     * Check all projects and generate daily posts if needed
     */
    async processDailyPosts() {
        try {
            console.log('Starting daily post processing...');

            // Find projects with auto-posting enabled and daily instructions set
            const projects = await prisma.project.findMany({
                where: {
                    autoPostEnabled: true,
                    dailyInstructions: {
                        not: null,
                        not: ''
                    }
                },
                include: {
                    contentPillars: true,
                    socialAccounts: true
                }
            });

            for (const project of projects) {
                await this.processProjectDailyPost(project);
            }

            console.log(`Finished processing daily posts for ${projects.length} projects.`);
        } catch (error) {
            console.error('Error in processDailyPosts:', error);
        }
    }

    /**
     * Process a single project for its daily post
     */
    async processProjectDailyPost(project: any) {
        try {
            // Check if we've already posted today (last 20 hours to be safe)
            const twentyHoursAgo = new Date(Date.now() - 20 * 60 * 60 * 1000);
            if (project.lastDailyPostAt && project.lastDailyPostAt > twentyHoursAgo) {
                console.log(`Project ${project.name} already had a daily post recently. Skipping.`);
                return;
            }

            // Check if there are any recent updates (commits) that might have triggered a post
            const recentUpdate = await prisma.update.findFirst({
                where: {
                    projectId: project.id,
                    createdAt: {
                        gte: twentyHoursAgo
                    }
                }
            });

            if (recentUpdate) {
                console.log(`Project ${project.name} had a recent update. Skipping dynamic daily post to avoid spam.`);
                return;
            }

            console.log(`Generating daily post for project: ${project.name}`);

            // Select a random content pillar to focus on
            const pillar = project.contentPillars.length > 0
                ? project.contentPillars[Math.floor(Math.random() * project.contentPillars.length)]
                : null;

            // Generate content
            const contentVariations = await aiService.generateContent('instruction_daily', {
                projectName: project.name,
                projectDescription: project.description || '',
                targetAudience: project.targetAudience || 'developers',
                tone: project.tone || 'professional',
                updateContent: '',
                updateType: 'daily_instruction',
                dailyInstructions: project.dailyInstructions,
                selectedPillar: pillar?.name,
                platform: (project.autoPostPlatforms[0] as any) || 'twitter'
            });

            if (!contentVariations || contentVariations.length === 0) {
                console.warn(`No content generated for ${project.name}`);
                return;
            }

            const postContent = contentVariations[0];

            // Save to GeneratedContent
            const generated = await prisma.generatedContent.create({
                data: {
                    content: postContent,
                    contentType: 'instruction_daily',
                    platform: project.autoPostPlatforms[0] || 'twitter',
                    projectId: project.id,
                    status: project.autoPostReviewRequired ? 'pending' : 'approved'
                }
            });

            // Update project last post time
            await prisma.project.update({
                where: { id: project.id },
                data: { lastDailyPostAt: new Date() }
            });

            // If review not required, schedule/post immediately
            if (!project.autoPostReviewRequired) {
                // In a real app, we'd use a scheduler. For now, let's just create a scheduled post for "now"
                await prisma.scheduledPost.create({
                    data: {
                        projectId: project.id,
                        contentId: generated.id,
                        scheduledFor: new Date(),
                        platform: generated.platform,
                        status: 'scheduled'
                    }
                });
            }

            console.log(`Successfully generated daily post for ${project.name}`);
        } catch (error) {
            console.error(`Error processing project ${project.id}:`, error);
        }
    }
}

export const dailyPostService = new DailyPostService();
