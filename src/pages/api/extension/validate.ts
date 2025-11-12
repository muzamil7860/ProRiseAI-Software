import { NextApiRequest, NextApiResponse } from 'next';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * API Route: /api/extension/validate
 * Validates API key and returns user plan data with limits
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { apiKey } = req.body;

    if (!apiKey) {
      return res.status(400).json({ error: 'API key is required' });
    }

    // Find user by API key
    const user: any = await prisma.user.findUnique({
      where: { apiKey } as any,
      include: {
        plan: true,
        stats: true,
      },
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid API key' });
    }

    if (!user.apiKeyActive) {
      return res.status(403).json({ error: 'API key has been deactivated' });
    }

    // Check if user has active plan
    if (!user.plan) {
      return res.status(403).json({ 
        error: 'No active plan. Please subscribe to a plan.',
        requiresPlan: true 
      });
    }

    // Return user data with limits
    return res.status(200).json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      plan: {
        name: user.plan.name,
        limits: {
          postsLimit: user.plan.postsLimit,
          commentsLimit: user.plan.commentsLimit,
          repliesLimit: user.plan.repliesLimit,
          rewritesLimit: user.plan.rewritesLimit,
          totalUsageLimit: user.plan.totalUsageLimit,
        },
      },
      usage: {
        postsCreated: user.stats?.postsCreated || 0,
        commentsEnhanced: user.stats?.commentsEnhanced || 0,
        repliesSuggested: user.stats?.repliesSuggested || 0,
        textsRewritten: user.stats?.textsRewritten || 0,
        totalUsage: user.stats?.totalUsage || 0,
        lastResetAt: user.stats?.lastResetAt,
      },
      remaining: {
        posts: (user.plan.postsLimit - (user.stats?.postsCreated || 0)),
        comments: (user.plan.commentsLimit - (user.stats?.commentsEnhanced || 0)),
        replies: (user.plan.repliesLimit - (user.stats?.repliesSuggested || 0)),
        rewrites: (user.plan.rewritesLimit - (user.stats?.textsRewritten || 0)),
        total: (user.plan.totalUsageLimit - (user.stats?.totalUsage || 0)),
      },
    });
  } catch (error) {
    console.error('API key validation error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  } finally {
    await prisma.$disconnect();
  }
}
