<script lang="ts">
	import { Button, MessageList, type MessageListContext } from '@human-kit/ui';

	type Message = { id: number; author: string; day: number; text: string };

	const TEXTS = [
		'Did the new build go out?',
		'Yes, an hour ago. I look at the numbers now.',
		'Good. The page of the orders feels a lot faster to me, also on my old phone.',
		'It is. We load less at the start, and the table comes after the first paint.',
		'Can somebody check the export? One customer says that the last column is empty.',
		'I take it.'
	];
	const AUTHORS = ['Ana', 'You', 'Marc', 'You'];

	// The ids go down for older messages.
	const make = (id: number): Message => ({
		id,
		author: AUTHORS[Math.floor(id / 2) % AUTHORS.length],
		day: Math.floor(id / 12),
		text: TEXTS[id % TEXTS.length]
	});
	const range = (from: number, to: number) =>
		Array.from({ length: to - from }, (_, index) => make(from + index));

	let messages = $state.raw(range(9940, 10_000));
	let loading = $state(false);
	let list = $state.raw<MessageListContext>();

	// A fake server: older messages come after a short time.
	async function loadOlder() {
		loading = true;
		await new Promise((resolve) => setTimeout(resolve, 600));
		messages = [...range(messages[0].id - 40, messages[0].id), ...messages];
		loading = false;
	}

	function receive() {
		messages = [...messages, { ...make(messages[messages.length - 1].id + 1), author: 'Marc' }];
	}

	// The pill with the day shows only while the user reads older messages, and no line with a day
	// is near the top of the list. The line is above the first message of a day, and the pill would
	// cover it. So the top message and the one after it are of the same day, and the one before the
	// top message too.
	const topMessage = $derived.by(() => {
		if (list?.atBottom) return undefined;
		const index = messages.findIndex(({ id }) => id === list?.firstVisibleKey);
		const day = messages[index]?.day;
		const near = [messages[index - 1], messages[index + 1]];
		return index > 0 && near.every((message) => message?.day === day) ? messages[index] : undefined;
	});

	const day = (value: number) =>
		new Date(Date.UTC(2026, 0, value - 820)).toLocaleDateString('en', {
			month: 'long',
			day: 'numeric',
			timeZone: 'UTC'
		});

	const button =
		'h-8 border border-neutral-300 bg-white px-3 text-sm text-neutral-900 transition-colors duration-100 outline-none hover:bg-neutral-50 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 data-pressed:bg-neutral-100 data-pressed:duration-0 pointer-coarse:h-10 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:focus-visible:outline-white dark:data-pressed:bg-neutral-700';
</script>

<div class="flex w-full max-w-xl flex-col gap-3 text-sm text-neutral-900 dark:text-white">
	<MessageList.Root bind:context={list} class="border border-neutral-200 dark:border-neutral-800">
		<MessageList.Viewport
			items={messages}
			isOwn={(message) => message.author === 'You'}
			getAnnouncement={(message) => `${message.author}: ${message.text}`}
			onReachStart={loadOlder}
			aria-label="Team chat"
			class="h-96 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
			contentClass="px-4 pb-4"
		>
			{#snippet header()}
				<p class="h-10 py-2 text-center text-neutral-500 dark:text-neutral-400">
					{loading ? 'Loading older messages' : ''}
				</p>
			{/snippet}
			{#snippet children(message, index)}
				{@const previous = messages[index - 1]}
				{@const isNewDay = previous?.day !== message.day}
				{#if isNewDay}
					<div
						class="flex items-center gap-3 py-4 text-xs text-neutral-500 before:h-px before:flex-1 before:bg-neutral-200 after:h-px after:flex-1 after:bg-neutral-200 dark:text-neutral-400 dark:before:bg-neutral-800 dark:after:bg-neutral-800"
					>
						{day(message.day)}
					</div>
				{/if}
				{#if message.id === list?.firstUnreadKey}
					<div
						class="flex items-center gap-3 py-3 text-xs text-red-700 before:h-px before:flex-1 before:bg-current after:h-px after:flex-1 after:bg-current dark:text-red-400"
					>
						New messages
					</div>
				{/if}
				<MessageList.Item
					class="flex flex-col items-start pt-1 outline-none transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:translate-y-2 data-starting-style:opacity-0 motion-reduce:transition-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 data-own:items-end dark:data-focus-visible:outline-white"
				>
					{#if isNewDay || previous?.author !== message.author}
						<span class="mt-2 mb-1 text-xs text-neutral-500 dark:text-neutral-400"
							>{message.author}</span
						>
					{:else}
						<span class="sr-only">{message.author}</span>
					{/if}
					<p class="max-w-[80%] bg-neutral-100 px-3 py-2 leading-5 dark:bg-neutral-800">
						{message.text}
					</p>
				</MessageList.Item>
			{/snippet}
		</MessageList.Viewport>
		{#if topMessage}
			<div
				class="pointer-events-none absolute inset-x-0 top-2 flex justify-center"
				aria-hidden="true"
			>
				<span
					class="border border-neutral-200 bg-white px-2 py-0.5 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-400"
				>
					{day(topMessage.day)}
				</span>
			</div>
		{/if}
		<MessageList.ScrollToLatest
			class="absolute right-4 bottom-3 h-8 px-3 pointer-coarse:h-10 transition-[opacity,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 data-pressed:duration-0 motion-reduce:transition-none border border-neutral-300 bg-white outline-none hover:bg-neutral-50 data-pressed:bg-neutral-100 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white"
		>
			{#snippet children({ unread })}
				{unread ? `${unread} new` : 'Latest'}
			{/snippet}
		</MessageList.ScrollToLatest>
	</MessageList.Root>
	<div class="flex flex-wrap gap-2">
		<Button.Root class={button} onclick={receive}>Receive a message</Button.Root>
		<Button.Root
			class={button}
			onclick={() => list?.scrollToMessage(9950, { align: 'center', focus: true })}
		>
			Go to an older message
		</Button.Root>
	</div>
</div>
