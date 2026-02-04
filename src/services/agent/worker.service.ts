import { Worker } from 'bullmq';
import { redisConnection } from '../../utils/redis';
import { PrismaClient } from '@prisma/client';
import { reasoningService } from './reasoning.service';
import { multiPlatformService } from '../multi-platform.service';
import { addReasoningTask } from './queue.service';

const prisma = new PrismaClient();

// 1. Observation Worker
export const observationWorker = new Worker('observations', async (job) => {
    const { type, data, projectId } = job.data;
    console.log(`[ObservationWorker] Processing ${type} for ${projectId}`);

    // Store in Agent Memory
    const memory = await prisma.agentMemory.create({
        data: {
            type: 'observation',
            content: data,
            projectId,
            importance: memoryImportance(type, data)
        }
    });

    // Cascade to reasoning
    await addReasoningTask(memory.id, projectId);
}, { connection: redisConnection });

// 2. Reasoning Worker
export const reasoningWorker = new Worker('reasoning', async (job) => {
    const { observationId, projectId } = job.data;
    console.log(`[ReasoningWorker] Reasoning about observation ${observationId}`);

    await reasoningService.reason(observationId, projectId);
}, { connection: redisConnection });

// 3. Execution Worker
export const executionWorker = new Worker('execution', async (job) => {
    const { plan, projectId } = job.data;
    console.log(`[ExecutionWorker] Executing plan for ${projectId}`);

    // Refactor: We need a way to post content directly from the plan
    // For now, let's create a GeneratedContent record and then post it
    const generated = await prisma.generatedContent.create({
        data: {
            content: typeof plan.content === 'string' ? plan.content : JSON.stringify(plan.content),
            contentType: plan.contentType || 'autonomous',
            platform: plan.platform === 'both' ? 'twitter' : plan.platform, // Simplification for MVP
            projectId,
            status: 'approved', // Autonomous execution is pre-approved by the agent
            isThread: plan.isThread || false,
            threadParts: plan.isThread ? plan.content : undefined
        }
    });

    await multiPlatformService.postContent(generated.id);

    // If 'both' was selected, handle the second platform
    if (plan.platform === 'both') {
        await prisma.generatedContent.create({
            data: {
                content: typeof plan.content === 'string' ? plan.content : JSON.stringify(plan.content),
                contentType: plan.contentType || 'autonomous',
                platform: 'telegram',
                projectId,
                status: 'approved',
                isThread: false
            }
        }).then(gen => multiPlatformService.postContent(gen.id));
    }

}, { connection: redisConnection });

function memoryImportance(type: string, data: any): number {
    if (type.includes('merged')) return 8;
    if (type.includes('deployment')) return 10;
    if (type.includes('push')) return 3;
    return 5;
}
