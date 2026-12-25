/**
 * Multi-LLM Routing & Exam AI Helpers for OwlPrep
 *
 * Delegates LLM transport, model fallbacks, timeouts, and streaming to `lib/ai/provider.ts`,
 * and context/grounding assembly to `lib/ai/context-builder.ts` + `lib/ai/owl-prompt.ts`.
 */
import { buildOwlRuntimeContext } from './ai/context-builder';
import { buildOwlSystemPrompt } from './ai/owl-prompt';
import { generateMentorCompletion } from './ai/provider';
import type { OwlCitation, OwlGroundedFact, OwlPageContext } from './ai/types';

export interface AIEnrichedWord {
  word: string;
  bengaliMeaning: string;
  partOfSpeech: string;
  exampleSentence: string;
  synonyms: string[];
  antonyms: string[];
  desiMnemonic: string;
  etymology?: string;
  examTip?: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface AIParsedExamQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  exam: string;
  topic: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

// -------------------------------------------------------------
// Helper: Clean and safely extract JSON from LLM outputs
// -------------------------------------------------------------
export function cleanJsonString(raw: string): string {
  if (!raw) return '';
  let text = raw.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return text.substring(firstBrace, lastBrace + 1);
  }
  const firstBracket = text.indexOf('[');
  const lastBracket = text.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
    return text.substring(firstBracket, lastBracket + 1);
  }
  return text;
}

// -------------------------------------------------------------
// Local Smart Fallback when external LLM providers are unreachable
// -------------------------------------------------------------
export function buildLocalSmartFallback(
  lastUserQueryRaw: string,
  citations: OwlCitation[] = [],
  groundedFacts: OwlGroundedFact[] = []
): string {
  const trimmedQuery = (lastUserQueryRaw || '').trim();
  const lastUserQuery = trimmedQuery.toLowerCase();

  const emailMatch = lastUserQuery.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = lastUserQuery.match(/(?:\+?880|0)1[3-9]\d{8}/);
  if (emailMatch || phoneMatch) {
    return `### তথ্য সংরক্ষণ সম্পন্ন\n\nধন্যবাদ! আপনার যোগাযোগের তথ্য (${emailMatch ? emailMatch[0] : ''} ${phoneMatch ? phoneMatch[0] : ''}) সফলভাবে সংরক্ষিত হয়েছে।\n\n• আপনি এখন থেকে OwlPrep (Grow With Owl)-এর গুরুত্বপূর্ণ বিসিএস ও ব্যাংক পরীক্ষার প্রস্তুতি শিট ও রিভিশন অ্যালার্ট পাবেন।\n• যেকোনো সাধারণ জ্ঞান, সংবিধান, বাংলা ব্যাকরণ, ইংরেজি বা গণিত প্রশ্ন থাকলে নির্দ্বিধায় লিখুন!`;
  }

  if (lastUserQuery.includes('কারক') || lastUserQuery.includes('বিভক্তি')) {
    return `### কারক ও বিভক্তি সহজে মনে রাখার কৌশল\n\nবাক্যের **ক্রিয়াপদকে প্রশ্ন করে** মাত্র ১ মিনিটে ৬টি কারক আলাদা করা যায়:\n\n| কারক | ক্রিয়াকে যে প্রশ্ন করবেন | উদাহরণ |\n|---|---|---|\n| **কর্তৃ কারক** | কে / কারা? | **পাগলে** কিনা বলে |\n| **কর্ম কারক** | কী / কাকে? | **আম** পাড়ছি |\n| **করণ কারক** | কী দিয়ে / কীসের দ্বারা? | **কলম** দিয়ে লিখি |\n| **সম্প্রদান কারক** | কাকে (নিঃশর্ত/স্বত্ব ত্যাগ)? | **ভিক্ষুককে** ভিক্ষা দাও |\n| **অপাদান কারক** | কোথা হতে / কী থেকে (বিচ্যুতি, ভয়)? | **ঝিনুক থেকে** মুক্তা মেলে |\n| **অধিকরণ কারক** | কখন / কোথায় / কোন বিষয়ে? | **পাঠে** মন দাও |\n\n[বিভক্তি চেনার শর্টকাট]:\n• **প্রথমা (শূন্য/অ)**: মূল শব্দের সাথে কিছু যুক্ত না থাকলে\n• **দ্বিতীয়া (কে, রে)** ও **চতুর্থী (কে, রে — কেবল সম্প্রদানে)**\n• **তৃতীয়া (দ্বারা, দিয়া, কর্তৃক)** ও **পঞ্চমী (হতে, থেকে, চেয়ে)**\n• **ষষ্ঠী (র, এর)** ও **সপ্তমী (এ, য়, তে)**\n\n[বিসিএস ট্র্যাপ]: "ধোপাকে কাপড় দাও" → **কর্ম কারক** (স্বত্ব ত্যাগ নয়), কিন্তু "দরিদ্রকে দান করো" → **সম্প্রদান কারক**।`;
  }

  if (lastUserQuery.includes('সমাস') || lastUserQuery.includes('সন্ধি')) {
    return `### সমাস ও সন্ধি: দ্রুত মনে রাখার কৌশল\n\n• **দ্বন্দ্ব সমাস**: উভয় পদের অর্থ প্রধান ("ও / এবং" দিয়ে ব্যাসবাক্য — যেমন: মা ও বাবা = মা-বাবা)।\n• **কর্মধারয়**: বিশেষণ + বিশেষ্য ("যে / যিনি / মতো" — যেমন: নীল যে পদ্ম = নীলপদ্ম)।\n• **তৎপুরুষ**: পূর্বপদের বিভক্তি লোপ পায় (যেমন: গাছ থেকে পড়া = গাছপড়া)।\n• **বহুব্রীহি**: তৃতীয় অর্থ বোঝায় ("যার" দিয়ে ব্যাসবাক্য — যেমন: পীত অম্বর যার = পীতাম্বর)।\n• **দ্বিগু**: প্রথমে সংখ্যা + সমাহার (যেমন: তিন ফলের সমাহার = ত্রিফলা)।\n• **অব্যয়ীভাব**: শুরুতে উপসর্গ/অব্যয় প্রধান থাকে (যেমন: হররোজ, যথারীতি)।\n\n[মনে রাখার কৌশল]: "দ্বন্দ্বে ও, কর্মে যে, তৎপুরুষে বিভক্তি, বহুব্রীহিতে অন্য অর্থ, দ্বিগুতে সংখ্যা।"`;
  }

  if (
    lastUserQuery.includes('সেক্টর') ||
    lastUserQuery.includes('কমান্ডার') ||
    lastUserQuery.includes('sector')
  ) {
    return `### ১৯৭১ সালের মুক্তিযুদ্ধ: ১১টি সেক্টর ও সেক্টর কমান্ডারদের তালিকা\n\n• ১ নং সেক্টর (চট্টগ্রাম ও ফেনী): মেজর জিয়াউর রহমান (পরে মেজর রফিকুল ইসলাম)\n• ২ নং সেক্টর (ঢাকা, কুমিল্লা, ফরিদপুর, নোয়াখালী): মেজর খালেদ মোশাররফ (পরে মেজর এ টি এম হায়দার)\n• ৩ নং সেক্টর (কিশোরগঞ্জ, ময়মনসিংহ ও সিলেট একাংশ): মেজর কে এম শফিউল্লাহ (পরে মেজর এ এন এম নূরুজ্জামান)\n• ৪ নং সেক্টর (সিলেট পূর্বাঞ্চল): মেজর সি আর দত্ত (চিত্তরঞ্জন দত্ত)\n• ৫ নং সেক্টর (সিলেট পশ্চিমাঞ্চল): মেজর মীর শওকত আলী\n• ৬ নং সেক্টর (রংপুর ও দিনাজপুর): উইং কমান্ডার এম খাদেমুল বাশার (একমাত্র বিমান বাহিনী কর্মকর্তা)\n• ৭ নং সেক্টর (রাজশাহী, পাবনা, বগুড়া): মেজর নাজমুল হক (পরে মেজর কাজী নুরুজ্জামান)\n• ৮ নং সেক্টর (কুষ্টিয়া, যশোর, খুলনা): মেজর আবু ওসমান চৌধুরী (পরে মেজর এম এ মঞ্জুর)\n• ৯ নং সেক্টর (পটুয়াখালী, বরিশাল, খুলনা দক্ষিণাঞ্চল): মেজর এম এ জলিল (পরে মেজর জয়নাল আবেদীন)\n• ১০ নং সেক্টর (নৌ সেক্টর): কোনো নিয়মিত কমান্ডার ছিল না (সরাসরি প্রধান সেনাপতির অধীনে পরিচালিত নৌ কমান্ডো)\n• ১১ নং সেক্টর (ময়মনসিংহ ও টাঙ্গাইল): মেজর আবু তাহের (পরে স্কোয়াড্রন লিডার এম হামিদুল্লাহ খান)\n\n[মনে রাখার কৌশল]: "জিয়া (১), খালেদ (২), শফিউল্লাহ (৩), দত্ত (৪), শওকত (৫), বাশার (৬), নাজমুল (৭), ওসমান (৮), জলিল (৯), নাই (১০), তাহের (১১)।"`;
  }

  if (
    lastUserQuery.includes('বীরশ্রেষ্ঠ') ||
    lastUserQuery.includes('বীর শ্রেষ্ঠ') ||
    lastUserQuery.includes('birsreshtho')
  ) {
    return `### ৭ জন বীরশ্রেষ্ঠ: সেক্টর ও পরিচিতি সংক্ষেপ\n\n• ১. সিপাহী মোস্তফা কামাল: ২ নং সেক্টর (ব্রাহ্মণবাড়িয়ার দরুইন গ্রামে শহীদ)।\n• ২. ল্যান্স নায়েক মুন্সী আব্দুর রউফ: ১ নং সেক্টর (রাঙামাটির নানিয়ারচরে শহীদ)।\n• ৩. সিপাহী হামিদুর রহমান: ৪ নং সেক্টর (মৌলভীবাজারের কমলগঞ্জে শহীদ, সবচেয়ে কম বয়সী বীরশ্রেষ্ঠ)।\n• ৪. ল্যান্স নায়েক নূর মোহাম্মদ শেখ: ৮ নং সেক্টর (যশোরের গোয়ালহাটিতে শহীদ)।\n• ৫. ফ্লাইট লেফটেন্যান্ট মতিউর রহমান: বিমান বাহিনী।\n• ৬. ইঞ্জিনরুম আর্টিফিসার মোহাম্মদ রুহুল আমিন: ১০ নং নৌ সেক্টর (খুলনার রূপসা নদীতে শহীদ)।\n• ৭. ক্যাপ্টেন মহিউদ্দিন জাহাঙ্গীর: ৭ নং সেক্টর (চাঁপাইনবাবগঞ্জের রেহাইচরে শহীদ)।\n\n[বিসিএস ট্র্যাপ] একমাত্র বিমান বাহিনীর শহীদ বীরশ্রেষ্ঠ মতিউর রহমান এবং নৌবাহিনীর বীরশ্রেষ্ঠ মোহাম্মদ রুহুল আমিন।`;
  }

  if (
    lastUserQuery.includes('মুজিবনগর') ||
    lastUserQuery.includes('আম্রকানন') ||
    lastUserQuery.includes('তাজউদ্দীন')
  ) {
    return `### মুজিবনগর সরকার (১৯৭১): গুরুত্বপূর্ণ বিসিএস নোট\n\n• গঠন: ১০ এপ্রিল ১৯৭১ (ঘোষণাপত্র পাঠ করা হয়)।\n• শপথ গ্রহণ: ১৭ এপ্রিল ১৯৭১ (মেহেরপুরের বৈদ্যনাথতলা/ভবেরপাড়ার আম্রকাননে)।\n• রাষ্ট্রপতি: বঙ্গবন্ধু শেখ মুজিবুর রহমান (অনুপস্থিতিতে অস্থায়ী রাষ্ট্রপতি সৈয়দ নজরুল ইসলাম)।\n• প্রধানমন্ত্রী: তাজউদ্দীন আহমদ।\n• অর্থমন্ত্রী: এম মনসুর আলী।\n• স্বরাষ্ট্র ও ত্রাণমন্ত্রী: এ এইচ এম কামারুজ্জামান।\n• প্রধান সেনাপতি: কর্নেল এম এ জি ওসমানী।\n• স্বাধীনতার ঘোষণাপত্র পাঠ করেন: অধ্যাপক ইউসুফ আলী।\n• গার্ড অব অনার পরিচালনা করেন: এস পি মাহবুব উদ্দিন আহমেদ।`;
  }

  if (lastUserQuery.includes('চর্যাপদ') || lastUserQuery.includes('charyapada')) {
    return `### চর্যাপদ: বাংলা সাহিত্যের আদি নিদর্শন\n\n• আবিষ্কারক: মহামহোপাধ্যায় হরপ্রসাদ শাস্ত্রী (১৯০৭ সালে নেপালের রাজদরবারের রয়েল লাইব্রেরি থেকে)।\n• প্রকাশনা: ১৯১৬ সালে বঙ্গীয় সাহিত্য পরিষদ থেকে 'হাজার বছরের পুরাণ বাঙ্গালা ভাষায় রচিত বৌদ্ধ গান ও দোহা' নামে প্রকাশিত।\n• পদ ও কবি: মোট সাড়ে ৪৬টি পদ উদ্ধার হয়। আদি কবি লুইপা এবং সর্বাধিক পদের রচয়িতা কাহ্নপা (১৩টি পদ)।\n• ভাষা: সান্ধ্য ভাষা বা আলো-আঁধারি ভাষা। ড. সুনীতিকুমার চট্টোপাধ্যায় ১৯২৬ সালে 'ODBL' গ্রন্থে প্রমাণ করেন এর ভাষা প্রাচীন বাংলা।\n• রচনাকাল: ড. মুহম্মদ শহীদুল্লাহর মতে ৬৫০–১২০০ খ্রিষ্টাব্দ; ড. সুনীতিকুমার চট্টোপাধ্যায়ের মতে ৯৫০–১২০০ খ্রিষ্টাব্দ।`;
  }

  if (
    lastUserQuery.includes('সংবিধান') ||
    lastUserQuery.includes('সংশোধনী') ||
    lastUserQuery.includes('অনুচ্ছেদ')
  ) {
    return `### বাংলাদেশ সংবিধান: হাই-ইল্ড অনুচ্ছেদ ও সংশোধনী\n\n[মৌলিক অধিকার অনুচ্ছেদ]:\n• ২৭: আইনের দৃষ্টিতে সমতা\n• ২৮: ধর্ম, বর্ণ, লিঙ্গভেদে বৈষম্য নিষিদ্ধ\n• ২৯: সরকারি নিয়োগে সুযোগের সমতা\n• ৩১ ও ৩২: আইনের আশ্রয় ও জীবন ধারণের মৌলিক অধিকার\n• ৩৯: চিন্তা, বিবেক ও বাক-স্বাধীনতা\n\n[বিগত পরীক্ষার প্রধান সংশোধনী]:\n• ১ম (১৯৭৩): যুদ্ধাপরাধীদের বিচার\n• ৫ম (১৯৭৯): ইনডেমনিটি অধ্যাদেশ বৈধকরণ (পরে সুপ্রিম কোর্ট কর্তৃক বাতিল)\n• ৮ম (১৯৮৮): রাষ্ট্রধর্ম ইসলাম ও হাইকোর্টের বেঞ্চ বিকেন্দ্রীকরণ\n• ১২শ (১৯৯১): সংসদীয় সরকার পদ্ধতির পুনঃপ্রবর্তন\n• ১৩শ (১৯৯৬): তত্ত্বাবধায়ক সরকার ব্যবস্থা প্রবর্তন\n• ১৫শ (২০১১): তত্ত্বাবধায়ক সরকার বিলোপ ও ৭ক/খ সংযোজন`;
  }

  if (lastUserQuery.includes('candid') || lastUserQuery.includes('cynical')) {
    return `### Candid বনাম Cynical: সহজ পার্থক্য ও কৌশল\n\n• **Candid** (Adjective): অকপট, স্পষ্টবাদী, সরল (Frank, Outspoken, Sincere)।\n  - নেমোনিক: "Can-did" -> যা পারে অকপটে সরাসরি বলে।\n• **Cynical** (Adjective): মানুষের ভালো উদ্দেশ্যে অবিশ্বাসকারী (Skeptical, Distrustful)।\n  - [বিসিএস ট্র্যাপ]: বিগত পরীক্ষায় "One who doubts human sincerity" প্রশ্নের সঠিক উত্তর ছিল Cynical।`;
  }

  if (lastUserQuery.includes('subjunctive')) {
    return `### Subjunctive Mood: নিয়ম ও বিসিএস ট্র্যাপ\n\nকিছু বিশেষ Verb (demand, insist, suggest, recommend, require, order) এর পর 'that' ক্লজ থাকলে Subject Singular বা Plural যাই হোক না কেন Verb-এর সর্বদা Base Form (V1) বসে।\n\n• ভুল: The doctor recommended that he takes rest.\n• সঠিক: The doctor recommended that he take rest.\n\n[টিপস] কোনো s/es বা modal verb (would, should) সাধারণত বসে না।`;
  }

  if (
    lastUserQuery.includes('ব্যাংক') ||
    lastUserQuery.includes('repo') ||
    lastUserQuery.includes('crr') ||
    lastUserQuery.includes('slr')
  ) {
    return `### বাংলাদেশ ব্যাংক ও ব্যাংকিং অর্থনীতি টার্মিনোলজি\n\n• **Repo Rate**: বাংলাদেশ ব্যাংক বাণিজ্যিক ব্যাংকগুলোকে স্বল্পমেয়াদে ঋণ দিলে যে সুদ নেয়।\n• **Reverse Repo Rate**: বাণিজ্যিক ব্যাংকগুলোর অলস টাকা বাংলাদেশ ব্যাংকে জমা রাখলে বাংলাদেশ ব্যাংক যে সুদ দেয়।\n• **CRR (Cash Reserve Ratio)**: প্রতিটি বাণিজ্যিক ব্যাংককে মোট আমানতের নির্দিষ্ট শতাংশ নগদ আকারে বাংলাদেশ ব্যাংকে রাখতে হয়।\n• **SLR (Statutory Liquidity Ratio)**: আমানতের যে অংশ নগদ, স্বর্ণ বা সরকারি সিকিউরিটিজে সংরক্ষণ করতে হয়।\n\n[ব্যাংক টিপস]: মূল্যস্ফীতি কমাতে কেন্দ্রীয় ব্যাংক সাধারণত Repo Rate ও CRR বাড়িয়ে দেয়।`;
  }

  if (
    lastUserQuery.includes('শতকরা') ||
    lastUserQuery.includes('লাভ-ক্ষতি') ||
    lastUserQuery.includes('অঙ্ক') ||
    lastUserQuery.includes('math')
  ) {
    return `### গণিত শর্টকাট কৌশল: বিসিএস ও ব্যাংক প্রিলি\n\n• **মূল্য হ্রাস-বৃদ্ধি**: কোনো দ্রব্যের দাম x% বৃদ্ধি পেয়ে পুনরায় x% হ্রাস পেলে মোট ক্ষতি = (x² / 100)%\n• **সময় ও কাজ**: A একটি কাজ a দিনে ও B তা b দিনে করলে, একত্রে করবে = (a × b) / (a + b) দিনে।\n• **শতকরা ব্যবহার কমানো**: চিনির দাম r% বৃদ্ধি পেলে ব্যবহার কমাতে হবে = [r / (100 + r)] × 100 %।`;
  }

  const groundedSummary = citations.find((c) => c.snippet)?.snippet;
  if (groundedSummary) {
    return `### যাচাইকৃত নোট থেকে সারসংক্ষেপ\n\n${groundedSummary}\n\n[টিপস] এই মুহূর্তে এআই সার্ভারে চাপ বেশি থাকায় OwlPrep-এর যাচাইকৃত নোট থেকে প্রাসঙ্গিক অংশ দেখানো হলো।`;
  }

  if (groundedFacts.length > 0) {
    const blocks = groundedFacts.slice(0, 2).map((fact, idx) => {
      const cleanBody = fact.promptBlock
        .replace(/^\[[^\]]+\]\n?/, '')
        .trim();
      return `${idx + 1}. **${fact.citation.badge}**\n${cleanBody}`;
    });
    return `### OwlPrep যাচাইকৃত সূত্র থেকে প্রাসঙ্গিক তথ্য\n\n${blocks.join('\n\n')}\n\n[টিপস] এই মুহূর্তে লাইভ এআই মডেলে সাময়িক চাপ থাকায় সরাসরি আমাদের যাচাইকৃত ডেটাবেস থেকে তথ্য দেখানো হলো। বিস্তারিত বিশ্লেষণের জন্য অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন।`;
  }

  const isGreetingOnly =
    trimmedQuery.length === 0 ||
    /^(hi|hello|hey|assalamu|সালাম|হ্যালো|কেমন আছো|কেমন আছেন)[!.\s?]*$/i.test(trimmedQuery);

  if (!isGreetingOnly) {
    return `### সাময়িক সংযোগ ত্রুটি\n\nদুঃখিত, **"${trimmedQuery.slice(0, 90)}"** প্রশ্নের উত্তর তৈরি করতে গিয়ে এই মুহূর্তে এআই মডেলের সাথে সংযোগে সাময়িক বিঘ্ন ঘটেছে।\n\n• [করণীয়]: কয়েক সেকেন্ড পর পুনরায় **পাঠান** চাপুন অথবা নিচের কুইজ/বিষয়ভিত্তিক নোট ব্যবহার করুন।`;
  }

  return `### Owl AI (আউল এআই) মেন্টর\n\nআমি Owl AI — OwlPrep (growwithowl.com)-এর সর্বাঙ্গীন বিসিএস, ব্যাংক ও সরকারি চাকরি প্রস্তুতি মেন্টর।\n\nআপনি আমাকে সাধারণ জ্ঞান (বাংলাদেশ ও আন্তর্জাতিক বিষয়াবলী), সংবিধান, মুক্তিযুদ্ধ, ইংরেজি গ্রামার ও লিটারেচার, বাংলা শুদ্ধ বানান ও সাহিত্য, গণিত শর্টকাট বা যেকোনো বিগত পরীক্ষার প্রশ্ন জিজ্ঞাসা করতে পারেন।\n\nআপনার কাঙ্ক্ষিত প্রশ্ন বা টপিকটি নিচে লিখুন, টু-দ্য-পয়েন্ট ও নির্ভুল ব্যাখ্যা প্রদান করা হবে।`;
}

// -------------------------------------------------------------
// 3. AI BCS, Bank & General Knowledge Mentor Chatbot (Non-streaming)
// -------------------------------------------------------------
export async function chatWithAIMentor(
  conversation: ChatMessage[],
  contextInfo?: {
    userEmail?: string;
    userName?: string;
    examFocus?: string;
    pageContext?: OwlPageContext | null;
    includeUserContext?: boolean;
  }
): Promise<string> {
  const lastUserQuery =
    [...conversation].reverse().find((m) => m.role === 'user')?.content || '';

  const ctx = await buildOwlRuntimeContext({
    userEmail: contextInfo?.userEmail,
    query: lastUserQuery,
    pageContext: contextInfo?.pageContext,
    includeUserContext: contextInfo?.includeUserContext,
  });

  const systemPrompt = buildOwlSystemPrompt({
    examFocus: contextInfo?.examFocus,
    pageContext: ctx.pageContext,
    userSnapshot: ctx.userSnapshot,
    groundedFacts: ctx.groundedFacts,
  });

  const messages = [
    { role: 'system' as const, content: systemPrompt },
    ...conversation
      .filter((m) => m.role !== 'system')
      .slice(-12)
      .map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
  ];

  const completion = await generateMentorCompletion({
    messages,
    temperature: 0.3,
    maxTokens: 1500,
    timeoutMs: 14000,
  });

  if (completion?.text) {
    return completion.text;
  }

  return buildLocalSmartFallback(lastUserQuery, ctx.citations, ctx.groundedFacts);
}

// -------------------------------------------------------------
// 4. Enrich Word With AI (Groq -> Gemini -> Fallback)
// -------------------------------------------------------------
export async function enrichWordWithAI(
  word: string,
  examSector = 'bcs'
): Promise<AIEnrichedWord | null> {
  const prompt = `You are a linguist and Bangladesh exam specialist. Analyze the English word "${word}" for competitive exams (${examSector.toUpperCase()}, Bank, Primary).
Output strictly a JSON object with this exact schema:
{
  "word": "${word}",
  "bengaliMeaning": "Clear, precise Bengali meaning (e.g. সর্বব্যাপী, সর্বত্র বিরাজমান)",
  "partOfSpeech": "adjective/noun/verb/adverb",
  "exampleSentence": "A sentence related to Bangladeshi administrative or economic context using the word",
  "synonyms": ["synonym1", "synonym2", "synonym3", "synonym4"],
  "antonyms": ["antonym1", "antonym2", "antonym3", "antonym4"],
  "desiMnemonic": "A witty Banglish/Bengali memory hook to remember this word easily (Do not use emojis)",
  "etymology": "Latin/Greek root breakdown (e.g. Bene = good, volens = wish)",
  "examTip": "Common trap in BCS or Bank exams regarding this word (Do not use emojis)",
  "difficulty": "easy" or "medium" or "hard"
}`;

  const res = await generateMentorCompletion({
    messages: [
      {
        role: 'system',
        content:
          'You are an expert English-Bengali lexicographer. Output strictly valid JSON. Do not use any emojis.',
      },
      { role: 'user', content: prompt },
    ],
    jsonMode: true,
    maxTokens: 1500,
    timeoutMs: 14000,
  });

  if (res?.text) {
    try {
      const cleaned = cleanJsonString(res.text);
      const parsed = JSON.parse(cleaned);
      if (parsed.bengaliMeaning && parsed.word) return parsed as AIEnrichedWord;
    } catch {
      // fallback
    }
  }

  return null;
}

// -------------------------------------------------------------
// Helper: Regex-based fallback parser for past-paper questions
// -------------------------------------------------------------
export function parseQuestionsWithRegex(
  rawText: string,
  examName = '45th BCS Preliminary'
): AIParsedExamQuestion[] {
  const questions: AIParsedExamQuestion[] = [];
  const blocks = rawText.split(/(?=\n\s*(?:\d+|[০-৯]+)[\.\)])/);

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    const lines = trimmed
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) continue;

    const questionLine = lines[0].replace(/^(?:\d+|[০-৯]+)[\.\)]\s*/, '');
    const options: string[] = [];
    let correctAnswer = '';
    let explanation = '';

    for (const line of lines.slice(1)) {
      const optMatch = line.match(/^[\(\[]?([A-Da-dক-ঘ1-4])[\)\]\.\s]+(.+)$/);
      const ansMatch = line.match(
        /(?:Ans|Answer|উত্তর)[\s:\-]+([^\.\n]+)(?:[\.\s]+(?:ব্যাখ্যা|Explanation)[\s:\-]+(.+))?/i
      );

      if (ansMatch) {
        correctAnswer = ansMatch[1].trim();
        if (ansMatch[2]) {
          explanation = ansMatch[2].trim();
        }
      } else if (optMatch) {
        options.push(optMatch[2].trim());
      } else if (
        line.toLowerCase().startsWith('ব্যাখ্যা') ||
        line.toLowerCase().startsWith('explanation')
      ) {
        explanation = line.replace(/^(?:ব্যাখ্যা|explanation)[\s:\-]+/i, '').trim();
      }
    }

    if (options.length > 0) {
      const optLetter = correctAnswer.match(/^[A-Da-dক-ঘ]/);
      if (optLetter) {
        const letter = optLetter[0].toUpperCase();
        const idx = letter.charCodeAt(0) - 65;
        if (idx >= 0 && idx < options.length) {
          correctAnswer = options[idx];
        }
      }
      if (!correctAnswer) {
        correctAnswer = options[0];
      }

      questions.push({
        question: questionLine,
        options: options.slice(0, 4),
        correctAnswer,
        explanation: explanation || 'বিগত বিসিএস/ব্যাংক পরীক্ষার প্রমিত প্রশ্নব্যাখ্যা।',
        exam: examName,
        topic: 'English Past Paper',
      });
    }
  }

  return questions;
}

// -------------------------------------------------------------
// 5. Parse Past-Exam Paper Questions With AI
// -------------------------------------------------------------
export async function parseExamQuestionsWithAI(
  rawText: string,
  examName = '45th BCS Preliminary'
): Promise<AIParsedExamQuestion[]> {
  const prompt = `Extract all English MCQ questions from the following raw past-paper text:
"${rawText}"

Exam context: ${examName}.
Rules:
- Standardize into 4 options [A, B, C, D]
- Identify the correct option
- Write a clear, concise Bengali explanation
- No emojis anywhere in the text

Output strictly a JSON object matching this schema:
{
  "questions": [
    {
      "question": "Question text here",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Exact matching option text",
      "explanation": "বাংলা ব্যাখ্যা ও পরীক্ষার নিয়ম",
      "exam": "${examName}",
      "topic": "Vocabulary / Preposition / Literature / Grammar"
    }
  ]
}`;

  const res = await generateMentorCompletion({
    messages: [
      {
        role: 'system',
        content: 'You are an automated exam paper parser. Output strictly valid JSON without emojis.',
      },
      { role: 'user', content: prompt },
    ],
    jsonMode: true,
    maxTokens: 3000,
    timeoutMs: 20000,
  });

  if (res?.text) {
    try {
      const cleaned = cleanJsonString(res.text);
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
        return parsed.questions;
      }
    } catch (parseErr) {
      console.warn('JSON parse error from LLM response, attempting regex fallback:', parseErr);
    }
  }

  return parseQuestionsWithRegex(rawText, examName);
}
