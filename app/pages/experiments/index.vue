<script setup lang='ts'>
import type { Sign } from "~~/shared/types/Sign.type"
import ExperimentSearchScopeSelector from "~/components/experiment/SearchScopeSelector.vue"
import { useExperimentSearchQuery } from "~/composables/useExperimentSearchQuery"
import { getSignIconUrl } from "~/utils/signs"

const route = useRoute()
const user = await useUser()
const search = useExperimentSearchQuery()
search.value = typeof route.query.search === "string" ? route.query.search : ""

const sectionSearch = ref<string>((route.query.sections as string) || "")
const fetched = ref<boolean>(false)
const searchApiInput = ref<string>(search.value)
const sort = ref<string[]>([(route.query.sort as string) || "none"])
const attributeFilter = ref<string>((route.query.attributes as string) || "")

const { page, pageSize } = getRequestPageMeta()

// Limit for previewing signs in the card
const SIGN_PREVIEW_LIMIT = 6

function getPreviewSigns(signs: Sign[]) {
  return [...signs]
    .sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === "WARNING" ? -1 : 1
      }
      return a.iconPath.localeCompare(b.iconPath)
    })
    .slice(0, SIGN_PREVIEW_LIMIT)
}

function hasMoreSigns(signs: Sign[]) {
  return signs.length > SIGN_PREVIEW_LIMIT
}

const isLoading = ref(false)
const { data } = useLazyFetch("/api/experiments", {
  query: {
    page: page,
    pageSize: pageSize,
    sort: sort,
    attributes: attributeFilter,
    search: searchApiInput,
    sections: sectionSearch,
  },
  onRequest: () => {
    fetched.value = false
    setTimeout(() => {
      if (!fetched.value) {
        isLoading.value = true
      }
    }, 100)
  },
  onResponse: () => {
    isLoading.value = false
    fetched.value = true
  },
})

watch([searchApiInput, sort, attributeFilter, sectionSearch], () => {
  page.value = 1
})

/* Search scope tags */
const { data: sections } = await useFetch(`/api/experiments/sections`)

const searchTitle = ref(false)
const searchSections = ref<string[]>([])

function updateSectionSearch() {
  const parts = []
  if (searchTitle.value) parts.push("titel")
  if (searchSections.value.length > 0) parts.push(...searchSections.value)

  sectionSearch.value = parts.length > 0 ? parts.join(",") : "keine"
}

function initializeSearchSections() {
  if (sectionSearch.value.length > 0) {
    sectionSearch.value.split(",").forEach((sec) => {
      if (sec === "titel") {
        searchTitle.value = true
      } else if (sections.value?.map(section => section.slug).includes(sec)) {
        searchSections.value.push(sec)
      }
    })
  } else {
    searchTitle.value = true
    sections.value?.forEach(section => searchSections.value.push(section.slug))
    updateSectionSearch()
  }
}
initializeSearchSections()

watch([searchTitle, searchSections], () => {
  updateSectionSearch()
})

function toggleSearchTitle() {
  searchTitle.value = !searchTitle.value
}

function toggleSearchSection(slug: string) {
  if (searchSections.value.includes(slug)) {
    searchSections.value = searchSections.value.filter(s => s !== slug)
  } else {
    searchSections.value = [...searchSections.value, slug]
  }
}

function selectAllSearchScopes() {
  searchTitle.value = true
  searchSections.value = (sections.value ?? []).map(section => section.slug)
}

function selectNoSearchScopes() {
  searchTitle.value = false
  searchSections.value = []
}

const isSearchScopeCustomized = computed(() => {
  const totalSections = sections.value?.length ?? 0
  return !searchTitle.value || searchSections.value.length !== totalSections
})

let searchTimeout: ReturnType<typeof setTimeout>
watch(search, (newSearch) => {
  isLoading.value = true
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(() => {
    searchApiInput.value = newSearch
  }, 400)
})

/* Attributes */
const { data: attributes } = await useFetch(`/api/experiments/attributes`)

function initializeFilterChecklist(): string[][] {
  const list: string[][] = Array.from({ length: attributes.value?.length ?? 0 }, () => [])
  if (!attributes.value || !attributeFilter.value) {
    return list
  }
  attributeFilter.value.split(",").forEach((slug) => {
    attributes.value?.forEach((attribute, attrIndex) => {
      attribute.values.forEach((value) => {
        if (value.slug === slug && !list[attrIndex]?.includes(value.id)) {
          list[attrIndex]?.push(value.id)
        }
      })
    })
  })
  return list
}

const sortOptions = [
  { id: "none", label: "Keine Sortierung" },
  { id: "alphabetical", label: "Alphabetisch" },
  { id: "duration", label: "Durchführungsdauer" },
  { id: "ratingsAvg", label: "Bewertung" },
]

const checked = ref<string[][]>(initializeFilterChecklist())

/* Mobile Filter Dialog */
const filterDialogOpen = ref(false)

function resetAllFilters() {
  checked.value = (attributes.value ?? []).map(() => [])
  searchTitle.value = true
  searchSections.value = (sections.value ?? []).map(section => section.slug)
}

const activeFilterCount = computed(() => {
  const attributeCount = checked.value.reduce((acc, group) => acc + group.length, 0)
  return attributeCount + (isSearchScopeCustomized.value ? 1 : 0)
})

function mapFilterIdToSlug(id: string) {
  for (const attribute of attributes.value || []) {
    for (const value of attribute.values) {
      if (id === value.id) {
        return value.slug
      }
    }
  }
  return ""
}

watch(checked, () => {
  attributeFilter.value = checked.value
    .map(attribute => attribute.map(attributeValue => mapFilterIdToSlug(attributeValue)).join(","))
    .filter(attribute => attribute.length > 0)
    .join(",")
})

function getExperimentAttributeRows(experiment: ExperimentList) {
  if (!attributes.value) return []
  const flatValues = experiment.attributes.flatMap(attr => attr.values)
  const flatIds = new Set(flatValues.map(v => v.id))
  return attributes.value
    .map(attribute => ({
      id: attribute.id,
      name: attribute.name,
      values: attribute.values.filter(v => flatIds.has(v.id)),
    }))
    .filter(row => row.values.length > 0)
}

const router = useRouter()
watch([sort, attributeFilter, page, pageSize, search, searchTitle, sectionSearch], () => {
  const query: {
    attributes?: string
    page?: number
    pageSize?: number
    sort?: string
    search?: string
    sections?: string
  } = {}
  if (attributeFilter.value !== "") {
    query.attributes = attributeFilter.value
  }
  if (page.value !== defaultPage) {
    query.page = page.value
  }
  if (pageSize.value !== defaultPageSize) {
    query.pageSize = pageSize.value
  }
  if (sort.value[0] !== "none") {
    query.sort = sort.value[0]
  }
  if (search.value !== "") {
    query.search = search.value
  }
  if (sectionSearch.value.split(",").length !== (sections.value?.length || 7) + 1) {
    if (sectionSearch.value.length === 0) {
      query.sections = "keine"
    } else {
      query.sections = sectionSearch.value
    }
  }
  router.replace({ path: route.path, query })
})
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[276px_minmax(0,1fr)] gap-6 items-start">
    <!-- Left Sticky Sidebar (Desktop) -->
    <aside class="hidden lg:block sticky top-20 self-start max-h-[calc(100vh-6rem)] overflow-y-auto px-1.5 -mx-1.5 py-1 space-y-5">
      <div class="flex items-center justify-between">
        <h2 class="text-sm font-semibold tracking-tight">
          Filter
        </h2>
        <Button
          v-if="activeFilterCount > 0"
          variant="ghost"
          size="sm"
          class="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          @click="resetAllFilters"
        >
          Zurücksetzen
          <Icon
            name="heroicons:arrow-uturn-left"
            class="ml-1.5 h-3.5 w-3.5"
          />
        </Button>
      </div>

      <ExperimentFilters
        :checked="checked"
        :attributes="attributes"
        :show-undo-button="false"
        :show-all-selected="false"
        @update:checked="checked = $event"
      />

      <Separator />

      <!-- Search Scope Multi-Select Popover -->
      <ExperimentSearchScopeSelector
        :search-title="searchTitle"
        :search-sections="searchSections"
        :sections="sections"
        @toggle-title="toggleSearchTitle"
        @toggle-section="toggleSearchSection"
        @select-all="selectAllSearchScopes"
        @select-none="selectNoSearchScopes"
      />

      <template v-if="user">
        <Separator />
        <Button
          variant="outline"
          size="sm"
          class="w-full justify-start"
          as-child
        >
          <NuxtLink to="/experiments/favorites">
            <Icon
              name="heroicons:heart"
              class="mr-2 h-4 w-4 text-red-500"
            />
            Zu meinen Favoriten
          </NuxtLink>
        </Button>
      </template>
    </aside>

    <!-- Main Content Column -->
    <div class="min-w-0 space-y-4">
      <!-- Compact Mobile & Tablet Controls -->
      <div class="flex items-center gap-2 lg:hidden">
        <div class="flex-1 md:hidden">
          <ExperimentSearch
            :search="search"
            @update:search="search = $event"
          />
        </div>

        <Dialog v-model:open="filterDialogOpen">
          <DialogTrigger as-child>
            <Button
              variant="outline"
              size="sm"
              class="h-9 shrink-0"
            >
              <Icon
                name="heroicons:adjustments-horizontal"
                class="mr-1.5 h-4 w-4"
              />
              Filter
              <Badge
                v-if="activeFilterCount > 0"
                variant="secondary"
                class="ml-1.5 h-5 rounded-full px-1.5 text-[11px] tabular-nums"
              >
                {{ activeFilterCount }}
              </Badge>
            </Button>
          </DialogTrigger>
          <DialogContent class="sm:max-w-[440px] max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Filter & Sucheinstellungen</DialogTitle>
            </DialogHeader>
            <div class="space-y-5 py-2 px-1">
              <ExperimentFilters
                :checked="checked"
                :attributes="attributes"
                :show-undo-button="false"
                :show-all-selected="true"
                @update:checked="checked = $event"
              />
              <Separator />
              <ExperimentSearchScopeSelector
                :search-title="searchTitle"
                :search-sections="searchSections"
                :sections="sections"
                @toggle-title="toggleSearchTitle"
                @toggle-section="toggleSearchSection"
                @select-all="selectAllSearchScopes"
                @select-none="selectNoSearchScopes"
              />
            </div>
            <DialogFooter class="flex flex-row justify-between gap-2 sm:justify-between">
              <Button
                v-if="activeFilterCount > 0"
                variant="ghost"
                type="button"
                @click="resetAllFilters"
              >
                Zurücksetzen
              </Button>
              <Button
                type="button"
                class="ml-auto"
                @click="filterDialogOpen = false"
              >
                Fertig
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Button
          v-if="user"
          variant="outline"
          size="icon"
          class="h-9 w-9 shrink-0"
          aria-label="Zu meinen Favoriten"
          as-child
        >
          <NuxtLink to="/experiments/favorites">
            <Icon
              name="heroicons:heart"
              class="h-4 w-4 text-red-500"
            />
          </NuxtLink>
        </Button>
      </div>

      <!-- Title + Count Badge + Sort Row -->
      <div class="flex items-center justify-between gap-3">
        <h1 class="text-xl font-bold tracking-tight flex items-center gap-2">
          Alle Experimente
          <Badge
            variant="secondary"
            class="rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
          >
            {{ isLoading ? "…" : (data?.pagination.total ?? 0) }}
          </Badge>
        </h1>
        <div class="w-44 sm:w-52 shrink-0">
          <MultiSelect
            :model-value="sort"
            :options="sortOptions"
            :value-for-option="(option) => option.label"
            search-placeholder="Sortierung"
            :allow-none="false"
            @update:model-value="sort = $event"
          >
            <template #empty>
              Sortierung
            </template>
            <template #preview="{ selected }">
              {{ sortOptions.find((option) => option.id === selected[0])?.label }}
            </template>
            <template #option="{ option }">
              {{ option.label }}
            </template>
          </MultiSelect>
        </div>
      </div>

      <!-- Experiments Grid -->
      <div
        v-if="!isLoading"
        class="space-y-6"
      >
        <div class="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
          <NuxtLink
            v-for="experiment in data?.items"
            :key="experiment.id"
            :to="`/experiments/${experiment.slug}`"
            class="group block h-full focus:outline-none"
          >
            <Card class="flex flex-col h-full overflow-hidden transition-shadow hover:shadow-md group-focus-visible:ring-2 group-focus-visible:ring-ring">
              <!-- Uniform Fixed-Height Banner with Swipe-Up Reveal -->
              <div class="relative h-52 w-full overflow-hidden bg-muted/20">
                <!-- Revealed Attribute Info Underneath -->
                <div class="absolute inset-0 p-3.5 bg-card overflow-y-auto flex flex-col justify-center gap-2 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0 transition-all duration-300 ease-out">
                  <template v-if="getExperimentAttributeRows(experiment).length">
                    <div
                      v-for="row in getExperimentAttributeRows(experiment)"
                      :key="row.id"
                      class="flex items-start justify-between gap-2 text-xs"
                    >
                      <span class="text-muted-foreground font-medium shrink-0 pt-0.5">
                        {{ row.name }}
                      </span>
                      <div class="flex flex-wrap justify-end gap-1">
                        <Badge
                          v-for="val in row.values"
                          :key="val.id"
                          variant="secondary"
                          class="h-5 px-1.5 text-[11px] font-normal"
                        >
                          {{ val.value }}
                        </Badge>
                      </div>
                    </div>
                  </template>
                  <p
                    v-else
                    class="text-xs text-muted-foreground text-center"
                  >
                    Keine weiteren Attribute
                  </p>
                </div>

                <!-- Image Banner (swipes up out of the way on hover/focus) -->
                <div class="absolute inset-0 z-10 bg-muted/30 transition-transform duration-300 ease-out group-hover:-translate-y-full group-focus-visible:-translate-y-full will-change-transform">
                  <NuxtPicture
                    format="webp,avif"
                    width="470"
                    :src="experiment.previewImage?.path ?? 'experiment_placeholder.png'"
                    alt="Preview Image"
                    class="block w-full h-full"
                    :img-attrs="{
                      class: 'w-full h-full object-cover',
                    }"
                  />
                </div>
              </div>

              <Separator />

              <!-- Card Footer -->
              <CardFooter class="flex flex-col items-start p-4 gap-2.5 flex-1">
                <CardTitle class="text-base font-semibold leading-snug line-clamp-2 text-foreground group-hover:text-primary transition-colors">
                  {{ experiment.name }}
                </CardTitle>
                <div class="flex items-center justify-between gap-2 w-full">
                  <Badge class="text-left">
                    <Icon
                      name="heroicons:clock"
                      class="mr-1.5 h-3.5 w-3.5"
                    />
                    {{ experiment.duration }} Min.
                  </Badge>
                  <ExperimentRating
                    :experiment="experiment"
                    :small="true"
                  />
                </div>
                <div
                  v-if="experiment.signs.length"
                  class="flex items-center gap-1.5 flex-wrap mt-auto pt-1"
                >
                  <img
                    v-for="sign in getPreviewSigns(experiment.signs)"
                    :key="sign.id"
                    :src="getSignIconUrl(sign)"
                    :alt="sign.name"
                    class="w-7 h-7 object-contain"
                    :title="sign.name"
                  >
                  <span
                    v-if="hasMoreSigns(experiment.signs)"
                    class="text-muted-foreground text-xs font-semibold"
                  >
                    …
                  </span>
                </div>
              </CardFooter>
            </Card>
          </NuxtLink>
        </div>

        <MyPagination
          v-model="page"
          :page-meta="data?.pagination"
        />
      </div>

      <!-- Loading Skeletons -->
      <div
        v-else
        class="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"
      >
        <div
          v-for="index in 6"
          :key="index"
          class="flex flex-col rounded-xl border overflow-hidden"
        >
          <Skeleton class="h-52 w-full rounded-none" />
          <div class="p-4 space-y-2.5">
            <Skeleton class="h-5 w-3/4" />
            <Skeleton class="h-4 w-1/2" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
