/**
 * Escapes the LIKE wildcards of a text (`%`, `_` and the escape character `\`), so a pattern matches it literally.
 * @param text - The text to look for.
 * @returns The text, ready to be wrapped in `%...%`.
 */
export function escapeLike(text: string): string {
    return text.replace(/[\\%_]/g, '\\$&');
}
