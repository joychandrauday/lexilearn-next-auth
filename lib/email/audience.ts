import UserProfile from '@/lib/models/UserProfile';
import SubscriberLead from '@/lib/models/SubscriberLead';
import type { EmailAudienceMode, EmailCampaignType } from '@/lib/models/EmailCampaign';

export interface AudienceFilterInput {
  mode: EmailAudienceMode;
  emailType: EmailCampaignType;
  targetExam?: string;
  preparationStage?: string;
  district?: string;
  inactiveDays?: number;
  selectedEmails?: string[];
}

export interface ResolvedRecipient {
  email: string;
  name: string;
  targetExam: string;
  preparationStage?: string;
  source: 'registered' | 'lead';
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildRegisteredUserQuery(input: AudienceFilterInput): Record<string, any> {
  const query: Record<string, any> = {
    emailBounced: { $ne: true },
  };

  // Marketing/newsletter/announcement emails respect unsubscribe preferences.
  // Direct & transactional emails can reach any non-bounced registered user.
  if (input.emailType === 'newsletter' || input.emailType === 'announcement') {
    query.unsubscribedAt = null;
    query['emailPreferences.marketing'] = { $ne: false };
  }

  if (input.mode === 'single' && input.selectedEmails?.length) {
    const clean = input.selectedEmails.map((e) => e.trim().toLowerCase()).filter(Boolean);
    query.email = { $in: clean };
    return query;
  }

  if (input.mode === 'registered_filtered') {
    if (input.targetExam && input.targetExam.trim()) {
      query.targetExam = new RegExp(escapeRegex(input.targetExam.trim()), 'i');
    }
    if (input.preparationStage && input.preparationStage.trim()) {
      query.preparationStage = input.preparationStage.trim();
    }
    if (input.district && input.district.trim()) {
      query.district = new RegExp(escapeRegex(input.district.trim()), 'i');
    }
    if (input.inactiveDays && input.inactiveDays > 0) {
      const cutoff = new Date(Date.now() - input.inactiveDays * 24 * 60 * 60 * 1000);
      query.$or = [{ lastActiveAt: { $lt: cutoff } }, { lastActiveAt: null }];
    }
  }

  return query;
}

export async function resolveEmailAudience(
  input: AudienceFilterInput
): Promise<ResolvedRecipient[]> {
  const recipientMap = new Map<string, ResolvedRecipient>();

  if (input.mode === 'single') {
    const emails = (input.selectedEmails || [])
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes('@'));

    if (emails.length === 0) return [];

    const users = await UserProfile.find({
      email: { $in: emails },
      emailBounced: { $ne: true },
    })
      .select('email name targetExam preparationStage')
      .lean();

    for (const u of users as any[]) {
      const email = String(u.email).toLowerCase();
      recipientMap.set(email, {
        email,
        name: u.name || '',
        targetExam: u.targetExam || '',
        preparationStage: u.preparationStage || '',
        source: 'registered',
      });
    }

    // Allow direct email even if the address is only in SubscriberLead or typed manually
    for (const email of emails) {
      if (!recipientMap.has(email)) {
        recipientMap.set(email, {
          email,
          name: '',
          targetExam: '',
          source: 'lead',
        });
      }
    }

    return Array.from(recipientMap.values());
  }

  if (input.mode !== 'leads_only') {
    const query = buildRegisteredUserQuery(input);
    const users = await UserProfile.find(query)
      .select('email name targetExam preparationStage')
      .sort({ createdAt: -1 })
      .lean();

    for (const u of users as any[]) {
      const email = String(u.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) continue;
      recipientMap.set(email, {
        email,
        name: u.name || '',
        targetExam: u.targetExam || '',
        preparationStage: u.preparationStage || '',
        source: 'registered',
      });
    }
  }

  if (input.mode === 'leads_only' || input.mode === 'leads_and_registered') {
    const leads = await SubscriberLead.find({})
      .select('email name targetExam')
      .sort({ createdAt: -1 })
      .lean();

    // Respect unsubscribed users even if they also exist in SubscriberLead
    const unsubscribedUsers = await UserProfile.find({
      $or: [
        { emailBounced: true },
        ...(input.emailType === 'newsletter' || input.emailType === 'announcement'
          ? [{ unsubscribedAt: { $ne: null } }, { 'emailPreferences.marketing': false }]
          : []),
      ],
    })
      .select('email')
      .lean();

    const blockedEmails = new Set(
      (unsubscribedUsers as any[]).map((u) => String(u.email).toLowerCase())
    );

    for (const l of leads as any[]) {
      const email = String(l.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) continue;
      if (blockedEmails.has(email)) continue;
      if (!recipientMap.has(email)) {
        recipientMap.set(email, {
          email,
          name: l.name || '',
          targetExam: l.targetExam || '',
          source: 'lead',
        });
      }
    }
  }

  return Array.from(recipientMap.values());
}
