<script lang="ts" setup>
import { useToast } from "@/components/ui/toast/use-toast"

const { experiment } = defineProps<{
  experiment: Pick<ExperimentDetail, "id" | "updatedAt"> & { completedReviewsCount?: number }
}>()
const isFinalReview = computed(() => (experiment?.completedReviewsCount ?? 0) >= 1)
const loading = ref(false)
const open = ref(false)

const { toast } = useToast()

async function onSubmit() {
  if (loading.value) return
  loading.value = true
  try {
    const { status } = await $fetch("/api/experiments/review/save", {
      method: "POST",
      body: { experimentId: experiment.id, version: new Date(experiment.updatedAt).toISOString(), approve: true },
    })
    const published = status === "PUBLISHED"
    open.value = false
    toast({
      title: published ? "Versuch veröffentlicht" : "Versuch bestätigt",
      description: published ? "Der Versuch ist nun für alle sichtbar." : "Ein zweiter Reviewer muss noch zustimmen.",
      variant: "success",
    })
    await navigateTo("/experiments/review")
  } catch {
    toast({ title: "Fehler", description: "Die Bestätigung konnte nicht gespeichert werden.", variant: "destructive" })
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <Button
        :variant="isFinalReview ? 'default' : 'outline'"
        size="lg"
        class="transition-all duration-300 shadow-md"
        :class="isFinalReview
          ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
          : 'border-blue-600 text-blue-600 hover:border-blue-700'"
      >
        <Icon
          :name="isFinalReview ? 'heroicons:check-badge' : 'heroicons:check'"
          class="mr-2 w-5 h-5"
        />
        {{ isFinalReview ? 'Final Akzeptieren' : 'Akzeptieren' }}
      </Button>
    </DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>
          {{ isFinalReview ? 'Versuch final veröffentlichen' : 'Versuch bestätigen' }}
        </DialogTitle>
        <DialogDescription>
          {{ isFinalReview
            ? 'Du bist der zweite Reviewer. Mit diesem Klick wird der Versuch öffentlich.'
            : 'Du gibst die erste Bestätigung ab. Ein zweiter Reviewer muss noch zustimmen.'
          }}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter class="flex flex-col sm:flex-row gap-2">
        <Button
          variant="outline"
          @click="open = false"
        >
          Abbrechen
        </Button>
        <Button
          type="submit"
          :disabled="loading"
          @click="onSubmit"
        >
          {{ isFinalReview ? 'Jetzt veröffentlichen' : 'Bestätigung speichern' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
