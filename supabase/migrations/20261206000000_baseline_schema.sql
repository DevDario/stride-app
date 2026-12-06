-- Baseline: schema as it existed before migrations were tracked (dumped from remote).
-- Already applied on the stride-app project; marked applied via migration repair.

create extension if not exists "citext" with schema "public";
create extension if not exists "postgis" with schema "public";




SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "postgres";


CREATE TYPE "public"."challenge_status" AS ENUM (
    'upcoming',
    'active',
    'completed'
);


ALTER TYPE "public"."challenge_status" OWNER TO "postgres";


CREATE TYPE "public"."gender" AS ENUM (
    'male',
    'female',
    'non_binary',
    'prefer_not_to_say'
);


ALTER TYPE "public"."gender" OWNER TO "postgres";


CREATE TYPE "public"."identity_mode" AS ENUM (
    'real_name',
    'alias'
);


ALTER TYPE "public"."identity_mode" OWNER TO "postgres";


CREATE TYPE "public"."run_schedule" AS ENUM (
    'morning_run',
    'midday_mile',
    'afternoon_session',
    'evening_run',
    'night_session',
    'night_owl'
);


ALTER TYPE "public"."run_schedule" OWNER TO "postgres";


CREATE TYPE "public"."runner_level" AS ENUM (
    'beginner',
    'casual',
    'regular',
    'competitive'
);


ALTER TYPE "public"."runner_level" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."assign_area_to_run"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if new.route is not null and new.area_id is null then
    select a.id into new.area_id
    from public.areas a
    where ST_Intersects(a.geometry::geometry, new.route::geometry)
    limit 1;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."assign_area_to_run"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."current_user_id"() RETURNS "text"
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
  select nullif(auth.jwt()->>'sub', '')
$$;


ALTER FUNCTION "public"."current_user_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."debug_auth"() RETURNS "jsonb"
    LANGUAGE "sql" STABLE
    SET "search_path" TO ''
    AS $$
  select jsonb_build_object(
    'sub',  auth.jwt()->>'sub',
    'role', auth.jwt()->>'role',
    'claims', auth.jwt()
  )
$$;


ALTER FUNCTION "public"."debug_auth"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."protect_handle"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if new.handle is distinct from old.handle then
    if old.handle_changed_at is not null
       and old.handle_changed_at > now() - interval '30 days' then
      raise exception 'handle can be changed only once every 30 days';
    end if;
    new.handle_changed_at := now();
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."protect_handle"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."refresh_area_rating"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.areas a
    set feedback_count = s.cnt,
        rating_avg     = s.avg_total
    from (
      select
        count(*)::int as cnt,
        coalesce(avg((safety + vibe + crowd) / 3.0), 0)::numeric(3, 2) as avg_total
      from public.area_ratings
      where area_id = old.area_id
    ) s
    where a.id = old.area_id;
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    update public.areas a
    set feedback_count = s.cnt,
        rating_avg     = s.avg_total
    from (
      select
        count(*)::int as cnt,
        coalesce(avg((safety + vibe + crowd) / 3.0), 0)::numeric(3, 2) as avg_total
      from public.area_ratings
      where area_id = new.area_id
    ) s
    where a.id = new.area_id;
  end if;

  return null;
end;
$$;


ALTER FUNCTION "public"."refresh_area_rating"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."refresh_challenge_placements"("p_challenge_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_challenge public.challenges%rowtype;
begin
  select * into v_challenge
  from public.challenges
  where id = p_challenge_id;

  if not found then
    raise exception 'challenge % not found', p_challenge_id;
  end if;

  delete from public.challenge_placements
  where challenge_id = p_challenge_id;

  insert into public.challenge_placements
    (challenge_id, user_id, run_id, time_sec, distance_m, placement)
  select
    p_challenge_id,
    r.user_id,
    r.id,
    r.duration_sec,
    r.distance_m,
    rank() over (order by r.duration_sec asc, r.started_at asc)
  from public.runs r
  where r.challenge_id = p_challenge_id
    and r.started_at >= v_challenge.starts_at
    and (v_challenge.ends_at is null or r.started_at <= v_challenge.ends_at);

  update public.challenges c
  set participant_count = (
    select count(*)
    from public.challenge_participants
    where challenge_id = p_challenge_id
  )
  where c.id = p_challenge_id;
end;
$$;


ALTER FUNCTION "public"."refresh_challenge_placements"("p_challenge_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."refresh_participant_count"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  target_challenge_id uuid;
begin
  target_challenge_id := coalesce(new.challenge_id, old.challenge_id);

  update public.challenges c
  set participant_count = (
    select count(*)
    from public.challenge_participants
    where challenge_id = target_challenge_id
  )
  where c.id = target_challenge_id;

  return null;
end;
$$;


ALTER FUNCTION "public"."refresh_participant_count"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  new.updated_at := now();
  return new;
end;
$$;


ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."area_ratings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "area_id" "text" NOT NULL,
    "user_id" "text" NOT NULL,
    "safety" smallint NOT NULL,
    "vibe" smallint NOT NULL,
    "crowd" smallint NOT NULL,
    "is_public" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "area_ratings_crowd_check" CHECK ((("crowd" >= 1) AND ("crowd" <= 5))),
    CONSTRAINT "area_ratings_safety_check" CHECK ((("safety" >= 1) AND ("safety" <= 5))),
    CONSTRAINT "area_ratings_vibe_check" CHECK ((("vibe" >= 1) AND ("vibe" <= 5)))
);


ALTER TABLE "public"."area_ratings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."areas" (
    "id" "text" NOT NULL,
    "name" "text" NOT NULL,
    "parent_name" "text",
    "geometry" "public"."geography"(MultiPolygon,4326) NOT NULL,
    "centroid" "public"."geography"(Point,4326) NOT NULL,
    "rating_avg" numeric(3,2) DEFAULT 0 NOT NULL,
    "feedback_count" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "areas_feedback_count_check" CHECK (("feedback_count" >= 0)),
    CONSTRAINT "areas_rating_avg_check" CHECK ((("rating_avg" >= (0)::numeric) AND ("rating_avg" <= (5)::numeric)))
);


ALTER TABLE "public"."areas" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."challenge_participants" (
    "challenge_id" "uuid" NOT NULL,
    "user_id" "text" NOT NULL,
    "joined_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."challenge_participants" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."challenge_placements" (
    "challenge_id" "uuid" NOT NULL,
    "user_id" "text" NOT NULL,
    "run_id" "uuid",
    "time_sec" integer NOT NULL,
    "distance_m" numeric(10,2) NOT NULL,
    "placement" integer NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "challenge_placements_distance_m_check" CHECK (("distance_m" >= (0)::numeric)),
    CONSTRAINT "challenge_placements_placement_check" CHECK (("placement" >= 1)),
    CONSTRAINT "challenge_placements_time_sec_check" CHECK (("time_sec" > 0))
);


ALTER TABLE "public"."challenge_placements" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."challenges" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "creator_id" "text" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "is_public" boolean DEFAULT true NOT NULL,
    "distance_m" integer NOT NULL,
    "time_goal_sec" integer,
    "area_id" "text",
    "route" "public"."geography"(LineString,4326),
    "starts_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ends_at" timestamp with time zone,
    "is_featured" boolean DEFAULT false NOT NULL,
    "participant_count" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "challenges_distance_m_check" CHECK (("distance_m" > 0)),
    CONSTRAINT "challenges_ends_after_starts" CHECK ((("ends_at" IS NULL) OR ("ends_at" > "starts_at"))),
    CONSTRAINT "challenges_participant_count_check" CHECK (("participant_count" >= 0)),
    CONSTRAINT "challenges_time_goal_sec_check" CHECK (("time_goal_sec" > 0))
);


ALTER TABLE "public"."challenges" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."challenges_with_status" WITH ("security_invoker"='true') AS
 SELECT "id",
    "creator_id",
    "title",
    "description",
    "is_public",
    "distance_m",
    "time_goal_sec",
    "area_id",
    "route",
    "starts_at",
    "ends_at",
    "is_featured",
    "participant_count",
    "created_at",
        CASE
            WHEN ("starts_at" > "now"()) THEN 'upcoming'::"public"."challenge_status"
            WHEN (("ends_at" IS NOT NULL) AND ("ends_at" < "now"())) THEN 'completed'::"public"."challenge_status"
            ELSE 'active'::"public"."challenge_status"
        END AS "status"
   FROM "public"."challenges" "c";


ALTER VIEW "public"."challenges_with_status" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "text" NOT NULL,
    "handle" "public"."citext" NOT NULL,
    "display_name" "text",
    "avatar_url" "text",
    "identity_mode" "public"."identity_mode" DEFAULT 'alias'::"public"."identity_mode" NOT NULL,
    "gender" "public"."gender",
    "birth_date" "date",
    "weekly_frequency" smallint DEFAULT 3 NOT NULL,
    "preferred_schedules" "public"."run_schedule"[] DEFAULT '{}'::"public"."run_schedule"[] NOT NULL,
    "level" "public"."runner_level",
    "handle_changed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "profiles_id_is_clerk_check" CHECK (("id" ~ '^user_'::"text")),
    CONSTRAINT "profiles_weekly_frequency_check" CHECK ((("weekly_frequency" >= 1) AND ("weekly_frequency" <= 7)))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."runs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "text" NOT NULL,
    "area_id" "text",
    "challenge_id" "uuid",
    "started_at" timestamp with time zone NOT NULL,
    "finished_at" timestamp with time zone NOT NULL,
    "duration_sec" integer NOT NULL,
    "distance_m" numeric(10,2) NOT NULL,
    "elevation_gain_m" numeric(6,2) DEFAULT 0 NOT NULL,
    "route" "public"."geography"(LineString,4326),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "runs_distance_m_check" CHECK (("distance_m" >= (0)::numeric)),
    CONSTRAINT "runs_duration_sec_check" CHECK (("duration_sec" >= 0)),
    CONSTRAINT "runs_elevation_gain_m_check" CHECK (("elevation_gain_m" >= (0)::numeric)),
    CONSTRAINT "runs_finished_after_started" CHECK (("finished_at" >= "started_at")),
    CONSTRAINT "runs_plausible_speed" CHECK (((("duration_sec" > 0) OR ("distance_m" = (0)::numeric)) AND (
CASE
    WHEN ("duration_sec" > 0) THEN ("distance_m" / ("duration_sec")::numeric)
    ELSE (0)::numeric
END <= (12)::numeric)))
);


ALTER TABLE "public"."runs" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."profile_stats" WITH ("security_invoker"='true') AS
 SELECT "p"."id" AS "user_id",
    ("count"("r"."id"))::integer AS "total_runs",
    (COALESCE("sum"("r"."distance_m"), (0)::numeric))::numeric(10,2) AS "total_distance_m",
    (COALESCE(( SELECT "count"(*) AS "count"
           FROM "public"."challenge_placements" "cp"
          WHERE (("cp"."user_id" = "p"."id") AND ("cp"."placement" = 1))), (0)::bigint))::integer AS "challenges_won"
   FROM ("public"."profiles" "p"
     LEFT JOIN "public"."runs" "r" ON (("r"."user_id" = "p"."id")))
  GROUP BY "p"."id";


ALTER VIEW "public"."profile_stats" OWNER TO "postgres";


ALTER TABLE ONLY "public"."area_ratings"
    ADD CONSTRAINT "area_ratings_area_id_user_id_key" UNIQUE ("area_id", "user_id");



ALTER TABLE ONLY "public"."area_ratings"
    ADD CONSTRAINT "area_ratings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."areas"
    ADD CONSTRAINT "areas_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."challenge_participants"
    ADD CONSTRAINT "challenge_participants_pkey" PRIMARY KEY ("challenge_id", "user_id");



ALTER TABLE ONLY "public"."challenge_placements"
    ADD CONSTRAINT "challenge_placements_pkey" PRIMARY KEY ("challenge_id", "user_id");



ALTER TABLE ONLY "public"."challenges"
    ADD CONSTRAINT "challenges_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_handle_key" UNIQUE ("handle");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."runs"
    ADD CONSTRAINT "runs_pkey" PRIMARY KEY ("id");



CREATE INDEX "area_ratings_user_id_idx" ON "public"."area_ratings" USING "btree" ("user_id");



CREATE INDEX "areas_centroid_gix" ON "public"."areas" USING "gist" ("centroid");



CREATE INDEX "areas_geometry_gix" ON "public"."areas" USING "gist" ("geometry");



CREATE INDEX "challenge_placements_challenge_id_idx" ON "public"."challenge_placements" USING "btree" ("challenge_id", "placement");



CREATE INDEX "challenges_area_id_idx" ON "public"."challenges" USING "btree" ("area_id");



CREATE INDEX "challenges_creator_id_idx" ON "public"."challenges" USING "btree" ("creator_id");



CREATE INDEX "challenges_route_gix" ON "public"."challenges" USING "gist" ("route");



CREATE INDEX "runs_challenge_id_idx" ON "public"."runs" USING "btree" ("challenge_id");



CREATE INDEX "runs_route_gix" ON "public"."runs" USING "gist" ("route");



CREATE INDEX "runs_user_id_started_at_idx" ON "public"."runs" USING "btree" ("user_id", "started_at" DESC);



CREATE OR REPLACE TRIGGER "area_ratings_refresh" AFTER INSERT OR DELETE OR UPDATE ON "public"."area_ratings" FOR EACH ROW EXECUTE FUNCTION "public"."refresh_area_rating"();



CREATE OR REPLACE TRIGGER "challenge_participants_refresh" AFTER INSERT OR DELETE ON "public"."challenge_participants" FOR EACH ROW EXECUTE FUNCTION "public"."refresh_participant_count"();



CREATE OR REPLACE TRIGGER "profiles_protect_handle" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."protect_handle"();



CREATE OR REPLACE TRIGGER "profiles_set_updated_at" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "runs_assign_area" BEFORE INSERT ON "public"."runs" FOR EACH ROW EXECUTE FUNCTION "public"."assign_area_to_run"();



ALTER TABLE ONLY "public"."area_ratings"
    ADD CONSTRAINT "area_ratings_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."challenge_participants"
    ADD CONSTRAINT "challenge_participants_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."challenge_placements"
    ADD CONSTRAINT "challenge_placements_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."challenge_placements"
    ADD CONSTRAINT "challenge_placements_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."challenges"
    ADD CONSTRAINT "challenges_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."challenges"
    ADD CONSTRAINT "challenges_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."runs"
    ADD CONSTRAINT "runs_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."runs"
    ADD CONSTRAINT "runs_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "public"."challenges"("id") ON DELETE SET NULL;



ALTER TABLE "public"."area_ratings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "area_ratings_insert_own" ON "public"."area_ratings" FOR INSERT TO "authenticated" WITH CHECK (("public"."current_user_id"() = "user_id"));



CREATE POLICY "area_ratings_select_own" ON "public"."area_ratings" FOR SELECT TO "authenticated" USING (("public"."current_user_id"() = "user_id"));



ALTER TABLE "public"."areas" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "areas_select_authenticated" ON "public"."areas" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."challenge_participants" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "challenge_participants_join_public" ON "public"."challenge_participants" FOR INSERT TO "authenticated" WITH CHECK ((("public"."current_user_id"() = "user_id") AND (EXISTS ( SELECT 1
   FROM "public"."challenges" "c"
  WHERE (("c"."id" = "challenge_participants"."challenge_id") AND "c"."is_public" AND (("c"."starts_at" IS NULL) OR ("c"."starts_at" <= "now"())) AND (("c"."ends_at" IS NULL) OR ("c"."ends_at" >= "now"())))))));



CREATE POLICY "challenge_participants_leave" ON "public"."challenge_participants" FOR DELETE TO "authenticated" USING (("public"."current_user_id"() = "user_id"));



CREATE POLICY "challenge_participants_select_authenticated" ON "public"."challenge_participants" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."challenge_placements" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "challenge_placements_select_authenticated" ON "public"."challenge_placements" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."challenges" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "challenges_delete_own" ON "public"."challenges" FOR DELETE TO "authenticated" USING (("public"."current_user_id"() = "creator_id"));



CREATE POLICY "challenges_insert_own" ON "public"."challenges" FOR INSERT TO "authenticated" WITH CHECK (("public"."current_user_id"() = "creator_id"));



CREATE POLICY "challenges_select_public" ON "public"."challenges" FOR SELECT TO "authenticated" USING (("is_public" OR ("public"."current_user_id"() = "creator_id")));



CREATE POLICY "challenges_update_own" ON "public"."challenges" FOR UPDATE TO "authenticated" USING (("public"."current_user_id"() = "creator_id")) WITH CHECK (("public"."current_user_id"() = "creator_id"));



ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles_delete_own" ON "public"."profiles" FOR DELETE TO "authenticated" USING (("public"."current_user_id"() = "id"));



CREATE POLICY "profiles_insert_own" ON "public"."profiles" FOR INSERT TO "authenticated" WITH CHECK (("public"."current_user_id"() = "id"));



CREATE POLICY "profiles_select_authenticated" ON "public"."profiles" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "profiles_update_own" ON "public"."profiles" FOR UPDATE TO "authenticated" USING (("public"."current_user_id"() = "id")) WITH CHECK (("public"."current_user_id"() = "id"));



ALTER TABLE "public"."runs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "runs_insert_own" ON "public"."runs" FOR INSERT TO "authenticated" WITH CHECK (("public"."current_user_id"() = "user_id"));



CREATE POLICY "runs_select_own" ON "public"."runs" FOR SELECT TO "authenticated" USING (("public"."current_user_id"() = "user_id"));



REVOKE USAGE ON SCHEMA "public" FROM PUBLIC;
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";



REVOKE ALL ON FUNCTION "public"."assign_area_to_run"() FROM PUBLIC;



GRANT ALL ON FUNCTION "public"."current_user_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_user_id"() TO "anon";



GRANT ALL ON FUNCTION "public"."debug_auth"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."debug_auth"() TO "anon";



REVOKE ALL ON FUNCTION "public"."protect_handle"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."refresh_area_rating"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."refresh_challenge_placements"("p_challenge_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."refresh_challenge_placements"("p_challenge_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."refresh_participant_count"() FROM PUBLIC;



REVOKE ALL ON FUNCTION "public"."set_updated_at"() FROM PUBLIC;



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."area_ratings" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."area_ratings" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."areas" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."areas" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."challenge_participants" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."challenge_participants" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."challenge_placements" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."challenge_placements" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."challenges" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."challenges" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."challenges_with_status" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."challenges_with_status" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."profiles" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."profiles" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."runs" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."runs" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."profile_stats" TO "anon";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."profile_stats" TO "authenticated";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO "authenticated";




