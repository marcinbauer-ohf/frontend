/* eslint-disable lit/prefer-static-styles */
import { mdiHelpCircleOutline, mdiOpenInNew } from "@mdi/js";
import type { PropertyValues } from "lit";
import { html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import punycode from "punycode";
import { applyThemesOnElement } from "../common/dom/apply_themes_on_element";
import { listenMediaQuery } from "../common/dom/media_query";
import { extractSearchParamsObject } from "../common/url/search-params";
import "../components/ha-alert";
import "../components/ha-button";
import "../components/ha-icon-button";
import "../components/ha-svg-icon";
import type { AuthProvider, AuthUrlSearchParams } from "../data/auth";
import { fetchAuthProviders } from "../data/auth";
import { litLocalizeLiteMixin } from "../mixins/lit-localize-lite-mixin";
import { provideLiteI18nMixin } from "../mixins/provide-lite-i18n-mixin";
import { registerServiceWorker } from "../util/register-service-worker";
import "./ha-auth-flow";

import("./ha-pick-auth-provider");

const appNames = {
  "https://home-assistant.io/iOS": "iOS",
  "https://home-assistant.io/android": "Android",
};

@customElement("ha-authorize")
export class HaAuthorize extends provideLiteI18nMixin(
  litLocalizeLiteMixin(LitElement)
) {
  @property({ attribute: false }) public clientId?: string;

  @property({ attribute: false }) public redirectUri?: string;

  @property({ attribute: false }) public oauth2State?: string;

  @property({ attribute: false }) public codeChallenge?: string;

  @property({ attribute: false }) public codeChallengeMethod?: string;

  @property({ attribute: false }) public responseType?: string;

  @property({ attribute: false }) public translationFragment = "page-authorize";

  @state() private _authProvider?: AuthProvider;

  @state() private _authProviders?: AuthProvider[];

  @state() private _preselectStoreToken = false;

  @state() private _ownInstance = false;

  @state() private _error?: string;

  @state() private _narrow = false;

  private _unsubNarrow?: () => void;

  constructor() {
    super();
    const query = extractSearchParamsObject() as AuthUrlSearchParams;
    if (query.client_id) {
      this.clientId = query.client_id;
    }
    if (query.redirect_uri) {
      this.redirectUri = query.redirect_uri;
    }
    this.oauth2State = query.state;
    this.codeChallenge = query.code_challenge;
    this.codeChallengeMethod = query.code_challenge_method;
    this.responseType = query.response_type;
  }

  protected render() {
    if (this._error) {
      return html`
        <style>
          ha-authorize ha-alert {
            display: block;
            margin: 16px 0;
            background-color: var(--primary-background-color, #fafafa);
          }
        </style>
        <ha-alert alert-type="error"
          >${this._error} ${this.redirectUri}</ha-alert
        >
      `;
    }

    const inactiveProviders = this._authProviders?.filter(
      (prv) => prv !== this._authProvider
    );

    const app = this.clientId && this.clientId in appNames;

    return html`
      <style>
        ha-pick-auth-provider {
          display: block;
          margin-top: 24px;
        }
        ha-auth-flow {
          display: flex;
          justify-content: center;
          flex-direction: column;
          align-items: center;
        }
        ha-alert {
          display: block;
          margin: 16px 0;
          background-color: var(--primary-background-color, #fafafa);
        }
        p {
          font-size: var(--ha-font-size-m);
          line-height: var(--ha-line-height-normal);
        }
        /* Text outside the card sits on the dark background in both modes. */
        .card-content,
        .footer {
          color: var(--ha-color-neutral-90);
          --wa-color-neutral-on-normal: var(--ha-color-neutral-90);
        }
        .footer {
          position: fixed;
          top: calc(var(--ha-space-5) + var(--safe-area-inset-top, 0px));
          inset-inline-end: calc(
            var(--ha-space-5) + var(--safe-area-inset-right, 0px)
          );
          display: flex;
          align-items: center;
          gap: var(--ha-space-2);
        }
        @media (min-width: 600px) {
          .footer {
            top: auto;
            bottom: var(--ha-space-5);
            inset-inline-end: var(--ha-space-5);
          }
        }
        .footer ha-svg-icon {
          --mdc-icon-size: var(--ha-space-5);
        }
        h1 {
          font-size: var(--ha-font-size-3xl);
          font-weight: var(--ha-font-weight-bold);
          margin-top: 0;
          margin-bottom: var(--ha-space-8);
        }
      </style>

      ${
        !this._ownInstance
          ? html`<ha-alert .alertType=${app ? "info" : "warning"}>
              ${
                app
                  ? this.localize("ui.panel.page-authorize.authorizing_app", {
                      app: appNames[this.clientId!],
                    })
                  : this.localize(
                      "ui.panel.page-authorize.authorizing_client",
                      {
                        clientId: html`<b
                          >${
                            this.clientId
                              ? punycode.toASCII(this.clientId)
                              : this.clientId
                          }</b
                        >`,
                      }
                    )
              }
            </ha-alert>`
          : nothing
      }

      <div class="card-content">
        ${
          !this._authProvider
            ? html`<p>
                ${this.localize("ui.panel.page-authorize.initializing")}
              </p> `
            : html`<ha-auth-flow
                  .clientId=${this.clientId}
                  .redirectUri=${this.redirectUri}
                  .oauth2State=${this.oauth2State}
                  .codeChallenge=${this.codeChallenge}
                  .codeChallengeMethod=${this.codeChallengeMethod}
                  .responseType=${this.responseType}
                  .authProvider=${this._authProvider}
                  .initStoreToken=${this._preselectStoreToken}
                ></ha-auth-flow>
                ${
                  inactiveProviders!.length > 0
                    ? html`
                        <ha-pick-auth-provider
                          .clientId=${this.clientId}
                          .authProviders=${inactiveProviders!}
                          @pick-auth-provider=${this._handleAuthProviderPick}
                        ></ha-pick-auth-provider>
                      `
                    : ""
                }`
        }
      </div>
      <div class="footer">
        <ha-language-picker
          .value=${this.language}
          .label=${this._narrow ? undefined : ""}
          .buttonStyle=${!this._narrow}
          .iconButton=${this._narrow}
          native-name
          @value-changed=${this._languageChanged}
        ></ha-language-picker>
        ${
          this._narrow
            ? html`<ha-icon-button
                .path=${mdiHelpCircleOutline}
                .label=${this.localize("ui.panel.page-authorize.help")}
                href="https://www.home-assistant.io/docs/authentication/"
                target="_blank"
                rel="noreferrer noopener"
              ></ha-icon-button>`
            : html`<ha-button
                appearance="plain"
                variant="neutral"
                href="https://www.home-assistant.io/docs/authentication/"
                target="_blank"
                rel="noreferrer noopener"
              >
                ${this.localize("ui.panel.page-authorize.help")}
                <ha-svg-icon slot="end" .path=${mdiOpenInNew}></ha-svg-icon>
              </ha-button>`
        }
      </div>
    `;
  }

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this._unsubNarrow = listenMediaQuery("(max-width: 599px)", (matches) => {
      this._narrow = matches;
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._unsubNarrow?.();
    this._unsubNarrow = undefined;
  }

  protected firstUpdated(changedProps: PropertyValues<this>) {
    super.firstUpdated(changedProps);

    if (!this.redirectUri) {
      this._error = "Invalid redirect URI";
      return;
    }

    let url: URL;

    try {
      url = new URL(this.redirectUri);
    } catch (_err) {
      this._error = "Invalid redirect URI";
      return;
    }

    if (
      // eslint-disable-next-line no-script-url
      ["javascript:", "data:", "vbscript:", "file:", "about:"].includes(
        url.protocol
      )
    ) {
      this._error = "Invalid redirect URI";
      return;
    }

    this._fetchAuthProviders();

    if (matchMedia("(prefers-color-scheme: dark)").matches) {
      applyThemesOnElement(
        document.documentElement,
        {
          default_theme: "default",
          default_dark_theme: null,
          themes: {},
          darkMode: true,
          theme: "default",
        },
        undefined,
        undefined,
        true
      );
    }

    // If we are logging into the instance that is hosting this auth form
    // we will register the service worker to start preloading.
    if (url.host === location.host) {
      this._ownInstance = true;
      registerServiceWorker(this, false);
    }

    import("../components/ha-language-picker");
  }

  protected updated(changedProps: PropertyValues<this>) {
    super.updated(changedProps);
    if (changedProps.has("language")) {
      document.querySelector("html")!.setAttribute("lang", this.language!);
    }
  }

  private async _fetchAuthProviders() {
    // Fetch auth providers
    try {
      // We prefetch this data on page load in authorize.html.template for modern builds
      const response = await ((window as any).providersPromise ||
        fetchAuthProviders());
      const authProviders = await response.json();

      // Forward to main screen which will redirect to right onboarding page.
      if (
        response.status === 400 &&
        authProviders.code === "onboarding_required"
      ) {
        location.href = `/onboarding.html${location.search}`;
        return;
      }

      if (authProviders.providers.length === 0) {
        this._error = "No auth providers returned. Unable to finish login.";
        return;
      }

      this._authProviders = authProviders.providers;
      this._authProvider = authProviders.providers[0];
      this._preselectStoreToken = authProviders.preselect_remember_me;
    } catch (err: any) {
      this._error = "Unable to fetch auth providers.";
      // eslint-disable-next-line
      console.error("Error loading auth providers", err);
    }
  }

  private async _handleAuthProviderPick(ev) {
    this._authProvider = ev.detail;
  }

  private _languageChanged(ev: CustomEvent) {
    const language = ev.detail.value;
    this.language = language;

    try {
      window.localStorage.setItem("selectedLanguage", JSON.stringify(language));
    } catch (_err: any) {
      // Ignore
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-authorize": HaAuthorize;
  }
}
