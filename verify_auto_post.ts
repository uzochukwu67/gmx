import { PrismaClient } from '@prisma/client';
import { multiPlatformService } from './src/services/multi-platform.service';
import { aiService } from './src/services/ai.service';
import { twitterService } from './src/services/twitter.service';
import { telegramService } from './src/services/telegram.service';

const prisma = new PrismaClient();

async function verify() {
    console.log('🚀 Starting end-to-end verification of Multi-Platform Auto-Posting...');

    // 1. Mock the services
    aiService.generateContent = async () => [
        '🚀 This is a mocked casual update for verification!',
        '🧵 This is a thread part 1',
        '🧵 This is a thread part 2'
    ];

    twitterService.postTweet = async () => 'mock_tweet_id_123';
    twitterService.postThread = async () => 'mock_thread_id_456';
    telegramService.sendLongMessage = async () => [{ message_id: 789 } as any];

    // 2. Find the test project
    const project = await prisma.project.findFirst({
        where: { name: 'Test Web3 Project' }
    });

    if (!project) {
        throw new Error('Test project not found. Run the setup script first.');
    }

    console.log(`📂 Found test project: ${project.id}`);

    // 3. Trigger auto-posting orchestration
    console.log('⚡ Triggering orchestrateAutoPost...');
    const result = await multiPlatformService.orchestrateAutoPost(project.id);

    console.log('✅ Orchestration Result:', JSON.stringify(result, null, 2));

    // 4. Verify Database State
    const generatedContent = await prisma.generatedContent.findMany({
        where: { projectId: project.id }
    });

    console.log(`📊 GeneratedContent entries: ${generatedContent.length}`);
    generatedContent.forEach(content => {
        console.log(`- Platform: ${content.platform}, Status: ${content.status}, Content: ${content.content.substring(0, 50)}...`);
    });

    const history = await prisma.postHistory.findMany({
        where: { projectId: project.id }
    });

    console.log(`📊 PostHistory entries: ${history.length}`);
    if (history.length === 2) {
        console.log('✨ SUCCESS: Both Twitter and Telegram entries were successfully orchestrated and recorded.');
    } else {
        console.log('❌ FAILURE: Expected 2 history entries, but found ' + history.length);
    }
}

verify().catch(console.error).finally(() => prisma.$disconnect());
