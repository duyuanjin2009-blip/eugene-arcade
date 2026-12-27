<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:sitemap="http://www.sitemaps.org/schemas/sitemap/0.9">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  
  <xsl:template match="/">
    <html>
      <head>
        <title>游戏大全 Sitemap</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          h1 { 
            color: #2c3e50; 
            text-align: center;
            margin: 25px 0;
            font-size: 28px;
            text-shadow: 1px 1px 2px rgba(0,0,0,0.1);
            padding-bottom: 10px;
            border-bottom: 2px solid #eee;
          }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f2f2f2; }
          a { color: #0066cc; text-decoration: none; }
          a:hover { text-decoration: underline; }
          
          /* 默认行样式 - 白色背景 */
          tr { background-color: #ffffff; }
          
          /* 首页样式 - 蓝色 */
          tr.home-page { background-color: #e6f7ff; }
          
          /* 分类页样式 - 黄色 */
          tr.category-page { background-color: #fff7e6; }
          
          /* 搜索页样式 - 浅灰色 */
          tr.search-page { background-color: #f5f5f5; }
        </style>
      </head>
      <body>
        <h1>游戏大全 Sitemap</h1>
        <table>
          <thead>
            <tr>
              <th>页面名称</th>
              <th>URL</th>
              <th>最后更新</th>
              <th>更新频率</th>
              <th>优先级</th>
            </tr>
          </thead>
          <tbody>
            <xsl:for-each select="sitemap:urlset/sitemap:url">
              <tr>
                <xsl:choose>
                  <xsl:when test="contains(sitemap:loc, '?category=')">
                    <xsl:attribute name="class">category-page</xsl:attribute>
                  </xsl:when>
                  <xsl:when test="contains(sitemap:loc, '?search=')">
                    <xsl:attribute name="class">search-page</xsl:attribute>
                  </xsl:when>
                  <xsl:when test="sitemap:loc = 'https://play.duyuanjin2009.site/'">
                    <xsl:attribute name="class">home-page</xsl:attribute>
                  </xsl:when>
                </xsl:choose>
                
                <td>
                  <xsl:choose>
                    <xsl:when test="sitemap:loc = 'https://play.duyuanjin2009.site/'">
                      <xsl:text>网站首页</xsl:text>
                    </xsl:when>
                    <xsl:when test="contains(sitemap:loc, '?category=')">
                      <xsl:value-of select="concat(translate(substring-after(sitemap:loc, '?category='), '=', ''), '分类')"/>
                    </xsl:when>
                    <xsl:when test="contains(sitemap:loc, '?search=')">
                      <xsl:value-of select="concat('搜索: ', substring-after(preceding-sibling::comment()[1], ' '))"/>
                    </xsl:when>
                    <xsl:otherwise>
                      <xsl:value-of select="substring-before(substring-after(preceding-sibling::comment()[1], ' '), ' ')"/>
                    </xsl:otherwise>
                  </xsl:choose>
                </td>
                
                <td><a href="{sitemap:loc}" target="_blank"><xsl:value-of select="sitemap:loc"/></a></td>
                <td><xsl:value-of select="sitemap:lastmod"/></td>
                <td><xsl:value-of select="sitemap:changefreq"/></td>
                <td><xsl:value-of select="sitemap:priority"/></td>
              </tr>
            </xsl:for-each>
          </tbody>
        </table>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>