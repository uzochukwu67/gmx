import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import passport from 'passport';
import { PrismaClient } from '@prisma/client';
import config from './config';
import './auth/passport'; // Initialize Passport strategies

// Import routes
import authRoutes from './routes/auth.routes';
import projectRoutes from './routes/project.routes';
import updateRoutes from './routes/update.routes';
import contentRoutes from './routes/content.routes';
import telegramRoutes from './routes/telegram.routes';
import simulationRoutes from './routes/simulation.routes';
import githubRoutes from './routes/github.routes';
import { observationWorker, reasoningWorker, executionWorker } from './services/agent/worker.service';

const app = express();
const prisma = new PrismaClient();

// Middleware
app.use(cors({
    origin: config.frontendUrl,
    credentials: true, // Allow cookies
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(passport.initialize());

// Health check
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/updates', updateRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/telegram', telegramRoutes);
app.use('/api/simulation', simulationRoutes);
app.use('/api/github', githubRoutes);

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error(err.stack);
    res.status(500).json({
        error: 'Internal Server Error',
        message: config.nodeEnv === 'development' ? err.message : undefined,
    });
});

async function main() {
    try {
        // Connect to database
        await prisma.$connect();
        console.log('📦 Connected to database');

        // Start server
        app.listen(config.port, () => {
            console.log(`🚀 Server running on port ${config.port}`);
            console.log(`Environment: ${config.nodeEnv}`);

            // Initialize Agentic 3.0 Workers
            console.log('🤖 Agentic 3.0 Workers Initialized');
            const workers = [observationWorker, reasoningWorker, executionWorker];

            // Start daily post check (every hour)
            const hour = 60 * 60 * 1000;
            setInterval(() => {
                import('./services/daily-post.service').then(({ dailyPostService }) => {
                    dailyPostService.processDailyPosts();
                });
            }, hour);

            // Also run once on startup after a short delay
            setTimeout(() => {
                import('./services/daily-post.service').then(({ dailyPostService }) => {
                    dailyPostService.processDailyPosts();
                });
            }, 10000);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

main();
