# Tests für die Zwei-Faktor-Authentifizierung

Die Unit-Tests prüfen: 
- die Sperre vor der Speicherbestätigung
- abgelaufene und veraltete Einrichtungsdaten
- Hashen der Codes. 
- Nach erfolgreicher Bestätigung wird die aktuelle Sitzung verifiziert und der temporäre Einrichtungszustand gelöscht. 
- Die Admin-Tests prüfen erlaubte und verbotene Rollen sowie ein fehlendes Zielkonto.

Die Einrichtung zeigt einen QR-Code und den Schlüssel für die manuelle TOTP-Eingabe.
Wiederherstellungscodes werden erst nach dem Einblenden angezeigt.
Beim App-Wechsel wird ein aktueller App-Code oder ein unbenutzter
Wiederherstellungscode verlangt. Das bisherige Geheimnis und die übrigen Codes
bleiben bis zum Abschluss gültig. Danach werden sie gemeinsam ersetzt und
andere Sitzungen abgemeldet. Ein Abbruch des App-Wechsels ändert die aktive
Einrichtung nicht; ein zur Freigabe verwendeter Wiederherstellungscode bleibt verbraucht.

```powershell
npx vitest run tests/unit/server/api/2fa reset-2fa.post.test.ts
```
