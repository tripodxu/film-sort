# ART/RANK

**你的个人文化索引 — 在两件作品之间，找到你真正想留下的那一个。**

ART/RANK 把"从看过、读过、听过的作品里排出自己的 Top N"拆成连续的 1v1 取舍。你只需要在两件作品之间选一次，最后得到一份可保存、可导出、可和朋友比较的艺术人格画像。

项目地址：[github.com/tripodxu/film-sort](https://github.com/tripodxu/film-sort)

---

## 文档导航（分层）

本仓库文档按「读多少」分层，**按需取用，不要全量阅读**。

| 层 | 内容 | 什么时候读 |
|----|------|-----------|
| **入口** | [`AGENTS.md`](AGENTS.md)（Agent 唯一入口）、[`MEMORY.md`](MEMORY.md)（项目长期记忆） | 任何时候开工前 |
| **功能文档** | 本文（功能全貌）、`docs/API.md`（接口）、`docs/ARCHITECTURE.md`（架构与 Schema）、`docs/FEATURES.md`（回归基线）、`docs/USAGE.md`（用户指南）、`CHANGELOG.md` | 做具体改动时 |
| **运维 / 扩展** | `docs/CLOUDFLARE.md`、`docs/DOUBAN_API.md`、`docs/THEME-PACKS.md`、`docs/ORB-EFFECTS.md` | 部署 / 接外部平台 / 加主题与特效时 |
| **计划** | `docs/ROADMAP.md`、`docs/archive/PLAN-*.md` | 需要了解在办与未来工作时 |
| **历史记忆** | `docs/memory/TIMELINE.md`（演化时间线）、`DECISIONS.md`（为什么这么做）、`EPISODES.md`（战役复盘） | 需要背景与理由时 |
| **Agent 协同** | `docs/agents/MAP.md`（任务→文件路由）、`HANDOFF.md`（接力协议）、`CONVENTIONS.md`、`PITFALLS.md`、`ROLES.md`、`TASK-LEDGER.md` | 多 agent 协作 / 接力时 |
| **归档** | `docs/archive/**` | **已过时**，只读不引用 |

> 记忆类文档（TIMELINE / DECISIONS / EPISODES / TASK-LEDGER）统一采用**最新在最上面**的倒序格式。

---

## 功能概览

### 排序引擎

- **四种媒介**：电影、书籍、音乐、其他作品，每种媒介可创建多个独立榜单。
- **四种排序模式**：简易（守门员截断，约每件 1 次取舍，适合大清单）/ 经典（主动式二分插入 + 回环检测 + 复测，默认）/ 精确（加强校准并给出校准一致率）/ **自适应**（按信息量挑最该问的一对，实时给出 90% 名次区间；预算约 4×作品数，比较次数更多但结论可用区间表达）。比较页仍提供简易/经典/精确三档深度（精确档多榜单按名次中位数聚合并展开共识构成与全量分歧），另新增 `/depth` **深度比较页**：收缩共识分 + 头部加权 τ / 位置折扣一致度 / bootstrap 置信区间，并把相遇页的 13 项旧指标原样列出以便逐项核对。
- **主动式二分插入排序**：每个候选作品通过与已排序列表中位数比较，逐步缩小插入范围，时间复杂度 O(n log n)。
- **可恢复的排序状态**：支持撤销、左右独立略过/暂放按钮，排序草稿自动保存到浏览器 localStorage。
- **偏好回环检测**：记录 A→B→C→A 的偏好循环，首次出现安排复测，多次一致时保留为"真实张力"。
- **验证阶段**：排序完成后自动复测少量相近取舍，让结果更贴近直觉。
- **键盘快捷键**：`A`/`←`/`1` 选择左侧，`D`/`→`/`2` 选择右侧。
- 前三名显示金银铜牌样式（令牌化徽章，无 emoji）。

### 品味年轮（Taste Rings）

- 按维度分组展示所有已完成的榜单，支持 Row/Col 两种布局切换。
- 每个榜单支持内联重命名和删除（macOS 风格 🟡🔴 圆点按钮）。
- 维度卡片在初始状态也会显示随机缓存的海报图。
- 支持清除本地所有缓存数据。

### 豆瓣与海报系统

- **电影**：suggest API + Top250 索引 + search.douban.com 搜索 + IMDb 备用。
- **书籍**：suggest API（`pic` 字段）+ Top250 索引 + search.douban.com 搜索。
- **音乐**：Top250 索引 + search.douban.com 搜索（无 suggest API）。
- **详情接口**：简介优先取豆瓣官方详情页（零歧义），失败时降级维基百科消歧打分（限定标题/类型声明/年份守卫），百度百科兜底；元数据从豆瓣搜索与详情页补充。「其他」类别走维基（含配图）。
- **防限流机制**：Edge UA 轮换、请求节流（同域名间隔 800ms）、自动重试（指数退避）、全局冷却期。
- 海报解析不到或浏览器加载失败都会记录到 `poster_errors` 表，后台可按来源聚合并导出 CSV。

### 外部导入（登录用户）

自定义清单来源页提供三种导入方式（均按当前媒介加入「已添加作品」区，可增删后载入排序并自动存云端清单）：

- **即搜即加**：输入标题回车，豆瓣搜索候选（电影/书籍/音乐三类全启用）以海报+元数据点选加入；无匹配可仅以标题加入；原批量 TXT/JSON 导入折叠为高级入口。
- **豆瓣豆列**：粘贴 `douban.com/doulist/` 链接，Worker 端分页抓取整份豆列（含标题/创作者/年份/评分/海报），按条目链接自动识别媒介；非当前媒介的作品会提示切换媒介后重导。
- **网易云按用户浏览（主流程）**：音乐媒介输入任意用户的网易云 ID（或粘贴主页链接）→ 列出 TA 的**全部歌单（含收藏的）**→ 点选导入整单歌曲（歌名/歌手/专辑封面）。也可直接粘贴歌单链接/ID。专辑封面经图片代理加载（`music.126.net` 已入白名单）。

**分批导入与进度**：外部导入（豆列/清单/想看已看/歌单）按 offset 游标分批拉取，边拉边入清单并显示进度条；右上角「设置」可调**单次导入上限**（100/300/500/1000 条，默认 300），超出后再次点击导入可续抓。已导入清单支持折叠、全选/取消勾选、内部滚动，并可「仅保存不排序」——按导入顺序直接存为画像榜单，无需逐对比较。

**网易云账号连接（可选，折叠在导入区内）**：扫码或粘贴 Cookie 连接后可浏览自己的全部歌单（含「我喜欢的音乐」与收藏）并导入私有歌单；服务器匿名访问被网易云限制时，连接即可恢复。授权 Cookie 仅提取 `MUSIC_U`（+`__csrf`）并以 **AES-GCM 加密**存于 D1（绝不落明文，密钥首次使用自动生成存于 admin_config），可随时断开并删除。

**豆瓣连接**：电影/书籍媒介可「扫码连接豆瓣」（豆瓣 App 扫一扫，凭证 `dbcl2` 同样 AES-GCM 加密入库），连接后可一键导入自己的「想看/已看」「想读/已读」，并解锁需登录的私有豆列抓取；同样支持「粘贴 Cookie 连接」兜底。二维码经服务端代理下发（免跨域），有效期倒计时 + 最多 2 次自动换码。

两个平台的扫码轮询只在等待 / 已扫码状态运行，慢请求不重叠，风控后立即停止；连续换码与关闭弹窗均有代际守卫。断开连接只有服务端明确返回 2xx 才提示删除成功，失败时保留当前连接态并允许重试。

- 导入接口仅登录用户可用；`/api/import/*` IP 限流 8 次/10 分钟，扫码/连接端点独立限流（netease/douban 各 120 次/10 分钟）。

每份画像可新增至 20 份榜单。导入或合并会预先检查整批容量，旧版已有的超限榜单可继续读取和导出。重名榜单自动加后缀并打开新榜。导入自己的 JSON 会恢复相关批注，保留已有同键内容。

### 用户系统

- 邮箱 + 密码注册/登录，昵称必填。
- Google / GitHub OAuth 登录，自动获取昵称。
- 登录后先读取云端画像和批注。读取失败、冲突未决或选择「取消，各自保留」时暂停上传，可在账号菜单重试。同步未确认时，退出前可取消并先导出备份。
- 已核对的会话在编辑、切到后台或重新联网后同步。连续保存时按顺序提交最新内容，自动保存跳过未改动的快照。
- Token 有效期 30 天，存储在 localStorage。
- 云端清单管理：登录用户可保存、查看、删除自定义清单。

### 管理后台 (`/admin`)

密码通过 `ADMIN_PASSWORD` 环境变量或 D1 `admin_config` 表设定（可在数据页签修改 DB 密码）。看板分五个页签：

- **概览**：访问统计、14天趋势图、媒介分布饼图、API 调用与错误记录、海报失败与聚合、最近用户事件、系统状态。
- **用户**：账户列表（禁用/恢复、删除画像或云端清单、删除账户、重置密码），「查看」打开用户数据抽屉——完整画像渲染（各维度榜单奖牌排名+海报缩略图）、全部批注、云端清单、活跃会话数与 OAuth 绑定。
- **广场（最高管理权限）**：全量帖子列表（含隐藏帖），按媒介筛选、按标题/昵称/邮箱搜索、分页；支持查看完整详情（榜单内容+全部评论）、隐藏/恢复帖子、删除任意帖子（原子清理评论与点赞）与任意评论（连同回复并修正计数）。
- **数据**：D1 全表存储统计、会话与链接管理（强制下线全部用户、清理过期分享链接、修改管理密码）、日志清理、分级数据重置与管理操作审计日志。
- **缓存**：服务端缓存状态查看（分类代次）与清除（对接 `/api/admin/cache/status|clear`）。

**分级数据重置**（全部不可恢复，三重防护）：`analytics`（运行数据）/ `plaza`（广场内容）/ `shares`（分享短链）/ `accounts`（全部账户及用户内容，最高危）。执行需精确输入确认短语 `RESET` 并重新验证管理员密码；所有重置与危险操作均写入审计日志。建议重置前用 `wrangler d1 export` 备份。

**审计日志**：删除账户、禁用/恢复、重置密码、删帖/隐藏、数据重置、强退用户、改密等管理操作全部记录时间、操作类型、详情与来源 IP，在数据页签可查。

**管理权限边界**：管理员可查看用户画像与批注内容（画像查看仅限管理后台），用于内容治理与用户支持；部署者应妥善保管 `ADMIN_PASSWORD`。

### 广场（Plaza）

- 登录用户可发布两种内容到广场：**单个榜单**（`post_type: ranking`）或**完整画像**（`post_type: profile`，包含全部榜单与批注），支持添加描述文字。
- 广场是公共信息流，支持按媒介筛选（全部/电影/书籍/音乐/其他）、**关键词搜索**（榜单标题/作者昵称）、最新与最热排序（服务端 SQL 排序，最热按全量点赞数），卡片显示相对时间戳（刚刚/N分钟前/天数/日期）与画像/榜单类型徽章。
- 每个帖子显示前三名海报、榜单名称、发布者昵称、点赞数和留言数、批注数量。
- 其他用户可以点赞（toggle，登录后显示已赞状态）、留言（最长 500 字）、用对方榜单排序或发起比较。
- 留言支持回复其他评论，形成嵌套讨论（缩进显示）。
- **作者专属编辑**：自己的榜单帖可「编辑榜单」——调整顺序、增删作品（手动添加，支持「标题 - 创作者（年份）」解析）；保存后生成差异编辑记录（remove/add/reorder），帖子显示「最后编辑于 X（N 次）」公开标记，作者可展开查看完整编辑历史（每步操作带服务端时间戳）。自己的帖子「与我比较」自动变为「与曾经的我比较」——用帖子内容与当前画像比较，看到现在的自己 vs 当年发布的自己。
- 我的榜单在文化索引页支持「编辑作品」（逐条移除、手动批量添加、豆瓣搜索添加），保存后自动重编排名并云端同步；已发布广场的榜单会出现「同步到广场」一键更新提示。
- 列表接口为瘦身响应（仅前三名作品与批注数量，`json_extract` 提取），配置 kind+created_at 与 like_count 排序索引，前端支持无限滚动加载，可平滑支撑大量帖子。
- 发布者可删除自己的帖子和留言；删除操作均为原子批量执行。

### 查看分享（`/share/:code`）

- 直接打开分享链接时进入查看页面，展示对方榜单/画像内容（含批注）。
- 可选择「用此榜单排序」或「与我比较」。
- 页面底部提供「复制分享链接」按钮，随时复制当前链接转发给其他人。
- 分享链接支持选择有效期（7/30/90/365 天，生成时选择，到期自动失效），查看页显示失效日期。
- 未登录用户会看到「如何创建自己的分享链接」操作指引。
- 长批注自动截断显示，点击「展开全文」查看完整内容。
- 在「相遇」页面粘贴链接的行为不变，仍直接进入比较界面。

### 链接类型说明

| 按钮 | 链接格式 | 行为 |
|------|----------|------|
| **比较链接** | `/encounter?payload=<12位短码>` | 对方打开直接进入比较界面 |
| **分享链接** | `/share/<12位短码>` | 对方打开进入查看页面，展示榜单内容 |

两种链接在「我的文化索引」和「相遇」页面均可生成。单榜链接只带该榜和榜内作品的批注，整份画像链接带全部批注。画像整体（多维度）分享按钮位于「我的文化索引」页面右上角（「分享链接」胶囊按钮，与「添加画像批注」并排），单个榜单的分享/比较链接在该榜单标题行操作区。「比较链接」按钮复制的是 `/encounter?payload=<短码>` 比较链接（对方打开直接进入比较界面），「分享链接」按钮复制的是 `/share/<短码>` 查看链接。

### 比较与导出

- 导入对方 JSON 或生成压缩链接和二维码。
- 计算作品重合度、加权偏好、Top 3 共识、顺序一致率和最大名次分歧；支持 AI 比较解读。
- **Jev 预测分歧**：「对方最出乎你意料的作品」——用你的品味档案（Jev/TypeSafe）预测对方榜单的排名，与真实排名求偏差 Top3（未配置 Key 自动走站内免费通道；配置了则用你自己的）。

### AI 点评（榜单 / 画像 / 比较）

- **三个场景**：文化索引页可对单份榜单（「AI 点评」）或完整画像（「AI 点评画像」）生成点评；比较页「AI 观察」基于比较指标生成跨媒介解读。
- **双通道**：默认走服务端内置模型（CF 环境变量配置）；用户也可在「设置 → AI 解读服务」填入自己的 `Base URL + API Key + Model`，支持 Chat Completions / Responses API / Anthropic Messages / Gemini Native 四种协议（默认自动探测），可一键获取模型列表、测试连接。Key 仅存本浏览器，经同源 Worker 转发。
- **提示词模块化**：指令与作品数据在服务端分离拼装（用户无自由文本注入面）；输出支持简短/标准/深入三档与中英文；管理后台可对三场景的指令部分在线覆盖调优（写入审计），响应携带 `promptVersion` 区分来源。
- **两种比较模式**：自动合并（同媒介多榜单合并比较）和指定榜单（手动勾选参与比较的榜单）。
- **共同作品表格**：可按我的顺序或对方顺序排列（交换按钮切换）；排名可点击打开榜单详情弹窗。
- **来源榜单标签**：自动合并模式下显示最高排名的来源榜单名称，多榜单作品显示 "+N" 提示。
- **榜单海报点击详情**：比较界面点击榜单海报区域可打开该榜单的完整排名详情弹窗（与共同作品表格中点击排名相同）。
- **单榜单前三名竖排展示**：总榜单数为1的那一方，布局为「榜单名称 | 前三名竖排居中（金银铜牌样式 + 海报） | Top N」；多方保持单个榜首海报。各自独立判断。
- **选择对方榜单重排序**：支持从对方所有榜单中选择任意一个进行排序，自动检测重名并加后缀。
- **分享单个榜单**：在「我的文化索引」页面，每个榜单旁有「分享此榜单」按钮，生成仅包含该榜单的比较链接。
- **批注系统**：文化索引页面支持三个层级的批注——画像整体（胶囊按钮「添加画像批注」）、榜单标题（胶囊按钮「添加批注」）、单个作品（行内便签图标）。有批注时按钮高亮 accent 色并显示文字。登录状态下批注随画像自动同步云端。分享链接、广场帖子详情、比较详情弹窗均支持批注展示（长批注截断后点击弹窗查看完整内容）。单榜发布到广场也沿用此范围。作者可清空公开描述，用无批注的画像同步帖子也会撤下旧批注。导出（TXT/MD/CSV/JSON）均自动包含批注内容。页面刷新或重新登录时自动从云端恢复批注。
- **统一榜单详情（RankingDetail 组件）**：分享查看页、比较界面的榜单详情弹窗、广场帖子详情三处共用同一详情组件——标题区（媒介/TOP N 眉标 + 榜单级批注）、金银铜牌排名列表、作品级批注、点击海报打开作品详情弹窗，交互与视觉完全一致。比较界面的榜单详情弹窗仅展示对应一侧（我的/对方）的批注；从弹窗内打开批注全文或作品详情时按层级堆叠，关闭上层后回到榜单详情。
- **统一作品详情（ArtworkDetail 组件）**：所有「作品海报」点击入口（文化索引、分享页、广场帖子、比较详情）都打开同一个作品详情弹窗（海报、元数据、简介、音乐试听）；所有「榜单海报」点击入口（比较界面双方榜单行、广场卡片、分享链接）都进入对应的榜单详情。规则：榜单海报 → 榜单详情，作品海报 → 作品详情。
- **批注数据隔离**：通过 `/share/:code` 打开他人分享时，对方的批注只存入 `peerNotes`（会话级状态），绝不写入本地批注（`art-rank:notes`），也不会被同步到自己的云端画像。从分享页点击「与我比较」后，对方批注会保留并显示在比较详情弹窗中。
- **批注阅读器（Amado 风格）**：批注编辑/查看弹窗采用 1060×880 大尺寸毛玻璃阅读器面板（backdrop blur 28px + 饱和度增强），等宽字体大写标题 + 衬线正文排版，海报模糊背景，底部悬浮胶囊工具栏，右下角取景框角标，移动端自动全屏。
- **榜单详情弹窗优化**：共同作品和比较界面点击排名打开的详情弹窗，前三名显示金银铜牌奖牌；每个作品显示批注（📝）；点击海报可打开作品详情。
- 导出格式：JSON、TXT、Markdown、CSV、PNG（五套版式：编辑 Editorial / 领奖台 Podium / 拼贴 Collage / 胶片 Filmstrip / 极简 Minimal；PNG 跟随当前主题配色，2x 高清）。
- **年度年鉴 PNG**：印刷年鉴风格的年度报告卡——媒介占比、年代分布、榜单速览一键成图（跟随主题配色）；有进行中排序时自动附上取舍次数与「最纠结的一对」。
- **十二套内置主题**（主题菜单四组双列 chip 网格收纳：「经典 / 新系列」两组 + 开场特效 + 布局，Esc 可关）——经典七套：现代（默认深色玻璃）/ 复古纸感 / 极简 / 简约 / 古典 / 赛博朋克 / 纸上擂台；新系列五套（组件级差异主题，`docs/archive/PLAN-ui-modernization.md`）：刊物 / 刊物暗色（杂志排印 + 海报堆叠 hero）/ 极光（玻璃 2.0 + 极光绸带特效）/ 画廊（Bento 画像页 + 卡片墙翻转）/ 图册（冷灰纸感变量型主题，2026-10-18）——顶栏调色板切换，选择持久化，全站设计令牌驱动（非简单换色）。
- 点击作品可查看详情弹窗（海报、评分、元数据）；音乐支持试听。

### URL 路由

| 路径 | 页面 | 说明 |
|------|------|------|
| `/` | 清单 | 首页，媒介选择入口 |
| `/catalog/source` | 选择来源 | 内置榜单 / 自定义 / 豆瓣 |
| `/catalog/setup` | 配置排序 | Top N、候选作品筛选 |
| `/catalog/sorting` | 排序中 | 1v1 取舍界面 |
| `/encounter` | 相遇 | 与他人比较 |
| `/encounter?payload=<code>` | 相遇 | 通过分享链接导入对方索引 |
| `/depth` | 深度比较 | 比较页的只读第二读法：收缩共识分 + 新指标（2026-10-17） |
| `/myself` | 我的文化索引 | 已完成的榜单和画像 |
| `/share/:code` | 查看分享 | 查看他人分享的榜单/画像 |
| `/plaza` | 广场 | 公共信息流，浏览和互动 |
| `/plaza/:id` | 广场帖子详情 | 单个帖子详情 + 留言 |
| `/admin` | 管理后台 | 密码登录后进入 |

- 所有页面支持浏览器前进/后退、直接输入路径访问、书签收藏。
- `?lang=en` 参数在页面切换时保留。

### 使用引导

两个弹窗分工明确、互相指路：**使用说明只讲「怎么用」，技术说明只讲「怎么算」**。

- 首次访问自动弹出使用说明弹窗，共 **9 步**（前 5 步主流程，后 4 步标「可选」）：
  选择媒介 → 选择来源 → 选择排序模式 → 1v1 取舍 → 查看与导出 → 与他人比较 →
  （可选）AI 点评与 AI 快排 → （可选）Jev 代判 → （可选）登录同步。
  Jev 一步写全开启位置、阈值档位（默认 80%，50–90% 五档）、代判标注与可撤销。
- 底部按钮：「知道了」关闭弹窗 / 「不再显示」写入 localStorage 后不再自动弹出。
- 首页右下角固定 `?` 帮助按钮，随时可调出使用说明。
- 使用说明内可进入「技术说明」弹窗，包含 **6 个**可折叠板块：
  - 排序模式：简易 / 经典 / 精确 / 自适应各自的算法与代价（自适应含 Bradley-Terry 与 90% 名次区间）
  - 共识机制：冷却、偏好回环检测、验证阶段（仅经典/精确）、撤销重放
  - 比较算法：维度合并、贪心匹配、相遇页 13 项指标、深度页五格第二读法
  - AI 能力：AI 点评 / AI 快排 / Jev 代判三条通道 + 工程约束（Key 只存本地、迟到响应丢弃）
  - 海报与详情 API：三级来源策略、识别纠错记忆、Wikipedia/百度百科详情获取、防限流机制
  - 数据存储：游客 localStorage、登录用户 D1 同步、分享链接编码、Service Worker 预缓存
- 技术说明底部提供 GitHub 项目链接。
- 文案由 `src/ui-guide.test.ts` 锁住必提要素（四模式、Jev 四件事、快排 255 件、网易云、五种导出等），功能变更后漏同步会直接红。

### 导航栏

- 主导航（顶栏中部）：清单 / 相遇 / 深度 / 广场 / 我的文化索引（登录后显示第 5 项）。
- 右上角固定工具栏：设置（齿轮下拉）、主题（调色板下拉，四组 chip 网格）、中英文切换、GitHub 项目链接（图标按钮，点击跳转仓库）、用户按钮（未登录显示「登录/同步」，已登录显示「同步/退出」）。
- GitHub 图标使用 Lucide `Github` 图标，hover 显示 tooltip。

### UI/UX

- 榜单选择页：便利贴卡片布局，2/3/4 列可切换。
- 海报悬停抬升与阴影（无弹簧/果冻动画，`prefers-reduced-motion` 下关闭）。
- 海报按原始比例显示，不裁剪。
- 极简玻璃态界面，3D 光球首页（Three.js）。
- 发布到广场弹窗（玻璃面板 + 关闭按钮）、广场评论表单、手动排序拖拽反馈（拖拽中半透明、accent 色插入位置指示线）均具备完整样式，并支持 `prefers-reduced-motion`。
- 响应式支持桌面和手机（4 断点：1300px / 800px / 600px / 540px）。
- 支持 `prefers-reduced-motion` 无障碍设置。
- 支持中英文双语切换。
- PWA：可安装到主屏（`manifest.json` + 192/512/maskable 三档图标），生产域名注册 Service Worker，离线可打开全部应用内路由（策略见下文「缓存策略」）。
- 弹窗使用 `FocusTrap` 支持 Esc 关闭和 Tab 循环。普通 `Modal` 打开时聚焦对话框容器并归零滚动位置。作品详情打开时聚焦关闭按钮，资料载入后保留用户焦点。

---

## 界面设计

「夜间档案馆 / Nocturne Archive」（2026-09 全站焕新，详见 `CHANGELOG.md` 与 `docs/archive/PLAN-ui-refresh.md`）：

- **主题人格**（非色彩差异 ≥2/主题）：经典七套——现代·夜间档案馆 / 复古·旧式印刷所（直角+宋体主导+信纸纹）/ 极简·瑞士网格 / 简约·亲和蓝 / 古典·文学博物馆（双线框+印章红）/ 赛博·终端 HUD（mono+发光）/ 纸上擂台（编辑纸擂台，插拔主题包样板）；2026-09-28 UI 现代化新增组件级差异新系列四套，2026-10-18 S4 再补一套变量型主题「图册」（冷灰纸感 + 青灰绿单一强调色 + 更紧圆角 + 页码式序号块）：刊物·刊物暗色（杂志排印+L3 海报堆叠/回合水印）/ 极光（玻璃 2.0+胶囊导航+极光绸带 orb）/ 画廊（Bento 画像页+雷达图+卡片墙翻转）/ 图册；
- **可选布局模式**（顶栏「主题」菜单内切换，与主题正交）：`archive` 档案（默认，逐像素不变）/ `journey` 胶片盘（横滚卷轴）/ `bento` 档案格（非均匀网格）——用户自由开关，唯一功能新增；
- 无障碍与触控：对战卡四态规格（非单色线索）、行级 hover 分级治理、44px 触控基线、`prefers-reduced-motion` 全局豁免、内滚区误触防护；
- 工程护栏：`src/ui-fixes.test.ts`、`src/ui-guide.test.ts` 等文件的源码扫描式回归绊线持续累计锁定已修事实，锁的是「事实必须存在」，不是「实现怎么写」。**具体文件数与用例数以 `npm test` 输出为准，本文不写死数字**——历史上两版都因硬编码计数而滞后。

## 快速开始

### 环境要求

- Node.js >= 22（Wrangler 4 要求；CI 同步使用 Node 22）
- npm >= 9

### 本地开发

```bash
# 安装依赖
npm ci

# 仅前端开发服务器（Vite HMR）
npm run dev

# 前端 + Worker 完整环境（推荐）
npm run worker:dev

# TypeScript 类型检查
npm run check

# 代码检查与格式化（ESLint 9 + Prettier 3）
npm run lint
npm run format          # 就地格式化
npm run format:check    # 只检查，不改动

# 运行测试
npm test

# 构建生产版本并用模拟接口验证账号、分享与排序交互（需 Playwright Chromium 或 Edge）
npm run build
npm run e2e:data

# 在官网运行只读浏览器冒烟（含键盘焦点和离线访问）
npm run e2e
```

`npm run e2e -- http://127.0.0.1:8787` 可对本地 Worker 运行同一组检查。广场需要帖子才能验证焦点。仅在本机测试浏览器内，离线用例会主动注册构建后的 Service Worker。Vite 生产预览使用同源资源，避免 `Vary: Origin` 导致断网时缓存无法命中。

线上详情检查单独运行。PowerShell 中执行 `$env:ART_RANK_LIVE_TESTS="1"`、`npm test -- --run src/content-intro.test.ts`，结束后用 `Remove-Item Env:ART_RANK_LIVE_TESTS` 还原。默认门禁跳过该组，避免将生产网络波动引入 CI。

> `src/styles/*.css` 与 `docs/`、`*.md` 在 `.prettierignore` 中刻意排除，原因见
> `docs/archive/OPTIMIZATION.md` §5.3（已归档）。

### 部署到 Cloudflare

```bash
# 安装依赖并构建
npm ci
npm run build

# 登录 Cloudflare
npx wrangler login

# 创建 D1 数据库
npx wrangler d1 create film-sort
# 记下 database_id，填入 wrangler.jsonc

# 应用数据库迁移（共 30 个文件，最新 0029_user_collections_title_unique 云端清单同名唯一）
# 新增迁移后必须与 Worker 同一发布窗口应用，否则新代码依赖的索引/列会缺失
npx wrangler d1 migrations apply film-sort --remote

# 部署
npm run deploy
```

### 环境变量

在 Cloudflare Dashboard → Settings → Variables and Secrets 中配置：

| 变量名 | 必填 | 说明 |
|--------|------|------|
| `ADMIN_PASSWORD` | 否 | 管理员后台密码 |
| `GOOGLE_CLIENT_ID` | 否 | Google OAuth 客户端 ID |
| `GOOGLE_CLIENT_SECRET` | 否 | Google OAuth 客户端密钥 |
| `GITHUB_CLIENT_ID` | 否 | GitHub OAuth 客户端 ID |
| `GITHUB_CLIENT_SECRET` | 否 | GitHub OAuth 客户端密钥 |
| `AI_API_KEY` | 否 | 内置 AI 解读服务密钥（未配置时用户仍可在网页端配置自己的 API） |
| `AI_API_URL` | 否 | 内置 AI 的接口地址；`AI_PROTOCOL=anthropic`（默认）时原样直发，其他协议按 base url 补路径（填到 `/v1` 这一级） |
| `AI_MODEL` | 否 | 内置 AI 的模型名（默认 `claude-3-5-haiku-latest`） |
| `AI_PROTOCOL` | 否 | 内置 AI 的协议：`anthropic`（默认）/ `chat`（Chat Completions）/ `responses`（Responses API）/ `gemini`（Gemini Native） |
| `COOKIE_ENC_KEY` | 否 | 网易云/豆瓣 Cookie 保险库的 64 位十六进制密钥；生产环境建议配置 |
| `MUSIC_PROXY_URL` | 否 | Worker 使用的音乐上游代理地址，例如 Deno Deploy 地址 |
| `MUSIC_PROXY_KEY` | 否 | 音乐代理共享密钥；与 Deno Deploy 的 `MUSIC_PROXY_KEY` 保持一致 |

**邮件发送（注册验证码，生产环境缺配置时 fail-closed）**：`RESEND_API_KEY`（Resend 通道）/ `MAIL_COLA_KEY`（Cola 通道），以及 `MAIL_FROM`、`MAIL_SMTP_EMAIL` / `MAIL_SMTP_CODE` / `MAIL_SMTP_TYPE`（SMTP 通道）。另有 `ENVIRONMENT`（生产标识）与可选 `ANYSEARCH_API_KEY`（搜索代理）。完整清单见 `docs/API.md` 文末与 `docs/ARCHITECTURE.md` 环境变量节。

> 不要把密钥写入 `wrangler.jsonc`、前端代码或仓库。

---

## 项目架构

```text
film-sort3/
├── src/                           # 前端源码（React + TypeScript）
│   ├── App.tsx                    # 主应用：全局状态、路由分发、弹窗
│   ├── main.tsx / types.ts / styles.css
│   ├── views/                     # 视图层：HomeView / SourceView / SetupView / SortingView
│   │                              # ProfileView / CompareView / DepthCompareView（/depth）
│   │                              # PlazaView / PlazaPostView / ShareView
│   ├── components/                # Poster / OrbScene / DeferredOrb / ArtworkDetail / RankingDetail
│   │                              # SettingsMenu / ThemeSwitcher / ExpandableNote / FocusTrap / ErrorBoundary
│   ├── data/                      # media.ts（媒介定义与内置榜单）/ catalog.ts（电影目录数据）
│   └── lib/                       # ranking.ts（排序状态机）/ profile.ts（画像读写）
│                                  # collections.ts（清单导入）/ notes.ts / theme.ts / exportPng.ts
│                                  # gdMusic.ts（音乐上游客户端）/ useAuth / useRouter / useSorting
│
├── worker/                        # Cloudflare Worker 后端
│   ├── index.ts                   # 路由分发、限流、CSP、管理后台
│   ├── media.ts                   # 豆瓣/维基/网易云取图与详情、防限流、图片代理
│   ├── douban.ts / doubanlist.ts  # 豆瓣抓取与豆列解析
│   ├── gdstudio.ts                # 音乐上游（搜索/播放链/歌词）+ 预算守卫
│   ├── netease.ts / import.ts     # 网易云歌单与导入入口（导入即写入海报侧表）
│   ├── account.ts                 # 账号/登录/OAuth/云端画像与清单
│   ├── plaza.ts / audit.ts / other.ts
│   ├── posterStore.ts             # poster_urls 侧表读写
│   ├── rateWindow.ts              # isolate 级限流窗口（带上界与惰性清扫）
│   └── imdb-posters.json          # IMDb 海报手动映射表
│
├── shared/storedItem.ts           # 前端与 Worker 共用的「可落库白名单」与编码出口
├── migrations/                    # D1 迁移，共 30 个（0001 … 0029_user_collections_title_unique）
├── docs/                          # 见下方「文档索引」
├── gd-proxy/1.ts                  # 部署在 Deno Deploy 的音乐上游透明代理
├── package.json / tsconfig*.json / vite.config.ts / vitest.config.ts
├── eslint.config.js / .prettierrc.json
├── wrangler.jsonc                 # Cloudflare Workers 配置
└── index.html                     # HTML 入口
```

### 技术栈

| 层级 | 技术 | 版本 |
|------|------|------|
| 前端框架 | React | 19 |
| 构建工具 | Vite | 6 |
| 3D 渲染 | Three.js | 0.185 |
| 图标库 | Lucide React | 0.468 |
| 压缩库 | fflate | 0.8 |
| 二维码 | qrcode | 1.5 |
| 后端运行时 | Cloudflare Workers | — |
| 数据库 | Cloudflare D1 (SQLite) | — |
| 静态资源 | Workers Static Assets | — |
| 类型检查 | TypeScript | 5.7 |
| 测试框架 | Vitest | 2.1 |
| 代码质量 | ESLint / Prettier | 9 / 3 |
| 部署工具 | Wrangler | 4.35 |

### 文档索引

| 文档 | 用途 |
|------|------|
| [`docs/archive/PLAN-ui-refresh.md`](docs/archive/PLAN-ui-refresh.md) | UI 焕新总记录（已收官归档：§10 执行盘点 / 运维预案 / 遗留清单） |
| [`docs/ROADMAP.md`](docs/ROADMAP.md) | **Jev 集成路线图**——Phase 1 快排已实施；消歧/护栏/张力校准排队 |
| [`docs/archive/PLAN-AI-QUICK-RANK.md`](docs/archive/PLAN-AI-QUICK-RANK.md) | AI 快排实施计划（writing-plans 规格，7 任务 TDD 全记录） |
| [`docs/archive/PLAN-OPTIMIZATION-SPRINT.md`](docs/archive/PLAN-OPTIMIZATION-SPRINT.md) | 优化冲刺 P1-P8（P1-P5 已完成：滑动/OG/相似度/拆包/代判） |
| [`docs/FEATURES.md`](docs/FEATURES.md) | **已实现功能全量清单与回归走查基线**——改完 UI 逐条走查 |
| [`docs/USAGE.md`](docs/USAGE.md) | 面向用户的操作指南 |
| [`docs/API.md`](docs/API.md) | 后端 API 参考 |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | 技术架构与数据流 |
| [`docs/CLOUDFLARE.md`](docs/CLOUDFLARE.md) | 部署方式与绑定配置 |
| [`docs/THEME-PACKS.md`](docs/THEME-PACKS.md) | **主题包规范**——创建/导入自定义主题（含 AI agent 生成模板） |
| [`docs/ORB-EFFECTS.md`](docs/ORB-EFFECTS.md) | **开场特效开发指南**——新增光球特效的接口契约与验收清单 |
| [`docs/DOUBAN_API.md`](docs/DOUBAN_API.md) | 豆瓣数据抓取细节 |
| [`docs/archive/`](docs/archive/) | **已过时归档**（历史计划 / 审查记录 / 优化路线图）——仅作追溯，**请勿据此操作** |

---

## API 端点

> **完整清单（全部端点、参数、限流桶配额、错误码）以 [`docs/API.md`](docs/API.md) 为唯一事实源**，此处只给分类速览，避免两处重复维护漂移（2026-10-24 审计前此处曾落后 21 个端点）。

| 分类 | 代表端点 | 说明 |
|------|----------|------|
| 健康 / 统计 | `GET /api/health`、`GET /api/stats` | 健康检查、公开统计 |
| 海报与详情 | `GET /api/posters`、`GET /api/image`、`GET /api/{book,movie,music,other}/detail`、`GET /api/artwork/detail`、`POST /api/posters/batch` | 三级来源取图、图片代理、统一作品详情、批量海报（含 outcome 三态） |
| 搜索与榜单 | `GET /api/{book,movie,music,other}/list`、`GET /api/douban/top250` 系列、`GET /api/douban/suggest` 系列 | 各媒介搜索与 Top250 |
| AI（点评 / Jev） | `POST /api/insights`、`POST /api/ai/test`、`POST /api/ai/models`、`POST /api/ai/jev/{test,rank,pick,disambiguate}` | AI 点评双通道；Jev 决策四端点（用户 key 只存浏览器；站主免费通道 key 存 Worker Secret `JEV_API_KEY`） |
| 导入 | `GET /api/import/{doulist,douban-list,netease}`、`GET /api/import/netease/mine` | 豆列 / 想看已看 / 歌单导入（登录用户） |
| 网易云 / 豆瓣连接 | `GET /api/{netease,douban}/qr/{issue,poll}`、`GET|POST /api/{netease,douban}/{status,cookie,disconnect}` | 扫码 / Cookie 连接与状态 |
| 账户 | `POST /api/account/{register,login,logout,send-code,change-password}`、`GET|PUT /api/account/profile`、`GET|POST|DELETE /api/account/collections`、`GET /api/account/oauth/*`、`GET /api/auth/config` | 注册（含邮箱验证码）、登录、画像与清单云同步、OAuth |
| 分享 | `POST /api/share`、`GET /api/share/:code` | 短链创建与读取（12 位码，可选有效期） |
| 广场 | `GET|POST|PUT|DELETE /api/plaza/posts*`、`POST /api/plaza/posts/:id/{like,visibility,comments}`、`DELETE /api/comments/:id` | 发布 / 编辑（差异记录）/ 隐藏 / 点赞 / 嵌套留言 |
| 其他类别辅助 | `GET /api/other/candidates`、`POST /api/other/cover-choice`、`POST /api/poster-errors/client`、`POST /api/events`、`POST|GET /api/challenges*` | 消歧候选诊断、封面二选一裁决、失败上报、分析事件、挑战玩法 |
| 管理（需 ADMIN_PASSWORD） | `POST /api/admin/login`、`GET /api/admin/dashboard`、`/api/admin/accounts*`、`/api/admin/plaza/*`、`/api/admin/{reset,audit,logs/clean,sessions/revoke-all,links/clean-expired,cache/*,ai/prompts}` | 五页签后台对应的全量管理端点（详见 docs/API.md 管理接口章） |
| 缓存 | `POST /api/cache/clear` | 用户侧分类缓存清除 |

---

## 缓存策略

| 数据 | 存储位置 | 过期时间 |
|------|----------|----------|
| 海报解析结果 | L1 isolate LRU（上限 2000 条）+ L2 Edge Cache | 命中/确实缺失 24 小时；上游限流 15 秒 |
| 单条海报响应 | 响应头 | `private, max-age=86400` |
| 图片代理 | Edge Cache | 24 小时 |
| 详情页 | Edge Cache | 命中 24 小时；未命中 5 分钟 |
| 搜索与候选 | Edge Cache | 5 分钟 ~ 1 小时（按端点） |
| Top250 索引 | Worker 内存 Map | 15 分钟 |
| 音乐上游（isolate 内） | 内存 LRU | 搜索 10 分钟 / 播放链 30 分钟 / 封面 50 分钟 / 歌词 24 小时 |
| 限流窗口 | Edge Cache + isolate Map | 10 分钟（isolate Map 上界 5000 条） |
| 画像 / 云端清单 / 广场帖 / 海报错误 / API 日志 | D1 持久化 | 永久（日志类由 cron 清理） |
| 排序草稿 / 云端清单缓存 / 主题 / 布局 | 浏览器 localStorage | 手动清除 |

**PWA 缓存更新策略**：缓存桶为 `art-rank-v4-<BUILD_ID>`（`BUILD_ID` 是构建期对产物清单取的 sha256 前 10 位），激活时整桶丢弃不属于本代的前缀桶，因此不会出现「旧 chunk 配新 index.html」的半新半旧状态。

- **导航请求** network-first：部署后立即生效，离线回退缓存的 `/index.html`。只有 `/` 与 `/index.html` 的响应会写入该缓存键——`/admin`、`/share/*` 等非壳页若也写入同一键，离线互开会串页。
- **静态资源** cache-first（产物名带 hash，内容不可变）；`/api/` 一律不接管。
- **安装期预缓存**：`scripts/pwa-precache.mjs` 在 `vite build` 后把所有带 hash 的 JS/CSS/字体（含懒加载路由 chunk）注入 `PRECACHE_ASSETS`。**不预缓存会导致离线打开未访问过的路由时动态 import 失败，落到 ErrorBoundary**（`/myself` 曾实测出现）。图片不进预缓存，靠运行时 cache-first 自然积累。
- 开发环境（`localhost` / `127.0.0.1`）不注册 Service Worker，避免缓存住未带 hash 的源码模块导致热更新失效。

---

## 安全

- Content-Security-Policy、X-Frame-Options、Referrer-Policy、Permissions-Policy 全开。
- 用户与管理后台密码采用 PBKDF2-SHA256 加盐哈希（**10 万次迭代**，workerd 平台上限，见 `AGENTS.md` §4 规则 1；存储格式 `pbkdf2$<iterations>$<salt>$<hash>`），恒定时间比较；存量无盐 SHA-256 哈希在登录成功时自动透明升级。
- 管理后台（/admin）所有动态内容（用户邮箱/昵称、海报标题、API 路径、事件 payload 等）渲染前统一 HTML 转义，防止存储型 XSS。
- 图片代理/入库白名单仅允许 `img*.doubanio.com`、`m.media-amazon.com`、`ia.media-imdb.com`、`image.tmdb.org`、`*.music.126.net`、`upload|thumb.wikimedia.org`、`bkimg.cdn.bcebos.com`；只接受 http(s)、无用户信息、端口仅 443/80，`http://` 统一升级为 `https://`（`worker/media.ts` 的 `allowedImage()` 是唯一判定处）。
- 分析事件仅收集产品元数据，不含作品标题或用户信息。
- 分享链接包含排名作品，请确认后传播。
- OAuth 回调强制校验发起时写入的 HttpOnly Cookie state（CSRF 防护）；登录成功后通过一次性 code（5 分钟有效、用后即焚，存于 `oauth_exchanges` 表）交换会话 token，30 天 token 不再出现在重定向 URL 和浏览器历史。
- 管理后台所有危险操作（数据重置/删帖/删户/改密等）写入 `admin_audit` 审计日志（时间/操作/详情/来源 IP）；数据重置需确认短语 + 密码双重验证，并受 IP 限流保护。
- 外部平台（网易云）授权 Cookie 以 AES-GCM 加密存储于 `user_cookie_vault`（加密密钥存服务端配置，不与数据同源暴露），仅用于用户本人歌单导入，断开即删。

---

## 已知限制

- `movie.douban.com` 详情页被反爬拦截（302→sec.douban.com），电影详情改用 search.douban.com 搜索结果。
- `music.douban.com` 无 suggest API，音乐封面依赖 Top250 索引和搜索。
- 豆瓣可能随时调整反爬策略，需要持续监控。
- 画像大小限制 512 KB，单榜单最多 1000 件作品；广场帖子仍限制最多 300 件。

---

## Agent 协作文档

面向多 agent 协同与接力，让每个 agent **只读取与任务相关的文件**（全仓约 41,251 行代码（不含测试）/ 697 条 commit，不应全量阅读）：

| 文件 | 作用 |
|------|------|
| [`AGENTS.md`](AGENTS.md) | **唯一入口**：项目一句话、五道门禁、分层阅读路由、八条硬规则、交付自检 |
| [`docs/agents/MAP.md`](docs/agents/MAP.md) | **任务 → 文件路由表**（核心）：按任务类型给出该读哪些文件 + 文档索引 + 反模式 |
| [`docs/agents/HANDOFF.md`](docs/agents/HANDOFF.md) | 接力协议：交接四件套、台账条目格式、上下文预算、冲突仲裁、验收清单 |
| [`docs/agents/CONVENTIONS.md`](docs/agents/CONVENTIONS.md) | 编码 / 提交 / 测试 / 文档同步 / 视觉改动流程约定 |
| [`docs/agents/PITFALLS.md`](docs/agents/PITFALLS.md) | 踩坑档案：平台 / 网络 / 数据 / 视觉四类 + 故障排查顺序 + 常见误判对照 |
| [`docs/agents/ROLES.md`](docs/agents/ROLES.md) | 五种角色的分工与最小上下文包 |
| [`docs/agents/TASK-LEDGER.md`](docs/agents/TASK-LEDGER.md) | 活的任务台账（进行中 / 待办 / 已归档），接力状态源 |

**记忆文档**（均为倒序，最新在最上面）：

| 文件 | 作用 |
|------|------|
| [`MEMORY.md`](MEMORY.md) | 项目长期记忆（git 追踪，跨 agent 共享）：身份、硬约束、协作约定、待办焦点 |
| `docs/memory/TIMELINE.md` | 全部 commit 按日倒序的演化时间线 |
| `docs/memory/DECISIONS.md` | ADR 风格关键决策与理由（推翻旧决策保留推理链） |
| `docs/memory/EPISODES.md` | 战役复盘 + 10 条跨战役通用教训 |

---

## 许可

私有项目。
