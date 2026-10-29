import { css, html, LitElement } from "lit";
import { customElement, property } from "lit/decorators";
import { replaceCurrentUrl } from "../../../common/navigate";
import { nextRender } from "../../../common/util/render-status";
import "../../../layouts/hass-subpage";
import type { HomeAssistant } from "../../../types";
import "./ai-task-pref";
import "./mcp-pref";

@customElement("ha-config-section-ai")
class HaConfigSectionAI extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ type: Boolean }) public narrow = false;

  public connectedCallback(): void {
    super.connectedCallback();
    this._scrollToSection();
  }

  private async _scrollToSection() {
    const hash = window.location.hash.substring(1);
    if (!hash) {
      return;
    }
    await nextRender();
    // In the demo, the hash is the route of the page, not a section.
    const section = this.shadowRoot!.getElementById(hash);
    if (!section) {
      return;
    }
    section.scrollIntoView();
    replaceCurrentUrl(window.location.pathname);
  }

  protected render() {
    return html`
      <hass-subpage
        back-path="/config"
        .hass=${this.hass}
        .narrow=${this.narrow}
        .header=${this.hass.localize("ui.panel.config.ai.caption")}
      >
        <div class="content">
          <ai-task-pref
            .hass=${this.hass}
            .narrow=${this.narrow}
          ></ai-task-pref>
          <mcp-pref
            id="mcp"
            .hass=${this.hass}
            .narrow=${this.narrow}
          ></mcp-pref>
        </div>
      </hass-subpage>
    `;
  }

  static styles = css`
    .content {
      padding: var(--ha-space-7) var(--ha-content-gutter) var(--ha-space-6);
      max-width: var(--ha-content-width-narrow);
      margin: 0 auto;
    }
    .content > * {
      display: block;
      max-width: 600px;
      margin: 0 auto var(--ha-space-6);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-config-section-ai": HaConfigSectionAI;
  }
}
