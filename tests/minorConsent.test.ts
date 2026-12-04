import { describe, expect, test } from "bun:test";
import { guardianRecordFields, hasGuardianEvidence, isUnder18Flag } from "../src/lib/minorConsent";

describe("under-18 consent data minimisation", () => {
  test("recognises only explicit under-18 roster indicators", () => {
    expect(isUnder18Flag("Yes")).toBe(true);
    expect(isUnder18Flag("u18")).toBe(true);
    expect(isUnder18Flag("No")).toBe(false);
    expect(isUnder18Flag("")).toBe(false);
  });

  test("requires a guardian name, relationship, and signed evidence", () => {
    expect(hasGuardianEvidence({ guardianName: "Amina", guardianRelationship: "Parent", guardianSigned: true })).toBe(true);
    expect(hasGuardianEvidence({ guardianName: "Amina", guardianRelationship: "Parent", guardianSigned: false })).toBe(false);
    expect(hasGuardianEvidence({ guardianName: "Amina", guardianRelationship: " ", guardianSigned: true })).toBe(false);
  });

  test("links the existing signed scan and stores no birth date or guardian ID", () => {
    const fields = guardianRecordFields(true, " Amina Otieno ", " Parent ", "registers/signed.pdf");
    expect(fields).toEqual({
      is_minor: true,
      guardian_full_name: "Amina Otieno",
      guardian_relationship: "Parent",
      guardian_signature_path: "registers/signed.pdf",
    });
    expect("date_of_birth" in fields).toBe(false);
    expect("guardian_id_number" in fields).toBe(false);
  });
});