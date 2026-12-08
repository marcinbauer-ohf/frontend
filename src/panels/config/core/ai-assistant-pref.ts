import { mdiCog, mdiPlus } from "@mdi/js";
import type { PropertyValues } from "lit";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, query, state } from "lit/decorators";
import { consume } from "../../../common/decorators/consume";
import { storage } from "../../../common/decorators/storage";
import { highlightElement } from "../../../common/dom/highlight-element";
import type { HASSDomCurrentTargetEvent } from "../../../common/dom/fire_event";
import "../../../components/ha-card";
import "../../../components/ha-icon-button";
import "../../../components/ha-select";
import type {
  HaSelectOption,
  HaSelectSelectEvent,
} from "../../../components/ha-select";
import "../../../components/ha-svg-icon";
import "../../../components/ha-switch";
import type { HaSwitch } from "../../../components/ha-switch";
import "../../../components/ha-icon-next";
import "../../../components/item/ha-list-item-base";
import "../../../components/item/ha-list-item-button";
import "../../../components/list/ha-list-base";
import type {
  AssistantMemory,
  AssistantModel,
  AssistantSkill,
} from "../../../data/assistant_mock";
import {
  ASSISTANT_ENABLED_KEY,
  ASSISTANT_HIGHLIGHT_EVENT,
  ASSISTANT_INTRO_SEEN_KEY,
  ASSISTANT_MODEL_KEY,
  ASSISTANT_MODEL_SETTINGS_KEY,
  SAMPLE_MEMORIES,
  SAMPLE_SKILLS,
  takeAssistantHighlight,
} from "../../../data/assistant_mock";
import {
  assistantCloudDomain,
  assistantModels,
  modelServiceName,
} from "../../../data/assistant_status";
import {
  brandsAccessTokenContext,
  manifestsContext,
} from "../../../data/context";
import type { DomainManifestLookup } from "../../../data/integration";
import type { LLMApi } from "../../../data/llm";
import { fetchLLMApis } from "../../../data/llm";
import { showFormDialog } from "../../../dialogs/form/show-form-dialog";
import type { FormDialogData } from "../../../dialogs/form/show-form-dialog";
import { showPromptDialog } from "../../../dialogs/generic/show-dialog-box";
import { showAddIntegrationDialog } from "../integrations/show-add-integration-dialog";
import { showAssistantIntroDialog } from "./show-dialog-assistant-intro";
import { showVoiceCommandDialog } from "../../../dialogs/voice-command-dialog/show-ha-voice-command-dialog";
import { showToast } from "../../../util/toast";
import {
  ASSIST_CASITA_VIEWBOX,
  assistCasitaPath,
} from "../../../resources/assist-casita-icon";
import type { HomeAssistant } from "../../../types";
// ponytail: links to the conversation docs until the Assist agent has its own
// page.
import { brandsUrl } from "../../../util/brands-url";
import { documentationUrl } from "../../../util/documentation-url";

const ADD_NEW_MODEL = "___ADD_NEW___";

@customElement("ai-assistant-pref")
export class AIAssistantPref extends LitElement {
  @property({ type: Boolean, reflect: true }) public narrow = false;

  @property({ attribute: false }) public hass!: HomeAssistant;

  // ponytail: the assistant's settings are one browser-only object for now:
  // switch, model and instructions. Core will hold them as a single
  // home-wide configuration, separate from the voice pipelines (vision 2.1).
  @storage({ key: ASSISTANT_ENABLED_KEY, state: true, subscribe: true })
  private _enabled = false;

  // Set once for the home (vision: "A manner, not a character").
  @storage({ key: "assistant-instructions", state: true, subscribe: true })
  private _instructions = "";

  @storage({ key: "assistant-memories", state: true, subscribe: true })
  private _memories: AssistantMemory[] = SAMPLE_MEMORIES;

  @storage({ key: "assistant-skills", state: true, subscribe: true })
  private _skills: AssistantSkill[] = SAMPLE_SKILLS;

  @storage({ key: ASSISTANT_MODEL_KEY, state: true, subscribe: true })
  private _aiModel?: string;

  @storage({ key: ASSISTANT_MODEL_SETTINGS_KEY, state: true, subscribe: true })
  private _modelSettings: Record<string, FormDialogData> = {};

  // ponytail: browser-only like the rest. Core's conversation agents pick
  // their APIs per integration (llm_hass_api); the Assist agent needs one
  // home-wide setting. Unset means device control only.
  @storage({ key: "assistant-tools", state: true, subscribe: true })
  private _tools?: string[];

  @state() private _apis?: LLMApi[];

  @storage({ key: ASSISTANT_INTRO_SEEN_KEY, state: true, subscribe: true })
  private _introSeen = false;

  @state()
  @consume({ context: manifestsContext, subscribe: true })
  private _manifests?: DomainManifestLookup;

  // Brand icons have no URL until the token arrives; re-render then.
  @state()
  @consume({ context: brandsAccessTokenContext, subscribe: true })
  // @ts-ignore re-render trigger only, its value is never read
  private _brandsAccessToken?: string;

  @query("ha-card") private _card?: HTMLElement;

  public connectedCallback() {
    super.connectedCallback();
    window.addEventListener(ASSISTANT_HIGHLIGHT_EVENT, this._highlight);
  }

  public disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener(ASSISTANT_HIGHLIGHT_EVENT, this._highlight);
  }

  private _highlight = () => {
    if (this._card && takeAssistantHighlight()) {
      highlightElement(this._card);
    }
  };

  protected firstUpdated(changedProps: PropertyValues<this>) {
    super.firstUpdated(changedProps);
    this._highlight();
    fetchLLMApis(this.hass).then((apis) => {
      this._apis = apis;
    });
    // Introduce the assistant once, not every time this page opens.
    if (!this._enabled && !this._introSeen) {
      this._introSeen = true;
      showAssistantIntroDialog(this, {
        turnOn: () => this._turnOn(),
      });
    }
  }

  protected render() {
    return html`
      <ha-card outlined>
        <h1 class="card-header">
          <span class="header-icon">
            <ha-svg-icon
              .path=${assistCasitaPath}
              .viewBox=${ASSIST_CASITA_VIEWBOX}
            ></ha-svg-icon>
          </span>
          <span class="title-block">
            <span class="title">Assist agent</span>
            <span class="subtitle">
              ${this.hass.localize(
                "ui.panel.config.voice_assistants.assistants.pipeline.subtitle"
              )}
            </span>
          </span>
          <ha-switch
            class="header-switch"
            aria-label="Assist agent"
            .checked=${this._enabled}
            @change=${this._enabledChanged}
          ></ha-switch>
        </h1>
        <div class="card-content">
          <p>
            ${this.hass.localize("ui.panel.config.ai.assistant.about")}
            <a
              href=${documentationUrl(this.hass, "/integrations/conversation/")}
              target="_blank"
              rel="noreferrer"
              >${this.hass.localize("ui.panel.config.common.learn_more")}</a
            >
          </p>
        </div>
        ${this._enabled ? this._renderSettings() : nothing}
        <div class="card-content voice-pointer">
          <p>
            ${this.hass.localize("ui.panel.config.ai.assistant.voice_pointer", {
              voice_link: html`<a href="/config/voice-assistants"
                >${this.hass.localize(
                  "ui.panel.config.ai.assistant.voice_link"
                )}</a
              >`,
            })}
          </p>
        </div>
      </ha-card>
    `;
  }

  private _renderSettings() {
    return html`
      <ha-list-base class="capabilities">
        ${this._renderModel()} ${this._renderExtras()}
      </ha-list-base>
    `;
  }

  private _models(): AssistantModel[] {
    return assistantModels(
      this.hass.states,
      this.hass.entities,
      this._manifests
    );
  }

  // The chosen model in the field: its name, with the integration below.
  private _renderModelOption = (label: string) => {
    const option = this._models().find((m) => m.id === this._aiModel);
    return html`${
        option
          ? html`<img
              slot="start"
              class="brand"
              alt=""
              crossorigin="anonymous"
              referrerpolicy="no-referrer"
              src=${this._brandIcon(option.domain)}
            />`
          : nothing
      }<span slot="headline">${label}</span> ${
        option
          ? html`<span slot="supporting-text">
              ${this._integrationName(option.domain)}
            </span>`
          : nothing
      }`;
  };

  private _modelName(model: string): string {
    return this._models().find((m) => m.id === model)?.name ?? model;
  }

  private _brandIcon(domain: string): string {
    return brandsUrl(
      {
        domain,
        type: "icon",
        darkOptimized: this.hass.themes?.darkMode,
      },
      this.hass.auth.data.hassUrl
    );
  }

  private _integrationName(domain: string): string {
    return modelServiceName(
      this.hass.localize,
      domain,
      this._manifests?.[domain]
    );
  }

  // The assistant always runs on a model (vision 2.2); the only choice is
  // which one, on your own hardware or with a cloud provider.
  private _renderModel() {
    const model = this._aiModel;
    const cloud = assistantCloudDomain(
      model,
      this.hass.entities,
      this._manifests
    );
    const options: HaSelectOption[] = this._models().map((m) => ({
      value: m.id,
      label: m.name,
      secondary: this._integrationName(m.domain),
      image: this._brandIcon(m.domain),
    }));
    // Like the area picker's "Add new area…": set up another model in place.
    options.push({
      value: ADD_NEW_MODEL,
      label: this.hass.localize("ui.panel.config.ai.assistant.add_model"),
      iconPath: mdiPlus,
    });
    return html`<ha-list-item-base class="picker-row">
      <span slot="headline">
        ${this.hass.localize("ui.panel.config.ai.assistant.ai_header")}
      </span>
      <span slot="supporting-text">
        ${this.hass.localize(
          !model
            ? "ui.panel.config.ai.assistant.model_description"
            : cloud
              ? "ui.panel.config.ai.assistant.model_cloud"
              : "ui.panel.config.ai.assistant.model_local"
        )}
      </span>
      <div slot="end" class="picker">
        <ha-select
          .ariaLabel=${this.hass.localize(
            "ui.panel.config.ai.assistant.ai_header"
          )}
          .options=${options}
          .valueRenderer=${this._renderModelOption}
          .value=${model}
          required
          @selected=${this._modelChanged}
        ></ha-select>
        ${
          model
            ? html`<ha-icon-button
                .path=${mdiCog}
                .label=${this.hass.localize(
                  "ui.panel.config.ai.assistant.model_configure"
                )}
                @click=${this._configureModel}
              ></ha-icon-button>`
            : nothing
        }
      </div>
    </ha-list-item-base>`;
  }

  private _renderExtras() {
    const tools = this._apis?.filter((api) =>
      (this._tools ?? ["assist"]).includes(api.id)
    );
    return html`
      <ha-list-item-button
        @click=${this._editTools}
        .disabled=${!this._apis?.length}
      >
        <span slot="headline">
          ${this.hass.localize("ui.panel.config.ai.assistant.tools_header")}
        </span>
        <span slot="supporting-text" class="clamp">
          ${
            tools?.length
              ? tools.map((api) => api.name).join(", ")
              : this.hass.localize("ui.panel.config.ai.assistant.tools_none")
          }
        </span>
        <ha-icon-next slot="end"></ha-icon-next>
      </ha-list-item-button>
      <ha-list-item-button @click=${this._editInstructions}>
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
      <ha-list-item-button href="/config/ai/memory">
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
      <ha-list-item-button href="/config/ai/skills">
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

  private async _editTools() {
    const data = await showFormDialog(this, {
      title: this.hass.localize("ui.panel.config.ai.assistant.tools_header"),
      schema: [
        {
          name: "tools",
          selector: {
            select: {
              multiple: true,
              mode: "list",
              options: this._apis!.map((api) => ({
                value: api.id,
                label: api.name,
              })),
            },
          },
        },
      ],
      data: { tools: this._tools ?? ["assist"] },
      computeLabel: () => "",
      computeHelper: () =>
        this.hass.localize("ui.panel.config.ai.assistant.tools_helper"),
      submitText: this.hass.localize("ui.common.save"),
    });
    if (data) {
      this._tools = data.tools as string[];
    }
  }

  private _enabledChanged(ev: HASSDomCurrentTargetEvent<HaSwitch>) {
    if (ev.currentTarget.checked) {
      this._turnOn();
    } else {
      this._enabled = false;
    }
  }

  // Start with the first model so the agent works right away, and say so.
  private _turnOn() {
    this._enabled = true;
    if (!this._aiModel) {
      this._aiModel = this._models()[0]?.id;
    }
    if (!this._aiModel) {
      return;
    }
    showToast(this, {
      message: this.hass.localize("ui.panel.config.ai.assistant.ready_title"),
      supportingText: this.hass.localize(
        "ui.panel.config.ai.assistant.ready_text",
        { model: this._modelName(this._aiModel) }
      ),
      action: {
        text: this.hass.localize("ui.panel.config.ai.assistant.ready_action"),
        action: () =>
          showVoiceCommandDialog(this, this.hass, { pipeline_id: "preferred" }),
      },
    });
  }

  // ponytail: mock settings, stored per model in this browser. Each AI
  // integration will describe its own options (effort, response length, ...).
  private async _configureModel() {
    const model = this._aiModel!;
    const prefix = "ui.panel.config.ai.assistant.model_settings";
    const levels = (["low", "medium", "high"] as const).map((value) => ({
      value,
      label: this.hass.localize(`${prefix}.levels.${value}`),
    }));
    const data = await showFormDialog(this, {
      title: this._modelName(model),
      schema: [
        {
          name: "effort",
          required: true,
          selector: { select: { mode: "dropdown", options: levels } },
        },
        {
          name: "length",
          required: true,
          selector: { select: { mode: "dropdown", options: levels } },
        },
      ],
      data: {
        effort: "medium",
        length: "medium",
        ...this._modelSettings[model],
      },
      computeLabel: (schema) =>
        this.hass.localize(`${prefix}.${schema.name as "effort" | "length"}`),
      computeHelper: (schema) =>
        this.hass.localize(
          `${prefix}.${schema.name as "effort" | "length"}_helper`
        ),
      submitText: this.hass.localize("ui.common.save"),
    });
    if (data) {
      this._modelSettings = { ...this._modelSettings, [model]: data };
    }
  }

  private _modelChanged(ev: HaSelectSelectEvent) {
    if (ev.detail.value === ADD_NEW_MODEL) {
      showAddIntegrationDialog(this, {
        category: "ai_voice.ai_models",
        navigateToResult: false,
      });
      return;
    }
    if (ev.detail.value) {
      this._aiModel = ev.detail.value;
    }
  }

  static styles = css`
    :host {
      container-type: inline-size;
    }
    img.brand {
      width: 24px;
      height: 24px;
    }
    .voice-pointer {
      padding-top: var(--ha-space-4);
    }
    .card-content p {
      margin: 0;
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
    /* Whitespace separates the sections (no divider), and each heading
       sits close to its own rows. */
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
    .capabilities {
      padding-bottom: var(--ha-space-2);
    }
    ha-list-base > * + * {
      border-top: var(--ha-border-width-sm) solid var(--divider-color);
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
    .picker ha-select {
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
