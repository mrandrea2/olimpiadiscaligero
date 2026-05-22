# Olimpiadi dell'Atletica - Circolo Tennis Scaligero

Web app per gestire partecipanti, risultati e classifiche delle Olimpiadi dell'Atletica del 24 maggio 2026.

## Accesso

- Nome utente: `preparatoriscaligero`
- Password: `000000`

## Uso locale

Apri `index.html` con un browser.

In locale i dati vengono salvati nel browser del computer usato durante la giornata.

## Inserimento rapido dei risultati

La sezione `Inserimento rapido` permette di scegliere una gara e compilare Prova 1, Prova 2 e Prova 3 per tutti gli atleti filtrati per categoria e genere.

Gli stessi risultati si aggiornano automaticamente anche nel registro generale e nelle classifiche.

## Uso online multi-dispositivo

Per far entrare piu preparatori insieme serve il database Supabase e l'API Vercel inclusa nella cartella `api`.

### 1. Crea il database Supabase

1. Crea un progetto su Supabase.
2. Apri `SQL Editor`.
3. Incolla ed esegui il contenuto di `supabase-schema.sql`.
4. Da `Project Settings` > `API` copia:
   - Project URL
   - service_role key

Non usare la service role key dentro file pubblici. Va messa solo nelle variabili ambiente di Vercel.

## Caricamento su GitHub

Metodo semplice:

1. Crea un nuovo repository su GitHub.
2. Carica tutti i file del progetto, non lo ZIP: `index.html`, `styles.css`, `app.js`, `README.md` e la cartella `assets`.
3. Conferma il caricamento con un commit.

Metodo da terminale:

```bash
git init
git add .
git commit -m "Prima versione olimpiadi atletica"
git branch -M main
git remote add origin https://github.com/TUO-UTENTE/NOME-REPOSITORY.git
git push -u origin main
```

## Pubblicazione su Vercel

1. Entra su Vercel e scegli `Add New` > `Project`.
2. Importa il repository GitHub.
3. Imposta il framework come `Other` se richiesto.
4. Lascia vuoti build command e output directory.
5. Aggiungi queste `Environment Variables`:

```text
SUPABASE_URL=Project URL di Supabase
SUPABASE_SERVICE_ROLE_KEY=service_role key di Supabase
APP_USERNAME=preparatoriscaligero
APP_PASSWORD=000000
```

6. Clicca `Deploy`.

Ogni modifica caricata su GitHub potra generare automaticamente una nuova pubblicazione su Vercel.

## Come funziona il salvataggio

- Online: i dati sono condivisi nel database Supabase.
- Locale: se apri direttamente `index.html`, i dati restano nel browser del computer.
- Il login resta uguale per tutti i preparatori.
