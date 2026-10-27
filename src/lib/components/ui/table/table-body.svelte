<script>
	import { cn } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	} = $props();
</script>

<tbody bind:this={ref} data-slot="table-body" class={cn("cn-table-body", className)} {...restProps}>
	{@render children?.()}
</tbody>
