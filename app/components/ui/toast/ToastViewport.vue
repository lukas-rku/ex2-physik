<script setup lang="ts">
import { ToastViewport, type ToastViewportProps } from "radix-vue"
import { computed, type HTMLAttributes } from "vue"
import { cn } from "@/utils/utils"

const props = defineProps<ToastViewportProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = computed(() => {
  const { class: _, ...delegated } = props

  return delegated
})
</script>

<template>
  <ToastViewport
    v-bind="delegatedProps"
    :class="cn('fixed bottom-0 right-0 z-[100] flex max-h-screen w-full max-w-[420px] flex-col p-4', props.class)"
  />
</template>
