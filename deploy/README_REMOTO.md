# Pubblicazione remota Soddisfauto

Per renderlo un vero sito accessibile da fuori rete servono:

- un computer/server sempre acceso, meglio un VPS;
- un dominio o sottodominio, per esempio `gestionale.soddisfauto.it`;
- HTTPS, obbligatorio per usare il gestionale in sicurezza da remoto;
- backup periodico del file SQLite.

## Avvio consigliato su server

Sul server tieni l'app in:

```text
/opt/soddisfauto
```

E il database in:

```text
/var/lib/soddisfauto/concessionario.sqlite
```

Avvio manuale:

```bash
HOST=127.0.0.1 PORT=8787 SODDISFAUTO_SECURE_COOKIES=1 SODDISFAUTO_DB=/var/lib/soddisfauto/concessionario.sqlite python3 app.py
```

## HTTPS con Caddy

Usa `deploy/Caddyfile.example` come base e sostituisci il dominio.
Caddy gestisce automaticamente il certificato HTTPS.

## Servizio sempre attivo

Usa `deploy/soddisfauto.service.example` come base per systemd.

## Backup

Il dato importante e' il file:

```text
concessionario.sqlite
```

Fai una copia giornaliera quando il gestionale non e' in uso o con snapshot del server.

## Nota importante

Non pubblicare il gestionale direttamente in HTTP su internet. Usa sempre un reverse proxy HTTPS come Caddy, Nginx o equivalente.
