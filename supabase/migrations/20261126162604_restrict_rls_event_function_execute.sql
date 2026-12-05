-- Event triggers execute their function as the event-trigger owner. Ordinary
-- API roles do not need direct execute permission on this SECURITY DEFINER.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
