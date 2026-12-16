# Tests für die Zwei-Faktor-Authentifizierung

Die Unit-Tests prüfen:
- die Sperre vor der Speicherbestätigung
- abgelaufene und veraltete Einrichtungsdaten
- asynchrones Hashen und Vergleichen der Codes
- Ablauf und Sitzungsbindung des 2FA-Nachweises
- Nach erfolgreicher Bestätigung wird die aktuelle Sitzung verifiziert und der temporäre Einrichtungszustand gelöscht.
- Die Admin-Tests prüfen erlaubte und verbotene Rollen sowie ein fehlendes Zielkonto.

Die Einrichtung zeigt einen QR-Code und den Schlüssel für die manuelle TOTP-Eingabe.
Bei der Ersteinrichtung bleiben Schlüssel und Codes bis zur Speicherbestätigung
in der verschlüsselten Sitzung. Ein Reload erhält den QR-Code bzw. die Codes.
Ein Abbruch meldet ab und verwirft die Einrichtung, ohne 2FA zu aktivieren.
Nach Registrierung führt der Abbruch zur Registrierung, sonst zum Login.
Wiederherstellungscodes werden erst nach dem Einblenden angezeigt.
Beim App-Wechsel wird ein aktueller App-Code oder ein unbenutzter
Wiederherstellungscode verlangt. Das bisherige Geheimnis und die übrigen Codes
bleiben bis zum Abschluss gültig. Danach werden sie gemeinsam ersetzt und
andere Sitzungen abgemeldet. Ein Abbruch des App-Wechsels ändert die aktive
Einrichtung nicht; ein zur Freigabe verwendeter Wiederherstellungscode bleibt verbraucht.

```powershell
npx vitest run tests/unit/server/api/2fa reset-2fa.post.test.ts twofa-security.test.ts
```

## Browser-Tests mit verpflichtender 2FA

Voraussetzungen: lokales PostgreSQL mit Berechtigung zum Erstellen eines Schemas,
`DATABASE_URL` in der Umgebung oder in `.env.test` und Chromium für Playwright
(`npx playwright install chromium`).

```powershell
npm run test:e2e:2fa
```

Der Test startet einen eigenen Nuxt-Server mit aktiver 2FA und einem zufälligen
PostgreSQL-Schema. Nach dem Lauf beendet er den Server und entfernt das Schema.
Die Tests prüfen Registrierung, Abbruch, Login mit App und Einmalcode, Gerätewechsel,
neue Recovery-Codes, Admin-Reset und das gemeinsame Limit bei parallelen Anfragen.
Die regulären Playwright-Tests laufen separat. Screenshots, Videos und Traces sind
für die 2FA-Suite deaktiviert, damit keine Schlüssel in CI-Artefakten landen.
