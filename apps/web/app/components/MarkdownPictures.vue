<script setup lang="ts">
// Shown when a conversion ends in Markdown. Markdown has nowhere to keep a picture but a link,
// so the pictures go in a folder beside it unless the person says otherwise.
const pictures = defineModel<string>({ required: true })
const choices = [
  { value: 'apart', label: 'In a folder', about: 'A ZIP: the Markdown, and its pictures in "images" beside it.' },
  { value: 'inside', label: 'Inside the Markdown', about: 'One file. Each picture is written into it as a long run of letters.' },
  { value: 'descriptions', label: 'Descriptions only', about: 'No pictures. Each is replaced by the description its author gave it.' },
]
</script>

<template>
  <fieldset class="markdown-pictures" data-testid="markdown-pictures">
    <legend class="label">Pictures</legend>
    <label v-for="choice in choices" :key="choice.value" class="choice">
      <input v-model="pictures" type="radio" name="markdown-pictures" :value="choice.value" :data-testid="`markdown-pictures-${choice.value}`">
      <span><strong>{{ choice.label }}</strong> <span class="about">{{ choice.about }}</span></span>
    </label>
    <p class="hint">
      A document with no pictures always comes out as a plain Markdown file.
    </p>
  </fieldset>
</template>

<style scoped>
.markdown-pictures {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  max-width: 36rem;
  margin: 0;
  padding: 0;
  border: 0;
}
.label {
  padding: 0;
  font-weight: 700;
}
.choice {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}
.choice input {
  width: 1rem;
  height: 1rem;
  accent-color: var(--accent);
}
.choice input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.about {
  color: var(--muted);
}
.hint {
  margin: 0.25rem 0 0;
  font-size: var(--text-small);
  color: var(--muted);
}
</style>
