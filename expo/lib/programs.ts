import type { ListBeneficiariesInput } from "@/lib/api.gen";

export type Program = ListBeneficiariesInput["program"];

export const PROGRAMS: readonly { value: Program; label: string }[] = [
  { value: "old_age", label: "বয়স্ক ভাতা" },
  { value: "widow", label: "বিধবা ভাতা" },
  { value: "disability", label: "প্রতিবন্ধী ভাতা" },
  { value: "family_card", label: "ফ্যামিলি কার্ড" },
  { value: "tcb", label: "টিসিবি" },
];

export function programLabel(program: string): string {
  return PROGRAMS.find(({ value }) => value === program)?.label ?? "অন্যান্য তালিকা";
}

export function isProgram(value: unknown): value is Program {
  return PROGRAMS.some((program) => program.value === value);
}
