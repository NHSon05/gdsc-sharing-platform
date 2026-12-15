using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GdscSharingPlatform.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddGlobalSearch : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;
                CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
                CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;

                -- The indexes depend on the fixed public.unaccent dictionary.
                CREATE FUNCTION gdsc.search_text(value text) RETURNS text
                LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
                    SELECT lower(public.unaccent('public.unaccent'::regdictionary, value))
                $$;

                -- Hash distinct character trigrams into a binary vector for pgvector.
                CREATE FUNCTION gdsc.search_bits(value text) RETURNS bit
                LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
                    SELECT coalesce(bit_or(set_bit(B'0'::bit(2048), hashtext(gram) & 2047, 1)), B'0'::bit(2048))
                    FROM unnest(public.show_trgm(value)) AS grams(gram)
                $$;

                CREATE FUNCTION gdsc.search_distance(value text, query text) RETURNS double precision
                LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
                    SELECT public.jaccard_distance(gdsc.search_bits(value), gdsc.search_bits(query))
                $$;

                CREATE INDEX search_member_name ON gdsc."Users"
                    USING gin (gdsc.search_text(coalesce("DisplayName", "FullName")) public.gin_trgm_ops);
                CREATE INDEX search_blog_title ON gdsc."SharingContents"
                    USING gin (gdsc.search_text("Title") public.gin_trgm_ops);
                CREATE INDEX search_blog_summary ON gdsc."SharingContents"
                    USING gin (gdsc.search_text("Summary") public.gin_trgm_ops);
                CREATE INDEX search_schedule_title ON gdsc."SharingSchedules"
                    USING gin (gdsc.search_text("Title") public.gin_trgm_ops);
                CREATE INDEX search_schedule_description ON gdsc."SharingSchedules"
                    USING gin (gdsc.search_text("Description") public.gin_trgm_ops);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP INDEX gdsc.search_member_name, gdsc.search_blog_title, gdsc.search_blog_summary,
                    gdsc.search_schedule_title, gdsc.search_schedule_description;
                DROP FUNCTION gdsc.search_distance(text, text);
                DROP FUNCTION gdsc.search_bits(text);
                DROP FUNCTION gdsc.search_text(text);
                """);
        }
    }
}
