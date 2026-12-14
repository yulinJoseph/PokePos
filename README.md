# PokePos

宝可梦盒子定位工具。可双击项目根目录的 `PokePos.html` 打开离线版，也可通过 HTTP 服务访问 `dist`。网页版在 HTTPS 或 localhost 下首次加载并完成缓存后可离线刷新。手机需要可访问的站点地址，电脑上的 127.0.0.1 只供本机使用。

## 使用

- 默认按《朱／紫》地区图鉴排列，只给最终形态留格。每盒 5 行 6 列，从左到右、从上到下编号。点击格子查看图鉴号、进化链、盒子和行列。
- 输入中文名、拼音、首字母、英文名、属性或编号，例如「新叶喵」「pkq」「Eevee」「水 飞行」。属性筛选匹配最终形态。输入编号优先匹配所选图鉴，同时列出全国编号匹配项。输入初始形态可查看多个进化目标。按 / 聚焦，Enter 定位，方向键选结果或切盒，手机可左右滑动。
- 点击盒子名称跳转到指定盒子，或通过底部地区按钮切换。帕底亚、北上乡、蓝莓依次排布。每个地区的第一个有效位置从新盒开始，上一地区末尾的空格留空。默认各自从第 1、10、12 盒开始，共 395 个位置。
- 同一形态在不同地区重复出现时只占一个位置，按首次出现的图鉴排序。部分有单独地区归属的形态跟随其地区，例如帕底亚肯泰罗放在本篇，关都肯泰罗放在蓝莓。只计三份图鉴收录的物种，未编号的传送限定物种不在此模式内。
- 默认拆分显著性别差异、地区形态和其他主要形态。颜色装饰、花纹图案默认合并。设置会重新计算位置，只在本机保存版本与开关，不记录捕获进度。显著性别差异为人工名单，可在设置中查看。形态按手工归类，暂不覆盖全部特殊活动外观、临时战斗形态或异色。
- 可切换全国图鉴（#001–#1025）与初代关都图鉴（#001–#151）。初代关都使用当时的进化范围和属性，不拆分后世形态。

## 开发与验证

使用 Node.js 20.19+ 或 22.12+、Rust stable 和 wasm32-unknown-unknown。React、TypeScript 和 Vite 负责 H5。Rust 核心直接导出 WebAssembly 函数，无需 wasm-bindgen 或运行时服务器。

```powershell
npm.cmd ci
rustup target add wasm32-unknown-unknown
npm.cmd run dev
```

`npm.cmd run wasm` 会重新编译 Rust。下列命令在项目根目录执行，浏览器测试需另开一个终端并使用本机 Edge。

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4174
# 在另一终端运行
node tests/browser.mjs
```

- `core/lib.rs` 负责按图鉴范围筛选进化终点、排序、合并形态、计算跨地区盒子位置。
- `src/model.ts` 管理不同图鉴的数据范围、地区形态归属、搜索和坐标。初代范围与地区分支有单独规则。
- `src/main.tsx` 与 `src/style.css` 实现搜索、盒子、详情和设置。生产构建由 `scripts/offline.mjs` 生成缓存与单文件版。
- `public/catalog.json`、`public/sprites.webp` 和 `public/boxes.wasm` 随项目提供。常规开发无需下载图鉴。联网更新时运行 `./scripts/refresh.ps1`，再重新测试与构建。上游数据变化、形态名单或排序规则变动均可能改变坐标，更新前请核对。

## 数据与图标

名称、属性、进化和图鉴编号来自 [PokéAPI CSV](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv)，精灵图来自 [PokéAPI sprites](https://github.com/PokeAPI/sprites)。拼音通过 pinyin-pro 预生成，多音字可能有误。项目为非官方个人整理工具，宝可梦相关名称和图像归各自权利人所有。
