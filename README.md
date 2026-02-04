# AI-Powered Social Media Manager for Web3 Developers

An intelligent social media management tool designed specifically for Web3 developers to automate their presence on Twitter, Telegram, and other platforms using AI.

## ✨ Features

### 🤖 AI-Powered Content Generation
- **10 Content Types**: Technical threads, casual updates, motivational posts, milestone celebrations, and more
- **Platform-Specific Optimization**: Automatically formats content for Twitter (280 chars) and Telegram (4096 chars)
- **Claude AI Integration**: Powered by Anthropic's Claude for high-quality, context-aware content

### 🐦 Twitter Integration
- Post tweets and threads with media (images, videos, GIFs)
- Create Twitter polls
- Track engagement (likes, retweets, replies, impressions)
- OAuth 2.0 token refresh
- Rate limiting with exponential backoff
- Delete tweets programmatically

### 📱 Telegram Bot Integration
- Send messages to groups/channels
- Rich formatting (HTML/Markdown)
- Photo and media sharing
- Inline keyboard buttons
- Multi-project bot support
- Automatic message splitting for long content

### 📊 Multi-Project Management
- Manage multiple Web3 projects
- Store project context, tone, and target audience
- Track updates and posting history
- Content pillars for balanced posting strategy

### 🎯 Smart Workflow
- Submit updates once, AI generates platform-specific content
- Review and approve before posting
- Multi-platform posting (Twitter + Telegram simultaneously)
- Track posting results per platform

## 🚀 Tech Stack

- **Backend**: Node.js, Express, TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **AI**: Anthropic Claude API
- **Social**: Twitter API v2, Telegram Bot API
- **Queue**: BullMQ (Redis) - *Coming Soon*

## 📋 Prerequisites

- Node.js (v18+)
- PostgreSQL
- Redis (for scheduling queue - optional for MVP)
- Twitter Developer Account
- Anthropic API Key
- Telegram Bot Token (from [@BotFather](https://t.me/botfather))

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd rest
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and add your credentials:
   ```env
   DATABASE_URL="your-postgres-connection-string"
   ANTHROPIC_API_KEY="your-anthropic-api-key"
   TWITTER_CLIENT_ID="your-twitter-client-id"
   TWITTER_CLIENT_SECRET="your-twitter-client-secret"
   TELEGRAM_BOT_TOKEN="your-telegram-bot-token"
   ENCRYPTION_KEY="32-character-encryption-key"
   JWT_SECRET="your-jwt-secret"
   ```

4. **Initialize the database**
   ```bash
   npx prisma migrate dev --name init
   npx prisma generate
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

The server will start on `http://localhost:3000`

## 📖 API Documentation

See [API_DOCS.md](./API_DOCS.md) for complete API documentation.

### Quick Start

1. **Create a Project**
   ```bash
   POST /api/projects
   {
     "name": "My DeFi Project",
     "userId": "user-id",
     "description": "Building the future of DeFi"
   }
   ```

2. **Connect Social Accounts**
   ```bash
   # Twitter
   POST /api/projects/:id/social-accounts
   
   # Telegram
   POST /api/telegram/connect
   ```

3. **Create an Update**
   ```bash
   POST /api/updates
   {
     "projectId": "proj-id",
     "content": "Just shipped a new feature! 🚀"
   }
   ```

4. **Approve and Post**
   ```bash
   PUT /api/content/:id/approve
   {
     "postImmediately": true,
     "platforms": ["twitter", "telegram"]
   }
   ```

## 🎨 Content Types

The AI generates different content types optimized for your audience:

- **casual_update** - Daily updates, quick wins
- **technical_thread** - Deep technical explanations
- **investor_focused** - Metrics and business impact
- **educational** - Teaching concepts
- **building_in_public** - Transparent dev journey
- **announcement** - Exciting launches
- **motivational** - Inspiring community messages
- **milestone_celebration** - Celebrate achievements
- **community_engagement** - Interactive questions
- **daily_standup** - Quick progress updates

## 🗺️ Roadmap

### Upcoming Features
- [ ] GitHub webhook integration for automatic updates
- [ ] Reddit integration
- [ ] Automated scheduling with BullMQ
- [ ] Analytics dashboard
- [ ] Multi-platform auto-posting on update creation
- [ ] Custom webhooks
- [ ] LinkedIn integration
- [ ] Farcaster integration

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

MIT

## 🆘 Support

For issues or questions, please open an issue on GitHub.

---

**Built for Web3 developers who want to focus on building, not posting.** 🚀

Based on the current architecture and its target audience of Web3 developers and founders, here are several high-impact upgrades I would suggest to make the app a "must-have" tool for builders:

1. Web3 Native Social Integrations
While Twitter and Telegram are great, the "Builder" community is moving toward decentralized social protocols.

Farcaster (Warpcast) & Lens Protocol: These are the primary hubs for Web3 developers. Integrating these via Neynar or Lens SDK would be a massive differentiator.
On-Chain Event Listening: Automatically post when a contract is deployed, a governance proposal passes, or a project hits a milestone (e.g., "10,000 active users reached on-chain").
2. "Changelog" to Social Pipeline
Developers often write great PR descriptions that never see the light of day.

PR Analysis: instead of just commit messages, have the AI analyze Pull Request descriptions and Linked Issues to create more meaningful "What's New" threads.
Automated Weekly Recap: A "Build Week in Review" post that summarizes the top 3 technical achievements and 3 community wins from the past 7 days.
3. AI-Powered Visuals (The "Wow" Factor)
Social media is highly visual, and devs aren't always designers.

Code-to-Image Generation: Automatically turn a significant code snippet from a commit into a beautiful, syntax-highlighted image (like Carbon.now.sh) for the post.
Stable Diffusion/DALL-E Integration: Generate "Cyberpunk" or "Web3 Aesthetic" header images for technical threads based on the post's content.
4. Smart Scheduling & Engagement Loops
Engagement Heatmaps: Analyze when the project's specific audience (e.g., "Solidity Devs") is most active on X/Farcaster and optimize posting times.
Auto-Reply / Community Management: Use AI to suggest replies to comments on your posts. For a founder, staying on top of "How do I use this?" or "Wen token?" questions is key.
5. Strategy & Content Pillars (Advanced)
The "80/20" Rule Automation: Ensure the AI maintains a healthy balance (e.g., 40% Education, 30% Building in Public, 20% Industry Commentary, 10% Shilling).
Voice Cloning: Allow the user to paste 5-10 of their own best tweets so the AI can "learn" their specific sarcasm, humor, or sentence structure.
6. Team "Social-Ready" Workflow
GitHub Label Trigger: Developers could label a PR as social-ready. Once merged, the AI automatically drafts the post and pings the founder on Telegram for approval.
Collaborative Review: A shared dashboard where the team can "Upvote" or "Downvote" generated drafts before they go live.
7. Native Web3 Publishing
Mirror / Paragraph.xyz sync: For longer technical updates, the AI could draft a full article on Mirror and then create the "Hook" thread on Twitter to promote it.