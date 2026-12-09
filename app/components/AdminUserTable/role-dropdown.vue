<script setup lang="ts">
import { useToast } from "@/components/ui/toast/use-toast"

const { toast } = useToast()

const props = defineProps<{
  id: string
  name: string
  role: UserRole
}>()

const emit = defineEmits<{
  (e: "changed", updated: { role: UserRole }): void
}>()

const user = await useUser()
const canChangeRole = computed(() => user.value?.id !== props.id)

const position = ref<UserRole>(props.role)

watch(() => props.role, (newVal) => {
  position.value = newVal
})

// Demoting an editor to a user requires a reason, entered in a dialog
const reasonDialogOpen = ref(false)
const reason = ref("")
const saving = ref(false)

function onRoleSelected(newVal: string) {
  const role = newVal as UserRole
  if (role === position.value) return

  if (position.value === "EDITOR" && role === "USER") {
    reason.value = ""
    reasonDialogOpen.value = true
    return
  }

  updateRole(role)
}

async function confirmDemotion() {
  if (!reason.value.trim()) return
  const success = await updateRole("USER", reason.value.trim())
  if (success) {
    reasonDialogOpen.value = false
  }
}

async function updateRole(role: UserRole, demotionReason?: string): Promise<boolean> {
  const previousRole = position.value
  saving.value = true
  try {
    await $fetch(`/api/users/${props.id}/role`, {
      method: "PUT",
      body: { role, reason: demotionReason },
    })

    position.value = role
    emit("changed", { role })

    toast({
      title: "Rolle geändert",
      description: `${props.name}'s Rolle wurde erfolgreich zu ${capitalizeFirstLetter(role)} geändert.`,
      variant: "success",
    })
    return true
  } catch {
    position.value = previousRole
    toast({
      title: "Fehler beim Ändern der Rolle",
      description: "Die Rolle konnte nicht aktualisiert werden. Bitte versuche es erneut.",
      variant: "destructive",
    })
    return false
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="flex flex-row">
    <DropdownMenu>
      <DropdownMenuTrigger>
        <div class="flex flex-nowrap">
          <span>{{ capitalizeFirstLetter(position) }}</span>
          <Icon
            v-if="canChangeRole"
            size="1.2em"
            class="m-0.5 ml-1"
            name="heroicons:pencil"
          />
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        v-if="canChangeRole"
        class="w-56"
      >
        <DropdownMenuRadioGroup
          :model-value="position"
          @update:model-value="onRoleSelected"
        >
          <DropdownMenuRadioItem value="USER">
            User
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="EDITOR">
            Editor
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="ADMIN">
            Admin
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>

    <Dialog
      :open="reasonDialogOpen"
      @update:open="reasonDialogOpen = $event"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editor-Rolle entziehen</DialogTitle>
          <DialogDescription class="text-muted-foreground">
            {{ props.name }} wird von Editor zu User herabgestuft. Die Begründung wird {{ props.name }} als Benachrichtigung geschickt.
          </DialogDescription>
        </DialogHeader>

        <form
          class="grid gap-4"
          @submit.prevent="confirmDemotion"
        >
          <div class="grid gap-2">
            <Label for="demotion-reason">Begründung</Label>
            <Textarea
              id="demotion-reason"
              v-model="reason"
              placeholder="Warum wird die Editor-Rolle entzogen?"
              rows="5"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              :disabled="saving"
              @click="reasonDialogOpen = false"
            >
              Abbrechen
            </Button>
            <Button
              type="submit"
              variant="destructive"
              :disabled="saving || !reason.trim()"
            >
              Herabstufen
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </div>
</template>
