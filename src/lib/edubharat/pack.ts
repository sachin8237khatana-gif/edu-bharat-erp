/**
 * Changes places of " and ` in a text. Run twice it gives the same text back.
 * A server answer escapes every quote inside a string with three more letters. Backticks travel as they are, so a big school's data is less than half the size.
 */
export const swapQuotes = (text: string) => text.replace(/["`]/g, (mark) => (mark === '"' ? "`" : '"'));
