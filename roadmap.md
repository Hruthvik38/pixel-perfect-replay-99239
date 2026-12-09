# Roadmap

Accounts and sign-in (waiting on the user connecting their own Supabase project; do not enable Lovable Cloud)

- [x] Password, username and email rules with tests (`src/lib/auth/validation.ts`)
- [ ] Backend: profiles table with signup trigger, per-user finance tables with row-level security
- [ ] Sign up, sign in, forgot password, reset password pages (split-screen layout)
- [ ] Session handling, protected pages, verified-email gate
- [ ] Move saved finances from browser storage to the signed-in account (on first sign-in, offer to import the existing browser data: confirmed by the user)
- [ ] Account menu: name, username, email, My Profile, Account Settings, Security Settings, Logout
- [ ] Test sign-up, verification, sign-in, recovery and that one user cannot read another's data
