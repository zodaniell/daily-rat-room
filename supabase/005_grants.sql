revoke all on public.profiles, public.runs, public.allowed_emails, public.allowed_domains from anon, authenticated;
grant select on public.profiles, public.runs to authenticated;
