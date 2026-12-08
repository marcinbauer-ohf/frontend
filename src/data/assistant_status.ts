import { computeStateName } from "../common/entity/compute_state_name";
import type { LocalizeFunc } from "../common/translations/localize";
import type { HomeAssistant } from "../types";
import type { AssistantModel } from "./assistant_mock";
import { MOCK_ASSISTANT_MODELS, MOCK_MODEL_NAMES } from "./assistant_mock";
import type { DomainManifestLookup, IntegrationManifest } from "./integration";
import { domainToName } from "./integration";

export const HOME_ASSISTANT_AGENT = "conversation.home_assistant";

// Core still calls the cloud integration "Home Assistant Cloud"; it was
// renamed to Home Assistant Link.
export const modelServiceName = (
  localize: LocalizeFunc,
  domain: string,
  manifest?: IntegrationManifest
): string =>
  domain === "cloud"
    ? "Home Assistant Link"
    : domainToName(localize, domain, manifest);

export const engineDomain = (
  entities: HomeAssistant["entities"],
  engine: string
): string =>
  entities[engine]?.platform ??
  MOCK_ASSISTANT_MODELS.find((m) => m.id === engine)?.domain ??
  engine;

/**
 * The integration domain of the assistant's model when it sends requests to a
 * service on the internet, going by the integration's declared IoT class.
 * Integrations that don't declare one count as local.
 */
export const assistantCloudDomain = (
  engine: string | undefined,
  entities: HomeAssistant["entities"],
  manifests: DomainManifestLookup | undefined
): string | undefined => {
  if (!engine || engine === HOME_ASSISTANT_AGENT) {
    return undefined;
  }
  const mock = MOCK_ASSISTANT_MODELS.find((m) => m.id === engine);
  if (mock) {
    return mock.cloud ? mock.domain : undefined;
  }
  const domain = engineDomain(entities, engine);
  return manifests?.[domain]?.iot_class?.startsWith("cloud")
    ? domain
    : undefined;
};

// ponytail: the AI conversation agents stand in for models until core lists
// the AI integrations' models; mocks fill in when there are none.
export const assistantModels = (
  states: HomeAssistant["states"],
  entities: HomeAssistant["entities"],
  manifests: DomainManifestLookup | undefined
): AssistantModel[] => {
  const seen: Record<string, number> = {};
  const models = Object.keys(states)
    .filter(
      (id) => id.startsWith("conversation.") && id !== HOME_ASSISTANT_AGENT
    )
    .map((id) => {
      const domain = engineDomain(entities, id);
      const index = (seen[domain] = (seen[domain] ?? -1) + 1);
      return {
        id,
        name: MOCK_MODEL_NAMES[domain]?.[index] ?? computeStateName(states[id]),
        domain,
        cloud: !!assistantCloudDomain(id, entities, manifests),
      };
    });
  return models.length ? models : MOCK_ASSISTANT_MODELS;
};
