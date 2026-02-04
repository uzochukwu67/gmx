import { Redis } from 'ioredis';
import config from '../config';

const redisConfig = {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD || undefined,
    maxRetriesPerRequest: null, // Critical for BullMQ
};

export const redisConnection = new Redis(redisConfig);

redisConnection.on('error', (error) => {
    console.error('Redis connection error:', error);
});

redisConnection.on('connect', () => {
    console.log('✅ Connected to Redis');
});
