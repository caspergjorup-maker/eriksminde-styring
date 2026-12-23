CREATE OR REPLACE FUNCTION public.has_mobile_access(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('admin', 'member', 'mobil')
  )
$$;

REVOKE EXECUTE ON FUNCTION public.has_mobile_access(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_mobile_access(uuid) TO authenticated, service_role;

-- Open only what the phone page uses to the mobil role; every other table keeps is_member.
DO $$
DECLARE
  target record;
  pol record;
  new_qual text;
  new_check text;
BEGIN
  PERFORM set_config('search_path', 'public', true);
  FOR target IN
    SELECT * FROM (VALUES
      ('public', 'farm_guides', 'members read guides'),
      ('public', 'farm_guides', 'members create guides'),
      ('public', 'farm_guides', 'members edit guides'),
      ('public', 'asset_photos', 'members read asset photos'),
      ('public', 'asset_photos', 'members add asset photos'),
      ('public', 'asset_photos', 'members edit asset photos'),
      ('public', 'asset_photos', 'owner or admin deletes asset photos'),
      ('public', 'firewood_stacks', 'members read firewood stacks'),
      ('public', 'firewood_stacks', 'members add firewood stacks'),
      ('public', 'firewood_stacks', 'members edit firewood stacks'),
      ('public', 'firewood_stacks', 'owner or admin deletes firewood stacks'),
      ('public', 'receipts', 'members read receipts'),
      ('public', 'receipts', 'members add receipts'),
      ('public', 'receipts', 'owner or admin deletes receipts'),
      ('public', 'buildings', 'Members can read buildings'),
      ('public', 'machines', 'Members can view machines'),
      ('public', 'profiles', 'profiles_select_members'),
      ('storage', 'objects', 'members upload guide media'),
      ('storage', 'objects', 'members read guide media'),
      ('storage', 'objects', 'members cleanup own guide uploads'),
      ('storage', 'objects', 'members upload receipt files'),
      ('storage', 'objects', 'members read receipt files'),
      ('storage', 'objects', 'members cleanup receipt files')
    ) AS t(schema_name, table_name, policy_name)
  LOOP
    SELECT qual, with_check INTO pol FROM pg_policies
    WHERE schemaname = target.schema_name AND tablename = target.table_name AND policyname = target.policy_name;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'policy % on %.% not found', target.policy_name, target.schema_name, target.table_name;
    END IF;
    IF position('is_member(' IN coalesce(pol.qual, '') || coalesce(pol.with_check, '')) = 0 THEN
      RAISE EXCEPTION 'policy % does not check is_member', target.policy_name;
    END IF;
    new_qual := replace(replace(pol.qual, 'public.is_member(', 'is_member('), 'is_member(', 'public.has_mobile_access(');
    new_check := replace(replace(pol.with_check, 'public.is_member(', 'is_member('), 'is_member(', 'public.has_mobile_access(');
    IF new_qual IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON %I.%I USING (%s)', target.policy_name, target.schema_name, target.table_name, new_qual);
    END IF;
    IF new_check IS NOT NULL THEN
      EXECUTE format('ALTER POLICY %I ON %I.%I WITH CHECK (%s)', target.policy_name, target.schema_name, target.table_name, new_check);
    END IF;
  END LOOP;
END $$;