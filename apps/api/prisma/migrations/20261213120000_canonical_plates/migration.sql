-- Number plates in one form, as the API now stores them (src/modules/drivers/plate.ts): "TN 38 DS 4313", Bharat series
-- "22 BH 1234 AA". A plate that isn't a valid Indian plate, or that would clash with another driver's, stays as typed.
WITH squeezed AS (
  SELECT id, upper(regexp_replace(plate, '[^A-Za-z0-9]', '', 'g')) AS p FROM "Driver"
), canonical AS (
  SELECT id,
    CASE
      WHEN p ~ '^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$' THEN regexp_replace(p, '^([0-9]{2})(BH)([0-9]{4})([A-Z]{1,2})$', '\1 \2 \3 \4')
      WHEN p ~ '^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$' THEN regexp_replace(p, '^([A-Z]{2})([0-9]{1,2})([A-Z]{1,3})([0-9]{1,4})$', '\1 \2 \3 \4')
      WHEN p ~ '^[A-Z]{2}[0-9]{1,2}[0-9]{4}$' THEN regexp_replace(p, '^([A-Z]{2})([0-9]{1,2})([0-9]{4})$', '\1 \2 \3')
    END AS plate
  FROM squeezed
)
UPDATE "Driver" d SET plate = c.plate
FROM canonical c
WHERE d.id = c.id AND c.plate IS NOT NULL AND d.plate <> c.plate
  AND NOT EXISTS (SELECT 1 FROM "Driver" o WHERE o.id <> d.id AND o.plate = c.plate)
  AND (SELECT count(*) FROM canonical c2 WHERE c2.plate = c.plate) = 1;
