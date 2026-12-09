<script setup lang="ts">
// What converting to the chosen format keeps, loses and costs, said once, under the formats.
// The tiles carry only the name: written into each of them, the same notes filled the screen.
import type { Target } from '@omsett/registry'

defineProps<{ target: Target }>()
</script>

<template>
  <section v-if="target.route" class="notes" aria-label="About this conversion" data-testid="target-notes">
    <ul class="lines">
      <li v-for="warning in target.route.warnings" :key="warning.id" :data-warning="warning.id">{{ warning.text }}</li>
    </ul>
  </section>
</template>

<style scoped>
/* A rule, then the notes as plain lines: read once, before Convert. */
.notes {
  max-width: 44rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--rule-strong);
}
.lines {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-small);
  line-height: 1.45;
}
.lines:empty {
  display: none;
}
</style>
