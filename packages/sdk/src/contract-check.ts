import type { VoiceSDK as ContractVoiceSDK } from '../../../contracts/sdk';
import { VoiceSDK } from './voice-sdk';

// Kiểm tra ở thời điểm biên dịch TypeScript: mã thật phải khớp hoàn toàn contracts/sdk.d.ts
type AssertAssignable<T, _U extends T> = true;
export type _CheckVoiceSDKContract = AssertAssignable<ContractVoiceSDK, VoiceSDK>;
