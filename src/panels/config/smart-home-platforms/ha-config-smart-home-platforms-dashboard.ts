import type { CSSResultGroup } from "lit";
import { css, html, LitElement } from "lit";
import { customElement, property } from "lit/decorators";
import { isComponentLoaded } from "../../../common/config/is_component_loaded";
import "../../../components/ha-card";
import "../../../components/ha-icon-next";
import "../../../components/item/ha-list-item-base";
import "../../../components/item/ha-list-item-button";
import "../../../components/list/ha-list-nav";
import type { CloudStatus } from "../../../data/cloud";
import type { ExposeEntitySettings } from "../../../data/expose";
import { voiceAssistants } from "../../../data/expose";
import "../../../layouts/hass-subpage";
import { haStyle } from "../../../resources/styles";
import type { HomeAssistant } from "../../../types";
import { brandsUrl } from "../../../util/brands-url";

type CloudPlatform = "cloud.alexa" | "cloud.google_assistant";

@customElement("ha-config-smart-home-platforms-dashboard")
class HaConfigSmartHomePlatformsDashboard extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public cloudStatus?: CloudStatus;

  @property({ attribute: false }) public exposedEntities?: Record<
    string,
    ExposeEntitySettings
  >;

  @property({ type: Boolean }) public narrow = false;

  protected render() {
    const title = this.hass.localize(
      "ui.panel.config.dashboard.smart_home_platforms.main"
    );

    return html`
      <hass-subpage
        .hass=${this.hass}
        back-path="/config"
        .header=${title}
        .narrow=${this.narrow}
      >
        <div class="content">
          <ha-card outlined>
            <ha-list-nav .ariaLabel=${title}>
              <ha-list-item-base
                headline="Apple Home"
                .supportingText=${this.hass.localize(
                  isComponentLoaded(this.hass.config, "homekit")
                    ? "ui.panel.config.smart_home_platforms.homekit_on"
                    : "ui.panel.config.smart_home_platforms.homekit_not_set_up"
                )}
              >
                ${this._logo("homekit")}
              </ha-list-item-base>
              ${this._cloudRow("cloud.alexa", "alexa", "alexa_enabled")}
              ${this._cloudRow(
                "cloud.google_assistant",
                "google",
                "google_enabled"
              )}
            </ha-list-nav>
          </ha-card>
        </div>
      </hass-subpage>
    `;
  }

  private _cloudRow(
    assistant: CloudPlatform,
    path: string,
    pref: "alexa_enabled" | "google_enabled"
  ) {
    return html`
      <ha-list-item-button
        href="/config/smart-home-platforms/${path}"
        .headline=${voiceAssistants[assistant].name}
        .supportingText=${this._cloudStatusText(assistant, pref)}
      >
        ${this._logo(voiceAssistants[assistant].domain)}
        ${!this.narrow ? html`<ha-icon-next slot="end"></ha-icon-next>` : ""}
      </ha-list-item-button>
    `;
  }

  private _cloudStatusText(
    assistant: CloudPlatform,
    pref: "alexa_enabled" | "google_enabled"
  ): string {
    const status = this.cloudStatus;
    if (!status?.logged_in) {
      return this.hass.localize(
        "ui.panel.config.smart_home_platforms.cloud_not_set_up"
      );
    }
    if (!status.prefs[pref]) {
      return this.hass.localize(
        "ui.panel.config.smart_home_platforms.cloud_off"
      );
    }
    const count = Object.values(this.exposedEntities ?? {}).filter(
      (settings) => settings[assistant]
    ).length;
    return this.hass.localize("ui.panel.config.smart_home_platforms.cloud_on", {
      count,
    });
  }

  private _logo(domain: string) {
    return html`
      <img
        slot="start"
        alt=""
        src=${brandsUrl(
          {
            domain,
            type: "icon",
            darkOptimized: this.hass.themes?.darkMode,
          },
          this.hass.auth.data.hassUrl
        )}
        crossorigin="anonymous"
        referrerpolicy="no-referrer"
      />
    `;
  }

  static get styles(): CSSResultGroup {
    return [
      haStyle,
      css`
        .content {
          padding: 28px var(--ha-content-gutter) 0;
          max-width: var(--ha-content-width-narrow);
          margin: 0 auto;
        }

        ha-card {
          overflow: hidden;
          margin-bottom: max(24px, var(--safe-area-inset-bottom));
        }

        img {
          width: 40px;
          height: 40px;
          object-fit: contain;
          display: block;
        }

        ha-icon-next {
          color: var(--secondary-text-color);
        }

        @media all and (max-width: 600px) {
          ha-card {
            border-width: 1px 0;
            border-radius: var(--ha-border-radius-square);
            box-shadow: unset;
          }
          .content {
            padding-inline: 0;
          }
        }
      `,
    ];
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-config-smart-home-platforms-dashboard": HaConfigSmartHomePlatformsDashboard;
  }
}
