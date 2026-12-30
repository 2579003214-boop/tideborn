# 潮生　镜头与数据说明

## 一滴光的旅程

开场把海藏在黑里，让观众先找到月亮。月弧缺了一角，一点琥珀色的光从缺口脱落。摄影机追到水珠旁，在碰到海面的前一刻慢下来。水冠卷起、下陷，再把视线送进气泡环。往深处去，水母的伞、银鱼聚成的旋涡和鲸眼依次接住这个圆。

鲸第一次睁眼时，画面只容得下一小块皮肤。要等光沿沟纹传到胸鳍，观众才能看清它的尺度。上浮时，摄影机从同行变成仰望。跃过海面的瞬间，近处的水花比远处的岛屿走得快，天色也由冷蓝转向金色。日环留在鲸的背后。

最后一次摆尾持续得比鲸的身体更久。先离开的是尾部的金纹，随后是胸鳍。鸟群在空中多保留一拍鲸的轮廓，镜头才跟着一只燕鸥飞回海面。水珠里还看得见整头鲸。到第二次落水，镜头留在水上，听完最后一圈涟漪。

## 从哪里改一个镜头

以秒为单位从 `src/shots/timeline.js` 找到镜头，再看该段的摄影机、照明和姿态曲线。工程调试页可以直接定位到指定秒数，放映版按镜头顺序连续播放。修改机位后先对照前后两个切点，再看角色被画框裁到哪里。灯光与景深应放在最后调。

| 片中秒数 | 位置与约束 |
| --- | --- |
| 14.163 → 18.350 | `dewdrop.js` 与 `impact.js` 共享触水点。水冠用完整的卷边剖面，能看到向下翻的部分。摄影机穿入水柱时，两侧介质共用一个时钟。 |
| 44.360 附近 | `awakening.js` 把视线交给 `song.js`。检查眼睑压住角膜时，眼中的亮点能否随遮挡消失。 |
| 78.250 | `flight.js` 的 `physicalTime` 把片中时间换算为鲸跃的局部物理时间。调慢摄影时，鲸和飞溅水滴需要同时减速。 |
| 94.850 → 95.550 | `release.js`、`creatures/hatching.glsl` 和 `creatures/ascension.js` 一起控制鲸身的余光与鸟群。检查头部与肩部之间的金线，避免提前出现整齐的截面。 |
| 104.313 → 107.2688 | `homeward.js` 驱动掠水姿势。`residue.js` 在 105.742 秒开始滑落，105.811 秒断开液桥，107.2688 秒回到水面。末滴的倒影和折射共用变形后的水面。 |

鲸的静止长度是 16 米，朝向 +X，+Y 向上。脊线划为 80 段，两侧胸鳍各 24 段，两侧尾叶各 12 段。若改变 `creatures/anatomy.js` 的外形，应一起检查肩根、尾柄、眼睑、破浪时的碰撞体和群鸟出发点。只改摄影机时可以沿用原有模拟数据。

## 放映文件里存了什么

`src/assets/` 的每项都有 `.bin` 后缀。下面的程序路径相对 `sim/`，另标目录的除外。大体积流体缓存只用于制作。工程包已经包含全部放映数据，改镜头、测试与打包都可以跳过模拟。

| 数据名 | 内容 | 生成或整理程序 |
| --- | --- | --- |
| `rim`、`hush`、`echo` | 两次触水的液面截线、界面距离和末段余波 | `capillary/pool.cpp`、`cut.py`、`echo.py` |
| `vortex` | 进入水中的气泡轨迹 | `entrain/wake.cpp`、`cluster.py` |
| `fans`、`settlement` | 珊瑚扇枝与生长位置 | `coral/fan.py`、`scatter.mjs` |
| `lumen` | 水母伞面各处第一次接到光的时间 | 工程根目录的 `tools/conduction.mjs` |
| `current` | 银鱼群体的运动 | `shoal/current.cpp`、`encode.py` |
| `currentLines`、`escort` | 鲸鳍尾流和伴游鱼群 | `stream/shed.cpp`、`encode.py`、`escort.cpp`、`filmfish.py` |
| `rise`、`showers` | 连通海面与分离水花 | `breach/collider.mjs`、`breach.cpp`、`tidefield.py`、`spindrift.py` |
| `whisk` | 翼尖与水面相交处的窄带距离场 | `breach/quill.mjs`、`breach.cpp`、`whisk.py` |
| `skerries` | 海面远处的岛礁 | `stone/islands.cpp`、`pack.py` |
| `flight` | 从鲸身飞出的 1048 只燕鸥的位置和个体参数 | `flight/`，见下文 |
| `waterContent`、`vacancy`、`drift` | 云层含水量、到云体的安全步长与湍流 | `volume/sky.cpp`、`forecast.py`、`clearance.py`、`turbulence.cpp` |
| `rank` | 可平铺的采样顺序 | `materials/dither.py` |
| `audio` | 解码后正好 116 秒的立体声混音 | 工程根目录的 `audio/`，素材说明见 [放映指南](../README.md) |

## 重算一次鸟群

在装好依赖的 `studio` 目录下运行。以下是本机用 GCC 和 OpenMP 核对过的 Windows 命令，结果写进独立目录。先关闭浮点快速近似，避免长时间迭代后改变鸟群间距。

~~~powershell
node --import ./tools/geometry-hook.mjs sim/flight/flock.mjs 1048 qa/tmp/reflight
node sim/flight/spacing.mjs qa/tmp/reflight
g++ -std=c++20 -O3 -march=native -fopenmp sim/flight/separate.cpp -o qa/tmp/reflight/separate.exe
./qa/tmp/reflight/separate.exe qa/tmp/reflight/targets.f32 qa/tmp/reflight/air.f32 139 4 0 qa/tmp/reflight/spacings.f32
node sim/flight/encode.mjs qa/tmp/reflight/air.f32 qa/tmp/reflight/flight.bin
Get-FileHash -LiteralPath qa/tmp/reflight/flight.bin,src/assets/flight.bin
~~~

先为每只鸟求出 451 个位置，再用 `spacing.csv` 里的 35 对编号细调间距。编码后每只保留 226 个位置，采样率 30 Hz，单轴量化误差最大 0.782 毫米。播放时身体朝向、翼尖和尾羽仍随时间计算。若改动个体数或重新排序，应重新检查编号及左右翼的空间距离。不同编译器和处理器可能产生细微数值差异。

## 读懂实测表

[实测目录](../qa/measurements/) 的七份表以各自的模拟时间记数。`elapsed` 是求解程序累计耗时。部分求解同时进行，不能相加工时。`steps` 或 `step` 是积分步数，和播放器的刷新率无关。

- `impact.csv` 和 `return.csv` 各有 252、255 个时刻。每个初始半径分别划为 51、48 格。`impact-section.csv` 和 `return-section.csv` 记录可追踪的 248 和 250 条剖面，每条重新采样为 769 个结点。
- `breach.csv` 对应 312 × 192 × 240 的网格和 28,753,920 个流体标记。由局部时间 −0.425 推进到 3.69，积分 1764 步，记录 223 次。海面与离水的粒子在同一坐标系内。
- `quill.csv` 对应 752 × 80 × 88 的局部网格和 10,588,160 个流体标记。以外侧三根初级飞羽上的 94 个椭球作为移动边界。距离单位为 0.02 米，局部时间为（片中秒数 − 104.313）× 3.8。积分 1418 步，记录 215 次。
- `weather.csv` 保留十个阶段的云层统计。使用第 3 号样本，局部时间 122，云盖率约 40.5%。改变云层后应重算 `vacancy`，以免光线跨过细小的云边。
