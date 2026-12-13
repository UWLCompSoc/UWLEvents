// Bradley-Terry ranking for head-to-head judging.
// Each item gets a strength p, where P(i beats j) = p_i / (p_i + p_j). Fitted with Hunter's (2004)
// minorise-maximise updates. Every item also gets one virtual win and one virtual loss against an
// average opponent, so an unbeaten (or winless) project still gets a finite, sensible score.

export interface Pick { winner_id: string; loser_id: string }
export interface Strength { id: string; score: number; wins: number; losses: number }

export function bradleyTerry(ids: string[], picks: Pick[], iterations = 200): Map<string, Strength> {
	const idx = new Map(ids.map((id, i) => [id, i]));
	const n = ids.length;
	const wins = new Array(n).fill(0);
	const losses = new Array(n).fill(0);
	// games[i][j]: comparisons between i and j, either way round.
	const games: Map<number, number>[] = Array.from({ length: n }, () => new Map());
	for (const p of picks) {
		const w = idx.get(p.winner_id), l = idx.get(p.loser_id);
		if (w === undefined || l === undefined || w === l) continue;
		wins[w]++;
		losses[l]++;
		games[w].set(l, (games[w].get(l) ?? 0) + 1);
		games[l].set(w, (games[l].get(w) ?? 0) + 1);
	}
	let p = new Array(n).fill(1);
	for (let it = 0; it < iterations; it++) {
		const next = new Array(n);
		let delta = 0;
		for (let i = 0; i < n; i++) {
			// The virtual opponent has strength 1 and plays i twice (one win, one loss).
			let denom = 2 / (p[i] + 1);
			for (const [j, g] of games[i]) denom += g / (p[i] + p[j]);
			next[i] = (wins[i] + 1) / denom;
		}
		// Fix the scale: geometric mean of 1.
		const g = Math.exp(next.reduce((s, v) => s + Math.log(v), 0) / (n || 1));
		for (let i = 0; i < n; i++) {
			next[i] /= g;
			delta = Math.max(delta, Math.abs(next[i] - p[i]));
		}
		p = next;
		if (delta < 1e-9) break;
	}
	return new Map(ids.map((id, i) => [id, { id, score: Math.log(p[i]), wins: wins[i], losses: losses[i] }]));
}

/** Standardise values to mean 0 and standard deviation 1; nulls stay null. */
export function zScores(values: (number | null)[]): (number | null)[] {
	const xs = values.filter((v): v is number => v !== null);
	if (!xs.length) return values.map(() => null);
	const mean = xs.reduce((s, v) => s + v, 0) / xs.length;
	const sd = Math.sqrt(xs.reduce((s, v) => s + (v - mean) ** 2, 0) / xs.length);
	return values.map((v) => (v === null ? null : sd ? (v - mean) / sd : 0));
}
