# Asset photos
- Photos of buildings and machines live in `asset_photos` (exactly one of `building_id`/`machine_id`), separate from `farm_guides`, so quick snapshots never clutter Vidensbank; files share the private `farm-guides` bucket and its own-folder upload rule.
- All photo uploads go through `uploadAssetPhoto` (`src/components/asset-photos/photo-upload.ts`), which shrinks to a 2000 px JPEG before upload so phones on mobile data stay fast; `AssetPhotoGallery` is the one gallery for `/mobil`, Bygninger and Maskiner.
- Deleting a photo removes the row first and the file second, because storage only allows clearing a file that no guide or photo references.
