CREATE OR REPLACE FUNCTION public.reorder_profile_photos(
  p_profile_id uuid,
  p_photo_ids bigint[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  photo_count bigint;
  photo_order_offset bigint;
BEGIN
  IF auth.uid() IS DISTINCT FROM p_profile_id THEN
    RAISE EXCEPTION 'Not authorized to reorder these photos';
  END IF;

  SELECT count(*)
  INTO photo_count
  FROM public.profile_photos
  WHERE profile_id = p_profile_id;

  IF p_photo_ids IS NULL OR cardinality(p_photo_ids) <> photo_count THEN
    RAISE EXCEPTION 'Photo order must include every profile photo exactly once';
  END IF;

  IF cardinality(p_photo_ids) <> (
    SELECT count(DISTINCT requested.photo_id)
    FROM unnest(p_photo_ids) AS requested(photo_id)
  ) THEN
    RAISE EXCEPTION 'Photo order contains duplicate IDs';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(p_photo_ids) AS requested(photo_id)
    WHERE NOT EXISTS (
      SELECT 1
      FROM public.profile_photos AS photo
      WHERE photo.id = requested.photo_id
        AND photo.profile_id = p_profile_id
    )
  ) THEN
    RAISE EXCEPTION 'Photo order contains an unknown photo';
  END IF;

  SELECT COALESCE(MAX(photo_order)::bigint - MIN(photo_order)::bigint + 1, 1)
  INTO photo_order_offset
  FROM public.profile_photos
  WHERE profile_id = p_profile_id;

  UPDATE public.profile_photos
  SET
    photo_order = photo_order + photo_order_offset,
    is_primary = false
  WHERE profile_id = p_profile_id;

  UPDATE public.profile_photos AS photo
  SET
    photo_order = requested.ordinality - 1,
    is_primary = requested.ordinality = 1
  FROM unnest(p_photo_ids) WITH ORDINALITY AS requested(photo_id, ordinality)
  WHERE photo.id = requested.photo_id
    AND photo.profile_id = p_profile_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_profile_photo(
  p_photo_id bigint
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  target_profile_id uuid;
  photo_count bigint;
  photo_order_offset bigint;
BEGIN
  SELECT profile_id
  INTO target_profile_id
  FROM public.profile_photos
  WHERE id = p_photo_id
  FOR UPDATE;

  IF target_profile_id IS NULL THEN
    RAISE EXCEPTION 'Photo not found';
  END IF;

  IF auth.uid() IS DISTINCT FROM target_profile_id THEN
    RAISE EXCEPTION 'Not authorized to delete this photo';
  END IF;

  DELETE FROM public.profile_photos
  WHERE id = p_photo_id
    AND profile_id = target_profile_id;

  SELECT count(*)
  INTO photo_count
  FROM public.profile_photos
  WHERE profile_id = target_profile_id;

  IF photo_count > 0 THEN
    SELECT MAX(photo_order)::bigint - MIN(photo_order)::bigint + 1
    INTO photo_order_offset
    FROM public.profile_photos
    WHERE profile_id = target_profile_id;

    UPDATE public.profile_photos
    SET
      photo_order = photo_order + photo_order_offset,
      is_primary = false
    WHERE profile_id = target_profile_id;

    WITH ranked_photos AS (
      SELECT
        id,
        row_number() OVER (ORDER BY photo_order, id) - 1 AS new_order
      FROM public.profile_photos
      WHERE profile_id = target_profile_id
    )
    UPDATE public.profile_photos AS photo
    SET
      photo_order = ranked_photos.new_order,
      is_primary = ranked_photos.new_order = 0
    FROM ranked_photos
    WHERE photo.id = ranked_photos.id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_profile_photos(uuid, bigint[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_profile_photo(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reorder_profile_photos(uuid, bigint[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_profile_photo(bigint) TO authenticated;
