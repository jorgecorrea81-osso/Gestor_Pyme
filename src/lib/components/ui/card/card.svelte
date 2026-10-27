<script>
	import { cn } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		size = "default",
		...restProps
	} = $props();
</script>

<div
	bind:this={ref}
	data-slot="card"
	data-size={size}
	class={cn("cn-card group/card flex flex-col", className)}
	{...restProps}
>
	{@render children?.()}
</div>
