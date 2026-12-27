INSERT OR IGNORE INTO categories(id,category_name) VALUES
(1,'3D游戏'),(2,'动作冒险'),(3,'益智解谜'),(4,'休闲'),(5,'体育竞速'),(6,'策略战棋'),(7,'枪战射击'),(8,'棋牌桌游'),(9,'模拟养成'),(10,'角色扮演'),(11,'其他');
INSERT OR IGNORE INTO games(id,name,description,game_url,image_url,clicks,slug,release,en_title,controls,language,quick,published,has_home)
VALUES(1,'演示小游戏 · 光速点击','框架内置的演示小游戏，用于验证网站前台展示、点击统计与后台管理功能，可随时在后台删除。','/demo-clicker/','/demo-clicker/cover.svg',10,'demo-clicker','demo-v1','Speed Clicker · Demo','点击圆形按钮，挑战手速。','Chinese',1,unixepoch(),1);
INSERT OR IGNORE INTO game_category VALUES(1,4),(1,3);
INSERT OR IGNORE INTO config(id,data) VALUES(1,'{}');
