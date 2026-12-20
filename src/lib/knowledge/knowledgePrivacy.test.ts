import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({rpc:vi.fn(),from:vi.fn(),insert:vi.fn()}));
vi.mock('../account/supabaseClient',()=>({getSupabase:()=>mock}));
import { searchChatKnowledge, searchKnowledge, submitFeedback } from './knowledgeClient';
const source='aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const canary='SYNTHETIC_Q7291_PRIVATE_MARKER';
const note={id:source,title:'Management fees',body:'Management fees affect net returns.',lang:'en',source_label:'Fixed public test note',source_url:null,published_at:null};
beforeEach(()=>{vi.resetAllMocks();mock.rpc.mockResolvedValue({data:[note],error:null});mock.from.mockReturnValue({insert:mock.insert});mock.insert.mockResolvedValue({error:null});});
describe('chat knowledge privacy boundaries',()=>{
  it.each([`Explain market liquidity ${canary}`,`What is a management fee versus Bank of Israel interest rate? ${canary}`,`Read an unknown note ${canary}`])('makes no automatic request for unknown or ambiguous chat topics',async q=>{expect(await searchChatKnowledge(q)).toEqual([]);expect(mock.rpc).not.toHaveBeenCalled();expect(mock.from).not.toHaveBeenCalled();});
  it('sends only the fixed topic tokens and filters fixture notes locally',async()=>{expect(await searchChatKnowledge(`Explain management fees ${canary}`)).toEqual([note]);expect(mock.rpc).toHaveBeenCalledExactlyOnceWith('search_knowledge',{tokens:['management','fees','דמי','ניהול'],lim:5});expect(JSON.stringify(mock.rpc.mock.calls)).not.toContain(canary.toLowerCase());expect(mock.from).not.toHaveBeenCalled();});
  it('does not create a gap after empty, failed or irrelevant lookup',async()=>{mock.rpc.mockResolvedValueOnce({data:[],error:null}).mockRejectedValueOnce(new Error('local stub')).mockResolvedValueOnce({data:[{...note,title:'Unrelated',body:'Bond maturities'}],error:null});for(let i=0;i<3;i++)await expect(searchChatKnowledge(`Explain management fees ${canary}`)).resolves.toEqual([]);expect(mock.rpc).toHaveBeenCalledTimes(3);expect(mock.from).not.toHaveBeenCalled();});
  it('does not use owner diagnostics with a user-supplied string',async()=>{expect(await searchKnowledge(`What is a management fee? ${canary}`)).toEqual([]);expect(mock.rpc).not.toHaveBeenCalled();await searchKnowledge('What is a management fee?');expect(mock.rpc).toHaveBeenCalledExactlyOnceWith('search_knowledge',{tokens:['management','fee'],lim:5});});
  it.each([1,-1] as const)('records only explicit rating %s with scoped metadata',async r=>{expect(mock.from).not.toHaveBeenCalled();expect(await submitFeedback(r,[source,source,canary],'he')).toBe(true);expect(mock.from).toHaveBeenCalledExactlyOnceWith('answer_feedback');expect(mock.insert).toHaveBeenCalledExactlyOnceWith({question:'',rating:r,knowledge_ids:[source],lang:'he'});});
  it('rejects arbitrary locale without traffic and preserves insert failure',async()=>{expect(await submitFeedback(1,[],canary)).toBe(false);expect(mock.from).not.toHaveBeenCalled();mock.insert.mockResolvedValueOnce({error:{message:'denied'}});expect(await submitFeedback(-1,[],'en')).toBe(false);expect(mock.from).toHaveBeenCalledExactlyOnceWith('answer_feedback');});
});
