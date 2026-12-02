// The standard quote form. Keep in step with docs/quote-form.md.
// "required": the quote is rejected without it. "expected": flagged as missing on the comparison
// page when blank (0 means "not charged"; blank means "not stated"). "optional": never flagged.

export type LineSpec = {
  code: string;
  label: string;
  need: "required" | "expected" | "optional";
  isDiscount?: boolean;
};

export const LINE_SPECS: readonly LineSpec[] = [
  { code: "ex_showroom", label: "Ex-showroom price (incl. GST)", need: "required" },
  { code: "registration", label: "Road tax and registration", need: "expected" },
  { code: "insurance", label: "Insurance", need: "expected" },
  { code: "tcs", label: "TCS", need: "expected" },
  { code: "fastag", label: "FASTag", need: "expected" },
  { code: "handling", label: "Handling / logistics charges", need: "expected" },
  { code: "accessories", label: "Accessories", need: "optional" },
  { code: "warranty", label: "Extended warranty", need: "optional" },
  { code: "other", label: "Other charges", need: "optional" },
  { code: "discount", label: "Discount (subtracted)", need: "optional", isDiscount: true },
];
