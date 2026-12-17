import {
  examplePlanPicker,
  exampleShoppingList,
  exampleSteps,
  exampleTrip,
} from '../../../../packages/openui-render/src/prompt-examples';

export type OpenuiPreviewSection = {
  id: string;
  title: string;
  summary: string;
  components: string[];
  program: string;
};

const layout = `root = Col([title, intro, flowCaption, toolbar, Divider(), wrapRow, alignCaption, alignRow, gridCaption, gridFixed, gridMin, carouselCaption, carousel, pop, justifyCaption, justifyRow, endRow])
title = Title("把一块行程拆开排", "xl")
intro = Text("纵向、横向、伸缩、换行、栅格、卡片、轮播和点击展开。", "sm", "muted")
flowCaption = Caption("Col 拉开段落，Spacer 把操作推到行尾")
toolbar = Row([Text("周末行程", "md", null, "semibold"), Spacer(), Button("分享", @ToAssistant("把这段行程分享出去"), "ghost", null, "sm", "share-2")], 2, "center")
wrapRow = Row([Box([Text("西湖", "sm")], "row", null, 2, "surface", "full"), Box([Text("灵隐", "sm")], "row", null, 2, "surface", "full"), Box([Text("河坊街", "sm")], "row", null, 2, "surface", "full"), Box([Text("龙井", "sm")], "row", null, 2, "surface", "full"), Box([Text("西溪", "sm")], "row", null, 2, "surface", "full"), Box([Text("运河", "sm")], "row", null, 2, "surface", "full")], 2, "center", "start", true)
alignCaption = Caption("Row 拉伸对齐，Box 各自靠顶、居中、靠底")
alignRow = Row([Box([Text("顶", "sm")], "col", null, 2, "surface", "md", true, 88, 64, null, "start"), Box([Text("中", "sm")], "col", null, 2, "surface", "md", true, 88, 88, null, "center", "center"), Box([Text("底", "sm")], "col", null, 2, "info", "md", null, 88, 112, null, "end")], 2, "stretch")
gridCaption = Caption("Grid 固定 3 列，以及最小列宽 140")
gridFixed = Grid([Card([Title("上午", "sm"), Text("外滩", "sm", "muted")], "outline", 3, 2), Card([Title("中午", "sm"), Text("本帮菜", "sm", "muted")], "outline", 3, 2), Card([Title("下午", "sm"), Text("豫园", "sm", "muted")], "outline", 3, 2)], 3, null, 3)
gridMin = Grid([Box([Text("一", "sm")], "row", null, 3, "surface", "md"), Box([Text("二", "sm")], "row", null, 3, "surface", "md"), Box([Text("三", "sm")], "row", null, 3, "surface", "md"), Box([Text("四", "sm")], "row", null, 3, "surface", "md")], 4, 140, 2)
carouselCaption = Caption("Carousel 按项宽吸附")
carousel = Carousel([Card([Title("周一", "sm"), Text("抵达，沿江走一走", "sm", "muted")], "soft", 3, 2), Card([Title("周二", "sm"), Text("市区和园林", "sm", "muted")], "soft", 3, 2), Card([Title("周三", "sm"), Text("留半天给返程", "sm", "muted")], "soft", 3, 2), Card([Title("周四", "sm"), Text("备选：博物馆", "sm", "muted")], "soft", 3, 2)], 240, 3)
pop = Row([Text("间距", "sm"), Popover([Row([Icon("info", "sm"), Text("gap", "sm")], 1)], Col([Text("gap 以 4px 为一档。", "sm"), Text("写成 2，实际是 8px。", "sm", "muted")], 1))], 2, "center")
justifyCaption = Caption("justify 两端对齐、靠右，以及带边框的盒子")
justifyRow = Row([Text("左", "sm"), Text("右", "sm")], 2, "center", "between")
endRow = Row([Box([Text("靠右", "sm")], "row", null, 2, null, "md", true)], 2, "center", "end")
`;

const text = `root = Col([title, sizes, body, badges, lists, prose, quote, code, formula])
title = Title("字号、标记和段落", "xl")
sizes = Col([Label("标题六档"), Title("sm 卡片标题", "sm"), Title("md", "md"), Title("lg 小节", "lg"), Title("xl", "xl"), Title("2xl", "2xl"), Title("3xl", "3xl", "info")], 1)
body = Col([Text("正文支持 **加粗**、*斜体* 和 [仓库](https://github.com/BoteAI/a2ui)。", "md"), Text("sm 次要说明", "sm", "muted"), Text("semibold 字重", "md", null, "semibold"), Text("斜体一句", "md", null, null, true), Text("划掉的计划", "md", null, null, false, true), Text("1280", "lg", null, "semibold", null, null, true), Text("这是一段会被截成两行的说明。西湖、灵隐、河坊街、龙井、西溪湿地和京杭运河可以排成一条慢慢走的路线，不必一天赶完。", "sm", null, null, null, null, null, 2), Text([Icon("clock", "sm", "muted"), " 25 分钟 · ", Badge("轻松", "success", "leaf")], "sm"), Caption("Caption 用来做字段旁注", "muted"), Link("打开 A2UI 仓库", "https://github.com/BoteAI/a2ui")], 2)
badges = Row([Badge("中性"), Badge("信息", "info", "info"), Badge("成功", "success", "check"), Badge("提醒", "warning", "sun"), Badge("危险", "danger", "flame"), Badge("紫色", "purple", "sparkles"), Badge("粉色", "pink", "heart")], 2, "center", null, true)
lists = Col([List(["圆点一", "圆点二", "圆点三"], "bullet"), List(["先集合", "再出发", "最后返程"], "number"), List([ListItem("外滩集合", "沿江步行", "09:00"), ListItem("城隍庙午饭", "本帮菜", "11:30"), ListItem("豫园", "园林和集市", "14:00")], "none", true)], 3)
prose = Markdown("# 一天怎么走\\n\\n上午留在江边，下午进园林。\\n\\n- 外滩\\n- 豫园\\n- 城隍庙\\n\\n| 时段 | 地点 |\\n| --- | --- |\\n| 上午 | 外滩 |\\n| 下午 | 豫园 |")
quote = Quote("界面由模型写下，由组件库长出来。", "组件目录")
code = Code("root = Col([title])\\ntitle = Text(\\"你好\\")", "openui")
formula = Col([Math("E = mc^2"), Text(["勾股 ", Math("a^2 + b^2 = c^2", true)], "md")], 2)
`;

const inputs = `root = Col([title, countLine, btnCaption, buttons, iconRow, pressCaption, swatches, preview, formCaption, form, summary, dateLine, noteLine, checks, radios, timerBlock])
$n = 1
$name = ""
$note = ""
$city = "杭州"
$pace = "轻松"
$layout = "列表"
$budget = 2000
$temp = 22
$packed = false
$ticket = true
$listMode = "标准"
$pill = "轻松"
$ship = "高铁"
$day = "2026-12-20"
$left = 8
$swatch = "info"
title = Title("控件会改页面上的字", "xl")
countLine = Text("计数 " + $n, "sm", "muted")
btnCaption = Caption("实心、描边、浅底、幽灵、危险、成功、大号、禁用、通栏")
buttons = Grid([Button("实心", @Set($n, @Clamp($n + 1, 0, 20))), Button("描边", @Set($n, @Clamp($n + 1, 0, 20)), "outline"), Button("浅底", @Set($n, @Clamp($n + 1, 0, 20)), "soft"), Button("幽灵", @Set($n, @Clamp($n + 1, 0, 20)), "ghost"), Button("危险", @Set($n, @Clamp($n - 1, 0, 20)), "solid", "danger", "sm", "minus"), Button("成功", @OpenUrl("https://github.com/BoteAI/a2ui"), "solid", "success", "sm", "external-link"), Button("大号", @ToAssistant("帮我调整行程"), "solid", null, "lg", "send"), Button("禁用", null, "solid", null, null, null, true), Button("通栏", @ToAssistant("我想看更多例子"), "outline", null, null, null, false, true)], 3, null, 2)
iconRow = Row([IconButton("minus", @Set($n, @Clamp($n - 1, 0, 20)), "减少", "outline"), IconButton("plus", @Set($n, @Clamp($n + 1, 0, 20)), "增加", "solid"), IconButton("rotate-ccw", @Reset($n), "重置", "ghost")], 2, "center")
pressCaption = Caption("Pressable 色块，选中后下面的盒子跟着变")
swatches = Row([Pressable([Text("信息", "sm")], @Set($swatch, "info"), $swatch == "info", 2, "info", "md"), Pressable([Text("成功", "sm")], @Set($swatch, "success"), $swatch == "success", 2, "success", "md"), Pressable([Text("提醒", "sm")], @Set($swatch, "warning"), $swatch == "warning", 2, "warning", "md"), Pressable([Text("危险", "sm")], @Set($swatch, "danger"), $swatch == "danger", 2, "danger", "md")], 2, "center", "start", true)
preview = Box([Text("选中 " + $swatch, "sm")], "row", null, 3, $swatch, "lg")
formCaption = Caption("表单里的值既显示在下方，也会随提交交给助手")
form = Form([Input($name, "称呼", "text", "怎么称呼"), Input($budget, "预算", "number"), TextArea($note, "备注", "想看什么", 3), Select($city, ["杭州", "上海", "成都"], "城市", "选择城市"), SegmentedControl($pace, ["轻松", "紧凑"], true), SegmentedControl($layout, ["列表", "卡片"]), Slider($temp, 16, 30, 1, "室温", "°C", [{value: 18, label: "18"}, {value: 22, label: "22"}, {value: 28, label: "28"}]), DatePicker($day, "出发", "2026-12-01", "2027-03-31"), Button("提交给助手", @ToAssistant("请按这些条件安排"), "solid", null, null, "send", false, true)])
summary = Text(($name == "" ? "未填称呼" : $name) + " · " + $city + " · " + $pace + " · " + $layout + " · " + @Format(@Default($budget, 0), "currency", 0, "CNY") + " · " + $temp + "°C", "sm")
dateLine = Text(@FormatDate($day, "long") + " 出发，" + @FormatDate(@AddDays($day, 3), "date") + " 返回，距今天 " + @DaysBetween(@Today(), $day) + " 天", "sm", "muted")
noteLine = Text($note == "" ? "备注还是空的" : $note, "sm", "muted")
checks = Col([Label("待办，勾选后划掉"), Checkbox($packed, "护照", true), Checkbox($ticket, "车票", true), Text("已勾选 " + (($packed ? 1 : 0) + ($ticket ? 1 : 0)) + " 项", "sm", "muted")], 1)
radios = Col([RadioGroup($listMode, [{value: "标准", label: "标准", description: "3 到 5 天"}, {value: "加急", label: "加急", description: "次日达"}], "配送", "list"), RadioGroup($pill, ["轻松", "适中", "紧凑"], "节奏", "pills"), RadioGroup($ship, [{value: "飞机", label: "飞机", description: "当天到达"}, {value: "高铁", label: "高铁", description: "沿途可看"}], "交通", "cards"), Text($listMode + " · " + $pill + " · " + $ship, "sm", "muted")], 3)
timerBlock = Col([Timer($left, "短倒计时"), Text($left == 0 ? "时间到" : "剩余 " + $left + " 秒", "sm", $left == 0 ? "success" : "muted"), Celebration($left == 0), Button("回到 8 秒", @Set($left, 8), "outline", null, "sm")], 2)
`;

const media = `root = Col([title, icons, images, imageNote, tableCaption, table, bar, line, area, pie, donut, scatter, money, mapCaption, map, mapLine, videoCaption, video])
title = Title("图标、图片、表和图", "xl")
icons = Row([Icon("sun", "sm", "warning"), Icon("map-pin", "md", "danger"), Icon("leaf", "lg", "success"), Icon("sparkles", "xl", "purple")], 3, "center")
images = Grid([SearchImage("西湖 断桥", 1.5, "lg", "cover"), Image("https://picsum.photos/id/1015/800/500", "山间湖泊", 1.5, "lg", "cover"), Image("https://picsum.photos/id/1015/800/500", "山间湖泊", 1, "md", "contain")], 3, null, 3)
imageNote = Caption("SearchImage 按查询词检索 Wikimedia 图片；Image 使用显式地址，失败时回退到按 alt 检索。")
tableCaption = Caption("单元格可以是 Badge")
table = Table(["品类", "状态", "金额"], [["户外", Badge("热销", "danger", "flame"), "¥1,280"], ["家居", Badge("平稳", "info"), "¥640"], ["电子", Badge("上升", "success", "trending-up"), "¥2,100"]])
months = [{month: "3月", sales: 12, cost: 8}, {month: "4月", sales: 18, cost: 9}, {month: "5月", sales: 15, cost: 11}, {month: "6月", sales: 22, cost: 13}]
bar = Chart("bar", months, "month", ["sales", "cost"], "number", null, false, 200)
line = Chart("line", months, "month", ["sales"], "number", null, null, 200)
area = Chart("area", months, "month", ["sales", "cost"], "number", null, true, 200)
shares = [{name: "华北", value: 30}, {name: "华东", value: 45}, {name: "华南", value: 25}]
pie = Chart("pie", shares, "name", ["value"], "percent", null, null, 220)
donut = Chart("donut", shares, "name", ["value"], "number", null, null, 220)
points = [{x: 1, y: 2}, {x: 2, y: 3.5}, {x: 3, y: 3}, {x: 4, y: 5}, {x: 5, y: 4.2}]
scatter = Chart("scatter", points, "x", ["y"], null, null, null, 200)
moneyRows = [{month: "3月", amount: 1200}, {month: "4月", amount: 1860}, {month: "5月", amount: 1540}]
money = Chart("bar", moneyRows, "month", ["amount"], "currency", "CNY", null, 200)
$spot = ""
mapCaption = Caption("标记按顺序连成路线，点击后写入选中项")
map = Map([MapMarker("外滩", 31.2397, 121.4998, "上海", "🌆"), MapMarker("拙政园", 31.324, 120.629, "苏州", "🌿"), MapMarker("西湖", 30.2487, 120.145, "杭州", "🌊")], true, $spot, 280)
mapLine = Text($spot == "" ? "点击地图上的标记" : "已选 " + $spot, "sm")
videoCaption = Caption("YouTube 按视频 ID 嵌入")
video = YouTube("jNQXAC9IVRw", "Me at the zoo")
`;

const play = `root = Col([title, intro, cards, quiz])
$answer = ""
title = Title("翻转卡片，答对有彩纸", "xl")
intro = Text("正面可以是一句话，也可以是一组节点。", "sm", "muted")
cards = Grid([Flashcard("你好", "Hello", "点一下翻转"), Flashcard("地图", "Map", "点一下翻转"), Flashcard("流式", "Streaming", "点一下翻转"), Flashcard([Title("组件", "sm"), Text("正面可以是一组节点", "sm", "muted")], [Text("背面也可以是一段说明。", "sm")], "正面不一定是一个词")], 2, null, 3)
quiz = Card([Title("2 + 2 = ?", "md"), Row([Button("3", @Set($answer, "3"), $answer == "3" ? "solid" : "outline", $answer == "3" ? "danger" : null), Button("4", @Set($answer, "4"), $answer == "4" ? "solid" : "outline", $answer == "4" ? "success" : null)], 2), Text($answer == "" ? "选一个答案" : ($answer == "4" ? "答对了" : "再试一次"), "sm", $answer == "4" ? "success" : "muted"), Celebration($answer == "4")], "soft", 4, 3)
`;

const drawing = `root = Col([shapeTitle, shapes, dialTitle, slider, dial, head, viewer, strip, htmlTitle, html])
$step = 0
$turn = 30
shapeTitle = Title("基本形状", "lg")
shapes = Svg([Rect(8, 8, 36, 24, "info", "ink", 1, null, 4), Circle(70, 20, 12, "success"), Ellipse(116, 20, 18, 10, "warning", "ink", 1), Line(150, 8, 176, 32, "danger", 2), Polyline("186,32 196,8 206,32", "purple", 2), Polygon("220,32 232,8 244,32", "pink"), Path("M8 56 C28 40 40 72 60 56", null, "chart1", 2), G([Circle(96, 56, 8, "chart2")], null, 0.45), SvgText("形状", 124, 60, 12, "ink", "start", "semibold")], "0 0 260 72", 520)
dialTitle = Title("滑块转动指针", "lg")
slider = Slider($turn, 0, 330, 15, "旋转", "°")
dial = Svg([Ellipse(120, 78, 86, 48, "surface", "ink", 2), Circle(120, 78, 7, "chart1"), G([Line(120, 78, 120, 36, "danger", 3), Polygon("120,26 114,40 126,40", "danger")], "rotate(" + $turn + " 120 78)"), Path("M36 120 Q120 150 204 120", null, "chart2", 2), SvgText("角度 " + $turn, 120, 112, 12, "muted", "middle", "medium")], "0 0 240 160", 360)
head = Col([Title("装一个小书架", "xl"), Text("四步，大约 30 分钟。准备盒子里的内六角和一把锤子。", "md", "muted")], 2)
steps = [{title: "摆开零件", text: "两块侧板、顶板、一层隔板和底板。把 12 根木销敲进侧板的孔里。"}, {title: "先固定一侧", text: "把顶板、隔板和底板插进一侧的木销，再把偏心轮顺时针拧紧。"}, {title: "盖上另一侧", text: "把第二块侧板对准露在外面的木销，用同样的方式拧紧。"}, {title: "钉上背板", text: "正面朝下摆好，确认四角是直角，然后大约每 10 厘米钉一颗。"}]
s0 = Svg([Rect(16, 20, 22, 120, "surface", "ink", 2), Rect(48, 20, 22, 120, "surface", "ink", 2), Rect(100, 28, 120, 16, "surface", "ink", 2), Rect(100, 68, 120, 16, "surface", "ink", 2), Rect(100, 108, 120, 16, "surface", "ink", 2), Circle(27, 36, 3, "chart1"), Circle(27, 80, 3, "chart1"), Circle(27, 124, 3, "chart1"), SvgText("侧板", 43, 154, 11, "muted", "middle"), SvgText("顶板", 160, 22, 11, "muted", "middle"), SvgText("隔板", 160, 62, 11, "muted", "middle"), SvgText("底板", 160, 102, 11, "muted", "middle")], "0 0 240 160")
s1 = Svg([Rect(40, 16, 18, 128, "surface", "ink", 2), Rect(58, 16, 130, 14, "surface", "ink", 2), Rect(58, 72, 130, 14, "surface", "ink", 2), Rect(58, 130, 130, 14, "surface", "ink", 2), Circle(68, 23, 4, "info"), Circle(68, 79, 4, "info"), Circle(68, 137, 4, "info"), Line(212, 79, 196, 79, "info", 2), Polygon("192,79 200,74 200,84", "info"), SvgText("偏心轮", 74, 104, 11, "info")], "0 0 240 160")
s2 = Svg([Rect(40, 16, 18, 128, "surface", "ink", 2), Rect(58, 16, 130, 14, "surface", "ink", 2), Rect(58, 72, 130, 14, "surface", "ink", 2), Rect(58, 130, 130, 14, "surface", "ink", 2), Rect(196, 16, 18, 128, "surface", "info", 2), Line(232, 80, 220, 80, "info", 2), Polygon("216,80 224,75 224,85", "info")], "0 0 240 160")
s3 = Svg([Rect(40, 16, 160, 128, "#EFE9DF", "ink", 2), Rect(40, 16, 160, 14, "surface", "ink", 2), Rect(40, 72, 160, 14, "surface", "ink", 2), Rect(40, 130, 160, 14, "surface", "ink", 2), Circle(48, 50, 2.5, "ink"), Circle(192, 50, 2.5, "ink"), Circle(48, 108, 2.5, "ink"), Circle(192, 108, 2.5, "ink"), SvgText("背板", 120, 56, 11, "muted", "middle")], "0 0 240 160")
drawings = [s0, s1, s2, s3]
viewer = Card([Row([Badge("第 " + ($step + 1) + " 步，共 4 步", "info"), Spacer(), Caption(@Percent($step + 1, 4) + "%")], 2), Box([drawings[$step]], null, null, 3, "surface", "lg"), Title(steps[$step].title, "md"), Text(steps[$step].text, "sm"), Row([Button("上一步", @Set($step, @Clamp($step - 1, 0, 3)), "outline", null, null, "arrow-left", $step == 0), Spacer(), Button("下一步", @Set($step, @Clamp($step + 1, 0, 3)), "solid", null, null, "arrow-right", $step == 3)], 2)], null, 4, 3)
strip = Grid(@Each(@Range(0, 4), "i", Pressable([drawings[i], Caption((i + 1) + ". " + steps[i].title)], @Set($step, i), i == $step, 2)), 4, 110, 2)
htmlTitle = Title("沙箱里的画布", "lg")
html = HtmlView("<div style='padding:12px'><canvas id='c' width='320' height='120'></canvas><script>var c=document.getElementById('c');var g=c.getContext('2d');g.fillStyle='#f4f0ff';g.fillRect(0,0,320,120);g.fillStyle='#7040c1';g.beginPath();g.arc(64,60,28,0,6.28);g.fill();g.fillStyle='#00805d';g.fillRect(140,36,130,48);</script></div>", 160, "画布")
`;

const data = `root = Col([title, shopCard, filterTitle, regionPick, kpi, bar, stacked, table, topLine, changeLine, statsLine])
$guests = 4
$got = []
$region = "全部"
title = Title("人数、筛选和汇总", "xl")
base = [{name: "意面", qty: 400, unit: "克"}, {name: "番茄", qty: 6, unit: "个"}, {name: "帕玛森", qty: 80, unit: "克"}]
lines = @Each(base, "i", {name: i.name, qty: @Round(i.qty * $guests / 4), unit: i.unit})
guestRow = Row([IconButton("minus", @Set($guests, @Clamp($guests - 1, 1, 12)), "减少", "outline"), Text($guests + " 人", "lg", null, "semibold"), IconButton("plus", @Set($guests, @Clamp($guests + 1, 1, 12)), "增加", "solid")], 2, "center")
listCol = Col(@Each(lines, "l", Pressable([Row([Icon(@Includes($got, l.name) ? "circle-check" : "circle", "sm", @Includes($got, l.name) ? "success" : "muted"), Text(l.qty + " " + l.unit + " " + l.name, "sm", null, null, false, @Includes($got, l.name))], 2)], @Set($got, @Toggle($got, l.name)), @Includes($got, l.name), 2)), 1)
sumLine = Text("食材 " + @Count(lines) + " 项，数量合计 " + @Sum(lines.qty), "sm", "muted")
copyBtn = Button("复制清单", @CopyToClipboard(@Join(@Each(lines, "l", l.qty + l.unit + l.name), "\\n")), "outline", null, "sm", "copy")
resetBtn = Button("重置", @Reset($guests, $got), "ghost", null, "sm")
shopCard = Card([Title("人数会重算用量", "md"), guestRow, listCol, sumLine, Row([copyBtn, resetBtn], 2)], "soft", 4, 3)
orders = [{region: "华北", category: "户外", amount: 1280}, {region: "华北", category: "服饰", amount: 860}, {region: "华东", category: "户外", amount: 2100}, {region: "华东", category: "家居", amount: 940}, {region: "华南", category: "电子", amount: 1760}, {region: "华南", category: "服饰", amount: 620}, {region: "西部", category: "户外", amount: 540}, {region: "西部", category: "家居", amount: 430}]
filtered = $region == "全部" ? orders : @Filter(orders, "region", "==", $region)
filterTitle = Title("按地区筛选", "lg")
regionPick = RadioGroup($region, ["全部", "华北", "华东", "华南", "西部"], "地区", "pills")
countText = Text(@Count(filtered) + " 笔", "lg", null, "semibold", null, null, true)
totalText = Text(@Format(@Sum(filtered.amount), "currency", 0, "CNY"), "lg", null, "semibold", null, null, true)
kpi = Grid([Card([Caption("订单"), countText], "soft"), Card([Caption("合计"), totalText], "soft")], 2, null, 3)
byCat = @GroupBy(filtered, "category", "amount", "sum")
bar = Chart("bar", byCat, "key", ["value"], "currency", "CNY", null, 220)
pivot = @Pivot(orders, "region", "category", "amount", "sum")
stacked = Chart("bar", pivot, "key", ["户外", "服饰", "家居", "电子"], "currency", "CNY", true, 240)
rows = @Each(@Sort(filtered, "amount", "desc"), "r", [r.region, r.category, @Format(r.amount, "currency", 0, "CNY")])
table = Table(["地区", "品类", "金额"], rows)
top = @Top(filtered, "amount", 1)
topLine = Text("最高一笔 " + top[0].region + " · " + top[0].category + " " + @Format(top[0].amount, "currency", 0, "CNY"), "sm")
changeLine = Text("华东户外相对华北户外 " + @Format(@Change(2100, 1280), "number", 1) + "%", "sm", "muted")
stats = @Stats(filtered.amount)
statsLine = Text("均值 " + @Format(stats.mean, "number", 0) + "，中位数 " + @Format(stats.median, "number", 0) + "，最大 " + @Format(stats.max, "number", 0), "sm", "muted")
`;

export const OPENUI_PREVIEW_SECTIONS: OpenuiPreviewSection[] = [
  {
    id: 'layout',
    title: '布局',
    summary: '排列、对齐、换行、栅格、卡片、轮播和浮层。',
    components: ['Col', 'Row', 'Box', 'Grid', 'Card', 'Carousel', 'Popover', 'Divider', 'Spacer'],
    program: layout,
  },
  {
    id: 'text',
    title: '文本',
    summary: '字号、字重、截断、标记、列表、Markdown、引用、代码和公式。',
    components: ['Title', 'Text', 'Caption', 'Label', 'Badge', 'Link', 'List', 'ListItem', 'Markdown', 'Quote', 'Code', 'Math'],
    program: text,
  },
  {
    id: 'inputs',
    title: '输入',
    summary: '按钮变体、步进、色块、表单、选择、滑块、待办、单选和倒计时。',
    components: ['Button', 'IconButton', 'Pressable', 'Input', 'TextArea', 'Select', 'SegmentedControl', 'Slider', 'Checkbox', 'RadioGroup', 'DatePicker', 'Timer', 'Form', 'Celebration'],
    program: inputs,
  },
  {
    id: 'media',
    title: '媒体与数据',
    summary: '图标、图片、表格、六种图表、货币图、带路线的地图和视频。',
    components: ['Icon', 'Image', 'SearchImage', 'Table', 'Chart', 'Map', 'MapMarker', 'YouTube'],
    program: media,
  },
  {
    id: 'play',
    title: '互动',
    summary: '翻转卡片，答对后放彩纸。',
    components: ['Flashcard', 'Celebration'],
    program: play,
  },
  {
    id: 'drawing',
    title: '绘图',
    summary: '全部矢量形状、滑块驱动的指针、分步安装图和沙箱画布。',
    components: ['Svg', 'G', 'Circle', 'Ellipse', 'Rect', 'Line', 'Path', 'Polyline', 'Polygon', 'SvgText', 'HtmlView'],
    program: drawing,
  },
  {
    id: 'data',
    title: '数据',
    summary: '人数重算清单，筛选后汇总、堆叠图和排序表一起变。',
    components: ['Chart', 'Table', 'RadioGroup', 'Card'],
    program: data,
  },
  {
    id: 'prompt-shopping',
    title: '提示词例 · 清单',
    summary: 'system-prompt Example 1：人数步进、勾选清单、复制。',
    components: ['Card', 'IconButton', 'Pressable', 'Button', '@Plural', '@Toggle'],
    program: exampleShoppingList,
  },
  {
    id: 'prompt-trip',
    title: '提示词例 · 行程',
    summary: 'system-prompt Example 2：照片轮播、事实徽章、日程行与简表。',
    components: ['Carousel', 'SearchImage', 'Badge', 'RadioGroup', 'Form'],
    program: exampleTrip,
  },
  {
    id: 'prompt-steps',
    title: '提示词例 · 步骤',
    summary: 'system-prompt Example 3：$step 驱动的分步安装图。',
    components: ['Svg', 'Card', 'Pressable', 'Grid', '@Range'],
    program: exampleSteps,
  },
  {
    id: 'prompt-plans',
    title: '提示词例 · 方案卡',
    summary: 'system-prompt Example 4：内联 @Each 方案卡与 Form（勿用 name(p)= 语法）。',
    components: ['Pressable', 'Grid', '@Each', 'Form', 'RadioGroup'],
    program: examplePlanPicker,
  },
];
