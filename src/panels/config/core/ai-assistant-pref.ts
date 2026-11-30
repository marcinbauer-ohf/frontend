import {
  mdiAlert,
  mdiCheckCircle,
  mdiMessageStarOutline,
  mdiMinusCircleOutline,
} from "@mdi/js";
import type { PropertyValues } from "lit";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import memoizeOne from "memoize-one";
import { consume } from "../../../common/decorators/consume";
import { storage } from "../../../common/decorators/storage";
import type { HASSDomCurrentTargetEvent } from "../../../common/dom/fire_event";
import "../../../components/ha-card";
import "../../../components/ha-conversation-agent-picker";
import "../../../components/ha-svg-icon";
import "../../../components/ha-switch";
import type { HaSwitch } from "../../../components/ha-switch";
import "../../../components/ha-icon-next";
import "../../../components/item/ha-list-item-base";
import "../../../components/item/ha-list-item-button";
import "../../../components/list/ha-grouped-list";
import "../../../components/list/ha-list-base";
import type {
  AssistantMemory,
  AssistantSkill,
} from "../../../data/assistant_mock";
import {
  ASSISTANT_ENABLED_KEY,
  ASSISTANT_INTRO_SEEN_KEY,
  ASSISTANT_MODEL_KEY,
  ASSISTANT_NAME_KEY,
  SAMPLE_MEMORIES,
  SAMPLE_SKILLS,
} from "../../../data/assistant_mock";
import {
  assistantCloudDomain,
  engineDomain,
} from "../../../data/assistant_status";
import { manifestsContext } from "../../../data/context";
import type { ExposeEntitySettings } from "../../../data/expose";
import {
  getExposeNewEntities,
  setExposeNewEntities,
} from "../../../data/expose";
import type { DomainManifestLookup } from "../../../data/integration";
import { domainToName } from "../../../data/integration";
import { showPromptDialog } from "../../../dialogs/generic/show-dialog-box";
import { showAssistantIntroDialog } from "./show-dialog-assistant-intro";
import { showAssistantBuiltInDialog } from "./show-dialog-assistant-built-in";
import type { HomeAssistant, ValueChangedEvent } from "../../../types";

@customElement("ai-assistant-pref")
export class AIAssistantPref extends LitElement {
  @property({ type: Boolean, reflect: true }) public narrow = false;

  @property({ attribute: false }) public hass!: HomeAssistant;

  // ponytail: the assistant's settings are one browser-only object for now:
  // switch, name, model and instructions. Core will hold them as a single
  // home-wide configuration, separate from the voice pipelines (vision 2.1).
  @storage({ key: ASSISTANT_ENABLED_KEY, state: true, subscribe: true })
  private _enabled = false;

  @storage({ key: ASSISTANT_NAME_KEY, state: true, subscribe: true })
  private _name = "";

  // Set once for the home (vision: "A manner, not a character").
  @storage({ key: "assistant-instructions", state: true, subscribe: true })
  private _instructions = "";

  @property({ attribute: false }) public exposedEntities?: Record<
    string,
    ExposeEntitySettings
  >;

  @storage({ key: "assistant-memories", state: true, subscribe: true })
  private _memories: AssistantMemory[] = SAMPLE_MEMORIES;

  @storage({ key: "assistant-skills", state: true, subscribe: true })
  private _skills: AssistantSkill[] = SAMPLE_SKILLS;

  // The AI switch is on but no model is picked yet. Nothing is picked for
  // you: using a model can cost money, so it is always a choice.
  @state() private _aiPending = false;

  @storage({ key: ASSISTANT_MODEL_KEY, state: true, subscribe: true })
  private _aiModel?: string;

  @storage({ key: ASSISTANT_INTRO_SEEN_KEY, state: true, subscribe: true })
  private _introSeen = false;

  @state() private _exposeNew?: boolean;

  @state()
  @consume({ context: manifestsContext, subscribe: true })
  private _manifests?: DomainManifestLookup;

  private _exposedCount = memoizeOne(
    (exposedEntities: Record<string, ExposeEntitySettings>) =>
      Object.entries(exposedEntities).filter(
        ([entityId, expose]) =>
          expose.conversation && entityId in this.hass.states
      ).length
  );

  protected firstUpdated(changedProps: PropertyValues<this>) {
    super.firstUpdated(changedProps);
    // Introduce the assistant once, not every time this page opens.
    if (!this._enabled && !this._introSeen) {
      this._introSeen = true;
      showAssistantIntroDialog(this, {
        turnOn: () => {
          this._enabled = true;
        },
      });
    }
    getExposeNewEntities(this.hass, "conversation").then((value) => {
      this._exposeNew = value.expose_new;
    });
  }

  protected render() {
    return html`
      <ha-card outlined>
        <h1 class="card-header">
          <span class="header-icon">
            <ha-svg-icon .path=${mdiMessageStarOutline}></ha-svg-icon>
          </span>
          <span class="title-block">
            <span class="title">
              ${this._name || this.hass.localize("ui.panel.config.ai.assistant.header")}
            </span>
            <span class="subtitle">
              ${this.hass.localize(
                "ui.panel.config.voice_assistants.assistants.pipeline.subtitle"
              )}
            </span>
          </span>
          <ha-switch
            class="header-switch"
            aria-label=${this.hass.localize(
              "ui.panel.config.ai.assistant.header"
            )}
            .checked=${this._enabled}
            @change=${this._enabledChanged}
          ></ha-switch>
        </h1>
        ${this._enabled ? this._renderSettings() : this._renderOnboarding()}
      </ha-card>
    `;
  }

  private _renderSettings() {
    const aiOn = this._aiOn();
    return html`
      ${this._renderStatus(aiOn)}
      <h2 class="subheader section" id="capabilities-header">
        ${this.hass.localize("ui.panel.config.ai.assistant.capabilities_header")}
      </h2>
      <ha-list-base class="capabilities" aria-labelledby="capabilities-header">
        ${this._renderName()} ${this._renderCapabilities(aiOn)}
        ${aiOn ? this._renderAiExtras() : nothing}
      </ha-list-base>
      <h2 class="subheader section" id="sharing-header">
        ${this.hass.localize("ui.panel.config.ai.assistant.sharing_header")}
      </h2>
      <ha-list-base class="sharing" aria-labelledby="sharing-header">
        <ha-list-item-base>
          <span slot="headline">
            ${this.hass.localize(
              "ui.panel.config.voice_assistants.assistants.pipeline.expose_new_entities"
            )}
          </span>
          <span slot="supporting-text">
            ${this.hass.localize(
              "ui.panel.config.voice_assistants.assistants.pipeline.expose_new_entities_info"
            )}
          </span>
          <ha-switch
            slot="end"
            .checked=${this._exposeNew}
            .disabled=${this._exposeNew === undefined}
            @change=${this._exposeNewChanged}
          ></ha-switch>
        </ha-list-item-base>
        <ha-list-item-button
          href="/config/voice-assistants/expose?assistants=conversation&historyBack"
        >
          <span slot="headline">
            ${this.hass.localize(
              "ui.panel.config.voice_assistants.assistants.general.accessible_entities"
            )}
          </span>
          <span slot="supporting-text">
            ${this.hass.localize(
              "ui.panel.config.voice_assistants.assistants.general.accessible_entities_count",
              {
                number: this.exposedEntities
                  ? this._exposedCount(this.exposedEntities)
                  : 0,
              }
            )}
          </span>
          <ha-icon-next slot="end"></ha-icon-next>
        </ha-list-item-button>
        <ha-list-item-button href="/config/ai/permissions">
          <span slot="headline">
            ${this.hass.localize(
              "ui.panel.config.ai.assistant.permissions.header"
            )}
          </span>
          <span slot="supporting-text">
            ${this.hass.localize(
              "ui.panel.config.ai.assistant.permissions.description"
            )}
          </span>
          <ha-icon-next slot="end"></ha-icon-next>
        </ha-list-item-button>
      </ha-list-base>
    `;
  }

  // A checklist to scan: what the assistant can do, and whether anything
  // leaves the house.
  private _renderStatus(aiOn: boolean) {
    const localize = this.hass.localize;
    const name = (domain: string) =>
      domainToName(localize, domain, this._manifests?.[domain]);
    const model = aiOn ? this._aiModel : undefined;
    const cloud = assistantCloudDomain(
      model,
      this.hass.entities,
      this._manifests
    );
    const exposed = this.exposedEntities
      ? this._exposedCount(this.exposedEntities)
      : 0;
    // [checked, label, value, warn]: warn marks a "no" that deserves a
    // warning, not just a minus.
    const items: [boolean, string, string, boolean?][] = [
      [
        !cloud,
        localize("ui.panel.config.ai.assistant.status.privacy_header"),
        localize(
          cloud
            ? "ui.panel.config.ai.assistant.status.privacy_online"
            : "ui.panel.config.ai.assistant.status.privacy_local"
        ),
        true,
      ],
      [
        !!model,
        localize("ui.panel.config.ai.assistant.ai_header"),
        !aiOn
          ? localize("ui.panel.config.ai.assistant.status.off")
          : model
            ? name(engineDomain(this.hass.entities, model))
            : localize("ui.panel.config.ai.assistant.status.no_model"),
      ],
      [
        aiOn && this._memories.length > 0,
        localize("ui.panel.config.ai.assistant.memory_header"),
        aiOn
          ? localize("ui.panel.config.ai.assistant.status.memory_count", {
              count: this._memories.length,
            })
          : localize("ui.panel.config.ai.assistant.status.off"),
      ],
      [
        exposed > 0,
        localize(
          "ui.panel.config.voice_assistants.assistants.general.accessible_entities"
        ),
        localize(
          "ui.panel.config.voice_assistants.assistants.general.accessible_entities_count",
          { number: exposed }
        ),
      ],
    ];
    return html`
      <ha-grouped-list class="status">
        ${items.map(
          ([yes, label, value, warn]) => html`
            <ha-list-item-base>
              <ha-svg-icon
                slot="start"
                class=${yes ? "yes" : warn ? "warn" : "no"}
                .path=${
                  yes ? mdiCheckCircle : warn ? mdiAlert : mdiMinusCircleOutline
                }
              ></ha-svg-icon>
              <span slot="headline">${label}</span>
              <span slot="end" class="value">${value}</span>
            </ha-list-item-base>
          `
        )}
      </ha-grouped-list>
    `;
  }

  private _showBuiltIn() {
    showAssistantBuiltInDialog(this);
  }

  private _aiOn(): boolean {
    return this._aiPending || !!this._aiModel;
  }

  private _renderName() {
    return html`
      <ha-list-item-button @click=${this._editName}>
        <span slot="headline">
          ${this.hass.localize("ui.panel.config.ai.assistant.name_header")}
        </span>
        <span slot="supporting-text">
          ${this._name || this.hass.localize("ui.panel.config.ai.assistant.header")}
        </span>
        <ha-icon-next slot="end"></ha-icon-next>
      </ha-list-item-button>
    `;
  }

  // ponytail: the model is a conversation agent because that is what the chat
  // can send to today. Core plans to let people pick the AI integration's
  // config entry directly, without creating an entity per model.
  private _renderCapabilities(aiOn: boolean) {
    return html`
      <ha-list-item-button @click=${this._showBuiltIn}>
        <span slot="headline">
          ${this.hass.localize("ui.panel.config.ai.assistant.built_in_header")}
        </span>
        <span slot="supporting-text">
          ${this.hass.localize(
            "ui.panel.config.ai.assistant.built_in_description"
          )}
        </span>
        <ha-icon-next slot="end"></ha-icon-next>
      </ha-list-item-button>
      <ha-list-item-base>
        <span slot="headline">
          ${this.hass.localize("ui.panel.config.ai.assistant.ai_header")}
        </span>
        <span slot="supporting-text">
          ${this.hass.localize("ui.panel.config.ai.assistant.ai_description")}
        </span>
        <ha-switch
          slot="end"
          .checked=${aiOn}
          @change=${this._aiChanged}
        ></ha-switch>
      </ha-list-item-base>
      ${
        aiOn
          ? html`<ha-list-item-base class="ai-child picker-row" style="--i: 0">
              <span slot="headline">
                ${this.hass.localize("ui.panel.config.ai.assistant.model_header")}
              </span>
              <span slot="supporting-text">
                ${this.hass.localize(
                  "ui.panel.config.ai.assistant.model_description"
                )}
              </span>
              <div slot="end" class="picker">
                <ha-conversation-agent-picker
                  .hass=${this.hass}
                  .value=${this._aiModel}
                  .language=${this.hass.config.language}
                  exclude-built-in
                  required
                  @value-changed=${this._modelChanged}
                ></ha-conversation-agent-picker>
              </div>
            </ha-list-item-base>`
          : nothing
      }
    `;
  }

  private _renderAiExtras() {
    return html`
      <ha-list-item-button
        class="ai-child"
        style="--i: 1"
        @click=${this._editInstructions}
      >
        <span slot="headline">
          ${this.hass.localize("ui.panel.config.ai.assistant.personality_header")}
        </span>
        <span slot="supporting-text" class="clamp">
          ${
            this._instructions ||
            this.hass.localize(
              "ui.panel.config.ai.assistant.personality_default"
            )
          }
        </span>
        <ha-icon-next slot="end"></ha-icon-next>
      </ha-list-item-button>
      <ha-list-item-button
        class="ai-child"
        style="--i: 2"
        href="/config/ai/memory"
      >
        <span slot="headline">
          ${this.hass.localize("ui.panel.config.ai.assistant.memory_header")}
        </span>
        <span slot="supporting-text">
          ${this.hass.localize(
            "ui.panel.config.ai.assistant.memory_description",
            { count: this._memories.length }
          )}
        </span>
        <ha-icon-next slot="end"></ha-icon-next>
      </ha-list-item-button>
      <ha-list-item-button
        class="ai-child"
        style="--i: 3"
        href="/config/ai/skills"
      >
        <span slot="headline">
          ${this.hass.localize("ui.panel.config.ai.assistant.skills_header")}
        </span>
        <span slot="supporting-text">
          ${this.hass.localize(
            "ui.panel.config.ai.assistant.skills_description",
            { count: this._skills.length }
          )}
        </span>
        <ha-icon-next slot="end"></ha-icon-next>
      </ha-list-item-button>
    `;
  }

  private _renderOnboarding() {
    return html`
      <div class="card-content">
        <p>${this.hass.localize("ui.panel.config.ai.assistant.about")}</p>
      </div>
    `;
  }

  private async _editInstructions() {
    const instructions = await showPromptDialog(this, {
      title: this.hass.localize(
        "ui.panel.config.ai.assistant.personality_header"
      ),
      text: this.hass.localize(
        "ui.panel.config.ai.assistant.personality_dialog_text"
      ),
      inputLabel: this.hass.localize(
        "ui.panel.config.ai.assistant.personality_input"
      ),
      placeholder: this.hass.localize(
        "ui.panel.config.ai.assistant.personality_placeholder"
      ),
      defaultValue: this._instructions,
      confirmText: this.hass.localize("ui.common.save"),
      multiline: true,
    });
    if (instructions !== null) {
      this._instructions = instructions.trim();
    }
  }

  private async _exposeNewChanged(ev: HASSDomCurrentTargetEvent<HaSwitch>) {
    const toggle = ev.currentTarget;
    try {
      await setExposeNewEntities(this.hass, "conversation", toggle.checked);
      this._exposeNew = toggle.checked;
    } catch (_err: unknown) {
      toggle.checked = !toggle.checked;
    }
  }

  private _enabledChanged(ev: HASSDomCurrentTargetEvent<HaSwitch>) {
    this._enabled = ev.currentTarget.checked;
  }

  private _aiChanged(ev: HASSDomCurrentTargetEvent<HaSwitch>) {
    if (ev.currentTarget.checked) {
      // Wait for a model to be picked.
      this._aiPending = true;
      return;
    }
    this._aiPending = false;
    this._aiModel = undefined;
  }

  private _modelChanged(ev: ValueChangedEvent<string | undefined>) {
    const engine = ev.detail.value;
    if (!engine) {
      return;
    }
    this._aiModel = engine;
    this._aiPending = false;
  }

  private async _editName() {
    const name = await showPromptDialog(this, {
      title: this.hass.localize("ui.panel.config.ai.assistant.name_header"),
      text: this.hass.localize("ui.panel.config.ai.assistant.name_dialog_text"),
      inputLabel: this.hass.localize(
        "ui.panel.config.ai.assistant.name_header"
      ),
      placeholder: this.hass.localize("ui.panel.config.ai.assistant.header"),
      defaultValue: this._name,
      confirmText: this.hass.localize("ui.common.save"),
    });
    if (name !== null) {
      this._name = name.trim();
    }
  }

  static styles = css`
    :host {
      container-type: inline-size;
    }
    .card-content p {
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-m);
      line-height: var(--ha-line-height-normal);
    }
    .card-header {
      display: flex;
      align-items: center;
    }
    .title-block {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .title {
      line-height: var(--ha-line-height-condensed);
    }
    .subtitle {
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-m);
      font-weight: var(--ha-font-weight-normal);
      line-height: var(--ha-line-height-condensed);
    }
    .header-icon {
      display: flex;
      color: var(--ha-color-primary-60, var(--primary-color));
      margin-inline-end: var(--ha-space-4);
    }
    .header-icon ha-svg-icon {
      --mdc-icon-size: 28px;
    }
    ha-list-base {
      --ha-row-item-padding-inline: var(--ha-space-4);
    }
    /* Sections: capabilities, voice, sharing. Whitespace separates them
       (no divider), and each heading sits close to its own rows. */
    .subheader.section {
      margin-top: var(--ha-space-6);
    }
    .subheader {
      margin: 0;
      padding: var(--ha-space-2) var(--ha-space-4) var(--ha-space-1);
      font-size: var(--ha-font-size-m);
      font-weight: var(--ha-font-weight-medium);
      line-height: var(--ha-line-height-condensed);
      color: var(--secondary-text-color);
    }
    .status {
      margin: 0 var(--ha-space-4);
    }
    .status ha-svg-icon.yes {
      color: var(--ha-color-on-success-normal, var(--success-color));
    }
    .status ha-svg-icon.warn {
      color: var(--ha-color-on-warning-normal, var(--warning-color));
    }
    .status ha-svg-icon.no {
      color: var(--secondary-text-color);
    }
    .status .value {
      color: var(--secondary-text-color);
      text-align: end;
    }
    .sharing {
      padding-bottom: var(--ha-space-2);
    }
    ha-list-base > * + * {
      border-top: var(--ha-border-width-sm) solid var(--divider-color);
    }
    /* Rows that belong to the AI model switch read as part of it. */
    .capabilities > .ai-child {
      border-top: none;
      animation: ai-child-in 200ms ease-out both;
      animation-delay: calc(var(--i, 0) * 40ms);
    }
    @keyframes ai-child-in {
      from {
        opacity: 0;
        transform: translateY(calc(-1 * var(--ha-space-2)));
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .capabilities > .ai-child {
        animation: none;
      }
    }
    .picker-row::part(end) {
      flex: 0 1 50%;
      min-width: 0;
    }
    :host([narrow]) .picker-row::part(base) {
      flex-wrap: wrap;
    }
    :host([narrow]) .picker-row::part(end) {
      flex-basis: 100%;
    }
    .picker {
      display: flex;
      align-items: center;
      gap: var(--ha-space-2);
      width: 100%;
    }
    .picker ha-conversation-agent-picker {
      flex: 1;
      min-width: 0;
    }
    .clamp {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .header-switch {
      margin-inline-start: auto;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "ai-assistant-pref": AIAssistantPref;
  }
}
