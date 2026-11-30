import { fireEvent } from "../../common/dom/fire_event";
import { isAssistantEnabled } from "../../data/assistant_mock";
import type { HomeAssistant } from "../../types";

const loadVoiceCommandDialog = () => import("./ha-voice-command-dialog");

export const VOICE_COMMAND_DIALOG_TAG = "ha-voice-command-dialog";

export interface VoiceCommandDialogParams {
  pipeline_id: "last_used" | "preferred" | string;
  start_listening?: boolean;
  prompt?: string;
  submit?: boolean;
}

// A concrete pipeline id means a voice pipeline's own chat, which works
// whether or not the assistant is on.
export const isPipelineChat = (pipelineId: string): boolean =>
  pipelineId !== "last_used" && pipelineId !== "preferred";

export const showVoiceCommandDialog = (
  element: HTMLElement,
  hass: HomeAssistant,
  dialogParams: VoiceCommandDialogParams
): void => {
  if (!isAssistantEnabled() && !isPipelineChat(dialogParams.pipeline_id)) {
    return;
  }
  if (hass.auth.external?.config.hasAssist) {
    hass.auth.external!.fireMessage({
      type: "assist/show",
      payload: {
        pipeline_id: dialogParams.pipeline_id,
        // Start listening by default for app
        start_listening: dialogParams.start_listening ?? true,
      },
    });
    return;
  }
  fireEvent(element, "show-dialog", {
    dialogTag: VOICE_COMMAND_DIALOG_TAG,
    dialogImport: loadVoiceCommandDialog,
    dialogParams: {
      pipeline_id: dialogParams.pipeline_id,
      // Don't start listening by default for web
      start_listening: dialogParams.start_listening ?? false,
      prompt: dialogParams.prompt,
      submit: dialogParams.submit ?? false,
    },
  });
};
