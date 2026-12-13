import { PATH_TOPICS } from "./learningPath";

export type LearningLevel = "foundation" | "builder" | "advanced";
export type LearningGoal = "confidence" | "portfolio" | "analysis";
export type JourneyStepId = "lesson" | "practice" | "simulation" | "reflection";

export interface LearningDiagnostic {
  level: LearningLevel;
  goal: LearningGoal;
  minutesPerWeek: 30 | 60 | 120;
  /** Topics the learner ticked as already clear (drives the recommended path). Absent on older saves. */
  knownTopics?: string[];
  completedAt: string;
}

export interface LearningJourneyState {
  diagnostic: LearningDiagnostic | null;
  completedSteps: JourneyStepId[];
  reflection: string;
  updatedAt: string;
}

export const LEARNING_JOURNEY_KEY = "invested_learning_journey_v1";

export const EMPTY_LEARNING_JOURNEY: LearningJourneyState = {
  diagnostic: null,
  completedSteps: [],
  reflection: "",
  updatedAt: "",
};

const JOURNEY_STEPS: readonly JourneyStepId[] = ["lesson", "practice", "simulation", "reflection"];
const isStep = (value: unknown): value is JourneyStepId => JOURNEY_STEPS.some((step) => step === value);
const topicIds = new Set(PATH_TOPICS.map((topic) => String(topic.id)));

function normalizeDiagnostic(raw: unknown): LearningDiagnostic | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<LearningDiagnostic>;
  const { level, goal, minutesPerWeek, completedAt } = value;
  if ((level !== "foundation" && level !== "builder" && level !== "advanced") ||
      (goal !== "confidence" && goal !== "portfolio" && goal !== "analysis") ||
      (minutesPerWeek !== 30 && minutesPerWeek !== 60 && minutesPerWeek !== 120) ||
      typeof completedAt !== "string" || !Number.isFinite(Date.parse(completedAt))) return null;
  return { level, goal, minutesPerWeek, completedAt, knownTopics: Array.isArray(value.knownTopics) ? [...new Set(value.knownTopics.filter((topic) => typeof topic === "string" && topicIds.has(topic)))] : [] };
}

export function readLearningJourney(): LearningJourneyState {
  if (typeof window === "undefined") return EMPTY_LEARNING_JOURNEY;
  try {
    const raw = window.localStorage.getItem(LEARNING_JOURNEY_KEY);
    if (!raw) return EMPTY_LEARNING_JOURNEY;
    const value = JSON.parse(raw) as Partial<LearningJourneyState> | null;
    if (!value || typeof value !== "object") return EMPTY_LEARNING_JOURNEY;
    const diagnostic = normalizeDiagnostic(value.diagnostic);
    return {
      diagnostic,
      completedSteps: diagnostic && Array.isArray(value.completedSteps) ? [...new Set(value.completedSteps.filter(isStep))] : [],
      reflection: typeof value.reflection === "string" ? value.reflection.slice(0, 1000) : "",
      updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : "",
    };
  } catch { return EMPTY_LEARNING_JOURNEY; }
}

export function saveLearningJourney(state: LearningJourneyState): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(LEARNING_JOURNEY_KEY, JSON.stringify({
      ...state,
      completedSteps: [...new Set(state.completedSteps.filter(isStep))],
      reflection: state.reflection.slice(0, 1000),
      updatedAt: new Date().toISOString(),
    }));
    return true;
  } catch { return false; }
}

export function journeyProgress(state: LearningJourneyState): number {
  if (!state.diagnostic) return 0;
  return Math.round((1 + new Set(state.completedSteps.filter(isStep)).size) / 5 * 100);
}

export function nextJourneyStep(state: LearningJourneyState): JourneyStepId | "diagnostic" | "complete" {
  if (!state.diagnostic) return "diagnostic";
  return JOURNEY_STEPS
    .find((step) => !state.completedSteps.includes(step)) ?? "complete";
}
