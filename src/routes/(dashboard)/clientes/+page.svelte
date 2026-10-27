<script>
	import { enhance } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { formatearFecha } from '#lib/formato';

	let { data, form } = $props();

	const POR_PAGINA = 20;

	let showModal = $state(false);
	let modo = $state('crear');
	let enviando = $state(false);
	let busqueda = $state('');
	let pagina = $state(1);

	const vacio = () => ({
		id: '',
		nombre: '',
		empresa: '',
		rfc: '',
		correo: '',
		telefono: '',
		direccion: '',
		notas: ''
	});

	let borrador = $state(vacio());

	const filtrados = $derived.by(() => {
		const consulta = busqueda.trim().toLowerCase();
		if (!consulta) return data.clientes;
		return data.clientes.filter((cliente) =>
			[cliente.nombre, cliente.rfc, cliente.empresa].some((valor) =>
				(valor ?? '').toLowerCase().includes(consulta)
			)
		);
	});

	const totalPaginas = $derived(Math.max(1, Math.ceil(filtrados.length / POR_PAGINA)));
	const paginaSegura = $derived(Math.min(pagina, totalPaginas));
	const visibles = $derived(
		filtrados.slice((paginaSegura - 1) * POR_PAGINA, paginaSegura * POR_PAGINA)
	);
	const desde = $derived(filtrados.length === 0 ? 0 : (paginaSegura - 1) * POR_PAGINA + 1);
	const hasta = $derived(Math.min(paginaSegura * POR_PAGINA, filtrados.length));

	$effect(() => {
		if (!form?.errors || (form.accion !== 'crear' && form.accion !== 'editar')) return;
		modo = form.accion;
		borrador = { ...vacio(), ...form.values };
		showModal = true;
	});

	function abrirCrear() {
		modo = 'crear';
		borrador = vacio();
		showModal = true;
	}

	/** @param {(typeof data.clientes)[number]} cliente */
	function abrirEditar(cliente) {
		if (!cliente.activo) return;
		modo = 'editar';
		borrador = {
			id: cliente.id,
			nombre: cliente.nombre,
			empresa: cliente.empresa ?? '',
			rfc: cliente.rfc ?? '',
			correo: cliente.correo,
			telefono: cliente.telefono ?? '',
			direccion: cliente.direccion ?? '',
			notas: cliente.notas ?? ''
		};
		showModal = true;
	}

	function cerrarModal() {
		if (enviando) return;
		showModal = false;
	}

	/** @param {string} campo */
	function errorCampo(campo) {
		if (!form?.errors || form.accion !== modo) return '';
		return form.errors[campo] ?? '';
	}
</script>

<svelte:head>
	<title>Clientes · GestorPyme</title>
</svelte:head>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Clientes</h1>
			<p class="page-lead">Clientes activos del despacho.</p>
		</div>
		<button type="button" class="btn btn-primary" onclick={abrirCrear}>Nuevo cliente</button>
	</div>

	{#if form?.flash}
		<p class="notice notice-ok">{form.flash}</p>
	{/if}

	<div class="card">
		<div class="filters">
			<label class="label" for="buscar-cliente">
				Buscar
				<input
					id="buscar-cliente"
					class="control"
					placeholder="Nombre, RFC o empresa"
					value={busqueda}
					oninput={(event) => {
						busqueda = event.currentTarget.value;
						pagina = 1;
					}}
				/>
			</label>
		</div>

		<div class="table-wrap">
			<table class="data">
				<thead>
					<tr>
						<th>Nombre</th>
						<th>Empresa</th>
						<th>RFC</th>
						<th>Correo</th>
						<th>Teléfono</th>
						<th>Fecha de alta</th>
						<th>Acciones</th>
					</tr>
				</thead>
				<tbody>
					{#if visibles.length === 0}
						<tr>
							<td class="empty" colspan="7">
								{data.clientes.length === 0
									? 'Todavía no hay clientes activos.'
									: 'Ningún cliente coincide con la búsqueda.'}
							</td>
						</tr>
					{:else}
						{#each visibles as cliente (cliente.id)}
							<tr>
								<td>
									<a class="link" href={resolve('/clientes/[id]', { id: cliente.id })}>
										{cliente.nombre}
									</a>
								</td>
								<td>{cliente.empresa || '—'}</td>
								<td>{cliente.rfc || '—'}</td>
								<td>{cliente.correo}</td>
								<td>{cliente.telefono || '—'}</td>
								<td>{formatearFecha(cliente.creadoEn)}</td>
								<td>
									<div class="actions">
										<a class="btn btn-ghost btn-small" href={resolve('/clientes/[id]', { id: cliente.id })}>
											Ver
										</a>
										<button
											type="button"
											class="btn btn-ghost btn-small"
											disabled={!cliente.activo}
											onclick={() => abrirEditar(cliente)}
										>
											Editar
										</button>
									</div>
								</td>
							</tr>
						{/each}
					{/if}
				</tbody>
			</table>
		</div>

		{#if filtrados.length > 0}
			<div class="pager">
				<p class="muted">{desde}–{hasta} de {filtrados.length}</p>
				<div class="pager-actions">
					<button
						type="button"
						class="btn btn-ghost btn-small"
						disabled={paginaSegura <= 1}
						onclick={() => (pagina = paginaSegura - 1)}
					>
						Anterior
					</button>
					<span class="muted">Página {paginaSegura} de {totalPaginas}</span>
					<button
						type="button"
						class="btn btn-ghost btn-small"
						disabled={paginaSegura >= totalPaginas}
						onclick={() => (pagina = paginaSegura + 1)}
					>
						Siguiente
					</button>
				</div>
			</div>
		{/if}
	</div>
</div>

{#if showModal}
	<div class="modal-root">
		<button type="button" class="modal-dismiss" aria-label="Cerrar" onclick={cerrarModal}></button>
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="titulo-cliente">
			<div class="modal-head">
				<h2 id="titulo-cliente" class="section-title">
					{modo === 'editar' ? 'Editar cliente' : 'Nuevo cliente'}
				</h2>
				<button type="button" class="btn btn-ghost btn-small" onclick={cerrarModal}>Cerrar</button>
			</div>

			{#if errorCampo('form')}
				<p class="notice notice-error">{errorCampo('form')}</p>
			{/if}

			<form
				method="POST"
				action={modo === 'editar' ? '?/editar' : '?/crear'}
				class="form-grid"
				use:enhance={() => {
					enviando = true;
					return async ({ result, update }) => {
						await update();
						enviando = false;
						if (result.type === 'success') {
							await invalidate('app:clientes');
							showModal = false;
							borrador = vacio();
						}
					};
				}}
			>
				{#if modo === 'editar'}
					<input type="hidden" name="id" value={borrador.id} />
				{/if}

				<label class="label" for="cliente-nombre">
					Nombre
					<input
						id="cliente-nombre"
						name="nombre"
						required
						bind:value={borrador.nombre}
						class="control {errorCampo('nombre') ? 'is-invalid' : ''}"
					/>
					{#if errorCampo('nombre')}
						<span class="field-error">{errorCampo('nombre')}</span>
					{/if}
				</label>

				<label class="label" for="cliente-empresa">
					Empresa
					<input id="cliente-empresa" name="empresa" bind:value={borrador.empresa} class="control" />
				</label>

				<label class="label" for="cliente-rfc">
					RFC
					<input
						id="cliente-rfc"
						name="rfc"
						maxlength="13"
						bind:value={borrador.rfc}
						class="control control-upper {errorCampo('rfc') ? 'is-invalid' : ''}"
					/>
					{#if errorCampo('rfc')}
						<span class="field-error">{errorCampo('rfc')}</span>
					{/if}
				</label>

				<label class="label" for="cliente-correo">
					Correo
					<input
						id="cliente-correo"
						name="correo"
						type="email"
						required
						bind:value={borrador.correo}
						class="control {errorCampo('correo') ? 'is-invalid' : ''}"
					/>
					{#if errorCampo('correo')}
						<span class="field-error">{errorCampo('correo')}</span>
					{/if}
				</label>

				<label class="label" for="cliente-telefono">
					Teléfono
					<input id="cliente-telefono" name="telefono" bind:value={borrador.telefono} class="control" />
				</label>

				<label class="label" for="cliente-direccion">
					Dirección
					<input id="cliente-direccion" name="direccion" bind:value={borrador.direccion} class="control" />
				</label>

				<label class="label" for="cliente-notas">
					Notas
					<textarea id="cliente-notas" name="notas" rows="3" bind:value={borrador.notas} class="control"></textarea>
				</label>

				<div class="form-actions">
					<button type="button" class="btn btn-ghost" onclick={cerrarModal}>Cancelar</button>
					<button type="submit" class="btn btn-primary" disabled={enviando}>
						{enviando ? 'Guardando…' : modo === 'editar' ? 'Guardar cambios' : 'Crear cliente'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
