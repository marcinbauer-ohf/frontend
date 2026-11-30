import type { PropertyValues } from "lit";
import { css, html, LitElement } from "lit";
import { customElement, property, state } from "lit/decorators";
import { consume } from "../../../common/decorators/consume";
import { replaceCurrentUrl } from "../../../common/navigate";
import { nextRender } from "../../../common/util/render-status";
import { entitiesContext } from "../../../data/context";
import type { ExposeEntitySettings } from "../../../data/expose";
import { listExposedEntities } from "../../../data/expose";
import "../../../layouts/hass-subpage";
import type { HomeAssistant, Route } from "../../../types";
import "./ai-assistant-pref";
import "./ai-task-pref";
import "./ha-config-assistant-memory";
import "./ha-config-assistant-permissions";
import "./ha-config-assistant-skills";
import "./mcp-pref";

@customElement("ha-config-section-ai")
class HaConfigSectionAI extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ type: Boolean }) public narrow = false;

  @property({ attribute: false }) public route?: Route;

  @state()
  @consume({ context: entitiesContext, subscribe: true })
  _entities!: HomeAssistant["entities"];

  @state() private _exposedEntities?: Record<string, ExposeEntitySettings>;

  public connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener(
      "exposed-entities-changed",
      this._fetchExposedEntities
    );
    this._scrollToSection();
  }

  public disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removeEventListener(
      "exposed-entities-changed",
      this._fetchExposedEntities
    );
  }

  public willUpdate(changedProperties: PropertyValues): void {
    if (changedProperties.has("_entities")) {
      this._fetchExposedEntities();
    }
  }

  private _fetchExposedEntities = async () => {
    this._exposedEntities = (
      await listExposedEntities(this.hass)
    ).exposed_entities;
  };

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
    // ponytail: a handful of subpages don't need their own router yet.
    switch (this.route?.path) {
      case "/memory":
        return html`<ha-config-assistant-memory
          .hass=${this.hass}
          .narrow=${this.narrow}
        ></ha-config-assistant-memory>`;
      case "/permissions":
        return html`<ha-config-assistant-permissions
          .hass=${this.hass}
          .narrow=${this.narrow}
        ></ha-config-assistant-permissions>`;
      case "/skills":
        return html`<ha-config-assistant-skills
          .hass=${this.hass}
          .narrow=${this.narrow}
        ></ha-config-assistant-skills>`;
    }
    return html`
      <hass-subpage
        back-path="/config"
        .hass=${this.hass}
        .narrow=${this.narrow}
        .header=${this.hass.localize("ui.panel.config.ai.caption")}
      >
        <div class="content">
          <ai-assistant-pref
            id="assistant"
            .hass=${this.hass}
            .narrow=${this.narrow}
            .exposedEntities=${this._exposedEntities}
          ></ai-assistant-pref>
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
