<script setup lang="ts">
import Toaster from "@/components/ui/toast/Toaster.vue"
</script>

<template>
  <div class="min-h-svh flex flex-col">
    <div class="border-b">
      <div class="flex container h-16 items-center">
        <NavigationHeader :show-search="false" />
      </div>
    </div>

    <!-- Main Content -->
    <main class="flex-grow flex flex-col">
      <NuxtPage />
    </main>

    <WebsiteFooter />
    <Toaster />
    <NotificationPopups />
  </div>
</template>
