import type { HomeAssistant } from "../types";
import type { DomainManifestLookup } from "./integration";

export const HOME_ASSISTANT_AGENT = "conversation.home_assistant";

export const engineDomain = (
  entities: HomeAssistant["entities"],
  engine: string
): string => entities[engine]?.platform ?? engine;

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
  const domain = engineDomain(entities, engine);
  return manifests?.[domain]?.iot_class?.startsWith("cloud")
    ? domain
    : undefined;
};
