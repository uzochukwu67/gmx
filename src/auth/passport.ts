import passport from 'passport';
import { Strategy as GitHubStrategy, Profile } from 'passport-github2';
import { PrismaClient } from '@prisma/client';
import config from '../config';
import { encrypt } from '../utils/encryption';

const prisma = new PrismaClient();

// Configure GitHub Strategy
passport.use(
    new GitHubStrategy(
        {
            clientID: config.github.clientId,
            clientSecret: config.github.clientSecret,
            callbackURL: config.github.callbackURL,
            scope: ['user:email', 'read:user', 'repo', 'read:org'], // Added repo access
        },
        async (
            accessToken: string,
            _refreshToken: string,
            profile: Profile,
            done: (error: any, user?: any) => void
        ) => {
            try {
                // Extract user data from GitHub profile
                const githubId = profile.id;
                const email = profile.emails?.[0]?.value || `${profile.username}@github.com`;
                const name = profile.displayName || profile.username;
                const avatarUrl = profile.photos?.[0]?.value;
                const githubUsername = profile.username;

                // Find or create user
                let user = await prisma.user.findUnique({
                    where: { githubId },
                });

                if (user) {
                    // Update existing user
                    user = await prisma.user.update({
                        where: { id: user.id },
                        data: {
                            name,
                            avatarUrl,
                            githubUsername,
                            githubAccessToken: encrypt(accessToken),
                        },
                    });
                } else {
                    // Create new user
                    user = await prisma.user.create({
                        data: {
                            email,
                            name,
                            avatarUrl,
                            githubId,
                            githubUsername,
                            githubAccessToken: encrypt(accessToken),
                        },
                    });
                }

                done(null, user);
            } catch (error) {
                console.error('GitHub authentication error:', error);
                done(error);
            }
        }
    )
);

// Serialize user for session
passport.serializeUser((user: any, done) => {
    done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser(async (id: string, done) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id },
        });
        done(null, user);
    } catch (error) {
        done(error);
    }
});

export default passport;
