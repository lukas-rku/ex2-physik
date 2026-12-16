<script lang="ts" setup>
const { checked, attributes, showUndoButton, showAllSelected } = defineProps<{
  checked: string[][]
  attributes: ExperimentAttributeDetail[] | undefined
  showUndoButton: boolean
  showAllSelected: boolean
}>()

const emit = defineEmits<{
  (event: "update:checked", value: string[][]): void
}>()

function updateModelValue(value: string[][]) {
  emit("update:checked", value)
}

function updateModelValueAtIndex(index: number, value: string[]) {
  const newChecked = checked.slice()
  newChecked[index] = value
  updateModelValue(newChecked)
}

function selectedToString(selected: string[], attribute: ExperimentAttributeDetail) {
  if (selected.length) {
    const selectedValues = selected.map(id => attribute.values.find(value => value.id === id)?.value)
    return showAllSelected ? selectedValues.join(", ") : selectedValues.at(0)
  } else {
    return "Alle"
  }
}
</script>

<template>
  <div class="space-y-3 w-full">
    <div
      v-for="(attribute, attributeIndex) in attributes"
      :key="attribute.id"
      class="w-full space-y-1.5"
    >
      <Label class="text-xs font-medium text-muted-foreground">
        {{ attribute.name }}
      </Label>
      <MultiSelect
        :options="attribute.values"
        search-placeholder="Suche..."
        :multiple="attribute.multipleSelection"
        :model-value="checked[attributeIndex] ?? []"
        :value-for-option="option => option.value"
        :show-reset-button="true"
        @update:model-value="updateModelValueAtIndex(attributeIndex, $event)"
      >
        <template #empty>
          Keine Optionen gefunden.
        </template>
        <template #preview="{ selected }">
          <span class="whitespace-nowrap truncate">
            {{ selectedToString(selected, attribute) }}
            <Badge
              v-if="!showAllSelected && selected.length > 1"
              variant="outline"
              class="ml-1"
            >
              +{{ selected.length - 1 }}
            </Badge>
          </span>
        </template>
        <template #option="{ option }">
          {{ option.value }}
        </template>
      </MultiSelect>
    </div>

    <div
      v-if="showUndoButton"
      class="pt-1"
    >
      <ExperimentUndoFilters
        :checked="checked"
        class="w-full"
        @update:checked="updateModelValue"
      />
    </div>
  </div>
</template>
