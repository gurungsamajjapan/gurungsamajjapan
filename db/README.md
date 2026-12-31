# Membership database on Hostinger (MySQL)

1. In phpMyAdmin, select database `u251853382_Membership` -> **SQL** tab.
   For an existing database, run `db/004_application_reviews.sql` once before deploying the admin approval buttons; it also disables existing new applicants until approval. Do not rerun `schema.sql`.
   For a new database, run the schema/setup scripts instead. New applicants stay unable to log in until an admin accepts their application.
2. In hPanel **File Manager**, go to the folder *above* `public_html`
   (`/home/<user>/domains/gurungsamajjapan.com/`) and create `membership-config.php`:

       <?php return [
         'host' => 'localhost',
         'name' => 'u251853382_Membership',
         'user' => '<database user from hPanel -> Databases>',
         'pass' => '<database password>',
         'rate_secret' => '<any long random string>',

         // Confirmation emails sent when an admin accepts an application (optional SMTP recommended)
         'site_url' => 'https://gurungsamajjapan.com',
         'mail_from' => 'noreply@gurungsamajjapan.com',
         'mail_from_name' => 'Gurung Samaj Japan',
         'smtp_host' => 'smtp.hostinger.com',
         'smtp_port' => 465,
         'smtp_user' => 'noreply@gurungsamajjapan.com',
         'smtp_pass' => '<mailbox password from hPanel -> Emails>',
       ];

   This file holds the database and email passwords. It lives outside the web folder and is never committed to git.
   If `smtp_pass` is omitted, the API falls back to PHP `mail()` using `mail_from` (less reliable than Hostinger SMTP).
3. Keep the database password only in `membership-config.php`; never commit it.
