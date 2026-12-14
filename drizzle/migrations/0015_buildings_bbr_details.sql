ALTER TABLE public.buildings
  ADD COLUMN roof_material text,
  ADD COLUMN wall_material text,
  ADD COLUMN rebuild_year integer,
  ADD COLUMN bbr_usage text;

ALTER TABLE public.buildings
  ADD CONSTRAINT buildings_roof_material_length CHECK (roof_material IS NULL OR char_length(roof_material) <= 120),
  ADD CONSTRAINT buildings_wall_material_length CHECK (wall_material IS NULL OR char_length(wall_material) <= 120),
  ADD CONSTRAINT buildings_bbr_usage_length CHECK (bbr_usage IS NULL OR char_length(bbr_usage) <= 200),
  ADD CONSTRAINT buildings_rebuild_year_range CHECK (rebuild_year IS NULL OR rebuild_year BETWEEN 1500 AND 2100);

UPDATE public.buildings b SET
  roof_material = v.roof, wall_material = v.wall, rebuild_year = v.rebuilt, bbr_usage = v.usage
FROM (VALUES
  ('1',  'Tegl',                          'Mursten', 1993, 'Stuehus til landbrugsejendom'),
  ('2',  'Fibercement, herunder asbest',  'Mursten', NULL, 'Lade til foder, afgrøder mv.'),
  ('3',  'Fibercement, herunder asbest',  'Mursten', 1976, 'Lade til foder, afgrøder mv.'),
  ('5',  'Fibercement, herunder asbest',  'Mursten', NULL, 'Maskinhus, garage mv.'),
  ('6',  'Fibercement, herunder asbest',  'Mursten', NULL, 'Lade til foder, afgrøder mv.'),
  ('7',  'Fibercement, herunder asbest',  'Mursten', NULL, 'Tiloversbleven landbrugsbygning'),
  ('8',  'Fibercement uden asbest',       'Mursten', NULL, 'Tiloversbleven landbrugsbygning'),
  ('9',  'Fibercement, herunder asbest',  'Mursten', NULL, 'Tiloversbleven landbrugsbygning'),
  ('11', 'Fibercement, herunder asbest',  'Metal',   1995, 'Lade til foder, afgrøder mv.'),
  ('12', 'Metal',                         'Mursten', NULL, 'Tiloversbleven landbrugsbygning'),
  ('15', 'Metal',                         'Mursten', NULL, 'Tiloversbleven landbrugsbygning'),
  ('T46', NULL,                           NULL,      NULL, 'Teknisk anlæg: gylletank')
) AS v(bbr, roof, wall, rebuilt, usage)
WHERE b.bbr_number = v.bbr;