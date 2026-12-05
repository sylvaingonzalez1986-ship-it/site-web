BEGIN;
CREATE TABLE public.kq_social_fil_reactions (
 user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 entry_id UUID NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 person TEXT,
 display_name TEXT,
 body TEXT,
 PRIMARY KEY(user_id,entry_id),
 CHECK ((person IS NULL AND display_name IS NULL AND body IS NULL) OR
        (char_length(person) BETWEEN 1 AND 32 AND char_length(display_name) BETWEEN 1 AND 60 AND char_length(body) BETWEEN 1 AND 450)),
 CHECK ((person IS NULL) = (display_name IS NULL) AND (person IS NULL) = (body IS NULL))
);
ALTER TABLE public.kq_social_fil_reactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_social_fil_reactions FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.kq_social_fil_reactions TO service_role;

-- Book time through the existing atomic social receipt wrapper. Other costs are untouched.
DO $$ DECLARE body TEXT; anchor TEXT:='WHEN p_domain=''social'' AND p_action IN (''choose'',''sponsor-accept'') THEN 0.5'; BEGIN
 body:=pg_get_functiondef('public.kq_player_work_cost(text,text)'::regprocedure);
 IF (length(body)-length(replace(body,anchor,'')))/length(anchor)<>1 THEN
   RAISE EXCEPTION 'social_fil_work_cost_drift';
 END IF;
 EXECUTE replace(body,anchor,anchor ||
   ' WHEN p_domain=''social'' AND p_action=''fil-publish'' THEN 0.30' ||
   ' WHEN p_domain=''social'' AND p_action=''fil-reply'' THEN 0.10');
END $$;
COMMIT;
