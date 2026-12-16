<script setup lang="ts">
import { useToast } from "@/components/ui/toast/use-toast"

definePageMeta({
  title: "Zwei-Faktor-Authentifizierung",
  description: "Bestätige deine Anmeldung",
})

const { toast } = useToast()
const { client } = useAuth()
const loading = ref(false)
const cancelling = ref(false)
const twoFactorAuthCode = ref("")
const ready = ref(false)
const verificationError = ref("")
onMounted(() => {
  ready.value = true
})

async function cancelLogin() {
  if (loading.value || cancelling.value) return
  cancelling.value = true
  const target = loginRoute(getRedirectTarget())

  try {
    const { error } = await client.signOut()
    if (error) throw error
    twoFactorAuthCode.value = ""
    await navigateTo(target, { external: true, replace: true })
  } catch {
    toast({
      title: "Anmeldung konnte nicht abgebrochen werden",
      description: "Bitte versuche es erneut.",
      variant: "destructive",
    })
  } finally {
    cancelling.value = false
  }
}

async function submitChallenge() {
  if (loading.value || cancelling.value || !twoFactorAuthCode.value.trim()) return
  loading.value = true
  verificationError.value = ""

  try {
    const input = twoFactorAuthCode.value.trim().toUpperCase()
    const isTotp = /^\d{6}$/.test(input)
    const isRecovery = /^[A-F0-9]{5}-[A-F0-9]{5}$/.test(input)

    if (!isTotp && !isRecovery) {
      toast({
        title: "Ungültiges Format",
        description: "Bitte gib entweder einen 6-stelligen Code oder einen gültigen Wiederherstellungscode (z. B. ABCDE-12345) ein.",
        variant: "destructive",
      })
      return
    }

    const data = await $fetch("/api/2fa/challenge", {
      method: "POST",
      body: { code: input },
    })

    if (data.verified) {
      // Reload with the verified session so the destination sees the signed-in account.
      await navigateTo(getRedirectTarget(), { external: true, replace: true })
    } else {
      toast({
        title: "Ungültiger Code",
        description: "Bitte versuche es erneut.",
        variant: "destructive",
      })
    }
  } catch (e) {
    verificationError.value = twofaErrorMessage(e, "Überprüfung fehlgeschlagen. Bitte versuche es erneut.")
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="max-w-md w-full mx-auto">
    <Card>
      <CardHeader>
        <CardTitle>2FA erforderlich</CardTitle>
        <CardDescription>
          Gib deinen 6-stelligen Authenticator-Code oder deinen Wiederherstellungscode ein.
        </CardDescription>
      </CardHeader>

      <CardContent class="grid gap-4">
        <label for="challenge-code">Code</label>
        <Input
          id="challenge-code"
          v-model="twoFactorAuthCode"
          placeholder="123456 oder ABCDE-12345"
          inputmode="text"
          maxlength="11"
          :disabled="!ready || loading || cancelling"
          @keydown.enter.prevent="submitChallenge"
        />
        <p
          v-if="verificationError"
          role="alert"
          class="text-sm text-destructive"
        >
          {{ verificationError }}
        </p>

        <Button
          :disabled="!ready || loading || cancelling"
          @click="submitChallenge"
        >
          Bestätigen
        </Button>
        <Button
          variant="outline"
          :disabled="loading || cancelling"
          @click="cancelLogin"
        >
          Anmeldung abbrechen
        </Button>
      </CardContent>
    </Card>
  </div>
</template>
