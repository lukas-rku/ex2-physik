<script lang="ts" setup>
const { searchTitle, searchSections, sections } = defineProps<{
  searchTitle: boolean
  searchSections: string[]
  sections: ExperimentSection[] | undefined
}>()

const emit = defineEmits<{
  toggleTitle: []
  toggleSection: [slug: string]
  selectAll: []
  selectNone: []
}>()

const open = ref(false)

const allSelected = computed(() => {
  const total = sections?.length ?? 0
  return searchTitle && searchSections.length === total
})

const selectedLabels = computed(() => {
  const labels: string[] = []
  if (searchTitle) labels.push("Titel")
  for (const section of sections ?? []) {
    if (searchSections.includes(section.slug)) {
      labels.push(section.name)
    }
  }
  return labels
})
</script>

<template>
  <div class="space-y-2">
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <button
          type="button"
          class="flex w-full items-center justify-between rounded-md py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <span>Suchen in</span>
          <Icon
            name="heroicons:cog-6-tooth"
            class="h-4 w-4 shrink-0"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        class="w-64 p-0"
      >
        <div class="border-b px-3 py-2 text-xs font-semibold">
          Suchbereiche auswählen
        </div>
        <Command>
          <CommandInput
            placeholder="Bereiche filtern..."
            class="h-9"
          />
          <CommandEmpty>
            Keine Bereiche gefunden.
          </CommandEmpty>
          <CommandList class="max-h-64">
            <CommandGroup>
              <CommandItem
                value="Titel"
                class="flex items-center gap-2 cursor-pointer"
                @select.prevent="emit('toggleTitle')"
              >
                <Checkbox
                  :checked="searchTitle"
                  class="pointer-events-none"
                />
                <span>Titel</span>
              </CommandItem>
              <CommandItem
                v-for="section in sections"
                :key="section.id"
                :value="section.name"
                class="flex items-center gap-2 cursor-pointer"
                @select.prevent="emit('toggleSection', section.slug)"
              >
                <Checkbox
                  :checked="searchSections.includes(section.slug)"
                  class="pointer-events-none"
                />
                <span>{{ section.name }}</span>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
        <div class="flex items-center justify-between border-t p-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="h-7 px-2 text-xs"
            @click="emit('selectAll')"
          >
            Alle
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="h-7 px-2 text-xs"
            @click="emit('selectNone')"
          >
            Keine
          </Button>
        </div>
      </PopoverContent>
    </Popover>

    <div class="flex flex-wrap gap-1">
      <Badge
        v-if="allSelected"
        variant="secondary"
        class="font-normal text-xs"
      >
        Alle Bereiche
      </Badge>
      <span
        v-else-if="selectedLabels.length === 0"
        class="text-xs text-muted-foreground"
      >
        Keine ausgewählt
      </span>
      <template v-else>
        <Badge
          v-for="label in selectedLabels"
          :key="label"
          variant="secondary"
          class="font-normal text-xs"
        >
          {{ label }}
        </Badge>
      </template>
    </div>
  </div>
</template>
