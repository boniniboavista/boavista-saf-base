-- Banco único Boavista SAF (Neon / Postgres 15+). Rodado por `npm run db:setup`.
-- As permissões são garantidas pelo próprio banco (Row Level Security).

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN CREATE ROLE app_user NOLOGIN; END IF;
END $$;
GRANT app_user TO CURRENT_USER;

-- ===== Usuários =====
CREATE TABLE profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  username text NOT NULL UNIQUE CHECK (username = lower(username)),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE user_roles (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('admin','coach','guardian'))
);
-- Senhas e sessões: sem nenhum GRANT para app_user (só o servidor acessa).
CREATE TABLE credentials (
  user_id uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  failed_attempts int NOT NULL DEFAULT 0,
  locked_until timestamptz
);
CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

-- ===== Categorias =====
CREATE TABLE categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order int NOT NULL DEFAULT 0,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Um professor pode ter uma ou mais categorias.
CREATE TABLE coach_categories (
  coach_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  category text NOT NULL REFERENCES categories(name) ON UPDATE CASCADE ON DELETE CASCADE,
  PRIMARY KEY (coach_id, category)
);

-- ===== Funções de permissão =====
CREATE FUNCTION uid() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
CREATE FUNCTION my_role() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT r.role FROM user_roles r JOIN profiles p ON p.id = r.user_id WHERE r.user_id = uid() AND p.active $$;
CREATE FUNCTION is_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT coalesce(my_role() = 'admin', false) $$;
-- Verdadeiro só para professor ativo alocado na categoria.
CREATE FUNCTION is_my_category(_category text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT coalesce(my_role() = 'coach', false) AND EXISTS (SELECT 1 FROM coach_categories WHERE coach_id = uid() AND category = _category) $$;

-- ===== Atletas e responsáveis =====
CREATE TABLE athletes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  category text NOT NULL REFERENCES categories(name) ON UPDATE CASCADE,
  birth_date date, jersey_number text, position text, notes text, rg text,
  active boolean NOT NULL DEFAULT true,
  destaques_positivos_count int NOT NULL DEFAULT 0,
  destaques_negativos_count int NOT NULL DEFAULT 0,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (full_name, category)
);
CREATE TABLE guardian_athletes (
  guardian_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  athlete_id uuid NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  PRIMARY KEY (guardian_id, athlete_id)
);
CREATE FUNCTION is_my_child(_athlete uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT my_role() = 'guardian' AND EXISTS (SELECT 1 FROM guardian_athletes WHERE guardian_id = uid() AND athlete_id = _athlete) $$;

-- ===== Cadastros compartilhados (QTS + Relação) =====
CREATE TABLE competitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  year int NOT NULL DEFAULT extract(year FROM now())::int,
  category text REFERENCES categories(name) ON UPDATE CASCADE ON DELETE SET NULL,
  active boolean NOT NULL DEFAULT true,
  color text NOT NULL DEFAULT '#f59e0b',
  logo_url text, description text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE, address text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE opponents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL, crest_url text, city text, state text, category text, colors text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE weeks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start date NOT NULL UNIQUE,
  weather jsonb NOT NULL DEFAULT '{}', schedule jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE recurring_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  kind text NOT NULL,
  local text, treino text, chegada text, apresentacao text, jogo text, obs text,
  active boolean NOT NULL DEFAULT true,
  start_date date, end_date date,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type text NOT NULL, data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ===== Relações, relatórios, comissão =====
CREATE TABLE relacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coach_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  category text NOT NULL REFERENCES categories(name) ON UPDATE CASCADE,
  tipo text NOT NULL DEFAULT '18' CHECK (tipo IN ('18','22')),
  competition text, competition_id uuid REFERENCES competitions(id) ON DELETE SET NULL,
  match_date date, local text, adversario text,
  apresentacao_time text, prelecao_time text, aquecimento_time text, vestiario_time text, jogo_time text,
  taxa_jogo text, observacoes text,
  rg_obrigatorio boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE relacao_atletas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relacao_id uuid NOT NULL REFERENCES relacoes(id) ON DELETE CASCADE,
  athlete_id uuid REFERENCES athletes(id) ON DELETE SET NULL,
  numero text, nome text, posicao text,
  ordem int NOT NULL DEFAULT 0,
  is_goalkeeper boolean NOT NULL DEFAULT false
);
CREATE INDEX ON relacao_atletas (relacao_id);
CREATE INDEX ON relacao_atletas (athlete_id);
CREATE TABLE comissao_tecnica (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL, doc_type text, doc_number text,
  birth_date date, phone text, email text,
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE comissao_funcoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES comissao_tecnica(id) ON DELETE CASCADE,
  funcao text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (member_id, funcao)
);
CREATE TABLE comissao_documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES comissao_tecnica(id) ON DELETE CASCADE,
  doc_type text NOT NULL, doc_number text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (member_id, doc_type, doc_number)
);
CREATE TABLE relacao_comissao (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relacao_id uuid NOT NULL REFERENCES relacoes(id) ON DELETE CASCADE,
  member_id uuid REFERENCES comissao_tecnica(id) ON DELETE SET NULL,
  funcao text NOT NULL, nome text NOT NULL, doc_type text, doc_number text,
  ordem int NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (relacao_id, funcao)
);
CREATE TABLE match_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relacao_id uuid NOT NULL UNIQUE REFERENCES relacoes(id) ON DELETE CASCADE,
  coach_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  gols_marcados int NOT NULL DEFAULT 0, gols_sofridos int NOT NULL DEFAULT 0,
  titulares jsonb NOT NULL DEFAULT '{}',
  pontos_positivos text, pontos_negativos text, resumo text, observacoes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE match_report_highlights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES match_reports(id) ON DELETE CASCADE,
  athlete_id uuid NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  tipo text NOT NULL CHECK (tipo IN ('positivo','negativo')),
  motivo text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  club_name text NOT NULL DEFAULT 'BOAVISTA SC SAF',
  logo_url text,
  primary_color text NOT NULL DEFAULT '#0B6B22',
  dark_color text NOT NULL DEFAULT '#064E18',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  action text NOT NULL, entity text NOT NULL, entity_id uuid, details jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ===== Avaliações =====
CREATE TABLE criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  relacao_id uuid NOT NULL REFERENCES relacoes(id) ON DELETE CASCADE,
  athlete_id uuid NOT NULL REFERENCES athletes(id) ON DELETE CASCADE,
  -- RESTRICT: critério já usado não é apagado, apenas desativado.
  criterion_id uuid NOT NULL REFERENCES criteria(id) ON DELETE RESTRICT,
  score numeric(3,1) NOT NULL CHECK (score BETWEEN 0 AND 10),
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (relacao_id, athlete_id, criterion_id)
);

-- ===== Recados =====
-- athlete_id preenchido = individual; category = turma; os dois vazios = geral (só coordenação).
CREATE TABLE messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid DEFAULT nullif(current_setting('app.user_id', true), '')::uuid REFERENCES profiles(id) ON DELETE SET NULL,
  sender_name text NOT NULL DEFAULT '',
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 150),
  body text NOT NULL CHECK (length(body) BETWEEN 1 AND 5000),
  category text REFERENCES categories(name) ON UPDATE CASCADE,
  athlete_id uuid REFERENCES athletes(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (athlete_id IS NULL OR category IS NOT NULL)
);
CREATE FUNCTION fill_message_sender() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.sender_id := uid();
  NEW.sender_name := coalesce((SELECT full_name FROM profiles WHERE id = uid()), 'Coordenação');
  NEW.created_at := now();
  IF NEW.athlete_id IS NOT NULL THEN
    NEW.category := (SELECT category FROM athletes WHERE id = NEW.athlete_id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_message_sender BEFORE INSERT ON messages FOR EACH ROW EXECUTE FUNCTION fill_message_sender();

-- ===== updated_at e contadores de destaques =====
CREATE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','categories','athletes','competitions','weeks','recurring_activities','relacoes','comissao_tecnica','match_reports','app_settings','evaluations'] LOOP
    EXECUTE format('CREATE TRIGGER trg_touch BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION touch_updated_at()', t);
  END LOOP;
END $$;
CREATE FUNCTION sync_highlight_counters() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP IN ('DELETE','UPDATE') THEN
    UPDATE athletes SET destaques_positivos_count = greatest(destaques_positivos_count - (OLD.tipo='positivo')::int, 0),
      destaques_negativos_count = greatest(destaques_negativos_count - (OLD.tipo='negativo')::int, 0) WHERE id = OLD.athlete_id;
  END IF;
  IF TG_OP IN ('INSERT','UPDATE') THEN
    UPDATE athletes SET destaques_positivos_count = destaques_positivos_count + (NEW.tipo='positivo')::int,
      destaques_negativos_count = destaques_negativos_count + (NEW.tipo='negativo')::int WHERE id = NEW.athlete_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER trg_highlights AFTER INSERT OR UPDATE OR DELETE ON match_report_highlights
  FOR EACH ROW EXECUTE FUNCTION sync_highlight_counters();

-- ===== Jogos do atleta (única visão que o responsável tem das relações) =====
CREATE FUNCTION athlete_games(_athlete uuid)
RETURNS TABLE (relacao_id uuid, match_date date, adversario text, competition text, relacionado boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.id, r.match_date, r.adversario, r.competition,
         EXISTS (SELECT 1 FROM relacao_atletas ra WHERE ra.relacao_id = r.id AND ra.athlete_id = a.id)
  FROM athletes a JOIN relacoes r ON r.category = a.category
    OR EXISTS (SELECT 1 FROM relacao_atletas x WHERE x.relacao_id = r.id AND x.athlete_id = a.id)
  WHERE a.id = _athlete
    AND r.match_date <= (now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND (is_admin() OR is_my_category(a.category) OR is_my_child(a.id))
  ORDER BY r.match_date DESC
$$;

-- ===== Permissões =====
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','user_roles','coach_categories','categories','athletes','guardian_athletes','competitions','locations','opponents','weeks','recurring_activities','assets','relacoes','relacao_atletas','comissao_tecnica','comissao_funcoes','comissao_documentos','relacao_comissao','match_reports','match_report_highlights','app_settings','audit_logs','criteria','evaluations','messages','credentials','sessions'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    IF t NOT IN ('credentials','sessions') THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO app_user', t);
      EXECUTE format('CREATE POLICY admin_all ON %I TO app_user USING (is_admin()) WITH CHECK (is_admin())', t);
    END IF;
  END LOOP;
  -- QTS e cadastros: todos os perfis ativos leem; só coordenação grava.
  FOREACH t IN ARRAY ARRAY['categories','competitions','locations','opponents','weeks','recurring_activities'] LOOP
    EXECUTE format('CREATE POLICY read_all ON %I FOR SELECT TO app_user USING (my_role() IS NOT NULL)', t);
  END LOOP;
END $$;

CREATE POLICY own_read ON profiles FOR SELECT TO app_user USING (id = uid());
CREATE POLICY own_read ON user_roles FOR SELECT TO app_user USING (user_id = uid());
CREATE POLICY own_read ON coach_categories FOR SELECT TO app_user USING (coach_id = uid());
CREATE POLICY own_read ON guardian_athletes FOR SELECT TO app_user USING (guardian_id = uid() AND my_role() = 'guardian');

CREATE POLICY coach_read ON athletes FOR SELECT TO app_user USING (is_my_category(category));
CREATE POLICY guardian_read ON athletes FOR SELECT TO app_user USING (is_my_child(id));

CREATE POLICY coach_all ON relacoes TO app_user
  USING (is_my_category(category)) WITH CHECK (is_my_category(category));
CREATE POLICY coach_all ON relacao_atletas TO app_user
  USING (EXISTS (SELECT 1 FROM relacoes r WHERE r.id = relacao_id AND is_my_category(r.category)))
  WITH CHECK (EXISTS (SELECT 1 FROM relacoes r WHERE r.id = relacao_id AND is_my_category(r.category))
    AND (athlete_id IS NULL OR EXISTS (SELECT 1 FROM athletes a WHERE a.id = athlete_id)));
CREATE POLICY coach_all ON match_reports TO app_user
  USING (EXISTS (SELECT 1 FROM relacoes r WHERE r.id = relacao_id AND is_my_category(r.category)))
  WITH CHECK (EXISTS (SELECT 1 FROM relacoes r WHERE r.id = relacao_id AND is_my_category(r.category)));
CREATE POLICY coach_all ON match_report_highlights TO app_user
  USING (EXISTS (SELECT 1 FROM match_reports m JOIN relacoes r ON r.id = m.relacao_id WHERE m.id = report_id AND is_my_category(r.category)))
  WITH CHECK (EXISTS (SELECT 1 FROM match_reports m JOIN relacoes r ON r.id = m.relacao_id WHERE m.id = report_id AND is_my_category(r.category))
    AND EXISTS (SELECT 1 FROM athletes a WHERE a.id = athlete_id));

CREATE POLICY own_insert ON audit_logs FOR INSERT TO app_user WITH CHECK (user_id = uid());
CREATE POLICY own_read ON audit_logs FOR SELECT TO app_user USING (user_id = uid());

CREATE POLICY read_staff ON criteria FOR SELECT TO app_user USING (my_role() IS NOT NULL);
CREATE POLICY coach_all ON evaluations TO app_user
  USING (EXISTS (SELECT 1 FROM relacoes r WHERE r.id = relacao_id AND is_my_category(r.category)))
  WITH CHECK (EXISTS (SELECT 1 FROM relacoes r WHERE r.id = relacao_id AND is_my_category(r.category))
    AND EXISTS (SELECT 1 FROM relacao_atletas ra WHERE ra.relacao_id = evaluations.relacao_id AND ra.athlete_id = evaluations.athlete_id));
CREATE POLICY guardian_read ON evaluations FOR SELECT TO app_user USING (is_my_child(athlete_id));

CREATE POLICY coach_read ON messages FOR SELECT TO app_user USING (is_my_category(category));
CREATE POLICY coach_insert ON messages FOR INSERT TO app_user WITH CHECK (is_my_category(category));
CREATE POLICY coach_delete ON messages FOR DELETE TO app_user USING (sender_id = uid() AND is_my_category(category));
CREATE POLICY guardian_read ON messages FOR SELECT TO app_user USING (
  my_role() = 'guardian' AND (
    (athlete_id IS NOT NULL AND is_my_child(athlete_id))
    OR (athlete_id IS NULL AND category IS NULL)
    -- a RLS de athletes já limita esta subconsulta aos filhos do responsável
    OR (athlete_id IS NULL AND EXISTS (SELECT 1 FROM athletes a WHERE a.category = messages.category))
  ));

REVOKE ALL ON FUNCTION athlete_games(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION athlete_games(uuid) TO app_user;

-- ===== Dados iniciais =====
INSERT INTO categories (name, sort_order) VALUES ('Sub 10',1),('Sub 9',2),('Sub 8',3),('Sub 7',4),('Sub 6',5);
INSERT INTO locations (name, address) VALUES ('CT Boavista SAF', 'Estrada dos Bandeirantes, 28609 - Vargem Grande');
INSERT INTO criteria (name, sort_order) VALUES ('Técnico',1),('Tático',2),('Físico',3),('Comportamento',4);
INSERT INTO app_settings (id) VALUES (1);
