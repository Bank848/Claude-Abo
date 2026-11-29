// @browser-safe
// Token estimate. A labelled estimate, not a tokenizer: ASCII ~2.9 chars per token (calibrated
// against /context, see docs/audit-method.md), other scripts (Thai, CJK, ...) ~1.5.
export const ASCII_CHARS_PER_TOKEN = 2.9;
export const OTHER_CHARS_PER_TOKEN = 1.5;

export function estimateTokens(text) {
  let ascii = 0;
  let other = 0;
  for (const ch of String(text ?? '')) {
    if (ch.codePointAt(0) < 128) ascii++;
    else other++;
  }
  return Math.ceil(ascii / ASCII_CHARS_PER_TOKEN + other / OTHER_CHARS_PER_TOKEN);
}
