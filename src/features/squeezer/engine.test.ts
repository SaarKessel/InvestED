import { describe, expect, it } from 'vitest';
import { marketDay, pct, transition } from './engine';
const clock=new Date('2026-12-22T12:00:00+02:00');
const ideas=['Holographic iPhone with 3D display','iPhone with a brain chip neural interface','New iPhone'];
describe('Squeezer scoring contract',()=>{
 it('preserves the exact Apple fixture and peak despite the third fall',()=>{
  const {ticker,mood,patterns}=marketDay(clock); expect([ticker,mood]).toEqual(['AAPL',1]);
  const history:ReturnType<typeof transition>[]=[];
  for(const idea of ideas)history.push(transition(idea,history,mood,patterns));
  expect(history.map(({score,gain,price})=>[score,gain,price])).toEqual([[80,150,150],[80,50,200],[10,-18,182]]);
  expect(history.every(x=>x.factors.length===5&&x.factors.every(n=>n>=0&&n<=20))).toBe(true);
  expect(pct(Math.max(...history.map(x=>x.price)))).toBe(57);
  expect(pct(history[2].price)).toBe(52);
 });
 it('rotates at Israel midnight, not UTC midnight',()=>{
  expect(marketDay(new Date('2026-12-22T21:59:59Z')).ticker).toBe('AAPL');
  expect(marketDay(new Date('2026-12-22T22:00:00Z')).ticker).toBe('NVDA');
 });
 it('penalizes repeats, caps unrelated ideas and cannot go below zero',()=>{
  const {mood,patterns}=marketDay(clock);
  const first=transition(ideas[0],[],mood,patterns);
  const repeated=transition(ideas[0],[first],mood,patterns);
  expect([repeated.repeat,repeated.score]).toEqual([true,15]);
  const unrelated=transition('Satellite robotic telescope for farm schools',[],mood,patterns);
  expect(unrelated.score).toBeLessThanOrEqual(34);
  expect([unrelated.gain,unrelated.price]).toEqual([0,0]);
  expect(transition('אייפון הולוגרפי עם מסך תלת ממד',[],mood,patterns).relevant).toBe(true);
 });
});
