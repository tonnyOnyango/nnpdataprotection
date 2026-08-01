/** Official academic departments of The Nyamira National Polytechnic. */
export const DEPARTMENTS = [
  "Agriculture & Environmental Studies",
  "Building & Civil Engineering",
  "Computing & Informatics",
  "Electrical & Electronic Engineering",
  "Business & Entrepreneurship",
  "Fashion Design & Cosmetology",
  "Hospitality",
  "Mechanical Engineering",
] as const;

export type Department = (typeof DEPARTMENTS)[number];

export const CONSENT_METHODS = [
  { value: "signed_register", label: "Signed Register" },
  { value: "online_form", label: "Online Form" },
  { value: "scanned_form", label: "Scanned Form" },
  { value: "digital_signature", label: "Digital Signature" },
] as const;

export const consentMethodLabel = (v?: string | null) =>
  CONSENT_METHODS.find((m) => m.value === v)?.label || v || "—";