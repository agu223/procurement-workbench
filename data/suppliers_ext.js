/* ============================================================
   采购工作台 · 数据层 2b：全球供应商 + 欧盟/匈牙利贸易商扩展
   ------------------------------------------------------------
   背景：原 63 家偏「欧洲本土制造商」，与基地实际采购名录重合度低。
   本文件补齐三类：
     ① 总部在美/日/中/加/韩但在欧洲有生产或销售主体的全球供应商
     ② 每家在欧洲的多个基地（城市 / 国家 / 工艺 / 产品 / 可供物料）
     ③ 非生产物料常用的欧盟大型贸易商、区域代理与匈牙利本地分销商
   评分维度：sc 规模 / pr 价格优势 / ld 供货时效 / cf 认证合规（0-100）
     kind = 1 生产商，2 代理商·分销商
     * 代理商的「规模」按渠道覆盖与库存深度评分，不与制造商营收直接比较
   真实性：标 v=1 的条目附公开来源，可复核；其余营收/规模/联系方式
     一律「待核验」，不编造具体数字。工厂清单为公开资料候选，
     需用实地拜访记录校正（见 tools/build_pool.js 的 CORRECTION_NOTE）。
   紧凑行格式（| 分隔）：
     id|名称|英文名|国家|总部|kind|sc|pr|ld|cf|tags(/分隔)|官网|工厂串|备注|v
   工厂串：城市~国家~工艺~产品~标签(/分隔)，多个工厂用 ; 分隔
   ============================================================ */
(function () {
  var RAW = [
    /* ---- 全球 Tier1 与整车材料（总部不限欧洲，只要在欧洲开展业务） ---- */
    'S64|Bosch 博世|Robert Bosch GmbH|DE/HU|Gerlingen, 德国 / Miskolc, 匈牙利|1|97|76|94|97|汽车/电子/电气/热管理/制动/总装/匈牙利/中欧/全球|bosch.com|Miskolc~HU~电机制造与总成装配~电机、发电机、雨刮电机、冷却风扇、ESP 与 eBike 驱动~电子/电气/热管理/制动;Budapest~HU~工程与采购服务中心~研发、测试、供应链管理~汽车/电子|已核验：Miskolc 工厂 2003 年投产、约 2,700 员工；博世在匈 8 家子公司、逾 17,000 员工（Bosch 匈牙利媒体服务 2023）|1',
    'S65|Continental 大陆集团|Continental AG|DE/HU|Hanover, 德国 / Budapest, 匈牙利|1|96|77|93|97|汽车/电子/电气/制动/总装/匈牙利/中欧/全球|continental.com|Budapest~HU~汽车电子制造~ECU、机电系统、显示与信息娱乐、混动控制单元~电子/电气;Veszprém~HU~传感器与制动电子~ABS/ESC、轮速/扭矩/凸轮轴/刹车片磨损传感器、IBS~电子/制动|已核验：Budapest 厂约 16,000 ㎡、年产近 1,200 万件；Veszprém 厂 1993 年起，ESC 全球能力中心（IPAR 4.0 平台）|1',
    'S66|ZF 采埃孚|ZF Friedrichshafen AG|DE/HU|Friedrichshafen, 德国 / Eger, 匈牙利|1|95|75|92|96|汽车/总装/制动/热管理/匈牙利/中欧/全球|zf.com|Eger~HU~变速箱与转向系统制造~8HP 自动变速箱、商用车手动/自动变速箱、转向系统~总装/制动;Budapest~HU~售后与工程服务中心~LEMFÖRDER/SACHS/TRW/WABCO 售后、研发与采购~汽车|已核验：ZF Hungária 1996 年成立，Eger 为主生产基地，2023 年第 100 万台 8HP 下线（ZF 匈牙利官网）|1',
    'S67|DENSO 电装|DENSO Corporation|JP/HU|Kariya, 日本 / Székesfehérvár, 匈牙利|1|95|80|90|96|汽车/电子/电气/热管理/总装/匈牙利/中欧/全球|denso.com|Székesfehérvár~HU~精密制造与总成~柴油泵、VCT 系统控制件、汽车电子与热管理部件~电子/热管理/总装;欧洲多基地~EU~按产品线分产~动力总成、热管理、驾驶辅助~汽车|已核验：DENSO Manufacturing Hungary 1997 年成立、逾 3,800 员工，为电装欧洲第 5 家工厂（DENSO 匈牙利官网）|1',
    'S68|Yazaki 矢崎|Yazaki Corporation|JP/DE|Tokyo, 日本 / 欧洲多国|1|92|84|86|92|汽车/线束/电子/电气/总装/全球|yazaki-group.com|欧洲多基地~DE/PL/CZ/RO/HU~线束装配与连接器制造~整车低压/高压线束、配电盒~线束/电气;中欧工程中心~EU~同步开发~线束设计与整车适配~汽车|日本总部，欧洲多国设厂，需按项目确认对应工厂与销售主体|0',
    'S69|Aisin 爱信|Aisin Corporation|JP/DE|Kariya, 日本 / 欧洲多国|1|93|80|85|94|汽车/总装/制动/热管理/全球|aisin.com|欧洲多基地~DE/FR/PL/HU~动力总成与车身件制造~变速箱、制动、门锁、天窗~总装/制动/热管理|日本总部，需按物料确认具体欧洲工厂|0',
    'S70|Magna 麦格纳|Magna International Inc.|CA/AT|Aurora, 加拿大 / Graz, 奥地利|1|96|78|90|96|汽车/金属/冲压/总装/注塑/全球|magna.com|Graz~AT~整车与总成制造~车身、底盘、外饰、座椅~冲压/注塑/总装;中欧多厂~AT/CZ/HU/SK~金属成形与装配~结构件、模具、内外饰~金属/模具|加拿大总部，奥地利 Graz 为欧洲核心基地，需按物料分流|0',
    'S71|FORVIA 佛瑞亚|FORVIA SE (Faurecia + HELLA)|FR/DE|Nanterre, 法国|1|95|80|89|96|汽车/注塑/总装/座椅/灯具/电子/全球|forvia.com|欧洲多基地~FR/DE/PL/CZ/HU~内外饰与座椅总成~仪表板、门板、座椅、排气、照明~注塑/总装/座椅/灯具|法德双总部集团，工厂与产品线需逐项对应|0',
    'S72|Plastic Omnium 彼欧|OPmobility / Plastic Omnium|FR|Levallois, 法国|1|90|82|88|92|汽车/注塑/总装/塑料/全球|plasticomnium.com|欧洲多基地~FR/DE/PL/HU/SK~注塑与涂装~保险杠、尾门、外饰、塑料件~注塑/塑料/总装|需按项目确认匈牙利或斯洛伐克配套工厂|0',
    'S73|Valeo 法雷奥|Valeo SE|FR|Paris, 法国|1|94|81|89|96|汽车/电子/电气/灯具/热管理/总装/全球|valeo.com|欧洲多基地~FR/DE/PL/CZ/HU/RO~电子与热管理制造~照明、空调、驱动、传感器~灯具/热管理/电子|需按产品线确认工厂|0',
    'S74|FORVIA HELLA 海拉|HELLA GmbH & Co. KGaA|DE|Lippstadt, 德国|1|91|80|88|95|汽车/灯具/电子/电气/总装/全球|hella.com|Lippstadt~DE~照明与电子制造~前照灯、尾灯、车身电子、传感器~灯具/电子;中欧多厂~CZ/PL/HU/SK~照明装配~车灯模组~灯具|需按项目确认工厂|0',
    'S75|Marelli 马瑞利|Marelli Holdings|JP/IT|Saitama, 日本 / Corbetta, 意大利|1|90|82|85|92|汽车/灯具/电子/电气/总装/全球|marelli.com|欧洲多基地~IT/DE/PL/FR/RO~照明与动力总成电子~车灯、仪表、ECU、排气~灯具/电子|日意双背景，需按物料确认工厂|0',
    'S76|Brose 博泽|Brose Fahrzeugteile SE & Co. KG|DE|Coburg, 德国|1|89|80|88|93|汽车/总装/电子/电气/注塑/全球|brose.com|欧洲多基地~DE/PL/CZ/HU/SK/RO~机电总成装配~车门系统、座椅骨架、车窗升降、电机~总装/电子|需按项目确认工厂|0',
    'S77|Webasto 伟巴斯特|Webasto SE|DE|Stockdorf, 德国|1|86|79|86|91|汽车/总装/热管理/注塑/全球|webasto.com|欧洲多基地~DE/PL/CZ/HU~天窗与热管理制造~天窗、加热、充电与电池热管理~热管理/总装|需按项目确认工厂|0',
    'S78|Lear 李尔|Lear Corporation|US/DE|Southfield, 美国 / 欧洲多国|1|93|83|85|93|汽车/总装/座椅/线束/电子/全球|lear.com|欧洲多基地~DE/PL/CZ/HU/RO/ES~座椅与电气分配系统~座椅总成、线束、配电盒~座椅/线束/总装|美国总部，匈牙利/罗马尼亚等设厂，需按项目确认|0',
    'S79|Autoliv 奥托立夫|Autoliv Inc.|SE/US|Stockholm, 瑞典|1|94|79|88|97|汽车/总装/安全件/电子/全球|autoliv.com|欧洲多基地~SE/DE/PL/HU/RO/FR~安全系统制造~安全气囊、安全带、方向盘~总装/电子|安全件切换需完整型式认证与 PPAP|0',
    'S80|Benteler 本特勒|BENTELER International AG|DE/AT|Salzburg, 奥地利 / Paderborn, 德国|1|88|80|85|92|汽车/金属/冲压/热管理/排气/全球|benteler.com|欧洲多基地~DE/AT/PL/CZ/HU/RO~金属成形与管件~结构件、底盘、排气、热管理管路~金属/冲压/热管理|需按物料确认工厂|0',
    'S81|Gestamp 海斯坦普|Gestamp Automoción S.A.|ES|Madrid, 西班牙|1|90|83|87|93|汽车/金属/冲压/模具/全球|gestamp.com|欧洲多基地~ES/DE/FR/PL/HU/SK~冲压与热成形~车身冲压件、热成形件、模具~冲压/金属/模具|需按项目确认工厂|0',
    'S82|voestalpine 奥钢联|voestalpine AG|AT|Linz, 奥地利|1|90|76|86|95|汽车/金属/板材/冲压/全球|voestalpine.com|Linz~AT~钢铁与板材生产~高强度钢、汽车板、卷料~金属/板材/冲压;中欧加工中心~AT/DE/PL/HU~分条与激光拼焊~定制板料~金属|需按牌号与到厂状态确认|0',
    'S83|thyssenkrupp Steel|thyssenkrupp Steel Europe AG|DE|Duisburg, 德国|1|92|75|85|95|汽车/金属/板材/冲压/全球|thyssenkrupp-steel.com|Duisburg~DE~热轧冷轧与镀层~车身钢板、镀锌卷料~金属/板材/冲压;欧洲加工网络~DE/PL/HU~剪切与配送~定尺板料~金属|需确认 T4/T6 之外的时效稳定性与表面处理|0',
    'S84|ArcelorMittal 安赛乐米塔尔|ArcelorMittal S.A.|LU|Luxembourg, 卢森堡|1|95|77|83|95|汽车/金属/板材/铝/冲压/全球|arcelormittal.com|欧洲多基地~DE/FR/BE/ES/PL~板材与铝板生产~汽车钢、铝板、镀层板~金属/板材/铝/冲压;中欧服务中心~PL/HU~分条与仓储~卷料配送~金属|需按牌号确认欧洲具体产线|0',
    'S85|Salzgitter 萨尔茨吉特|Salzgitter AG|DE|Salzburg, 德国|1|85|80|85|92|汽车/金属/板材/冲压/全球|salzgitter.de|Salzgitter~DE~钢铁与板材~汽车板、镀层卷料~金属/板材/冲压|需确认到厂状态|0',
    'S86|Novelis 诺贝丽斯|Novelis Inc. (Hindalco)|US/CH|Atlanta, 美国 / Sierre, 瑞士|1|91|78|84|93|汽车/铝/板材/冲压/全球|novelis.com|Sierre~CH~铝板轧制~汽车铝板、ABS 板~铝/板材/冲压;Nachterstedt~DE~铝回收与轧制~再生铝板卷~铝/板材|再生铝比例与碳足迹数据将影响 ELV / 电池法规达标|0',
    'S87|Norsk Hydro 挪威海德鲁|Norsk Hydro ASA|NO|Oslo, 挪威|1|89|78|83|93|汽车/铝/板材/金属/全球|hydro.com|欧洲多基地~NO/DE/FR/HU~铝挤压与轧制~铝型材、铝板、再生铝~铝/金属/板材|匈牙利有挤压基地，需按物料确认|0',
    'S88|Constellium 肯联铝业|Constellium SE|FR/CH|Paris, 法国 / Zurich, 瑞士|1|87|77|82|92|汽车/铝/板材/冲压/全球|constellium.com|欧洲多基地~FR/DE/CH/HU~铝板与挤压~车身铝板、结构件、电池壳料~铝/板材/冲压|需按合金与状态确认|0',
    'S89|AMAG 奥地利金属|AMAG Austria Metall AG|AT|Ranshofen, 奥地利|1|82|78|82|90|汽车/铝/板材/金属/全球|amag.at|Ranshofen~AT~铝板带与回收~汽车铝板、再生铝卷~铝/板材/金属|需按牌号确认|0',
    'S90|AGC Automotive 旭硝子|AGC Inc.|JP/BE|Tokyo, 日本 / Louvain-la-Neuve, 比利时|1|91|79|84|94|汽车/玻璃/总装/全球|agc-automotive.com|欧洲多基地~BE/FR/DE/PL/CZ/HU~玻璃深加工~前挡、侧窗、天窗、HUD 玻璃~玻璃|日本总部，需按项目确认工厂|0',
    'S91|NSG Pilkington 皮尔金顿|Nippon Sheet Glass Co., Ltd.|JP/GB|Tokyo, 日本 / St Helens, 英国|1|88|80|82|93|汽车/玻璃/总装/全球|pilkington.com|欧洲多基地~GB/DE/FR/PL/RO~汽车玻璃~夹层/钢化玻璃、加热与天线集成~玻璃|需按项目确认工厂|0',
    'S92|Fuyao Glass 福耀玻璃|Fuyao Glass Industry Group|CN/DE|Fuqing, 中国 / 欧洲基地|1|86|88|78|88|汽车/玻璃/总装/全球|fuyaogroup.com|欧洲基地~DE/HU(待核验)~玻璃深加工~汽车玻璃总成~玻璃|中国总部，欧洲设厂与销售主体，具体产能需实地核验|0',
    'S93|Guardian Industries 佳殿|Guardian Industries (Koch)|US/LU|Auburn Hills, 美国 / 卢森堡|1|84|79|80|90|汽车/玻璃/总装/全球|guardian.com|欧洲多基地~LU/DE/ES/PL/HU~浮法与深加工~汽车与建筑玻璃~玻璃|需按项目确认工厂|0',
    'S94|Goodyear 固特异|The Goodyear Tire & Rubber Company|US/LU|Akron, 美国 / Colmar-Berg, 卢森堡|1|90|80|83|93|汽车/轮胎/橡胶/全球|goodyear.eu|Colmar-Berg~LU~轮胎研发与生产~OE 配套轮胎~轮胎/橡胶;欧洲多厂~DE/PL/FR~轮胎制造~乘用与商用轮胎~轮胎|Euro 7 轮胎磨损微塑料测试方案需提前索取|0',
    'S95|Pirelli 倍耐力|Pirelli & C. S.p.A.|IT|Milan, 意大利|1|88|76|82|93|汽车/轮胎/橡胶/全球|pirelli.com|欧洲多厂~IT/DE/RO/HU~轮胎制造~高性能 OE 轮胎~轮胎/橡胶|需按项目确认工厂|0',
    'S96|Nokian Tyres 诺记|Nokian Tyres plc|FI|Nokia, 芬兰|1|78|77|80|90|汽车/轮胎/橡胶/全球|nokiantyres.com|Nokia~FI~轮胎制造~乘用与商用轮胎~轮胎/橡胶;欧洲配送~EU~仓储与配送~轮胎~轮胎|需按项目确认|0',
    'S97|Sumitomo Wiring 住友电装|Sumitomo Wiring Systems, Ltd.|JP|Yokohama, 日本|1|91|83|82|93|汽车/线束/电气/电子/全球|sws.co.jp|欧洲多基地~DE/PL/RO/HU/CZ~线束装配~整车线束、高压线束、连接器~线束/电气|日本总部，需按项目确认工厂|0',
    'S98|Furukawa Electric 古河电工|Furukawa Electric Co., Ltd.|JP|Tokyo, 日本|1|85|82|80|90|汽车/线束/电气/金属/全球|furukawa.co.jp|欧洲多基地~DE/PL/HU~线束与导体~线束、铜导体、连接器~线束/电气/金属|需按项目确认工厂|0',
    'S99|Leoni 莱尼|LEONI AG|DE|Nuremberg, 德国|1|86|84|84|91|汽车/线束/电气/电子/全球|leoni.com|欧洲多基地~DE/PL/RO/HU/SK/MA~线束系统~整车线束、高压线束~线束/电气|需按项目确认工厂|0',
    'S100|TE Connectivity 泰科|TE Connectivity Ltd.|CH/US|Schaffhausen, 瑞士|1|92|79|84|95|汽车/电气/线束/电子/全球|te.com|欧洲多基地~DE/PL/CZ/HU/RO~连接器制造~高压连接器、端子、传感器~电气/线束/电子|需按物料确认工厂|0',
    'S101|Molex 莫仕|Molex LLC (Koch)|US|Lisle, 美国|1|88|80|82|93|汽车/电气/线束/电子/全球|molex.com|欧洲多基地~DE/PL/IE~连接器与线束~连接器、天线、线束组件~电气/线束|需按物料确认工厂|0',
    'S102|Amphenol 安费诺|Amphenol Corporation|US|Wallingford, 美国|1|89|79|81|92|汽车/电气/线束/电子/全球|amphenol.com|欧洲多基地~DE/FR/PL/CZ~连接器制造~高压与信号连接器~电气/线束|需按物料确认工厂|0',
    'S103|Kostal 科世达|Leopold Kostal GmbH & Co. KG|DE|Lüdenscheid, 德国|1|84|80|84|92|汽车/电气/电子/总装/全球|kostal.com|欧洲多基地~DE/PL/RO/HU~机电与电子制造~开关、控制器、连接器~电气/电子|需按项目确认工厂|0',
    'S104|Dow 陶氏|Dow Inc.|US/DE|Midland, 美国 / 欧洲多基地|1|94|77|82|95|化工/胶/塑料/橡胶/油品/全球|dow.com|欧洲多基地~DE/NL/BE/FR/PL~聚合物与胶粘剂~结构胶、密封胶、聚氨酯~化工/胶/塑料|需按牌号确认工厂|0',
    'S105|Wacker Chemie 瓦克|Wacker Chemie AG|DE|Munich, 德国|1|88|78|83|94|化工/胶/涂料/塑料/全球|wacker.com|欧洲多基地~DE/NO/PL~有机硅与聚合物~密封胶、VAE 乳液、硅树脂~化工/胶/涂料|需按牌号确认工厂|0',
    'S106|Covestro 科思创|Covestro AG|DE|Leverkusen, 德国|1|91|77|82|95|化工/塑料/涂料/胶/全球|covestro.com|欧洲多基地~DE/NL/BE/ES~聚合物生产~聚碳酸酯、聚氨酯、涂料树脂~塑料/涂料/化工|需按牌号确认工厂|0',
    'S107|Evonik 赢创|Evonik Industries AG|DE|Essen, 德国|1|90|76|81|94|化工/涂料/塑料/辅料/全球|evonik.com|欧洲多基地~DE/BE/FR/PL~特种化学品~涂料助剂、消泡剂、表面处理~化工/涂料/辅料|需按牌号确认工厂|0',
    'S108|H.B. Fuller 富乐|H.B. Fuller Company|US|Vadnais Heights, 美国|1|84|82|78|90|化工/胶/涂料/全球|hbfuller.com|欧洲多基地~DE/FR/PL/IT~胶粘剂生产~结构胶、热熔胶、密封胶~化工/胶|美国总部，需按牌号确认欧洲工厂|0',
    'S109|Jowat 胶王|Jowat SE|DE|Detmold, 德国|1|76|82|84|88|化工/胶/涂料/包装耗材/欧洲|jowat.com|Detmold~DE~胶粘剂生产~热熔胶、PUR、木工与包装胶~化工/胶/包装耗材|需按牌号确认|0',
    'S110|Dörken 德尔肯|Ewald Dörken AG|DE|Herdecke, 德国|1|78|80|82|91|紧固件/涂料/金属/表面处理/欧洲|doerken.de|Herdecke~DE~表面处理与涂层~锌片涂层、紧固件防腐~紧固件/涂料/金属|表面处理服务需确认外协还是自有产线|0',
    'S111|Sherwin-Williams 宣伟|The Sherwin-Williams Company|US|Cleveland, 美国|1|92|79|79|92|涂料/化工/辅料/全球|sherwin-williams.com|欧洲多基地~DE/FR/PL/IT~涂料生产~工业涂料、粉末涂料~涂料/化工|美国总部，需按物料确认欧洲工厂|0',
    'S112|Kansai Paint 关西涂料|Kansai Paint Co., Ltd.|JP|Osaka, 日本|1|86|82|79|92|涂料/化工/汽车/全球|kansai.co.jp|欧洲多基地~DE/ES/PL/IT~汽车涂料~电泳漆、中涂、面漆~涂料/化工|日本总部，需按物料确认工厂|0',
    'S113|Nippon Paint 日本涂料|Nippon Paint Holdings|JP|Osaka, 日本|1|87|82|79|92|涂料/化工/汽车/全球|nipponpaint.com|欧洲多基地~DE/FR/PL/IT~汽车与工业涂料~电泳、面漆、前处理配套~涂料/化工|日本总部，需按物料确认工厂|0',
    /* ---- 紧固件与金属件（全球 + 欧洲专业厂） ---- */
    'S114|Würth 伍尔特集团|Adolf Würth GmbH & Co. KG|DE/HU|Künzelsau, 德国|2|93|86|95|92|紧固件/手工具/劳保/MRO/贸易/分销/匈牙利/中欧/全球|wuerth.com|Künzelsau~DE~中央仓储与紧固件的分销~螺栓、工具、化学耗材、劳保~紧固件/手工具/MRO;匈牙利本地主体~HU~区域仓储与销售~紧固件、工具、耗材本地现货~紧固件/MRO/本地现货|已核验：德国 400+ 分支、泛欧目录分销；Hoffmann/RS 等资料交叉印证|1',
    'S115|Bossard 柏中|Bossard Holding AG|CH|Zug, 瑞士|1|82|84|90|93|紧固件/金属/贸易/分销/全球|bossard.com|欧洲多基地~CH/DE/PL/CZ/HU~紧固件制造与物流~螺栓、螺母、装配紧固方案~紧固件/金属;区域物流中心~EU~智能仓储与配送~紧固件补货~紧固件/本地现货|瑞士总部，兼制造与分销，需按物料确认|0',
    'S116|Böllhoff 博尔豪夫|Wilhelm Böllhoff GmbH & Co. KG|DE|Bielefeld, 德国|1|82|80|86|92|紧固件/金属/铆接/欧洲|boellhoff.com|欧洲多基地~DE/PL/CZ/HU~紧固件与铆接技术~拉铆螺母、自攻钉、铆钉~紧固件/金属|需按物料确认工厂|0',
    'S117|KAMAX 卡迈克斯|KAMAX Holding GmbH & Co. KG|DE|Obertshausen, 德国|1|83|78|85|94|紧固件/金属/汽车/欧洲|kamax.com|欧洲多基地~DE/ES/CZ~高强度紧固件~发动机与底盘高强度螺栓~紧固件/金属|需按物料确认工厂|0',
    'S118|Nedschroef 内德史罗夫|Nedschroef Holding B.V.|NL|Helmond, 荷兰|1|80|79|83|92|紧固件/金属/汽车/欧洲|nedschroef.com|欧洲多基地~NL/DE/ES/SE~冷镦与热处理~汽车螺栓、螺母~紧固件/金属|需按物料确认工厂|0',
    'S119|Bulten 布尔滕|Bulten AB|SE|Gothenburg, 瑞典|1|77|80|82|90|紧固件/金属/汽车/欧洲|bulten.com|欧洲多基地~SE/DE/PL/HU~紧固件生产与配送~螺栓、螺母、垫圈~紧固件/金属|需按物料确认工厂|0',
    'S120|LISI Automotive 里西|LISI S.A.|FR|Dijon, 法国|1|84|78|82|94|紧固件/金属/汽车/欧洲|lisi-group.com|欧洲多基地~FR/DE/PL/CZ~紧固件与卡扣~螺栓、卡扣、塑料紧固件~紧固件/塑料|需按物料确认工厂|0',
    'S121|Agrati 阿格拉蒂|Agrati Group|IT|Milan, 意大利|1|79|81|82|90|紧固件/金属/汽车/欧洲|agrati.com|欧洲多基地~IT/ES/PL/HU~紧固件制造~螺栓、螺母、自攻钉~紧固件/金属|需按物料确认工厂|0',
    'S122|SFS Group 西斯|SFS Group AG|CH|Heerbrugg, 瑞士|1|82|79|84|93|紧固件/金属/塑料/欧洲|sfs.com|欧洲多基地~CH/DE/AT/PL/CZ~精密紧固件~自攻钉、盲铆件、塑料卡扣~紧固件/塑料|需按物料确认工厂|0',
    'S123|EJOT 艾尤特|EJOT Holding GmbH & Co. KG|DE|Bad Berleburg, 德国|1|80|80|85|92|紧固件/塑料/金属/欧洲|ejot.com|欧洲多基地~DE/PL/CZ/HU~紧固件与塑料件~自攻钉、塑料卡扣、扎带~紧固件/塑料|需按物料确认工厂|0',
    'S124|TR Fastenings|Trifast plc|GB|Uckfield, 英国|2|76|86|88|86|紧固件/贸易/分销/欧洲|trfastenings.co.uk|英国与欧洲配送中心~GB/DE/PL/HU~库存与分拨~螺栓、螺母、垫圈、铆钉~紧固件/本地现货|英国上市分销集团，需按物料确认库存|0',
    'S125|ITW Fasteners|Illinois Tool Works Inc.|US|Glenview, 美国|1|90|80|80|92|紧固件/塑料/金属/汽车/全球|itw.com|欧洲多基地~DE/FR/IT/PL/HU~紧固件与塑料件~塑料卡扣、扎带、自攻钉~紧固件/塑料|美国总部，需按物料确认工厂|0',
    'S126|Prec-Cast 匈牙利压铸|Prec-Cast Öntödei Kft.|HU|Sátoraljaújhely, 匈牙利|1|68|86|94|90|金属/铝/冲压/模具/匈牙利/中欧|wolf-industries.group|Sátoraljaújhely~HU~高压压铸与机加~铝压铸结构件、CNC 加工、热处理、粉末喷涂~金属/铝/模具|已核验：匈牙利 Sátoraljaújhely 压铸厂，200–3,000t 压铸机，IATF 16949 / TISAX（2026 匈牙利汽车制造展参展商资料）|1',
    'S127|Cor.Tubi 排气系统|Cor.Tubi S.R.L.|RO|Romania|1|66|86|90|86|金属/排气/热管理/中欧| cortubi.ro |罗马尼亚工厂~RO~管件加工与焊接~3D 激光切割、CNC 弯管、MIG/TIG 焊接、排气总成~金属/热管理|已核验：罗马尼亚排气与管件加工厂，30+ 年历史（2026 展会参展商资料）|1',
    /* ---- 计量 / 检测 / 仪器品牌（全球，非生产物料核心） ---- */
    'S128|Mitutoyo 三丰|Mitutoyo Corporation|JP/DE|Kawasaki, 日本 / Neuss, 德国|1|92|72|84|96|计量/检测/仪器/量具/校准/汽车/全球|mitutoyo.eu|欧洲多基地~DE/PL/CZ/HU~量具制造与校准~卡尺、千分尺、三坐标、轮廓仪~计量/仪器/校准|日本总部，欧洲有校准实验室，需确认匈牙利服务主体|0',
    'S129|Mahr 马尔|Mahr GmbH|DE|Göttingen, 德国|1|83|76|85|95|计量/检测/仪器/量具/校准/欧洲|mahr.com|Göttingen~DE~精密量具制造~粗糙度仪、卡尺、千分尺、齿轮测量~计量/仪器/校准|需确认匈牙利代理|0',
    'S130|Hexagon / TESA 海克斯康|Hexagon AB / TESA SA|SE/CH|Stockholm, 瑞典 / Renens, 瑞士|1|93|72|82|96|计量/检测/仪器/量具/软件/校准/全球|hexagonmi.com|欧洲多基地~CH/DE/IT/PL~量具与测量系统~三坐标、影像仪、量具、计量软件~计量/仪器/软件/校准|需确认匈牙利服务主体|0',
    'S131|ZEISS 蔡司|Carl Zeiss AG|DE|Oberkochen, 德国|1|94|70|80|97|计量/检测/仪器/软件/校准/全球|zeiss.com|Oberkochen~DE~工业测量与光学~三坐标、工业 CT、显微与光学测量~计量/仪器/软件|校准证书需按 ISO/IEC 17025 索取|0',
    'S132|Renishaw 雷尼绍|Renishaw plc|GB|Wotton-under-Edge, 英国|1|86|72|82|95|计量/检测/仪器/校准/全球|renishaw.com|英国与欧洲基地~GB/DE/PL~测量与校准系统~测头、激光干涉仪、光栅~计量/仪器/校准|需确认匈牙利代理|0',
    'S133|KEYENCE 基恩士|Keyence Corporation|JP/DE|Osaka, 日本 / Neu-Isenburg, 德国|1|91|70|88|93|检测/仪器/传感器/电子/全球|keyence.eu|欧洲直销与技术支持~DE/PL/CZ/HU/RO~传感器与视觉系统~激光位移、视觉检测、测量显微镜~检测/仪器/电子|日本总部，欧洲以直销为主，需确认本地主体|0',
    'S134|SICK 西克|SICK AG|DE|Waldkirch, 德国|1|88|74|86|95|检测/仪器/传感器/安防/全球|sick.com|欧洲多基地~DE/PL/CZ/HU~传感器制造~光电、激光、安全光幕、编码器~检测/仪器/安防|需按物料确认工厂|0',
    'S135|Balluff 巴鲁夫|Balluff GmbH|DE|Neuhausen, 德国|1|82|76|85|93|检测/仪器/传感器/电子/全球|balluff.com|欧洲多基地~DE/PL/HU~传感器与工业网络~接近开关、RFID、IO-Link~检测/仪器/电子|需按物料确认工厂|0',
    'S136|ifm 易福门|ifm electronic gmbh|DE|Essen, 德国|1|84|80|86|92|检测/仪器/传感器/电子/全球|ifm.com|欧洲多基地~DE/PL/RO/HU~传感器制造~压力/温度/流量传感器、视觉~检测/仪器/电子|需按物料确认工厂|0',
    'S137|WIKA 威卡|WIKA Alexander Wiegand SE & Co. KG|DE|Klingenberg, 德国|1|84|78|84|96|计量/检测/仪器/校准/能源/全球|wika.com|Klingenberg~DE~压力与温度测量~压力表、变送器、校准仪~计量/仪器/校准/能源|需索取 DAkkS / ISO 17025 校准证书|0',
    'S138|Endress+Hauser 恩德斯豪斯|Endress+Hauser Group|CH|Reinach, 瑞士|1|89|72|82|96|计量/检测/仪器/校准/能源/全球|endress.com|欧洲多基地~CH/DE/FR/PL/HU~过程仪表~流量计、液位、分析仪表~计量/仪器/校准|需按工况选型号并索取校准证书|0',
    'S139|Testo 德图|Testo SE & Co. KGaA|DE|Titisee-Neustadt, 德国|1|80|76|84|94|计量/检测/仪器/校准/能源/全球|testo.com|Titisee-Neustadt~DE~便携式测量仪~温湿度、烟气、压差、热像仪~计量/仪器/校准|需索取校准证书|0',
    'S140|Fluke 福禄克|Fluke Corporation (Fortive)|US/NL|Everett, 美国 / 欧洲配送|1|90|76|88|96|计量/检测/仪器/校准/电子/全球|fluke.com|欧洲校准与配送中心~NL/DE/GB~电测量与校准~万用表、钳表、温度与压力校准器~计量/仪器/校准|校准证书需 ISO/IEC 17025|0',
    'S141|Keysight 是德科技|Keysight Technologies, Inc.|US|Santa Rosa, 美国|1|90|68|78|95|计量/检测/仪器/电子/软件/全球|keysight.com|欧洲多基地~DE/GB/PL~电子测量~示波器、频谱仪、电源~计量/仪器/电子|需按型号确认交期|0',
    'S142|Kistler 奇石乐|Kistler Group|CH|Winterthur, 瑞士|1|82|70|80|95|计量/检测/仪器/校准/全球|kistler.com|欧洲多基地~CH/DE/PL~压电测量~力/压力/扭矩传感器、数据采集~计量/仪器/校准|需索取校准证书|0',
    'S143|HBK / HBM|Hottinger Brüel & Kjær (HBK)|DE/GB|Darmstadt, 德国|1|84|70|80|95|计量/检测/仪器/校准/全球|hbkworld.com|欧洲多基地~DE/GB/PL~应变与声学测量~力传感器、应变片、数据采集~计量/仪器/校准|需索取校准证书|0',
    'S144|Mettler-Toledo 梅特勒托利多|Mettler-Toledo International Inc.|CH/US|Greifensee, 瑞士|1|91|72|84|96|计量/检测/仪器/实验室/校准/全球|mt.com|欧洲多基地~CH/DE/PL/HU~精密称量与分析~天平、pH、滴定、工业称重~计量/实验室/校准|需索取校准证书|0',
    'S145|Sartorius 赛多利斯|Sartorius AG|DE|Göttingen, 德国|1|87|70|80|95|计量/实验室/仪器/校准/全球|sartorius.com|欧洲多基地~DE/FR/PL~实验室称量~天平、移液、过滤与生物反应器~计量/实验室/仪器|需索取校准证书|0',
    'S146|FARO 法如|FARO Technologies, Inc.|US|Lake Mary, 美国|1|83|72|78|92|计量/检测/仪器/软件/全球|faro.com|欧洲多基地~DE/GB/PL~便携式 3D 测量~三坐标测量臂、激光跟踪仪、3D 扫描~计量/仪器/软件|2026 年起匈牙利由 Werth Magyarország 独家代理，需按渠道询价|0',
    'S147|Creaform 形创|Creaform Inc. (AMETEK)|CA|Lévis, 加拿大|1|78|72|78|91|计量/检测/仪器/软件/全球|creaform3d.com|欧洲服务与校准~DE/FR/PL~便携式 3D 扫描~手持扫描仪、逆向工程软件~计量/仪器/软件|匈牙利经 Werth Magyarország 代理|0',
    'S148|Aberlink|Aberlink Ltd|GB|Gloucestershire, 英国|1|68|82|80|88|计量/检测/仪器/软件/欧洲|aberlink.co.uk|英国工厂~GB~三坐标制造~CMM、测量软件~计量/仪器/软件|匈牙利经 Werth Magyarország 代理|0',
    'S149|Werth Messtechnik 维尔特|Werth Messtechnik GmbH|DE|Giessen, 德国|1|76|70|78|94|计量/检测/仪器/校准/全球|werth.de|Giessen~DE~多传感器与工业 CT~三坐标、工业 CT、光学测量~计量/仪器/校准|匈牙利由 Werth Magyarország 独家代理|0',
    'S150|INSIZE 英示|INSIZE Co., Ltd.|CN/ES|Suzhou, 中国 / Derio, 西班牙|1|80|90|80|88|计量/检测/仪器/量具/校准/全球|insize.com|Derio~ES~欧洲主体与仓储~卡尺、千分尺、高度规、硬度计~计量/量具/仪器;Ivančice~CZ~捷克仓与展示中心~量具库存、技术支持、培训与售后~计量/量具/校准|已核验：INSIZE EUROPE S.L. 位于 Aresti 8, 48160 Derio, Spain；INSIZE Czech 对 CZ/SK/HU/AT 独家分销并设大仓（insize-eu.com 联系页 / INSIZE Czech 官方说明）|1',
    'S151|KERN & SOHN 科恩|KERN & SOHN GmbH|DE|Balingen, 德国|1|72|84|84|92|计量/检测/仪器/量具/校准/欧洲|kern-sohn.com|Balingen~DE~称量与校准~天平、砝码、校准服务~计量/量具/校准|提供 DAkkS 校准证书，需按型号确认|0',
    /* ---- 欧盟大型贸易商 / 区域代理 / 匈牙利本地分销（非生产物料重点） ---- */
    'S152|INSIZE Czech 英示捷克|INSIZE Czech s.r.o.|CZ/HU|Ivančice, 捷克|2|70|92|96|90|计量/量具/仪器/校准/贸易/分销/代理/匈牙利/中欧/本地现货|insize.cz|Ivančice~CZ~区域总仓与展示中心~量具库存、校准支持、培训与售后~计量/量具/校准/本地现货;匈牙利覆盖~HU~独家分销与技术服务~卡尺、千分尺、高度规、硬度计~计量/量具/代理|已核验：Krumlovská 1454/26, Ivančice；官方说明对 CZ/SK/HU/AT 独家分销、捷克设大仓与 Showroom|1',
    'S153|INSIZE Europe|INSIZE EUROPE S.L.|ES|Derio, 西班牙|2|72|90|88|90|计量/量具/仪器/贸易/分销/代理/欧洲|insize-eu.com|Derio~ES~欧洲总部与仓储~全系列量具欧洲分拨~计量/量具/代理|已核验：Aresti No 8, 48160 Derio, Spain；europe@insize.com|1',
    'S154|INSIZE Poland|INSIZE POLAND Sp. z o.o.|PL|Pruszków, 波兰|2|66|90|88|88|计量/量具/仪器/贸易/分销/代理/中欧|insize.pl|Pruszków~PL~区域仓与销售~量具分销，覆盖波兰与波罗的海~计量/量具/代理|已核验：Al. Jerozolimskie 439, 05-800 Pruszków（insize-eu.com 联系页）|1',
    'S155|Werth Magyarország 维尔特匈牙利|Werth Magyarország Kft.|HU|Monor, 匈牙利|2|74|76|96|94|计量/检测/仪器/校准/贸易/分销/代理/匈牙利/中欧/本地现货|werth.hu|Monor~HU~区域总部与演示/服务中心~三坐标、工业 CT、光学与多传感器系统、3D 扫描、培训与校准~计量/仪器/校准/本地现货|已核验：2010 年成立、Monor 总部；独家代理 Werth / Aberlink / Creaform / Metrologic / TZTEK / Unicomp，2026 年起 FARO；服务 1,700+ 企业客户（2026 匈牙利汽车制造展参展资料）|1',
    'S156|Microdis International|Microdis International Kft.|HU|Hungary|2|66|88|94|86|电气/电子/线束/IT/贸易/分销/代理/匈牙利/中欧/本地现货|microdis.hu|匈牙利仓与线束加工~HU~电子元件分销与小批量线束~连接器、继电器、线缆、工业计算机~电气/电子/线束/本地现货|已核验：2003 年起匈牙利电子元件分销商，代理 LEAR / JST / Panduit / Brady / Fischer Connector 等（2026 展会参展资料）|1',
    'S157|RS Group / RS Components|RS Group plc|GB/HU|London, 英国 / 匈牙利站|2|94|84|94|92|MRO/电气/电子/手工具/计量/劳保/贸易/分销/匈牙利/中欧/本地现货/全球|rs-online.com|英国中央仓~GB~工业与电子目录分销~电气、自动化、测试仪器、工具、紧固件~MRO/电气/计量/本地现货;匈牙利本地站~HU~在线目录与本地配送~百万级 SKU 次日达~MRO/本地现货|已核验：RS 国家列表含 Hungary；泛欧目录与本地化配送（rs-online.com 国家列表）|1',
    'S158|Distrelec (RS Group)|Distrelec Group AG|CH/HU|Nänikon, 瑞士 / 匈牙利站|2|84|86|92|90|MRO/电气/电子/计量/自动化/贸易/分销/匈牙利/中欧/本地现货|distrelec.com|瑞士与中欧仓~CH/DE~技术元件目录分销~自动化、测量技术、IT 与配件~MRO/电气/计量/本地现货;匈牙利本地站~HU~本地商店与配送~工业元件~MRO/本地现货|已核验：Distrelec 属 RS Group，本地商店列表含 Hungary / Magyarország（distrelec.com 全球站）|1',
    'S159|Conrad Electronic|Conrad Electronic SE|DE/CZ|Hirschau, 德国 / Prague, 捷克|2|88|86|90|90|MRO/电气/电子/计量/手工具/贸易/分销/中欧/本地现货|conrad.com|Hirschau~DE~目录分销与电商~测量技术、工具、电子元件~MRO/计量/电气/本地现货;Prague~CZ~中东欧区域运营~企业采购、校准服务、线束定制~MRO/校准/本地现货|已核验：3500+ 品牌、百万级 SKU，提供专业校准与电子采购对接；斯洛伐克/捷克由布拉格区域运营（automa.net 公司资料）|1',
    'S160|Hoffmann Group 霍夫曼集团|Hoffmann SE|DE/HU|Munich, 德国 / 匈牙利站|2|89|80|92|95|手工具/量具/计量/刀具/磨料/劳保/MRO/贸易/分销/匈牙利/中欧/本地现货/校准服务|hoffmann-group.com|Munich~DE~中央物流与计量中心~GARANT / HOLEX 工具、量具、刀具~手工具/计量/刀具/本地现货;德国最大校准实验室~DE~DAkkS 认可校准~量具校准、测试器具管理、软件~计量/校准/校准服务;匈牙利本地站~HU~本地销售与技术服务~工具与计量方案~MRO/本地现货|已核验：有 Magyarország 本地站；代理 Mahr / TESA / Mitutoyo / Zeiss，自有 GARANT/HOLEX；德国最大 DAkkS 校准实验室（hoffmann-group.com 计量技术页）|1',
    'S161|Würth Hungária|Würth Hungária Kft.|HU/DE|Hungary|2|80|86|96|90|紧固件/手工具/劳保/MRO/化工/贸易/分销/匈牙利/中欧/本地现货|wuerth.hu|匈牙利中央仓与分支网络~HU~本地库存与现场补货~紧固件、工具、化学耗材、劳保~紧固件/MRO/本地现货|已核验：Würth 集团德国 400+ 分支、泛欧分销；匈牙利本地主体需按实际对接口确认|1',
    'S162|Farnell / element14|Farnell (Avnet)|GB|Leeds, 英国|2|86|84|88|90|电气/电子/计量/IT/贸易/分销/欧洲/本地现货|farnell.com|英国与中欧仓~GB/PL/DE~电子与测试仪器分销~半导体、无源件、测试仪器~电气/电子/计量/本地现货|需确认匈牙利本地开票主体|0',
    'S163|Mouser Electronics|Mouser Electronics, Inc.|US/NL|Mansfield, 美国 / 欧洲仓|2|84|82|86|90|电气/电子/计量/贸易/分销/全球/本地现货|mouser.com|欧洲中央仓~NL/DE~电子元件分销~半导体、连接器、测试仪器~电气/电子/本地现货|美国总部，欧洲仓发货，需确认匈牙利开票与关税|0',
    'S164|Digi-Key Electronics|Digi-Key Electronics|US/NL|Thief River Falls, 美国 / 欧洲仓|2|84|82|86|90|电气/电子/计量/贸易/分销/全球/本地现货|digikey.com|欧洲配送中心~NL/DE~电子元件目录分销~半导体、无源件、工具~电气/电子/本地现货|需确认匈牙利开票与关税|0',
    'S165|TME 波兰|TME Transfer Multisort Elektronik Sp. z o.o.|PL|Łódź, 波兰|2|78|90|90|88|电气/电子/计量/手工具/贸易/分销/中欧/本地现货|tme.eu|Łódź~PL~中央仓与分销~电子元件、测量仪器、工具~电气/电子/计量/本地现货|波兰总部，中东欧配送时效好，价格优势明显|0',
    'S166|Bürklin Elektronik|Bürklin GmbH & Co. KG|DE|Munich, 德国|2|70|84|88|88|电气/电子/计量/贸易/分销/欧洲/本地现货|buerklin.com|Munich~DE~电子与测试仪器分销~连接器、电缆、测试仪器~电气/电子/计量/本地现货|需确认匈牙利配送|0',
    'S167|Reichelt Elektronik|Reichelt Elektronik GmbH & Co. KG|DE|Sande, 德国|2|72|92|86|86|电气/电子/IT/贸易/分销/欧洲/本地现货|reichelt.de|Sande~DE~中央仓与电商~电子元件、低成本耗材、IT 配件~电气/电子/IT/本地现货|价格优势明显，需确认批量供货能力|0',
    'S168|item Industrietechnik|item Industrietechnik GmbH|DE|Solingen, 德国|2|76|78|88|90|固资/设备/工装/物流/贸易/分销/欧洲|item24.com|Solingen~DE~铝型材与装配系统~工装框架、输送线、工作台~固资/设备/物流|需按项目确认交期与安装服务|0',
    'S169|Hahn+Kolb|HAHN+KOLB Werkzeuge GmbH|DE|Ludwigsburg, 德国|2|76|82|88|90|手工具/量具/刀具/计量/设备/贸易/分销/欧洲/本地现货|hahn-kolb.de|Ludwigsburg~DE~工具与计量目录分销~刀具、量具、机床附件~手工具/计量/刀具/本地现货|需确认匈牙利配送|0',
    'S170|Lyreco 乐瑞科|Lyreco Group|FR|Marly, 法国|2|86|86|92|86|办公/清洁/劳保/后勤/包装耗材/贸易/分销/欧洲/本地现货|lyreco.com|欧洲配送网络~FR/DE/PL/HU~办公与劳保用品~文具、纸品、清洁、劳保~办公/清洁/劳保/本地现货|泛欧办公用品分销，需确认匈牙利本地主体|0',
    'S171|Manutan 曼努坦|Manutan International S.A.|FR|Paris, 法国|2|82|86|88|86|办公/后勤/物流/仓储/贸易/分销/欧洲/本地现货|manutan.com|欧洲多仓~FR/DE/PL/IT~MRO 与办公后勤~办公家具、仓储、物流器具~办公/后勤/物流/本地现货|需确认匈牙利配送|0',
    'S172|Rubix 鲁比克斯|Rubix Group|GB/FR|London, 英国|2|88|84|92|90|MRO/手工具/劳保/刀具/紧固件/贸易/分销/欧洲/中欧/本地现货|rubix.com|欧洲多国分支~GB/FR/DE/PL/HU/RO~工业维护与 MRO~工具、劳保、紧固件、刀具~MRO/手工具/劳保/本地现货|原 Brammer / IPH 集团合并，泛欧网络，需确认匈牙利主体|0',
    'S173|ERIKS|ERIKS N.V.|NL|Utrecht, 荷兰|2|82|80|90|91|MRO/密封/橡胶/塑料/流体/贸易/分销/欧洲/本地现货|eriks.com|欧洲多基地~NL/DE/BE/PL/HU~密封与流体技术分销~O 型圈、密封件、软管、阀门~MRO/橡胶/塑料/本地现货|需确认匈牙利主体|0',
    'S174|Brenntag 布伦塔格|Brenntag SE|DE|Essen, 德国|2|94|84|92|92|化工/油品/清洗/涂料/贸易/分销/匈牙利/中欧/全球/本地现货|brenntag.com|欧洲多仓~DE/PL/HU/RO~化学品分销与混配~工业清洗剂、溶剂、油品、水处理药剂~化工/油品/清洗/本地现货|全球化学品分销龙头，需按品名确认本地仓与 SDS|0',
    'S175|IMCD|IMCD N.V.|NL|Rotterdam, 荷兰|2|88|82|88|91|化工/涂料/塑料/胶/贸易/分销/欧洲/本地现货|imcdgroup.com|欧洲多仓~NL/DE/PL/HU~特种化学品分销~涂料助剂、胶粘剂、添加剂~化工/涂料/胶/本地现货|需按品名确认本地仓|0',
    'S176|Azelis 阿泽利斯|Azelis Group N.V.|BE|Antwerp, 比利时|2|86|82|88|90|化工/涂料/胶/食品/贸易/分销/欧洲/本地现货|azelis.com|欧洲多仓~BE/DE/PL/HU~特种化学品与配料~涂料、胶、清洗与后勤化学品~化工/涂料/胶/本地现货|需按品名确认本地仓|0',
    'S177|Biesterfeld 比斯特菲尔德|Biesterfeld SE|DE|Hamburg, 德国|2|80|82|86|90|化工/塑料/胶/贸易/分销/欧洲/本地现货|biesterfeld.com|欧洲多仓~DE/PL/CZ/HU~塑料与化学品分销~工程塑料、助剂、胶粘剂~化工/塑料/胶/本地现货|需按品名确认本地仓|0',
    'S178|Antalis 安塔利斯|Antalis S.A. (Kokusai Pulp & Paper)|FR/JP|Levallois, 法国|2|84|88|90|86|办公/包装耗材/标识/纸品/贸易/分销/欧洲/本地现货|antalis.com|欧洲多仓~FR/DE/PL/HU/CZ~纸品与包装分销~办公纸、包装材料、标签与展示物料~办公/包装耗材/标识/本地现货|需确认匈牙利主体|0',
    'S179|Raja Group 拉雅|Raja S.A.S.|FR|Paris, 法国|2|80|90|88|84|包装耗材/标识/办公/后勤/贸易/分销/欧洲/本地现货|raja.com|欧洲多仓~FR/DE/PL/IT/ES~包装用品分销~纸箱、胶带、缠绕膜、标签~包装耗材/标识/本地现货|价格优势明显，需确认匈牙利配送|0',
    'S180|Bunzl 邦泽尔|Bunzl plc|GB|London, 英国|2|90|82|90|88|包装耗材/清洁/劳保/后勤/食堂/贸易/分销/欧洲/本地现货|bunzl.com|欧洲多仓~GB/DE/PL/HU/RO~一次性用品与包装~清洁耗材、餐具、包装、劳保~包装耗材/清洁/劳保/后勤/本地现货|需确认匈牙利主体|0',
    'S181|DS Smith|DS Smith plc|GB|London, 英国|1|90|84|88|90|包装耗材/纸品/标识/欧洲|dssmith.com|欧洲多厂~GB/DE/PL/HU/CZ/RO~瓦楞包装制造~纸箱、周转包装、展示架~包装耗材/纸品|需确认匈牙利工厂与 MOQ|0',
    'S182|Smurfit Kappa|Smurfit Kappa Group plc|IE|Dublin, 爱尔兰|1|92|82|86|91|包装耗材/纸品/标识/欧洲|smurfitkappa.com|欧洲多厂~IE/DE/PL/HU/CZ/RO~瓦楞与纸包装~运输包装、周转箱、印刷标识~包装耗材/纸品/标识|需确认匈牙利工厂与 MOQ|0',
    'S183|Sandvik Coromant 山特维克|Sandvik Coromant (Sandvik AB)|SE|Sandviken, 瑞典|1|92|74|84|95|刀具/磨料/固资/设备/全球|sandvik.coromant.com|欧洲多基地~SE/DE/PL/CZ/HU~刀具制造与技术支持~车削、铣削、钻削刀具、刀柄~刀具/磨料/固资|需按加工材料确认牌号|0',
    'S184|Kennametal 肯纳|Kennametal Inc.|US|Pittsburgh, 美国|1|88|76|80|93|刀具/磨料/固资/设备/全球|kennametal.com|欧洲多基地~DE/PL/IT/HU~刀具与耐磨件~硬质合金刀具、模具耐磨件~刀具/磨料/固资|美国总部，需确认欧洲工厂|0',
    'S185|Gühring 钴领|Gühring KG|DE|Albstadt, 德国|1|84|78|84|93|刀具/磨料/固资/设备/欧洲|guehring.com|Albstadt~DE~精密刀具制造~钻头、铣刀、丝锥、铰刀~刀具/磨料/固资|需按加工材料确认牌号|0',
    'S186|Staples Solutions / Viking|Staples Solutions B.V.|NL|Amsterdam, 荷兰|2|82|88|88|84|办公/IT/纸品/后勤/贸易/分销/欧洲/本地现货|staples-solutions.com|欧洲多仓~NL/DE/PL/GB~办公与 IT 耗材~文具、纸品、打印耗材、办公设备~办公/IT/本地现货|需确认匈牙利开票主体|0',
    'S187|Bürklin 工业测量|Bürklin Elektronik (Messtechnik)|DE|Munich, 德国|2|68|84|86|88|计量/仪器/电气/贸易/分销/校准/欧洲/本地现货|buerklin.com|Munich~DE~测试与测量仪器分销~万用表、示波器、校准器、电源~计量/仪器/电气/本地现货|需确认校准证书随货提供|0',
    'S188|Elfa Distrelec|ELFA / Distrelec Nordic|SE|Stockholm, 瑞典|2|72|84|84|88|电气/电子/计量/贸易/分销/欧洲/本地现货|elfa.se|北欧与中欧仓~SE/PL/DE~电子与测量分销~测试仪器、元件、工具~电气/电子/计量/本地现货|需确认匈牙利配送|0',
    'S189|Univar Solutions|Univar Solutions B.V.|US/NL|Downers Grove, 美国 / 欧洲|2|90|82|88|91|化工/油品/清洗/涂料/贸易/分销/全球/本地现货|univarsolutions.com|欧洲多仓~NL/DE/PL/HU~化学品与溶剂分销~溶剂、清洗剂、油品、水处理~化工/油品/清洗/本地现货|需按品名确认本地仓与 SDS|0',
    'S190|Kern 校准服务|KERN & SOHN (DAkkS 校准实验室)|DE|Balingen, 德国|2|66|82|86|96|计量/校准/校准服务/仪器/贸易/欧洲|kern-sohn.com|Balingen~DE~DAkkS 校准实验室~砝码与天平校准、校准证书出具~计量/校准/校准服务|计量类下单前必须取得 ISO/IEC 17025 校准证书|0',
    'S191|Hilti 喜利得|Hilti Corporation|LI/DE|Schaan, 列支敦士登|1|88|74|92|94|固资/设备/手工具/安防/紧固件/全球|hilti.com|欧洲多基地~DE/AT/PL/HU~工具与紧固系统~电动工具、锚栓、安装系统、软件~手工具/固资/紧固件|需按项目确认匈牙利服务主体|0',
    'S192|Jungheinrich 永恒力|Jungheinrich AG|DE|Hamburg, 德国|1|88|76|88|93|物流/固资/设备/软件/全球|jungheinrich.com|欧洲多基地~DE/PL/CZ/HU~厂内物流设备~叉车、AGV、货架、仓储系统~物流/固资/软件|需按项目确认本地服务与备件|0'
  ];

  var KNOWN = {
    'S64':1,'S65':1,'S66':1,'S67':1,'S114':1,'S126':1,'S127':1,'S150':1,
    'S152':1,'S153':1,'S154':1,'S155':1,'S156':1,'S157':1,'S158':1,'S159':1,'S160':1,'S161':1
  };

  function parsePlants(str) {
    if (!str) return [];
    return str.split(';').filter(Boolean).map(function (seg) {
      var p = seg.split('~');
      return {
        city: (p[0] || '').trim(), country: (p[1] || '').trim(),
        addr: (p[0] || '').trim() + ' · ' + (p[1] || '').trim(),
        proc: (p[2] || '').trim(), prod: (p[3] || '').trim(),
        tags: (p[4] || '').split('/').filter(Boolean),
        mats: []
      };
    });
  }

  /* 与原表重复的集团：不新增条目，把更完整的工厂/工艺/产品与已核验来源合并回原条目。
     例如原表已有 Bosch(S55)，本轮查到 Miskolc + Budapest 两个已核验基地，直接补进 S55。 */
  var MERGE = {
    'S64':'S55','S65':'S56','S66':'S57','S70':'S47','S71':'S46','S72':'S45','S73':'S58',
    'S74':'S46','S80':'S48','S81':'S49','S82':'S17','S83':'S18','S84':'S16','S85':'S19',
    'S86':'S20','S87':'S21','S105':'S15','S114':'S32','S115':'S31','S116':'S30',
    'S118':'S33','S120':'S34','S128':'S38','S129':'S39','S130':'S36','S131':'S37',
    'S138':'S40','S139':'S42','S144':'S43','S160':'S35','S170':'S50','S171':'S51',
    'S183':'S41','S192':'S28'
  };
  var DROP = { 'S187':1, 'S190':1 };
  function uniq(a) { return a.filter(function (x, i, arr) { return arr.indexOf(x) === i; }); }

  var added = [], merges = {};
  RAW.forEach(function (line) {
    var f = line.split('|'), id = f[0];
    if (DROP[id]) return;
    var v = f[14] === '1' || !!KNOWN[id];
    var row = {
      id: id, n: f[1], en: f[2], ct: f[3], hq: f[4],
      kind: parseInt(f[5], 10) === 2 ? 2 : 1,
      sc: +f[6], pr: +f[7], ld: +f[8], cf: +f[9],
      tags: f[10].split('/').filter(Boolean),
      web: f[11], plants: parsePlants(f[12]), note: f[13] || '',
      verified: v,
      source: v ? '公开资料核验（见备注）· 工厂清单仍需实地校正' : '公开渠道整理 · 待核验',
      founded: '—', emp: '待核验', rev: '待核验', mail: '待核验', tel: '待核验', vat: '待核验',
      certs: [], status: '潜在', risk: '中', payment: '待核验', currency: 'EUR',
      proximity: /HU|匈牙利|中欧/.test(f[3] + f[4]) ? '匈牙利/中欧 1–3 天' : '欧洲 3–10 天',
      updatedAt: '2026-11-22', scope: []
    };
    if (MERGE[id]) { (merges[MERGE[id]] = merges[MERGE[id]] || []).push(row); }
    else added.push(row);
  });

  /* 给原有 63 家补齐本轮新增的评分/标签/类型字段，保持旧渲染兼容 */
  var INFER = [
    [/P2-0|P3-0|P2-06|P6-03|N1-03/, '化工/胶/涂料/油品/清洗/辅料'],
    [/P1-0|P1-05/, '冲压/金属/板材/模具/油品'],
    [/P3-0|P1-04/, '涂料/化工/辅料'],
    [/P4-0|P4-1/, '汽车/总装/注塑/电子/电气/热管理/制动/玻璃/轮胎/座椅/灯具'],
    [/P5-0/, '紧固件/金属/塑料/表面处理'],
    [/P6-0/, '辅料/刀具/磨料/劳保/包装耗材/标识/过滤/油品/清洗'],
    [/N1-0/, '办公/清洁/劳保/后勤/食堂/手工具/量具/IT'],
    [/N2-0/, '计量/检测/仪器/校准/固资/设备/物流/实验室/能源/安防/软件/IT']
  ];
  window.WB_SUP.forEach(function (s) {
    if (s.kind == null) s.kind = 1;
    if (s.sc == null) {
      s.sc = s.status === '战略' ? 94 : (s.status === '合格' ? 88 : 74);
      s.pr = 76; s.ld = /HU|中欧|匈牙利/.test(s.ct + s.hq) ? 88 : 76;
      s.cf = (s.certs || []).length >= 3 ? 92 : 78;
      var t = [];
      INFER.forEach(function (r) { if (r[0].test((s.scope || []).join(' '))) t = t.concat(r[1].split('/')); });
      if (!t.length) t = ['汽车', '欧洲'];
      t.push('欧洲'); if (/HU/.test(s.ct)) t.push('匈牙利', '中欧');
      s.tags = t.filter(function (x, i, a) { return a.indexOf(x) === i; });
    }
    (s.plants || []).forEach(function (p) {
      if (!p.proc) p.proc = '按产品线分产';
      if (!p.prod) p.prod = '需按物料确认具体工厂与产品';
      if (!p.tags) p.tags = s.tags || [];
    });
  });

  /* 把本轮查到的多个欧洲工厂（含工艺/产品）合并回原条目，同时更新评分与核验标记 */
  Object.keys(merges).forEach(function (tid) {
    var s = window.WB_SUP.filter(function (x) { return x.id === tid; })[0];
    if (!s) return;
    merges[tid].forEach(function (r) {
      s.sc = r.sc; s.pr = r.pr; s.ld = r.ld; s.cf = r.cf;
      s.tags = uniq((s.tags || []).concat(r.tags));
      if (r.kind === 2) s.kind = 2;
      var seen = {}; (s.plants || []).forEach(function (p) { seen[p.city] = 1; });
      r.plants.forEach(function (p) {
        if (!seen[p.city]) { s.plants = s.plants || []; s.plants.push(p); seen[p.city] = 1; }
      });
      if (r.note) s.note = (s.note ? s.note + '；' : '') + r.note;
      if (r.verified) { s.verified = true; s.source = r.source; }
      if (r.web && !s.web) s.web = r.web;
    });
  });

  window.WB_SUP = window.WB_SUP.concat(added);
  window.WB_SUP_META = {
    total: window.WB_SUP.length,
    original: 63,
    added: added.length,
    merged: Object.keys(merges).length,
    plantTotal: window.WB_SUP.reduce(function (n, s) { return n + (s.plants || []).length; }, 0),
    verified: window.WB_SUP.filter(function (s) { return s.verified; }).length,
    traders: window.WB_SUP.filter(function (s) { return s.kind === 2; }).length,
    correction: '工厂清单为公开资料整理的候选，含区域代理/仓储中心；请用实地拜访记录与现有供应商名录校正后再用于定点决策。',
    scaleNote: '代理商的「规模」按渠道覆盖、库存深度与本地服务网点评分，不与制造商营收直接比较。'
  };
})();
