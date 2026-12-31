import type { AuditRules } from "./types";

export interface Sample {
  id: string;
  title: string;
  text: string;
}

/** Fictional documents. The .example domain is reserved and never resolves. */
export const SAMPLES: Sample[] = [
  {
    id: "duplicate",
    title: "Duplicate Bill",
    text: `Subject: RESENDING - did you get this one??
From: Apex Logistics <billing@apexlogistics.example>

hi, not sure this was paid so sending again

INVOICE
Invoice No: INV-4092
Issued:     Dec 1, 2026
Due:        Dec 31, 2026
PO-3318

Pallet freight, Dallas hub    5  x  $400.00   $2,000.00
Fuel surcharge                1  x  $250.00     $250.00

Subtotal                     $2,250.00
Sales tax                      $200.00
Total USD                    $2,450.00

pls pay by bank transfer, thanks!`,
  },
  {
    id: "price-hike",
    title: "Price Jump",
    text: `Fwd: FW: Dec delivery - invoice
From: Accounts <billing@harborpine.example>

hi, pasting this below since the pdf wouldnt attach.
pls process this week, thx!!

Harbor & Pine Packaging Co.
2210 Dockside Ave, Tacoma WA 98421

Invoice #: HP-10482        PO: 4500871
Date: 12/14/2026           Due: 01/13/2027  (Net 30)

ITEM                          QTY    UNIT     AMOUNT
Corrugated mailer box 12x9  2,400    0.57   1,368.00
Kraft paper roll 24"           12   38.00     456.00
Packing tape, case of 36        8   54.50     436.00
Freight, Tacoma to Reno         1   85.00      85.00

                         Subtotal           2,345.00
                         Sales tax 8.25%      193.46
                         TOTAL DUE USD     $2,538.46

*pricing per updated Q1 schedule. remit by ACH.`,
  },
  {
    id: "clean",
    title: "Clean Receipt",
    text: `Nordhaven Office Supply GmbH
Speicherstrasse 41, 20457 Hamburg

Invoice number: NH-2026-0918
Invoice date:   10 December 2026
Payment due:    9 January 2027
Your PO:        PO-7742

Description                 Qty    Price     Amount
A4 copy paper, carton        20    24.90     498.00
Laser toner, black            4    89.50     358.00
Ergonomic desk chair          3   189.00     567.00
Monitor arm, single           5    64.00     320.00
Label roll, 62 mm            10     7.20      72.00

Net total                               EUR 1,815.00
VAT 19%                                 EUR   344.85
Invoice total                           EUR 2,159.85

Thank you for your order.`,
  },
];

export const DEFAULT_RULES: AuditRules = {
  autoApproveLimit: 2500,
  priceTolerancePct: 3,
  requirePo: true,
  baselines: [
    { id: "b1", item: "Corrugated mailer box", currency: "USD", unitPrice: 0.5 },
    { id: "b2", item: "Kraft paper roll", currency: "USD", unitPrice: 38 },
    { id: "b3", item: "Packing tape case", currency: "USD", unitPrice: 54.5 },
    { id: "b4", item: "Freight", currency: "USD", unitPrice: 85 },
    { id: "b5", item: "Pallet freight", currency: "USD", unitPrice: 400 },
    { id: "b6", item: "Fuel surcharge", currency: "USD", unitPrice: 250 },
    { id: "b7", item: "A4 copy paper", currency: "EUR", unitPrice: 24.9 },
    { id: "b8", item: "Laser toner", currency: "EUR", unitPrice: 89.5 },
    { id: "b9", item: "Ergonomic desk chair", currency: "EUR", unitPrice: 189 },
    { id: "b10", item: "Monitor arm", currency: "EUR", unitPrice: 64 },
    { id: "b11", item: "Label roll", currency: "EUR", unitPrice: 7.2 },
  ],
  billsOnFile: [
    { vendor: "Apex Logistics", invoiceNumber: "INV-4092", currency: "USD", total: 2450, paidOn: "2026-12-14" },
    { vendor: "Harbor & Pine Packaging", invoiceNumber: "HP-10391", currency: "USD", total: 2286.03, paidOn: "2026-11-20" },
    { vendor: "Nordhaven Office Supply", invoiceNumber: "NH-2026-0844", currency: "EUR", total: 1184.05, paidOn: "2026-11-27" },
  ],
};
