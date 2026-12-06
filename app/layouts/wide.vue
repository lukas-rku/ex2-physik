<script setup lang="ts">
import Toaster from "@/components/ui/toast/Toaster.vue"
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <div class="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div class="flex container h-16 items-center">
        <NavigationHeader />
      </div>
    </div>

    <!-- Main Content -->
    <main class="flex-grow mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-8 py-6">
      <NuxtPage />
    </main>

    <WebsiteFooter />
    <Toaster />
    <NotificationPopups />
  </div>
</template>
