/*
  Demo E: an age check on its own. The visitor picks the check; this site
  asks IDfier for that one scope and gets back only a yes or no (plus an id
  when the person answers with an IDfier account).

  The checks IDfier answers (idfier_api docs/04-age-verification.md):
  ageOver13, 16, 18, 21 or 65, and ageBetween{min}And{max} with min < max.
*/

export const AGE_LIMITS = [13, 16, 18, 21, 65];

/** The oldest age a range may name. */
export const MAX_AGE = 130;

/** An age check scope IDfier answers, or null. */
export function validAgeCheck(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const over = /^ageOver(\d{1,3})$/.exec(value);
  if (over) return AGE_LIMITS.includes(Number(over[1])) ? value : null;
  const between = /^ageBetween(\d{1,3})And(\d{1,3})$/.exec(value);
  if (between) {
    const [min, max] = [Number(between[1]), Number(between[2])];
    return min < max && max <= MAX_AGE ? value : null;
  }
  return null;
}

/** "ageOver18" for a limit, "ageBetween18And25" for a range. */
export const ageOverScope = (limit: number) => `ageOver${limit}`;
export const ageRangeScope = (min: number, max: number) => `ageBetween${min}And${max}`;

/** What the check asks, for people: "18 or older", "between 18 and 25". */
export function ageCheckQuestion(scope: string): string {
  const over = /^ageOver(\d+)$/.exec(scope);
  if (over) return `${over[1]} or older`;
  const between = /^ageBetween(\d+)And(\d+)$/.exec(scope);
  if (between) return `between ${between[1]} and ${between[2]}`;
  return scope;
}

/** A field label: "Age over 18", "Age 18–25", or null for other fields. */
export function ageCheckLabel(scope: string): string | null {
  const over = /^ageOver(\d+)$/.exec(scope);
  if (over) return `Age over ${over[1]}`;
  const between = /^ageBetween(\d+)And(\d+)$/.exec(scope);
  if (between) return `Age ${between[1]}–${between[2]}`;
  return null;
}
