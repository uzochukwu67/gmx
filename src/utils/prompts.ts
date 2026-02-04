/**
 * AI Prompt templates for different content types
 */

export interface PromptContext {
    projectName: string;
    projectDescription: string;
    targetAudience: string;
    tone: string;
    updateContent: string;
    updateType: string;
    blockchain?: string;
    recentUpdates?: string[];
    platform?: 'twitter' | 'telegram';
    includeMedia?: boolean;
    milestone?: string;
    dailyInstructions?: string;
    selectedPillar?: string;
}

/**
 * Base system prompt for all content generation
 */
export const SYSTEM_PROMPT = `You are a social media content creator specializing in Web3 and blockchain technology. 
Your goal is to create engaging, authentic content for developers building in the Web3 space.

Key principles:
- Be authentic and relatable to other developers
- Use technical accuracy but keep it accessible
- Incorporate Web3 culture and terminology naturally
- Create hooks that grab attention
- End with clear calls-to-action when appropriate
- Use emojis sparingly and purposefully
- Keep threads structured: problem → insight → solution → takeaway`;

/**
 * Technical thread template - for deep dives and technical updates
 */
export function getTechnicalThreadPrompt(context: PromptContext): string {
    return `${SYSTEM_PROMPT}

Create a technical Twitter thread about this update for ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: ${context.targetAudience}
- Blockchain: ${context.blockchain || 'Multiple chains'}

Update Details:
${context.updateContent}

Requirements:
- Create a thread with 3-5 tweets
- Start with a strong hook that highlights the technical achievement
- Explain the technical details in an accessible way
- Include specific metrics or improvements when available
- End with a call-to-action (try it, read docs, provide feedback)
- Tone: ${context.tone}
- Use relevant hashtags (max 2 per tweet)

Format your response as a JSON array of tweets:
[
  "Tweet 1 text here",
  "Tweet 2 text here",
  ...
]`;
}

/**
 * Casual update template - for quick wins and daily updates
 */
export function getCasualUpdatePrompt(context: PromptContext): string {
    return `${SYSTEM_PROMPT}

Create a casual, relatable Twitter post about this update for ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: ${context.targetAudience}

Update Details:
${context.updateContent}

Requirements:
- Single tweet (max 280 characters) or short thread (2-3 tweets max)
- Conversational and authentic tone
- Show the human side of building (challenges, late nights, coffee, etc.)
- Can include humor or self-deprecating jokes
- Use emojis naturally
- Relatable to other builders
- Tone: casual and friendly

Format your response as a JSON array of tweets (even if just one):
["Tweet text here"]`;
}

/**
 * Investor-focused template - for metrics and traction
 */
export function getInvestorFocusedPrompt(context: PromptContext): string {
    return `${SYSTEM_PROMPT}

Create a professional Twitter post highlighting progress and metrics for ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: Investors, VCs, and stakeholders

Update Details:
${context.updateContent}

Requirements:
- Focus on metrics, milestones, and business impact
- Professional but not corporate tone
- Highlight growth, adoption, or technical achievements
- Include specific numbers when available
- Show momentum and vision
- 1-3 tweets maximum
- Tone: professional and confident

Format your response as a JSON array of tweets:
["Tweet text here"]`;
}

/**
 * Educational content template - for teaching and thought leadership
 */
export function getEducationalPrompt(context: PromptContext): string {
    return `${SYSTEM_PROMPT}

Create educational content about a concept related to ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: ${context.targetAudience}

Topic/Update:
${context.updateContent}

Requirements:
- Teach a specific concept or share a learning
- Break down complex ideas into simple explanations
- Use analogies or examples when helpful
- Provide actionable takeaways
- Thread format: 4-6 tweets
- Include a "TL;DR" or key takeaway at the end
- Tone: ${context.tone}

Format your response as a JSON array of tweets:
["Tweet 1", "Tweet 2", ...]`;
}

/**
 * Building in public template - for progress updates and transparency
 */
export function getBuildingInPublicPrompt(context: PromptContext): string {
    return `${SYSTEM_PROMPT}

Create a "building in public" update for ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: ${context.targetAudience}

Update Details:
${context.updateContent}

Recent Context:
${context.recentUpdates?.join('\n') || 'First update'}

Requirements:
- Share the journey, not just the destination
- Include both wins and challenges
- Be transparent about the process
- Show what you learned
- Inspire other builders
- 2-4 tweets
- Tone: authentic and transparent

Format your response as a JSON array of tweets:
["Tweet 1", "Tweet 2", ...]`;
}

/**
 * Announcement template - for launches, partnerships, milestones
 */
export function getAnnouncementPrompt(context: PromptContext): string {
    return `${SYSTEM_PROMPT}

Create an announcement post for ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: ${context.targetAudience}

Announcement:
${context.updateContent}

Requirements:
- Create excitement and urgency
- Clear and concise messaging
- Highlight the "why it matters"
- Include next steps or call-to-action
- 1-3 tweets
- Tone: exciting but professional

Format your response as a JSON array of tweets:
["Tweet 1", "Tweet 2", ...]`;
}

/**
 * Motivational update template - for inspiring the community
 */
export function getMotivationalPrompt(context: PromptContext): string {
    const platform = context.platform || 'twitter';
    const maxLength = platform === 'telegram' ? '4000 characters' : '280 characters or 2-3 tweet thread';

    return `${SYSTEM_PROMPT}

Create motivational and inspiring content about ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: ${context.targetAudience}

Update/Achievement:
${context.updateContent}

Requirements:
- Create excitement and motivation for the community
- Highlight the impact and vision
- Show progress and momentum
- Inspire others to join or contribute
- Use energizing language and emojis
- Platform: ${platform}
- Length: ${maxLength}
- Tone: enthusiastic and inspiring

Format your response as a JSON array ${platform === 'telegram' ? '(can be a single long message)' : '(1-3 tweets)'}:
["Message 1", "Message 2", ...]`;
}

/**
 * Milestone celebration template - for celebrating achievements
 */
export function getMilestoneCelebrationPrompt(context: PromptContext): string {
    const platform = context.platform || 'twitter';
    const maxLength = platform === 'telegram' ? '4000 characters' : '280 characters or 2-4 tweet thread';

    return `${SYSTEM_PROMPT}

Create a celebration post for a major milestone achieved by ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: ${context.targetAudience}

Milestone:
${context.milestone || context.updateContent}

Requirements:
- Celebrate the achievement with enthusiasm
- Thank the community and contributors
- Share key metrics or numbers if available
- Look forward to what's next
- Use celebration emojis (🎉, 🚀, 🎊, etc.)
- Platform: ${platform}
- Length: ${maxLength}
- Tone: celebratory and grateful

Format your response as a JSON array:
["Message 1", "Message 2", ...]`;
}

/**
 * Community engagement template - for fostering interaction
 */
export function getCommunityEngagementPrompt(context: PromptContext): string {
    const platform = context.platform || 'twitter';
    const maxLength = platform === 'telegram' ? '4000 characters' : '280 characters or 2 tweet thread';

    return `${SYSTEM_PROMPT}

Create engaging content to spark community interaction for ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: ${context.targetAudience}

Topic:
${context.updateContent}

Requirements:
- Ask thought-provoking questions
- Encourage community participation
- Be conversational and approachable
- Create opportunities for discussion
- End with a clear call-to-action or question
- Platform: ${platform}
- Length: ${maxLength}
- Tone: friendly and engaging

Format your response as a JSON array:
["Message 1", "Message 2", ...]`;
}

/**
 * Daily standup template - for quick progress updates
 */
export function getDailyStandupPrompt(context: PromptContext): string {
    const platform = context.platform || 'twitter';

    return `${SYSTEM_PROMPT}

Create a quick daily standup update for ${context.projectName}.

Project Context:
- Description: ${context.projectDescription}

Today's Progress:
${context.updateContent}

Requirements:
- Keep it brief and to the point
- Share what was accomplished today
- Mention what's coming next
- Be authentic and casual
- Use relevant emojis
- Platform: ${platform}
- Length: Single message (max ${platform === 'telegram' ? '500' : '280'} characters)
- Tone: casual and transparent

Format your response as a JSON array with a single message:
["Daily update message"]`;
}

/**
 * Instruction-based daily post template
 */
export function getInstructionDailyPrompt(context: PromptContext): string {
    const platform = context.platform || 'twitter';

    return `${SYSTEM_PROMPT}

Create a daily social media post for ${context.projectName} based on these instructions.

Project Context:
- Description: ${context.projectDescription}
- Target Audience: ${context.targetAudience}
- Tone: ${context.tone}

Daily Instructions:
${context.dailyInstructions || 'Share a helpful tip or update about the project.'}

${context.selectedPillar ? `Focus Pillar: ${context.selectedPillar}` : ''}

Requirements:
- Create engaging content that follows the daily instructions
- Maintain the project's brand voice and tone
- Platform: ${platform}
- Length: ${platform === 'telegram' ? 'Up to 2000 characters' : 'Single tweet (280 chars) or short thread'}
- Use relevant emojis and hashtags
- Be authentic and value-driven

Format your response as a JSON array:
["Post content here"]`;
}

/**
 * Get the appropriate prompt based on content type
 */
export function getPromptForContentType(
    contentType: string,
    context: PromptContext
): string {
    switch (contentType) {
        case 'technical_thread':
            return getTechnicalThreadPrompt(context);
        case 'casual_update':
            return getCasualUpdatePrompt(context);
        case 'investor_focused':
            return getInvestorFocusedPrompt(context);
        case 'educational':
            return getEducationalPrompt(context);
        case 'building_in_public':
            return getBuildingInPublicPrompt(context);
        case 'announcement':
            return getAnnouncementPrompt(context);
        case 'motivational':
            return getMotivationalPrompt(context);
        case 'milestone_celebration':
            return getMilestoneCelebrationPrompt(context);
        case 'community_engagement':
            return getCommunityEngagementPrompt(context);
        case 'daily_standup':
            return getDailyStandupPrompt(context);
        case 'instruction_daily':
            return getInstructionDailyPrompt(context);
        default:
            return getCasualUpdatePrompt(context);
    }
}
