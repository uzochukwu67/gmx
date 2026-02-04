import { TwitterApi, EUploadMimeType } from 'twitter-api-v2';
import config from '../config';
import { decrypt, encrypt } from '../utils/encryption';
import { PrismaClient } from '@prisma/client';
import * as https from 'https';
import * as http from 'http';

const prisma = new PrismaClient();

interface TweetOptions {
    mediaUrls?: string[];
    mediaFiles?: string[];
    poll?: {
        options: string[];
        durationMinutes: number;
    };
    replyToTweetId?: string;
}

interface TweetEngagement {
    likes: number;
    retweets: number;
    replies: number;
    impressions?: number;
}

export class TwitterService {
    /**
     * Get an authenticated Twitter client for a specific project
     * Handles token refresh if needed
     */
    async getClientForProject(projectId: string): Promise<TwitterApi> {
        const socialAccount = await prisma.socialAccount.findFirst({
            where: {
                projectId,
                platform: 'twitter',
                isActive: true,
            },
        });

        if (!socialAccount) {
            throw new Error('No active Twitter account found for this project');
        }

        const accessToken = decrypt(socialAccount.accessToken);

        // Check if token is expired and refresh if needed
        if (socialAccount.tokenExpiry && new Date() > socialAccount.tokenExpiry) {
            if (socialAccount.refreshToken) {
                return await this.refreshAccessToken(socialAccount.id, socialAccount.refreshToken);
            }
        }

        return new TwitterApi(accessToken);
    }

    /**
     * Refresh OAuth 2.0 access token
     */
    private async refreshAccessToken(accountId: string, encryptedRefreshToken: string): Promise<TwitterApi> {
        const refreshToken = decrypt(encryptedRefreshToken);

        const client = new TwitterApi({
            clientId: config.twitter.clientId,
            clientSecret: config.twitter.clientSecret,
        });

        try {
            const { accessToken, refreshToken: newRefreshToken, expiresIn } =
                await client.refreshOAuth2Token(refreshToken);

            // Update tokens in database
            await prisma.socialAccount.update({
                where: { id: accountId },
                data: {
                    accessToken: encrypt(accessToken),
                    refreshToken: newRefreshToken ? encrypt(newRefreshToken) : undefined,
                    tokenExpiry: new Date(Date.now() + expiresIn * 1000),
                },
            });

            return new TwitterApi(accessToken);
        } catch (error) {
            console.error('Failed to refresh Twitter token:', error);
            throw new Error('Twitter token refresh failed. Please reconnect your account.');
        }
    }

    /**
     * Post a single tweet with optional media and polls
     */
    async postTweet(projectId: string, content: string, options?: TweetOptions): Promise<string> {
        return await this.retryWithBackoff(async () => {
            const client = await this.getClientForProject(projectId);
            const twitterClient = client.readWrite;

            const tweetPayload: any = { text: content };

            // Handle media uploads
            if (options?.mediaUrls || options?.mediaFiles) {
                const mediaIds = await this.uploadMedia(client, options.mediaUrls, options.mediaFiles);
                if (mediaIds.length > 0) {
                    tweetPayload.media = { media_ids: mediaIds };
                }
            }

            // Handle polls
            if (options?.poll) {
                tweetPayload.poll = {
                    options: options.poll.options,
                    duration_minutes: options.poll.durationMinutes,
                };
            }

            // Handle replies
            if (options?.replyToTweetId) {
                tweetPayload.reply = { in_reply_to_tweet_id: options.replyToTweetId };
            }

            const tweet = await twitterClient.v2.tweet(tweetPayload);
            return tweet.data.id;
        });
    }

    /**
     * Post a thread of tweets with optional media
     */
    async postThread(projectId: string, tweets: string[], mediaPerTweet?: TweetOptions[]): Promise<string> {
        return await this.retryWithBackoff(async () => {
            const client = await this.getClientForProject(projectId);
            const twitterClient = client.readWrite;

            let previousTweetId: string | undefined;
            const tweetIds: string[] = [];

            for (let i = 0; i < tweets.length; i++) {
                const tweetText = tweets[i];
                const options = mediaPerTweet?.[i];

                const tweetPayload: any = { text: tweetText };

                // Add media if provided
                if (options?.mediaUrls || options?.mediaFiles) {
                    const mediaIds = await this.uploadMedia(client, options.mediaUrls, options.mediaFiles);
                    if (mediaIds.length > 0) {
                        tweetPayload.media = { media_ids: mediaIds };
                    }
                }

                // Chain tweets together
                if (previousTweetId) {
                    tweetPayload.reply = { in_reply_to_tweet_id: previousTweetId };
                }

                const tweet = await twitterClient.v2.tweet(tweetPayload);
                previousTweetId = tweet.data.id;
                tweetIds.push(tweet.data.id);

                // Small delay between tweets to avoid rate limits
                if (i < tweets.length - 1) {
                    await this.sleep(1000);
                }
            }

            // Return the first tweet ID (thread root)
            return tweetIds[0];
        });
    }

    /**
     * Upload media (images, videos, GIFs) to Twitter
     */
    private async uploadMedia(
        client: TwitterApi,
        mediaUrls?: string[],
        mediaFiles?: string[]
    ): Promise<string[]> {
        const mediaIds: string[] = [];

        // Upload from URLs
        if (mediaUrls) {
            for (const url of mediaUrls) {
                try {
                    const buffer = await this.downloadMedia(url);
                    const mimeType = this.getMimeTypeFromUrl(url);
                    const mediaId = await client.v1.uploadMedia(buffer, { mimeType });
                    mediaIds.push(mediaId);
                } catch (error) {
                    console.error(`Failed to upload media from URL ${url}:`, error);
                }
            }
        }

        // Upload from local files
        if (mediaFiles) {
            for (const filePath of mediaFiles) {
                try {
                    const mediaId = await client.v1.uploadMedia(filePath);
                    mediaIds.push(mediaId);
                } catch (error) {
                    console.error(`Failed to upload media from file ${filePath}:`, error);
                }
            }
        }

        return mediaIds;
    }

    /**
     * Get engagement metrics for a tweet
     */
    async getTweetEngagement(projectId: string, tweetId: string): Promise<TweetEngagement> {
        const client = await this.getClientForProject(projectId);
        const twitterClient = client.readOnly;

        const tweet = await twitterClient.v2.singleTweet(tweetId, {
            'tweet.fields': ['public_metrics'],
        });

        const metrics = tweet.data.public_metrics;

        return {
            likes: metrics?.like_count || 0,
            retweets: metrics?.retweet_count || 0,
            replies: metrics?.reply_count || 0,
            impressions: metrics?.impression_count,
        };
    }

    /**
     * Get user information (for verifying connection)
     */
    async getUserInfo(projectId: string) {
        const client = await this.getClientForProject(projectId);
        const twitterClient = client.readOnly;
        return await twitterClient.v2.me();
    }

    /**
     * Delete a tweet
     */
    async deleteTweet(projectId: string, tweetId: string): Promise<boolean> {
        const client = await this.getClientForProject(projectId);
        const twitterClient = client.readWrite;

        const result = await twitterClient.v2.deleteTweet(tweetId);
        return result.data.deleted;
    }

    /**
     * Retry logic with exponential backoff for rate limiting
     */
    private async retryWithBackoff<T>(
        fn: () => Promise<T>,
        maxRetries: number = 3,
        baseDelay: number = 1000
    ): Promise<T> {
        let lastError: any;

        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                return await fn();
            } catch (error: any) {
                lastError = error;

                // Check if it's a rate limit error
                if (error.code === 429 || error.rateLimit) {
                    const delay = baseDelay * Math.pow(2, attempt);
                    console.log(`Rate limited. Retrying in ${delay}ms... (attempt ${attempt + 1}/${maxRetries})`);
                    await this.sleep(delay);
                    continue;
                }

                // If it's not a rate limit error, throw immediately
                throw error;
            }
        }

        throw lastError;
    }

    /**
     * Download media from URL
     */
    private async downloadMedia(url: string): Promise<Buffer> {
        return new Promise((resolve, reject) => {
            const protocol = url.startsWith('https') ? https : http;

            protocol.get(url, (response) => {
                const chunks: Buffer[] = [];

                response.on('data', (chunk) => chunks.push(chunk));
                response.on('end', () => resolve(Buffer.concat(chunks)));
                response.on('error', reject);
            }).on('error', reject);
        });
    }

    /**
     * Get MIME type from URL
     */
    private getMimeTypeFromUrl(url: string): EUploadMimeType {
        const extension = url.split('.').pop()?.toLowerCase();

        switch (extension) {
            case 'jpg':
            case 'jpeg':
                return EUploadMimeType.Jpeg;
            case 'png':
                return EUploadMimeType.Png;
            case 'gif':
                return EUploadMimeType.Gif;
            case 'webp':
                return EUploadMimeType.Webp;
            case 'mp4':
                return EUploadMimeType.Mp4;
            default:
                return EUploadMimeType.Jpeg;
        }
    }

    /**
     * Sleep utility
     */
    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

export const twitterService = new TwitterService();
