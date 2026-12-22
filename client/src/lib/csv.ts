/**
 * One value for a CSV file. Names and emails are typed in by visitors, and Excel runs text that starts
 * with = + - @ as a formula, so such text gets a leading apostrophe and stays plain text.
 */
export function csvCell(value: unknown): string {
    let text = String(value ?? '');
    if (typeof value !== 'number' && /^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
}
