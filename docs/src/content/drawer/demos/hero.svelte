<script lang="ts">
	import { Drawer } from '@human-kit/ui';
</script>

<Drawer.Root>
	<Drawer.Trigger
		class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center gap-2 bg-black px-3 text-sm font-medium text-white outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-700 data-pressed:bg-neutral-600 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300 dark:focus-visible:outline-white"
	>
		Open drawer
	</Drawer.Trigger>

	<Drawer.Portal>
		<!-- The alpha tracks the drag while `opacity` stays free for the enter/exit
		     transition, so the two never fight over the same property. -->
		<Drawer.Overlay
			class="transition-[opacity,background-color] duration-[max(120ms,calc(var(--drawer-swipe-strength,1)*300ms))] ease-[cubic-bezier(0.32,0.72,0,1)] data-[state=closed]:opacity-0 data-[starting-style]:opacity-0 data-[swiping]:transition-none"
			style="background: rgb(0 0 0 / calc(0.5 * (1 - var(--drawer-swipe-progress))));"
		/>

		<!--
			The panel's resting place is the snap point offset plus the live drag. While it
			is closed, `--drawer-closed` takes their place: the exit goes from the finger to
			just out of view. Added to them, it would take the panel that much further, and
			out of view in a frame or two. Dropping the transition while `data-swiping` is
			what makes the panel track the finger instead of chasing it.

			`data-starting-style` sets that same closed value for the first painted frame
			after the panel mounts. Without it there is nothing for the transition to run
			FROM and the drawer simply appears, fully open, with no way in.
		-->
		<Drawer.Content
			class="border-t border-neutral-200 bg-white pb-6 transition-[translate] duration-[max(120ms,calc(var(--drawer-swipe-strength,1)*300ms))] ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:data-[state=closed]:[--drawer-closed:100%] motion-safe:data-[starting-style]:[--drawer-closed:100%] data-[swiping]:transition-none motion-reduce:transition-opacity motion-reduce:data-[state=closed]:opacity-0 motion-reduce:data-[starting-style]:opacity-0 dark:border-neutral-800 dark:bg-neutral-900"
			style="translate: 0 var(--drawer-closed, calc(var(--drawer-snap-point-offset) + var(--drawer-swipe-movement-y)));"
		>
			<!-- The grab bar stays OUTSIDE Drawer.Body, so it remains the surface a mouse
			     can drag the sheet by. Inside the body a mouse drag selects text instead —
			     see "What can start a drag". A finger drags from anywhere either way. -->
			<div class="mx-auto mt-3 h-1 w-10 rounded-full bg-neutral-300 dark:bg-neutral-700"></div>

			<!-- The panel spans the viewport because it is anchored to an edge; its
			     contents should not grow with it, or the sheet reads as a full-width bar
			     on anything wider than a phone. -->
			<Drawer.Body class="mx-auto w-full max-w-sm px-6 pt-4">
				<Drawer.Title class="text-lg font-semibold text-neutral-900 dark:text-white">
					Share this page
				</Drawer.Title>
				<Drawer.Description class="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
					Anyone with the link can view it. Swipe down or press Escape to dismiss.
				</Drawer.Description>

				<div class="mt-6 flex justify-end">
					<Drawer.Close
						class="inline-flex h-8 pointer-coarse:h-10 items-center justify-center border border-neutral-300 bg-white px-3 text-sm text-neutral-700 outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-50 data-pressed:bg-neutral-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white"
					>
						Close
					</Drawer.Close>
				</div>
			</Drawer.Body>
		</Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>
