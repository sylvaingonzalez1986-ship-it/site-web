BEGIN;

CREATE TABLE public.kq_social_discussions (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  thread_id TEXT NOT NULL CHECK (thread_id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  read_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  choice_id TEXT CHECK (choice_id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  chosen_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, thread_id),
  CHECK ((choice_id IS NULL) = (chosen_at IS NULL))
);

ALTER TABLE public.kq_social_discussions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.kq_social_discussions FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.rpc_kq_social_discussions(p_user_id UUID, p_thread_id TEXT DEFAULT NULL, p_choice_id TEXT DEFAULT NULL, p_required_id TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  saved_choice TEXT;
BEGIN
  IF p_user_id IS NULL OR (p_thread_id IS NULL AND (p_choice_id IS NOT NULL OR p_required_id IS NOT NULL)) THEN
    RAISE EXCEPTION 'discussion_invalid';
  END IF;
  IF p_thread_id IS NOT NULL THEN
    IF p_required_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.kq_social_discussions WHERE user_id = p_user_id AND thread_id = p_required_id
    ) THEN
      RAISE EXCEPTION 'discussion_locked';
    END IF;

    -- A read can become a reply. A recorded reply and its dates are immutable.
    INSERT INTO public.kq_social_discussions AS history (user_id, thread_id, choice_id, chosen_at)
    VALUES (p_user_id, p_thread_id, p_choice_id, CASE WHEN p_choice_id IS NOT NULL THEN clock_timestamp() END)
    ON CONFLICT (user_id, thread_id) DO UPDATE SET choice_id = EXCLUDED.choice_id, chosen_at = clock_timestamp()
    WHERE history.choice_id IS NULL AND EXCLUDED.choice_id IS NOT NULL;

    SELECT choice_id INTO saved_choice FROM public.kq_social_discussions WHERE user_id = p_user_id AND thread_id = p_thread_id;
    IF p_choice_id IS NOT NULL AND saved_choice IS DISTINCT FROM p_choice_id THEN
      RAISE EXCEPTION 'discussion_already_chosen';
    END IF;
  END IF;

  RETURN jsonb_build_object('version', 1, 'ownerId', p_user_id, 'history', COALESCE((
    SELECT jsonb_agg(jsonb_build_object('threadId', thread_id, 'readAt', read_at, 'choiceId', choice_id,
      'chosenAt', chosen_at) ORDER BY read_at DESC, thread_id)
    FROM public.kq_social_discussions WHERE user_id = p_user_id
  ), '[]'::JSONB));
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_kq_social_discussions(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_kq_social_discussions(UUID, TEXT, TEXT, TEXT) TO service_role;

COMMIT;
