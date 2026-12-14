/** AIProvider: the one seam between the deterministic engines and any language model. A provider may only rephrase; facts always come from the engines. */
import type { CopilotResponse } from "../copilotResponse";
import type { ConversationLanguage } from "../conversationContext";
import { rephraseWithGateway, rephraseWithGatewayStream, type StreamRephraseOptions } from "../copilot/copilotGateway";
import type { StreamedRephrase } from "../copilot/streamGateway";
import type { GatewayTurn } from "../copilot/gatewayPrompt";

export type ProviderId = "rule-based" | "gemini" | "openai" | "anthropic" | "local";
export interface AIProvider {
  id: ProviderId;
  label: string;
  /** Free tier only. Stubs are not selectable until a free, reviewed integration exists. */
  available: boolean;
  /** Returns reworded text, or null to keep the deterministic answer. Never throws. */
  rephrase(question: string, language: ConversationLanguage, response: CopilotResponse, timeoutMs?: number, context?: GatewayTurn[]): Promise<string | null>;
  /** Streaming variant (optional): progressive chunks via onChunk; result carries server-tool facts accepted as number sources. Never throws. */
  rephraseStream?(question: string, language: ConversationLanguage, response: CopilotResponse, options?: StreamRephraseOptions): Promise<StreamedRephrase | null>;
}

export const ruleBasedProvider: AIProvider = { id: "rule-based", label: "Rules only", available: true, rephrase: async () => null };
export const geminiProvider: AIProvider = {
  id: "gemini", label: "Gemini (free tier)", available: true,
  rephrase: (question, language, response, timeoutMs, context) => rephraseWithGateway(question, language, response, timeoutMs, context),
  rephraseStream: (question, language, response, options) => rephraseWithGatewayStream(question, language, response, options),
};
const stub = (id: ProviderId, label: string): AIProvider => ({ id, label, available: false, rephrase: async () => null });
export const PROVIDERS: Record<ProviderId, AIProvider> = {
  "rule-based": ruleBasedProvider, gemini: geminiProvider,
  openai: stub("openai", "OpenAI (not connected)"), anthropic: stub("anthropic", "Anthropic (not connected)"), local: stub("local", "On-device model (not connected)"),
};
export const DEFAULT_PROVIDER: ProviderId = "gemini";
/** Unknown or unavailable ids fall back to rules-only, never to another vendor. */
export function getProvider(id: string | null | undefined): AIProvider {
  const p = id ? PROVIDERS[id as ProviderId] : undefined;
  return p?.available ? p : id === undefined || id === null ? PROVIDERS[DEFAULT_PROVIDER] : ruleBasedProvider;
}

import { verifyNumbers } from "../intelligence/verificationEngine";
/** Second line of defence after the server check: a reworded answer is accepted only when every number in it already appears in the deterministic answer, its facts or the question. */
export function acceptRephrase(rephrased: string | null, question: string, response: CopilotResponse, extraSources: string[] = []): string | null {
  if (!rephrased) return null;
  const { ok } = verifyNumbers(rephrased, [response.text, JSON.stringify(response), question, ...extraSources]);
  return ok ? rephrased : null;
}

/** The UI sees only the final, checked result. Conversation history guides phrasing, not current facts. */
export async function resolveVerifiedRephrase(provider: AIProvider, question: string, language: ConversationLanguage, response: CopilotResponse, timeoutMs: number, options: Pick<StreamRephraseOptions, "botId" | "context"> = {}): Promise<string | null> {
  try {
    if (!provider.rephraseStream) return acceptRephrase(await provider.rephrase(question, language, response, timeoutMs, options.context), question, response);
    const result = await provider.rephraseStream(question, language, response, { ...options, timeoutMs: timeoutMs + 7_000 });
    return result?.ok ? acceptRephrase(result.text, question, response, result.acceptedFacts) : null;
  } catch { return null; }
}
