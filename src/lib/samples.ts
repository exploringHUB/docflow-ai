import type { AuditRules } from "./types";

export interface Sample {
  id: string;
  title: string;
  hint: string;
  text: string;
}

/** Fictional documents. The .example domain is reserved and never resolves. */
export const SAMPLES: Sample[] = [
  {
    id: "price-hike",
    title: "Supplier Invoice with Hidden 14% Price Hike",
    hint: "US packaging supplier, USD",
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
    id: "duplicate",
    title: "Duplicate Contractor Bill",
    hint: "Australian electrician, AUD",
    text: `RESENDING - not sure if you got this one??

TAX INVOICE
Brightwater Electrical Pty Ltd
Unit 4, 18 Foundry Rd, Marrickville NSW

Inv. No:  INV 2047
Issued:   24 Nov 2026
Due:      8 Dec 2026
Bill to:  Accounts Payable
PO-3318

Switchboard repair labour   14 hrs @ $95.00   $1,330.00
After-hours callout fee      1  x  $120.00     $120.00

Subtotal (ex GST)    $1,450.00
GST 10%              $145.00
Total AUD            $1,595.00

Pls pay by bank transfer, ref INV 2047. Cheers`,
  },
  {
    id: "clean",
    title: "Clean Multi-Line Vendor Invoice",
    hint: "German office supplier, EUR",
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
    { id: "b5", item: "Switchboard repair labour", currency: "AUD", unitPrice: 95 },
    { id: "b6", item: "After-hours callout", currency: "AUD", unitPrice: 120 },
    { id: "b7", item: "A4 copy paper", currency: "EUR", unitPrice: 24.9 },
    { id: "b8", item: "Laser toner", currency: "EUR", unitPrice: 89.5 },
    { id: "b9", item: "Ergonomic desk chair", currency: "EUR", unitPrice: 189 },
    { id: "b10", item: "Monitor arm", currency: "EUR", unitPrice: 64 },
    { id: "b11", item: "Label roll", currency: "EUR", unitPrice: 7.2 },
  ],
  billsOnFile: [
    { vendor: "Brightwater Electrical", invoiceNumber: "INV-2047", currency: "AUD", total: 1595, paidOn: "2026-12-04" },
    { vendor: "Harbor & Pine Packaging", invoiceNumber: "HP-10391", currency: "USD", total: 2286.03, paidOn: "2026-11-20" },
    { vendor: "Nordhaven Office Supply", invoiceNumber: "NH-2026-0844", currency: "EUR", total: 1184.05, paidOn: "2026-11-27" },
  ],
};
