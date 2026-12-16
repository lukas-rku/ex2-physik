<script lang="ts" setup>
import { CheckCheck, Mail, MailOpen, Trash2, Bell, Inbox, ArrowRight } from "lucide-vue-next"
import type { Notification, NotificationResponse, NotificationType } from "~~/shared/types/Notification.type"

await useUserOrThrowError()
const { markAsRead, markAsUnread, markAllAsRead, deleteNotification, unreadCount } = useNotifications()

const { page, pageSize } = getRequestPageMeta()
const activeFilter = ref<"all" | "unread" | "read">("all")

const { data: notifications, error, status, refresh } = await useLazyFetch<NotificationResponse>("/api/notifications", {
  query: { page, pageSize, filter: activeFilter },
})

watch(notifications, (value) => {
  if (value) unreadCount.value = value.unreadCount
}, { immediate: true })

const defaultTypeConfig = { icon: "lucide:bell", color: "text-muted-foreground", bg: "bg-muted border-border" }
const typeConfig: Partial<Record<NotificationType, typeof defaultTypeConfig>> = {
  REPORT_NEW: { icon: "lucide:triangle-alert", color: "text-destructive", bg: "bg-destructive/10 border-destructive/20" },
  REPORT_STATUS_UPDATE: { icon: "lucide:refresh-cw", color: "text-blue-500", bg: "bg-blue-500/10 border-blue-500/20" },
  EXPERIMENT_REJECTED: { icon: "lucide:ban", color: "text-orange-500", bg: "bg-orange-500/10 border-orange-500/20" },
  EXPERIMENT_PUBLISHED: { icon: "lucide:check-circle", color: "text-emerald-500", bg: "bg-emerald-500/10 border-emerald-500/20" },
  REVIEW_ASSIGNED: { icon: "lucide:clipboard-check", color: "text-purple-500", bg: "bg-purple-500/10 border-purple-500/20" },
  EDITOR_APPLICATION_NEW: { icon: "lucide:user-plus", color: "text-blue-500", bg: "bg-blue-500/10 border-blue-500/20" },
  EDITOR_APPLICATION_APPROVED: { icon: "lucide:badge-check", color: "text-emerald-500", bg: "bg-emerald-500/10 border-emerald-500/20" },
  EDITOR_APPLICATION_REJECTED: { icon: "lucide:user-x", color: "text-orange-500", bg: "bg-orange-500/10 border-orange-500/20" },
  EDITOR_ROLE_REVOKED: { icon: "lucide:shield-off", color: "text-destructive", bg: "bg-destructive/10 border-destructive/20" },
  REVIEWER_APPLICATION_NEW: { icon: "lucide:user-plus", color: "text-blue-500", bg: "bg-blue-500/10 border-blue-500/20" },
  REVIEWER_APPLICATION_APPROVED: { icon: "lucide:badge-check", color: "text-emerald-500", bg: "bg-emerald-500/10 border-emerald-500/20" },
  REVIEWER_APPLICATION_REJECTED: { icon: "lucide:user-x", color: "text-orange-500", bg: "bg-orange-500/10 border-orange-500/20" },
  REVIEWER_ROLE_REVOKED: { icon: "lucide:shield-off", color: "text-destructive", bg: "bg-destructive/10 border-destructive/20" },
  SYSTEM: { icon: "lucide:bell", color: "text-muted-foreground", bg: "bg-muted border-border" },
}

function getTypeConfig(type: NotificationType) {
  return typeConfig[type] ?? defaultTypeConfig
}

const formatDate = (dateStr: string | Date) => {
  const date = new Date(dateStr)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMin < 1) return "Gerade eben"
  if (diffMin < 60) return `vor ${diffMin} Min.`
  if (diffHours < 24) return `vor ${diffHours} Std.`
  if (diffDays < 7) return `vor ${diffDays} Tagen`
  return date.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" })
}

const handleToggleRead = async (notif: Notification) => {
  if (notif.isRead) {
    await markAsUnread(notif.id)
  } else {
    await markAsRead(notif.id)
  }
  await refresh()
}

const handleDelete = async (id: string) => {
  await deleteNotification(id)
  await refresh()
}

const handleMarkAllRead = async () => {
  await markAllAsRead()
  await refresh()
}

// Long messages are cut after two lines and can be expanded
const expanded = ref(new Set<string>())
const overflowing = ref(new Set<string>())
const messageElements = new Map<string, HTMLElement>()

function setMessageElement(id: string, el: unknown) {
  if (el instanceof HTMLElement) {
    messageElements.set(id, el)
  } else {
    messageElements.delete(id)
  }
}

/** Checks which collapsed messages are cut off, only those get a "Mehr anzeigen" button */
function measureOverflow() {
  const result = new Set<string>()
  for (const [id, el] of messageElements) {
    if (expanded.value.has(id) || el.scrollHeight > el.clientHeight + 1) {
      result.add(id)
    }
  }
  overflowing.value = result
}

function toggleExpanded(id: string) {
  if (expanded.value.has(id)) {
    expanded.value.delete(id)
  } else {
    expanded.value.add(id)
  }
}

watch(() => notifications.value?.items, async () => {
  await nextTick()
  measureOverflow()
})

onMounted(() => {
  measureOverflow()
  window.addEventListener("resize", measureOverflow)
})
onBeforeUnmount(() => {
  window.removeEventListener("resize", measureOverflow)
})

const linkLabel = (link: string) => link === "/profile" ? "Zum Profil" : "Ansehen"

const handleLinkClick = async (notif: Notification) => {
  if (!notif.isRead) {
    await markAsRead(notif.id)
    await refresh()
  }
}
</script>

<template>
  <div class="mx-auto max-w-4xl p-6 lg:py-10">
    <header class="flex flex-wrap items-center justify-between gap-4 border-b pb-8">
      <div class="flex items-center gap-4">
        <div class="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-inner">
          <Bell class="size-6" />
        </div>
        <div>
          <h1 class="text-3xl font-bold tracking-tight">
            Postfach
          </h1>
          <div class="mt-1 flex items-center gap-2 text-sm">
            <Badge
              v-if="unreadCount"
              variant="secondary"
              class="gap-1.5 rounded-md px-1.5 py-0"
            >
              <span class="size-1.5 rounded-full bg-primary animate-pulse" />
              {{ unreadCount }} neu
            </Badge>
            <span
              v-else-if="status === 'success'"
              class="flex items-center gap-1.5 text-muted-foreground"
            >
              <CheckCheck class="size-4 text-emerald-500" /> Alles gelesen
            </span>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <div class="inline-flex items-center rounded-lg border bg-muted/50 p-1">
          <Button
            v-for="f in (['all', 'unread', 'read'] as const)"
            :key="f"
            variant="ghost"
            size="sm"
            :class="['h-7 px-3 text-xs font-medium', activeFilter === f && 'bg-background shadow-sm hover:bg-background']"
            @click="activeFilter = f; page = 1"
          >
            {{ f === 'all' ? 'Alle' : f === 'unread' ? 'Neu' : 'Archiv' }}
          </Button>
        </div>
        <Button
          variant="outline"
          size="icon"
          class="rounded-lg"
          aria-label="Alle als gelesen markieren"
          title="Alle als gelesen markieren"
          :disabled="!unreadCount"
          @click="handleMarkAllRead"
        >
          <CheckCheck class="size-4" />
        </Button>
      </div>
    </header>

    <main class="mt-8 space-y-4">
      <div
        v-if="error"
        role="alert"
        class="space-y-2"
      >
        <p>Das Postfach konnte nicht geladen werden.</p>
        <Button
          variant="outline"
          @click="refresh()"
        >
          Erneut versuchen
        </Button>
      </div>
      <p
        v-else-if="status === 'pending'"
        role="status"
      >
        Postfach wird geladen …
      </p>
      <template v-else-if="notifications?.items.length">
        <div
          v-for="notif in notifications.items"
          :key="notif.id"
          :class="[
            'relative flex flex-col gap-4 rounded-xl border p-4 transition-all md:flex-row',
            notif.isRead ? 'bg-muted/30 opacity-75' : 'bg-card shadow-sm ring-1 ring-primary/5',
          ]"
        >
          <div :class="['flex size-12 shrink-0 items-center justify-center rounded-xl border shadow-sm', getTypeConfig(notif.type).bg]">
            <Icon
              :name="getTypeConfig(notif.type).icon"
              :class="['size-6', getTypeConfig(notif.type).color]"
            />
          </div>

          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1 space-y-1">
                <h3 :class="['text-sm leading-none [overflow-wrap:anywhere]', !notif.isRead ? 'font-bold' : 'font-medium text-foreground/70']">
                  {{ notif.title }}
                </h3>
                <p
                  :ref="el => setMessageElement(notif.id, el)"
                  :class="[
                    'text-sm text-muted-foreground leading-relaxed [overflow-wrap:anywhere]',
                    expanded.has(notif.id) ? 'whitespace-pre-wrap' : 'line-clamp-2',
                  ]"
                >
                  {{ notif.message }}
                </p>
                <button
                  v-if="overflowing.has(notif.id)"
                  type="button"
                  class="text-xs font-semibold text-primary hover:underline"
                  @click="toggleExpanded(notif.id)"
                >
                  {{ expanded.has(notif.id) ? "Weniger anzeigen" : "Mehr anzeigen" }}
                </button>
              </div>
              <time class="shrink-0 text-[10px] font-bold uppercase tracking-wider text-muted-foreground pt-0.5">
                {{ formatDate(notif.createdAt) }}
              </time>
            </div>

            <div class="flex items-center justify-between pt-3">
              <Button
                v-if="notif.link"
                as-child
                size="sm"
                variant="secondary"
                class="h-8 gap-2 rounded-lg px-3 font-semibold"
                @click="handleLinkClick(notif)"
              >
                <NuxtLink :to="notif.link">
                  {{ linkLabel(notif.link) }} <ArrowRight class="size-3.5" />
                </NuxtLink>
              </Button>
              <div v-else />

              <div class="flex gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  class="size-8 text-muted-foreground"
                  :aria-label="notif.isRead ? 'Als ungelesen markieren' : 'Als gelesen markieren'"
                  @click="handleToggleRead(notif)"
                >
                  <component
                    :is="notif.isRead ? Mail : MailOpen"
                    class="size-4"
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  class="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  @click="handleDelete(notif.id)"
                >
                  <Trash2 class="size-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </template>

      <div
        v-else
        class="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-dashed py-24 text-center bg-muted/5"
      >
        <div class="flex size-16 items-center justify-center rounded-2xl bg-muted/50 mb-4 ring-1 ring-border">
          <Inbox class="size-8 text-muted-foreground/40" />
        </div>
        <h2 class="text-lg font-semibold tracking-tight">
          Postfach leer
        </h2>
        <p class="text-sm text-muted-foreground max-w-xs mx-auto">
          {{ activeFilter === 'unread' ? 'Keine neuen Nachrichten vorhanden.' : 'Du hast derzeit keine Nachrichten in deinem Postfach.' }}
        </p>
        <Button
          v-if="activeFilter !== 'all'"
          variant="link"
          class="mt-2"
          @click="activeFilter = 'all'"
        >
          Alle anzeigen
        </Button>
      </div>
    </main>

    <footer
      v-if="notifications?.pagination.total"
      class="mt-10 border-t pt-8 flex justify-center"
    >
      <MyPagination
        v-model="page"
        :page-meta="notifications.pagination"
      />
    </footer>
  </div>
</template>
