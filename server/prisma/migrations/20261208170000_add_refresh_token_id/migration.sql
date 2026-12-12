-- Add tokenId (jti) lookup column to refresh_tokens so refresh tokens can be
-- located by their JWT identifier rather than by a salted bcrypt hash.
-- Rename tokenHash -> token_hash to match the Prisma schema's @map.

-- Drop the unique index on tokenHash (hashes are salted, uniqueness not needed).
DROP INDEX "refresh_tokens_tokenHash_key";

-- Rename the column to match the schema's @map("token_hash").
ALTER TABLE "refresh_tokens" RENAME COLUMN "tokenHash" TO "token_hash";

-- Add nullable tokenId column, backfill from existing id, then enforce NOT NULL + unique.
ALTER TABLE "refresh_tokens" ADD COLUMN "token_id" TEXT;
UPDATE "refresh_tokens" SET "token_id" = "id" WHERE "token_id" IS NULL;
ALTER TABLE "refresh_tokens" ALTER COLUMN "token_id" SET NOT NULL;
CREATE UNIQUE INDEX "refresh_tokens_token_id_key" ON "refresh_tokens"("token_id");
CREATE INDEX "refresh_tokens_user_id_token_id_idx" ON "refresh_tokens"("user_id", "token_id");
