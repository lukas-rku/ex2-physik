<script lang="ts" setup>
const props = defineProps<{
  experiment: Pick<ExperimentList, "ratingsSum" | "ratingsCount">
  small?: boolean
  compact?: boolean
}>()
const ratingsSum = computed(() => props.experiment.ratingsSum)
const ratingsCount = computed(() => props.experiment.ratingsCount)
const ratingsAvg = computed(() => (ratingsSum.value / ratingsCount.value).toFixed(1))

function ratingsString() {
  if (ratingsCount.value === 0) {
    return "Keine Bewertungen"
  } else if (ratingsCount.value === 1) {
    return "1 Bewertung"
  } else {
    return `${ratingsCount.value} Bewertungen`
  }
}
</script>

<template>
  <div
    v-if="compact"
    class="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
  >
    <ExperimentRatingStars
      :selected="ratingsCount ? ratingsSum / ratingsCount : 0"
    />
    <span>
      {{ ratingsCount === 0 ? "" : ratingsAvg }}
      ({{ ratingsString() }})
    </span>
  </div>
  <div
    v-else-if="!small"
    class="flex flex-col sm:flex-row items-center space-x-2 text-muted-foreground"
  >
    <ExperimentRatingStars
      :selected="ratingsSum / ratingsCount"
    />
    <p class="py-1 flex justify-center">
      {{ ratingsCount === 0 ? "" : ratingsAvg }}
      ({{ ratingsString() }})
    </p>
  </div>
  <div
    v-else
    class="flex flex-row space-x-1 text-muted-foreground items-center"
  >
    <template
      v-if="ratingsCount !== 0"
    >
      <Icon
        name="heroicons:star"
        class="w-4 h-4"
      />
      <p>
        {{ ratingsAvg }}
      </p>
    </template>
    <p>
      ({{ ratingsString() }})
    </p>
  </div>
</template>
