import dotenv from 'dotenv';

dotenv.config();

interface Config {
    port: number;
    nodeEnv: string;
    database: {
        url: string;
    };
    jwt: {
        secret: string;
        expiresIn: string;
    };
    encryption: {
        key: string;
    };
    anthropic: {
        apiKey: string;
    };
    gemini: {
        apiKey: string;
        model: string;
    };
    twitter: {
        clientId: string;
        clientSecret: string;
    };
    telegram: {
        botToken: string;
        defaultChatId?: string;
    };
    redis: {
        host: string;
        port: number;
        password?: string;
    };
    blockchain: {
        etherscan?: string;
        bscscan?: string;
        solscan?: string;
    };
    github: {
        webhookSecret: string;
        clientId: string;
        clientSecret: string;
        callbackURL: string;
    };
    frontendUrl: string;
}

const config: Config = {
    port: parseInt(process.env.PORT || '3000', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    database: {
        url: process.env.DATABASE_URL || '',
    },
    jwt: {
        secret: process.env.JWT_SECRET || 'your-secret-key',
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    },
    encryption: {
        key: process.env.ENCRYPTION_KEY || '',
    },
    anthropic: {
        apiKey: process.env.ANTHROPIC_API_KEY || '',
    },
    gemini: {
        apiKey: process.env.GEMINI_API_KEY || '',
        model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    },
    twitter: {
        clientId: process.env.TWITTER_CLIENT_ID || '',
        clientSecret: process.env.TWITTER_CLIENT_SECRET || '',
    },
    telegram: {
        botToken: process.env.TELEGRAM_BOT_TOKEN || '',
        defaultChatId: process.env.TELEGRAM_DEFAULT_CHAT_ID,
    },
    redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
        password: process.env.REDIS_PASSWORD,
    },
    blockchain: {
        etherscan: process.env.ETHERSCAN_API_KEY,
        bscscan: process.env.BSCSCAN_API_KEY,
        solscan: process.env.SOLSCAN_API_KEY,
    },
    github: {
        webhookSecret: process.env.GITHUB_WEBHOOK_SECRET || '',
        clientId: process.env.GITHUB_CLIENT_ID || '',
        clientSecret: process.env.GITHUB_CLIENT_SECRET || '',
        callbackURL: process.env.GITHUB_CALLBACK_URL || 'http://localhost:3000/api/auth/github/callback',
    },
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3001',
};

export default config;
export { config };
