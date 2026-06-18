# Soddisfauto

Web app locale per gestire Soddisfauto con database SQLite.

Il logo aziendale e' incluso negli asset statici dell'app.

## Avvio

Da questa cartella:

```bash
python3 app.py
```

Poi apri:

```text
http://127.0.0.1:8787
```

Importante: non aprire `index.html` direttamente dal Finder. Il login, il database, il logo e il design funzionano solo passando dal server Python, quindi dall'indirizzo `http://127.0.0.1:8787`.

## Utenti

- `alessandro` / `Alessandro123!`
- `mirko` / `Mirko123!`

Consiglio pratico: dopo la prima prova conviene cambiare queste password aggiungendo una schermata utenti, oppure aggiornando il database.

## Moduli inclusi

- Dashboard con clienti, auto, valore magazzino, margini, spese e appuntamenti.
- Anagrafica clienti privati e aziende.
- Auto in arrivo, disponibili, riservate e vendute.
- Date e importi di acquisto e vendita.
- Spese accessorie collegate alla singola auto.
- Acquisti su richiesta del cliente.
- Spese aziendali: affitto, officina, energia, commercialista, ricambi e altre categorie.
- Agenda appuntamenti.
- Programma giornaliero con attivita a orario, priorita, checkbox completamento e assegnazione operatore.
- Report mensili e margine per auto venduta.

## Dati e backup

Il database viene creato qui:

```text
data/concessionario.sqlite
```

Per fare un backup basta copiare quel file quando l'app non e' in uso.

## Uso con due persone

Il programma gira su un computer locale. Se vuoi usarlo da due postazioni o da cellulare nella stessa rete Wi-Fi, avvialo cosi':

```bash
python3 app.py 8787 0.0.0.0
```

In alternativa, su Mac puoi avviare direttamente:

```text
avvia_mobile.command
```

All'avvio il programma stampa gli indirizzi disponibili. Dal secondo computer o dal telefono apri quello simile a:

```text
http://IP_DEL_COMPUTER_PRINCIPALE:8787
```

## Uso da cellulare

1. Collega computer e cellulare alla stessa rete Wi-Fi.
2. Avvia il gestionale con `python3 app.py 8787 0.0.0.0` oppure con `avvia_mobile.command`.
3. Sul cellulare apri l'indirizzo mostrato dal server, per esempio `http://192.168.1.25:8787`.
4. Accedi con l'utente `alessandro` o `mirko`.
5. Per averlo come app: su iPhone usa Condividi > Aggiungi a Home; su Android usa menu browser > Aggiungi a schermata Home.

Per una versione quotidiana conviene aggiungere HTTPS, ruoli piu' dettagliati, cambio password da interfaccia e backup automatici.

## Pubblicazione remota

Per usarlo come vero sito web accessibile da fuori sede, usa la guida:

```text
deploy/README_REMOTO.md
```

La configurazione consigliata e': app Python in ascolto solo su `127.0.0.1`, reverse proxy HTTPS pubblico davanti, database SQLite salvato in una cartella con backup.
