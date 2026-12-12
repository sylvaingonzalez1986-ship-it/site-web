import { describe, expect, it } from "vitest";
import { invoiceAvailability, matchesInvoiceReceipt, parseInvoiceCommand } from "./kanab-quest-invoice-confirmation";
import { clearFinanceRecovery, readFinanceRecovery, saveFinanceRecovery } from "./kanab-quest-finance-recovery";

const requestKey = "22222222-2222-4222-8222-222222222222";
const command = { action: "pay-all-invoices", expectedCents: 8500, requestKey };
const receipt = { action: command.action, paidCents: 8500, cashAfterCents: 500, replayed: false };
describe("Factures · preuve du paiement", () => {
  it.each([null, {}, { ...receipt, action: "pay-lab" }, { ...receipt, paidCents: 8501 }, { ...receipt, cashAfterCents: null }, { ...receipt, replayed: 1 }])("refuse un reçu incomplet ou étranger %j", body => {
    expect(matchesInvoiceReceipt(command, body)).toBe(false);
  });
  it("valide les quatre reçus et leur rejeu", () => {
    expect(matchesInvoiceReceipt(command, receipt)).toBe(true);
    expect(matchesInvoiceReceipt(command, { ...receipt, replayed: true })).toBe(true);
    for (const action of ["pay-lab", "pay-supplier"]) {
      expect(matchesInvoiceReceipt({ ...command, action, invoiceId: "example" }, { action, paidCents: 8500 })).toBe(true);
      expect(parseInvoiceCommand({ ...command, action })).toBeNull();
    }
    expect(matchesInvoiceReceipt({ ...command, action: "pay-energy" }, { paidCents: 8500, cashAfterCents: 500, replayed: false })).toBe(true);
    expect(matchesInvoiceReceipt({ ...command, action: "pay-energy" }, receipt)).toBe(false);
    expect(parseInvoiceCommand({ ...command, action: "buy-computer" })).toBeNull();
  });
  it("ne remplace pas un dossier au rechargement et sépare les comptes", () => {
    const data = new Map<string, string>();
    const store = { getItem: (key:string) => data.get(key) ?? null, setItem: (key:string, value:string) => { data.set(key, value); }, removeItem: (key:string) => { data.delete(key); } };
    const saved = saveFinanceRecovery(store, { version: 1, scope: "invoices", ownerId: "test", sentAt: new Date().toISOString(), summary: "85 €", command });
    expect(readFinanceRecovery(store, "autre", "invoices")).toBeNull();
    expect(saveFinanceRecovery(store, { ...saved, command: { ...command, expectedCents: 9900 } }).command).toEqual(command);
    clearFinanceRecovery(store, saved);
    expect(readFinanceRecovery(store, "test", "invoices")).toBeNull();
  });
  it.each([[0,1500],[1000,500],[1500,0],[8500,0]])("fonds %i centimes : manque réel %i", (cash, shortfall) => {
    expect(invoiceAvailability(cash,[0,1500,3000,4000])).toEqual({ minimum: 1500, shortfall });
    expect(invoiceAvailability(cash,[])).toBeNull();
  });
});
