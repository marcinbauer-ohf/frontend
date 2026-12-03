import { mdiPlayCircleOutline } from "@mdi/js";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import memoizeOne from "memoize-one";
import { fireEvent } from "../../../../common/dom/fire_event";
import type { LocalizeKeys } from "../../../../common/translations/localize";
import "../../../../components/buttons/ha-progress-button";
import "../../../../components/ha-form/ha-form";
import type { AssistPipeline } from "../../../../data/assist_pipeline";
import { convertTextToSpeech } from "../../../../data/tts";
import type { HomeAssistant } from "../../../../types";
import { getTranslation } from "../../../../util/common-translation";
import { showToast } from "../../../../util/toast";

@customElement("assist-pipeline-detail-tts")
export class AssistPipelineDetailTTS extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public data?: Partial<AssistPipeline>;

  @state() private _supportedLanguages?: string[];

  @state() private _playing = false;

  private _schema = memoizeOne(
    (language?: string, supportedLanguages?: string[]) =>
      [
        {
          name: "",
          type: "grid",
          schema: [
            {
              name: "tts_engine",
              selector: {
                tts: {
                  language,
                },
              },
            },
            supportedLanguages?.length
              ? {
                  name: "tts_language",
                  required: true,
                  selector: {
                    language: { languages: supportedLanguages, no_sort: true },
                  },
                }
              : { name: "", type: "constant" },
          ] as const,
        },
      ] as const
  );

  // Rendered apart from the grid so the play button can sit next to it
  private _voiceSchema = [
    {
      name: "tts_voice",
      selector: { tts_voice: {} },
      context: { language: "tts_language", engineId: "tts_engine" },
      required: true,
    },
  ] as const;

  private _computeLabel = (schema): string =>
    schema.name
      ? this.hass.localize(
          `ui.panel.config.voice_assistants.assistants.pipeline.detail.form.${schema.name}` as LocalizeKeys
        )
      : "";

  protected render() {
    return html`
      <div class="section">
        <div class="content">
          <div class="intro">
            <h3>
              ${this.hass.localize(
                `ui.panel.config.voice_assistants.assistants.pipeline.detail.steps.tts.title`
              )}
            </h3>
            <p>
              ${this.hass.localize(
                `ui.panel.config.voice_assistants.assistants.pipeline.detail.steps.tts.description`
              )}
            </p>
          </div>
          <ha-form
            .schema=${this._schema(
              this.data?.language,
              this._supportedLanguages
            )}
            .data=${this.data}
            .hass=${this.hass}
            .computeLabel=${this._computeLabel}
            @supported-languages-changed=${this._supportedLanguagesChanged}
          ></ha-form>
          <div class="voice">
            <ha-form
              .schema=${this._voiceSchema}
              .data=${this.data}
              .hass=${this.hass}
              .computeLabel=${this._computeLabel}
            ></ha-form>
            ${
              this.data?.tts_engine
                ? html`<ha-progress-button
                    .progress=${this._playing}
                    .iconPath=${mdiPlayCircleOutline}
                    @click=${this._preview}
                  >
                    ${this.hass.localize("ui.dialogs.tts-try.play")}
                  </ha-progress-button>`
                : nothing
            }
          </div>
        </div>
      </div>
    `;
  }

  // Sample sentence in the assistant's language, not the interface language
  private async _sampleMessage(): Promise<string> {
    const language = this.data?.language;
    if (language && language !== this.hass.locale.language) {
      try {
        const { data } = await getTranslation(null, language, false);
        if (data["ui.dialogs.tts-try.message_example"]) {
          return data["ui.dialogs.tts-try.message_example"];
        }
      } catch (_err) {
        // No translation for this language, use the interface language
      }
    }
    return this.hass.localize("ui.dialogs.tts-try.message_example");
  }

  private async _preview() {
    const engine = this.data?.tts_engine;
    if (!engine) return;

    this._playing = true;
    // Create and start audio inside the click so Safari allows playback
    const audio = new Audio();
    audio.play();
    try {
      const { path } = await convertTextToSpeech(this.hass, {
        platform: engine,
        message: await this._sampleMessage(),
        language: this.data?.tts_language || undefined,
        options: { voice: this.data?.tts_voice || undefined },
      });
      audio.src = path;
    } catch (err: any) {
      this._playing = false;
      showToast(this, {
        message: this.hass.localize("ui.dialogs.tts-try.error_loading", {
          error: err.error || err.body || err,
        }),
      });
      return;
    }
    audio.addEventListener("canplaythrough", () => audio.play());
    audio.addEventListener("playing", () => {
      this._playing = false;
    });
    audio.addEventListener("error", () => {
      this._playing = false;
      showToast(this, {
        message: this.hass.localize("ui.dialogs.tts-try.error_playing"),
      });
    });
  }

  private _supportedLanguagesChanged(ev) {
    this._supportedLanguages = ev.detail.value;

    if (
      !this.data?.tts_language ||
      !this._supportedLanguages?.includes(this.data?.tts_language)
    ) {
      // wait for update of conversation_engine
      setTimeout(() => {
        const value = { ...this.data };
        value.tts_language = this._supportedLanguages?.[0] ?? null;
        fireEvent(this, "value-changed", { value });
      }, 0);
    }
  }

  static styles = css`
    .section {
      border: 1px solid var(--divider-color);
      border-radius: var(--ha-border-radius-md);
    }
    .content {
      padding: 16px;
    }
    .intro {
      margin-bottom: 16px;
    }
    h3 {
      font-size: var(--ha-font-size-xl);
      font-weight: var(--ha-font-weight-normal);
      line-height: var(--ha-line-height-condensed);
      margin-top: 0;
      margin-bottom: 4px;
    }
    p {
      color: var(--secondary-text-color);
      font-size: var(--ha-font-size-s);
      margin-top: 0;
      margin-bottom: 0;
    }
    .voice {
      display: flex;
      align-items: center;
      gap: var(--ha-space-2);
      margin-top: var(--ha-space-6);
    }
    .voice ha-form {
      flex: 1;
      min-width: 0;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "assist-pipeline-detail-tts": AssistPipelineDetailTTS;
  }
}
