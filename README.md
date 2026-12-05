# 北岭

> 480×270 像素风叙事游戏。围城三十天，一间办公室里的口径决定。

你是城防委员会的文职主席。每天接电话、看报纸和军情图、分配物资，决定哪些坏消息告诉民众。
城可以活，但活法叫投降。

![序幕](evidence/text-crisp-intro-1920.png)

![D-29 配给](evidence/day29-3-ration.png)

## 当前状态

**原型可玩，不是完整游戏。**

已经能玩：

- **序幕**：12 段镜头、8 张 AI 静帧，配程序化推镜、雪、蒸汽、探照灯、行军纵队、胶片颗粒和暗角；两名士兵用口语对话讲背景，字幕逐字出现并发出不同音高的短哔声。
- **D-30**：点击接电话、听完 9 句军线、在三张头版里做第一次选择。
- **D-29**：看军情图，签配给令，决定煤先给医院、守军还是工人。

还没实现：

- D-28 到 D-0 的日循环与 30 天剧情树
- 存档/读档、谈判、间章、多结局结算
- **运行时 AI**（见下文“AI 使用情况”）
- 移动端/触屏输入

## 运行

需要 **Node.js 22 或更新版本**。运行时零依赖，不需要 `npm install`。

```bash
node tools/serve.mjs
```

打开 <http://127.0.0.1:5173/>。

也可以用：

```bash
npm start
```

> ES Module 不能从 `file://` 加载，必须通过本地服务器打开。

### 调试参数

| 参数 | 作用 |
|---|---|
| `?skipIntro=1` | 跳过序幕，直接从 D-30 的电话开始 |
| `?intro=procedural` | 用旧版程序化序幕，不加载 AI 静帧 |

## 操作

- **点击 / 空格**：推进对话、开始游戏
- **鼠标悬停 + 点击**，或 **1 / 2 / 3**：定头版、签配给令
- 目前只支持鼠标，不支持触屏

## 字体

Canvas 2D 的 `fillText` 在 Chrome 里始终带灰度抗锯齿；`textRendering`、`filter: contrast()` 都试过，边缘仍是 7 级 alpha，放大后就会糊。所以游戏文字不走原生 `fillText`：

- [tools/build-font-atlas.py](tools/build-font-atlas.py) 扫描 `src/**/*.js` 里出现过的字，用 FreeType 的 1-bit 光栅器在 12px / 8px 原生尺寸上烘成位图图集（PNG + JSON 度量）。
- [src/ui/BitmapText.js](src/ui/BitmapText.js) 启动时加载图集，接管 480×270 画布的 `fillText` / `measureText`，逐字 `drawImage`，再由 `PixelScreen` 整数倍放大。12/24px 用 12px 图集 1x/2x，8/16px 用 8px 图集 1x/2x。
- 新增台词后重跑 `python tools/build-font-atlas.py`。图集里没有的字会显示 `□`，并出现在 `window.__bitmapText.missing()`。

```bash
python tools/build-font-atlas.py
```

依赖：Pillow、fonttools、brotli（Anaconda 环境已带）。

## 目录

```text
index.html              入口
src/
  main.js               启动、场景栈、URL 调试参数
  scene/                序幕、D-30 开局、军情图、D-29 办公室
  data/introDialogue.js 序幕台词唯一来源
  render/               480×270 画布与整数倍呈现
  ui/                   字幕、头版、决策单
  art/                  办公室/地图/序幕运动等程序化美术
  audio/                滴滴声与音效
assets/
  cinematic/            AI 原图与像素化后的静帧
  fonts/                Fusion Pixel 字体、1-bit 位图图集与 OFL 许可证
  voice/                已弃用的语音实验产物（运行时不用）
tools/
  serve.mjs             零依赖本地静态服务器
  drive-*.mjs           无头 Chrome 端到端测试
  verify-motion.mjs     逐镜头运动像素差分检查
  gen-cinematic.ps1     序幕静帧生成提示词/脚本
  pixelate-cinematic.py 离线像素化
  build-font-atlas.py   扫描台词、烘 1-bit 字体图集
evidence/               测试截图与试听记录
STORY.md                30 天剧情圣经与剧情树设计
ONBOARDING.md           新手引导与叙事传达设计
```

## 测试

测试需要先启动本地服务器，并安装 Chrome。每个测试会自己拉起无头 Chrome，通过 CDP 发送真实鼠标/键盘事件，把截图写进 `evidence/`，最后断言 `window.__errors` 为空。

```bash
# 终端 1
node tools/serve.mjs

# 终端 2
node tools/drive-intro.mjs       # 旧版程序化序幕
node tools/drive-cinematic.mjs   # 12 段电影序幕、字幕、跳过（约 3 分钟）
node tools/drive-opening.mjs     # D-30 电话 → 头版 → 标题
node tools/drive-day29.mjs       # D-29 军情图 → 配给 → 煤 → 日终
node tools/verify-motion.mjs     # 每个镜头的运动像素差分
```

Chrome 默认路径是 Windows 的 `C:\Program Files\Google\Chrome\Application\chrome.exe`，其他平台用环境变量覆盖：

```bash
CHROME_PATH=/path/to/chrome node tools/drive-opening.mjs
```

## AI 使用情况

这个项目参加的是 AIGC 赛道，但需要把“已经用了 AI”和“计划用 AI”分开说：

**已经使用（离线）**

- 序幕静帧用 Pollinations（Flux）生成，再由 `tools/pixelate-cinematic.py` 离线像素化成 480×270、32 色。
- 生成提示词和 seed 保存在 `tools/gen-cinematic.ps1`，可以复现。
- 运行游戏时**不调用任何模型**，也不发网络请求。

**计划中（尚未实现）**

- 服务端根据玩家前几天的选择，**提前**生成敌军动向、特殊事件和局面变量，避免玩家操作时实时等待。
- 浏览器只拿生成结果，不接触模型密钥。
- 密钥只放服务端 `.env` 或环境变量；`.env*` 已加入 `.gitignore`，仓库里没有任何 key。

## 协作约定

- 不提交 `.env`、任何密钥、`tools/tts/hf/`（约 1.16 GB 模型缓存）。
- 新功能开分支或 PR，不要直接改 `main`。
- 改动玩法/剧情前先看 `STORY.md` 和 `ONBOARDING.md`。
- 交活前跑对应的 `drive-*.mjs`，把真实输出贴出来；没有运行证据不算完成。

## 许可与致谢

- **代码**：MIT，见 [LICENSE](LICENSE)。
- **字体与位图图集**：Fusion Pixel Font，SIL Open Font License 1.1；`assets/fonts/fusion-*-atlas.*` 由该字体生成，同样按 OFL-1.1 使用。许可证见 [assets/fonts/OFL-FusionPixel.txt](assets/fonts/OFL-FusionPixel.txt)。
- **序幕静帧**：由 Pollinations（Flux）生成本项目素材，经离线像素化处理。
- **语音实验**：`assets/voice/` 是早期 ChatTTS/Edge TTS 试验产物；当前运行时已改为 `TextBlip` 合成滴滴声，不再加载这些文件。
