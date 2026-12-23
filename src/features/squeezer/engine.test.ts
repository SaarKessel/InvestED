import { describe, expect, it } from 'vitest';
import { marketDay, marketCeiling, pct, priceMove, transition } from './engine';

// Fixed bilingual fixtures. Require a five-point gap or less and the same side of the move threshold.
const pairs = [
 ['AAPL','An iPhone app uses the camera to detect leaks under sinks and alerts tenants before water reaches the floor.','אפליקציית אייפון משתמשת במצלמה כדי לזהות דליפות מתחת לכיור ומתריעה לדיירים לפני שהמים מגיעים לרצפה.'],
 ['NVDA','An Nvidia GPU analyzes camera images to detect broken rails offline and warns train crews.','מעבד גרפי של אנבידיה מנתח תמונות ממצלמות ומזהה ליקויים במסילה ללא אינטרנט ומתריע לצוותי הרכבת.'],
 ['TSLA','A Tesla battery delivers backup power when a sensor detects an outage, helping clinics prevent downtime.','סוללת טסלה מספקת חשמל לגיבוי כשחיישן מזהה הפסקת חשמל ועוזרת למרפאות למנוע השבתה.'],
 ['MSFT','An Excel add-in detects duplicate invoices offline, saving accountants 20 minutes.','תוסף אקסל מזהה חשבוניות כפולות ללא אינטרנט וחוסך לרואי חשבון 20 דקות.'],
 ['AMZN','An Amazon warehouse robot scans inventory tags and alerts workers when refrigerated orders warm up.','רובוט במחסן אמזון סורק תגיות מלאי ומתריע לעובדים כשהזמנות מקוררות מתחממות.'],
 ['GOOGL','A Google Maps app detects flooded roads from camera images and alerts drivers, saving 15 minutes of detours.','אפליקציית מפות של גוגל מזהה כבישים מוצפים מתמונות ממצלמה ומתריעה לנהגים וחוסכת 15 דקות של עיקוף.'],
] as const;
const day = (offset = 0) => marketDay(new Date(Date.UTC(2026, 11, 22 + offset, 12)));
const run = (raw: string, history: ReturnType<typeof transition>[] = [], offset = 0) => {
 const { mood, patterns } = day(offset);
 return transition(raw, history, mood, patterns);
};

describe('Squeezer balanced scoring', () => {
 it.each(pairs)('%s rewards a coherent pitch in both languages', (ticker, english, hebrew) => {
  const offset = pairs.findIndex(row => row[0] === ticker);
  expect(day(offset).ticker).toBe(ticker);
  const [en, he] = [run(english, [], offset), run(hebrew, [], offset)];
  expect(Math.abs(en.score - he.score)).toBeLessThanOrEqual(5);
  expect(Math.sign(en.score - 35)).toBe(Math.sign(he.score - 35));
  for (const pitch of [en, he]) {
   expect(pitch.relevant).toBe(true);
   expect(pitch.score).toBeGreaterThan(35);
   expect(pitch.factors).toHaveLength(5);
   expect(pitch.factors.every(n => n >= 0 && n <= 20)).toBe(true);
   expect(pitch.score).toBe(pitch.factors.reduce((a, b) => a + b, 0));
   expect(pitch.score).toBeGreaterThan(run(`${ticker} quantum cloud AI revenue privacy innovation patent`, [], offset).score);
   expect(pitch.score).toBeGreaterThan(run(ticker, [], offset).score);
  }
 });
 it('keeps buzzwords, negation, unrelated pitches and brand-only claims below the rise threshold', () => {
  const sound = run(pairs[0][1]);
  for (const text of [
   'iPhone quantum neural interface app AI detects data customers problem subscription pilot cloud privacy patent unlike competitors combines software and hardware saves 30%.',
   'אייפון בינה מלאכותית ענן חיישן פרטיות פטנט פיילוט מנוי דיוק חוסך 30%.',
   'iPhone quantum chip.', 'Apple apple tree quantum watch.',
   'No holographic iPhone with 3D display.',
   'We will not build an iPhone app that detects leaks from camera images.',
   'לא נבנה אפליקציית אייפון שמזהה דליפות מתמונות מצלמה.',
   'A satellite analyzes camera images to detect broken rails and warns train crews.',
   'Apple.', 'אפל.', 'New iPhone', 'אייפון חדש',
  ]) {
   const weak = run(text);
   expect(weak.score, text).toBeLessThan(35);
   expect(weak.price, text).toBe(0);
   expect(weak.score, text).toBeLessThan(sound.score);
  }
 });
 it('does not pay for paraphrases, but pays for new connected evidence in a revision', () => {
  const source = 'An iPhone app uses a camera to detect water leaks and alerts tenants.';
  const original = run(source);
  for (const same of [source, 'An Apple smartphone application analyzes camera images to identify water leaks and warns tenants.', 'אפליקציית אייפון מזהה דליפות ממצלמה ומתריעה לדיירים.']) {
   const result = run(same, [original]);
   expect(result.repeat, same).toBe(true);
   expect(result.revision, same).toBe(false);
   expect(result.gain, same).toBeLessThanOrEqual(0);
  }
  const revised = run(source + ' It works offline and cuts inspection time by 20 minutes.', [original]);
  expect(revised.revision).toBe(true);
  expect(revised.gain).toBeGreaterThan(0);
  expect(revised.gain).toBeLessThan(original.gain);
  const reversion = run(source, [original, revised]);
  expect(reversion.revision).toBe(false);
  expect(reversion.gain).toBeLessThanOrEqual(0);
  const different = run('An iPhone app analyzes speech to translate calls for tourists.', [original]);
  expect(different.repeat).toBe(false);
  expect(different.gain).toBeGreaterThan(0);
 });
 it('uses equal moves, pays for a two-turn comeback and retains a real loss after a weak pitch', () => {
  expect(priceMove(35, 1)).toBe(0);
  expect(priceMove(80, 1)).toBe(78);
  expect(priceMove(10, 1)).toBe(-43);
  const trail = (scores: number[]) => scores.reduce<number[]>((trail, score) => [...trail, Math.max(0, (trail.at(-1) ?? 0) + priceMove(score, 1))], []);
  expect(trail([10,80,80])).toEqual([0,78,156]);
  expect(trail([80,80,10])).toEqual([78,156,113]);
 });
 it('puts three distinct maximum pitches at the same attainable 100% in each daily mood', () => {
  for (const mood of [.98,.99,1,1.01,1.02]) {
   const max = marketCeiling(mood);
   expect(max).toBe(3 * priceMove(100, mood));
   expect(pct(max, max)).toBe(100);
   expect(pct(max - 1, max)).toBe(99);
   expect(pct(0, max)).toBe(0);
  }
 });
 it('keeps calendar-day rotation, including Israel midnight in winter and summer', () => {
  expect(marketDay(new Date('2026-12-22T21:59:59Z')).ticker).toBe('AAPL');
  expect(marketDay(new Date('2026-12-22T22:00:00Z')).ticker).toBe('NVDA');
  expect(marketDay(new Date('2027-07-01T20:59:59Z')).ticker).not.toBe(marketDay(new Date('2027-07-01T21:00:00Z')).ticker);
  expect([day(0).ticker, day(6).ticker, day(-6).ticker]).toEqual(['AAPL','AAPL','AAPL']);
 });
});

it('reaches 100% through three actual distinct pitches, not an unreachable theoretical value', () => {
 const pitches = [
  'An iPhone augmented reality app detects leaks from camera images for tenants offline, instead of manual inspections. It prevents damage and saves 20 minutes. The app charges per inspection.',
  'An iPhone augmented reality app translates speech from a microphone for tourists offline instead of manual translation. It helps tourists and saves 20 minutes. The app charges per call.',
  'An iPhone augmented reality app predicts power outages from sensor readings for clinics offline instead of manual checks. It prevents downtime and saves 20 minutes. The app charges per alert.',
 ];
 const history: ReturnType<typeof transition>[] = [];
 for (const pitch of pitches) history.push(run(pitch, history));
 expect(history.map(x => [x.score, x.repeat, x.gain, x.price])).toEqual([[100,false,112,112],[100,false,112,224],[100,false,112,336]]);
 expect(pct(history[2].price, day().ceiling)).toBe(100);
});
