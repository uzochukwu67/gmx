import { Queue } from 'bullmq';
import { redisConnection } from '../../utils/redis';

// 1. Observation Queue: Ingests raw data from sensors (GitHub, Blockchain)
export const observationQueue = new Queue('observations', {
    connection: redisConnection,
});

// 2. Reasoning Queue: Ingests observation results and decides on actions using Gemini 3
export const reasoningQueue = new Queue('reasoning', {
    connection: redisConnection,
});

// 3. Execution Queue: Low-level tasks (Twitter API, Telegram API, Image Gen)
export const executionQueue = new Queue('execution', {
    connection: redisConnection,
});

export const addObservation = async (type: string, data: any, projectId: string) => {
    await observationQueue.add(`obs_${type}_${Date.now()}`, {
        type,
        data,
        projectId,
    });
};

export const addReasoningTask = async (observationId: string, projectId: string) => {
    await reasoningQueue.add(`reason_${observationId}`, {
        observationId,
        projectId,
    });
};

export const addExecutionTask = async (plan: any, projectId: string) => {
    await executionQueue.add(`exec_${Date.now()}`, {
        plan,
        projectId,
    });
};
