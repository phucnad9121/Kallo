import { registerVoiceWidget } from './widget';

export * from './types';
export { TypedEventEmitter } from './events';
export { VoiceSDK } from './voice-sdk';
export { VoiceWidgetElementCtor, registerVoiceWidget } from './widget';

// Tự động đăng ký thẻ <voice-widget> khi nhúng file IIFE bằng thẻ <script>
registerVoiceWidget();
