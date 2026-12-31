import { z } from "zod";

import { MAX_DOCUMENT_CHARS } from "./limits";

export const requestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Paste an invoice or pick a sample first.")
    .max(MAX_DOCUMENT_CHARS, `That document is too long. Keep it under ${MAX_DOCUMENT_CHARS.toLocaleString("en-US")} characters.`),
  rules: z.object({
    autoApproveLimit: z.number().min(0).max(1e9),
    priceTolerancePct: z.number().min(0).max(100),
    requirePo: z.boolean(),
    baselines: z
      .array(z.object({ id: z.string().max(60), item: z.string().max(120), currency: z.string().regex(/^[A-Z]{3}$/), unitPrice: z.number().min(0).max(1e9) }))
      .max(100),
    billsOnFile: z
      .array(z.object({ vendor: z.string().max(120), invoiceNumber: z.string().max(60), currency: z.string().regex(/^[A-Z]{3}$/), total: z.number(), paidOn: z.iso.date() }))
      .max(100),
  }),
});

/** What Claude returns. Mirrors `Extraction`. */
export const extractionSchema = z.object({
  vendorName: z.string().nullable().describe("The business that issued the document, not the customer"),
  invoiceNumber: z.string().nullable(),
  issueDate: z.string().nullable().describe("yyyy-mm-dd"),
  dueDate: z.string().nullable().describe("yyyy-mm-dd. Work it out from terms such as Net 30 if no date is printed"),
  poNumber: z.string().nullable(),
  currency: z.string().nullable().describe("ISO 4217 code"),
  subtotal: z.number().nullable().describe("Before tax"),
  tax: z.number().nullable(),
  total: z.number().nullable(),
  lineItems: z.array(
    z.object({
      description: z.string(),
      quantity: z.number(),
      unitPrice: z.number(),
      amount: z.number().describe("Line amount before tax, exactly as printed"),
    }),
  ),
});

export const draftSchema = z.object({ subject: z.string(), body: z.string() });
