import { mdiMessageStarOutline } from "@mdi/js";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import { fireEvent } from "../../../common/dom/fire_event";
import "../../../components/ha-button";
import "../../../components/ha-adaptive-dialog";
import "../../../components/ha-dialog-footer";
import "../../../components/ha-svg-icon";
import "../../../components/item/ha-list-item-base";
import "../../../components/list/ha-list-base";
import { ASSISTANT_INTRO_ITEMS } from "../../../data/assistant_mock";
import type { HomeAssistant } from "../../../types";
import type { AssistantIntroDialogParams } from "./show-dialog-assistant-intro";

@customElement("dialog-assistant-intro")
class DialogAssistantIntro extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _params?: AssistantIntroDialogParams;

  @state() private _open = false;

  public showDialog(params: AssistantIntroDialogParams): void {
    this._params = params;
    this._open = true;
  }

  public closeDialog(): boolean {
    this._open = false;
    return true;
  }

  private _dialogClosed() {
    this._params = undefined;
    fireEvent(this, "dialog-closed", { dialog: this.localName });
  }

  protected render() {
    if (!this._params) {
      return nothing;
    }
    const title = this.hass.localize("ui.dialogs.assistant_intro.title");
    return html`
      <ha-adaptive-dialog
        .open=${this._open}
        without-header
        @closed=${this._dialogClosed}
      >
        <div class="hero">
          <ha-svg-icon
            class="hero-icon"
            .path=${mdiMessageStarOutline}
          ></ha-svg-icon>
          <h2>${title}</h2>
        </div>
        <div class="text">
          <p>${this.hass.localize("ui.dialogs.assistant_intro.what")}</p>
          <ha-list-base>
            ${ASSISTANT_INTRO_ITEMS.map((item) => this._renderItem(item))}
          </ha-list-base>
        </div>
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            appearance="plain"
            data-dialog="close"
          >
            ${this.hass.localize("ui.dialogs.assistant_intro.not_now")}
          </ha-button>
          <ha-button slot="primaryAction" @click=${this._turnOn}>
            ${this.hass.localize("ui.dialogs.assistant_intro.turn_on")}
          </ha-button>
        </ha-dialog-footer>
      </ha-adaptive-dialog>
    `;
  }

  private _renderItem(item: (typeof ASSISTANT_INTRO_ITEMS)[number]) {
    return html`
      <ha-list-item-base>
        <ha-svg-icon slot="start" .path=${item.icon}></ha-svg-icon>
        <span slot="headline">
          ${this.hass.localize(`ui.dialogs.assistant_intro.${item.key}.title`)}
        </span>
        <span slot="supporting-text">
          ${this.hass.localize(
            `ui.dialogs.assistant_intro.${item.key}.example`
          )}
        </span>
      </ha-list-item-base>
    `;
  }

  private _turnOn() {
    this._params?.turnOn();
    this.closeDialog();
  }

  static styles = css`
    ha-adaptive-dialog {
      --dialog-content-padding: 0;
    }
    .hero {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ha-space-6);
      padding: var(--ha-space-16) var(--ha-space-6) var(--ha-space-8);
      text-align: center;
      background: linear-gradient(
        to top,
        transparent,
        color-mix(in srgb, var(--blue-color) 30%, transparent)
      );
    }
    .hero-icon {
      display: flex;
      color: var(--ha-color-primary-60, var(--primary-color));
    }
    .hero-icon {
      --mdc-icon-size: 72px;
    }
    h2 {
      margin: 0;
      font-size: var(--ha-font-size-2xl);
      font-weight: var(--ha-font-weight-medium);
      line-height: var(--ha-line-height-condensed);
    }
    .text {
      display: flex;
      flex-direction: column;
      padding: 0 var(--ha-space-6) var(--ha-space-2);
    }
    .text p {
      margin: 0;
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-m);
      line-height: var(--ha-line-height-normal);
    }
    ha-list-base {
      --ha-row-item-padding-inline: 0;
    }
    ha-list-item-base ha-svg-icon {
      --mdc-icon-size: 32px;
      color: var(--ha-color-primary-60, var(--primary-color));
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "dialog-assistant-intro": DialogAssistantIntro;
  }
}
