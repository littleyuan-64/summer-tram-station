# 日漫风 3D 微缩场景

Three.js + GSAP + Tailwind CSS 制作，本仓库有两个场景：

| 场景 | 位置 | 本地地址 |
| --- | --- | --- |
| 夏日电车与向日葵车站 (Summer Tram Station) | 根目录 | `/` |
| 夏夜祭典与萤火虫神社 (Summer Shrine Festival) | `shrine-festival/` | `/shrine-festival/` |

## 运行

```bash
npm install
npm start
```

然后打开终端里显示的本地地址，神社场景在地址后加 `/shrine-festival/`。Three.js 与 GSAP 从 jsDelivr 加载，需要联网。

修改 `index.html` 里的 Tailwind 类名或 `css/input.css` 后，重新生成样式：

```bash
npm run css          # 电车场景
npm run css:shrine   # 神社场景
```

## 夏日电车与向日葵车站

- `js/main.js`：渲染、时间预设、电车时刻、相机与面板
- `js/core.js`：赛璐璐材质、描边、几何批处理
- `js/sky.js`：天空、积雨云、彩虹、海面、风车
- `js/island.js`：地形、铁轨、植物
- `js/station.js`：站台、候车亭、贩卖机、电线、自行车
- `js/tram.js`：电车
- `js/fx.js`：花瓣、萤火虫、光束、雨丝、水洼
- `js/audio.js`：合成音效

快捷键：`T` 叫车，`1` 到 `5` 切换视角。

## 夏夜祭典与萤火虫神社

- `js/main.js`：渲染、三种时刻、相机、点击互动与面板
- `js/core.js`：赛璐璐材质、描边、着色器防 NaN 函数、灯火光照图
- `js/sky.js`：星空、银河、月亮、远山、云海
- `js/island.js`：浮岛地形、溪流与瀑布、御神木、竹林、花草
- `js/shrine.js`：鸟居、石阶、提灯、本殿、手水舍、木桥、摊位、绘马、幡旗
- `js/fx.js`：萤火虫、孔明灯、飘落微光、烟花、晨雾
- `js/audio.js`：合成音效

快捷键：`F` 放一枚烟花，`1` 到 `5` 切换视角。
