# Olimpiadi dell'Atletica - Circolo Tennis Scaligero

Web app statica per gestire partecipanti, risultati e classifiche delle Olimpiadi dell'Atletica del 24 maggio 2026.

## Accesso

- Nome utente: `preparatoriscaligero`
- Password: `000000`

## Uso locale

Apri `index.html` con un browser.

I dati vengono salvati nel browser del computer usato durante la giornata.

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
5. Clicca `Deploy`.

Ogni modifica caricata su GitHub potra generare automaticamente una nuova pubblicazione su Vercel.
