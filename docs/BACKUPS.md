# Database backups

The Supabase Free plan has no backups you can restore, so a GitHub workflow (`.github/workflows/backup.yml`) makes one
every night at about 2:17 am Brisbane time. It copies the whole database (everyone's records, sign-in accounts and photo
records), encrypts it with your passphrase, and keeps it for 30 days under **GitHub > Actions > Database backup**.
Nothing is committed to the repository. Photo files themselves aren't included (they stay in Supabase Storage).

Upgrading to Supabase Pro adds Supabase's own daily backups; this workflow can keep running as a second copy.

## Set it up (once)
1. **Database address.** In Supabase open the project, tap **Connect** at the top, and under **Session pooler** copy the
   URI. It looks like `postgresql://postgres.<project>:[YOUR-PASSWORD]@aws-…pooler.supabase.com:5432/postgres`.
   Replace `[YOUR-PASSWORD]` with the database password (forgotten it? **Project settings > Database > Reset database
   password**; the app doesn't use it, so resetting is safe).
2. **Passphrase.** Make up a long random passphrase (a password manager can make one). **Keep a copy somewhere safe**:
   without it the backups can't be opened, and GitHub can't show it to you again.
3. In GitHub open **EternalReptiles/clutchly > Settings > Secrets and variables > Actions > New repository secret** and add:
   - `SUPABASE_DB_URL` = the address from step 1
   - `BACKUP_PASSPHRASE` = the passphrase from step 2
4. Test it: **Actions > Database backup > Run workflow**. After a minute or two it should finish with a green tick and a
   file named `clutchly-<date>.dump.gpg` under **Artifacts**.

If a nightly run fails, GitHub emails you.

## Restore (only if something has gone badly wrong)
Download the artifact (it's a zip with the `.gpg` file inside), then on a computer with Postgres 17 tools:
```
gpg --decrypt clutchly-2026-12-24.dump.gpg > clutchly.dump      # asks for the passphrase
pg_restore --list clutchly.dump | head                            # check it opens
```
Restoring over the live database replaces everything in it, so restore into a new Supabase project first, or ask for help.
