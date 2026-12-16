<script setup lang="ts">
import { useToast } from "@/components/ui/toast/use-toast"
import { editorApplicationAbilities } from "~~/shared/utils/abilities"
import { applicationTypeLabels } from "~~/shared/schemas/editorApplication.schema"

definePageMeta({
  title: "Editor-/Reviewer-Bewerbungen",
  description: "Bewerbungen als Editor oder Reviewer prüfen",
})

authorize(editorApplicationAbilities.getAll)

const { toast } = useToast()
const { page, pageSize } = getRequestPageMeta()
const status = ref<EditorApplicationStatus>("PENDING")
const type = ref<ApplicationType | "ALL">("ALL")
const typeQuery = computed(() => type.value === "ALL" ? undefined : type.value)

watch([status, type], () => {
  page.value = 1
})

const { data, refresh } = useLazyFetch<Page<EditorApplicationWithUser>>("/api/editor-applications", {
  query: { page, pageSize, status, type: typeQuery },
})

const typeFilterLabels: Record<ApplicationType | "ALL", string> = {
  ALL: "Alle",
  ...applicationTypeLabels,
}

const statusLabels: Record<EditorApplicationStatus, string> = {
  PENDING: "Offen",
  APPROVED: "Angenommen",
  REJECTED: "Abgelehnt",
}

// IDs of applications with a running request, so that several applications can be decided at the same time
const deciding = ref(new Set<string>())

async function decide(application: EditorApplicationWithUser, decision: "APPROVED" | "REJECTED") {
  if (deciding.value.has(application.id)) return
  deciding.value.add(application.id)
  try {
    await $fetch(`/api/editor-applications/${application.id}`, {
      method: "PUT",
      body: { status: decision },
    })
    toast({
      title: decision === "APPROVED" ? "Bewerbung angenommen" : "Bewerbung abgelehnt",
      description: decision === "APPROVED"
        ? `${application.user.name} ist jetzt ${applicationTypeLabels[application.type]}.`
        : `Die Bewerbung von ${application.user.name} wurde abgelehnt.`,
      variant: "success",
    })
    await refresh()
  } catch (error) {
    if ((error as { statusCode?: number })?.statusCode === 409) {
      // Another admin was faster: show the current state instead of asking to retry
      toast({
        title: "Bereits bearbeitet",
        description: "Diese Bewerbung wurde bereits bearbeitet.",
      })
      await refresh()
    } else {
      toast({
        title: "Fehler",
        description: "Die Bewerbung konnte nicht aktualisiert werden. Bitte versuche es erneut.",
        variant: "destructive",
      })
    }
  } finally {
    deciding.value.delete(application.id)
  }
}

function formatDate(date: string | Date) {
  return new Date(date).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" })
}
</script>

<template>
  <div class="container py-10 mx-auto">
    <Button
      as-child
      variant="outline"
      size="sm"
      class="mb-6"
    >
      <NuxtLink to="/inbox">
        <Icon
          name="heroicons:arrow-left"
          class="w-4 h-4 mr-1.5"
        />
        Zurück
      </NuxtLink>
    </Button>

    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <h1 class="text-2xl font-semibold">
        Editor-/Reviewer-Bewerbungen
      </h1>
      <div class="flex flex-wrap gap-2">
        <Button
          v-for="(label, key) in typeFilterLabels"
          :key="key"
          :variant="type === key ? 'default' : 'outline'"
          size="sm"
          @click="type = key"
        >
          {{ label }}
        </Button>
      </div>
      <div class="flex gap-2">
        <Button
          v-for="(label, key) in statusLabels"
          :key="key"
          :variant="status === key ? 'default' : 'outline'"
          size="sm"
          @click="status = key"
        >
          {{ label }}
        </Button>
      </div>
    </div>

    <p
      v-if="data && data.items.length === 0"
      class="text-muted-foreground"
    >
      Keine Bewerbungen vorhanden.
    </p>

    <div class="space-y-4">
      <Card
        v-for="application in data?.items ?? []"
        :key="application.id"
      >
        <CardContent class="p-6">
          <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <p class="font-medium">
                  {{ application.user.name }}
                </p>
                <Badge variant="outline">
                  {{ formatRoles(application.user) }}
                </Badge>
                <Badge variant="secondary">
                  Bewerbung als {{ applicationTypeLabels[application.type] }}
                </Badge>
              </div>
              <p class="text-sm text-muted-foreground">
                {{ application.user.email }} · {{ formatDate(application.createdAt) }}
              </p>
              <p class="mt-3 whitespace-pre-wrap break-words">
                {{ application.motivation }}
              </p>
            </div>
            <div
              v-if="application.status === 'PENDING'"
              class="flex gap-2 shrink-0"
            >
              <Button
                variant="outline"
                :disabled="deciding.has(application.id)"
                @click="decide(application, 'REJECTED')"
              >
                Ablehnen
              </Button>
              <Button
                :disabled="deciding.has(application.id)"
                @click="decide(application, 'APPROVED')"
              >
                Annehmen
              </Button>
            </div>
            <Badge
              v-else
              :variant="application.status === 'APPROVED' ? 'default' : 'secondary'"
              class="shrink-0 self-start"
            >
              {{ statusLabels[application.status] }}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>

    <MyPagination
      v-model="page"
      :page-meta="data?.pagination"
    />
  </div>
</template>
