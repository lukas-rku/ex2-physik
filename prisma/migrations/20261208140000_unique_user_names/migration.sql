BEGIN;

-- Keep the oldest account's name and give later duplicates a free suffix.
-- Do not allow concurrent writes between the cleanup and index creation.
LOCK TABLE "user" IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
    duplicate RECORD;
    suffix INTEGER;
    candidate TEXT;
BEGIN
    FOR duplicate IN
        SELECT id, name
        FROM (
            SELECT id, name, ROW_NUMBER() OVER (
                PARTITION BY name ORDER BY "createdAt", id
            ) AS position
            FROM "user"
        ) AS ranked
        WHERE position > 1
        ORDER BY name, position
    LOOP
        suffix := 2;
        LOOP
            candidate := duplicate.name || '-' || suffix;
            EXIT WHEN NOT EXISTS (SELECT 1 FROM "user" WHERE name = candidate);
            suffix := suffix + 1;
        END LOOP;

        UPDATE "user" SET name = candidate WHERE id = duplicate.id;
    END LOOP;
END
$$;

CREATE UNIQUE INDEX "user_name_key" ON "user"("name");

COMMIT;
