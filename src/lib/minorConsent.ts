export interface GuardianEvidenceInput {
  guardianName?: string | null;
  guardianRelationship?: string | null;
  guardianSigned?: boolean;
}

export const isUnder18Flag = (value: unknown): boolean => {
  if (value === true || value === 1) return true;
  if (typeof value !== "string") return false;
  return ["yes", "y", "true", "1", "under 18", "under18", "u18"].includes(
    value.trim().toLowerCase(),
  );
};

export const hasGuardianEvidence = (input: GuardianEvidenceInput): boolean =>
  input.guardianSigned === true &&
  Boolean(input.guardianName?.trim()) &&
  Boolean(input.guardianRelationship?.trim());

export const guardianRecordFields = (
  isMinor: boolean,
  guardianName: string | null | undefined,
  guardianRelationship: string | null | undefined,
  signedEvidencePath: string | null | undefined,
) => ({
  is_minor: isMinor,
  guardian_full_name: isMinor ? guardianName?.trim() || null : null,
  guardian_relationship: isMinor ? guardianRelationship?.trim() || null : null,
  guardian_signature_path: isMinor ? signedEvidencePath || null : null,
});