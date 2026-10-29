<script>
	import { formatearDinero } from '#lib/formato';

	/**
	 * @type {{
	 *   segmentos: { clave: string, nombre: string, saldo: number, clienteIds: string[] }[],
	 *   total: number,
	 *   seleccionado?: string | null,
	 *   alSeleccionar?: (segmento: { clave: string, nombre: string, saldo: number, clienteIds: string[] }) => void
	 * }}
	 */
	let { segmentos, total, seleccionado = null, alSeleccionar } = $props();

	const PALETA = ['#1D5C6B', '#2BB3C0', '#F5B21B', '#1A86A8', '#5B6B78', '#7FD3DA'];
	const COLOR_OTROS = '#D5DDE3';
	const CENTRO = 100;
	const RADIO_EXTERNO = 84;
	const RADIO_INTERNO = 54;

	const porcentajeTexto = new Intl.NumberFormat('es-MX', {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1
	});

	let activo = $state(/** @type {string | null} */ (null));

	const partes = $derived(
		segmentos.map((segmento, indice) => ({
			...segmento,
			color: segmento.clave === 'otros' ? COLOR_OTROS : PALETA[indice % PALETA.length],
			porcentaje: total > 0 ? (segmento.saldo / total) * 100 : 0
		}))
	);

	const arcos = $derived.by(() => {
		const hueco = partes.length > 1 ? 1.2 : 0;
		let cursor = 0;
		return partes.map((parte) => {
			const barrido = (parte.porcentaje / 100) * 360;
			const margen = barrido > hueco * 2 ? hueco / 2 : 0;
			const inicio = cursor + margen;
			const fin = cursor + barrido - margen;
			cursor += barrido;
			return { ...parte, d: trazado(inicio, Math.max(inicio + 0.05, fin)) };
		});
	});

	const detalle = $derived(partes.find((parte) => parte.clave === activo) ?? null);

	/** @param {number} radio @param {number} angulo */
	function punto(radio, angulo) {
		const radianes = ((angulo - 90) * Math.PI) / 180;
		return [CENTRO + radio * Math.cos(radianes), CENTRO + radio * Math.sin(radianes)];
	}

	/** @param {number} inicio @param {number} fin */
	function trazado(inicio, fin) {
		if (fin - inicio >= 359.9) {
			const [x1, y1] = punto(RADIO_EXTERNO, inicio);
			const [x2, y2] = punto(RADIO_EXTERNO, inicio + 180);
			const [x3, y3] = punto(RADIO_INTERNO, inicio + 180);
			const [x4, y4] = punto(RADIO_INTERNO, inicio);
			return [
				`M ${x1} ${y1}`,
				`A ${RADIO_EXTERNO} ${RADIO_EXTERNO} 0 1 1 ${x2} ${y2}`,
				`A ${RADIO_EXTERNO} ${RADIO_EXTERNO} 0 1 1 ${x1} ${y1}`,
				`L ${x4} ${y4}`,
				`A ${RADIO_INTERNO} ${RADIO_INTERNO} 0 1 0 ${x3} ${y3}`,
				`A ${RADIO_INTERNO} ${RADIO_INTERNO} 0 1 0 ${x4} ${y4}`,
				'Z'
			].join(' ');
		}

		const [x1, y1] = punto(RADIO_EXTERNO, inicio);
		const [x2, y2] = punto(RADIO_EXTERNO, fin);
		const [x3, y3] = punto(RADIO_INTERNO, fin);
		const [x4, y4] = punto(RADIO_INTERNO, inicio);
		const grande = fin - inicio > 180 ? 1 : 0;
		return `M ${x1} ${y1} A ${RADIO_EXTERNO} ${RADIO_EXTERNO} 0 ${grande} 1 ${x2} ${y2} L ${x3} ${y3} A ${RADIO_INTERNO} ${RADIO_INTERNO} 0 ${grande} 0 ${x4} ${y4} Z`;
	}

	/** @param {number} valor */
	function textoPorcentaje(valor) {
		return `${porcentajeTexto.format(valor)}%`;
	}

	/** @param {string} clave */
	function opacidad(clave) {
		const foco = activo ?? seleccionado;
		if (!foco) return 1;
		return foco === clave ? 1 : 0.4;
	}

	/**
	 * @param {{ clave: string, nombre: string, saldo: number, clienteIds: string[] }} segmento
	 */
	function elegir(segmento) {
		activo = segmento.clave;
		alSeleccionar?.(segmento);
	}

	/** @param {PointerEvent} evento */
	function salir(evento) {
		if (evento.pointerType === 'touch') return;
		activo = null;
	}
</script>

<div class="lienzo">
	<div class="dona">
		<svg viewBox="0 0 200 200" role="img" aria-label="Saldo pendiente por cliente, {formatearDinero(total)} MXN">
			{#each arcos as arco (arco.clave)}
				<path
					d={arco.d}
					fill={arco.color}
					opacity={opacidad(arco.clave)}
					role="button"
					tabindex="0"
					aria-label="{arco.nombre}, {formatearDinero(arco.saldo)} MXN, {textoPorcentaje(arco.porcentaje)}"
					aria-pressed={seleccionado === arco.clave}
					onpointerenter={() => (activo = arco.clave)}
					onpointerleave={salir}
					onclick={() => elegir(arco)}
					onkeydown={(evento) => {
						if (evento.key === 'Enter' || evento.key === ' ') {
							evento.preventDefault();
							elegir(arco);
						}
					}}
				/>
			{/each}
			<text text-anchor="middle" fill="#1F2A37" font-family="Inter, sans-serif" pointer-events="none">
				<tspan x="100" y="96" font-size="13" font-weight="700">{formatearDinero(total)}</tspan>
				<tspan x="100" y="114" font-size="11">MXN</tspan>
			</text>
		</svg>
		<p class="detalle" aria-live="polite">
			{#if detalle}
				{detalle.nombre} · {formatearDinero(detalle.saldo)} MXN · {textoPorcentaje(detalle.porcentaje)}
			{/if}
		</p>
	</div>

	<ul class="leyenda">
		{#each arcos as arco (arco.clave)}
			<li>
				<button
					type="button"
					class:activo={seleccionado === arco.clave || activo === arco.clave}
					aria-pressed={seleccionado === arco.clave}
					onpointerenter={() => (activo = arco.clave)}
					onpointerleave={salir}
					onclick={() => elegir(arco)}
				>
					<span class="muestra" style:background={arco.color}></span>
					<span class="nombre">{arco.nombre}</span>
					<span class="monto">{formatearDinero(arco.saldo)} MXN</span>
					<span class="pct">{textoPorcentaje(arco.porcentaje)}</span>
				</button>
			</li>
		{/each}
	</ul>
</div>

<style>
	.lienzo {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.dona {
		width: min(100%, 16rem);
		margin: 0 auto;
	}

	svg {
		display: block;
		width: 100%;
		height: auto;
	}

	path {
		cursor: pointer;
		outline: none;
	}

	path:focus-visible {
		stroke: #1f2a37;
		stroke-width: 1.5;
	}

	.detalle {
		min-height: 2.5rem;
		margin: 0.5rem 0 0;
		color: var(--color-ink);
		font-size: 0.875rem;
		line-height: 1.4;
		text-align: center;
	}

	.leyenda {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.leyenda button {
		display: grid;
		grid-template-columns: 0.75rem minmax(0, 1fr) auto auto;
		gap: 0.5rem;
		align-items: center;
		width: 100%;
		padding: 0.4rem 0.5rem;
		border: 0;
		border-radius: 0.5rem;
		background: transparent;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.leyenda button:hover,
	.leyenda button.activo,
	.leyenda button:focus-visible {
		background: var(--color-accent-soft);
	}

	.muestra {
		width: 0.75rem;
		height: 0.75rem;
		border-radius: 999px;
	}

	.nombre {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.monto,
	.pct {
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.pct {
		color: var(--color-ink);
		min-width: 3.25rem;
		text-align: right;
	}

	@media (min-width: 768px) {
		.lienzo {
			flex-direction: row;
			align-items: center;
			gap: 1.5rem;
		}

		.dona {
			flex: 0 0 16rem;
			margin: 0;
		}

		.leyenda {
			flex: 1;
			min-width: 0;
		}

		.detalle {
			text-align: left;
		}
	}
</style>
