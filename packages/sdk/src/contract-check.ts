import type { VoiceSDK as ContractVoiceSDK } from '../../../contracts/sdk';
import { VoiceSDK } from './voice-sdk';

// Kiểm tra ở thời điểm biên dịch TypeScript: mã thật phải khớp hoàn toàn contracts/sdk.d.ts
type AssertAssignable<T, _U extends T> = true;
export type _CheckVoiceSDKContract = AssertAssignable<ContractVoiceSDK, VoiceSDK>;

// Driver CRM: code thật phải khớp kiểu công bố trong types/crm.d.ts (đi kèm package npm).
import type * as CrmContract from '../types/crm';
import * as Crm from './crm';
export type _CheckCrmCreate = AssertAssignable<typeof CrmContract.createCrmDriver, typeof Crm.createCrmDriver>;
export type _CheckCrmRegister = AssertAssignable<typeof CrmContract.registerCrmDriver, typeof Crm.registerCrmDriver>;
export type _CheckCrmToken = AssertAssignable<typeof CrmContract.tokenFromCredentials, typeof Crm.tokenFromCredentials>;
export type _CheckCrmDriver = AssertAssignable<CrmContract.CrmSoftphoneDriver, Crm.CrmSoftphoneDriver>;
