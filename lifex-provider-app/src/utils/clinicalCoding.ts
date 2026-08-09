// SPDX-License-Identifier: Apache-2.0
//
// Curated, hardcoded clinical coding reference for demo/capstone use.
//
// SCOPE: this app is operable for clinical documentation — recording
// diagnoses and prescribed medications — WITHOUT billing, lab ordering, or
// general orders (ServiceRequest). Those were explicitly descoped. This file
// exists so diagnoses and medications are still recorded with real,
// standardized codes rather than free text, even though PhilHealth billing
// codes (RVS) and lab-order integration are out of scope.
//
// The self-hosted Medplum server has no external terminology service
// configured (SNOMED CT and full ICD-10/RxNorm ValueSet lookups both fail),
// so this is a small fixed subset, not a full ValueSet. Before any real
// clinical/production use, this should be replaced with either a
// self-hosted ICD-10-CM ValueSet + a proper PNDF-aligned medication
// ValueSet loaded onto the server, or a more complete curated list
// reviewed by clinical staff.

import type { CodeableConcept, Dosage } from '@medplum/fhirtypes';

export interface CodingOption {
  code: string;
  display: string;
  /** Optional grouping label shown in the dropdown, e.g. "Respiratory". */
  category?: string;
}

// -----------------------------------------------------------------------
// ICD-10 diagnosis codes — for Condition.code
// System URI matches Medplum/HL7's standard ICD-10 CodeSystem identifier.
// -----------------------------------------------------------------------

export const ICD10_SYSTEM = 'http://hl7.org/fhir/sid/icd-10';

export const ICD10_DIAGNOSIS_CODES: CodingOption[] = [
  // Respiratory
  { code: 'J18.9', display: 'Pneumonia, unspecified organism', category: 'Respiratory' },
  { code: 'J20.9', display: 'Acute bronchitis, unspecified', category: 'Respiratory' },
  { code: 'J06.9', display: 'Acute upper respiratory infection, unspecified', category: 'Respiratory' },
  { code: 'J45.909', display: 'Asthma, unspecified, uncomplicated', category: 'Respiratory' },
  { code: 'J44.9', display: 'Chronic obstructive pulmonary disease, unspecified', category: 'Respiratory' },
  { code: 'J02.9', display: 'Acute pharyngitis, unspecified', category: 'Respiratory' },

  // Cardiovascular
  { code: 'I10', display: 'Essential (primary) hypertension', category: 'Cardiovascular' },
  { code: 'I50.9', display: 'Heart failure, unspecified', category: 'Cardiovascular' },
  { code: 'I25.10', display: 'Atherosclerotic heart disease, without angina pectoris', category: 'Cardiovascular' },

  // Endocrine / Metabolic
  { code: 'E11.9', display: 'Type 2 diabetes mellitus, without complications', category: 'Endocrine' },
  { code: 'E10.9', display: 'Type 1 diabetes mellitus, without complications', category: 'Endocrine' },
  { code: 'E03.9', display: 'Hypothyroidism, unspecified', category: 'Endocrine' },
  { code: 'E66.9', display: 'Obesity, unspecified', category: 'Endocrine' },

  // Gastrointestinal
  { code: 'A09', display: 'Infectious gastroenteritis and colitis, unspecified', category: 'Gastrointestinal' },
  { code: 'K27.9', display: 'Peptic ulcer, site unspecified', category: 'Gastrointestinal' },
  { code: 'K29.70', display: 'Gastritis, unspecified, without bleeding', category: 'Gastrointestinal' },
  { code: 'K35.80', display: 'Unspecified acute appendicitis', category: 'Gastrointestinal' },
  { code: 'K80.20', display: 'Calculus of gallbladder without cholecystitis', category: 'Gastrointestinal' },

  // Genitourinary
  { code: 'N39.0', display: 'Urinary tract infection, site not specified', category: 'Genitourinary' },
  { code: 'N18.9', display: 'Chronic kidney disease, unspecified', category: 'Genitourinary' },

  // Infectious disease (regionally common)
  { code: 'A97.0', display: 'Dengue fever without warning signs', category: 'Infectious Disease' },
  { code: 'A97.1', display: 'Dengue fever with warning signs', category: 'Infectious Disease' },
  { code: 'A90', display: 'Dengue fever [classic dengue]', category: 'Infectious Disease' },
  { code: 'A15.0', display: 'Tuberculosis of lung', category: 'Infectious Disease' },
  { code: 'B34.9', display: 'Viral infection, unspecified', category: 'Infectious Disease' },

  // Hematology
  { code: 'D64.9', display: 'Anemia, unspecified', category: 'Hematology' },

  // Skin / soft tissue
  { code: 'L03.90', display: 'Cellulitis, unspecified', category: 'Skin & Soft Tissue' },
  { code: 'L08.9', display: 'Local infection of skin and subcutaneous tissue, unspecified', category: 'Skin & Soft Tissue' },

  // Neurological
  { code: 'G43.909', display: 'Migraine, unspecified, not intractable, without status migrainosus', category: 'Neurological' },

  // Obstetric
  { code: 'O80', display: 'Encounter for full-term uncomplicated delivery', category: 'Obstetric' },
  { code: 'O82', display: 'Encounter for cesarean delivery without indication', category: 'Obstetric' },

  // General / symptom codes
  { code: 'R50.9', display: 'Fever, unspecified', category: 'General / Symptoms' },
  { code: 'R10.9', display: 'Unspecified abdominal pain', category: 'General / Symptoms' },
  { code: 'Z00.00', display: 'Encounter for general adult medical examination without abnormal findings', category: 'General / Symptoms' },
];

// -----------------------------------------------------------------------
// Medications — for MedicationRequest.medicationCodeableConcept
//
// Generic (INN) names as used in the PNDF (Philippine National Formulary /
// Essential Medicines List), which is itself organized alphabetically by
// generic name within WHO ATC therapeutic categories rather than assigning
// its own numeric codes. Coded here against the real WHO ATC classification
// system — an actual international standard — rather than inventing a
// PNDF-specific code that doesn't exist. `category` mirrors the PNDF/ATC
// therapeutic grouping.
// -----------------------------------------------------------------------

export const ATC_SYSTEM = 'http://www.whocc.no/atc';

export interface MedicationOption extends CodingOption {
  /** Common strength/form as it would appear on a PNDF entry, e.g. "500 mg tablet". */
  commonForm: string;
}

export const PNDF_MEDICATIONS: MedicationOption[] = [
  // Analgesics / Antipyretics
  { code: 'N02BE01', display: 'Paracetamol', commonForm: '500 mg tablet', category: 'Analgesics & Antipyretics' },
  { code: 'M01AE01', display: 'Ibuprofen', commonForm: '400 mg tablet', category: 'Analgesics & Antipyretics' },
  { code: 'M01AG01', display: 'Mefenamic Acid', commonForm: '500 mg capsule', category: 'Analgesics & Antipyretics' },

  // Antibacterials
  { code: 'J01CA04', display: 'Amoxicillin', commonForm: '500 mg capsule', category: 'Antibacterials' },
  { code: 'J01CR02', display: 'Amoxicillin + Clavulanic Acid (Co-amoxiclav)', commonForm: '625 mg tablet', category: 'Antibacterials' },
  { code: 'J01DB01', display: 'Cefalexin', commonForm: '500 mg capsule', category: 'Antibacterials' },
  { code: 'J01FA10', display: 'Azithromycin', commonForm: '500 mg tablet', category: 'Antibacterials' },
  { code: 'J01MA02', display: 'Ciprofloxacin', commonForm: '500 mg tablet', category: 'Antibacterials' },

  // Cardiovascular
  { code: 'C09CA01', display: 'Losartan', commonForm: '50 mg tablet', category: 'Cardiovascular' },
  { code: 'C08CA01', display: 'Amlodipine', commonForm: '5 mg tablet', category: 'Cardiovascular' },
  { code: 'C03AA03', display: 'Hydrochlorothiazide', commonForm: '25 mg tablet', category: 'Cardiovascular' },
  { code: 'C07AB02', display: 'Metoprolol', commonForm: '50 mg tablet', category: 'Cardiovascular' },
  { code: 'C10AA05', display: 'Atorvastatin', commonForm: '20 mg tablet', category: 'Cardiovascular' },
  { code: 'B01AC04', display: 'Clopidogrel', commonForm: '75 mg tablet', category: 'Cardiovascular' },

  // Endocrine / Diabetes
  { code: 'A10BA02', display: 'Metformin', commonForm: '500 mg tablet', category: 'Endocrine' },
  { code: 'A10AB01', display: 'Insulin (Regular, Human)', commonForm: '100 IU/mL injection', category: 'Endocrine' },

  // Gastrointestinal
  { code: 'A02BC01', display: 'Omeprazole', commonForm: '20 mg capsule', category: 'Gastrointestinal' },
  { code: 'A03FA03', display: 'Domperidone', commonForm: '10 mg tablet', category: 'Gastrointestinal' },
  { code: 'A07DA03', display: 'Loperamide', commonForm: '2 mg capsule', category: 'Gastrointestinal' },
  { code: 'A07CA', display: 'Oral Rehydration Salts (ORS)', commonForm: 'sachet, low-osmolarity formula', category: 'Gastrointestinal' },

  // Respiratory
  { code: 'R03AC02', display: 'Salbutamol', commonForm: '2 mg tablet / nebule 2.5 mg', category: 'Respiratory' },
  { code: 'R05CB06', display: 'Ambroxol', commonForm: '30 mg tablet', category: 'Respiratory' },
  { code: 'R06AE07', display: 'Cetirizine', commonForm: '10 mg tablet', category: 'Respiratory / Allergy' },

  // Hematology / Nutrition
  { code: 'B03AA07', display: 'Ferrous Sulfate', commonForm: '325 mg tablet (65 mg elemental iron)', category: 'Hematology / Nutrition' },
  { code: 'A11GA01', display: 'Ascorbic Acid (Vitamin C)', commonForm: '500 mg tablet', category: 'Hematology / Nutrition' },
  { code: 'B02AA02', display: 'Tranexamic Acid', commonForm: '500 mg tablet', category: 'Hematology / Nutrition' },

  // Corticosteroids
  { code: 'H02AB07', display: 'Prednisone', commonForm: '5 mg tablet', category: 'Corticosteroids' },
];

// -----------------------------------------------------------------------
// Lookup helpers
// -----------------------------------------------------------------------

export function findIcd10Option(code: string): CodingOption | undefined {
  return ICD10_DIAGNOSIS_CODES.find((c) => c.code === code);
}

export function findMedicationOption(code: string): MedicationOption | undefined {
  return PNDF_MEDICATIONS.find((c) => c.code === code);
}

// -----------------------------------------------------------------------
// FHIR CodeableConcept builders
// -----------------------------------------------------------------------

export function buildDiagnosisCoding(code: string): CodeableConcept | undefined {
  const option = findIcd10Option(code);
  if (!option) return undefined;
  return {
    coding: [{ system: ICD10_SYSTEM, code: option.code, display: option.display }],
    text: option.display,
  };
}

export function buildMedicationCoding(code: string): CodeableConcept | undefined {
  const option = findMedicationOption(code);
  if (!option) return undefined;
  return {
    coding: [{ system: ATC_SYSTEM, code: option.code, display: option.display }],
    text: `${option.display} (${option.commonForm})`,
  };
}

/**
 * Builds a minimal free-text Dosage entry from PNDF instructions typed by
 * the prescriber (e.g. "1 tablet 3x/day for 7 days"). Kept as plain text
 * rather than structured FHIR timing — structured dosage parsing is a
 * larger effort than this curated-list fix and is out of scope here.
 */
export function buildSimpleDosage(instructions: string): Dosage | undefined {
  const text = instructions.trim();
  if (!text) return undefined;
  return { text };
}

// -----------------------------------------------------------------------
// Select/MultiSelect `data` prop helpers (Mantine-shaped: { value, label, group })
// -----------------------------------------------------------------------

export function icd10SelectData(): { value: string; label: string; group?: string }[] {
  return ICD10_DIAGNOSIS_CODES.map((c) => ({
    value: c.code,
    label: `${c.code} — ${c.display}`,
    group: c.category,
  }));
}

export function medicationSelectData(): { value: string; label: string; group?: string }[] {
  return PNDF_MEDICATIONS.map((c) => ({
    value: c.code,
    label: `${c.display} — ${c.commonForm}`,
    group: c.category,
  }));
}