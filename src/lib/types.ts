export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface Extraction {
  vendorName: string | null;
  invoiceNumber: string | null;
  /** ISO yyyy-mm-dd */
  issueDate: string | null;
  /** ISO yyyy-mm-dd */
  dueDate: string | null;
  poNumber: string | null;
  /** ISO 4217 */
  currency: string | null;
  subtotal: number | null;
  tax: number | null;
  total: number | null;
  lineItems: LineItem[];
}

export interface PriceBaseline {
  id: string;
  item: string;
  currency: string;
  unitPrice: number;
}

export interface BillOnFile {
  vendor: string;
  invoiceNumber: string;
  currency: string;
  total: number;
  paidOn: string;
}

export interface AuditRules {
  /** Compared in the invoice's own currency. */
  autoApproveLimit: number;
  priceTolerancePct: number;
  requirePo: boolean;
  baselines: PriceBaseline[];
  billsOnFile: BillOnFile[];
}

export type CheckStatus = "pass" | "warn" | "fail" | "skipped";
export type CheckId = "price" | "duplicate" | "math" | "limit" | "po" | "fields";

export interface AuditCheck {
  id: CheckId;
  status: CheckStatus;
  title: string;
  detail: string;
  /** Indexes into lineItems this check flagged. */
  lines?: number[];
}

export type Verdict = "approved" | "review" | "anomaly";

export interface Audit {
  verdict: Verdict;
  headline: string;
  checks: AuditCheck[];
}

export interface LedgerRow {
  date: string | null;
  contact: string;
  reference: string;
  accountCode: string;
  accountName: string;
  net: number | null;
  tax: number | null;
  total: number | null;
  currency: string | null;
  status: "Ready to pay" | "Needs approval" | "On hold";
}

export interface Draft {
  kind: "approval_note" | "vendor_email";
  subject: string;
  body: string;
}

export interface Impact {
  manualMinutes: number;
  assistedMinutes: number;
  minutesSaved: number;
}

export type Mode = "live" | "demo";

export interface ProcessResult {
  mode: Mode;
  model: string | null;
  /** Set when a live run had to fall back to the built-in parser or template. */
  notice: string | null;
  extraction: Extraction;
  audit: Audit;
  ledger: LedgerRow;
  draft: Draft;
  impact: Impact;
}

export type PipelineEvent =
  | { type: "step"; step: 0 | 1 | 2 | 3; status: "running" | "done" }
  | { type: "partial"; data: Partial<ProcessResult> }
  | { type: "result"; data: ProcessResult }
  | { type: "error"; message: string };
