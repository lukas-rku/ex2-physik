<script setup lang="ts">
import { useExperimentSearchQuery } from "~/composables/useExperimentSearchQuery"

const { showSearch = true } = defineProps<{
  showSearch?: boolean
}>()

const route = useRoute()
const searchQuery = useExperimentSearchQuery()

watch(
  () => route.query.search,
  (newSearch) => {
    if (typeof newSearch === "string") {
      searchQuery.value = newSearch
    }
  },
  { immediate: true },
)

function onSearchSubmit() {
  if (route.path !== "/experiments") {
    const trimmed = searchQuery.value.trim()
    navigateTo({
      path: "/experiments",
      query: trimmed ? { search: trimmed } : {},
    })
  }
}
</script>

<template>
  <nav
    :class="cn('flex items-center gap-2 lg:gap-4 w-full', $attrs.class ?? '')"
  >
    <NuxtLink
      href="/"
      class="text-xl font-medium transition-colors hover:text-primary shrink-0"
    >
      <div class="flex flex-row items-center space-x-2">
        <AtomLogo class="h-8 w-8 shrink-0 text-foreground" />
        <p>
          <span class="font-bold tracking-tight">EX</span><sup class="relative -top-[0.42em] mx-[0.02em] text-[0.65em] font-bold text-[hsl(var(--brand-accent))]">2</sup><span class="font-bold tracking-tight">Physik</span>
        </p>
      </div>
    </NuxtLink>
    <NuxtLink
      href="/experiments"
      class="shrink-0"
    >
      <Button
        variant="link"
        class="text-muted-foreground hidden sm:inline-flex"
      >
        Versuche entdecken
      </Button>
    </NuxtLink>
    <form
      v-if="showSearch"
      class="hidden md:block flex-1 max-w-md mx-2"
      @submit.prevent="onSearchSubmit"
    >
      <ExperimentSearch
        :search="searchQuery"
        @update:search="searchQuery = $event"
      />
    </form>
    <div class="flex-grow" />
    <ColorModeButton />
    <AuthControl />
  </nav>
</template>
