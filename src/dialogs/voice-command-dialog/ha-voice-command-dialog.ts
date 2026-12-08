import {
  mdiArrowLeft,
  mdiClose,
  mdiEyeOutline,
  mdiMenu,
  mdiMessagePlusOutline,
} from "@mdi/js";
import type { CSSResultGroup, PropertyValues } from "lit";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, query, state } from "lit/decorators";
import { storage } from "../../common/decorators/storage";
import { fireEvent } from "../../common/dom/fire_event";
import { navigate } from "../../common/navigate";
import { computeDeviceName } from "../../common/entity/compute_device_name";
import "../../components/chips/ha-input-chip";
import "../../components/ha-adaptive-side-dialog";
import "../../components/ha-alert";
import "../../components/ha-assist-chat";
import "../../components/ha-assistant-model-chip";
import type { HaAssistChat } from "../../components/ha-assist-chat";
import "../../components/ha-assist-chat-history";
import "../../components/ha-button";
import "../../components/ha-dialog-header";
import "../../components/ha-icon-button";
import "../../components/ha-spinner";
import "../../components/ha-svg-icon";
import "../../components/item/ha-list-item-base";
import "../../components/list/ha-list-base";
import type { AssistPipeline } from "../../data/assist_pipeline";
import {
  getAssistPipeline,
  listAssistPipelines,
} from "../../data/assist_pipeline";
import {
  ASSISTANT_ENABLED_KEY,
  ASSISTANT_INTRO_ITEMS,
  ASSISTANT_MODEL_KEY,
  ASSISTANT_NAME_KEY,
  requestAssistantHighlight,
} from "../../data/assistant_mock";
import { HOME_ASSISTANT_AGENT } from "../../data/assistant_status";
import {
  removeConversation,
  storeConversation,
  type StoredAssistConversation,
} from "../../data/assist_conversation_history";
import { domainToName } from "../../data/integration";
import { getPanelTitleFromUrlPath } from "../../data/panel";
import { haStyleDialog } from "../../resources/styles";
import { assistCasitaIcon } from "../../resources/assist-casita-icon";
import type { HomeAssistant } from "../../types";
import type { VoiceCommandDialogParams } from "./show-ha-voice-command-dialog";
import { isPipelineChat } from "./show-ha-voice-command-dialog";

type AssistDialogView = "chat" | "history";

type PageContextType =
  "automation" | "script" | "device" | "area" | "integration" | "dashboard";

interface PageContext {
  type: PageContextType;
  name: string;
  path: string;
}

@customElement("ha-voice-command-dialog")
export class HaVoiceCommandDialog extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _open = false;

  @state() private _dialogOpen = false;

  @state() private _view: AssistDialogView = "chat";

  @state()
  @storage({
    key: "AssistPipelineId",
    state: true,
    subscribe: false,
  })
  private _pipelineId?: string;

  @state()
  @storage({
    key: "assist-conversations",
    state: true,
    subscribe: true,
  })
  private _conversations: StoredAssistConversation[] = [];

  @state() private _pipeline?: AssistPipeline;

  // Turning the assistant off closes the chat, in this tab and others.
  @storage({ key: ASSISTANT_ENABLED_KEY, state: true, subscribe: true })
  private _assistantEnabled = false;

  @storage({ key: ASSISTANT_MODEL_KEY, state: true, subscribe: true })
  private _assistantModel?: string;

  @storage({ key: ASSISTANT_NAME_KEY, state: true, subscribe: true })
  private _assistantName?: string;

  // Opened for one voice pipeline (its "Start conversation" item, or an
  // action that names it): chat with that pipeline, not the assistant.
  @state() private _pipelineChat = false;

  @state() private _pipelines?: AssistPipeline[];

  @state() private _preferredPipeline?: string;

  @state() private _errorLoadAssist?: "not_found" | "unknown";

  @query("ha-assist-chat") private _chat?: HaAssistChat;

  // The page the chat was opened on (vision 2.3). Removing the chip asks
  // without it.
  @state() private _pageContext?: PageContext;

  private _startListening = false;

  private _prompt?: string;

  private _submitPrompt = false;

  private _currentConversationStoreId?: string;

  public connectedCallback() {
    super.connectedCallback();
    window.addEventListener("location-changed", this._locationChanged);
  }

  public disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("location-changed", this._locationChanged);
  }

  // The chat stays open while you navigate, so it follows the page.
  private _locationChanged = () => {
    if (this._open) {
      this._pageContext = this._readPageContext();
    }
  };

  public async showDialog(params: VoiceCommandDialogParams): Promise<void> {
    this._pipelineChat = isPipelineChat(params.pipeline_id);
    await this._loadPipelines();
    const pipelinesIds = this._pipelines?.map((pipeline) => pipeline.id) || [];
    if (
      params.pipeline_id === "preferred" ||
      (params.pipeline_id === "last_used" && !this._pipelineId)
    ) {
      this._pipelineId = this._preferredPipeline;
    } else if (!["last_used", "preferred"].includes(params.pipeline_id)) {
      this._pipelineId = params.pipeline_id;
    }

    // If the pipeline id is not in the list of pipelines, set it to preferred
    if (this._pipelineId && !pipelinesIds.includes(this._pipelineId)) {
      this._pipelineId = this._preferredPipeline;
    }

    this._startListening = params.start_listening ?? false;
    this._prompt = params.prompt;
    this._submitPrompt = params.submit ?? false;
    this._view = "chat";
    this._pageContext = this._readPageContext();
    this._currentConversationStoreId = undefined;
    this._dialogOpen = true;
    this._open = true;
  }

  public closeDialog(): void {
    this._open = false;
  }

  private _dialogClosed(): void {
    this._saveCurrentConversation();
    this._dialogOpen = false;
    this._pipelines = undefined;
    this._view = "chat";
    this._currentConversationStoreId = undefined;
    fireEvent(this, "dialog-closed", { dialog: this.localName });
  }

  protected render() {
    if (!this._dialogOpen) {
      return nothing;
    }

    const isHistory = this._view === "history";
    const off = this._assistantOff();

    return html`
      <ha-adaptive-side-dialog
        .open=${this._open}
        @closed=${this._dialogClosed}
        flexcontent
        .headerTitle=${
          isHistory
            ? this.hass.localize("ui.dialogs.voice_command.history.title")
            : this._assistantName ||
              this.hass.localize("ui.dialogs.voice_command.title")
        }
      >
        ${
          off
            ? nothing
            : html`<ha-icon-button
                slot="headerNavigationIcon"
                .label=${
                  isHistory
                    ? this.hass.localize("ui.common.back")
                    : this.hass.localize(
                        "ui.dialogs.voice_command.history.title"
                      )
                }
                .path=${isHistory ? mdiArrowLeft : mdiMenu}
                @click=${this._toggleView}
              ></ha-icon-button>`
        }

        <div slot="headerActionItems" class="header-actions">
          ${
            off
              ? nothing
              : html`<ha-icon-button
                  .label=${this.hass.localize(
                    "ui.dialogs.voice_command.new_conversation"
                  )}
                  .path=${mdiMessagePlusOutline}
                  @click=${this._newConversation}
                ></ha-icon-button>`
          }
          <ha-icon-button
            data-dialog="close"
            .label=${this.hass.localize("ui.common.close")}
            .path=${mdiClose}
          ></ha-icon-button>
        </div>

        ${
          isHistory
            ? html`
                <ha-assist-chat-history
                  .conversations=${this._conversations}
                  @assist-select-conversation=${this._handleSelectConversation}
                  @assist-delete-conversation=${this._handleDeleteConversation}
                ></ha-assist-chat-history>
                ${
                  this.hass.user?.is_admin
                    ? html`<p class="history-footer">
                        <a
                          href="/config/voice-assistants"
                          @click=${this._setUpVoice}
                          >${this.hass.localize(
                            "ui.dialogs.voice_command.voice_settings"
                          )}</a
                        >
                      </p>`
                    : nothing
                }
              `
            : nothing
        }
        ${off ? this._renderIntro() : this._renderChat(isHistory)}
      </ha-adaptive-side-dialog>
    `;
  }

  private _assistantOff(): boolean {
    return !this._assistantEnabled && !this._pipelineChat;
  }

  // ponytail: while the assistant is off, the chat panel introduces it, so
  // people who typed to Assist find what replaced it. Revisit once the
  // transition releases are over.
  private _renderIntro() {
    const admin = !!this.hass.user?.is_admin;
    return html`
      <div class="intro">
        <span class="intro-icon">${assistCasitaIcon}</span>
        <h2>${this.hass.localize("ui.dialogs.assistant_intro.title")}</h2>
        <p>${this.hass.localize("ui.dialogs.assistant_intro.what")}</p>
        <ha-list-base>
          ${ASSISTANT_INTRO_ITEMS.map(
            (item) => html`
              <ha-list-item-base>
                <ha-svg-icon slot="start" .path=${item.icon}></ha-svg-icon>
                <span slot="headline">
                  ${this.hass.localize(
                    `ui.dialogs.assistant_intro.${item.key}.title`
                  )}
                </span>
                <span slot="supporting-text">
                  ${this.hass.localize(
                    `ui.dialogs.assistant_intro.${item.key}.example`
                  )}
                </span>
              </ha-list-item-base>
            `
          )}
        </ha-list-base>
        ${
          admin
            ? html`<ha-button @click=${this._setUpAssistant}>
                ${this.hass.localize("ui.dialogs.assistant_intro.set_up")}
              </ha-button>`
            : html`<p>
                ${this.hass.localize("ui.dialogs.voice_command.off.ask_admin")}
              </p>`
        }
        <p class="voice">
          ${this.hass.localize("ui.dialogs.voice_command.off.voice")}
          ${
            admin
              ? html`<a
                  href="/config/voice-assistants"
                  @click=${this._setUpVoice}
                  >${this.hass.localize(
                    "ui.dialogs.voice_command.voice_settings"
                  )}</a
                >`
              : nothing
          }
        </p>
      </div>
    `;
  }

  private _setUpVoice(ev: Event) {
    ev.preventDefault();
    navigate("/config/voice-assistants");
  }

  // Turning it on happens in the settings, where people see what they turn
  // on and pick a model for it.
  private _setUpAssistant() {
    this.closeDialog();
    navigate("/config/ai");
    requestAssistantHighlight();
  }

  /**
   * The open conversation lives inside `ha-assist-chat`, so the element stays
   * mounted (just hidden) while the history list is shown — unmounting it would
   * discard the conversation and start a new one on the way back.
   */
  private _renderChat(hidden: boolean) {
    if (this._errorLoadAssist) {
      return hidden
        ? nothing
        : html`<ha-alert alert-type="error">
            ${this.hass.localize(
              `ui.dialogs.voice_command.${this._errorLoadAssist}_error_load_assist`
            )}
          </ha-alert>`;
    }
    if (!this._pipeline) {
      return hidden
        ? nothing
        : html`<div class="pipelines-loading">
            <ha-spinner size="large"></ha-spinner>
          </div>`;
    }
    return html`
      <ha-assist-chat
        class=${hidden ? "hidden" : ""}
        .hass=${this.hass}
        .pipeline=${this._pipeline}
        .agentId=${
          this._pipelineChat
            ? undefined
            : (this._assistantModel ?? HOME_ASSISTANT_AGENT)
        }
        .startListening=${this._startListening}
        .initialPrompt=${this._prompt}
        .submitInitialPrompt=${this._submitPrompt}
        .pageContext=${
          this._pipelineChat || !this._pageContext
            ? undefined
            : `The user is looking at the ${this._pageContext.type} "${this._pageContext.name}" (${this._pageContext.path}).`
        }
      >
        ${
          this._pipelineChat || !this._pageContext
            ? nothing
            : html`<ha-input-chip
                slot="composer-context"
                class="page-context"
                .label=${this._pageContext.name}
                .title=${this.hass.localize(
                  "ui.dialogs.voice_command.page_context"
                )}
                @remove=${this._removePageContext}
              >
                <ha-svg-icon slot="icon" .path=${mdiEyeOutline}></ha-svg-icon>
              </ha-input-chip>`
        }
        ${
          this._pipelineChat
            ? nothing
            : html`<ha-assistant-model-chip
                slot="composer-start"
                .hass=${this.hass}
              ></ha-assistant-model-chip>`
        }
      </ha-assist-chat>
    `;
  }

  // ponytail: a few known pages by URL only. Entity dialogs, add-ons and the
  // rest come when core passes richer page context (vision 2.3).
  private _readPageContext(): PageContext | undefined {
    const path = window.location.pathname;
    const [, panel, section, kind, id] = path.split("/");
    const page = (type: PageContextType, name?: string) =>
      name ? { type, name, path } : undefined;
    if (panel === "config" && id) {
      if (section === "automation" && (kind === "edit" || kind === "trace")) {
        return page(
          "automation",
          Object.values(this.hass.states).find(
            (s) =>
              s.entity_id.startsWith("automation.") && s.attributes.id === id
          )?.attributes.friendly_name
        );
      }
      if (section === "script" && (kind === "edit" || kind === "trace")) {
        return page(
          "script",
          this.hass.states[`script.${id}`]?.attributes.friendly_name
        );
      }
      if (section === "devices" && kind === "device") {
        const device = this.hass.devices[id];
        return page("device", device && computeDeviceName(device));
      }
      if (section === "areas" && kind === "area") {
        return page("area", this.hass.areas[id]?.name);
      }
      if (section === "integrations" && kind === "integration") {
        return page("integration", domainToName(this.hass.localize, id));
      }
      return undefined;
    }
    if (this.hass.panels[panel]?.component_name === "lovelace") {
      return page("dashboard", getPanelTitleFromUrlPath(this.hass, panel));
    }
    return undefined;
  }

  private _removePageContext() {
    this._pageContext = undefined;
  }

  protected willUpdate(changedProperties: PropertyValues): void {
    if (
      changedProperties.get("_assistantEnabled") === true &&
      !this._assistantEnabled &&
      !this._pipelineChat
    ) {
      this.closeDialog();
    }
    if (
      changedProperties.has("_pipelineId") ||
      (changedProperties.has("_open") &&
        this._open === true &&
        this._pipelineId)
    ) {
      this._getPipeline();
    }
  }

  private _toggleView() {
    if (this._view === "chat") {
      this._saveCurrentConversation();
      this._view = "history";
    } else {
      this._view = "chat";
    }
  }

  private _newConversation() {
    this._saveCurrentConversation();
    this._chat?.startNewConversation();
    this._currentConversationStoreId = undefined;
    this._view = "chat";
  }

  private _saveCurrentConversation() {
    const chat = this._chat;
    if (!chat) {
      return;
    }
    const stored = storeConversation(
      this._conversations,
      this._currentConversationStoreId,
      this._pipelineId,
      chat.getStoredMessages(),
      chat.conversationId
    );
    if (stored) {
      this._conversations = stored.conversations;
      this._currentConversationStoreId = stored.id;
    }
  }

  private async _handleSelectConversation(
    ev: CustomEvent<{ id: string }>
  ): Promise<void> {
    const conversation = this._conversations.find(
      (item) => item.id === ev.detail.id
    );
    if (!conversation) {
      return;
    }
    // Persist the currently open conversation before switching away from it.
    this._saveCurrentConversation();
    this._currentConversationStoreId = conversation.id;
    if (conversation.pipeline_id) {
      this._pipelineId = conversation.pipeline_id;
    }
    this._view = "chat";
    await this.updateComplete;
    await this._chat?.updateComplete;
    this._chat?.restoreConversation(
      conversation.messages,
      conversation.conversation_id
    );
  }

  private _handleDeleteConversation(ev: CustomEvent<{ id: string }>): void {
    this._conversations = removeConversation(this._conversations, ev.detail.id);
    if (this._currentConversationStoreId === ev.detail.id) {
      this._currentConversationStoreId = undefined;
    }
  }

  private async _loadPipelines() {
    if (this._pipelines) {
      return;
    }
    const { pipelines, preferred_pipeline } = await listAssistPipelines(
      this.hass.callWS
    );
    this._pipelines = pipelines;
    this._preferredPipeline = preferred_pipeline || undefined;
  }

  private async _getPipeline() {
    this._pipeline = undefined;
    this._errorLoadAssist = undefined;
    const pipelineId = this._pipelineId!;
    try {
      const pipeline = await getAssistPipeline(this.hass, pipelineId);
      // Verify the pipeline is still the same.
      if (pipelineId === this._pipelineId) {
        this._pipeline = pipeline;
      }
    } catch (e: any) {
      if (pipelineId !== this._pipelineId) {
        return;
      }

      if (e.code === "not_found") {
        this._errorLoadAssist = "not_found";
      } else {
        this._errorLoadAssist = "unknown";
        // eslint-disable-next-line no-console
        console.error(e);
      }
    }
  }

  static get styles(): CSSResultGroup {
    return [
      haStyleDialog,
      css`
        ha-adaptive-side-dialog {
          --dialog-content-padding: 0;
          /* Line the header up with the app toolbar it sits next to. */
          --ha-dialog-header-min-height: var(--header-height);
          --ha-dialog-header-content-vertical-padding: 0px;
          /* On mobile (bottom sheet), open at nearly full height instead of
             shrink-wrapping the chat content. */
          --ha-bottom-sheet-height: 90vh;
          --ha-bottom-sheet-height: calc(100dvh - var(--ha-space-12));
          --ha-bottom-sheet-max-height: var(--ha-bottom-sheet-height);
        }
        .intro {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: var(--ha-space-4);
          padding: var(--ha-space-8) var(--ha-space-6) var(--ha-space-6);
          text-align: center;
          /* Same glow as the intro dialog's hero, out from the icon's center */
          background: radial-gradient(
            circle at 50% 55px,
            color-mix(in srgb, var(--blue-color) 45%, transparent),
            transparent 85px
          );
        }
        .intro-icon {
          display: flex;
          color: var(--ha-color-primary-60, var(--primary-color));
        }
        .intro-icon svg {
          width: 46px;
          height: 46px;
        }
        .intro h2 {
          margin: 0;
          font-size: var(--ha-font-size-xl);
          font-weight: var(--ha-font-weight-medium);
          line-height: var(--ha-line-height-condensed);
        }
        .intro p {
          margin: 0;
          color: var(--secondary-text-color);
        }
        .intro ha-list-base {
          align-self: stretch;
          text-align: start;
          --ha-row-item-padding-inline: 0;
        }
        .intro ha-list-item-base ha-svg-icon {
          color: var(--ha-color-primary-60, var(--primary-color));
        }
        .intro p.voice {
          font-size: var(--ha-font-size-s);
        }
        .history-footer {
          flex-shrink: 0;
          margin: 0;
          padding: var(--ha-space-3) var(--ha-space-4);
          border-top: 1px solid var(--divider-color);
          font-size: var(--ha-font-size-s);
        }
        .header-actions {
          display: flex;
          align-items: center;
        }
        .pipelines-loading {
          display: flex;
          justify-content: center;
        }
        /* Outer-tree rule, so it wins over the element's own :host display. */
        ha-assist-chat.hidden {
          display: none;
        }
      `,
    ];
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-voice-command-dialog": HaVoiceCommandDialog;
  }
}
