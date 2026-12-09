<script lang="ts" setup>
export interface TocItem {
  id: string
  label: string
}

const { items } = defineProps<{
  items: TocItem[]
}>()

const activeId = ref<string>(items[0]?.id ?? "")
let observer: IntersectionObserver | null = null

function updateFromScrollPosition() {
  if (!items.length) return
  if (window.scrollY < 40) {
    activeId.value = items[0]!.id
    return
  }
  const nearBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24
  if (nearBottom) {
    activeId.value = items[items.length - 1]!.id
  }
}

function setupObserver() {
  observer?.disconnect()
  observer = null

  if (!items.length || typeof IntersectionObserver === "undefined") return

  observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (visible[0]?.target.id) {
        activeId.value = visible[0].target.id
      }
    },
    {
      rootMargin: "-90px 0px -65% 0px",
      threshold: 0,
    },
  )

  for (const item of items) {
    const el = document.getElementById(item.id)
    if (el) observer.observe(el)
  }
}

onMounted(() => {
  setupObserver()
  window.addEventListener("scroll", updateFromScrollPosition, { passive: true })
})

watch(
  () => items.map(i => i.id).join(","),
  async () => {
    await nextTick()
    setupObserver()
  },
)

onBeforeUnmount(() => {
  observer?.disconnect()
  window.removeEventListener("scroll", updateFromScrollPosition)
})

function scrollToSection(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  activeId.value = id
  el.scrollIntoView({ behavior: "smooth", block: "start" })
}
</script>

<template>
  <nav
    v-if="items.length"
    aria-label="Inhaltsverzeichnis"
    class="space-y-2.5"
  >
    <h3 class="text-xs font-medium uppercase tracking-wider text-muted-foreground">
      Inhaltsverzeichnis
    </h3>
    <ul class="border-l border-border text-sm">
      <li
        v-for="item in items"
        :key="item.id"
      >
        <a
          :href="`#${item.id}`"
          class="-ml-px block border-l-2 py-1.5 pl-3 transition-colors"
          :class="activeId === item.id
            ? 'border-[hsl(var(--brand-accent))] font-medium text-foreground'
            : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'"
          @click.prevent="scrollToSection(item.id)"
        >
          {{ item.label }}
        </a>
      </li>
    </ul>
  </nav>
</template>
