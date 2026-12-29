-- Pozor na poradie: najprv zverejniť web (Publish), až potom spustiť túto migráciu.
-- NEVRATNÉ: natrvalo zmaže zvyšky zrušeného chatu a staré prihlasovacie údaje z pôvodného webu.
-- Web ich už nepoužíva; kto sa od prechodu neprihlásil, zaregistruje sa nanovo.

DO $$
BEGIN
  PERFORM cron.unschedule('purge-chat-messages');
EXCEPTION WHEN OTHERS THEN
  NULL; -- úloha už neexistuje
END $$;

DROP FUNCTION IF EXISTS public.list_chat_messages(timestamptz);
DROP TABLE IF EXISTS public.chat_messages;
DROP TABLE IF EXISTS public.legacy_login_attempts;
DROP TABLE IF EXISTS public.legacy_credentials;
