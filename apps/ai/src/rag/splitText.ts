export const PASSAGE_MAX = 800; // characters, about 130 words
const OVERLAP_MAX = 150;
const PAGE_NUMBER = /^Page \d+( of \d+)?$/i; // a header or footer, not part of the text

// Splits the text of one page into short passages. Each passage starts with the
// last lines of the one before it, so a sentence on the border is not lost.
export function splitText(text: string): string[] {
  const passages: string[] = [];
  let current: string[] = [];
  let newLines = 0; // lines that are not in an earlier passage

  for (const line of toLines(text)) {
    if (newLines > 0 && lengthOf([...current, line]) > PASSAGE_MAX) {
      passages.push(current.join("\n"));
      current = lastLines(current, PASSAGE_MAX - line.length - 1);
      newLines = 0;
    }
    current.push(line);
    newLines++;
  }
  if (newLines > 0) passages.push(current.join("\n"));
  return passages;
}

function toLines(text: string) {
  return text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line !== "" && !PAGE_NUMBER.test(line))
    .flatMap(cutLongLine);
}

// Some PDFs give a whole page as one line. This cuts it after a sentence, or else after a word.
function cutLongLine(line: string): string[] {
  if (line.length <= OVERLAP_MAX) return [line];
  const start = line.slice(0, OVERLAP_MAX);
  const cutAt = start.lastIndexOf(". ") + 1 || start.lastIndexOf(" ");
  const end = cutAt > 0 ? cutAt : OVERLAP_MAX;
  return [line.slice(0, end), ...cutLongLine(line.slice(end).trim())];
}

function lastLines(lines: string[], room: number) {
  const kept: string[] = [];
  for (const line of lines.toReversed()) {
    if (lengthOf([line, ...kept]) > Math.min(OVERLAP_MAX, room)) break;
    kept.unshift(line);
  }
  return kept;
}

function lengthOf(lines: string[]) {
  return lines.join("\n").length;
}
