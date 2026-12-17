// How a published award reads on the leaderboard and the live screen: "1st overall", "Winner, Hardware & IoT".

export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;

export function awardText(a: { track: string; placement: number | null }): string {
	if (a.track === 'Overall') return a.placement ? `${ordinal(a.placement)} overall` : 'Overall winner';
	return a.placement ? `${ordinal(a.placement)}, ${a.track}` : `Winner, ${a.track}`;
}
