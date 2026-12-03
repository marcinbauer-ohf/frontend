import { css, html, LitElement } from "lit";
import { customElement, property } from "lit/decorators";
import type { CloudStatus } from "../../../data/cloud";
import type { ExposeEntitySettings } from "../../../data/expose";
import { voiceAssistants } from "../../../data/expose";
import "../../../layouts/hass-subpage";
import type { HomeAssistant } from "../../../types";
import "../voice-assistants/cloud-alexa-pref";
import "../voice-assistants/cloud-discover";
import "../voice-assistants/cloud-google-pref";

// Alexa or Google Home through Home Assistant Link.
@customElement("ha-config-smart-home-platform-cloud")
export class HaConfigSmartHomePlatformCloud extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public cloudStatus?: CloudStatus;

  @property({ attribute: false }) public exposedEntities?: Record<
    string,
    ExposeEntitySettings
  >;

  @property({ type: Boolean }) public narrow = false;

  @property() public platform: "alexa" | "google" = "alexa";

  protected render() {
    const name =
      voiceAssistants[
        this.platform === "alexa" ? "cloud.alexa" : "cloud.google_assistant"
      ].name;

    return html`
      <hass-subpage
        .hass=${this.hass}
        back-path="/config/smart-home-platforms"
        .header=${name}
        .narrow=${this.narrow}
      >
        <div class="content">
          ${
            !this.cloudStatus?.logged_in
              ? html`<cloud-discover .hass=${this.hass}></cloud-discover>`
              : this.platform === "alexa"
                ? html`
                    <cloud-alexa-pref
                      .hass=${this.hass}
                      .exposedEntities=${this.exposedEntities}
                      .cloudStatus=${this.cloudStatus}
                    ></cloud-alexa-pref>
                  `
                : html`
                    <cloud-google-pref
                      .hass=${this.hass}
                      .exposedEntities=${this.exposedEntities}
                      .cloudStatus=${this.cloudStatus}
                    ></cloud-google-pref>
                  `
          }
        </div>
      </hass-subpage>
    `;
  }

  static styles = css`
    .content {
      padding: 28px var(--ha-content-gutter) 0;
      max-width: var(--ha-content-width-narrow);
      margin: 0 auto;
    }
    .content > * {
      display: block;
      margin-bottom: 24px;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-config-smart-home-platform-cloud": HaConfigSmartHomePlatformCloud;
  }
}
