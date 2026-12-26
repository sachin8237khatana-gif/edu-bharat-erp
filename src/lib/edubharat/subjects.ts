/** The usual subjects of a class, used until a teacher changes the list for that class. */
export function usualSubjects(classLabel: string): string[] {
  const label = classLabel.trim().toUpperCase();
  if (["PLAY", "NURSERY", "LKG", "UKG"].includes(label)) return ["Hindi", "English", "Numbers", "Drawing", "Rhymes"];
  const n = Number(label);
  if (n >= 1 && n <= 5) return ["Hindi", "English", "Mathematics", "EVS", "Computer", "Drawing"];
  if (n >= 6 && n <= 10) return ["Hindi", "English", "Mathematics", "Science", "Social Science", "Sanskrit", "Computer"];
  return ["Hindi", "English", "Physics", "Chemistry", "Mathematics", "Biology"];
}
