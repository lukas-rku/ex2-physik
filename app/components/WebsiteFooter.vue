<script lang="ts" setup>
const currentYear = new Date().getFullYear()
const runtimeConfig = useRuntimeConfig()
const appName = runtimeConfig.public.appName
</script>

<template>
  <footer class="border-t bg-background text-muted-foreground">
    <div class="container flex min-h-16 flex-col items-center justify-between gap-4 py-4 text-sm md:h-16 md:flex-row md:py-0">
      <p class="order-last md:order-1">
        &copy; {{ currentYear }} <span v-if="appName === 'EX2Physik'">EX<sup class="relative -top-[0.35em] mx-[0.01em] text-[0.7em] font-semibold text-[hsl(var(--brand-accent))]">2</sup>Physik</span><span v-else>{{ appName }}</span>
      </p>
      <ul class="order-1 flex flex-col items-center space-y-3 md:order-last md:flex-row md:space-x-6 md:space-y-0">
        <li>
          <NuxtLink
            to="/legal/terms-of-service"
            class="hover:text-foreground flex items-center transition-colors"
          >
            Nutzungsbedingungen
          </NuxtLink>
        </li>
        <li>
          <NuxtLink
            to="/legal/imprint"
            class="hover:text-foreground flex items-center transition-colors"
          >
            Impressum
          </NuxtLink>
        </li>
        <li>
          <NuxtLink
            to="/legal/privacy-policy"
            class="hover:text-foreground flex items-center transition-colors"
          >
            Datenschutzerklärung
          </NuxtLink>
        </li>
        <li>
          <NuxtLink
            href="https://github.com/lukas-rku/ex2-physik"
            target="_blank"
            rel="noopener noreferrer"
            class="hover:text-foreground flex items-center transition-colors"
          >
            <Icon
              name="uil:github"
              class="w-6 h-6"
            />
          </NuxtLink>
        </li>
      </ul>
    </div>
  </footer>
</template>
