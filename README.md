# 北岭

> 480×270 像素风叙事游戏。坏消息该不该马上公布？推演一座城市的 30 天。

你是北岭城防委员会的文职主席。围城第十七天，电话、报纸、军情图和配给表一起压到桌上。
公布真相会乱，隐瞒消息会烂；每一条路都有代价，没有一条明显更好。

游戏包含 **14 个可玩日**（围城第 17–30 天，30 天战局的最后两周）、**4 条路线**、**7 个结局**。

![主页](evidence/title-menu.png)

![案头](evidence/desk-six-props.png)

![结局](evidence/act3-ending-truth.png)

## 运行

运行时零依赖，不需要 `npm install`。

需要 **Node.js 22 或更新版本**（只用来起本地静态服务器），以及任意现代浏览器。

```bash
node tools/serve.mjs
```

打开 <http://127.0.0.1:5173/>。

也可以用：

```bash
npm start
```

> ES Module 不能从 `file://` 加载，必须通过本地服务器打开。

### 操作

- **鼠标**：点击菜单、案头上的电话/报纸/情报夹/城图/配给账/沙盘、帽子、文件、决策纸片
- **方向键 / W S**：菜单与设置
- **Enter / 空格**：确认、推进对白
- **Esc**：返回、跳过序幕中的电影段落
- **数字键 1 / 2 / 3 / 4**：直接选择决策项
- 主页设置可调 **主音量 / 音乐 / 音效 / 静音**，音乐默认 100%，可随时调小；设置保存在浏览器本地

### 调试参数

| 参数 | 作用 |
|---|---|
| `?skipIntro=1` | 跳过主页和序幕，直接从第 1 天办公室开始 |
| `?devDay=2..14` | 用测试夹具直接进入指定游戏日 |
| `?desk=0` | 关闭全屏案头，回退到自动晨报/情报夹/城图流程 |
| `?desk=1` | 强制进入全屏案头（含 `devDay` 夹具） |
| `?route=hold\|autonomy\|evac\|truth` | 配合 `devDay` 选第 11 天路线 |
| `?scenario=mutiny\|east\|silence` | 配合 `devDay=14` 进入特殊结局夹具 |
| `?intro=procedural` | 用旧版程序化序幕，不加载 AI 静帧 |
| `?noMenu=1` | 跳过主页，直接进序幕（序幕专项测试用） |
| `?supply=0` | 关闭桌面城图，回退到旧的配给令/煤卡（回归测试用） |

## 内容

- **第 1–8 天**：办公室日循环。晨报、情报夹、桌面城图物资分配、印刷间、关键事件与次日回响。
- **全屏案头**：第 2–8 天早上不再自动弹窗。电话、晨报、城图、情报夹、配给账、沙盘六件实体道具摊在桌上；读完三件必需项，电话才响。第 3 天读完必需项后由沙盘直接进防守。
- **第 9–14 天**：独立第三幕。旧报档案、医院、路线选择、最后动作、最后一夜、最后头版。
- **桌面城图**：每天晨间摊开北岭城图，点医院/街道/前线/城邦看当地处境，再按 `粮/煤/弹` 份数分配。四个地区的最低需求正好等于当天满额，多给一处就必然少给另一处；分配史会累计影响信任、秩序、阵营、哗变风险与最终结局。
- **四条路线**：守城、自治停火、撤城、公开真相。
- **七个结局**：哗变、头版、城下之盟、空城、守住、东缘、沉默；每个结局有独立静帧和一套“北岭”大字。
- **主题账本**：夜间“账”行记录当天是公布、隐瞒还是折中；结局统计公布/隐瞒/折中次数。账本只读，不参与路线和结局判定。
- **情报与回响**：每天的军情、密电、物资、民心、友军状态；前一天的秘密会改变后一天谁知道了什么。

## 目录

```text
index.html                  入口
styles.css                  页面样式
src/
  main.js                   启动、主页、场景栈、URL 调试参数
  scene/                    主页、序幕、Opening、Map、Day、Act3
  game/                     GameState、公开账本、设置持久化
  data/                     剧情、情报、晨报、第三幕数据
  ui/                       字幕、决策单、情报夹、报纸、结局屏
  art/                      程序化美术、电影静帧、位图字体运行时
  audio/                    TextBlip 合成音、Sfx 音效与音乐总线
assets/
  cinematic/                AI 原图、像素化静帧
  fonts/                    Fusion Pixel 字体、1-bit 位图图集、OFL 许可证
  audio/                    背景音乐
tools/
  serve.mjs                 零依赖本地静态服务器
  drive-*.mjs               无头 Chrome 端到端测试
  test-*.mjs / check-*.mjs  状态、数值、内容、图片检查
  gen-*.py / *.ps1          离线生成与像素化脚本
  build-font-atlas.py       扫描源码用字，烘 1-bit 字体图集
evidence/                   测试截图与视觉验收记录
STORY.md                    剧情圣经
ONBOARDING.md               新手引导与叙事传达设计
```

## 测试

测试需要先启动本地服务器，并安装 Chrome。每个驱动会自己拉起无头 Chrome，通过 CDP 发送真实鼠标/键盘事件，把截图写进 `evidence/`，并断言运行时错误、缺字和原生字体回退为空。

```bash
# 终端 1
node tools/serve.mjs

# 终端 2
node tools/check-font-sizes.mjs      # 字体字号是否都走位图整数倍
node tools/validate-content.mjs      # 内容与图片注册是否完整
node tools/check-act2-images.mjs     # 静帧尺寸与 32 色上限
node tools/test-act2-effects.mjs     # 第 1–14 天数值
node tools/test-public-ledger.mjs    # 公布/隐瞒账本
node tools/test-supplies.mjs         # 物资分配数值与结局分叉
node tools/test-act3-endings.mjs     # 7 个结局状态层
node tools/drive-title.mjs           # 主页、设置、音量持久化
node tools/drive-supply.mjs          # 桌面城图、地区说明、分配、签发回执
node tools/drive-desk.mjs            # 全屏案头：六件道具、必需项、电话进日循环
node tools/drive-desk-early.mjs      # 第 2 天四件、第 3 天沙盘进防守
node tools/drive-act3-all.mjs        # 第 9–14 天、4 路线、7 结局（较慢）
```

Chrome 默认路径是 Windows 的 `C:\Program Files\Google\Chrome\Application\chrome.exe`，其他平台用环境变量覆盖：

```bash
CHROME_PATH=/path/to/chrome node tools/drive-title.mjs
```

## 字体

Canvas 2D 的 `fillText` 在 Chrome 里始终带灰度抗锯齿，放大后会糊。游戏文字全部走离线 1-bit 位图图集：

- [tools/build-font-atlas.py](tools/build-font-atlas.py) 扫描 `src/**/*.js` 里出现过的字，用 FreeType 的 1-bit 光栅器在 12px / 8px 原生尺寸烘成 PNG + JSON。
- [src/ui/BitmapText.js](src/ui/BitmapText.js) 接管 480×270 画布的 `fillText` / `measureText`，逐字 `drawImage`，再由 `PixelScreen` 整数倍放大。
- 支持字号：8/12/16/24/32/36/48/60/72px；其他字号会退回原生 `fillText`，被 `check-font-sizes.mjs` 和运行时 `fallbackFonts` 拦截。
- 新增台词后重跑 `python tools/build-font-atlas.py`。图集缺字会显示 `□`，并出现在 `window.__bitmapText.missing()`。

```bash
python tools/build-font-atlas.py
```

依赖：Pillow、fonttools、brotli（Anaconda 环境已带）。

## AI 使用情况

**已经使用（离线）**

- 序幕、每日后果、主页与七个结局的静帧由 Pollinations（Flux）生成，再由 `tools/pixelate-consequences.py` 等脚本离线像素化成 480×270、≤32 色。
- 生成提示词和 seed 保存在 `tools/gen-*.py`，可以复现。
- **运行游戏时不调用任何模型，也不发网络请求。**

**计划中（尚未实现）**

- 服务端根据玩家前几天的选择提前生成敌军动向和特殊事件。
- 浏览器只拿生成结果，不接触模型密钥；密钥只放服务端 `.env` 或环境变量。

## 许可与鸣谢

- **代码**：MIT，见 [LICENSE](LICENSE)。
- **音乐支持**：感谢我的队友——李同学给予我的音乐艺术支持和珍贵修改意见。
- **字体与位图图集**：Fusion Pixel Font，SIL Open Font License 1.1；图集由该字体生成，同样按 OFL-1.1 使用。许可证见 [assets/fonts/OFL-FusionPixel.txt](assets/fonts/OFL-FusionPixel.txt)。
- **静帧素材**：由 Pollinations（Flux）生成本项目素材，经离线像素化处理。
