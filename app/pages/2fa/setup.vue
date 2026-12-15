<script setup lang="ts">
definePageMeta({ title: "Zwei-Faktor-Authentifizierung einrichten", layout: "auth" })

const route = useRoute()
const { client } = useAuth()
const replacement = computed(() => route.query.replace === "1")
const qr = ref("")
const secret = ref("")
const code = ref("")
const codes = ref<string[]>([])
const revealed = ref(false)
const saved = ref(false)
const cancelled = ref(false)
const busy = ref(false)
const error = ref("")
const copyRecoveryCodes = useCopyRecoveryCodes()

async function loadSetup() {
  busy.value = true
  error.value = ""
  try {
    const status = await $fetch("/api/2fa/status")
    if (status.enabled && (!replacement.value || status.required)) {
      const target = pendingTwofaRoute(status, getRedirectTarget())
      await navigateTo(target ?? "/profile", { replace: true })
      return
    }
    const setup = await $fetch("/api/2fa/setup", { retry: 0 })
    if ("recoveryCodes" in setup) codes.value = setup.recoveryCodes
    else {
      qr.value = setup.qrDataUrl
      secret.value = setup.secret
    }
  } catch {
    error.value = "Die Einrichtung konnte nicht geladen werden."
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  void loadSetup()
})

function handleSetupError(cause: unknown, fallback: string) {
  if (cause && typeof cause === "object" && "statusCode" in cause && cause.statusCode === 409) {
    qr.value = secret.value = code.value = ""
    codes.value = []
    saved.value = revealed.value = false
    error.value = replacement.value
      ? "Die Einrichtung ist abgelaufen. Starte den App-Wechsel im Profil erneut."
      : "Die Einrichtung ist abgelaufen. Bitte starte erneut und scanne den neuen QR-Code."
    return
  }
  error.value = twofaErrorMessage(cause, fallback)
}

async function confirmCode() {
  if (busy.value || !/^\d{6}$/.test(code.value)) return
  busy.value = true
  error.value = ""
  try {
    const result = await $fetch("/api/2fa/enable", { method: "POST", body: { code: code.value } })
    codes.value = result.recoveryCodes
    qr.value = ""
    secret.value = ""
    code.value = ""
  } catch (cause) {
    handleSetupError(cause, "Bestätigung fehlgeschlagen. Prüfe den aktuellen Code deiner App und versuche es erneut.")
  } finally {
    busy.value = false
  }
}

async function finishSetup() {
  if (!saved.value || busy.value) return
  busy.value = true
  error.value = ""
  try {
    await $fetch("/api/2fa/confirm-recovery", { method: "POST", body: { saved: true } })
    await navigateTo(getRedirectTarget(), { external: true, replace: true })
  } catch (cause) {
    handleSetupError(cause, "Bestätigung fehlgeschlagen. Bitte versuche es erneut.")
  } finally {
    busy.value = false
  }
}

async function cancelSetup() {
  if (busy.value) return
  busy.value = true
  error.value = ""
  const login = route.query.source === "registration" ? "/register" : loginRoute(getRedirectTarget(route.query.redirect ?? null))
  try {
    if (replacement.value) {
      await $fetch("/api/2fa/cancel-replacement", { method: "POST" })
      cancelled.value = true
      await navigateTo("/profile", { replace: true })
    } else {
      const { error: signOutError } = await client.signOut()
      if (signOutError) throw signOutError
      cancelled.value = true
      await navigateTo(login, { external: true, replace: true })
    }
  } catch {
    error.value = "Der Vorgang konnte nicht abgebrochen werden. Bitte versuche es erneut."
  } finally {
    busy.value = false
  }
}

onBeforeRouteLeave(() => cancelled.value || !codes.value.length || saved.value)
</script>

<template>
  <Card class="mx-4 w-full max-w-md">
    <CardHeader>
      <CardTitle>{{ codes.length ? "Wiederherstellungscodes speichern" : "Zwei-Faktor-Authentifizierung einrichten" }}</CardTitle>
    </CardHeader>
    <CardContent class="grid gap-4">
      <template v-if="codes.length">
        <p>Bewahre diese Codes sicher auf. Damit kannst du dich anmelden, wenn du den Zugriff auf deine Authenticator-App verlierst.</p>
        <ul
          class="grid grid-cols-2 gap-2 font-mono"
          :class="{ 'blur-sm select-none': !revealed }"
          :aria-hidden="!revealed"
        >
          <li
            v-for="(item, index) in codes"
            :key="index"
          >
            {{ revealed ? item : "•••••-•••••" }}
          </li>
        </ul>
        <Button
          v-if="!revealed"
          variant="outline"
          @click="revealed = true"
        >
          Wiederherstellungscodes anzeigen
        </Button>
        <template v-else>
          <Button
            variant="outline"
            @click="copyRecoveryCodes(codes)"
          >
            Alle kopieren
          </Button>
          <a
            class="underline"
            :href="'data:text/plain;charset=utf-8,' + encodeURIComponent(codes.join('\n'))"
            download="wiederherstellungscodes.txt"
          >Als .txt herunterladen</a>
          <label><input
            v-model="saved"
            type="checkbox"
          > Ich habe meine Wiederherstellungscodes gespeichert.</label>
          <Button
            :disabled="!saved || busy"
            @click="finishSetup"
          >
            Weiter
          </Button>
        </template>
      </template>
      <form
        v-else-if="qr"
        class="grid gap-4"
        @submit.prevent="confirmCode"
      >
        <p class="text-sm">
          Tippe in deiner Authenticator-App auf „+“ und scanne den QR-Code.
        </p>
        <!-- Keep the setup tab open so reading help doesn't restart setup or discard input. -->
        <NuxtLink
          to="/2fa/help"
          target="_blank"
          rel="noopener noreferrer"
          class="text-sm underline underline-offset-4"
        >
          Noch keine Authenticator-App? Zur Anleitung (neuer Tab)
        </NuxtLink>
        <img
          :src="qr"
          alt="QR-Code für deine Authenticator-App"
          class="mx-auto max-w-full"
        >
        <details class="text-sm">
          <summary class="cursor-pointer">
            QR-Code kann nicht gescannt werden?
          </summary>
          <div class="mt-2 grid gap-2">
            <p>Wähle in der App die manuelle Eingabe und als Typ „Zeitbasiert“ (TOTP), falls die App danach fragt.</p>
            <label for="setup-secret">Schlüssel zur manuellen Eingabe</label>
            <Input
              id="setup-secret"
              :model-value="secret"
              class="font-mono"
              readonly
            />
          </div>
        </details>
        <div class="grid gap-1">
          <label for="setup-code">Sechsstelliger Code aus der App</label>
          <Input
            id="setup-code"
            v-model="code"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            pattern="[0-9]{6}"
            required
          />
        </div>
        <Button
          type="submit"
          :disabled="busy || !/^\d{6}$/.test(code)"
        >
          Code bestätigen
        </Button>
      </form>
      <p
        v-else-if="busy"
        role="status"
      >
        QR-Code wird geladen …
      </p>
      <p
        v-if="error"
        role="alert"
      >
        {{ error }}
      </p>
      <Button
        v-if="error && !qr && !codes.length && !replacement"
        @click="loadSetup"
      >
        Erneut versuchen
      </Button>
      <Button
        variant="outline"
        :disabled="busy"
        @click="cancelSetup"
      >
        Vorgang abbrechen
      </Button>
    </CardContent>
  </Card>
</template>
