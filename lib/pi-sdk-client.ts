'use client';

type PiPayment = {
  identifier: string;
  transaction?: { txid?: string } | null;
};
type PiPaymentData = {
  amount: number;
  memo: string;
  metadata: Record<string, string | number | boolean>;
};
type PiPaymentCallbacks = {
  onReadyForServerApproval: (paymentId: string) => void | Promise<void>;
  onReadyForServerCompletion: (paymentId: string, txid: string) => void | Promise<void>;
  onCancel: (paymentId: string) => void;
  onError: (error: Error, payment?: PiPayment) => void;
};
type PiSdk = {
  init: (config: { version: string; sandbox: boolean }) => Promise<void> | void;
  authenticate: (scopes: string[], onIncompletePaymentFound: (payment: PiPayment) => void) => Promise<{ accessToken: string; user?: { uid?: string; username?: string; wallet_address?: string } }>;
  createPayment: (paymentData: PiPaymentData, callbacks: PiPaymentCallbacks) => void;
  signIn?: (options: { clientId: string; redirectUri: string; scopes?: string[]; state?: string }) => void;
};
type PiWindowState = Window & { __foresightPiSdkInit?: Promise<void> };
declare global { interface Window { Pi?: PiSdk; __foresightPiSdkInit?: Promise<void>; } }

/** Initialize the separately registered Pi app explicitly outside Sandbox. */
export async function initializePiSdk(): Promise<void> {
  if (typeof window === 'undefined' || !window.Pi) throw new Error('Pi SDK is not available in this browser.');
  const state = window as PiWindowState;
  if (state.__foresightPiSdkInit) return state.__foresightPiSdkInit;
  const initialization = Promise.resolve(window.Pi.init({ version: '2.0', sandbox: false })).then(() => undefined);
  state.__foresightPiSdkInit = initialization;
  try { await initialization; } catch (error) { delete state.__foresightPiSdkInit; throw error; }
}
