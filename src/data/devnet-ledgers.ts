import type { DevnetLedger } from '../types/devnet-ledger';

const modules = import.meta.glob('./devnet-ledgers/*.json', { eager: true });

const ledgers = new Map<string, DevnetLedger>(
  Object.values(modules).map((mod) => {
    const ledger = (mod as { default: DevnetLedger }).default;
    return [ledger.devnet, ledger];
  }),
);

/** The Discord-derived scope and timeline history for a devnet, if one exists. */
export function getDevnetLedger(id: string): DevnetLedger | undefined {
  return ledgers.get(id);
}
