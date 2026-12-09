# Attivare gli account di whitecard (Google + email)

Tempo: circa 20 minuti. Costo: 0 € (piano gratuito Supabase).
Finché `config.js` è vuoto, l'app funziona in **modalità demo**: gli account sono simulati sul singolo dispositivo.

## 1. Crea il progetto Supabase
1. Vai su https://supabase.com, registrati e crea un **New project** (regione: Europe, es. Frankfurt).
2. Apri **SQL Editor → New query**, incolla il contenuto di `supabase/schema.sql` e premi **Run**.
3. In **Project Settings → API** copia **Project URL** e la chiave **anon public**.
4. Incollali in `whitecard/config.js` e fai commit.

## 2. Indirizzi consentiti
In **Authentication → URL Configuration**:
- **Site URL**: l'indirizzo dell'app su GitHub Pages (es. `https://sergiophrenna.github.io/sergiofrenna.github.io/whitecard/`).
- **Redirect URLs**: aggiungi lo stesso indirizzo.

## 3. Accesso con Google
1. Vai su https://console.cloud.google.com → crea un progetto → **APIs & Services → OAuth consent screen**: tipo *External*, nome app, email di supporto. Pubblica l'app (oppure aggiungi le email dei soci come *test users*).
2. **Credentials → Create credentials → OAuth client ID** → *Web application*.
   - **Authorized redirect URIs**: `https://<ID-PROGETTO>.supabase.co/auth/v1/callback` (lo trovi in Supabase → Authentication → Providers → Google).
3. Copia **Client ID** e **Client secret** in Supabase → **Authentication → Providers → Google** → Enable → Save.

## 4. Email e password
Già attivo. In **Authentication → Providers → Email** puoi lasciare "Confirm email" acceso (consigliato): chi si registra riceve un'email di conferma. Le email gratuite di Supabase hanno un limite orario basso; per molti utenti configura un SMTP (Authentication → Emails → SMTP).

## 5. Prova
Apri l'app, tocca **Continua con Google**, poi in **Account** attiva **Pagina pubblica**: il link `…/whitecard/?c=tuo-indirizzo` è la tua card pubblica, ed è quello che usa il QR "Link pagina".

Nota iPhone: se l'app è installata sulla Home, il login Google può completarsi in Safari; in quel caso riapri l'app dalla Home e accedi di nuovo (la sessione è per singola app/browser).
