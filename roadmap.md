# Roadmap

Accounts and sign-in (on the user's own Supabase project; do not enable Lovable Cloud)

- [x] Password, username and email rules with tests
- [x] Backend: profiles table with signup trigger, private per-user finance record with row-level security
- [x] Sign up, sign in, forgot password, reset password pages (split-screen layout)
- [x] Session handling, protected pages, verified-email gate
- [x] Finances saved in the signed-in account, with the offer to import the browser copy
- [x] Account menu: name, username, email, My Profile, Account Settings, Security Settings, Logout
- [ ] Waiting on the user: add the app's addresses to the Supabase redirect URLs, then try a real sign-up, verification email, sign-in and password reset (no test account can be created from here)

AI Investment Advisor improvements (user picked all three, 13 Dec 2026)

- [x] Monthly investing plan: split of the monthly investing amount across categories for the risk profile, in rupees
- [x] Goals: per goal, the time frame, suitable kinds of investment and what to set aside monthly
- [x] AI explanation of the risk profile and options, labelled AI-generated and educational
