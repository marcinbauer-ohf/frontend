import { mdiShieldAccount } from "@mdi/js";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import { ensureArray } from "../../common/array/ensure-array";
import { consume } from "../../common/decorators/consume";
import type { LocalizeKeys } from "../../common/translations/localize";
import type { HASSDomTargetEvent } from "../../common/dom/fire_event";
import { fireEvent } from "../../common/dom/fire_event";
import { internationalizationContext } from "../../data/context";
import type { LlmApiSelector } from "../../data/selector";
import type { HomeAssistantInternationalization } from "../../types";
import "../ha-input-helper-text";
import "../ha-label";
import "../ha-svg-icon";
import "../list/ha-grouped-list";
import "../ha-switch";
import type { HaSwitch } from "../ha-switch";
import "../item/ha-list-item-base";

// ponytail: hardcoded until core sends admin-only per API in llm/api/list
const ADMIN_ONLY_APIS = new Set(["homeassistant"]);

@customElement("ha-selector-llm_api")
export class HaLlmApiSelector extends LitElement {
  @state()
  @consume({ context: internationalizationContext, subscribe: true })
  private _i18n!: HomeAssistantInternationalization;

  @property({ attribute: false }) public selector!: LlmApiSelector;

  @property() public value?: string | string[];

  @property() public label?: string;

  @property() public helper?: string;

  @property({ type: Boolean }) public disabled = false;

  protected render() {
    const localize = this._i18n.localize;
    const value = this.value ? ensureArray(this.value) : [];
    const options = (this.selector.llm_api?.options ?? []).map((option) =>
      typeof option === "string" ? { value: option, label: option } : option
    );

    return html`
      <ha-grouped-list .header=${this.label}>
        ${options.map((option) => {
          const id = String(option.value);
          const key = `ui.components.selectors.llm_api.apis.${id}`;
          // Unknown APIs fall back to the name core sends
          const name = localize(`${key}.name` as LocalizeKeys) || option.label;
          const description = localize(`${key}.description` as LocalizeKeys);
          return html`
            <ha-list-item-base wrap-headline wrap-supporting-text>
              <span slot="headline" class="headline">
                ${name}
                ${
                  ADMIN_ONLY_APIS.has(id)
                    ? html`<ha-label dense>
                        <ha-svg-icon
                          slot="icon"
                          .path=${mdiShieldAccount}
                        ></ha-svg-icon>
                        ${localize("ui.components.selectors.llm_api.admins_only")}
                      </ha-label>`
                    : nothing
                }
              </span>
              ${
                description
                  ? html`<span slot="supporting-text">${description}</span>`
                  : nothing
              }
              <ha-switch
                slot="end"
                data-api=${id}
                .accessibleLabel=${name}
                .checked=${value.includes(id)}
                .disabled=${this.disabled || !!option.disabled}
                @change=${this._changed}
              ></ha-switch>
            </ha-list-item-base>
          `;
        })}
      </ha-grouped-list>
      ${
        this.helper
          ? html`<ha-input-helper-text>${this.helper}</ha-input-helper-text>`
          : nothing
      }
    `;
  }

  private _changed(ev: HASSDomTargetEvent<HaSwitch>) {
    const id = ev.target.dataset.api!;
    const current = this.value ? ensureArray(this.value) : [];
    fireEvent(this, "value-changed", {
      value: ev.target.checked
        ? [...current.filter((v) => v !== id), id]
        : current.filter((v) => v !== id),
    });
  }

  static styles = css`
    :host {
      display: block;
    }
    ha-input-helper-text {
      padding: 0;
      margin-top: var(--ha-space-1);
    }
    .headline {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--ha-space-2);
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-selector-llm_api": HaLlmApiSelector;
  }
}
