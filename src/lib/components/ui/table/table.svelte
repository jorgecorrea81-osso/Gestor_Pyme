<script>
	import { cn } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	} = $props();
</script>

<div data-slot="table-container" class="cn-table-container">
	<table bind:this={ref} data-slot="table" class={cn("cn-table", className)} {...restProps}>
		{@render children?.()}
	</table>
</div>
