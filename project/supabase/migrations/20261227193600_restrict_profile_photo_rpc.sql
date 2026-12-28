REVOKE ALL ON FUNCTION public.reorder_profile_photos(uuid, bigint[])
  FROM PUBLIC, anon, service_role;
REVOKE ALL ON FUNCTION public.delete_profile_photo(bigint)
  FROM PUBLIC, anon, service_role;

GRANT EXECUTE ON FUNCTION public.reorder_profile_photos(uuid, bigint[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_profile_photo(bigint)
  TO authenticated;
