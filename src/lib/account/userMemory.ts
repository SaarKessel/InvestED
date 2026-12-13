export type MemoryScope="preferences"|"financial_profile"|"watchlist"|"saved_research"|"strategy_preferences"|"conversation_history"|"ai_memory";
export interface UserAccount { id:string; displayName:string; createdAt:string }
export interface MemoryRecord<T=unknown>{id:string;userId:string;scope:MemoryScope;value:T;createdAt:string;updatedAt:string}
export interface UserMemoryStore { list<T>(userId:string,scope?:MemoryScope):MemoryRecord<T>[]; put<T>(record:MemoryRecord<T>):void; remove(userId:string,id:string):void; clear(userId:string,scope?:MemoryScope):void }
const KEY="invested_user_memory_v1";
function parse(storage: Storage, strict: boolean): MemoryRecord[] {
  try {
    const value = JSON.parse(storage.getItem(KEY) ?? "[]");
    if (!Array.isArray(value) || value.some(record => !record || typeof record.userId !== "string")) throw new Error("invalid_local_memory");
    return value;
  } catch (error) {
    if (strict) throw error;
    return [];
  }
}
export function createLocalUserMemory(storage: Storage, { strict = false } = {}): UserMemoryStore {
  const read = () => parse(storage, strict);
  return {
    list: <T>(userId: string, scope?: MemoryScope) => read().filter(r => r.userId === userId && (!scope || r.scope === scope)) as MemoryRecord<T>[],
    put: record => storage.setItem(KEY, JSON.stringify([...read().filter(r => r.userId !== record.userId || r.id !== record.id), record])),
    remove: (userId, id) => storage.setItem(KEY, JSON.stringify(read().filter(r => r.userId !== userId || r.id !== id))),
    clear: (userId, scope) => storage.setItem(KEY, JSON.stringify(read().filter(r => r.userId !== userId || (scope && r.scope !== scope)))),
  };
}
export function exportUserMemory(store:UserMemoryStore,userId:string){return JSON.stringify({version:1,userId,exportedAt:new Date().toISOString(),records:store.list(userId)},null,2)}
export function assertAuthorized(account:UserAccount|null,userId:string){if(!account||account.id!==userId)throw new Error("authorization_denied")}
