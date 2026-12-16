<script setup lang="ts">
import UserDeleteAccountDialog from "~/components/user/UserDeleteAccountDialog.vue"
import getInitials from "~~/shared/utils/initials"
import { useToast } from "@/components/ui/toast/use-toast"

definePageMeta({
  title: "Profile",
  description: "Change your information",
})
const user = await useUserOrThrowError()

const { data: ownExperiments } = await useLazyFetch("/api/experiments/mine", {
  query: {
    pageSize: 0,
  },
})
const { data: experimentsToReview } = await useFetch("/api/experiments/in-review?pageSize=0")

const hasTouchInput = ref(false)
onMounted(() => {
  hasTouchInput.value = window.matchMedia("(any-pointer: coarse)").matches
})

const verifiedValue = user.value?.emailVerified
  ? "verifiziert"
  : "nicht verifiziert"

const canReviewExperiments = await allows(experimentAbilities.review)

const { toast } = useToast()

async function sendVerificationEmail() {
  const { error } = await useAuth().client.sendVerificationEmail({
    email: user.value!.email,
    callbackURL: "/profile",
  })
  if (error) {
    toast({
      title: "Fehler",
      description: "Die E-Mail konnte nicht versendet werden. Bitte versuche es erneut.",
      variant: "error",
    })
    return
  }
  toast({
    title: "E-Mail wurde versendet",
    description: "Bitte überprüfe deinen Posteingang",
    variant: "success",
  })
}

function numberOfExperimentsToReview(): string {
  const numberOfExperimentsToReview = experimentsToReview?.value?.pagination.total ?? 0
  return numberOfExperimentsToReview === 1
    ? "1 Experiment"
    : `${numberOfExperimentsToReview} Experimente`
}

function numberOfOwnExperiments(): string {
  const numberOfOwnExperiments = ownExperiments?.value?.pagination.total ?? 0
  return numberOfOwnExperiments === 1
    ? "1 Experiment"
    : `${numberOfOwnExperiments} Experimente`
}

const twofaStatus = ref<{ enabled: boolean, bypassed?: boolean }>({ enabled: false })
const twofaLoading = ref(false)
const twofaCode = ref("")
const pendingRecovery = ref<{ batchId: string, recoveryCodes: string[] } | null>(null)
const recoveryRevealed = ref(false)
const recoverySaved = ref(false)
const recoveryLoadFailed = ref(false)
const copyRecoveryCodes = useCopyRecoveryCodes()
const twofaReplacementCode = ref("")

const { data: twofaStatusData } = await useFetch("/api/2fa/status")
if (twofaStatusData?.value) {
  twofaStatus.value = twofaStatusData.value
  twofaLoading.value = twofaStatus.value.enabled
}

function showPendingRecovery(batch: typeof pendingRecovery.value) {
  pendingRecovery.value = batch
  // A new or restored batch always starts masked and unconfirmed.
  recoveryRevealed.value = false
  recoverySaved.value = false
}

async function loadPendingRecovery() {
  twofaLoading.value = true
  try {
    const { pending } = await $fetch("/api/2fa/recoveries")
    showPendingRecovery(pending)
    recoveryLoadFailed.value = false
  } catch {
    recoveryLoadFailed.value = true
  } finally {
    twofaLoading.value = false
  }
}

// Fetch pending codes in the browser so they stay out of the SSR payload.
onMounted(() => {
  if (twofaStatus.value.enabled) void loadPendingRecovery()
})

async function regenerateRecoveryCodes() {
  if (twofaLoading.value || pendingRecovery.value || recoveryLoadFailed.value || !twofaCode.value.trim()) return
  twofaLoading.value = true
  try {
    const res = await $fetch("/api/2fa/recoveries", { method: "POST", body: { code: twofaCode.value } })
    showPendingRecovery(res)
    twofaCode.value = ""
    toast({
      title: "Wiederherstellungscodes neu erzeugt",
      description: "Die neuen Codes wurden erfolgreich generiert.",
      variant: "success",
    })
  } catch (e: unknown) {
    toast({ title: "Neue Codes nicht erstellt", description: twofaErrorMessage(e, "Prüfe deinen Code und versuche es erneut."), variant: "destructive" })
  } finally {
    twofaLoading.value = false
  }
}

async function confirmRecoverySaved() {
  if (!pendingRecovery.value || !recoverySaved.value || twofaLoading.value) return
  twofaLoading.value = true
  try {
    await $fetch("/api/2fa/recoveries", {
      method: "DELETE",
      body: { batchId: pendingRecovery.value.batchId, saved: true },
    })
    showPendingRecovery(null)
  } catch (e: unknown) {
    if (e && typeof e === "object" && "statusCode" in e && e.statusCode === 409) {
      await loadPendingRecovery()
    }
    toast({
      title: "Speicherung nicht bestätigt",
      description: "Bitte prüfe die angezeigten Codes und versuche es erneut.",
      variant: "destructive",
    })
  } finally {
    twofaLoading.value = false
  }
}

async function replaceTwofa() {
  if (twofaLoading.value || !twofaReplacementCode.value.trim()) return
  twofaLoading.value = true
  try {
    await $fetch("/api/2fa/replace", { method: "POST", body: { code: twofaReplacementCode.value } })
    twofaReplacementCode.value = ""
    await navigateTo({ path: "/2fa/setup", query: { replace: "1" } })
  } catch (e) {
    toast({
      title: "Neue 2FA-Einrichtung nicht gestartet",
      description: twofaErrorMessage(e, "Prüfe den Code deiner App oder verwende einen gültigen Wiederherstellungscode."),
      variant: "destructive",
    })
  } finally {
    twofaLoading.value = false
  }
}

function downloadRecoveryCodes() {
  if (!pendingRecovery.value) return

  const blob = new Blob([pendingRecovery.value.recoveryCodes.join("\n")], { type: "text/plain" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = "2fa-recovery-codes-" + process.env.APP_IMAGE + ".txt"
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div v-if="user">
    <!-- Profile -->
    <Card>
      <CardContent class="p-6">
        <div class="flex items-center flex-col sm:flex-row">
          <Avatar
            react
            class="w-24 h-24 mb-4 sm:mb-0 sm:mr-4 mx-auto"
          >
            <AvatarFallback class="text-xl font-bold">
              {{ getInitials(user.name) }}
            </AvatarFallback>
          </Avatar>
          <div class="flex-1">
            <div class="text-center sm:text-left">
              <div class="flex items-center justify-center sm:justify-start space-x-2">
                <p class="font-medium">
                  {{ user.name }}
                </p>
                <Badge
                  v-if="user.role !== 'USER' || user.isReviewer"
                  variant="outline"
                >
                  {{ formatRoles(user) }}
                </Badge>
              </div>
              <div class="flex flex-col items-center sm:items-start">
                <div class="flex flex-col items-center sm:flex-row sm:items-center sm:justify-start sm:space-x-2">
                  <div class="flex items-center justify-center space-x-2">
                    <p class="text-muted-foreground">
                      {{ user.email }}
                    </p>
                    <Popover
                      v-if="user.emailVerified && hasTouchInput"
                    >
                      <PopoverTrigger as-child>
                        <Icon
                          size="1.2em"
                          class="text-success-foreground"
                          name="heroicons:check-badge"
                        />
                      </PopoverTrigger>
                      <PopoverContent class="w-auto">
                        <p class="text-sm text-muted-foreground px-1">
                          E-Mail ist {{ verifiedValue }}
                        </p>
                      </PopoverContent>
                    </Popover>
                    <HoverCard
                      v-else-if="user.emailVerified"
                      :open-delay="100"
                    >
                      <HoverCardTrigger as-child>
                        <Icon
                          size="1.2em"
                          class="text-success-foreground"
                          name="heroicons:check-badge"
                        />
                      </HoverCardTrigger>
                      <HoverCardContent class="w-auto">
                        <p class="text-sm text-muted-foreground px-1">
                          E-Mail ist {{ verifiedValue }}
                        </p>
                      </HoverCardContent>
                    </HoverCard>
                    <Icon
                      v-else
                      size="1.2em"
                      class="text-destructive"
                      name="heroicons:exclamation-circle"
                    />
                  </div>
                  <span
                    v-if="!user.emailVerified"
                    class="text-destructive"
                  >
                    E-Mail ist {{ verifiedValue }}
                  </span>
                </div>
                <Button
                  v-if="!user.emailVerified"
                  variant="outline"
                  class="mt-2"
                  @click="sendVerificationEmail"
                >
                  E-Mail verifizieren
                </Button>
              </div>
            </div>
          </div>
          <div class="flex flex-col mt-4 sm:mt-0">
            <UserUpdateAccountDialog :user="user">
              <Button
                variant="outline"
                class="m-1 px-5 justify-center"
              >
                Name oder E-Mail ändern
              </Button>
            </UserUpdateAccountDialog>
            <UserUpdatePasswordDialog>
              <Button
                variant="outline"
                class="m-1 px-5 justify-center"
              >
                Passwort ändern
              </Button>
            </UserUpdatePasswordDialog>
            <UserDeleteAccountDialog>
              <Button
                variant="outline"
                class="m-1 px-5 justify-center"
              >
                Account löschen
              </Button>
            </UserDeleteAccountDialog>
          </div>
        </div>
      </CardContent>
    </Card>

    <!-- Editor Application -->
    <UserEditorApplicationCard />

    <!-- Reviewer Application -->
    <UserEditorApplicationCard type="REVIEWER" />

    <!-- Review Experiments -->
    <Card
      v-if="canReviewExperiments"
      class="mt-4"
    >
      <CardContent class="p-6 text-center sm:text-start">
        <div class="text-xl">
          Versuche überprüfen
        </div>
        <p class="text-muted-foreground mt-2">
          Es gibt {{ numberOfExperimentsToReview() }} zur Überprüfung.
        </p>
        <NuxtLink
          v-if="experimentsToReview?.items?.length"
          to="/experiments/review"
        >
          <Button
            class="mt-4"
            variant="outline"
          >
            Versuche überprüfen
          </Button>
        </NuxtLink>
      </CardContent>
    </Card>

    <!-- Own Experiments -->
    <Card class="mt-4">
      <CardContent class="p-6">
        <div class="text-xl">
          Meine Versuche
        </div>
        <p class="text-muted-foreground mt-2">
          Du hast {{ numberOfOwnExperiments() }} erstellt.
        </p>
        <NuxtLink
          to="/experiments/mine"
        >
          <Button
            class="mt-4"
            variant="outline"
          >
            Meine Versuche
          </Button>
        </NuxtLink>
      </CardContent>
    </Card>

    <Card class="mt-4">
      <CardContent class="p-6 space-y-4">
        <div class="flex items-center space-x-2 text-xl">
          <span>🔒</span>
          <span>Zwei-Faktor-Authentifizierung</span>
          <span
            v-if="twofaStatus.bypassed"
            class="text-muted-foreground text-sm"
          >im Entwicklungsmodus übersprungen</span>
          <span
            v-else-if="twofaStatus.enabled"
            class="text-green-600 text-xl"
          >aktiviert</span>
          <span
            v-else
            class="text-red-600 text-xl"
          >deaktiviert</span>
        </div>

        <!-- 2FA Disabled -->
        <div
          v-if="!twofaStatus.bypassed && !twofaStatus.enabled"
          class="space-y-4"
        >
          <div class="text-sm">
            2FA ist aktuell deaktiviert.
          </div>
          <Button @click="navigateTo('/2fa/setup')">
            Einrichtung starten
          </Button>
        </div>

        <!-- 2FA Enabled -->
        <div
          v-else-if="twofaStatus.enabled"
          class="space-y-4"
        >
          <div class="grid gap-2 max-w-xs">
            <label
              for="twofa-regeneration-code"
              class="text-sm font-medium"
            >Wiederherstellungscodes neu erzeugen</label>
            <p
              id="twofa-regeneration-warning"
              class="text-sm text-muted-foreground"
            >
              Sobald du neue Codes erzeugst, werden deine bisherigen Wiederherstellungscodes <strong class="text-destructive">sofort ungültig</strong>.
            </p>
            <div class="flex space-x-2">
              <Input
                id="twofa-regeneration-code"
                v-model="twofaCode"
                class="h-10"
                placeholder="2FA-Code"
                inputmode="text"
                maxlength="11"
                aria-describedby="twofa-regeneration-warning"
                :disabled="twofaLoading || !!pendingRecovery || recoveryLoadFailed"
                @keyup.enter="regenerateRecoveryCodes"
              />
              <Button
                class="h-10"
                variant="outline"
                :disabled="twofaLoading || !!pendingRecovery || recoveryLoadFailed || !twofaCode.trim()"
                @click="regenerateRecoveryCodes"
              >
                Bestätigen
              </Button>
            </div>
          </div>
          <div
            v-if="recoveryLoadFailed"
            class="space-y-2"
          >
            <p
              class="text-sm text-destructive"
              role="alert"
            >
              Offene Wiederherstellungscodes konnten nicht geladen werden.
            </p>
            <Button
              size="sm"
              variant="outline"
              :disabled="twofaLoading"
              @click="loadPendingRecovery"
            >
              Erneut versuchen
            </Button>
          </div>
          <div
            v-if="pendingRecovery"
            class="space-y-2"
          >
            <div class="text-sm font-medium">
              Neue Wiederherstellungscodes
            </div>
            <p class="text-sm text-muted-foreground">
              Bewahre die Codes sicher auf. Nach dem Bestätigen kannst du sie hier nicht erneut anzeigen.
            </p>
            <ul
              class="text-sm grid grid-cols-2 gap-2"
              :class="{ 'blur-sm select-none': !recoveryRevealed }"
              :aria-hidden="!recoveryRevealed"
            >
              <li
                v-for="(code, index) in pendingRecovery.recoveryCodes"
                :key="index"
                class="font-mono p-2 border rounded"
              >
                {{ recoveryRevealed ? code : "•••••-•••••" }}
              </li>
            </ul>
            <Button
              v-if="!recoveryRevealed"
              size="sm"
              variant="outline"
              @click="recoveryRevealed = true"
            >
              Wiederherstellungscodes anzeigen
            </Button>
            <template v-else>
              <div class="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  :disabled="twofaLoading"
                  @click="copyRecoveryCodes(pendingRecovery.recoveryCodes)"
                >
                  Kopieren
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  :disabled="twofaLoading"
                  @click="downloadRecoveryCodes"
                >
                  Als .txt speichern
                </Button>
              </div>
              <label class="flex items-start gap-2 text-sm">
                <input
                  v-model="recoverySaved"
                  class="mt-1"
                  type="checkbox"
                  :disabled="twofaLoading"
                >
                Ich habe meine Wiederherstellungscodes gespeichert.
              </label>
              <Button
                size="sm"
                :disabled="!recoverySaved || twofaLoading"
                @click="confirmRecoverySaved"
              >
                Bestätigen und ausblenden
              </Button>
            </template>
          </div>
          <form
            class="grid gap-2 max-w-xs"
            @submit.prevent="replaceTwofa"
          >
            <label
              for="twofa-replacement-code"
              class="text-sm font-medium"
            >Neue Authenticator-App einrichten</label>
            <p class="text-sm text-muted-foreground">
              Verwende einen 2FA-Code oder einen Wiederherstellungscode.
            </p>
            <p class="text-sm text-muted-foreground">
              Nach Abschluss werden die alte App und die bisherigen Wiederherstellungscodes <strong class="text-destructive">ungültig</strong>.
            </p>
            <Input
              id="twofa-replacement-code"
              v-model="twofaReplacementCode"
              placeholder="2FA-Code"
              autocomplete="one-time-code"
              maxlength="11"
              required
            />
            <Button
              type="submit"
              variant="outline"
              :disabled="twofaLoading || !twofaReplacementCode.trim()"
            >
              Neue Einrichtung starten
            </Button>
          </form>
        </div>
      </CardContent>
    </Card>

    <!-- Admin Actions -->
    <Card
      v-if="user.role === 'ADMIN'"
      class="mt-4"
    >
      <CardContent class="p-6">
        <div class="text-xl">
          Administration
        </div>
        <div class="flex flex-wrap gap-4 mt-4">
          <NuxtLink to="/users">
            <Button variant="outline">
              Nutzerverwaltung
            </Button>
          </NuxtLink>
          <NuxtLink to="/admin/categories">
            <Button variant="outline">
              Kategorien verwalten
            </Button>
          </NuxtLink>
          <NuxtLink to="/admin/editor-applications">
            <Button variant="outline">
              Editor-/Reviewer-Bewerbungen
            </Button>
          </NuxtLink>
        </div>
      </CardContent>
    </Card>
  </div>
</template>
