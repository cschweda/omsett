<script setup lang="ts">
import type { Format, Target } from '@omsett/registry'
import { categoryLabels } from '~/utils/registry'
import { formatBytes } from '~/utils/format-bytes'

const props = defineProps<{
  targets: Target[]
  modelValue: string | null
  viaServer: boolean
  /** id of the heading that names this group. */
  labelledby: string
  /** True until there is a file whose format is known: what it can become depends on the file. */
  waiting: boolean
  /** True while a conversion is running. */
  busy?: boolean
}>()
const emit = defineEmits<{ select: [id: string] }>()

// A format that cannot be chosen says why when it is pressed, which is what a phone has in
// place of hovering.
const why = ref('')
function explain(id: string) {
  const target = props.targets.find((t) => t.format.id === id)
  why.value = target?.reason ? `${target.reason}.` : ''
}
watch(
  () => props.targets,
  () => (why.value = ''),
)

/** How many targets are set large. The rest go in the list beneath. */
const FEATURED = 4
/** A list longer than this gets a field to filter it by typing. */
const FILTER_FROM = 8

const engines = useEngines()
const group = useTemplateRef<HTMLElement>('group')
const filter = ref('')

// The registry lists formats most generally useful first, so the first few a file can become
// are the ones most people want. Those are set large; everything else is one line each.
const reachable = computed(() => props.targets.filter((t) => t.route))
const featured = computed(() => reachable.value.slice(0, FEATURED))
const others = computed(() => reachable.value.slice(FEATURED))
const unavailable = computed(() => props.targets.filter((t) => !t.route))
const listed = computed(() => {
  const all = [...others.value, ...unavailable.value]
  const wanted = filter.value.trim().toLowerCase()
  if (!wanted) return all
  return all.filter(
    (t) => t.format.name.toLowerCase().includes(wanted) || t.format.extensions.some((ext) => ext.includes(wanted)),
  )
})
const filterable = computed(() => others.value.length + unavailable.value.length > FILTER_FROM)

// The rest of the formats fold away under one line, and open on a press. They are open while
// the chosen format is one of them, so that a choice is never hidden.
const more = ref(false)
watch(
  () => props.modelValue,
  (id) => {
    if (id && [...others.value, ...unavailable.value].some((t) => t.format.id === id)) more.value = true
  },
  { immediate: true },
)
watch(
  () => props.targets,
  () => (more.value = Boolean(props.modelValue && [...others.value, ...unavailable.value].some((t) => t.format.id === props.modelValue))),
)
/** "RTF, Plain text, EPUB and 7 not available": what is folded away, said in its line. */
const moreLine = computed(() => {
  const names = others.value.map((t) => t.format.name)
  const shown = names.length > 4 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.join(', ')
  const not = unavailable.value.length ? `${unavailable.value.length} not available` : ''
  return [shown, not].filter(Boolean).join('; ')
})

// What Omsett handles at all, shown before a file is dropped, by category.
const supported = computed(() => {
  const byCategory = new Map<string, Format[]>()
  for (const { format } of props.targets) {
    const label = categoryLabels[format.category]
    byCategory.set(label, [...(byCategory.get(label) ?? []), format])
  }
  return [...byCategory].map(([label, formats]) => ({ label, formats }))
})

// Roving tabindex: the group is one Tab stop. It rests on the selected target, else the first.
const tabStop = computed(
  () => props.modelValue ?? featured.value[0]?.format.id ?? listed.value[0]?.format.id ?? null,
)

/** "downloads 5.0 MB once" when the engine this target will use has not been fetched yet. */
function download(target: Target): string {
  const edge = target.route?.edges[0]
  if (!edge) return ''
  const first = edge.candidates.find((c) => engines.availability.value[`${c.engine}>${edge.to}`] === true)
  const info = first && engines.info[first.engine]
  if (!info || info.sizeBytes === 0 || engines.loaded.value.includes(info.id)) return ''
  return `downloads ${formatBytes(info.sizeBytes)} once`
}

/** The formats that can be moved to with the arrow keys: those on the screen, not folded away. */
function choices(): HTMLElement[] {
  return [...(group.value?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])].filter((radio) => radio.getClientRects().length > 0)
}

function onKeydown(event: KeyboardEvent) {
  const all = choices()
  const index = all.indexOf(document.activeElement as HTMLElement)
  if (index < 0) return
  let next = index
  switch (event.key) {
    case 'ArrowRight':
    case 'ArrowDown':
      next = (index + 1) % all.length
      break
    case 'ArrowLeft':
    case 'ArrowUp':
      next = (index - 1 + all.length) % all.length
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = all.length - 1
      break
    case 'Enter':
    case ' ': {
      event.preventDefault()
      const id = all[index]?.dataset.format
      if (id && all[index]?.getAttribute('aria-disabled') !== 'true') emit('select', id)
      return
    }
    default:
      return
  }
  event.preventDefault()
  // Unavailable targets stay reachable, so their reason can be read.
  all[next]?.focus()
}
</script>

<template>
  <div ref="group" role="radiogroup" :aria-labelledby="labelledby" class="picker" @keydown="onKeydown">
    <!-- Before a file: what it can become depends on the file, so nothing is offered yet. -->
    <div v-if="waiting" class="waiting" data-testid="picker-waiting">
      <p class="prompt">Add a file above to see what it can become.</p>
      <!-- Every format, folded away: worth a look, but not before the drop zone. -->
      <details class="all">
        <summary data-testid="all-formats">What can it convert? {{ props.targets.length }} formats</summary>
      <dl class="supported">
        <div v-for="kind in supported" :key="kind.label">
          <dt>{{ kind.label }}</dt>
          <!-- Each name says what it is when pointed at, in the words its tile uses. Kept on one line: the commas are text. -->
          <dd><template v-for="(format, at) in kind.formats" :key="format.id"><UTooltip :text="format.explain" :delay-duration="250" :content="{ side: 'top', sideOffset: 6, collisionPadding: 12 }" arrow :ui="{ content: 'tile-tip', text: 'tile-tip-text', arrow: 'tile-tip-arrow' }"><span class="known" :data-format="format.id" data-testid="known-format">{{ format.name }}</span></UTooltip><template v-if="at < kind.formats.length - 1">, </template></template></dd>
        </div>
      </dl>
      </details>
    </div>

    <template v-else>
      <div v-if="featured.length" class="grid">
        <TargetTile
          v-for="target in featured"
          :key="target.format.id"
          :target="target"
          :selected="modelValue === target.format.id"
          :tabbable="tabStop === target.format.id"
          :download="download(target)"
          :via-server="viaServer"
          :busy="busy ?? false"
          @select="emit('select', $event)"
          @why="explain"
        />
      </div>
      <p v-else class="prompt">Nothing converts from this file yet.</p>

      <details v-if="others.length + unavailable.length" class="index" :open="more" @toggle="more = ($event.target as HTMLDetailsElement).open">
        <summary class="index-summary" data-testid="more-formats">
          <span class="index-title">{{ others.length ? 'More formats' : 'Not available for this file' }}</span>
          <span class="index-line">{{ moreLine }}</span>
        </summary>
        <div v-if="filterable" class="index-head">
          <input
            v-model="filter"
            type="search"
            class="filter"
            placeholder="Filter formats"
            aria-label="Filter formats"
            data-testid="format-filter"
          >
        </div>
        <TargetRow
          v-for="target in listed"
          :key="target.format.id"
          :target="target"
          :selected="modelValue === target.format.id"
          :tabbable="tabStop === target.format.id"
          :download="download(target)"
          :via-server="viaServer"
          :busy="busy ?? false"
          @select="emit('select', $event)"
          @why="explain"
        />
        <p v-if="listed.length === 0" class="none">No format matches “{{ filter }}”.</p>
        <p v-if="why" class="why" data-testid="why" role="status">{{ why }}</p>
      </details>
    </template>
  </div>
</template>

<style scoped>
.picker {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}
.prompt {
  margin: 0;
  font-size: var(--text-lead);
  font-weight: 500;
  letter-spacing: -0.01em;
}
.waiting {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.all summary {
  width: fit-content;
  font-size: var(--text-small);
  color: var(--muted);
  cursor: pointer;
}
.all summary:hover {
  color: var(--ink);
}
.all[open] summary {
  margin-bottom: 0.75rem;
}
.supported {
  margin: 0;
  font-size: var(--text-small);
}
.supported div {
  display: grid;
  grid-template-columns: 6rem minmax(0, 1fr);
  column-gap: 1rem;
  padding: 0.5rem 0;
  border-top: 1px solid var(--rule);
}
.supported dt {
  color: var(--muted);
}
.supported dd {
  margin: 0;
}
/* A dotted rule under a name: there is more to read by pointing at it. */
.known {
  cursor: help;
  text-decoration: underline dotted var(--rule-strong);
  text-underline-offset: 0.2em;
}
.known:hover {
  text-decoration-color: var(--accent);
}
/* Each tile is three columns of the page grid. */
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr));
  gap: var(--gutter);
}
.index-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  margin-bottom: 0.5rem;
}
.index-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  align-items: baseline;
  width: fit-content;
  padding: 0.375rem 0;
  font-size: var(--text-small);
  cursor: pointer;
}
.index-summary::-webkit-details-marker {
  display: none;
}
.index-title {
  font-weight: 700;
}
.index-title::before {
  content: '+';
  display: inline-block;
  width: 1em;
  font-weight: 400;
}
.index[open] .index-title::before {
  content: '−';
}
.index-line {
  color: var(--muted);
}
.index-summary:hover .index-line {
  color: var(--ink);
}
.index[open] .index-summary {
  margin-bottom: 0.5rem;
}
.filter {
  width: min(100%, 16rem);
  padding: 0.375rem 0.5rem;
  border: 1px solid var(--rule-strong);
  border-radius: 0;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: var(--text-small);
}
.index :deep(.row:last-of-type) {
  border-bottom: 1px solid var(--rule);
}
.none {
  margin: 0;
  padding: 0.625rem 0;
  font-size: var(--text-small);
  color: var(--muted);
}
.why {
  margin: 0.75rem 0 0;
  padding: 0.5rem 0.75rem;
  border-left: 3px solid var(--signal);
  font-size: var(--text-small);
  font-weight: 700;
}
</style>
