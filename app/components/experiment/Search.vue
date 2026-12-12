<script setup lang="ts">
import { Input } from "@/components/ui/input"

const { search } = defineProps<{
  search: string
}>()

const emit = defineEmits<{
  (event: "update:search", value: string): void
}>()

function update(value: string) {
  emit("update:search", value)
}
</script>

<template>
  <div class="relative items-center">
    <Input
      id="search"
      :model-value="search"
      type="text"
      placeholder="Suchen..."
      class="pl-9 pr-9 h-9"
      @input="update($event.target.value)"
    />
    <span class="absolute start-0 inset-y-0 flex items-center justify-center px-3 pointer-events-none">
      <Icon
        name="heroicons:magnifying-glass"
        class="w-4 h-4 text-muted-foreground"
      />
    </span>
    <button
      v-if="search"
      type="button"
      aria-label="Suche leeren"
      class="absolute end-0 inset-y-0 flex items-center justify-center px-3 text-muted-foreground hover:text-foreground transition-colors"
      @click="update('')"
    >
      <Icon
        name="heroicons:x-mark"
        class="w-4 h-4"
      />
    </button>
  </div>
</template>
