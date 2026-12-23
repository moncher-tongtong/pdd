export function textWidth(text: string, size: number): number {
  let width = 0;
  for (const char of text) width += size * (char === ' ' ? 0.3 : char.codePointAt(0)! > 0x2e80 ? 0.9 : 0.58);
  return width;
}
