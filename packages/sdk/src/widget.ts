import { defineCustomElement } from 'vue';
import VoiceWidgetCe from './VoiceWidget.ce.vue';

export const VoiceWidgetElementCtor = defineCustomElement(VoiceWidgetCe);

export function registerVoiceWidget(tagName = 'voice-widget'): void {
  if (typeof customElements !== 'undefined' && !customElements.get(tagName)) {
    customElements.define(tagName, VoiceWidgetElementCtor);
  }
}
