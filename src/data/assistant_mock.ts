import {
  mdiBookOpenVariantOutline,
  mdiChatQuestionOutline,
  mdiFormatListChecks,
  mdiHistory,
  mdiLightbulbOnOutline,
} from "@mdi/js";
// ponytail: browser-only stand-ins for the assistant's memory and skills.
// Core has neither yet; replace with its API once it does. The seed entries
// are sample data so the pages have something to show.

export interface AssistantMemory {
  id: string;
  text: string;
  created: number;
}

export interface AssistantSkill {
  id: string;
  name: string;
  description: string;
  instructions: string;
}

const DAY = 24 * 60 * 60 * 1000;

export const SAMPLE_MEMORIES: AssistantMemory[] = [
  {
    id: "m1",
    text: "The porch light should stay on until everyone is home.",
    created: Date.now() - 2 * DAY,
  },
  {
    id: "m2",
    text: '"The reading light" means the floor lamp in the living room.',
    created: Date.now() - 9 * DAY,
  },
  {
    id: "m3",
    text: "Nobody is home on weekdays between 8:30 and 17:00.",
    created: Date.now() - 21 * DAY,
  },
];

export const SAMPLE_SKILLS: AssistantSkill[] = [
  {
    id: "s1",
    name: "Morning briefing",
    description:
      "Use when someone asks how their day looks or says good morning.",
    instructions:
      "Give the weather for today, the first calendar event, and anything left open or unlocked overnight. Keep it under four sentences.",
  },
];

const readStored = <T>(key: string): T | undefined => {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? undefined : (JSON.parse(value) as T);
  } catch (_err: unknown) {
    return undefined;
  }
};

// Written by the Assistant card's switch through @storage. Off until someone
// turns it on (vision 2.1).
export const ASSISTANT_ENABLED_KEY = "assistant-enabled";

export const isAssistantEnabled = (): boolean =>
  readStored<boolean>(ASSISTANT_ENABLED_KEY) === true;

// ponytail: the assistant's own model, one for the whole home and separate
// from the voice pipelines. Browser-only until core has the setting; it holds
// a conversation agent id because that is what the chat can send to today.
export const ASSISTANT_MODEL_KEY = "assistant-ai-model";

export const getAssistantModel = (): string | undefined =>
  readStored<string>(ASSISTANT_MODEL_KEY) || undefined;

// ponytail: stand-in models for the dropdown when this home has no AI
// conversation agents yet. Core will list the AI integrations' models itself;
// remove these once it does.
export interface AssistantModel {
  id: string;
  name: string;
  domain: string;
  cloud: boolean;
}

export const MOCK_ASSISTANT_MODELS: AssistantModel[] = [
  {
    id: "mock.claude_sonnet",
    name: "Claude Sonnet 4.5",
    domain: "anthropic",
    cloud: true,
  },
  {
    id: "mock.claude_haiku",
    name: "Claude Haiku 4.5",
    domain: "anthropic",
    cloud: true,
  },
  { id: "mock.gpt", name: "GPT-5", domain: "openai_conversation", cloud: true },
  { id: "mock.llama", name: "Llama 3.2", domain: "ollama", cloud: false },
];

// ponytail: made-up model names for the real AI agents, by integration and
// in order, because core doesn't send an agent's model to the frontend yet.
export const MOCK_MODEL_NAMES: Record<string, string[]> = {
  anthropic: ["Claude Sonnet 4.5", "Claude Haiku 4.5"],
  openai_conversation: ["GPT-5", "GPT-5 mini"],
  google_generative_ai_conversation: ["Gemini 2.5 Flash", "Gemini 2.5 Pro"],
  ollama: ["Llama 3.2", "Qwen 3"],
  cloud: ["Link AI"],
};

// Per-model settings from the model's cog, keyed by model id.
export const ASSISTANT_MODEL_SETTINGS_KEY = "assistant-model-settings";

// What people call the assistant. Empty means the default name.
export const ASSISTANT_NAME_KEY = "assistant-name";

// "Set up Assist agent" in the chat asks the settings card to flash, so people
// see what to turn on. The flag waits for the card when the page still has to
// load; the event reaches a card that is already showing.
export const ASSISTANT_HIGHLIGHT_EVENT = "assistant-highlight";

let highlightPending = false;

export const requestAssistantHighlight = () => {
  highlightPending = true;
  window.dispatchEvent(new Event(ASSISTANT_HIGHLIGHT_EVENT));
};

export const takeAssistantHighlight = (): boolean => {
  const pending = highlightPending;
  highlightPending = false;
  return pending;
};

// The intro dialog shows once in this browser, not on every visit.
export const ASSISTANT_INTRO_SEEN_KEY = "assistant-intro-seen";

// ponytail: AI suggestions switch, browser-only because core has no `enabled`
// preference yet. Off by default (vision 2.1).
export const AI_SUGGESTIONS_ENABLED_KEY = "ai-suggestions-enabled";

export const isAISuggestionsEnabled = (): boolean =>
  readStored<boolean>(AI_SUGGESTIONS_ENABLED_KEY) === true;

// How much of the assistant a person may use. Admins always have "full".
export type AssistantAccess = "off" | "built_in" | "full";

export const ASSISTANT_ACCESS_KEY = "assistant-access";

// What the assistant can do, for the introductions in settings and in the
// chat panel. Everything goes through the AI model the person picks; only
// Voice works without one, through Home Assistant's own sentence matching.
export const ASSISTANT_INTRO_ITEMS = [
  { key: "control", icon: mdiLightbulbOnOutline },
  { key: "ask", icon: mdiChatQuestionOutline },
  { key: "lists", icon: mdiFormatListChecks },
  { key: "explain", icon: mdiHistory },
  { key: "help", icon: mdiBookOpenVariantOutline },
] as const;
