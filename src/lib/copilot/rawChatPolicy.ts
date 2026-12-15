/** Temporary fail-closed policy: raw chat/history must not leave this rephrase surface.
 * A reviewed, public-input-only replacement must be a deliberate code change.
 */
export function maySendRawChatForRephrase(): boolean {
  return false;
}
