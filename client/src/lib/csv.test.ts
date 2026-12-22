import { describe, expect, it } from 'vitest';
import { csvCell } from './csv';

describe('csvCell', () => {
    it('keeps formulas typed by visitors as plain text', () => {
        expect(csvCell('=HYPERLINK("http://evil","x")')).toBe(`"'=HYPERLINK(""http://evil"",""x"")"`);
        for (const bad of ['+1', '-1', '@x', '\t=1', ' =1']) expect(csvCell(bad)[1]).toBe("'");
    });
    it('leaves normal values alone', () => {
        expect(csvCell('Asha "A" Rao')).toBe('"Asha ""A"" Rao"');
        expect(csvCell(-5)).toBe('"-5"');
        expect(csvCell(undefined)).toBe('""');
    });
});
