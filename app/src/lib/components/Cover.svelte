<script lang="ts">
	// Event artwork: an uploaded banner, or a fine-line motif in the event type's colour.
	import { typeColour } from '$lib/eventTypes';
	import { hash } from '$lib/format';
	import { mediaUrl } from '$lib/supabase';
	import type { EventType } from '$lib/types';

	let { id, title, type, banner = null }: { id: string; title: string; type: EventType; banner?: string | null } = $props();

	const src = $derived(mediaUrl(banner));

	const art = $derived.by(() => {
		let s = hash(id + title) || 5;
		const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
		const st = 'fill="none" stroke="#fff" stroke-linecap="round"';
		let g = '';
		switch (type) {
			case 'hackathon':
				for (let y = 0; y < 7; y++)
					for (let x = 0; x < 12; x++) {
						const v = r();
						if (v < 0.5)
							g += `<rect x="${150 + x * 20}" y="${40 + y * 24}" width="12" height="12" rx="2.5" ${v < 0.1 ? 'fill="#fff" opacity=".85"' : `${st} stroke-width="1.2" opacity=".45"`}/>`;
					}
				break;
			case 'workshop':
				for (let i = 0; i < 7; i++)
					g += `<path d="M${150 + i * 16} 200 C ${210 + i * 16} ${120 - i * 8}, ${300 + i * 10} ${150 - i * 10}, 380 ${60 + i * 6}" ${st} stroke-width="1.3" opacity="${(0.25 + i * 0.08).toFixed(2)}"/>`;
				break;
			case 'bootcamp':
				for (let i = 0; i < 6; i++)
					g += `<line x1="${170 + i * 14}" y1="${190 - i * 24}" x2="370" y2="${190 - i * 24}" ${st} stroke-width="${i === 5 ? 3 : 1.3}" opacity="${(0.3 + i * 0.1).toFixed(2)}"/>`;
				break;
			case 'talk':
				for (let i = 1; i < 8; i++)
					g += `<circle cx="330" cy="200" r="${i * 24}" ${st} stroke-width="1.3" opacity="${(0.7 - i * 0.07).toFixed(2)}"/>`;
				g += '<circle cx="330" cy="200" r="8" fill="#fff"/>';
				break;
			case 'careers':
				for (let i = 0; i < 8; i++) {
					const h = 24 + i * 18;
					g += `<rect x="${180 + i * 24}" y="${210 - h}" width="14" height="${h}" rx="3" ${i === 7 ? 'fill="#fff"' : `${st} stroke-width="1.3" opacity=".55"`}/>`;
				}
				break;
			case 'competition':
				for (let i = 0; i < 5; i++)
					g += `<path d="M${200 + i * 30} 210 L290 ${50 + i * 6} L${380 - i * 30} 210" ${st} stroke-width="1.3" opacity="${(0.3 + i * 0.12).toFixed(2)}"/>`;
				g += '<circle cx="290" cy="50" r="7" fill="#fff"/>';
				break;
			default:
				for (let i = 0; i < 14; i++)
					g += `<circle cx="${(180 + r() * 200).toFixed(0)}" cy="${(30 + r() * 180).toFixed(0)}" r="${(6 + r() * 22).toFixed(0)}" ${st} stroke-width="1.3" opacity="${(0.3 + r() * 0.4).toFixed(2)}"/>`;
		}
		// Vary placement per event so two events of the same kind don't look identical.
		const k = 0.88 + r() * 0.3;
		const dx = -r() * 70;
		const dy = (r() - 0.5) * 40;
		const flip = type !== 'careers' && type !== 'bootcamp' && r() < 0.5;
		const t = `translate(${dx.toFixed(1)} ${dy.toFixed(1)}) translate(400 120) scale(${k.toFixed(3)} ${(flip ? -k : k).toFixed(3)}) translate(-400 -120)`;
		return `<g transform="${t}">${g}</g>`;
	});
</script>

{#if src}
	<img class="cover" {src} alt="" loading="lazy" />
{:else}
	<svg class="cover" viewBox="0 0 400 240" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
		<defs>
			<linearGradient id="cg-{id}" x1="0" y1="0" x2="1" y2="1">
				<stop offset="0" stop-color="#fff" stop-opacity=".10" />
				<stop offset=".55" stop-color="#fff" stop-opacity="0" />
				<stop offset="1" stop-color="#000" stop-opacity=".22" />
			</linearGradient>
		</defs>
		<rect width="400" height="240" fill={typeColour(type)} />
		<rect width="400" height="240" fill="url(#cg-{id})" />
		{@html art}
	</svg>
{/if}

<style>
	.cover { width: 100%; height: 100%; display: block; object-fit: cover; }
</style>
