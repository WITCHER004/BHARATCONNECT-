// node --test tests/querySmartReader.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeQueryText, matchInstantFaqs } from '../src/data/querySmartReader.js';

test('extracts registration and AIMF accreditation IDs immediately from typed text', () => {
  const res1 = analyzeQueryText({ message: 'Please check status for bmf.bc-seo-00042 asap.' });
  assert.equal(res1.detectedRegId, 'BMF.BC-SEO-00042');
  assert.equal(res1.detectedUrgent, true);

  const res2 = analyzeQueryText({ subject: 'BC.AIMF-00009 query', message: 'Need pitch slot details' });
  assert.equal(res2.detectedRegId, 'BC.AIMF-00009');
  assert.equal(res2.suggestedCategoryId, 'startup');
});

test('auto-routes inquiry categories from live keywords', () => {
  assert.equal(analyzeQueryText({ message: 'Need an official visa letter from MEA for embassy' }).suggestedCategoryId, 'protocol');
  assert.equal(analyzeQueryText({ message: 'How do I book a 6x3 stall booth in Palash Hall?' }).suggestedCategoryId, 'exhibition');
  assert.equal(analyzeQueryText({ message: 'Need GST invoice and UTR receipt for ₹5900 payment' }).suggestedCategoryId, 'billing');
  assert.equal(analyzeQueryText({ message: 'Looking for B2B deal room investor meetings' }).suggestedCategoryId, 'b2b');
  assert.equal(analyzeQueryText({ message: 'What is the keynote agenda timing?' }).suggestedCategoryId, 'programme');
});

test('suggests a concise subject when subject is blank', () => {
  const res = analyzeQueryText({
    subject: '',
    message: 'Requesting visa invitation letter for our delegation. Arriving on Dec 17.',
  });
  assert.equal(res.suggestedSubject, 'Requesting visa invitation letter for our delegation');
});

test('matches relevant instant FAQ entries while typing', () => {
  const sampleFaqs = [
    { q: 'How do I access Palash Hall at Yashobhoomi from IGI Airport?', a: 'Metro drops at Dwarka Sector 25.' },
    { q: 'What is included in the ₹5,900 Startup Showcase registration?', a: 'Grants a unique ID and investor matchmaking.' },
  ];
  const hits = matchInstantFaqs('How to reach Yashobhoomi from IGI Airport?', sampleFaqs, 2);
  assert.equal(hits.length, 1);
  assert.match(hits[0].q, /IGI Airport/);
  assert.deepEqual(matchInstantFaqs('hi', sampleFaqs, 2), []);
});
