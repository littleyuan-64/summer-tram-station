# 夏日电车与向日葵车站 (Summer Tram Station)

Three.js + GSAP + Tailwind CSS 制作的日漫风 3D 海边车站微缩场景。

## 运行

```bash
npm install
npm start
```

然后打开终端里显示的本地地址。Three.js 与 GSAP 从 jsDelivr 加载，需要联网。

修改 `index.html` 里的 Tailwind 类名或 `css/input.css` 后，重新生成样式：

```bash
npm run css
```

## 结构

- `js/main.js`：渲染、时间预设、电车时刻、相机与面板
- `js/core.js`：赛璐璐材质、描边、几何批处理
- `js/sky.js`：天空、积雨云、彩虹、海面、风车
- `js/island.js`：地形、铁轨、植物
- `js/station.js`：站台、候车亭、贩卖机、电线、自行车
- `js/tram.js`：电车
- `js/fx.js`：花瓣、萤火虫、光束、雨丝、水洼
- `js/audio.js`：合成音效

快捷键：`T` 叫车，`1` 到 `5` 切换视角。
