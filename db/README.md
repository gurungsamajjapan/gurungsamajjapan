# Membership database on Hostinger (MySQL)

1. phpMyAdmin -> database `u251853382_Membership` -> **SQL** tab -> paste `db/schema.sql` -> Go.
2. In hPanel **File Manager**, go to the folder *above* `public_html`
   (`/home/<user>/domains/gurungsamajjapan.com/`) and create `membership-config.php`:

       <?php return [
         'host' => 'localhost',
         'name' => 'u251853382_Membership',
         'user' => '<database user from hPanel -> Databases>',
         'pass' => '<database password>',
         'rate_secret' => '<any long random string>',
       ];

   This file holds the password. It lives outside the web folder and is never committed to git.
3. Approve a member after payment:  `UPDATE members SET status='active' WHERE membership_number='100000000001';`
4. Test member (remove before real use):  `INSERT INTO members (membership_number,email,status) VALUES ('222222222222','222@gmail.com','active');`
