-- Makes one account an admin. Change the email to the Google account you sign in with in the app, then Run.
-- The account must have signed in and finished the profile once.
insert into public.admins (id)
select id from public.profiles where email = 'your-google-email@example.com'
on conflict do nothing
returning id; -- one row = done; no rows = no profile with that email, or already an admin
