update auth.users
set encrypted_password = crypt('NewStrongPassword123', gen_salt('bf')),
    email_confirmed_at = coalesce(email_confirmed_at, now())
where email = 'your-admin-email@example.com';
