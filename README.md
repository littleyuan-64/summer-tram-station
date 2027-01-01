# 口袋里的小岛：日漫风 3D 微缩场景

Three.js + GSAP + Tailwind CSS 制作，本仓库有十八个场景，从主页（根目录）点图片进入，场景里的按钮可以回主页或互相跳转：

| 场景 | 位置 | 本地地址 |
| --- | --- | --- |
| 夏日电车与向日葵车站 (Summer Tram Station) | `tram-station/` | `/tram-station/` |
| 夏夜祭典与萤火虫神社 (Summer Shrine Festival) | `shrine-festival/` | `/shrine-festival/` |
| 雨后放晴的日式杂货铺与路口 (After the Rain: Corner Shop) | `corner-shop/` | `/corner-shop/` |
| 海风与冬日暖阳的沿海列车 (Winter Sea & Coastal Train) | `winter-coast/` | `/winter-coast/` |
| 樱花飞舞的坡道与小镇书屋 (Cherry Blossom Slope & Bookstore) | `sakura-slope/` | `/sakura-slope/` |
| 海风悬崖上的红顶面包房与灯塔 (Cliffside Bakery & Lighthouse) | `cliff-bakery/` | `/cliff-bakery/` |
| 森林树屋与发光蘑菇溪谷 (Forest Treehouse & Creek) | `forest-treehouse/` | `/forest-treehouse/` |
| 红叶露天温泉与木质旅馆 (Autumn Onsen & Maple Courtyard) | `autumn-onsen/` | `/autumn-onsen/` |
| 向阳花房与猫的午后咖啡角 (Sunny Conservatory & Cat Cafe) | `sunny-conservatory/` | `/sunny-conservatory/` |
| 深海暴风雨中的航母甲板 (Stormy Carrier Flight Deck) | `carrier-deck/` | `/carrier-deck/` |
| 微缩轨道空间站与蓝星日出 (Orbital Space Station & Sunrise) | `orbital-station/` | `/orbital-station/` |
| 玻璃穹顶深海观测站与珊瑚礁 (Deep Sea Research Dome) | `deep-sea-dome/` | `/deep-sea-dome/` |
| 地下深井生态温室与环形电梯 (Subterranean Bio-Dome Silo) | `bio-silo/` | `/bio-silo/` |
| 荒漠午夜霓虹加油站与星空 (Retro Desert Gas Station & Milky Way) | `desert-gas/` | `/desert-gas/` |
| 火山熔岩裂谷与冰川温泉交界 (Volcanic Rift & Glacial Spring) | `lava-spring/` | `/lava-spring/` |
| 被森林吞没的巨型废弃机甲 (Overgrown Mech Relic) | `mech-relic/` | `/mech-relic/` |
| 漂浮在星云里的炼金术士书房与星象仪 (Floating Alchemist Observatory) | `alchemist-observatory/` | `/alchemist-observatory/` |
| 微缩体素海岛沙盘 (Voxel Island Diorama) | `voxel-island/` | `/voxel-island/` |

## 运行

```bash
npm install
npm start
```

然后打开终端里显示的本地地址，就是主页。Three.js 与 GSAP 从 jsDelivr 加载，需要联网。

修改 `index.html` 里的 Tailwind 类名或 `css/input.css` 后，重新生成样式（`npm run css` 一次生成全部）：

```bash
npm run css:home     # 主页
npm run css:tram     # 电车场景
npm run css:shrine   # 神社场景
npm run css:shop     # 杂货铺场景
npm run css:coast    # 冬日海岸场景
npm run css:sakura   # 樱花坡道场景
npm run css:cliff    # 悬崖面包房场景
npm run css:forest   # 森林树屋场景
npm run css:onsen    # 红叶温泉场景
npm run css:sunny    # 向阳花房场景
npm run css:deck     # 航母甲板场景
npm run css:orbit    # 轨道空间站场景
npm run css:dome     # 深海观测站场景
npm run css:silo     # 地下深井场景
npm run css:gas      # 荒漠加油站场景
npm run css:rift     # 熔岩裂谷与冰川温泉场景
npm run css:mech     # 丛林机甲场景
npm run css:alch     # 炼金术士书房场景
npm run css:voxel    # 体素海岛沙盘
```

## 主页

- `index.html`、`css/`：主页
- `shots/`：十八个场景的截图，`shots/small/` 是主页用的小图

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

## 雨后放晴的日式杂货铺与路口

- `js/main.js`：渲染、三种天气、相机、点击互动与面板
- `js/core.js`：赛璐璐材质、湿润高光、描边、着色器防 NaN 函数
- `js/sky.js`：蓝天、积雨云、彩虹、云海
- `js/world.js`：浮岛路口、湿地与水洼倒影、绣球花与大树、午后树影
- `js/shop.js`：杂货铺、瓦顶、雨棚、海报、风铃、扭蛋机、小花猫
- `js/street.js`：红绿灯、电线杆与电线、转角镜、单车、邮筒
- `js/fx.js`：雨丝、檐滴、丁达尔光束、雨后光斑、火花
- `js/audio.js`：合成雨声、风铃、猫叫、扭蛋音效

点击扭蛋机、猫咪、风铃、红绿灯、冰柜等会有回应。快捷键：`1` 到 `4` 切换视角。

## 海风与冬日暖阳的沿海列车

- `js/main.js`：渲染、三种光影时间、列车时刻、相机、点击互动与面板
- `js/core.js`：赛璐璐材质、描边、着色器防 NaN 函数、灯光光晕
- `js/track.js`：轨道曲线、岛屿轮廓、隧道山高度
- `js/sea.js`：冬日天空、富士山与远岛、海面着色器
- `js/coast.js`：地面、隧道、海堤与消波块、铁轨、松树、山茶、沿海草丛
- `js/crossing.js`：踏切、长椅、邮筒、踏板摩托、围栏、路灯、架线
- `js/train.js`：两节编组电车（红白、蓝白两种涂装）
- `js/fx.js`：海鸥、海雾、浪花、微光
- `js/audio.js`：合成海浪、警报、鸣笛与轨道声

点击警报机、长椅、邮筒、摩托、路灯会有回应。快捷键：`T` 触发踏切警报，`1` 到 `4` 切换视角。

## 樱花飞舞的坡道与小镇书屋

- `js/main.js`：渲染、三种光影时间、相机、翻书、点击互动与面板
- `js/core.js`：赛璐璐材质（含花瓣透光）、描边、着色器防 NaN 函数、灯光光晕
- `js/path.js`：坡道曲线、浮岛轮廓、地面高度
- `js/terrain.js`：坡道路面、石阶与扶手、青苔石墙、草地花丛
- `js/trees.js`：樱花树、树荫下的光斑
- `js/bookshop.js`、`js/books.js`：两层木造书屋、门口书架与五本小书
- `js/props.js`：复古摩托、长椅、路灯、雪洞灯、转角镜、电线、野餐垫
- `js/town.js`、`js/sky.js`：山下小镇、远山、天空与云
- `js/fx.js`：落樱、光束、微光
- `js/audio.js`：合成风声、鸟鸣、翻书与门铃声

点击门口书架或小书可以翻开阅读；摩托、长椅、咖啡桌、猫、路灯等会有回应。快捷键：`B` 翻开下一本书，`1` 到 `5` 切换视角。

## 海风悬崖上的红顶面包房与灯塔

- `js/main.js`：渲染、三种光影时间、相机、点击互动与面板
- `js/core.js`：赛璐璐材质（含草浪光带）、描边、着色器防 NaN 函数、灯光光晕
- `js/land.js`：岛屿轮廓、海崖与礁石、草甸、石板小径、野花与金色花丛
- `js/trees.js`：树与灌木
- `js/lighthouse.js`：灯塔、旋转透镜与光束
- `js/bakery.js`：面包房、橱窗、阳台、遮阳篷、灯串、桌椅
- `js/props.js`：单车、木牌、信箱、晾衣绳、栅栏、帆船
- `js/sea.js`：天空、积雨云、星空、远岛、海面
- `js/fx.js`：海鸥、烟囱轻烟、浪花、绒毛
- `js/audio.js`：合成海浪、海风、海鸥与铃声

点击灯塔开关光束；门、单车、黑猫、烟囱、帆船等也有回应。快捷键：`L` 开关灯塔，`1` 到 `4` 切换视角。

## 森林树屋与发光蘑菇溪谷

- `js/main.js`：渲染、三种林间光影、相机、点击互动与面板
- `js/core.js`：赛璐璐材质（含林间光斑、蘑菇照明）、描边、着色器防 NaN 函数
- `js/land.js`：浮岛地形、溪床、岩底、卵石小径、苔藓、蕨类与花草
- `js/creek.js`：透明溪水与焦散、瀑布、发光小鱼、漂流落叶
- `js/tree.js`：古树、盘根、树冠、垂藤、小树与灌木
- `js/house.js`：树屋、木梯、挂灯、青苔木桥、秋千、猫头鹰、信箱
- `js/mushrooms.js`：发光蘑菇丛与呼吸动画
- `js/sky.js`：天色与远处的层层森林
- `js/fx.js`：丁达尔光束、落叶、孢子、萤火虫、薄雾、炊烟
- `js/audio.js`：合成溪水、林风、鸟鸣、虫声与蘑菇铃音

点击蘑菇会呼吸发光，并把光传给附近的蘑菇。快捷键：`G` 唤醒全部蘑菇，`1` 到 `4` 切换视角。

## 红叶露天温泉与木质旅馆

- `js/main.js`：渲染、三种时间氛围、相机、点击互动与面板
- `js/core.js`：赛璐璐材质（含红叶透光、灯火照明）、描边、着色器防 NaN 函数
- `js/land.js`：浮岛地形、浴池围石与卵石、踏石、芒草、小菊、地上的落叶
- `js/pool.js`：温泉水面、涟漪、汤口、柚子、漂浮红叶、木桶与水豚
- `js/maple.js`：六棵枫树与修剪过的灌木
- `js/inn.js`：旅馆、瓦顶、障子、暖帘、缘侧、热茶、汤桶、石灯笼、竹篱、地灯
- `js/shishi.js`：竹制水笕（添水）的倾倒与回弹动画
- `js/sky.js`：天空、夕阳、月与星、层层红叶远山
- `js/fx.js`：热雾、茶烟、飘落的枫叶、光束、水花
- `js/audio.js`：合成流水、秋风、鸟鸣、虫声、竹筒敲石与滴水声

点击竹筒会倒水并激起涟漪；水面、水豚、暖帘、热茶、灯笼等也有回应。快捷键：`K` 敲竹筒，`1` 到 `4` 切换视角。

## 向阳花房与猫的午后咖啡角

- `js/main.js`：渲染、三种阳光角度、相机、点击互动与面板
- `js/core.js`：赛璐璐材质、描边、几何批处理、着色器防 NaN 函数、灯光光晕
- `js/room.js`：白框玻璃花房、人字拼木地板、窗台、玻璃着色器、花房外的草地
- `js/plants.js`：琴叶榕、龟背竹、棕榈、多肉架、窗台小花、垂吊藤蔓
- `js/furniture.js`：圆桌与咖啡器具、藤编椅、长椅与针织毛毯、吧台、吊灯、灯串、立牌
- `js/cat.js`：橘猫的呼吸、摇尾巴、伸懒腰与哈欠
- `js/sky.js`：虚焦的庭院与散景光斑
- `js/fx.js`：光柱、金色浮尘、热气、火花
- `js/audio.js`：合成鸟鸣、呼噜、杯碟声与八音盒

点击橘猫会摇尾巴或伸懒腰；咖啡、蛋糕、吊灯、藤蔓、各种盆栽等也有回应。快捷键：`C` 摸摸猫，`1` 到 `4` 切换视角。

## 深海暴风雨中的航母甲板

- `js/main.js`：渲染、三种海况、甲板平面反射、弹射流程、相机与面板
- `js/core.js`：湿钢材质（雨痕、积水、涟漪、局部灯光）、噪声贴图、着色器防 NaN 函数、几何批处理
- `js/sky.js`：暴风云、地平线光隙、闪电
- `js/sea.js`：六组 Gerstner 波叠加的海面、泡沫、舰体白浪与尾流
- `js/ship.js`：飞行甲板与标线、弹射轨道、挡焰板、升降机、剖开的机库、甲板人员、三色引导灯
- `js/island.js`：舰岛、管制塔暖窗、旋转雷达、桅杆信号灯
- `js/jet.js`：折线机身战机、折叠外翼、加力尾焰
- `js/fx.js`：灯光倒影、暴雨、水花、舷侧浪花、弹射蒸汽与热浪
- `js/audio.js`：合成风雨、雷声、发动机与弹射音效

点击战机会升起挡焰板、点燃加力并弹射升空，随后升降机送上下一架；塔台、挡焰板、机库也有回应。快捷键：`F` 弹射起飞，`1` 到 `4` 切换视角。

## 微缩轨道空间站与蓝星日出

- `js/main.js`：渲染、三种轨道光影、飞船停靠流程、相机与面板
- `js/core.js`：舱体与太阳翼材质、蒙皮贴图、着色器防 NaN 函数、几何批处理
- `js/earth.js`：地表与云图生成、地球与大气菲涅尔辉光、太阳眩光、星空、极光、闪电、月亮与流星
- `js/station.js`：舱段、桁架、穹顶观察窗、太阳翼、散热板、雷达、机械臂与航天员
- `js/cargo.js`：货运飞船
- `js/fx.js`：航行灯、反光微尘、姿控喷流
- `js/post.js`：坏像素净化、Bloom、色调映射
- `js/pilot.js`：手动驾驶的操控、仪表与对接判定
- `js/cabin.js`：实验舱内部、漂浮的乘员与物件
- `js/eva.js`：太空行走，机械臂反向运动学与头盔视角
- `js/assemble.js`：组装动画，按分段编号移动合批网格
- `js/shuttle.js`：航天飞机、遥控机械臂、晨星舱与来访流程
- `js/rocket.js`：从太空俯瞰的火箭发射
- `js/audio.js`：合成的舱内环境声、无线电与对接音效

点击货运飞船会停靠或撤离；太阳翼、雷达、穹顶观察窗也可以点。快捷键：`F` 停靠或撤离，`M` 手动驾驶，`E` 太空行走，`H` 航天飞机，`R` 发射火箭，`1` 到 `8` 切换视角。

「轨道巡航」用 90 秒走完一圈：日出、白天、日落、入夜，再回到日出；自转速度滑块同时控制快慢。夜面有极光、云中闪电、流星、月相和银河。

手动驾驶：方向键平移，`W` 前进，`S` 后退，`A`、`D` 滚转，`Esc` 退出；触屏用摇杆和按钮。接触时速度低于 0.6 米/秒、横向偏差低于 0.32 米、滚转低于 5° 才能锁合，否则会被弹开。

「舱内漂浮」进入实验舱，可以点乘员、水球和漂浮的物件。「太空行走」让机械臂把航天员送到太阳翼旁检修，「头盔视角」里拖动可以转头。「组装动画」约 25 秒，播放时隐藏界面，按 `Esc` 跳过。

「航天飞机」会召来云雀号：翻转检查隔热瓦，打开货舱门，停靠在节点舱下方，再把晨星舱吊装到主舱腹部；再点一次返航。下次来访会把晨星舱接回地球。「驾驶舱」是机上视角，拖动可以转头。点击地球会从那里发射一枚火箭。

## 玻璃穹顶深海观测站与珊瑚礁

- `deep-sea-dome/js/core.js`：防 NaN 函数、水体雾（FogExp2 公式，颜色随视线方向变化）、焦散、探照灯与荧光材质
- `deep-sea-dome/js/reef.js`：浮岛、火山岩、六种珊瑚、随流摆动的海草
- `deep-sea-dome/js/station.js`：穹顶框架与折射玻璃、室内、声呐、外部探照灯
- `deep-sea-dome/js/sub.js`：迷你潜水器与光锥
- `deep-sea-dome/js/life.js`：海水背景、光柱、气泡、微粒、水母、鱼群
- `deep-sea-dome/js/post.js`、`audio.js`、`main.js`：后期与坏像素净化、合成音效、状态与交互

操作：拖动旋转，滚轮缩放。点潜水器或按 `F` 开关探照灯，点水母、声呐、穹顶也有回应；`1`–`4` 切换镜头。

## 地下深井生态温室与环形电梯

- `bio-silo/js/core.js`：防 NaN 函数、井内解析光照（灯带、植物灯、局部灯）、混凝土/拉丝金属/警示条纹/岩土材质、扇形几何
- `bio-silo/js/silo.js`：剖开的井壁与岩层、环形走廊、管道、灯带、井口舱盖与通风扇、各层设备
- `bio-silo/js/farm.js`：六层水培塔、作物、巡检机械臂、循环水池
- `bio-silo/js/lift.js`：玻璃轿厢、弧形滑门、对重、呼叫柱与运行逻辑
- `bio-silo/js/fx.js`：井口体积光柱、下落尘埃、警示灯光晕
- `bio-silo/js/post.js`、`audio.js`、`main.js`：后期与坏像素净化、合成音效、状态与交互

点击面板上的 `B1` 到 `B5`、各层的黄色呼叫柱或轿厢都能调度电梯；没有呼叫时它会自己逐层往返。

快捷键：`1` 到 `5` 呼叫到对应楼层，`A` `S` `D` `F` `G` 切换视角。

## 荒漠午夜霓虹加油站与星空

- `desert-gas/js/core.js`：防 NaN 函数、局部灯与车头灯光照、霓虹在漆面和沥青上的解析反射、沙地/岩石/沥青/油漆/木板材质
- `desert-gas/js/land.js`：浮岛、公路、仙人掌、油桶、电线杆、风力水车、摇曳路牌、风滚草
- `desert-gas/js/station.js`：遮阳棚、加油机、便利小木屋、屋顶霓虹招牌、电话亭
- `desert-gas/js/truck.js`：1970 年代方形皮卡、车灯与体积光锥
- `desert-gas/js/sky.js`：渐变天空、银河、星星粒子、流星、远山剪影、飞蛾、浮尘
- `desert-gas/js/post.js`、`audio.js`、`main.js`：后期与坏像素净化、合成音效、状态与交互

点皮卡开关前大灯与尾灯，点加油机会跳表，点招牌、电话亭和夜空也有回应。「霓虹闪烁」调到最左为常亮。

快捷键：`1` 到 `3` 切换落日、午夜、拂晓，`A` `S` `D` `F` `G` 切换视角，`L` 开关车灯。

## 火山熔岩裂谷与冰川温泉交界

- `lava-spring/js/core.js`：防 NaN 函数、地形与河道函数、冷暖双光源、玄武岩/冰雪/蓝冰/木板材质
- `lava-spring/js/island.js`：六棱玄武岩柱、熔岩河与岩浆瀑布、冰川与冰塔、温泉池、融水
- `lava-spring/js/pier.js`：木栈桥、观景台、发光路标
- `lava-spring/js/fx.js`：云幕、极光与雪山剪影、火星、喷发、热雾、飘雪
- `lava-spring/js/post.js`、`audio.js`、`main.js`：后期与坏像素净化、合成音效、状态与交互

点岩浆会涌动并喷出火星，点温泉有涟漪，点路标小灯可以开关。

快捷键：`1` 到 `3` 切换静谧休眠、活跃喷涌、极地夜幕，`A` `S` `D` `F` 切换视角，`E` 触发岩浆涌动。

## 被森林吞没的巨型废弃机甲

- `mech-relic/js/core.js`：防 NaN 函数、地形函数、锈蚀装甲/关节/苔藓/树皮/叶片材质、扫描光落在物体上的计算
- `mech-relic/js/leaves.js`：叶片图集与合批面片（树冠、常春藤、蕨、草、野花）、只投影的遮光叶网
- `mech-relic/js/mech.js`：机甲装甲板、关节、线缆、头部，沿表面生长的藤蔓与苔草
- `mech-relic/js/grove.js`：浮岛、古树、反射水洼、碎石、警示牌、夜光菇
- `mech-relic/js/fx.js`：林影天空、丁达尔光束、花粉与孢子、绕肩光点、薄雾、落叶、独眼光晕与扫描光
- `mech-relic/js/post.js`、`audio.js`、`main.js`：后期与坏像素净化、合成音效、状态与交互

点机甲的头部会唤醒独眼：抬头、扫描、再次休眠，约 9 秒。点水洼有涟漪。

快捷键：`1` 到 `3` 切换晨曦、午后、暮色，`A` `S` `D` `F` 切换视角，`E` 唤醒独眼。

## 漂浮在星云里的炼金术士书房与星象仪

- `alchemist-observatory/js/core.js`：防 NaN 函数、石/黄铜/木/布/纸/水晶材质、水晶光与圆环投影的计算
- `alchemist-observatory/js/dais.js`：星轨圆台、残柱与拱、断阶、岛底岩锥与紫晶、漂浮碎岩
- `alchemist-observatory/js/armillary.js`：黄铜星象仪的底座、固定环、四重反向转环与水晶星球
- `alchemist-observatory/js/study.js`：书架与书、药水瓶、工作台、望远镜、羊皮卷轴、悬浮魔法书、烛火、猫头鹰
- `alchemist-observatory/js/fx.js`：星云/极光/黎明天幕、星尘带、星光迸发、符文与法阵、流星
- `alchemist-observatory/js/post.js`、`audio.js`、`main.js`：后期与坏像素净化、合成音效、状态与交互

点中央星象仪，圆环加速并迸发星光。魔法书、药水架、望远镜和猫头鹰也可以点。

快捷键：`1` 到 `3` 切换星云、极光、黎明，`A` `S` `D` `F` 切换视角，`E` 迸发星光。

## 微缩体素海岛沙盘

- `voxel-island/js/world.js`：32×32×42 的体素数据，随机生成地形、木屋、灯塔、小路、码头与树；灯光扩散、射线拾取、放置与移除
- `voxel-island/js/voxmat.js`：防 NaN 函数，体素、海面与阴影材质，方块间的环境光遮蔽
- `voxel-island/js/render.js`：把露在外面的方块交给一个 `InstancedMesh`，海面与花草、浪花、花瓣、萤火虫各一个
- `voxel-island/js/props.js`：小船、云朵、炊烟、海鸥、灯塔光束、碎屑、摄影棚背景与编辑光标
- `voxel-island/js/post.js`、`audio.js`、`main.js`：后期与坏像素净化、合成音效、状态与交互

底部可以切换「浏览 / 放置体素 / 移除体素」。放置时可选草地、沙子、木头、石砖、水面、树叶、灯块。在海边挖到海平面以下，海水会流进来；夜里灯块会照亮周围。「重置」恢复这座岛原来的样子，「随机生成」换一座新的，两者都能撤销。

快捷键：`1` 到 `3` 切换正午、黄昏、星夜，`V` `B` `X` 切换浏览、放置、移除，`Z` 撤销，`R` 随机生成，`A` `S` `D` 切换视角。
