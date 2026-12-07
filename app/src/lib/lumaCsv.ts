export interface LumaGuest { name: string; email: string }
export interface LumaCsvResult { rows: LumaGuest[]; skipped: number; error: string }

/** Parse Luma's name/email CSV columns without adding a runtime dependency. */
export function parseLumaCsv(text: string): LumaCsvResult {
	text = text.replace(/^\uFEFF/, '');
	if (new TextEncoder().encode(text).byteLength > 1_000_000) {
		return { rows: [], skipped: 0, error: 'The CSV is over 1 MB. Please split it into smaller files.' };
	}

	const table: string[][] = [];
	let row: string[] = [];
	let field = '';
	let quoted = false;
	for (let i = 0; i < text.length; i++) {
		const char = text[i];
		if (quoted) {
			if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
			else if (char === '"') quoted = false;
			else field += char;
		} else if (char === '"' && field === '') quoted = true;
		else if (char === ',') { row.push(field); field = ''; }
		else if (char === '\n' || char === '\r') {
			row.push(field); field = '';
			if (row.some((cell) => cell.trim())) table.push(row);
			row = [];
			if (char === '\r' && text[i + 1] === '\n') i++;
		} else field += char;
	}
	if (quoted) return { rows: [], skipped: 0, error: 'The CSV has an unfinished quoted field.' };
	row.push(field);
	if (row.some((cell) => cell.trim())) table.push(row);
	if (table.length < 2) return { rows: [], skipped: 0, error: 'Choose a CSV with a header row and at least one guest.' };
	if (table.length - 1 > 500) return { rows: [], skipped: 0, error: 'The CSV has more than 500 guest rows. Please split it into smaller files.' };

	const headers = table[0].map((cell) => cell.trim().toLowerCase().replace(/[\s-]+/g, '_'));
	const at = (key: string) => headers.indexOf(key);
	const nameIndex = at('name');
	const firstIndex = at('first_name');
	const lastIndex = at('last_name');
	const emailIndex = at('email');
	if (emailIndex < 0 || (nameIndex < 0 && firstIndex < 0)) {
		return { rows: [], skipped: 0, error: 'The CSV needs a name (or first_name) column and an email column.' };
	}

	let skipped = 0;
	const rows: LumaGuest[] = [];
	for (const cells of table.slice(1)) {
		const name = (nameIndex >= 0 ? cells[nameIndex] : `${cells[firstIndex] ?? ''} ${lastIndex >= 0 ? cells[lastIndex] ?? '' : ''}`)
			.trim().replace(/^(.+),\s*(.+)$/, '$2 $1').slice(0, 100);
		const email = (cells[emailIndex] ?? '').trim().toLowerCase();
		if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { skipped++; continue; }
		rows.push({ name, email });
	}
	return { rows, skipped, error: '' };
}
