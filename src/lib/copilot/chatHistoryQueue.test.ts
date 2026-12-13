import { beforeEach, expect, it, vi } from 'vitest';
import { ChatHistoryQueue } from './chatHistoryQueue';
import { createConversation, saveMessage } from './chatHistory';

vi.mock('./chatHistory', () => ({ createConversation: vi.fn(), saveMessage: vi.fn() }));
const user = { role: 'user', text: 'question' } as const;
const reply = { role: 'copilot', text: 'reply' } as const;
const create = vi.mocked(createConversation);
const save = vi.mocked(saveMessage);

beforeEach(() => { vi.resetAllMocks(); create.mockResolvedValue('thread'); save.mockResolvedValue(); });

it('shares slow creation and saves overlapping batches in order', async () => {
  let release!: (id: string) => void;
  create.mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
  const queue = new ChatHistoryQueue();
  const first = queue.append([user], () => true);
  const second = queue.append([reply], () => true);
  await Promise.resolve();
  expect(create).toHaveBeenCalledTimes(1);
  expect(save).not.toHaveBeenCalled();
  release('thread');
  await Promise.all([first, second, queue.flush()]);
  expect(create).toHaveBeenCalledTimes(1);
  expect(save.mock.calls).toEqual([['thread', user], ['thread', reply]]);
});

it('stops old-account work before saving when delayed creation finishes', async () => {
  let current = true;
  create.mockImplementationOnce(async () => { current = false; return 'old'; });
  const old = new ChatHistoryQueue();
  await Promise.all([old.append([user], () => current), old.append([reply], () => current)]);
  expect(save).not.toHaveBeenCalled();
  const next = new ChatHistoryQueue('existing');
  await next.append([user], () => true);
  expect(save).toHaveBeenCalledWith('existing', user);
});

it('allows another turn after a failed write', async () => {
  const queue = new ChatHistoryQueue('thread');
  save.mockRejectedValueOnce(new Error('temporary'));
  await expect(queue.append([user], () => true)).rejects.toThrow('temporary');
  await expect(queue.append([reply], () => true)).resolves.toBeUndefined();
  expect(save).toHaveBeenLastCalledWith('thread', reply);
});
