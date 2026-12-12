<script lang="ts" setup>
const props = defineProps<{
  experiment: Pick<ExperimentList, "id">
}>()
const id = computed(() => props.experiment.id)

const canRate = await allows(experimentAbilities.rate)

const { data: ownRating } = await useFetch<ExperimentRating>(`/api/experiments/ratings/${id.value}`)

async function deleteRating() {
  await $fetch(`/api/experiments/ratings/${id.value}`, {
    method: "DELETE",
  })
  ownRating.value = undefined
}

async function submitRating(newRating: number) {
  await $fetch(`/api/experiments/ratings/${id.value}`, {
    method: ownRating.value ? "PUT" : "POST",
    body: {
      value: newRating,
    },
  })
  ownRating.value = { value: newRating }
}
</script>

<template>
  <Card
    v-if="canRate"
    class="p-5 space-y-3"
  >
    <h2 class="text-lg font-semibold">
      Reproduzierbarkeit des Versuchs bewerten
    </h2>

    <div class="flex flex-col sm:flex-row items-start sm:items-center gap-3">
      <ExperimentRatingStars
        :selected="ownRating?.value ?? 0"
        :editable="true"
        @update:selected="submitRating"
      />
      <Button
        v-if="ownRating"
        variant="outline"
        size="sm"
        @click="deleteRating"
      >
        Eigene Bewertung entfernen
      </Button>
    </div>
  </Card>
</template>
