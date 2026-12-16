<script setup lang="ts">
import { toTypedSchema } from "@vee-validate/zod"
import { useForm } from "vee-validate"
import { applicationTypeLabels, EDITOR_APPLICATION_MOTIVATION_MAX, editorApplicationSchema } from "~~/shared/schemas/editorApplication.schema"
import { useToast } from "@/components/ui/toast/use-toast"

const props = withDefaults(defineProps<{
  type?: ApplicationType
}>(), {
  type: "EDITOR",
})

const label = applicationTypeLabels[props.type]
const isReviewerType = props.type === "REVIEWER"

const { toast } = useToast()
const user = await useUserOrThrowError()
const canApply = await allows(isReviewerType ? editorApplicationAbilities.postReviewer : editorApplicationAbilities.post)

// Editors can only be users without an elevated role, reviewers can additionally be editors
const showCard = computed(() => isReviewerType
  ? !user.value.isReviewer && user.value.role !== "ADMIN"
  : user.value.role === "USER",
)

const description = isReviewerType
  ? "Reviewer begutachten eingereichte Versuche. Die Rolle kann zusätzlich zur Editor-Rolle vergeben werden."
  : "Editoren überprüfen eingereichte Versuche und moderieren Kommentare."

const { data: application, refresh } = await useFetch<EditorApplication | null>("/api/editor-applications/mine", {
  query: { type: props.type },
  key: `editor-application-mine-${props.type}`,
})

const isPending = computed(() => application.value?.status === "PENDING")

const open = ref(false)
const showApplication = ref(false)
const loading = ref(false)
const serverError = ref("")

const form = useForm({
  validationSchema: toTypedSchema(editorApplicationSchema),
  initialValues: { type: props.type, motivation: "" },
})

const onSubmit = form.handleSubmit(async (values) => {
  loading.value = true
  serverError.value = ""
  try {
    await $fetch("/api/editor-applications", {
      method: "POST",
      body: { ...values, type: props.type },
    })
    form.resetForm({ values: { type: props.type, motivation: "" } })
    open.value = false
    await refresh()
    toast({
      title: "Bewerbung gesendet",
      description: `Deine Bewerbung als ${label} wird von einem Admin geprüft.`,
      variant: "success",
    })
  } catch {
    serverError.value = "Die Bewerbung konnte nicht gesendet werden. Bitte versuche es erneut."
  } finally {
    loading.value = false
  }
})

function formatDate(date: string | Date) {
  return new Date(date).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" })
}
</script>

<template>
  <Card
    v-if="showCard"
    class="mt-4"
  >
    <CardContent class="p-6 text-center sm:text-start">
      <div class="text-xl">
        {{ label }} werden
      </div>
      <p class="text-muted-foreground mt-2">
        {{ description }}
      </p>

      <p
        v-if="isPending && application"
        class="mt-4 text-sm"
      >
        Deine Bewerbung vom {{ formatDate(application.createdAt) }} wird gerade geprüft.
      </p>
      <div
        v-if="isPending && application"
        class="mt-2"
      >
        <Button
          variant="link"
          size="sm"
          class="h-auto p-0"
          :aria-expanded="showApplication"
          @click="showApplication = !showApplication"
        >
          {{ showApplication ? "Bewerbung ausblenden" : "Bewerbung anzeigen" }}
        </Button>
        <div
          v-if="showApplication"
          class="mt-2 rounded-md border bg-muted/40 p-3 text-start text-sm whitespace-pre-wrap [overflow-wrap:anywhere]"
        >
          {{ application.motivation }}
        </div>
      </div>
      <p
        v-else-if="application?.status === 'REJECTED'"
        class="mt-4 text-sm text-muted-foreground"
      >
        Deine letzte Bewerbung wurde abgelehnt. Du kannst dich erneut bewerben.
      </p>
      <p
        v-if="!canApply"
        class="mt-4 text-sm text-destructive"
      >
        Bitte verifiziere zuerst deine E-Mail-Adresse, um dich zu bewerben.
      </p>

      <Dialog
        v-if="!isPending"
        :open="open"
        @update:open="open = $event"
      >
        <DialogTrigger as-child>
          <Button
            class="mt-4"
            variant="outline"
            :disabled="!canApply"
          >
            Als {{ label }} bewerben
          </Button>
        </DialogTrigger>

        <DialogContent>
          <DialogHeader>
            <DialogTitle>Als {{ label }} bewerben</DialogTitle>
            <DialogDescription class="text-muted-foreground">
              Erzähle kurz, warum du {{ label }} werden möchtest. Ein Admin prüft deine Bewerbung.
            </DialogDescription>
          </DialogHeader>

          <form
            class="grid gap-4"
            @submit.prevent="onSubmit"
          >
            <FormField
              v-slot="{ componentField }"
              name="motivation"
            >
              <FormItem>
                <FormLabel>Begründung</FormLabel>
                <FormControl>
                  <Textarea
                    v-bind="componentField"
                    :placeholder="`Warum möchtest du ${label} werden?`"
                    :maxlength="EDITOR_APPLICATION_MOTIVATION_MAX"
                    rows="6"
                  />
                </FormControl>
                <p class="text-xs text-muted-foreground text-right">
                  {{ form.values.motivation?.length ?? 0 }} / {{ EDITOR_APPLICATION_MOTIVATION_MAX }}
                </p>
                <FormMessage />
              </FormItem>
            </FormField>

            <p
              v-if="serverError"
              class="text-sm text-destructive font-medium text-center"
            >
              {{ serverError }}
            </p>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                :disabled="loading"
                @click="open = false"
              >
                Abbrechen
              </Button>
              <Button
                type="submit"
                :disabled="loading"
              >
                Bewerbung senden
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </CardContent>
  </Card>
</template>
