# ART/RANK 功能总文档（FEATURES）

> 本文档是**已实现功能的全量清单与回归基线**：每条功能标注入口路径与后端端点。任何重构/UI 改版后，逐条走查本文档即完成回归验证。
> 端点的请求/响应细节见 `API.md`；算法与架构细节见 `ARCHITECTURE.md`；优化历史见 `docs/archive/OPTIMIZATION.md`（已归档）。
> 最后更新：2026-12-12

## 0. 路由总表（SPA，History API）

| 路径 | 视图 | 说明 |
|---|---|---|
| `/` | Home | 首页：选维度、继续草稿、品味年轮 |
| `/catalog/source` | Source | 清单来源（精选/我的清单/豆瓣精选） |
| `/catalog/setup` | Setup | 勾选作品 + TopN + 种子 |
| `/catalog/sorting` | Sorting | 1v1 取舍排序 |
| `/myself` | Profile | 我的文化索引（榜单管理/导出/发布） |
| `/encounter` | Compare | 相遇比较（粘贴对方链接/JSON） |
| `/depth` | Depth | 深度比较页（比较的只读第二读法：收缩共识分 + 新指标，2026-10-17） |
| `/share/:code` | Share | 分享只读页（服务端短码） |
| `/plaza` | Plaza | 广场列表 |
| `/plaza/:id` | PlazaPost | 广场帖子详情 |
| `/admin` | （内嵌 HTML） | 管理看板，不在 SPA 路由内 |

`?lang=en` 切英文（全站内置双语 t()）；`?payload=`/`#profile=` 导入画像；`?oauth_code=` OAuth 回调。

---

## 1. 排序引擎

| 功能 | 入口 | 实现 |
|---|---|---|
| 四媒介维度选择（电影/书籍/音乐/其他） | 首页 medium 胶囊 | `App.chooseKind` |
| 主动式二分插入排序（中位数对手 + 区间收敛） | `/catalog/sorting` | `lib/ranking.ts createRankingState/getCurrentComparison/choosePreferred` |
| 键盘 A/D、←/→、1/2 快捷选择 | 排序页 | `App.tsx` keydown |
| **四种排序模式**：简易(守门员截断,~1 次/件)/经典(二分+回环+复测,默认)/精确(加强校准+校准一致率)/**自适应**(按信息量选对 + 实时 90% 名次区间,预算 ≈4×件数) | Setup「排序模式」segmented，localStorage 记忆 | `ranking.ts mode`：quick gate 阶段 + precise 验证队列/校准统计；adaptive 走 `adaptiveRanking.ts` 的前置分支（旧三模式执行路径逐字不变，且不新增持久化字段） |
| 撤销（O(1) 快照栈，上限 500）/ 略过 / 暂放 | 排序页底部工具 | `undoLastAction/skipWork/deferWork` |
| 偏好回环检测（A>B>C>A）+ 二次确认 | 排序页 evidence 条 | `recordPreference/recordCycleConfirmation` |
| 触屏滑动选择（往哪边甩选哪边，56px 阈值 + 垂直意图否决；鼠标不启用） | 排序页 duel-grid | `lib/swipe.ts decideSwipe` + SortingView pointer 处理 |
| Jev 辅助模式（AI 代判：置信 ≥ 阈值自动落位可撤销；阈值默认 0.8，「AI 服务」弹窗 50–90% 五档可调；复测不代判；默认关） | 排序页 +「AI 服务」开关与阈值档位 | `/api/ai/jev-pick` + `lib/typesafe.ts requestJevPick`（键控防竞态 + `readJevAssistThreshold`） |
| 验证阶段（终局少量反证对局） | 排序尾段 | `startVerification` |
| 草稿自动保存/恢复 | 首页「继续」 | `art-rank:draft:v2` |
| 精选清单（`data/catalog.ts` 32 份内置片单，另含书籍/音乐/其他内置清单）+ 搜索 | Source/精选 | `data/media.ts getCollectionsByKind` |
| 豆瓣 Top250 拉取（电影/书/音乐，25–250 可选） | Source/豆瓣精选 | `/api/douban/*/top250` |
| 即搜即加（输入→候选→点选带海报加入） | Source/我的清单 | `searchWorks` → `/api/{movie,book,music}/list`；other → `/api/other/list` |
| 批量导入 TXT/JSON/粘贴（2–1000 件，去重；文件 ≤512 KB） | Source/我的清单/批量 | `lib/collections.importCollection` |

## 2. 画像（我的文化索引 /myself）

| 功能 | 入口 | 实现 |
|---|---|---|
| 多榜单画像（新增上限 20 份，旧超限记录完整读取，同名自动后缀并定位新榜） | 画像页 | `lib/profile.ts` v2 |
| 榜单切换胶囊条（横向滚动，媒介色激活） | 画像顶部 dim-chip | `ProfileView` |
| 手动调整（拖拽 + 上下移，实时名次） | 榜单动作栏「手动调整」 | `reorderRanking` + ReorderList |
| 编辑作品（增删 + 豆瓣/维基搜索添加） | 「编辑作品」 | WorkEditor + `/api/*/list`、`/api/other/list` |
| 改名 / 重新排序 / 分享 / 比较 / 删除榜单（⋯ 菜单 + 红色确认条） | 动作栏 + ⋯ | `renameRank/deleteRank` |
| 三级批注：画像 / 榜单 / 作品（全屏玻璃阅读器） | 各「批注」按钮 | `lib/notes.ts`，`art-rank:notes` |
| 作品详情弹窗（海报/简介/评分；音乐可试听、看歌词[含译文]） | 点海报 | `openArtworkDetail` → `/api/*/detail`、`/api/other/detail`、`/api/music/play`、`/api/music/lyric` |
| 导出 JSON / TXT / MD / CSV（BOM+防注入）/ PNG | 右侧导出面板 | `profileText` / `lib/exportPng.renderProfilePng` |
| PNG 五版式：编辑/领奖台/拼贴/胶片/极简 | 导出格式=PNG 时版式切换器 | `exportLayout` 状态 |
| PNG 主题感知（采样当前 data-theme 配色，2x 高清） | 同上 | `exportPng.samplePalette` |
| **年度年鉴 PNG**（印刷年鉴风统计海报：媒介占比/年代分布/榜单速览；取舍次数+最纠结一对从进行中草稿条件附加） | 画像页侧栏「年度年鉴 PNG」 | `lib/wrapped.ts` + `exportPng.renderWrappedPng`（复用 galleryStats 统计） |
| 品味年轮（首页，row/col 两布局，就地改名/删除） | 首页 | `HomeView` |
| 导入画像 JSON（整批容量校验，恢复批注，自己的与对方的批注分开保存） | 首页/比较页 | `importProfile` |
| AI 点评单份榜单（三档长度、来源徽标、会话缓存+重新生成） | 榜单动作栏「AI 点评」 | `AiInsightCard` + `buildRankingData` → `/api/insights(scene=ranking)` |
| AI 点评完整画像（含跨媒介统计与高频创作者） | 顶部「AI 点评画像」 | 同上（scene=profile，`buildProfileData`） |

## 3. 比较（相遇 /encounter）

| 功能 | 入口 | 实现 |
|---|---|---|
| 对方画像导入：比较链接 / 分享短码 / JSON 文件 | 比较输入区 | `importPeerFromUrl/importProfile` |
| 自动模式（全维度）/ 手动模式（勾选榜单） | 模式切换 | `compareProfiles/compareDimensions` |
| 指标：重合度、顺序一致率(剔并列)、加权偏好、名次距离、Spearman、冠军一致、Top3 | 指标区 | `profile.ts compareDimensions` |
| Kendall τ-b（含并列）、Top-5 Jaccard、年代偏好、综合共识评分(五因子加权 0-100 + 判词) | 共识圆环 hero + 折叠「更多指标」 | 同上 + `consensusScore` |
| 每指标 ? 悬浮解释 | metric-help 图标 | CompareView |
| 共同作品表（来源榜单徽章、名次可点进榜单详情、排序切换） | 比较页 | `RankingDetail` 弹窗 |
| 最大分歧表 / 共同偏好 / 分歧轴 | 比较页 | `disagreements/commonPreference/divergence` |
| AI 比较解读（基于比较指标的跨媒介侧写） | 「AI 观察」卡 | `/api/insights(scene=compare)`，`buildCompareData` |
| Jev 预测分歧（「对方最出乎你意料的作品」偏差 Top3：我的档案预测对方排名 vs 真实排名） | 「预测分歧 · JEV」卡 | 复用 `/api/ai/jev-rank`（我的 profileContext × 对方合并榜单）+ `lib/jevDivergence.ts` 纯函数 ×7 单测 |
| 三档比较深度：简易(共识圆环+三主指标)/经典(全指标,默认)/精确(+median 聚合+共识构成条+全量分歧表) | 「比较深度」segmented，localStorage 记忆 | `mergeDimensionRankings(strategy)` + CompareView 分档渲染 |
| 用对方作品重新排序（选对方榜单） | 底部动作 | `createFromPeer` + PeerRankPick |

## 4. 分享

| 功能 | 入口 | 实现 |
|---|---|---|
| 比较链接（服务端短码 `/encounter?payload=<code>`） | 「复制比较链接」 | `POST /api/share` → `compareUrl` |
| 分享短链（服务端 12 位码）+ 有效期 7/30/90/365 天 | 「分享链接」弹窗 | `POST /api/share`、`GET /api/share/:code` |
| 二维码 | 「复制比较链接」生成后出现在导出面板 | qrcode 动态 import |
| 单榜单分享/比较 | 榜单动作栏 | `shareSingleRanking` |
| 分享查看页（单榜分享和比较只附该榜及榜内作品批注） | `/share/:code` | ShareView |
| cron 每周一清理过期短链 | — | scheduled handler |

## 5. 广场（/plaza）

| 功能 | 入口 | 实现 |
|---|---|---|
| 发布榜单/完整画像到广场（描述可选、粒子动效） | 画像页「发布」 | `POST /api/plaza/posts` |
| 列表：最新/最热排序、媒介筛选、关键词搜索、无限滚动、2/3/4 列 | /plaza | `GET /api/plaza/posts` |
| 帖子详情：点赞、嵌套留言回复、用其排序、与我比较 | /plaza/:id | like/comments 端点 |
| 作者编辑：改序/增删、清空描述、画像帖同步时可清空旧批注 | 「编辑榜单/编辑信息」 | `PUT /api/plaza/posts/:id` |
| 编辑历史（remove/add/reorder/sync/meta/hide/restore + 服务端时间戳，仅作者可见） | 「编辑历史」 | `GET /api/plaza/posts/:id/edits` |
| 「最后编辑于」公开标记 | 帖子头 | `edit_count/last_edited_at` |
| 隐藏/恢复（作者自助，隐藏后仅自己可见） | 「隐藏/恢复」 | `POST /api/plaza/posts/:id/visibility` |
| 作者删除（级联清 edits/comments/likes） | 「删除」二次确认 | `DELETE /api/plaza/posts/:id` |
| 「与曾经的我比较」（自己的帖） | 按钮文案切换 | `is_author` 服务端判定 |
| 已发布榜单变更后的「同步到广场」提示 | 画像页横幅 | `syncPlazaPost` + `art-rank:plaza-links` |
| 列表瘦身（服务端只回前 3 件 + 计数） | — | json_extract/json_each |

## 6. 外部数据导入与账号连接

| 功能 | 入口 | 实现 |
|---|---|---|
| 豆瓣豆列导入（新旧版式双解析，创作者标签提取，offset/limit 分批） | Source 粘贴链接 | `/api/import/doulist`、`/api/import/douban-list` |
| 豆瓣清单导入（m.douban.com/subject_collection/XXX，rexxar JSON，分批） | 同一输入框自动识别 | `/api/import/douban-list` |
| 我的豆瓣「想看/已看/想读/已读」导入（需连接，2026 版结构解析，分批可破 300） | 一键按钮 / mine 链接 | `{movie,book}.douban.com/mine` 解析 |
| 分批导入引擎 + 进度条：单批 300、按 nextOffset 游标续抓，右上角「设置」调单次上限（100/300/500/1000，localStorage） | 导入时进度条 + 齿轮菜单 | `useSorting.runBatchedImport` |
| 已导入清单：折叠▾ + 全选/取消勾选 + 内部滚动（420px）+ 仅保存不排序（按导入顺序存榜单，不进比较） | 清单区 | `saveCustomWorks` |
| 网易云按 UID 浏览全部歌单（含收藏，主流程）：输入用户 ID/主页链接 → 列全部歌单 → 点选导入；开放接口→weapi 分层降级，被风控时 blocked 引导连接 | 「浏览歌单」输入框 | `/api/netease/user-playlists?uid=` |
| 网易云歌单导入（公开链接即可；私有需连接；v6+v3 分层链，开放接口→weapi 降级+退避+节流+分批，旧 detail 已要求登录） | Source 粘贴 | `/api/import/netease` |
| 网易云「我的歌单」浏览（含收藏，special=我喜欢的音乐） | 折叠区「连接我的网易云账号（扫码 / 粘贴 Cookie）」→「浏览我的全部歌单（含收藏）」（填充主列表） | `/api/import/netease/mine` |
| 网易云扫码连接（开放接口优先 + weapi 兜底 + Cookie 罐 + 倒计时自动换码≤2 次 + 风控连续 3 次降级并停止轮询 + 慢请求不重叠 + 发码非 2xx 独立失败终态：显示原因、仅手动重试） | 「扫码连接网易云」 | `/api/netease/qr/*` |
| 豆瓣扫码连接（qrlogin_code/status，dbcl2 入库，服务端代理二维码图，过期自动换码与迟到响应代际守卫，发码非 2xx 独立失败终态） | 「扫码连接豆瓣」 | `/api/douban/qr/*` |
| 粘贴 Cookie 连接（校验凭证真实可用才入库；扫码风控的兜底） | 弹窗内/「粘贴 Cookie 连接」 | `POST /api/netease/cookie`、`/api/douban/cookie` |
| Cookie 保险库（AES-GCM 加密，密钥存 admin_config；断开 2xx 才删本地连接态，失败明确提示） | 「断开连接」 | `user_cookie_vault` 表 |
| 其他类别数据：维基搜索/详情/图片（gsrsearch 评分择优 + pageprops.page_image 封面 + disambiguation 剔除消歧页 + 年份消歧） | other 媒介搜索框/详情 | `/api/other/list`、`/api/other/detail`、`/api/artwork/detail?kind=other` |
| 海报解析与代理（豆瓣/IMDb/网易云 CDN/维基；音乐网易云直出优先、豆瓣兜底；「其他」维度走维基 pageprops.page_image + images→imageinfo + gsrsearch 评分择优；失败上报 poster_errors） | 全站 Poster 组件 | `/api/posters`、`/api/posters/batch`、`/api/image`、`/api/poster-errors/client` |
| 导入封面写入侧表（豆列/豆瓣清单/网易云歌单导入时顺带写 `poster_urls`） | — | `worker/import.ts seedImportedPosterUrls` |
| 简介消歧（豆瓣 v:summary 优先 → 维基打分择优[限定标题/年份/类型声明/消歧页拒绝/正文须含作品名] → 百度百科；音乐中文歌名百科优先，百科传输 openapi→词条页 meta→anysearch 三级探测 + isolate 缓存） | 作品详情 | `fetchContentIntro` |

## 7. 账号与云同步

| 功能 | 入口 | 实现 |
|---|---|---|
| 邮箱注册/登录（PBKDF2，legacy SHA-256 透明升级） | 顶栏账号 | `/api/account/register,login` |
| Google/GitHub OAuth（一次性 code 交换，token 不进 URL） | 账号弹窗 | `/api/account/oauth/*` |
| 画像与批注串行同步（后台 keepalive、手动强制保存、退出前等待，未确认可取消退出） | 同步状态点 | `GET/PUT /api/account/profile` |
| 冲突处理（合并、用云端、取消并暂停自动上传，仅读取批注分歧时不重复追加榜单） | 登录时弹窗 | `mergeProfiles` |
| 云端清单（账号隔离、同名覆盖、删除后丢弃过期刷新） | Source | `/api/account/collections` |
| 昵称设置/修改 | 账号弹窗 | `PUT /api/account/nickname` |
| 退出登录（清会话+本地 token） | 账号弹窗 | `POST /api/account/logout` |
| 禁用态（disabled_at 拒绝登录） | — | user_accounts |

## 8. 主题系统（2026-09-13 新增）

| 功能 | 入口 | 实现 |
|---|---|---|
| **十二内置主题**：经典七套（现代(默认深色)/复古纸感/极简/简约/古典/赛博朋克/纸上擂台）+ 新系列五套（刊物/刊物暗色/极光/画廊/图册；前四套为组件级差异，图册为 2026-10-18 新增的变量型主题） | 顶栏调色板下拉——四组「分组标签 + 双列 chip 网格」收纳（经典/新系列/开场特效/布局，2026-10-24 改版，Esc 可关） | `lib/theme.ts` + `[data-theme]` 变量块；新系列另含 L2 结构覆写与 L3 条件渲染（`lib/useTheme.ts` themeFamily） |
| 全量设计令牌（--bg/--text/--accent/--surface-*/--line…，color-mix 派生） | — | `styles.css :root` |
| 选择持久化 + 首帧防闪烁 + theme-color 同步 | 自动 | `art-rank:theme`、`src/main.tsx` 首帧前置应用 |
| PNG 导出跟随当前主题 | 导出 | `exportPng.samplePalette` |
| **插拔式主题包导入**（2026-09-25 新增） | 主题菜单底部「导入主题包…」 | `lib/themeRegistry.ts`——重建式安全注入（变量白名单/字符白名单/必需集校验），包只存本浏览器 |
| **开场特效选择**。现代主题默认艺术拼贴，保留已选的等离子球、极光环场、呼吸黑洞或极光绸带。拼贴不加载 Three.js。 | 现代首页封面右下角与主题菜单「开场特效」组同步 | `components/CultureCover.tsx`、`lib/orbEffects/`、`useIntroId` |
| **分类清缓存**：海报/简介/歌曲/其他（需登录） | 设置菜单「清除服务端缓存」 | `lib/cachePurge.ts` 分代清除 + `POST /api/cache/clear` |

## 9. 管理看板（/admin，ADMIN_PASSWORD 或 DB hash 登录）

| 页签 | 功能 | 端点 |
|---|---|---|
| 概览 | 统计卡/Chart.js 图（14 天趋势、媒介分布环形图）/API 日志/错误/事件/系统状态/海报错误卡（近 7 天聚合 + CSV 导出） | `/api/admin/dashboard`、`/api/admin/poster-errors*` |
| 用户 | 列表、画像查看抽屉、禁用/恢复、重置密码、删画像/清单、删除账户(级联) | `/api/admin/accounts*` |
| 广场 | 筛选/搜索/分页、隐藏/恢复、删除、评论管理 | `/api/admin/plaza/*` |
| 数据 | 存储统计、日志清理、过期短链清理、分级重置(四档,密码重验)、审计日志、改密、全端退登 | `/api/admin/reset,audit,logs/clean,links/clean-expired,change-password,sessions/revoke-all` |
| 缓存 | 服务端缓存代次查看与分类清除 | `/api/admin/cache/status`、`/api/admin/cache/clear` |

## 10. 横切能力

- 埋点：`POST /api/events`（16 事件白名单 + payload 键白名单 + 同源校验）；`GET /api/stats` 公开聚合。
- 限流：10 分钟窗、按 IP（`allowUpstreamRequest` 桶上限）。**权威配额表见 `API.md` 开篇的限流总表**（本行不重复维护明细，防两处漂移）；音乐试听与歌词是独立桶，命中缓存时不计额度。
- 安全头：CSP（img 白名单含 doubanio/amazon/imdb/tmdb/126.net/github/wikimedia/bkimg）、COOP、nosniff、X-Frame DENY、写接口 CSRF（assertSameOrigin）。
- 边缘缓存：`/api/douban/top250`、`/api/douban/suggest`、`/api/posters`、`/api/image`；GET 详情 86400s。
- cron：每周一清 90 天前日志/180 天前海报错误/过期会话与短链。
- 普通弹窗打开时聚焦设有 `tabindex="-1"` 的容器并归零滚动。作品详情聚焦关闭按钮，资料载入后保留已移动的焦点。支持 Tab/Shift+Tab 循环、Esc 关闭后归还焦点、aria-modal/tablist/menu 语义、reduced-motion 和触屏 :active。
- PWA：manifest（192/512/maskable 三图标 + apple-touch-icon）+ network-first SW（仅生产域名注册）；安装期由 `scripts/pwa-precache.mjs` 预缓存全部带 hash 的 JS/CSS/字体（含懒加载路由 chunk），缓存桶带构建哈希，激活即清旧桶 ⇒ 离线可开全部应用内路由，更新即时生效。`/api/` 不接管。
- 性能：首页 3D 光球由 `src/components/DeferredOrb.tsx` 托管——空闲时（`requestIdleCallback`，2s 上限）才加载；`saveData` 或 2G 网络不加载，保留 CSS 兜底背景。
- 质量门：CI（`.github/workflows/ci.yml`）依次跑 check / lint / format:check / test / build；本地聚合入口 `npm run gates`。

## 11. AI 点评（2026-09-19 新增）

| 功能 | 入口 | 实现 |
|---|---|---|
| 三场景点评：榜单 / 画像 / 比较 | ProfileView×2 + CompareView「AI 观察」 | `AiInsightCard` → `POST /api/insights(scene,length,locale,data)` |
| 双通道：内置（CF env，**需登录**）/ 用户自带 API（匿名可用） | 「设置 → AI 解读服务」 | `AiConfigDialog`；config 存 `art-rank:ai-config`（仅本浏览器），经 Worker 转发 |
| 四协议：Chat Completions / Responses / Anthropic Messages / Gemini Native（默认自动探测） | 配置弹窗协议下拉 | `worker/ai.ts callAi/callModelAuto`（探测结论按 baseUrl 缓存） |
| 一键获取模型列表（datalist 点选）+ 测试连接 | 配置弹窗 | `POST /api/ai/models`、`POST /api/ai/test` |
| 输出长度三档（简短/标准/深入）持久化 | 结果卡分段选择器 | `art-rank:ai-length` → OUTPUT_BLOCK 字数映射 |
| 失败原因分类（限流带等待时长 / key 无效 / 地址协议不符 / 服务不可用） | 结果卡文案 | `lib/aiInsight.ts` 透传服务端错误码 |
| 提示词模块化（指令/数据分离）+ 管理端在线覆盖（写审计） | /admin 数据页签「AI 提示词」 | `worker/ai.ts composePrompt`、`admin_config: ai_prompt_system_*`、`promptVersion` 回显 |
| SSRF 防护（https-only、拒 IP/localhost/metadata） | — | `worker/ai.ts validateUserConfig`（自定义通道唯一入口） |
| 限流：内置 8 / 自定义 15 / test 5 / models 10（次/10 分钟） | — | `allowUpstreamRequest` 桶 `ai / ai_custom / ai_test / ai_models` |

## 12. Jev 决策集成（2026-09-28 新增）

| 功能 | 入口 | 实现 |
|---|---|---|
| AI 快排（≤255 件，改选、切换账号或改用手排后丢弃旧结果） | 准备页「AI 快排」 | `POST /api/ai/jev-rank` + `lib/typesafe.ts requestJevRanking` |
| 连接测试 / Key 用户自配（localStorage，服务端不落盘；空 Key 可测站内免费通道） | 「AI 服务」Jev 区 | `POST /api/ai/jev/test` + `AiConfigDialog` Jev 小节 |
| **站内免费通道（2026-11-01 新增）**：未配置 Key 时 `useBuiltin: true`，Worker 用站主 Secret `JEV_API_KEY`（`wrangler secret put`，不落库不进仓库）走 `jev.logicc.top` 反代；用户 Key 永远优先、直连官方 | 全部 Jev 功能隐式生效 | `worker/typesafe.ts resolveJevConfig`（凭据判定矩阵 + `builtin_unavailable` 503） |
| 预测分歧洞察（比较页：用我的品味预测对方排名，偏差 Top3 = 对方最出乎我意料的作品） | 相遇页「预测分歧 · JEV」卡 | 复用 `/api/ai/jev-rank` + `JevDivergenceCard`（数据签名过期守卫；失败分类带「去配置」入口） |
| 分享/广场 OG 卡片（爬虫可取，豆瓣图走代理） | worker HTML 注入 | `worker/og.ts` + `/share/:code`、`/plaza/:id` 路由 |
| 广场品味相似度（卡片「重合 N/3」、详情「重合 NN%」） | PlazaView / PlazaPostView | `lib/similarity.ts rankingSimilarity`（workIdentity 口径） |

## 回归走查清单（改版后必查）

1. 首页→选维度→精选/搜索/批量导入→TopN→排序（键盘+撤销+回环提示）→完成落画像
2. 画像：切换胶囊、改名/删除(⋯+确认条)、手动调整拖拽、编辑作品增删搜、三级批注、点海报详情
3. 导出：JSON/TXT/MD/CSV/PNG × 五版式 × 至少 2 主题
4. 比较：贴对方链接→共识圆环+全指标+悬浮解释→共同/分歧表→点名次进详情→AI 解读→用对方排序；另有 `/depth` 深度比较页（收缩共识分 + 头部加权 τ / 位置折扣一致度 / bootstrap 置信区间 / 序对账本 / 品味似然一致度（PL 双向似然，2026-10-24），并把 13 项旧指标原样列出以便与相遇页逐项核对）
5. 分享：短链+有效期、二维码、/share 页、比较链接
6. 广场：发布→列表(排序/筛选/搜索/滚动)→点赞/评论/回复→作者编辑/历史/隐藏/删除→与曾经的我比较→同步提示
7. 导入：豆列/subject_collection/mine(连接后一键)/网易云按 UID 浏览全部歌单(含收藏)点选导入/网易云直链/other 维基搜索带海报；分批进度条+右上角设置调单次上限(100~1000)+清单折叠/全选/仅保存不排序
8. 账号：注册/登录/OAuth/同步/冲突弹窗/退出清数据
9. 主题：十二内置主题切换（主题菜单四组双列 chip 网格：经典/新系列/开场特效/布局，Esc 可关）、刷新持久化、PNG 跟随
10. /admin 五页签各一操作
11. AI 点评：三场景各生成一次（含长度三档切换）；设置→配置自己的 API→获取模型列表→测试连接→再生成（来源徽标变「我的」）；清除配置回落内置；错误注入（错 key / 错 base / 连打限流）文案正确
12. 引导 / 技术说明弹窗。现代主题从顶栏 `?` 打开，其他主题首次访问自动打开。从第 1 步开始显示，9 步齐全，技术说明 6 个折叠块均可展开。「不再显示」后仍能手动打开。Esc 关闭，Tab / Shift+Tab 在首尾循环，深浅主题正文对比度正常。
