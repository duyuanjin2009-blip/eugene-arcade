CREATE TABLE IF NOT EXISTS categories(id INTEGER PRIMARY KEY AUTOINCREMENT,category_name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS games(
 id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',
 game_url TEXT NOT NULL UNIQUE,image_url TEXT NOT NULL DEFAULT '',clicks INTEGER NOT NULL DEFAULT 0,sort_order INTEGER NOT NULL DEFAULT 0,
 slug TEXT UNIQUE COLLATE NOCASE, release TEXT UNIQUE, en_title TEXT DEFAULT '',mobile INTEGER DEFAULT 1,pc INTEGER DEFAULT 1,
 controls TEXT DEFAULT '',language TEXT DEFAULT '',quick INTEGER DEFAULT 0,video TEXT DEFAULT '',
 published INTEGER DEFAULT 0,inject_id INTEGER,seo_id INTEGER,home INTEGER DEFAULT 0,has_home INTEGER DEFAULT 0,
 auto_en INTEGER DEFAULT 0, retry INTEGER DEFAULT 0,bytes INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_title ON games(name);
CREATE INDEX IF NOT EXISTS idx_plays ON games(clicks DESC,id DESC);
CREATE TABLE IF NOT EXISTS game_category(game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,PRIMARY KEY(game_id,category_id));
CREATE INDEX IF NOT EXISTS idx_cat ON game_category(category_id,game_id);
CREATE VIEW IF NOT EXISTS game_category_view AS SELECT gc.game_id,g.name game_name,gc.category_id,c.category_name FROM game_category gc JOIN games g ON g.id=gc.game_id JOIN categories c ON c.id=gc.category_id;
CREATE TABLE IF NOT EXISTS game_pins(scope_id INTEGER NOT NULL,game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,weight INTEGER DEFAULT 0,PRIMARY KEY(scope_id,game_id));
CREATE TABLE IF NOT EXISTS hy_hot_daily(play_day TEXT,game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,plays INTEGER,PRIMARY KEY(play_day,game_id));
CREATE TABLE IF NOT EXISTS hy_comments(
 id INTEGER PRIMARY KEY AUTOINCREMENT,legacy_id TEXT UNIQUE,parent_id INTEGER DEFAULT 0,page_key TEXT DEFAULT '/',
 nick TEXT NOT NULL,title_badge TEXT DEFAULT '',reply_to TEXT DEFAULT '',tag TEXT DEFAULT 'chat',content TEXT NOT NULL,
 is_master INTEGER DEFAULT 0,is_pinned INTEGER DEFAULT 0,likes INTEGER DEFAULT 0,ip_hash TEXT NOT NULL,created_at INTEGER NOT NULL,status INTEGER DEFAULT 1
);
CREATE INDEX IF NOT EXISTS ix_threads ON hy_comments(page_key,status,parent_id,is_pinned,id DESC);
CREATE INDEX IF NOT EXISTS ix_comment_rate ON hy_comments(ip_hash,created_at);
CREATE INDEX IF NOT EXISTS ix_replies ON hy_comments(parent_id,status);
CREATE TABLE IF NOT EXISTS hy_comment_likes(comment_id INTEGER REFERENCES hy_comments(id) ON DELETE CASCADE,ip_hash TEXT,PRIMARY KEY(comment_id,ip_hash));
CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY AUTOINCREMENT,data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS credentials(id INTEGER PRIMARY KEY,admin_hash TEXT,comment_hash TEXT,salt TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY,n INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS uploads(token TEXT PRIMARY KEY,owner TEXT,created INTEGER,slug TEXT,bytes INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS retained(slug TEXT PRIMARY KEY COLLATE NOCASE,release TEXT,bytes INTEGER);
CREATE TABLE IF NOT EXISTS home_history(run INTEGER,game_id INTEGER REFERENCES games(id) ON DELETE CASCADE,previous INTEGER,PRIMARY KEY(run,game_id));
CREATE TABLE IF NOT EXISTS cleanup(prefix TEXT PRIMARY KEY,after INTEGER);
