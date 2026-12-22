/* 金陵科技学院（江宁校区）3D 校园 —— 建筑属性、道路与导览数据 */
(function () {
  const CATS = {
    landmark: { name: '地标', color: '#e05a47' },
    teach:    { name: '教学', color: '#c98a4b' },
    dorm:     { name: '公寓', color: '#f29a4a' },
    life:     { name: '生活', color: '#e8b33a' },
    sport:    { name: '运动', color: '#4f9e6b' },
    tech:     { name: '科技园', color: '#4a86c8' },
    other:    { name: '其他', color: '#8d99ae' }
  };

  // 各建筑：short 简称 / cat 类别 / style 外观样式 / h 檐高(米) / floors 层数 / blurb 介绍 / label 是否默认显示名称 / sign 楼体标识
  const B = {
    54: { short: '科技楼1', cat: 'tech', style: 'tech1', h: 120, floors: 25, label: true, sign: { text: '金陵科技学院', dir: 'S', big: true, y: 0.90 }, sign2: { text: '金科大学科技园', dir: 'E', big: false, y: 0.86 },
          blurb: '大学科技园主楼，25层、高约120米，是江宁大学城的天际线之一。楼顶“金陵科技学院”六个大字远远可见；楼内入驻金科创客汇、在孵企业、教师工作室与研发中心。2014年动工、2017年竣工，建筑面积约3.37万平方米。' },
    45: { short: '科技楼2', cat: 'tech', style: 'tech2', h: 32, floors: 7, label: true, sign: { text: '科技楼2', dir: 'E' },
          blurb: '软件工程学院与网络中心配套用房，7层、建筑高度约32米，位于校园西北角，东侧正对北门入口轴线。2014年动工、2017年竣工，建筑面积约1.54万平方米。' },
    82: { short: '科技楼3', cat: 'tech', style: 'tech3', h: 26, floors: 6, label: true, sign: { text: '科技楼3', dir: 'S' },
          blurb: '科技园一期的研发办公楼之一，6层、高约26米，主要用作教师办公研发、教授工作室、大空间研发与会议配套。' },
    57: { short: '科技楼4', cat: 'tech', style: 'tech4', h: 50, floors: 12, label: true, sign: { text: '科技楼4', dir: 'S' },
          blurb: '科技园一期的12层研发楼，建筑高度约50米，北侧带一层裙房作为会议等公共用房，地下设车库与设备用房。' },
    47: { short: '科技园会议厅', cat: 'tech', style: 'hall', h: 15, floors: 3, label: true, sign: { text: '科技园会议厅', dir: 'S' },
          blurb: '科技园一期的会议与学术交流场所，紧邻科技楼1与科技楼2，承担园区路演、论坛与会议接待。' },
    33: { short: '科技园餐厅', cat: 'tech', style: 'canteen2', h: 10, floors: 2, label: true, sign: { text: '科技园餐厅', dir: 'E' },
          blurb: '服务科技园与周边办公人群的园区餐厅，位于科技楼群西南侧。' },
    49: { short: '科技园配电房', cat: 'other', style: 'utility', h: 7, floors: 1, label: false,
          blurb: '科技园配套的变配电设施用房。' },
    59: { short: '图书馆', cat: 'landmark', style: 'library', h: 35, floors: 7, label: true, sign: { text: '图书馆', dir: 'W', big: true, y: 0.80 }, sign2: { text: '南京动漫图书馆', dir: 'E', y: 0.72 },
          blurb: '江宁校区图书馆，建于2006年、2009年竣工，总建筑面积约3.41万平方米，共7层。它坐落在校园南北与东西两条主轴线的交汇处，溪水环绕、正门面向方山。一楼为办公区与报告厅，二楼设有全国唯一的南京动漫图书馆，三至七楼分布借阅区、学习中心、金陵文学汇与有声阅读区，是金科最具代表性的地标。' },
    62: { short: '大学生活动中心', cat: 'landmark', style: 'activity', h: 19, floors: 4, label: true, sign: { text: '大学生活动中心', dir: 'W', y: 0.82 },
          blurb: '校园文化活动的核心场所：一楼大厅是招聘会与展览空间，一楼还藏着一间校园邮局；楼上是大型礼堂与演出厅，迎新晚会、音乐会、话剧与讲座都在这里举行。' },
    23: { short: '行政楼', cat: 'landmark', style: 'admin', h: 16.5, floors: 4, label: true, sign: { text: '行政楼', dir: 'W' },
          blurb: '建于2006年、2007年竣工，建筑面积约9589平方米，位于图书馆正西面。南北两楼由庭院相连、四周绕以回廊，主楼四层、辅楼两层，是学校的行政办公中枢。' },
    52: { short: '学术交流中心', cat: 'landmark', style: 'hotel', h: 21, floors: 5, label: true, sign: { text: '学术交流中心', dir: 'N' },
          blurb: '又名金科宾馆，位于南门西侧、体育馆与南苑操场南面，承担学术会议、培训与来访接待。' },
    2: { short: '体育馆', cat: 'sport', style: 'gym', h: 19, floors: 2, label: true, sign: { text: '体育馆', dir: 'N' },
          blurb: '南苑的室内体育馆。一层设乒乓球馆、瑜伽馆等，二层是羽毛球场地与木地板篮球场；馆内场地需预约，是体育课与校队训练的主场。' },
    9: { short: '后勤楼', cat: 'life', style: 'utility2', h: 16, floors: 4, label: true, sign: { text: '后勤楼', dir: 'W' },
          blurb: '后勤保障与服务用房，紧邻南苑食堂与南苑排球场。' },
    12: { short: '南苑食堂', cat: 'life', style: 'canteen', h: 15.5, floors: 3, label: true, sign: { text: '南苑食堂', dir: 'SE' },
          blurb: '三层学生餐厅：一二层是物美价廉的大众餐厅，三层为教师餐厅与聚餐区。二楼还有理发店、华莱士、奶茶店和营业厅，被同学们称为“金科伙食担当”。' },
    42: { short: '北苑餐厅', cat: 'life', style: 'canteen', h: 15, floors: 3, label: true, sign: { text: '北苑餐厅', dir: 'E' },
          blurb: '北苑生活区的食堂，共三层，一二层为学生餐厅，三层为教师餐厅与聚餐区。紧邻北苑超市、奶茶店与北苑宿舍群。' }
  };

  // 教学/实验/其他有名字的建筑
  Object.assign(B, {
    30: { short: '知行楼', cat: 'teach', style: 'teach1', h: 24, floors: 6, label: true, sign: { text: '知行楼', dir: 'N' },
          blurb: '教学实验楼，位于校园西侧、西门与知行路之间，紧邻机电工程实训区，取校训“知行合一”之意。' },
    41: { short: '崇德楼1', cat: 'teach', style: 'teach2', h: 24, floors: 6, label: true, sign: { text: '崇德楼', dir: 'E' },
          blurb: '校园西北角的文科楼组团（地上六层），人文学院、外国语学院与马克思主义学院所在地，2023年底竣工，总建筑面积约2.48万平方米。' },
    31: { short: '崇德楼2', cat: 'teach', style: 'teach2', h: 24, floors: 6, label: true, sign: { text: '崇德楼', dir: 'E' },
          blurb: '文科楼组团的南楼，与崇德楼1相邻，同为六层，主要供人文社科类学院教学科研使用。' },
    24: { short: '勤业楼1', cat: 'teach', style: 'teach3', h: 22, floors: 6, label: true, sign: { text: '勤业楼', dir: 'N' },
          blurb: '南苑教学组团之一，与勤业楼2、3号楼依次排列在望山湖南岸，靠近图书馆与南苑生活区。' },
    25: { short: '勤业楼2', cat: 'teach', style: 'teach3', h: 22, floors: 6, label: true, sign: { text: '勤业楼', dir: 'N' },
          blurb: '勤业楼组团的中楼，六层教学楼，东侧隔路与问学楼、尚学楼相望。' },
    15: { short: '勤业楼3', cat: 'teach', style: 'teach3', h: 22, floors: 6, label: true, sign: { text: '勤业楼', dir: 'N' },
          blurb: '勤业楼组团的南楼，紧邻南苑操场与网球场。' },
    26: { short: '问学楼', cat: 'teach', style: 'teach4', h: 21, floors: 5, label: true, sign: { text: '问学楼', dir: 'NW' },
          blurb: '南苑教学楼，与尚学楼、博学楼呈阶梯状斜列于望山湖南岸，北望湖景、南接南苑生活区。' },
    27: { short: '尚学楼', cat: 'teach', style: 'teach5', h: 21, floors: 5, label: true, sign: { text: '尚学楼', dir: 'NW' },
          blurb: '问学楼与博学楼之间的五层教学楼，与两栋姊妹楼共同组成南苑教学组团。' },
    28: { short: '博学楼', cat: 'teach', style: 'teach4', h: 21, floors: 5, label: true, sign: { text: '博学楼', dir: 'NW' },
          blurb: '南苑教学组团的南端教学楼，五层，紧邻南苑食堂与公寓区。' },
    32: { short: '龙蟠楼(a)', cat: 'teach', style: 'lab', h: 22, floors: 6, label: true, sign: { text: '龙蟠楼', dir: 'E' },
          blurb: '北苑综合楼，紧邻北苑餐厅与北苑宿舍区，因南京龙蟠里而得名。' },
    34: { short: '龙蟠楼(b)', cat: 'teach', style: 'lab', h: 22, floors: 6, label: true, sign: { text: '龙蟠楼', dir: 'E' },
          blurb: '与东侧龙蟠楼相邻的另一栋综合楼，六层，服务北苑教学与办公。' },
    19: { short: '机电车间A', cat: 'teach', style: 'factory', h: 10, floors: 2, label: true, sign: { text: '机电车间', dir: 'E' },
          blurb: '机电工程学院实训车间，位于校园西侧、知行楼北面。' },
    20: { short: '机电车间B', cat: 'teach', style: 'factory', h: 8, floors: 1, label: false,
          blurb: '机电实训附属车间。' },
    22: { short: '结构工程厂房', cat: 'teach', style: 'factory', h: 12, floors: 2, label: true, sign: { text: '结构工程厂房', dir: 'E' },
          blurb: '建筑工程学院的结构试验与实训厂房，紧邻机电车间。' }
  });

  // 公寓
  const dormBlurbS = '南苑学生公寓，六层公寓式宿舍：四人间、上床下桌，三室一厅一卫，配空调与空气源热泵热水，是南苑生活区的主体。楼下绿树成荫，步行可达南苑食堂、篮球场与教学楼。';
  const dormBlurbN = '北苑学生公寓，六层宿舍楼，以四人间为主（部分八人间），上床下桌、空调热水齐全。紧邻北苑餐厅、超市、龙蟠楼与北苑运动场，生活便利。';

  // 门卫 / 平房 / Placemark
  Object.assign(B, {
    21: { short: '东门卫', cat: 'other', style: 'gatehouse', h: 4.2, floors: 1, label: false, blurb: '校园东门（知行路）门卫室。东门靠近地铁1号线南京交院站，是步行进出校园的主要通道之一。' },
    53: { short: '南门卫', cat: 'other', style: 'gatehouse', h: 4.2, floors: 1, label: false, blurb: '校园南门门卫室，服务南苑生活区与外来车辆。' },
    55: { short: '北门卫', cat: 'other', style: 'gatehouse', h: 4.2, floors: 1, label: false, blurb: '校园北门门卫室。北门面向格致路与江宁体育中心，紧邻科技楼群与地铁站。' },
    78: { short: '西门卫', cat: 'other', style: 'gatehouse', h: 4.2, floors: 1, label: false, blurb: '校园西门（弘景大道）门卫室，进门正对行政楼与图书馆西广场。' },
    4: { short: '景观亭', cat: 'other', style: 'kiosk', h: 3.4, floors: 1, label: false, blurb: '南苑公寓区的小型景观休憩亭。' },
    7: { short: '休憩亭', cat: 'other', style: 'kiosk', h: 3.4, floors: 1, label: false, blurb: '南苑公寓区的小型休憩亭。' }
  });
  const shopNames = { 39: '东苑平房01', 81: '东苑平房02', 38: '东苑平房03', 36: '东苑平房04', 35: '东苑平房05', 40: '东苑平房06' };
  for (const id in shopNames) {
    B[id] = { short: shopNames[id], cat: 'life', style: 'shop', h: 4.3, floors: 1, label: false, sign: { text: '东苑小店', dir: 'W', small: true },
      blurb: '东门旁的小店与生活服务平房，红砖坡顶、一排六间。打印店、奶茶店、快递点与文具店藏在这里，是东苑最有烟火气的角落。' };
  }
  // 公寓自动映射
  for (const raw of window.CAMPUS_DATA.buildings) {
    const id = raw.id, n = raw.name;
    if ([10, 11, 13, 50, 51, 67].indexOf(id) >= 0) continue; // 运动场地单独处理
    if (B[id] !== undefined && B[id] !== null) continue;
    if (/^南苑学生公寓/.test(n)) {
      const m = n.match(/(\d+)幢([A-Z])/);
      B[id] = { short: '南公寓' + (m ? m[1] + m[2] : ''), cat: 'dorm', style: 'dormS', h: 21, floors: 6, label: false, blurb: dormBlurbS, number: m ? m[1] + '幢' + m[2] + '座' : '' };
    } else if (/^北苑学生公寓/.test(n)) {
      const m = n.match(/(\d+)幢([A-Z])/);
      B[id] = { short: '北公寓' + (m ? m[1] + m[2] : ''), cat: 'dorm', style: 'dormN', h: 21, floors: 6, label: false, blurb: dormBlurbN, number: m ? m[1] + '幢' + m[2] + '座' : '' };
    } else {
      B[id] = { short: n, cat: 'other', style: 'utility', h: 8, floors: 2, label: false, blurb: n };
    }
  }
  // 体育场地（非建筑，用带贴图的地面表示）
  const SPORTS = {
    10: { short: '南苑操场', region: '南苑', type: 'track', L: 186, W: 98, cx: 29.2, cz: 458.1, rot: 71.6, label: true, labelY: 5,
          blurb: '南苑标准400米塑胶田径场与足球场，是南苑晨跑、晚练与运动会的绝对主场。夜幕降临后跑道上总是人来人往。' },
    51: { short: '北苑操场', region: '北苑', type: 'track', L: 186, W: 98, cx: -39.0, cz: -682.5, rot: 71.1, label: true, labelY: 5,
          blurb: '北区标准田径场，紧邻北苑篮球场与北苑宿舍区，是北苑同学跑步、踢球与体育课的场地。' },
    11: { short: '南苑篮球场', region: '南苑', type: 'bballRed', L: 180, W: 60.4, cx: 102.8, cz: 429.4, rot: 71.6, cols: 5, rows: 3, walkway: true, label: true, labelY: 4,
          blurb: '南区的露天篮球场群——足足15片标准全场，赤红场地配墨绿场心，中间还有一条白色步道贯穿。这里永远是全校篮球氛围最火热的地方。' },
    50: { short: '北苑篮球场', region: '北苑', type: 'bballBlue', L: 60, W: 112, cx: 13.2, cz: -548.3, rot: 71.8, cols: 2, rows: 5, label: true, labelY: 4,
          blurb: '北区露天篮球场，10片标准全场，红底蓝场，紧邻北苑操场与北苑宿舍区，是北苑同学下课后的运动首选。' },
    13: { short: '网球场', region: '校园西南侧', type: 'tennis', L: 84, W: 48, cx: -117.3, cz: 358.9, rot: -19.2, cols: 2, rows: 2, label: true, labelY: 4,
          blurb: '校园西南侧的室外网球场群（4片），蓝色硬地配白色球网，四周绿树环绕，靠近南苑操场与勤业楼。' },
    67: { short: '南苑排球场', region: '南门西侧', type: 'bballRed', L: 86, W: 42, cx: 66, cz: 594, rot: -18.8, cols: 3, rows: 2, circle: { x: 11, z: 588, r: 15 }, label: true, labelY: 4,
          blurb: '南门内侧的球类运动区：6片赤红配墨绿的露天球场，西侧还有一座圆形广场，与体育馆、南苑操场连成一片。' }
  };

  // 校门（与 OSM 校园道路对齐）
  const GATES = [
    { name: '北门', x: -218.8, z: -586.3, rot: 0, w: 22, main: true },
    { name: '南门', x: 211.5, z: 622.5, rot: 0, w: 14, main: false },
    { name: '东门', x: 259.0, z: -6.0, rot: 90, w: 14, main: false },
    { name: '西门', x: -233.9, z: 158.0, rot: 90, w: 14, main: false }
  ];

  // 景观小品位置（与 OSM 道路、卫星影像对齐）
  const DECOR = {
    flags: [[-82, 118], [-78.5, 122], [-75, 126]],
    stele: { x: -92, z: 86, rot: -0.55 },
    pavilion: { x: 168, z: 66, labelY: 10.5 },
    fountain: null,
    umbrellas: [[140, 438], [166, 455], [190, 322]],
    benches: [[256.1, 218.2, 0.9], [243.9, 220.1, -2.1], [-15.7, 362.1, 0.35], [-21.4, 363.9, 0.3]],
    // 卫星影像中图书馆与教学区之间的跨湖步行桥
    footbridges: [
      { name: '湖心桥', kind: 'stone', a: [22, 135], b: [34, 168], w: 6.8, base: 0.12, arch: 1.15 }
    ]
  };

  const TOUR = [
    { name: '北门 · 科技楼群', cam: [-60, 95, -330], tgt: [-250, 38, -470], text: '从北门步入校园，迎面就是科技楼群：25层的科技楼1高约120米，楼顶“金陵科技学院”六个大字是江宁大学城醒目的地标。' },
    { name: '北苑生活区', cam: [180, 96, -90], tgt: [10, 8, -290], text: '北苑宿舍、北苑餐厅、龙蟠楼与东苑小店沿林荫道铺开，再往北是北苑操场和篮球场。' },
    { name: '北苑运动场', cam: [150, 110, -500], tgt: [-35, 4, -660], text: '北苑操场与北苑篮球场紧挨在一起，是北区同学晨跑、打球的主场。' },
    { name: '图书馆与望山湖', cam: [150, 85, 300], tgt: [5, 20, 105], text: '图书馆坐落在南北与东西主轴的交汇处，七层馆舍溪水环绕、正门面向方山；二楼藏着全国唯一的南京动漫图书馆。' },
    { name: '望山亭 · 湖畔', cam: [218, 50, 142], tgt: [156, 6, 72], text: '湖畔的望山亭是校园最受欢迎的打卡点之一：春看垂柳、夏赏荷，湖面倒映着图书馆与晚霞；往南走过湖心桥，就是教学组团。' },
    { name: '教学组团', cam: [230, 88, 330], tgt: [50, 10, 230], text: '勤业楼、问学楼、尚学楼、博学楼沿湖依次排开，书页翻动声与湖风一起穿过连廊。' },
    { name: '南苑运动区', cam: [-150, 95, 400], tgt: [40, 4, 470], text: '南苑操场、15片红绿相间的篮球场、球场广场与体育馆连成一片，傍晚的南苑永远热闹。' },
    { name: '南苑生活区与南门', cam: [85, 150, 730], tgt: [262, 4, 520], text: '南苑食堂、公寓楼群沿外环依次展开，南门连接校外，也是每天上下课的必经之路。' },
    { name: '全景 · 方山脚下', cam: [430, 340, 520], tgt: [-120, 34, 10], text: '金陵科技学院江宁校区位于方山东麓、弘景大道99号。背靠方山、水系穿校，南北狭长、绿树成荫——这就是我们的金科校园。' }
  ];

  // 湖名标注
  const LAKE_LABELS = [
    { text: '望山湖', x: 118, z: 126 },
    { text: '南溪', x: -62, z: 520 },
    { text: '西溪', x: -200, z: -48 }
  ];

  window.CAMPUS_META = { CATS, B, SPORTS, GATES, DECOR, TOUR, LAKE_LABELS, START: { x: -94, z: 99, yaw: 1.476 } };
})();
