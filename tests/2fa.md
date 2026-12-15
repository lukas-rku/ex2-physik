# Tests für die Zwei-Faktor-Authentifizierung

Die Unit-Tests prüfen: 
- die Sperre vor der Speicherbestätigung
- abgelaufene und veraltete Einrichtungsdaten
- Hashen der Codes. 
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
npx vitest run tests/unit/server/api/2fa reset-2fa.post.test.ts
```
