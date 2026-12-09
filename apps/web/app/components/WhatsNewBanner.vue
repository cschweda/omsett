<script setup lang="ts">
// A teaser for the latest version, above the converter: one line, and a way to the full list.
// The text is the first sentence of that version's entry in CHANGELOG.md (cut to three at build
// time, and to one here), so this banner, the What's new page, and the changelog cannot differ.
import releases from '~/generated/changelog.json'

const latest = releases[0]
// One sentence: the line has to stay one line above the converter.
const sentence = latest ? (/^.*?[.!?](?=\s|$)/s.exec(latest.teaser)?.[0] ?? latest.teaser) : ''
const title = latest ? (latest.title === 'Unreleased' ? 'Latest changes' : `Version ${latest.title}`) : ''
const anchor = latest ? `/whats-new#release-${latest.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : '/whats-new'

// Dismissing hides it for this version only. The next version brings it back.
const STORAGE_KEY = 'omsett:whats-new-dismissed'
const mark = latest ? `${latest.title}:${latest.teaser.length}` : ''
const visible = ref(false)

onMounted(() => {
  try {
    visible.value = Boolean(latest?.teaser) && localStorage.getItem(STORAGE_KEY) !== mark
  } catch {
    // Storage can be blocked. Then the banner simply shows.
    visible.value = Boolean(latest?.teaser)
  }
})

function dismiss() {
  visible.value = false
  try {
    localStorage.setItem(STORAGE_KEY, mark)
  } catch {
    // Not remembered; it will show again on the next visit.
  }
}
</script>

<template>
  <aside v-if="visible && latest" class="banner" aria-label="What’s new" data-testid="whats-new-banner">
    <NuxtLink :to="anchor" class="label" data-testid="whats-new-label">
      <span class="mark">New</span>
      <span class="version figures">{{ title }}</span>
    </NuxtLink>
    <p class="teaser">
      <span data-testid="whats-new-teaser">{{ sentence }}</span>
      {{ ' ' }}
      <NuxtLink :to="anchor" class="more" data-testid="whats-new-link">More</NuxtLink>
    </p>
    <button type="button" class="text-button dismiss" data-testid="whats-new-dismiss" @click="dismiss">Dismiss</button>
  </aside>
</template>

<style scoped>
/* One line under the navigation: a green mark (green is for what is new), the sentence, and the
   ways on and out. Small type: it is news, not the page. */
.banner {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 1rem;
  margin: calc(clamp(2rem, 6vw, 4.5rem) * -1 + 0.75rem) 0 clamp(1.5rem, 4vw, 2.5rem);
  font-size: var(--text-small);
}
.label {
  display: inline-flex;
  gap: 0.5rem;
  align-items: baseline;
  text-decoration: none;
  white-space: nowrap;
}
.mark {
  font-weight: 700;
  border-bottom: 2px solid var(--positive);
}
.version {
  color: var(--muted);
}
.teaser {
  flex: 1 1 24rem;
  min-width: 0;
  margin: 0;
}
.more {
  font-weight: 700;
}
.dismiss {
  font-size: var(--text-small);
}
</style>
