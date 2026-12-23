import {getSignatureInputs} from './astro-engine/realEphemeris.js';
import {buildSignature,shiftDate,type SignatureInputs} from './astro-signature.ts';
export function signatureForDate(date:string){return buildSignature(getSignatureInputs(date) as unknown as SignatureInputs)}
export function signatureWindow(date:string,days=75){return Array.from({length:days},(_,i)=>signatureForDate(shiftDate(date,i)))}
