export interface MessageTemplate {
  key: string;
  label: string;
  title: string;
  body: string;
  emailSubject: string;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    key: 'feedback_release',
    label: 'ফিডব্যাক রিলিজ',
    title: 'আপনার অনুরোধ করা ফিচার লাইভ হয়েছে',
    body: 'আপনার অনুরোধটি আমরা সম্পন্ন করেছি। নতুন ফিচারটি এখন সাইটে ব্যবহার করতে পারবেন।',
    emailSubject: '[OwlPrep] আপনার অনুরোধ করা ফিচার লাইভ হয়েছে',
  },
  {
    key: 'exam_alert',
    label: 'পরীক্ষার আপডেট',
    title: 'নতুন সার্কুলার ও পরীক্ষার তারিখ যোগ হয়েছে',
    body: 'সার্কুলার পেজে নতুন যাচাই করা তথ্য যোগ হয়েছে। শেষ তারিখ মিস করতে না চাইলে একবার দেখে নিন।',
    emailSubject: '[OwlPrep] নতুন সার্কুলার ও পরীক্ষার আপডেট',
  },
  {
    key: 'welcome',
    label: 'স্বাগতম',
    title: 'OwlPrep-এ স্বাগতম',
    body: 'আপনার প্রস্তুতির যাত্রা শুরু হোক। দৈনিক ক্যাপসুল আর প্রশ্নব্যাংক দিয়ে আজই শুরু করুন।',
    emailSubject: '[OwlPrep] আপনার যাত্রা শুরু হোক',
  },
  {
    key: 'maintenance',
    label: 'রক্ষণাবেক্ষণ',
    title: 'সাইট রক্ষণাবেক্ষণ',
    body: 'আজ রাতে সাইটে সংক্ষিপ্ত রক্ষণাবেক্ষণ হবে। কিছুক্ষণ অনুপলব্ধ থাকতে পারে।',
    emailSubject: '[OwlPrep] রক্ষণাবেক্ষণ সংক্রান্ত নোটিশ',
  },
  {
    key: 'newsletter_promo',
    label: 'নিউজলেটার প্রোমো',
    title: 'এই সপ্তাহের সেরা প্রস্তুতি রিসোর্স',
    body: 'নতুন নোট, ট্রিকস আর প্রশ্ন — সব এক জায়গায়। দেখে নিন।',
    emailSubject: '[OwlPrep] এই সপ্তাহের সেরা প্রস্তুতি রিসোর্স',
  },
];

export const EXAM_SEGMENTS = [
  { value: 'bcs', label: 'বিসিএস' },
  { value: 'bank', label: 'ব্যাংক' },
  { value: 'primary', label: 'প্রাইমারি' },
  { value: 'ntrca', label: 'এনটিআরসিএ' },
  { value: 'other', label: 'অন্যান্য' },
];
