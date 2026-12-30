# 潮生 · TIDEBORN

[![一滴月光落向鲸背。用片中的鲸骨骼、身体曲面和题字生成的《潮生》封面。](art/cover.svg)](https://2579003214-boop.github.io/tideborn/)

[**在线放映**](https://2579003214-boop.github.io/tideborn/)　·　[下载离线 HTML](https://github.com/2579003214-boop/tideborn/releases/latest/download/Tideborn.html)　·　[最新源码 ZIP](https://github.com/2579003214-boop/tideborn/archive/refs/heads/main.zip)　·　[声音素材包](https://github.com/2579003214-boop/tideborn/releases/latest/download/Tideborn-audio-sources.zip)

一滴月光坠进海里，唤醒一头鲸。鲸跃出水面，身上的金色光纹化成 1,048 只燕鸥。

**1 分 56 秒 · 无对白 · 2.32∶1 · 48 kHz 立体声**

《潮生》是一部在浏览器里实时绘制的动画短片。鲸的骨骼、鱼群、海浪与云层都由程序驱动。在线版与离线版使用相同的程序和素材，没有嵌入视频或图片序列。

## 观看

用桌面版 Chrome 或 Edge 打开[在线版](https://2579003214-boop.github.io/tideborn/)，看到鲸和片名后点击「播放」。第一次打开会分批下载约 22.1 MB 的素材和一个放映程序。网络中断时请保留页面，点击「继续加载」可复用已经下载的部分。看到「正在编译着色器」时，素材已经就绪，浏览器正在准备画面。

如果 GitHub Pages 传输中断，放映页会尝试从同一仓库的 GitHub Raw 地址补齐缺少的数据，并验证内容一致。想离线观看，可把 [Tideborn.html](https://github.com/2579003214-boop/tideborn/releases/latest/download/Tideborn.html) 保存到电脑。这个约 30.5 MB 的单文件内含程序、混音和全部模拟数据，下载后双击打开即可。

需要启用硬件加速并支持 WebGL 2 和浮点颜色缓冲。在线版可以在开播前点击右下角的「自动」，选择「精细」以使用最高画质。如果画面卡顿，可以把画质调到「流畅」。

| 空格 / K | F | M | ↑ / ↓ | H |
| :---: | :---: | :---: | :---: | :---: |
| 播放或暂停 | 全屏 | 静音 | 调节音量 | 隐藏或显示控制栏 |

## 从哪里读起

| 想了解的画面 | 入口 |
| --- | --- |
| 月光怎样从水滴传到鲸眼 | [镜头设计与数据来源](studio/research/making.md) · [剪辑时间线](studio/src/shots/timeline.js) |
| 16 米长的鲸怎样游动 | [身体曲面](studio/src/creatures/anatomy.js) · [骨骼与姿态](studio/src/creatures/skeleton.js) |
| 鲸跃出海时怎样带起水花 | [流体模拟](studio/sim/breach/) · [出水镜头](studio/src/shots/breach.js) |
| 金纹怎样变成鸟群 | [群飞模拟](studio/sim/flight/) · [变形与飞行](studio/src/creatures/ascension.js) |
| 怎样把整部短片装进一个文件 | [每帧的绘制流程](studio/src/core/film.js) · [离线打包](studio/tools/build.mjs) |

[工程指南](studio/README.md) 包含完整分镜索引、逐镜查看方法和混音说明。[制作日志](studio/qa/production.md) 记录了调试与放映测试。

## 本地构建

准备 Node.js 24 和 npm。仓库已经包含放映所需的全部 20 份数据，直接打包即可，无需重算模拟或下载单独的 WAV。

```sh
git clone https://github.com/2579003214-boop/tideborn.git
cd tideborn/studio
npm ci
npm test
npm run build
npm run verify
```

生成的 `潮生.html` 位于仓库根目录。想调整镜头时，在 `studio` 内运行 `npm run watch`，打开 `http://127.0.0.1:49612/?t=88.96&w=1600` 即可从鲸跃镜头开始查看。定位和逐镜检查只在开发工具里提供。

仓库封面也由程序绘制。[封面脚本](art/cover.mjs) 沿鲸的身体和胸鳍采样曲线，再用片头的相机和题字生成 SVG。安装依赖后，在仓库根目录运行 `node --import ./studio/tools/geometry-hook.mjs art/cover.mjs` 即可重建。

### 在线版

如需自行托管，安装上面的依赖后在仓库根目录执行以下命令。

```sh
node web/build.mjs
node --test web/transfer.test.mjs
```

[在线打包脚本](web/build.mjs) 将文件写入 `.pages/`，部署时使用其中 `.build.json` 的 `files` 列表，保留相对目录结构。使用 HTTPS 或本机 localhost 访问。每一块数据都经 SHA-256 校验，浏览器允许时会缓存已校验的部分。下载和准备画面的提示只在加载时出现。

## 重新混音

想单独使用配乐和音效，可将 [7 段 WAV](https://github.com/2579003214-boop/tideborn/releases/latest/download/Tideborn-audio-sources.zip) 解压到 `studio/`。素材包包含成片使用的 43.2 秒器乐录音，以及水面、水滴、潜入、鲸鸣、破浪和气流声。请在工程副本中按包内的 `AUDIO-README.txt` 操作，母带脚本会替换原混音。

## 开源与署名

项目由 [2579003214-boop](https://github.com/2579003214-boop) 发布，使用 OpenAI Codex 辅助开发。器乐和音效由 OpenAI Sound 生成，经过剪辑、编排与混音。

代码和技术文档采用 [MIT](LICENSE)。影片、原创视觉素材、模拟数据、配乐与音效采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.zh-hans)，欢迎署名转载、改编和商用。使用时请参阅[授权范围与署名示例](ATTRIBUTION.md)。第三方依赖沿用各自许可。

---

**TIDEBORN** is a 116-second, dialogue-free short film drawn in real time with WebGL 2 and Three.js. [Watch online](https://2579003214-boop.github.io/tideborn/) or [save the standalone HTML](https://github.com/2579003214-boop/tideborn/releases/latest/download/Tideborn.html) to watch offline. The [source](studio/) is MIT-licensed and the [original creative assets](ATTRIBUTION.md) are available under CC BY 4.0.
