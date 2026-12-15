/**
 * Guest save/streak prompts: every such toast carries a clickable
 * registration button with the one-line benefit. Guests keep full access —
 * registration only saves their progress (score/streak, notebook, mistakes).
 */
export const REGISTER_BENEFIT_BN =
  'রেজিস্ট্রেশন করলে তোমার স্কোর, স্ট্রিক, নোটবুক আর ভুলের খাতা সেভ থাকবে।';

export const REGISTER_BENEFIT_EN =
  'Register to save your score and streak, plus your notebook and mistake notebook.';

export function registerToastOptions(lang?: string) {
  const en = lang === 'en';
  return {
    description: en ? REGISTER_BENEFIT_EN : REGISTER_BENEFIT_BN,
    action: {
      label: en ? 'Register' : 'রেজিস্ট্রেশন করো',
      onClick: () => {
        const back = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `/login?callbackUrl=${back}`;
      },
    },
  };
}
