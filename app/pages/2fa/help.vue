<script setup lang="ts">
definePageMeta({ title: "Hilfe zur Zwei-Faktor-Authentifizierung (2FA)", layout: "auth" })
</script>

<template>
  <article class="mx-4 w-full max-w-2xl">
    <Card>
      <CardHeader>
        <h1 class="text-2xl font-semibold tracking-tight">
          Hilfe zur Zwei-Faktor-Authentifizierung (2FA)
        </h1>
      </CardHeader>
      <CardContent class="space-y-4">
        <details>
          <summary class="cursor-pointer rounded-sm text-lg font-semibold">
            <h2 class="inline">
              Was ist die Zwei-Faktor-Authentifizierung?
            </h2>
          </summary>
          <div class="mt-2 space-y-2">
            <p>
              Die Zwei-Faktor-Authentifizierung (2FA) bietet zusätzlichen Schutz für dein Benutzerkonto.
              Neben deinem Passwort benötigst du bei der Anmeldung einen sechsstelligen Sicherheitscode,
              der von einer Authenticator-App erzeugt wird.
            </p>
            <p>
              Selbst wenn jemand dein Passwort kennt, kann sich diese Person ohne den zusätzlichen
              Sicherheitscode nicht einfach bei deinem Konto anmelden.
            </p>
          </div>
        </details>

        <!-- Open the setup guide by default and keep all steps visible in order. -->
        <details
          open
          class="border-t pt-4"
        >
          <summary class="cursor-pointer rounded-sm text-lg font-semibold">
            <h2 class="inline">
              Wie richte ich die Zwei-Faktor-Authentifizierung ein?
            </h2>
          </summary>
          <ol class="mt-4 space-y-4">
            <li class="space-y-2">
              <h3 class="font-semibold">
                1. Authenticator-App installieren
              </h3>
              <p>
                Eine Authenticator-App erzeugt regelmäßig neue sechsstellige Sicherheitscodes.
                Dafür ist keine Internetverbindung erforderlich.
              </p>
              <p>
                Falls du noch keine solche App verwendest, kannst du beispielsweise eine der folgenden Apps installieren:
              </p>
              <ul class="list-disc space-y-1 pl-5">
                <li>
                  <a
                    href="https://support.google.com/accounts/answer/1066447?hl=de"
                    class="text-primary underline underline-offset-4"
                  >Google Authenticator</a>
                </li>
                <li>
                  <a
                    href="https://support.microsoft.com/de-de/authenticator/download-microsoft-authenticator"
                    class="text-primary underline underline-offset-4"
                  >Microsoft Authenticator</a>
                </li>
              </ul>
              <p>
                Diese Apps sind im App Store (iOS) und im Google Play Store (Android) erhältlich.
                Falls du bereits eine geeignete Authenticator-App verwendest, kannst du diese weiterhin nutzen.
              </p>
            </li>
            <li class="space-y-2">
              <h3 class="font-semibold">
                2. Benutzerkonto mit der App verknüpfen
              </h3>
              <p>
                Öffne deine Authenticator-App und füge ein neues Konto hinzu. Scanne anschließend den QR-Code,
                der dir bei der Einrichtung der Zwei-Faktor-Authentifizierung auf unserer Website angezeigt wird.
              </p>
              <p><strong>Du kannst den QR-Code nicht scannen?</strong></p>
              <p>
                Wenn du die Einrichtung auf demselben Gerät durchführst oder deine Kamera nicht verwenden kannst,
                ist auch eine manuelle Einrichtung möglich:
              </p>
              <ul class="list-disc space-y-1 pl-5">
                <li>Öffne auf unserer Website „QR-Code kann nicht gescannt werden?“.</li>
                <li>Wähle in deiner Authenticator-App die manuelle Einrichtung eines Kontos.</li>
                <li>Gib als Kontonamen beispielsweise „EX2Physik“ ein.</li>
                <li>Kopiere den angezeigten Sicherheitsschlüssel in die App.</li>
                <li>Falls nach dem Verfahren gefragt wird, wähle „Zeitbasiert“ (TOTP).</li>
              </ul>
              <p>Teile weder den QR-Code noch den Sicherheitsschlüssel mit anderen Personen.</p>
            </li>
            <li class="space-y-2">
              <h3 class="font-semibold">
                3. Einrichtung bestätigen
              </h3>
              <p>
                Deine Authenticator-App zeigt dir nun einen sechsstelligen Sicherheitscode an.
                Gib diesen auf unserer Website ein und bestätige die Einrichtung.
              </p>
              <p>
                Die Sicherheitscodes ändern sich regelmäßig. Sollte ein Code bereits abgelaufen sein,
                verwende den nächsten angezeigten Code.
              </p>
            </li>
            <li class="space-y-2">
              <h3 class="font-semibold">
                4. Wiederherstellungscodes sicher aufbewahren
              </h3>
              <p>
                Nach erfolgreicher Einrichtung erhältst du Wiederherstellungscodes. Mit diesen kannst du dich auch
                dann anmelden, wenn du keinen Zugriff mehr auf deine Authenticator-App hast, beispielsweise bei
                Verlust oder Defekt deines Smartphones.
              </p>
              <p>
                Bewahre die Wiederherstellungscodes an einem sicheren Ort auf, auf den du auch ohne dein Smartphone
                zugreifen kannst, beispielsweise in einem Passwortmanager oder in ausgedruckter Form.
              </p>
              <p>Jeder Wiederherstellungscode kann nur einmal verwendet werden.</p>
            </li>
          </ol>
        </details>

        <details class="border-t pt-4">
          <summary class="cursor-pointer rounded-sm text-lg font-semibold">
            <h2 class="inline">
              Wie melde ich mich nach der Einrichtung an?
            </h2>
          </summary>
          <div class="mt-2 space-y-2">
            <p>
              Melde dich wie gewohnt mit deinen Zugangsdaten an. Anschließend wirst du aufgefordert,
              den aktuellen sechsstelligen Sicherheitscode aus deiner Authenticator-App einzugeben.
            </p>
            <p>Alternativ kannst du einen noch nicht verwendeten Wiederherstellungscode nutzen.</p>
          </div>
        </details>

        <details class="border-t pt-4">
          <summary class="cursor-pointer rounded-sm text-lg font-semibold">
            <h2 class="inline">
              Häufige Fragen und Probleme
            </h2>
          </summary>
          <dl class="mt-2 space-y-4">
            <div class="space-y-1">
              <dt class="font-semibold">
                Warum wird mein Sicherheitscode nicht akzeptiert?
              </dt>
              <dd>
                Überprüfe, ob du den Code für das richtige Benutzerkonto verwendest und dieser noch gültig ist.
                Stelle außerdem sicher, dass Datum und Uhrzeit deines Smartphones automatisch eingestellt werden.
              </dd>
            </div>
            <div class="space-y-1">
              <dt class="font-semibold">
                Benötige ich eine Internetverbindung oder Mobilfunkempfang?
              </dt>
              <dd>
                Nein. Die Authenticator-App kann Sicherheitscodes auch ohne Internetverbindung oder
                Mobilfunkempfang erzeugen.
              </dd>
            </div>
            <div class="space-y-1">
              <dt class="font-semibold">
                Was passiert, wenn ich ein neues Smartphone bekomme?
              </dt>
              <dd>
                Übertrage dein Authenticator-Konto auf dein neues Smartphone, bevor du dein altes Gerät
                zurücksetzt oder die App löschst.
              </dd>
            </div>
            <div class="space-y-1">
              <dt class="font-semibold">
                Was mache ich, wenn ich keinen Zugriff mehr auf meine Authenticator-App habe?
              </dt>
              <dd>Verwende einen deiner gespeicherten Wiederherstellungscodes, um dich anzumelden.</dd>
            </div>
            <div class="space-y-1">
              <dt class="font-semibold">
                Darf ich meine Sicherheitscodes weitergeben?
              </dt>
              <dd>
                Nein. Gib weder deine Sicherheitscodes noch deine Wiederherstellungscodes oder deinen
                Einrichtungsschlüssel an andere Personen weiter.
              </dd>
            </div>
          </dl>
        </details>
      </CardContent>
    </Card>
  </article>
</template>
