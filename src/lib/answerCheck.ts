const CONTRACTIONS: [RegExp, string[]][] = [
  [/\bcan't\b/g, ["can not"]],
  [/\bcannot\b/g, ["can not"]],
  [/\bwon't\b/g, ["will not"]],
  [/\bshan't\b/g, ["shall not"]],
  [/\blet's\b/g, ["let us"]],
  [/\bdont\b/g, ["do not"]],
  [/\bdoesnt\b/g, ["does not"]],
  [/\bdidnt\b/g, ["did not"]],
  [/\bisnt\b/g, ["is not"]],
  [/\barent\b/g, ["are not"]],
  [/\bwasnt\b/g, ["was not"]],
  [/\bwerent\b/g, ["were not"]],
  [/\bhavent\b/g, ["have not"]],
  [/\bhasnt\b/g, ["has not"]],
  [/\bhadnt\b/g, ["had not"]],
  [/\bwouldnt\b/g, ["would not"]],
  [/\bcouldnt\b/g, ["could not"]],
  [/\bshouldnt\b/g, ["should not"]],
  [/\bcant\b/g, ["can not"]],
  [/\bwont\b/g, ["will not"]],
  [/n't\b/g, [" not"]],
  [/\b(i|you|we|they)'re\b/g, ["$1 are"]],
  [/\b(i|you|we|they|he|she|it|that|there|what|who|where|here)'s\b/g, ["$1 is", "$1 has"]],
  [/\b(i|you|we|they|he|she|it)'d\b/g, ["$1 would", "$1 had"]],
  [/\b(i)'m\b/g, ["$1 am"]],
  [/\b(i|you|we|they|he|she|it)'ve\b/g, ["$1 have"]],
  [/\b(i|you|we|they|he|she|it)'ll\b/g, ["$1 will"]],
];

const CYRILLIC_LOOKALIKES: Record<string, string> = {
  а: "a",
  с: "c",
  е: "e",
  н: "h",
  і: "i",
  ј: "j",
  к: "k",
  м: "m",
  о: "o",
  р: "p",
  ѕ: "s",
  т: "t",
  у: "y",
  х: "x",
  А: "A",
  В: "B",
  С: "C",
  Е: "E",
  Н: "H",
  І: "I",
  Ј: "J",
  К: "K",
  М: "M",
  О: "O",
  Р: "P",
  Ѕ: "S",
  Т: "T",
  У: "Y",
  Х: "X",
};

function replaceLookalikes(value: string): { text: string; lookalikes: string[] } {
  const cleaned = value.replace(/[\u200B-\u200D\u2060\uFEFF]/g, "");
  const lookalikes: string[] = [];
  let text = "";
  for (const char of cleaned) {
    const replacement = CYRILLIC_LOOKALIKES[char];
    if (replacement) {
      if (!lookalikes.includes(char)) lookalikes.push(char);
      text += replacement;
    } else {
      text += char;
    }
  }
  return { text, lookalikes };
}

function normalizeVariants(value: string): string[] {
  const base = value
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[.,!?;:"()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const variants = new Set<string>([base]);

  for (const [pattern, replacements] of CONTRACTIONS) {
    for (const variant of [...variants]) {
      for (const replacement of replacements) {
        variants.add(variant.replace(pattern, replacement).replace(/\s+/g, " ").trim());
      }
    }
  }

  return [...variants];
}

export function normalizeAnswer(value: string): string {
  return normalizeVariants(value)[0] ?? "";
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }

  return previous[b.length];
}

export interface AnswerCheckResult {
  correct: boolean;
  almost: boolean;
  lookalikes: string[];
}

function hasSmallWordTypos(input: string, target: string): boolean {
  const inputWords = input.split(" ");
  const targetWords = target.split(" ");
  if (inputWords.length !== targetWords.length || inputWords.length < 2) return false;

  const maxTypos = inputWords.length <= 3 ? 1 : 2;
  let typos = 0;

  for (let index = 0; index < inputWords.length; index += 1) {
    const typed = inputWords[index];
    const expected = targetWords[index];
    if (typed === expected) continue;
    if (Math.min(typed.length, expected.length) < 6) return false;
    const distance = levenshtein(typed, expected);
    if (distance !== 1) return false;
    typos += 1;
    if (typos > maxTypos) return false;
  }

  return typos > 0;
}

export function checkTextAnswer(value: string, accepted: string[]): AnswerCheckResult {
  const { text, lookalikes } = replaceLookalikes(value);
  const normalized = normalizeVariants(text);
  if (!normalized.some(Boolean)) return { correct: false, almost: false, lookalikes: [] };

  const acceptedVariants = accepted.flatMap(normalizeVariants);
  const acceptedSet = new Set(acceptedVariants);

  if (normalized.some((variant) => acceptedSet.has(variant))) {
    return { correct: true, almost: false, lookalikes };
  }

  let almost = false;
  for (const candidate of normalized) {
    if (!candidate) continue;
    for (const target of acceptedSet) {
      if (hasSmallWordTypos(candidate, target)) {
        almost = true;
      }
    }
  }

  if (almost) return { correct: true, almost: true, lookalikes };
  return { correct: false, almost: false, lookalikes };
}

export function checkChoiceAnswer(value: number, answer: number): boolean {
  return value === answer;
}
