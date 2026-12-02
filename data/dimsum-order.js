/* 第60屆工展會點心紙下單資料 — 以掃描紙為準；參考用途，非醫療建議 */
window.BPE_DIMSUM_ORDER = {
  version: "20261127a",
  currency: "HK$",
  flyers: [
    { id: "20261127-p1", title: "古寶保健（靈芝／指定保健／贈品）", src: "assets/img/dimsum/20261127-page1-cupal-lingzhi.jpg" },
    { id: "20261127-p2", title: "日本叮叮／換購／真威龍", src: "assets/img/dimsum/20261127-page2-dingding-cwl.jpg" },
    { id: "20261127-p3", title: "紫花油／花香／口罩", src: "assets/img/dimsum/20261127-page3-zihua.jpg" },
    { id: "20261127-p4", title: "安宮／NMN／宅配／限購／散件", src: "assets/img/dimsum/20261127-page4-cupal-special.jpg" }
  ],
  sheets: [
    {
      id: "zihua",
      title: "紫花油",
      short: "紫花油",
      image: "assets/img/dimsum/sheet1-zihua.jpg",
      sections: [
        {
          id: "z-oil-set",
          title: "特別套裝（油）",
          items: [
            { code: "Z0001A", name: "Set A（1小＋1中＋1大）", orig: 105, special: 70, unit: "套" },
            { code: "Z0005", name: "Set B（2中＋2大）", orig: 172, special: 106, unit: "套" },
            { code: "Z0007A", name: "2小＋1花香玫＋杯墊", orig: 88, special: 70, unit: "套" },
            { code: "Z0007B", name: "2小＋1花香橙＋杯墊", orig: 88, special: 70, unit: "套" },
            { code: "Z0007C", name: "2小＋1花香白木＋杯墊", orig: 88, special: 70, unit: "套" }
          ]
        },
        {
          id: "z-pack",
          title: "原 PACK 優惠",
          items: [
            { code: "Z0004", name: "紫花油 6ml（6件裝）", orig: 115, special: 93, unit: "套" },
            { code: "Z0004B", name: "紫花油 12ml（6件裝）", orig: 195, special: 137, unit: "套" },
            { code: "Z0004C", name: "紫花油 26ml（6件裝）送 12ml 1支", orig: 321, special: 198, unit: "套" }
          ]
        },
        {
          id: "z-ointment-set",
          title: "特別套裝（軟膏）",
          items: [
            { code: "Z0008A", name: "紫花 C75 軟膏（3盒）", orig: 204, special: 148, unit: "套" },
            { code: "Z0008B", name: "紫花 C75 軟膏（5盒再送1盒）", orig: 408, special: 248, unit: "套" }
          ]
        },
        {
          id: "z-single",
          title: "單支／單件",
          items: [
            { code: "CO98", name: "紫花油 6ml", orig: 19, special: 17, unit: "支" },
            { code: "CO99", name: "紫花油 12ml", orig: 33, special: 29, unit: "支" },
            { code: "ZE01", name: "紫花油 26ml", orig: 54, special: 44, unit: "支" },
            { code: "ZE03", name: "紫花滴", orig: 35, special: 35, unit: "支" },
            { code: "ZE08", name: "紫花 C75 軟膏", orig: 68, special: 50, unit: "盒" },
            { code: "ZE10", name: "紫花油蚊水 85ml（新款）", orig: 62, special: 55, unit: "支" }
          ]
        },
        {
          id: "z-scent",
          title: "花香味藥油 · 任選套裝",
          note: "贈送紫花油杯墊：買滿 $168／5 支。ZE567B*／ZE567A* 代表要另外入 code，分番是哪一隻產品；結算前必須入齊實際貨號。",
          bundles: [
            { id: "z-scent-2", code: "ZE567B", label: "ZE567B* 任選 2 支 $78", setPrice: 78, setSize: 2, requirePicks: true },
            { id: "z-scent-5", code: "ZE567A", label: "ZE567A* 任選 5 支 $168（送杯墊）", setPrice: 168, setSize: 5, requirePicks: true }
          ],
          items: [
            { code: "ZE05", name: "芳香紅薇 10ml（玫）", orig: 49.9, special: 45, unit: "支" },
            { code: "ZE06", name: "淡花甜香 10ml（橙）", orig: 49.9, special: 45, unit: "支" },
            { code: "ZE07", name: "馥郁白木 10ml（白）", orig: 49.9, special: 45, unit: "支" }
          ]
        },
        {
          id: "z-mask",
          title: "口罩 · 任選套裝",
          bundles: [
            { id: "z-mask-4", label: "任選 4 盒 $100", setPrice: 100, setSize: 4 }
          ],
          items: [
            { code: "ZHMA02", name: "成人 Level 3 獨立包裝口罩（白）30片", orig: 128, special: 38, unit: "盒" },
            { code: "ZHMA17", name: "小童立體口罩（紫）20片", orig: 90, special: 38, unit: "盒" },
            { code: "ZHMA18", name: "小童立體口罩（白）20片", orig: 90, special: 38, unit: "盒" },
            { code: "ZHMA19", name: "小童立體口罩（卡通）20片", orig: 90, special: 38, unit: "盒" }
          ]
        }
      ]
    },
    {
      id: "dingding",
      title: "日本叮叮",
      short: "日本叮叮",
      image: "assets/img/dimsum/sheet2-dingding.jpg",
      sections: [
        {
          id: "dd-100",
          title: "任選套裝 · 任選 3 盒 $100",
          bundles: [
            { id: "dd-100-set", label: "任選 3 盒 $100", setPrice: 100, setSize: 3 }
          ],
          items: [
            { code: "CPW021A", name: "環保驅蚊劑 35克", orig: null, special: 45, unit: "盒" },
            { code: "CPW021B", name: "防敏蚊怕水 70毫升", orig: null, special: 45, unit: "盒" },
            { code: "CPW021", name: "防敏驅蚊貼 18片裝", orig: null, special: 38, unit: "盒" },
            { code: "CPW021C", name: "防敏止痕蚊膏 30克", orig: null, special: 45, unit: "盒" },
            { code: "CPW021K", name: "全效驅蚊蟲噴霧 70毫升", orig: null, special: 55, unit: "盒" },
            { code: "CPW021W", name: "全效驅蚊噴霧（櫻花香）70ML", orig: null, special: 55, unit: "盒" },
            { code: "CPW021X", name: "全效驅蚊卡（櫻花香）3片裝", orig: null, special: 42, unit: "盒" },
            { code: "CPW021Z", name: "清涼舒緩走珠液 20ml", orig: null, special: 45, unit: "盒" },
            { code: "CPX021H", name: "驅蚊液補充裝 40毫升", orig: null, special: 50, unit: "盒" },
            { code: "CPX021I", name: "薄荷水", orig: null, special: 45, unit: "盒" },
            { code: "CPX021J", name: "清涼止癢液 50毫升", orig: null, special: 35, unit: "盒" },
            { code: "CPX021L", name: "全效驅蚊防蟲貼 18片", orig: null, special: 43, unit: "盒" },
            { code: "CPW021I", name: "驅蟲系列 蟑螂屋 5個裝", orig: null, special: 35, unit: "盒" },
            { code: "CPX021K", name: "全效驅蚊防蟲劑 35克", orig: null, special: 50, unit: "盒" },
            { code: "CPX021M", name: "全效驅蚊防蟲爆珠貼", orig: null, special: 49, unit: "盒" }
          ]
        },
        {
          id: "dd-125",
          title: "任選套裝 · 任選 3 盒 $125",
          bundles: [
            { id: "dd-125-set", label: "任選 3 盒 $125", setPrice: 125, setSize: 3 }
          ],
          items: [
            { code: "CPX021G", name: "USB 液體驅蚊器", orig: null, special: 78, unit: "盒" },
            { code: "CPW021JA", name: "全效驅蚊芳香石（綠茶香）", orig: null, special: 65, unit: "盒" },
            { code: "CPW021JB", name: "全效驅蚊芳香石（巨峰提子香）", orig: null, special: 65, unit: "盒" },
            { code: "CPW021J", name: "全效驅蚊芳香石（櫻花香）", orig: null, special: 65, unit: "盒" },
            { code: "CPW021JS", xCode: "CPW021JS1", name: "全效驅蚊精油補充裝（櫻花香）20毫升（2瓶）", orig: null, special: 65, unit: "盒" },
            { code: "CPW021H", name: "驅蟲系列 點必絕 10克", orig: null, special: 79, unit: "盒" },
            { code: "CPX021CA", name: "驅蟲系列 點必清滅蟻餌膠 10克", orig: null, special: 79, unit: "盒" }
          ]
        }
      ]
    },
    {
      id: "redeem-cwl",
      title: "換購＋真威龍",
      short: "換購／真威龍",
      image: "assets/img/dimsum/sheet3-redeem-cwl.jpg",
      sections: [
        {
          id: "rd-redeem",
          title: "換購 · 購買任何產品",
          note: "加錢換購；須同時購買其他產品；每款每張單限換 1 件。R0007 跟最新點心紙為 ZE10 紫花油蚊水 85ml（新款）。",
          items: [
            { code: "R0001", name: "加 $20 換購 CMPS 古寶補適貼（細）10片 1盒", orig: 44, special: 20, unit: "盒" },
            { code: "R0006", name: "加 $30 換購 CPW021A 日本叮叮環保驅蚊劑 35克", orig: 45, special: 30, unit: "盒" },
            { code: "R0007", name: "加 $30 換購 ZE10 紫花油蚊水 85ml", orig: 62, special: 30, unit: "盒" },
            { code: "R0005", name: "加 $99 換購銀 PQQNMN 試用裝 10粒 1盒", orig: 280, special: 99, unit: "盒" }
          ]
        },
        {
          id: "rd-cwl",
          title: "真威龍活絡油",
          bundles: [
            { id: "cwl-3", label: "真威龍活絡油 $150／3盒", setPrice: 150, setSize: 3 }
          ],
          items: [
            { code: "CO11", name: "真威龍活絡油 50ml（單支 9折）", orig: 78, special: 69, unit: "支" }
          ]
        },
        {
          id: "rd-oils",
          title: "其他藥油 · 任選套裝",
          note: "C001A* 任選 3 支 $115（平均 $38）；C001B* 任選 5 支 $185（平均 $37）。＊代表要另外入 code，分番是哪一隻產品（CO01–CO10、CO12；唔包括 CO11 活絡油）。結算前必須入齊實際貨號。",
          bundles: [
            { id: "cwl-oils-3", code: "C001A", label: "C001A* 任選 3 支 $115（平均 $38）", setPrice: 115, setSize: 3, requirePicks: true },
            { id: "cwl-oils-5", code: "C001B", label: "C001B* 任選 5 支 $185（平均 $37）", setPrice: 185, setSize: 5, requirePicks: true }
          ],
          items: [
            { code: "CO01", name: "真威龍 骨痛靈油 45ml", orig: 68, special: 60, unit: "支" },
            { code: "CO02", name: "真威龍 千里追風油 45ml", orig: 68, special: 60, unit: "支" },
            { code: "CO03", name: "真威龍 風痛靈油 45ml", orig: 68, special: 60, unit: "支" },
            { code: "CO04", name: "真威龍 莪朮油 50ml", orig: 68, special: 60, unit: "支" },
            { code: "CO05", name: "真威龍 破痛油 45ml", orig: 55, special: 48, unit: "支" },
            { code: "CO06", name: "真威龍 黑鬼油 45ml", orig: 58, special: 51, unit: "支" },
            { code: "CO07", name: "真威龍 正紅花油 45ml", orig: 58, special: 51, unit: "支" },
            { code: "CO08", name: "真威龍 正白樹油 45ml", orig: 58, special: 51, unit: "支" },
            { code: "CO09", name: "真威龍 四季平安油 25ml", orig: 58, special: 51, unit: "支" },
            { code: "CO10", name: "真威龍 獅子油 35ml", orig: 55, special: 48, unit: "支" },
            { code: "CO12", name: "真威龍 驅風油 50ml", orig: 55, special: 48, unit: "支" }
          ]
        }
      ]
    },
    {
      id: "angong-nmn",
      title: "古寶安宮／NMN",
      short: "安宮／NMN",
      image: "assets/img/dimsum/sheet4-angong-nmn.jpg",
      sections: [
        {
          id: "an-angong",
          title: "安宮牛黃丸",
          note: "扣除工展會現金券折實價 $996／3盒（買2送1）平均 $332",
          bundles: [
            { id: "an-cu001-3", label: "扣券後 $996／3盒（買2送1）", setPrice: 996, setSize: 3 }
          ],
          items: [
            { code: "CU001", name: "古寶安宮牛黃丸（單件，一粒裝）", orig: 888, special: 538, unit: "盒" }
          ]
        },
        {
          id: "an-nmn-entry",
          title: "入門版 NMN",
          note: "$599／2盒（買1送1）",
          bundles: [
            { id: "an-za153-2", label: "$599／2盒（買1送1）", setPrice: 599, setSize: 2 }
          ],
          items: [
            { code: "ZA153", name: "CUPAL NMN 18000 Revive＋ 60粒", orig: 1199, special: null, unit: "盒", saleNote: "見套裝" }
          ]
        },
        {
          id: "an-nmn-silver",
          title: "（銀）NMN18000 PQQ1200 Ex 60'S",
          note: "扣除工展會現金券折實價 $1776／3盒（買2送1）平均 $592",
          bundles: [
            { id: "an-za155-3", label: "扣券後 $1776／3盒（買2送1）", setPrice: 1776, setSize: 3 }
          ],
          items: [
            { code: "ZA155", name: "（銀）NMN18000 PQQ1200 Ex 60'S", orig: 1988, special: 888, unit: "盒" }
          ]
        },
        {
          id: "an-nmn-purple",
          title: "日本製最高級 NMN",
          note: "扣除工展會現金券折實價 $2160／3盒（買2送1）平均 $720",
          bundles: [
            { id: "an-za169-3", label: "扣券後 $2160／3盒（買2送1）", setPrice: 2160, setSize: 3 }
          ],
          items: [
            { code: "ZA169", name: "（紫）HEXALUX NMN30000 妍亮鑽顏 100粒", orig: 2488, special: 1080, unit: "盒" }
          ]
        }
      ]
    },
    {
      id: "cupal-patch",
      title: "古寶貼／限購",
      short: "古寶貼／限購",
      image: "assets/img/dimsum/sheet5-cupal-patch.jpg",
      sections: [
        {
          id: "cp-limit",
          title: "限購 · 購買任何產品",
          items: [
            { code: "C0013", name: "ZA081 CUPAL 全效淨痘飲 14包（20270326）", orig: null, special: 240, unit: "盒", saleNote: "$240／2盒", packQty: 2, packPrice: 240 },
            { code: "C0014", name: "ZA094 古寶濕敏淨益生菌 28包（20270921）", orig: null, special: 300, unit: "盒", saleNote: "$300／2盒", packQty: 2, packPrice: 300 }
          ]
        },
        {
          id: "cp-set",
          title: "特別套裝",
          items: [
            { code: "JO002", name: "補適貼（大）1盒＋補適貼（細）2盒", orig: 155, special: 100, unit: "套" }
          ]
        },
        {
          id: "cp-pack",
          title: "原 PACK 優惠",
          items: [
            { code: "L0024", name: "補適貼（大）10片裝 × 24", orig: 1608, special: 1080, unit: "箱" }
          ]
        },
        {
          id: "cp-single",
          title: "散件",
          items: [
            { code: "CMPS", name: "古寶補適貼（細）10片", orig: 44, special: 35, unit: "盒" },
            { code: "CMPL", xCode: "CMPL/CMPLA", name: "古寶補適貼（大）10片", orig: 67, special: 55, unit: "盒" },
            { code: "ZA164", name: "金御一條根極速消痛滲透霜 100克", orig: 88, special: 65, unit: "盒" },
            { code: "ZA177", xCode: "ZA177/ZA177B", name: "古寶按摩膏 50克", orig: 84, special: 65, unit: "盒" },
            { code: "CU51", xCode: "CU51/CU51A", name: "古寶關節靈軟膏 50克", orig: 78, special: 65, unit: "盒" },
            { code: "ZA120A", xCode: "ZA124", name: "古寶釋痛肌腱噴霧 80毫升", orig: 94, special: 70, unit: "盒" }
          ]
        },
        {
          id: "cp-mix",
          title: "任選套裝 $150／3盒",
          note: "CMPL／CMPLA、ZA164、ZA177／ZA177B、CU51／CU51A、ZA120A 任選",
          bundles: [
            { id: "cp-mix-3", label: "$150／3盒", setPrice: 150, setSize: 3 }
          ],
          items: [
            { code: "CMPL", xCode: "CMPL/CMPLA", name: "古寶補適貼（大）10片（見散件）", orig: 67, special: 55, unit: "盒", displayOnly: true },
            { code: "ZA164", name: "金御一條根極速消痛滲透霜 100克（見散件）", orig: 88, special: 65, unit: "盒", displayOnly: true },
            { code: "ZA177", xCode: "ZA177/ZA177B", name: "古寶按摩膏 50克（見散件）", orig: 84, special: 65, unit: "盒", displayOnly: true },
            { code: "CU51", xCode: "CU51/CU51A", name: "古寶關節靈軟膏 50克（見散件）", orig: 78, special: 65, unit: "盒", displayOnly: true },
            { code: "ZA120A", xCode: "ZA124", name: "古寶釋痛肌腱噴霧 80毫升（見散件）", orig: 94, special: 70, unit: "盒", displayOnly: true }
          ]
        }
      ]
    },
    {
      id: "cupal-health",
      title: "古寶保健",
      short: "古寶保健",
      image: "assets/img/dimsum/sheet6-cupal-health.jpg",
      sections: [
        {
          id: "ch-lingzhi",
          title: "靈芝 & 蟲草 $598／2盒（買1送1）",
          bundles: [
            { id: "ch-lingzhi-2", label: "$598／2盒（買1送1）", setPrice: 598, setSize: 2 }
          ],
          items: [
            { code: "CP52", name: "靈芝皇 72粒", orig: null, special: 598, unit: "盒" },
            { code: "CPW014", name: "蟲草皇 72粒", orig: null, special: 598, unit: "盒" }
          ]
        },
        {
          id: "ch-designated",
          title: "指定保健產品 · 買3送1*",
          note: "任選買3送1*；「套」＝4盒（付3盒價）。＊代表要另外入 code，分番是哪一隻產品。用套裝掣落單必須入齊實際貨號先至可以結算；逐件入貨（貨號已在行上）仍然得。合計以單價×付費盒數估算，請職員核對。",
          bundles: [
            { id: "ch-b3g1", label: "買3送1*（1套＝付3盒價，得4盒）", setPrice: null, setSize: 4, bogoPay: 3, bogoGet: 4, useItemPrices: true, requirePicks: true }
          ],
          items: [
            { code: "ZA075", name: "CUPAL 逆肌齡白藜蘆醇 75粒", orig: null, special: 569, unit: "盒" },
            { code: "ZA118A", name: "CUPAL Beauty 褪黑透肌美白丸 60粒 EX", orig: null, special: 468, unit: "盒" },
            { code: "ZA172", name: "Cupal Fortigel 關絡健 28包", orig: null, special: 423, unit: "盒" },
            { code: "ZA094", name: "古寶濕敏淨益生菌 28包", orig: null, special: 399, unit: "盒" },
            { code: "CPW011", name: "樂肝健 80粒", orig: null, special: 380, unit: "盒" },
            { code: "CPW016", name: "活腦素 100粒", orig: null, special: 380, unit: "盒" },
            { code: "CPW003", name: "通脈紅麴 120粒", orig: null, special: 360, unit: "盒" },
            { code: "CPW004", name: "古寶威格爾 60粒", orig: null, special: 320, unit: "盒" },
            { code: "ZA186", xCode: "ZA141", name: "Phyric 補關節（UC II）", orig: null, special: 307, unit: "盒" },
            { code: "ZA119A", name: "古寶強腱肌活靈 60粒", orig: null, special: 299, unit: "盒" },
            { code: "ZA100A", name: "古寶宿立清益生菌 20粒", orig: null, special: 298, unit: "盒" },
            { code: "CPW010", name: "蜂膠素 100粒", orig: null, special: 295, unit: "盒" },
            { code: "CPW015", name: "冠軍藍莓 100粒", orig: null, special: 295, unit: "盒" },
            { code: "ZA160", name: "調理個腦 30包", orig: null, special: 295, unit: "盒" },
            { code: "ZA002", name: "南極磷蝦油丸 30粒", orig: null, special: 288, unit: "盒" },
            { code: "CPW020B", name: "古寶三合一關節靈 90粒", orig: null, special: 260, unit: "盒" },
            { code: "ZA157", name: "調理個肝 60粒", orig: null, special: 250, unit: "盒" },
            { code: "ZA081", name: "CUPAL 全效淨痘飲 14包", orig: null, special: 248, unit: "盒" },
            { code: "SWC05", name: "CUPAL 瑞士膠原蛋白美肌精華 165g（橙味）", orig: null, special: 238, unit: "盒" },
            { code: "CPW017", name: "速燒脂 60粒", orig: null, special: 235, unit: "盒" },
            { code: "CPW026", name: "免疫球蛋白片 80粒", orig: null, special: 220, unit: "盒" },
            { code: "VTM04", xCode: "VTM04/ZA188", name: "古寶液體鈣軟膠囊 100粒", orig: null, special: 205, unit: "盒" },
            { code: "ZA156A", name: "調理個腎 90粒", orig: null, special: 189, unit: "盒" },
            { code: "ZA158", name: "調理個心 60粒", orig: null, special: 188, unit: "盒" },
            { code: "CPW007", name: "卵磷脂 100粒", orig: null, special: 180, unit: "盒" },
            { code: "CPW019A", name: "古寶 rTG 精純魚油 100粒", orig: null, special: 180, unit: "盒" },
            { code: "ZA166", name: "古寶兒童魚油", orig: null, special: 179, unit: "盒" },
            { code: "CU30C", name: "古寶哥路牛初乳片 120片", orig: null, special: 168, unit: "盒" },
            { code: "ZA165", name: "調理個胃 60片", orig: null, special: 130, unit: "盒" },
            { code: "ZA154", name: "調理個肺 30包", orig: null, special: 129, unit: "盒" },
            { code: "CU22", name: "古寶海狗丸 60'S", orig: null, special: 116, unit: "盒" },
            { code: "BIF02", name: "成人腸道益生菌 20×2g", orig: null, special: 96, unit: "盒" },
            { code: "CPW005", name: "古寶開奶茶 10克×24", orig: null, special: 80, unit: "盒" },
            { code: "CPW006", name: "古寶七星茶 10克×24", orig: null, special: 80, unit: "盒" }
          ]
        }
      ]
    }
  ]
};
