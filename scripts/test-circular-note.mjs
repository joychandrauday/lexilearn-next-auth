import assert from 'node:assert/strict';
import { parseCircularNote, linkifyParts } from '../lib/circulars/note-blocks.ts';

const note = `বাংলাদেশ ব্যাংক ১৫০ জন নিয়োগ দেবে। আবেদনের শেষ তারিখ ২৭ ডিসেম্বর ২০২৬।

এক নজরে
- প্রতিষ্ঠান: বাংলাদেশ ব্যাংক
- পদসংখ্যা: ১৫০টি
- আবেদনের ঠিকানা: erecruitment.bb.org.bd (শুধু অনলাইনে)

আবেদনের ধাপ
১. অনলাইন ফরম পূরণ করুন।
২. ২০০ টাকা ফি দিন।
৩. পেমেন্ট যাচাই করুন।

সাধারণ জিজ্ঞাসা
প্রশ্ন: আবেদনের শেষ তারিখ কবে?
উত্তর: ২৭ ডিসেম্বর ২০২৬।

প্রশ্ন: ফি কত?
উত্তর: ২০০ টাকা।

আবেদনের পর প্রস্তুতি শুরু করুন
- বিগত প্রশ্ন: https://growwithowl.com/question-bank
- সার্কুলার: growwithowl.com/circulars

মূল বিজ্ঞপ্তি: বাংলাদেশ ব্যাংক, erecruitment.bb.org.bd`;

const blocks = parseCircularNote(note);
const types = blocks.map((b) => b.type);
assert.deepEqual(types, ['paragraph', 'heading', 'bullets', 'heading', 'steps', 'heading', 'faq', 'heading', 'bullets', 'source']);
assert.equal(blocks[1].text, 'এক নজরে');
assert.equal(blocks[2].items.length, 3);
assert.equal(blocks[4].items.length, 3);
assert.equal(blocks[6].items.length, 2);
assert.equal(blocks[6].items[0].question, 'আবেদনের শেষ তারিখ কবে?');
assert.equal(blocks[6].items[0].answer, '২৭ ডিসেম্বর ২০২৬।');

const urlParts = linkifyParts('প্রশ্নব্যাংক: https://growwithowl.com/question-bank এবং পোর্টাল erecruitment.bb.org.bd।');
const links = urlParts.filter((p) => p.type === 'link').map((p) => p.href);
assert.deepEqual(links, ['https://growwithowl.com/question-bank', 'https://erecruitment.bb.org.bd']);
assert.ok(urlParts.some((p) => p.type === 'text' && p.value.includes('।')), 'sentence punctuation stays as text');

const empty = parseCircularNote('');
assert.deepEqual(empty, []);

console.log('PASS circular note parser:', {
  blocks: types,
  faq: blocks[6].items.length,
  links,
});
