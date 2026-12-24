import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import OnboardingWizard from '@/components/onboarding/OnboardingWizard';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user?.email) {
    redirect('/login?callbackUrl=/onboarding');
  }
  return <OnboardingWizard />;
}
