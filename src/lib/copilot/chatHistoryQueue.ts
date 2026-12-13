import { createConversation, saveMessage, type StoredMessage } from './chatHistory';

/** All writes for a single thread share its creation and are performed in message order. */
export class ChatHistoryQueue {
  private pending: Promise<void> = Promise.resolve();
  constructor(public id: string | null = null) {}

  append(messages: readonly StoredMessage[], isCurrentAccount: () => boolean): Promise<void> {
    if (!messages.length) return this.pending;
    const result = this.pending.then(async () => {
      if (!isCurrentAccount()) return;
      this.id ??= await createConversation(messages[0].text);
      for (const message of messages) {
        if (!isCurrentAccount()) break;
        await saveMessage(this.id, message);
      }
    });
    // A failed write must not permanently block later turns.
    this.pending = result.catch(() => {});
    return result;
  }

  flush(): Promise<void> { return this.pending; }
}
