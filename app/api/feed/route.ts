import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../lib/db';
import { auth } from '../../../lib/auth';
import FeedPost, { IFeedPost } from '../../../lib/models/FeedPost';
import { seedInitialFeedIfEmpty } from '../../../lib/feed-seeder';

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    await seedInitialFeedIfEmpty();

    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category') || 'all';
    const tag = searchParams.get('tag');
    const userInterestsRaw = searchParams.get('interests') || '';
    const userEmail = searchParams.get('userEmail') || '';
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '15', 10);
    const skip = (page - 1) * limit;

    const userInterests = userInterestsRaw
      ? userInterestsRaw.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
      : [];

    const query: Record<string, any> = {};

    if (category !== 'all' && category !== 'for_you') {
      if (category === 'community') {
        query.type = 'user_progress';
      } else if (category === 'vocab') {
        query.type = { $in: ['vocab_card', 'daily_editorial'] };
      } else if (category === 'grammar') {
        query.tags = { $in: ['grammar', 'preposition', 'rules'] };
      } else if (category === 'bcs' || category === 'bank' || category === 'primary') {
        query.category = category;
      }
    }

    if (tag) {
      query.tags = tag.toLowerCase();
    }

    // Contribution moderation check: Only show approved posts publicly.
    // Allow users to see their own submitted pending/rejected posts.
    if (userEmail) {
      query.$or = [
        { status: 'approved' },
        { status: { $exists: false } },
        { 'author.email': userEmail.toLowerCase() },
      ];
    } else {
      query.$or = [{ status: 'approved' }, { status: { $exists: false } }];
    }

    // Phase 1: fetch only the fields needed for ranking. Heavy fields such as
    // content/vocabData/mcqData are deliberately excluded so we don't transfer
    // the whole feed (hundreds of KB) just to rank it.
    const rankFields =
      'isPinned tags category createdAt likes bookmarks viewsCount type';
    const candidates = await FeedPost.find(query)
      .select(rankFields)
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(150)
      .lean();

    // Rank posts by interest score + preference shuffle jitter
    const scoredPosts = candidates.map((post: any) => {
      let score = 0;
      if (post.isPinned) score += 5000;

      // Tag matching with user interests
      if (userInterests.length > 0 && Array.isArray(post.tags)) {
        const matches = post.tags.filter((t: string) =>
          userInterests.includes(t.toLowerCase())
        ).length;
        score += matches * 30;
      }

      // Category matching
      if (userInterests.includes(post.category?.toLowerCase())) {
        score += 35;
      }

      // Dynamic preference-weighted shuffle jitter:
      // High-interest cards stay prioritized, but within the interest band their order varies on every refresh!
      const preferenceJitter = (Math.random() - 0.5) * 45;
      score += preferenceJitter;

      // Recency factor (hours since created)
      const hoursAgo = (Date.now() - new Date(post.createdAt).getTime()) / (1000 * 60 * 60);
      if (hoursAgo < 24) score += 20;
      else if (hoursAgo < 72) score += 10;

      // Engagement factor
      score += (post.likes || 0) * 1.5 + (post.bookmarks || 0) * 2 + (post.viewsCount || 0) * 0.05;

      return { id: String(post._id), score };
    });

    scoredPosts.sort((a, b) => b.score - a.score);

    const total = scoredPosts.length;
    const pageEntries = scoredPosts.slice(skip, skip + limit);
    const pageIds = pageEntries.map((entry) => entry.id);
    const scoreById = new Map(pageEntries.map((entry) => [entry.id, entry.score]));

    // Phase 2: fetch full documents only for the current page.
    const pagePosts = pageIds.length
      ? await FeedPost.find({ _id: { $in: pageIds } }).lean()
      : [];
    const postById = new Map(pagePosts.map((post: any) => [String(post._id), post]));

    const hasRenderableBody = (post: any): boolean => {
      if (post.type === 'exam_mcq') {
        return !!(
          post.mcqData?.question?.trim() &&
          Array.isArray(post.mcqData?.options) &&
          post.mcqData.options.length > 0
        );
      }
      if (post.type === 'vocab_card' || post.type === 'daily_editorial') {
        return !!(
          post.vocabData &&
          (post.vocabData.word?.trim() ||
            post.vocabData.bangla?.trim() ||
            post.vocabData.meaning?.trim())
        );
      }
      if (post.type === 'micro_lesson') {
        return (post.content?.trim().length || 0) >= 60;
      }
      if (post.type === 'user_progress') {
        return !!(post.progressData || post.content?.trim());
      }
      return !!(post.content?.trim());
    };

    const paginated = pageIds
      .map((id) => {
        const post: any = postById.get(id);
        if (!post || !hasRenderableBody(post)) return null;
        return {
          ...post,
          _score: scoreById.get(id),
          isLiked: userEmail ? post.likedBy?.includes(userEmail) : false,
          isBookmarked: userEmail ? post.bookmarkedBy?.includes(userEmail) : false,
        };
      })
      .filter(Boolean);

    return NextResponse.json({
      success: true,
      page,
      limit,
      total,
      hasMore: skip + limit < total,
      posts: paginated,
    });
  } catch (error: any) {
    console.error('GET /api/feed error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const sessionEmail = session?.user?.email?.toLowerCase().trim();
    if (!sessionEmail) {
      return NextResponse.json({ error: 'পোস্ট করতে লগইন করুন' }, { status: 401 });
    }

    await connectDb();
    const body = await req.json();

    const {
      title,
      content,
      type = 'user_progress',
      tags = [],
      category = 'bcs',
      difficulty = 'medium',
      author,
      mcqData,
      vocabData,
      progressData,
    } = body;

    if (!title) {
      return NextResponse.json(
        { error: 'পোস্টের শিরোনাম আবশ্যক' },
        { status: 400 }
      );
    }

    // Identity and role always come from the session, never from the client body.
    const sessionRole = String((session?.user as any)?.role || 'STUDENT').toUpperCase();
    const cleanRole = sessionRole === 'ADMIN' ? 'admin' : 'user';
    const isAutoApproved = cleanRole === 'admin';
    const initialStatus = isAutoApproved ? 'approved' : 'pending';

    const newPost = await FeedPost.create({
      title,
      content: content || '',
      type,
      tags: tags.map((t: string) => t.toLowerCase()),
      category,
      difficulty,
      author: {
        name: session?.user?.name || author?.name || sessionEmail.split('@')[0],
        email: sessionEmail,
        avatar: session?.user?.image || '',
        role: cleanRole,
      },
      mcqData,
      vocabData,
      progressData,
      status: initialStatus,
      likes: 0,
      likedBy: [],
      bookmarks: 0,
      bookmarkedBy: [],
      viewsCount: 1,
      isPinned: false,
    });

    let awardedXp = 30;
    if (type === 'vocab_card') awardedXp = 50;
    else if (type === 'user_progress') awardedXp = 40;
    else if (type === 'exam_mcq') awardedXp = 35;

    // If auto-approved (admin/bot), award XP directly
    if (isAutoApproved) {
      try {
        const UserProfile = (await import('../../../lib/models/UserProfile')).default;
        await UserProfile.findOneAndUpdate(
          { email: sessionEmail },
          {
            $inc: { contributionPoints: awardedXp, contributionsCount: 1 },
          },
          { upsert: true }
        );
      } catch (profErr) {
        console.warn('Profile XP increment error:', profErr);
      }
    }

    // If vocabData provided, sync into Word collection with corresponding status
    if (vocabData?.word && vocabData?.bangla) {
      try {
        const Word = (await import('../../../lib/models/Word')).default;
        await Word.updateOne(
          { word: vocabData.word.toLowerCase().trim() },
          {
            $set: {
              word: vocabData.word.toLowerCase().trim(),
              bangla: vocabData.bangla,
              meaning: vocabData.meaning || '',
              mnemonic: vocabData.mnemonic || '',
              partOfSpeech: vocabData.partOfSpeech || 'noun',
              examTags: vocabData.examTags || [category.toUpperCase()],
              exam: category,
              userEmail: sessionEmail,
              contributedBy: session?.user?.name || sessionEmail,
              verificationStatus: 'community',
              status: initialStatus,
              verificationScore: isAutoApproved ? 90 : 80,
              updatedAt: new Date(),
            },
            $setOnInsert: { createdAt: new Date() },
          },
          { upsert: true }
        );
      } catch (wordErr) {
        console.warn('Word sync error:', wordErr);
      }
    }

    const message = isAutoApproved
      ? `পোস্ট সফলভাবে পাবলিশ হয়েছে! আপনার কন্ট্রিবিউশনের জন্য +${awardedXp} XP যোগ হয়েছে।`
      : `পোস্ট সফলভাবে জমা হয়েছে! অ্যাডমিন পর্যালোচনার (Pending Approval) পর এটি পাবলিক ফিডে প্রদর্শিত হবে এবং আপনার প্রোফাইলে +${awardedXp} XP যোগ হবে।`;

    return NextResponse.json({
      success: true,
      post: newPost,
      isPending: !isAutoApproved,
      awardedXp: isAutoApproved ? awardedXp : 0,
      message,
    });
  } catch (error: any) {
    console.error('POST /api/feed error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
