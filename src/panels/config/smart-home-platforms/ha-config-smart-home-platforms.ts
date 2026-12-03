import type { PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators";
import type { CloudStatus } from "../../../data/cloud";
import type { ExposeEntitySettings } from "../../../data/expose";
import { listExposedEntities } from "../../../data/expose";
import type { RouterOptions } from "../../../layouts/hass-router-page";
import { HassRouterPage } from "../../../layouts/hass-router-page";
import type { HomeAssistant } from "../../../types";

// Platforms you share your home with, as opposed to Voice, which is Home
// Assistant's own assistant.
@customElement("ha-config-smart-home-platforms")
class HaConfigSmartHomePlatforms extends HassRouterPage {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public cloudStatus?: CloudStatus;

  @property({ type: Boolean }) public narrow = false;

  @state() private _exposedEntities?: Record<string, ExposeEntitySettings>;

  protected routerOptions: RouterOptions = {
    defaultPage: "dashboard",
    routes: {
      dashboard: {
        tag: "ha-config-smart-home-platforms-dashboard",
        load: () => import("./ha-config-smart-home-platforms-dashboard"),
      },
      alexa: {
        tag: "ha-config-smart-home-platform-cloud",
        load: () => import("./ha-config-smart-home-platform-cloud"),
      },
      google: {
        tag: "ha-config-smart-home-platform-cloud",
        load: () => import("./ha-config-smart-home-platform-cloud"),
      },
    },
  };

  protected firstUpdated(changedProps: PropertyValues<this>) {
    super.firstUpdated(changedProps);
    this._fetchExposedEntities();
  }

  protected updatePageEl(pageEl) {
    pageEl.hass = this.hass;
    pageEl.cloudStatus = this.cloudStatus;
    pageEl.narrow = this.narrow;
    pageEl.exposedEntities = this._exposedEntities;
    pageEl.platform = this._currentPage;
  }

  private async _fetchExposedEntities() {
    this._exposedEntities = (
      await listExposedEntities(this.hass)
    ).exposed_entities;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-config-smart-home-platforms": HaConfigSmartHomePlatforms;
  }
}
