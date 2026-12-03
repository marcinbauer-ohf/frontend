import "@home-assistant/webawesome/dist/components/divider/divider";
import { mdiChevronDown, mdiCog } from "@mdi/js";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import { consume } from "../common/decorators/consume";
import { storage } from "../common/decorators/storage";
import { navigate } from "../common/navigate";
import { ASSISTANT_MODEL_KEY } from "../data/assistant_mock";
import { assistantModels } from "../data/assistant_status";
import { manifestsContext } from "../data/context";
import type { DomainManifestLookup } from "../data/integration";
import { domainToName } from "../data/integration";
import type { HomeAssistant } from "../types";
import "./ha-button";
import "./ha-dropdown";
import type { HaDropdownSelectEvent } from "./ha-dropdown";
import "./ha-dropdown-item";
import "./ha-svg-icon";

const MANAGE_MODELS = "__manage_models";

/**
 * A small chip in the chat composer to switch the Assist agent's model, the
 * same home-wide choice as in Settings › AI.
 */
@customElement("ha-assistant-model-chip")
export class HaAssistantModelChip extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @storage({ key: ASSISTANT_MODEL_KEY, state: true, subscribe: true })
  private _model?: string;

  @state()
  @consume({ context: manifestsContext, subscribe: true })
  private _manifests?: DomainManifestLookup;

  protected render() {
    const models = assistantModels(
      this.hass.states,
      this.hass.entities,
      this._manifests
    );
    const current = models.find((m) => m.id === this._model);
    return html`
      <ha-dropdown placement="top-start" @wa-select=${this._select}>
        <ha-button
          slot="trigger"
          size="s"
          appearance="plain"
          variant="neutral"
          .title=${this.hass.localize("ui.panel.config.ai.assistant.ai_header")}
        >
          ${
            current?.name ??
            this.hass.localize("ui.dialogs.voice_command.no_model")
          }
          <ha-svg-icon slot="end" .path=${mdiChevronDown}></ha-svg-icon>
        </ha-button>
        ${models.map(
          (m) => html`
            <ha-dropdown-item .value=${m.id} .selected=${m.id === this._model}>
              <div class="content">
                ${m.name}
                <div class="secondary">
                  ${domainToName(
                    this.hass.localize,
                    m.domain,
                    this._manifests?.[m.domain]
                  )}
                </div>
              </div>
            </ha-dropdown-item>
          `
        )}
        ${
          this.hass.user?.is_admin
            ? html`<wa-divider></wa-divider>
                <ha-dropdown-item .value=${MANAGE_MODELS}>
                  <ha-svg-icon slot="icon" .path=${mdiCog}></ha-svg-icon>
                  ${this.hass.localize("ui.dialogs.voice_command.manage_models")}
                </ha-dropdown-item>`
            : nothing
        }
      </ha-dropdown>
    `;
  }

  private _select(ev: HaDropdownSelectEvent) {
    const value = ev.detail.item.value;
    if (value === MANAGE_MODELS) {
      // Closes the chat window too, when the chip is in it.
      navigate("/config/ai");
      return;
    }
    this._model = value;
  }

  static styles = css`
    .content {
      display: flex;
      flex-direction: column;
      gap: var(--ha-space-1);
    }
    .secondary {
      font-size: var(--ha-font-size-s);
      color: var(--ha-color-text-secondary);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-assistant-model-chip": HaAssistantModelChip;
  }
}
