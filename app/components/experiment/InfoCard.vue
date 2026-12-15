<script lang="ts" setup>
import { getSignIconUrl } from "~/utils/signs"

const { experiment } = defineProps<{
  experiment: ExperimentDetail
}>()

const attributesWithoutDuration = computed(() =>
  experiment.attributes.filter(
    attribute => attribute.name.replace("\u00AD", "") !== "Vorbereitungszeit",
  ),
)

const preparationDuration = computed(() =>
  experiment.attributes.find(
    attribute => attribute.name.replace("\u00AD", "") === "Vorbereitungszeit",
  )?.values[0]?.value,
)

const warningSigns = computed(() =>
  (experiment.signs ?? []).filter((s: Sign) => s.type === "WARNING"),
)

const safetySigns = computed(() =>
  (experiment.signs ?? []).filter((s: Sign) => s.type === "SAFETY"),
)
</script>

<template>
  <Card class="p-4 space-y-4 shadow-sm">
    <!-- Rating Summary -->
    <div class="space-y-1.5">
      <h3 class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Bewertung
      </h3>
      <ExperimentRating
        :experiment="experiment"
        compact
      />
    </div>

    <Separator />

    <!-- Duration -->
    <div class="space-y-1.5">
      <h3 class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Dauer
      </h3>
      <div class="space-y-0.5 text-sm">
        <p v-if="preparationDuration">
          Vorbereitung: {{ preparationDuration }}
        </p>
        <p>
          Durchführung: ca. {{ durationToMinAndHourString(experiment.duration) }}
        </p>
      </div>
    </div>

    <Separator />

    <!-- Attributes -->
    <div class="space-y-2.5">
      <h3 class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Details
      </h3>
      <div
        v-if="attributesWithoutDuration.length"
        class="space-y-2.5"
      >
        <div
          v-for="attribute in attributesWithoutDuration"
          :key="attribute.id"
          class="space-y-1"
        >
          <p class="text-xs font-medium text-muted-foreground">
            {{ attribute.name }}
          </p>
          <div class="flex flex-wrap gap-1">
            <Badge
              v-for="val in attribute.values"
              :key="val.id"
              variant="secondary"
              class="font-normal text-xs"
            >
              {{ val.value }}
            </Badge>
          </div>
        </div>
      </div>
      <p
        v-else
        class="text-xs text-muted-foreground"
      >
        Attribute noch nicht gesetzt
      </p>
    </div>

    <Separator />

    <!-- Safety & Warning Signs -->
    <div class="space-y-3">
      <h3 class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Sicherheitshinweise
      </h3>
      <p
        v-if="!experiment.signs?.length"
        class="text-xs text-muted-foreground"
      >
        Keine Sicherheitszeichen gesetzt
      </p>

      <div
        v-if="warningSigns.length"
        class="space-y-2"
      >
        <p class="text-xs font-medium">
          Warnzeichen
        </p>
        <div class="grid grid-cols-3 gap-2">
          <div
            v-for="sign in warningSigns"
            :key="sign.id"
            class="flex flex-col items-center gap-1 text-center"
            :title="sign.name"
          >
            <img
              :src="getSignIconUrl(sign)"
              :alt="sign.name"
              class="w-10 h-10 object-contain"
            >
            <span class="text-[10px] leading-tight text-muted-foreground line-clamp-2">
              {{ sign.name }}
            </span>
          </div>
        </div>
      </div>

      <div
        v-if="safetySigns.length"
        class="space-y-2"
      >
        <p class="text-xs font-medium">
          Schutzzeichen
        </p>
        <div class="grid grid-cols-3 gap-2">
          <div
            v-for="sign in safetySigns"
            :key="sign.id"
            class="flex flex-col items-center gap-1 text-center"
            :title="sign.name"
          >
            <img
              :src="getSignIconUrl(sign)"
              :alt="sign.name"
              class="w-10 h-10 object-contain"
            >
            <span class="text-[10px] leading-tight text-muted-foreground line-clamp-2">
              {{ sign.name }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </Card>
</template>
